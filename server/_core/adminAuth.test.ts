import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../routers";
import type { TrpcContext } from "./context";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  DISCORD_OAUTH_STATE_COOKIE,
  authenticateAdminRequest,
  beginDiscordOAuth,
  createAdminSessionToken,
  createDiscordAuthorizationUrl,
  finishDiscordOAuth,
  getAdminCookieOptions,
  getDiscordOAuthConfig,
  isSameOriginRequest,
  resetAdminAuthTestState,
  verifyAdminSessionToken,
} from "./adminAuth";

const CLIENT_ID = "123456789012345678";
const OWNER_ID = "987654321098765432";
const OTHER_ID = "111222333444555666";
const CLIENT_SECRET = "[REDACTED-SECRET]";
const REDIRECT_URI = "https://nuvembot-test.onrender.com/api/auth/discord/callback";
const STATE = "state-for-discord-oauth-test-0123456789";
const VERIFIER = "verifier-for-discord-oauth-test-0123456789abcdefghijk";

type CookieCall = { name: string; value?: string; options: Record<string, unknown> };

function setDiscordEnvironment(): void {
  vi.stubEnv("DISCORD_CLIENT_ID", CLIENT_ID);
  vi.stubEnv("DISCORD_CLIENT_SECRET", CLIENT_SECRET);
  vi.stubEnv("DISCORD_REDIRECT_URI", REDIRECT_URI);
  vi.stubEnv("OWNER_DISCORD_ID", OWNER_ID);
}

function createRequest(overrides: { headers?: Record<string, string>; query?: Record<string, string> } = {}) {
  return {
    headers: overrides.headers ?? { host: "localhost:3000" },
    protocol: "http",
    query: overrides.query ?? {},
    ip: "127.0.0.1",
    socket: { remoteAddress: "127.0.0.1" },
  } as unknown as TrpcContext["req"];
}

function createResponse() {
  const cookieCalls: CookieCall[] = [];
  const clearedCookies: CookieCall[] = [];
  const headers: Record<string, string> = {};
  let redirectStatus = 0;
  let redirectTarget = "";
  const res = {
    cookie: (name: string, value: string, options: Record<string, unknown>) => cookieCalls.push({ name, value, options }),
    clearCookie: (name: string, options: Record<string, unknown>) => clearedCookies.push({ name, options }),
    setHeader: (name: string, value: string) => { headers[name] = value; },
    redirect: (status: number, target: string) => { redirectStatus = status; redirectTarget = target; return res; },
  } as unknown as TrpcContext["res"];
  return { res, cookieCalls, clearedCookies, headers, get redirectStatus() { return redirectStatus; }, get redirectTarget() { return redirectTarget; } };
}

function stateCookie(state = STATE, verifier = VERIFIER): string {
  const value = Buffer.from(JSON.stringify({ state, verifier }), "utf8").toString("base64url");
  return `${DISCORD_OAUTH_STATE_COOKIE}=${value}`;
}

beforeEach(() => {
  resetAdminAuthTestState();
  setDiscordEnvironment();
});

afterEach(() => {
  resetAdminAuthTestState();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("Discord OAuth configuration and session", () => {
  it("requires all four valid server-side settings and a fixed callback path", () => {
    expect(getDiscordOAuthConfig()).toMatchObject({ clientId: CLIENT_ID, ownerDiscordId: OWNER_ID, redirectUri: REDIRECT_URI });
    vi.stubEnv("OWNER_DISCORD_ID", "not-a-discord-id");
    expect(getDiscordOAuthConfig()).toBeNull();
    vi.stubEnv("OWNER_DISCORD_ID", OWNER_ID);
    vi.stubEnv("DISCORD_REDIRECT_URI", "https://example.com/other");
    expect(getDiscordOAuthConfig()).toBeNull();
    vi.stubEnv("DISCORD_REDIRECT_URI", "http://example.com/api/auth/discord/callback");
    expect(getDiscordOAuthConfig()).toBeNull();
  });

  it("signs a 12-hour session only for the configured owner and invalidates it after owner rotation", async () => {
    vi.useFakeTimers();
    const now = new Date("2026-12-30T12:00:00.000Z");
    vi.setSystemTime(now);
    const token = await createAdminSessionToken(OWNER_ID, "Maria");
    expect(await verifyAdminSessionToken(token)).toMatchObject({ role: "admin", openId: OWNER_ID, name: "Maria", loginMethod: "discord-oauth" });
    await expect(createAdminSessionToken(OTHER_ID, "Outra pessoa")).rejects.toThrow();

    vi.setSystemTime(new Date(now.getTime() + ADMIN_SESSION_TTL_MS + 1));
    expect(await verifyAdminSessionToken(token)).toBeNull();

    vi.setSystemTime(now);
    vi.stubEnv("OWNER_DISCORD_ID", OTHER_ID);
    expect(await verifyAdminSessionToken(token)).toBeNull();
  });

  it("uses HttpOnly secure cross-site Preview cookies and local-only HTTP cookies", () => {
    const previewReq = createRequest({ headers: { host: "internal:3000", "x-forwarded-host": "preview.example.test", "x-forwarded-proto": "https" } });
    expect(getAdminCookieOptions(previewReq)).toMatchObject({ httpOnly: true, secure: true, sameSite: "none", path: "/" });
    expect(getAdminCookieOptions(createRequest())).toMatchObject({ httpOnly: true, secure: false, sameSite: "lax", path: "/" });
  });

  it("rejects cross-origin mutations and accepts the exact forwarded HTTPS origin", () => {
    const valid = createRequest({ headers: { host: "internal:3000", origin: "https://preview.example.test", "x-forwarded-host": "preview.example.test", "x-forwarded-proto": "https" } });
    const crossSite = createRequest({ headers: { host: "internal:3000", origin: "https://evil.example", "x-forwarded-host": "preview.example.test", "x-forwarded-proto": "https" } });
    const missingOrigin = createRequest({ headers: { host: "localhost:3000" } });
    expect(isSameOriginRequest(valid)).toBe(true);
    expect(isSameOriginRequest(crossSite)).toBe(false);
    expect(isSameOriginRequest(missingOrigin)).toBe(false);
  });

  it("builds an identify-only authorization URL with state and PKCE S256", () => {
    const config = getDiscordOAuthConfig();
    if (!config) throw new Error("Test OAuth config missing");
    const url = new URL(createDiscordAuthorizationUrl(config, { state: STATE, verifier: VERIFIER }));
    expect(url.origin + url.pathname).toBe("https://discord.com/oauth2/authorize");
    expect(url.searchParams.get("client_id")).toBe(CLIENT_ID);
    expect(url.searchParams.get("redirect_uri")).toBe(REDIRECT_URI);
    expect(url.searchParams.get("scope")).toBe("identify");
    expect(url.searchParams.get("state")).toBe(STATE);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(createHash("sha256").update(VERIFIER).digest("base64url"));
  });
});

describe("Discord OAuth HTTP handlers", () => {
  it("redirects to Discord and stores an HttpOnly state/PKCE cookie", () => {
    const request = createRequest();
    const response = createResponse();
    beginDiscordOAuth(request, response.res);
    expect(response.redirectStatus).toBe(302);
    expect(response.redirectTarget).toContain("https://discord.com/oauth2/authorize?");
    expect(response.cookieCalls).toHaveLength(1);
    expect(response.cookieCalls[0]?.name).toBe(DISCORD_OAUTH_STATE_COOKIE);
    expect(response.cookieCalls[0]?.options).toMatchObject({ httpOnly: true, secure: false, sameSite: "lax", path: "/api/auth/discord/callback" });
    const parsed = JSON.parse(Buffer.from(response.cookieCalls[0]?.value ?? "", "base64url").toString("utf8"));
    expect(new URL(response.redirectTarget).searchParams.get("state")).toBe(parsed.state);
  });

  it("validates state, exchanges the code, checks Discord identity and sets a signed cookie only for the owner", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "[REDACTED-SECRET]", token_type: "Bearer" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: OWNER_ID, username: "maria", global_name: "Maria" }), { status: 200 }));
    const request = createRequest({
      headers: { host: "localhost:3000", cookie: stateCookie() },
      query: { code: "authorization-code", state: STATE, iss: "https://discord.com" },
    });
    const response = createResponse();
    await finishDiscordOAuth(request, response.res, fetcher);

    expect(fetcher).toHaveBeenCalledTimes(2);
    const tokenRequest = fetcher.mock.calls[0]?.[1] as RequestInit;
    expect(tokenRequest.method).toBe("POST");
    expect(String(tokenRequest.body)).toContain("code_verifier=");
    expect(String(tokenRequest.body)).not.toContain("ephemeral-access-token");
    expect((fetcher.mock.calls[1]?.[1] as RequestInit).headers).toMatchObject({ authorization: "Bearer ephemeral-access-token" });
    expect(response.redirectTarget).toBe("/bots?discord_auth=connected");
    expect(response.cookieCalls).toHaveLength(1);
    expect(response.cookieCalls[0]?.name).toBe(ADMIN_SESSION_COOKIE);
    expect(response.cookieCalls[0]?.options).toMatchObject({ httpOnly: true, secure: false, sameSite: "lax", maxAge: ADMIN_SESSION_TTL_MS });
    expect(await verifyAdminSessionToken(response.cookieCalls[0]?.value)).toMatchObject({ openId: OWNER_ID, name: "Maria", role: "admin" });
  });

  it("rejects a different Discord user without issuing an admin session", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "[REDACTED-SECRET]" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: OTHER_ID, username: "other" }), { status: 200 }));
    const request = createRequest({
      headers: { host: "localhost:3000", cookie: stateCookie() },
      query: { code: "authorization-code", state: STATE, iss: "https://discord.com" },
    });
    const response = createResponse();
    await finishDiscordOAuth(request, response.res, fetcher);
    expect(response.redirectTarget).toBe("/bots?discord_auth=owner_required");
    expect(response.cookieCalls).toHaveLength(0);
    expect(response.clearedCookies.some(cookie => cookie.name === ADMIN_SESSION_COOKIE)).toBe(true);
  });

  it("rejects state mismatch and issuer mismatch before contacting Discord", async () => {
    const fetcher = vi.fn();
    const request = createRequest({
      headers: { host: "localhost:3000", cookie: stateCookie() },
      query: { code: "authorization-code", state: "different-state-value-that-is-not-valid", iss: "https://discord.com" },
    });
    const response = createResponse();
    await finishDiscordOAuth(request, response.res, fetcher);
    expect(response.redirectTarget).toBe("/bots?discord_auth=failed");
    expect(fetcher).not.toHaveBeenCalled();

    const badIssuerRequest = createRequest({
      headers: { host: "localhost:3000", cookie: stateCookie() },
      query: { code: "authorization-code", state: STATE, iss: "https://attacker.example" },
    });
    const badIssuerResponse = createResponse();
    await finishDiscordOAuth(badIssuerRequest, badIssuerResponse.res, fetcher);
    expect(badIssuerResponse.redirectTarget).toBe("/bots?discord_auth=failed");
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("admin auth tRPC procedures", () => {
  it("auth.me resolves the owner session from the signed cookie", async () => {
    const token = await createAdminSessionToken(OWNER_ID, "Maria");
    const req = { headers: { host: "localhost:3000", cookie: `${ADMIN_SESSION_COOKIE}=${token}` }, protocol: "http" } as TrpcContext["req"];
    const res = { setHeader: () => undefined } as unknown as TrpcContext["res"];
    const ctx: TrpcContext = { user: await authenticateAdminRequest(req), req, res };
    const result = await appRouter.createCaller(ctx).auth.me();
    expect(result).toMatchObject({ openId: OWNER_ID, name: "Maria", role: "admin", loginMethod: "discord-oauth" });
  });

  it("logs out by clearing only the administrative cookie", async () => {
    const response = createResponse();
    const ctx: TrpcContext = { user: null, req: createRequest(), res: response.res };
    await expect(appRouter.createCaller(ctx).auth.logout()).resolves.toEqual({ success: true });
    expect(response.clearedCookies).toHaveLength(1);
    expect(response.clearedCookies[0]?.name).toBe(ADMIN_SESSION_COOKIE);
    expect(response.clearedCookies[0]?.options).toMatchObject({ maxAge: 0, httpOnly: true, path: "/" });
  });

  it("protects Discloud procedures when no owner session exists", async () => {
    const ctx: TrpcContext = { user: null, req: createRequest(), res: createResponse().res };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.discloud.overview()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.discloud.deploy()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
