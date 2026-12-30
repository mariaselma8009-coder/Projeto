import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { discloudTestHelpers } from "./discloud";

describe("Discloud account isolation", () => {
  it("selects only the exact bot name from the authenticated account", () => {
    const result = discloudTestHelpers.selectNamedBot([
      { id: "site-1", name: "other", type: 1 },
      { id: "bot-1", name: "NuvemBot-123456789012345678", type: 0 },
    ], "NuvemBot-123456789012345678");
    expect(result?.id).toBe("bot-1");
  });

  it("fails closed if the reserved name is ambiguous or belongs to a site", () => {
    expect(() => discloudTestHelpers.selectNamedBot([
      { id: "a", name: "NuvemBot-123456789012345678", type: 0 },
      { id: "b", name: "NuvemBot-123456789012345678", type: 0 },
    ], "NuvemBot-123456789012345678")).toThrow(TRPCError);
    expect(() => discloudTestHelpers.selectNamedBot([
      { id: "site", name: "NuvemBot-123456789012345678", type: 1 },
    ], "NuvemBot-123456789012345678")).toThrow(TRPCError);
  });

  it("parses the documented data.vars envelope without leaking values to a response", () => {
    const variables = discloudTestHelpers.extractAppEnvironment({
      status: "ok",
      data: { vars: { DISCORD_BOT_TOKEN: "secret-test-value", NODE_ENV: "production" } },
    });
    expect(variables).toEqual({ DISCORD_BOT_TOKEN: "secret-test-value", NODE_ENV: "production" });
  });

  it("fails closed on an unrecognized environment response", () => {
    expect(() => discloudTestHelpers.extractAppEnvironment({
      status: "ok",
      data: { vars: ["unexpected"] },
    })).toThrow(TRPCError);
  });

  it("preserves existing app variables while replacing only the managed bot token", () => {
    const token = "secret-test-value";
    const result = discloudTestHelpers.mergeBotEnvironment({ OTHER_SETTING: "keep-me", NUVEMBOT_MANAGED: "true" }, token);
    expect(result).toEqual({ OTHER_SETTING: "keep-me", NUVEMBOT_MANAGED: "true", DISCORD_BOT_TOKEN: token });
    expect(result.OTHER_SETTING).toBe("keep-me");
  });
});
