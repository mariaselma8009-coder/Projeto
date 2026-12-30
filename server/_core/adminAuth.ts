import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import type { CookieOptions, Request, Response as ExpressResponse } from "express";
import { SignJWT, jwtVerify } from "jose";

export const ADMIN_SESSION_COOKIE = "nuvembot_admin_session";
export const DISCORD_OAUTH_STATE_COOKIE = "nuvembot_discord_oauth_state";
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;
export const ADMIN_SESSION_TTL_MS = ADMIN_SESSION_TTL_SECONDS * 1000;
export const DISCORD_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
export const DISCORD_OAUTH_CALLBACK_PATH = "/api/auth/discord/callback";

const SESSION_ISSUER = "nuvembot";
const SESSION_AUDIENCE = "nuvembot-admin";
const SESSION_KDF_SALT = "nuvembot-discord-owner-session-v1";
const DISCORD_ISSUER = "https://discord.com";
const DISCORD_AUTHORIZE_URL = "https://discord.com/oauth2/authorize";
const DISCORD_TOKEN_URL = "https://discord.com/api/v10/oauth2/token";
const DISCORD_CURRENT_USER_URL = "https://discord.com/api/v10/users/@me";
const SNOWFLAKE_PATTERN = /^\d{17,20}$/;

type OAuthState = { state: string; verifier: string };
export type DiscordOAuthConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  ownerDiscordId: string;
};

type DiscordIdentity = { id: string; username?: string; global_name?: string | null };

let cachedKeyInput = "";
let cachedSessionKey: Uint8Array | null = null;

export type AdminUser = {
  id: -1;
  openId: string;
  name: string;
  email: null;
  loginMethod: "discord-oauth";
  teamRole: null;
  role: "admin";
  createdAt: Date;
  updatedAt: Date;
  lastSignedIn: Date;
};

function isSafeRedirectUri(value: string): boolean {
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    return (url.protocol === "https:" || (local && url.protocol === "http:")) &&
      url.pathname === DISCORD_OAUTH_CALLBACK_PATH && url.search === "" && url.hash === "" &&
      url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

export function getDiscordOAuthConfig(env: NodeJS.ProcessEnv = process.env): DiscordOAuthConfig | null {
  const clientId = env.DISCORD_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.DISCORD_CLIENT_SECRET?.trim() ?? "";
  const redirectUri = env.DISCORD_REDIRECT_URI?.trim() ?? "";
  const ownerDiscordId = env.OWNER_DISCORD_ID?.trim() ?? "";
  if (!SNOWFLAKE_PATTERN.test(clientId) || clientSecret.length < 16 || clientSecret.length > 512 ||
      !isSafeRedirectUri(redirectUri) || !SNOWFLAKE_PATTERN.test(ownerDiscordId)) return null;
  return { clientId, clientSecret, redirectUri, ownerDiscordId };
}

export function isDiscordOAuthConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getDiscordOAuthConfig(env) !== null;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function safeEqual(left: string, right: string): boolean {
  return timingSafeEqual(digest(left), digest(right));
}

function getSessionKey(config: DiscordOAuthConfig): Uint8Array {
  const keyInput = `${config.clientSecret}:${config.ownerDiscordId}`;
  if (cachedKeyInput !== keyInput || !cachedSessionKey) {
    cachedKeyInput = keyInput;
    cachedSessionKey = new Uint8Array(scryptSync(keyInput, SESSION_KDF_SALT, 32));
  }
  return cachedSessionKey;
}

export function createDiscordAuthorizationUrl(config: DiscordOAuthConfig, state: OAuthState): string {
  const challenge = createHash("sha256").update(state.verifier, "utf8").digest("base64url");
  const url = new URL(DISCORD_AUTHORIZE_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "identify");
  url.searchParams.set("state", state.state);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

function firstHeader(value: string | string[] | undefined): string {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first.split(",")[0].trim() : "";
}

function isLoopback(host: string): boolean {
  let hostname: string;
  try {
    hostname = new URL(`http://${host}`).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  } catch {
    return false;
  }
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "::1";
}

function requestIsSecure(req: Request): boolean {
  const host = firstHeader(req.headers["x-forwarded-host"]) || firstHeader(req.headers.host);
  const forwardedProto = firstHeader(req.headers["x-forwarded-proto"]).toLowerCase();
  const protocol = forwardedProto || req.protocol || "http";
  return isLoopback(host) ? protocol === "https" : true;
}

export function getAdminCookieOptions(req: Request): CookieOptions {
  const secure = requestIsSecure(req);
  return {
    httpOnly: true,
    path: "/",
    secure,
    sameSite: secure ? "none" : "lax",
  };
}

function getStateCookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    path: DISCORD_OAUTH_CALLBACK_PATH,
    secure: requestIsSecure(req),
    sameSite: "lax",
  };
}

function clearOAuthStateCookie(req: Request, res: ExpressResponse): void {
  res.clearCookie(DISCORD_OAUTH_STATE_COOKIE, getStateCookieOptions(req));
}

function clearAdminSessionCookie(req: Request, res: ExpressResponse): void {
  res.clearCookie(ADMIN_SESSION_COOKIE, getAdminCookieOptions(req));
}

function redirectWithStatus(res: ExpressResponse, status: string): void {
  res.redirect(302, `/bots?discord_auth=${encodeURIComponent(status)}`);
}

function serializeOAuthState(state: OAuthState): string {
  return Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
}

function parseOAuthState(value: string | undefined): OAuthState | null {
  if (!value || value.length > 512) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.state !== "string" || typeof record.verifier !== "string") return null;
    if (record.state.length < 32 || record.state.length > 128 || record.verifier.length < 43 || record.verifier.length > 128) return null;
    return { state: record.state, verifier: record.verifier };
  } catch {
    return null;
  }
}

function queryString(req: Request, key: string): string {
  const value = req.query[key];
  return typeof value === "string" ? value : "";
}

export function beginDiscordOAuth(req: Request, res: ExpressResponse): void {
  res.setHeader("Cache-Control", "no-store");
  const config = getDiscordOAuthConfig();
  if (!config) {
    redirectWithStatus(res, "setup_required");
    return;
  }

  const state: OAuthState = {
    state: randomBytes(32).toString("base64url"),
    verifier: randomBytes(48).toString("base64url"),
  };
  res.cookie(DISCORD_OAUTH_STATE_COOKIE, serializeOAuthState(state), {
    ...getStateCookieOptions(req),
    maxAge: DISCORD_OAUTH_STATE_TTL_MS,
  });
  res.redirect(302, createDiscordAuthorizationUrl(config, state));
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function createAdminSessionToken(discordUserId: string, displayName: string): Promise<string> {
  const config = getDiscordOAuthConfig();
  if (!config || !safeEqual(discordUserId, config.ownerDiscordId)) throw new Error("Discord identity is not the configured owner");
  const key = getSessionKey(config);
  const safeName = displayName.trim().slice(0, 80) || "Proprietário";
  return new SignJWT({ role: "admin", discordId: config.ownerDiscordId, name: safeName, loginMethod: "discord-oauth" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setSubject(config.ownerDiscordId)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifyAdminSessionToken(token: string | undefined): Promise<AdminUser | null> {
  const config = getDiscordOAuthConfig();
  if (!token || !config) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionKey(config), {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
      subject: config.ownerDiscordId,
      maxTokenAge: `${ADMIN_SESSION_TTL_SECONDS}s`,
    });
    if (payload.role !== "admin" || payload.loginMethod !== "discord-oauth" ||
        typeof payload.discordId !== "string" || !safeEqual(payload.discordId, config.ownerDiscordId)) return null;
    const now = new Date();
    return {
      id: -1,
      openId: config.ownerDiscordId,
      name: typeof payload.name === "string" ? payload.name.slice(0, 80) : "Proprietário",
      email: null,
      loginMethod: "discord-oauth",
      teamRole: null,
      role: "admin",
      createdAt: now,
      updatedAt: now,
      lastSignedIn: now,
    };
  } catch {
    return null;
  }
}

export async function authenticateAdminRequest(req: Request): Promise<AdminUser | null> {
  let token: string | undefined;
  try {
    token = parseCookieHeader(req.headers.cookie ?? "")[ADMIN_SESSION_COOKIE];
  } catch {
    return null;
  }
  return verifyAdminSessionToken(token);
}

export async function finishDiscordOAuth(req: Request, res: ExpressResponse, fetcher: typeof fetch = fetch): Promise<void> {
  res.setHeader("Cache-Control", "no-store");
  let cookies: Record<string, string> = {};
  try {
    cookies = parseCookieHeader(req.headers.cookie ?? "");
  } catch {
    clearOAuthStateCookie(req, res);
    redirectWithStatus(res, "failed");
    return;
  }
  const storedState = parseOAuthState(cookies[DISCORD_OAUTH_STATE_COOKIE]);
  clearOAuthStateCookie(req, res);

  const config = getDiscordOAuthConfig();
  if (!config) {
    redirectWithStatus(res, "setup_required");
    return;
  }
  const returnedState = queryString(req, "state");
  if (!storedState || !returnedState || !safeEqual(storedState.state, returnedState)) {
    redirectWithStatus(res, "failed");
    return;
  }
  const issuer = queryString(req, "iss");
  if (issuer !== DISCORD_ISSUER) {
    redirectWithStatus(res, "failed");
    return;
  }
  if (queryString(req, "error")) {
    redirectWithStatus(res, "denied");
    return;
  }
  const code = queryString(req, "code");
  if (!code || code.length > 2048) {
    redirectWithStatus(res, "failed");
    return;
  }

  try {
    const form = new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: config.redirectUri,
      code_verifier: storedState.verifier,
    });
    const tokenResponse = await fetcher(DISCORD_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    const tokenBody = await readJson(tokenResponse);
    const accessToken = tokenBody?.access_token;
    if (!tokenResponse.ok || typeof accessToken !== "string" || accessToken.length < 8 || accessToken.length > 4096) {
      redirectWithStatus(res, "failed");
      return;
    }

    const identityResponse = await fetcher(DISCORD_CURRENT_USER_URL, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
    });
    const identityBody = await readJson(identityResponse) as DiscordIdentity | null;
    if (!identityResponse.ok || !identityBody || typeof identityBody.id !== "string" || !SNOWFLAKE_PATTERN.test(identityBody.id)) {
      redirectWithStatus(res, "failed");
      return;
    }
    if (!safeEqual(identityBody.id, config.ownerDiscordId)) {
      clearAdminSessionCookie(req, res);
      redirectWithStatus(res, "owner_required");
      return;
    }

    const displayName = typeof identityBody.global_name === "string" && identityBody.global_name.trim()
      ? identityBody.global_name
      : typeof identityBody.username === "string" ? identityBody.username : "Proprietário";
    const sessionToken = await createAdminSessionToken(identityBody.id, displayName);
    res.cookie(ADMIN_SESSION_COOKIE, sessionToken, {
      ...getAdminCookieOptions(req),
      maxAge: ADMIN_SESSION_TTL_MS,
    });
    redirectWithStatus(res, "connected");
  } catch {
    redirectWithStatus(res, "failed");
  }
}

/** Reject cross-site browser POSTs for cookie-authenticated tRPC mutations. */
export function isSameOriginRequest(req: Request): boolean {
  const origin = firstHeader(req.headers.origin);
  const host = firstHeader(req.headers["x-forwarded-host"]) || firstHeader(req.headers.host);
  const forwardedProto = firstHeader(req.headers["x-forwarded-proto"]).toLowerCase();
  const protocol = forwardedProto || req.protocol || (isLoopback(host) ? "http" : "https");
  if (!origin || !host || (protocol !== "http" && protocol !== "https")) return false;
  try {
    const parsed = new URL(origin);
    const requestOrigin = new URL(`${protocol}://${host}`);
    return parsed.username === "" && parsed.password === "" && parsed.pathname === "/" &&
      parsed.search === "" && parsed.hash === "" && parsed.origin === requestOrigin.origin;
  } catch {
    return false;
  }
}

export function resetAdminAuthTestState(): void {
  cachedKeyInput = "";
  cachedSessionKey = null;
}
