import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { ADMIN_SESSION_COOKIE } from "./_core/adminAuth";
import type { TrpcContext } from "./_core/context";

describe("auth.logout", () => {
  it("clears only the administrative session cookie and reports success", async () => {
    const clearedCookies: Array<{ name: string; options: Record<string, unknown> }> = [];
    const ctx: TrpcContext = {
      user: null,
      req: { headers: { host: "localhost:3000" }, protocol: "http" } as TrpcContext["req"],
      res: {
        clearCookie: (name: string, options: Record<string, unknown>) => clearedCookies.push({ name, options }),
        setHeader: () => undefined,
      } as unknown as TrpcContext["res"],
    };
    const result = await appRouter.createCaller(ctx).auth.logout();

    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(ADMIN_SESSION_COOKIE);
    expect(clearedCookies[0]?.options).toMatchObject({ maxAge: 0, secure: false, sameSite: "lax", httpOnly: true, path: "/" });
  });
});
