import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { buildDiscordBotArchive, buildStandaloneDiscordBotArchive, getManagedBotName } from "./discloud-bot";

describe("Discloud bot template", () => {
  it("builds a fixed Node.js Discord bot archive without embedding any token", () => {
    const archive = buildDiscordBotArchive("123456789012345678");
    const files = unzipSync(archive);
    const fileNames = Object.keys(files).sort();

    expect(fileNames).toEqual([
      "discloud.config",
      "index.js",
      "nuvembot-managed.json",
      "package.json",
    ]);
    expect(strFromU8(files["discloud.config"])).toContain("TYPE=bot");
    expect(strFromU8(files["discloud.config"])).toContain("RAM=100");
    expect(strFromU8(files["index.js"])).toContain('setName("ping")');
    expect(strFromU8(files["index.js"])).toContain("DISCORD_BOT_TOKEN");
    expect(strFromU8(files["index.js"])).not.toContain("DISCORD_BOT_TOKEN=");
    expect(strFromU8(files["package.json"])).toContain('"discord.js"');
  });

  it("derives an account-specific application name and rejects malformed account IDs", () => {
    expect(getManagedBotName("123456789012345678")).toBe("NuvemBot-123456789012345678");
    expect(() => getManagedBotName("not-an-id")).toThrow();
  });

  it("builds an independent upload-ready Free bot package with TYPE=bot and RAM=100", () => {
    const files = unzipSync(buildStandaloneDiscordBotArchive());
    expect(Object.keys(files).sort()).toEqual([
      "discloud.config",
      "index.js",
      "nuvembot-managed.json",
      "package.json",
    ]);
    const config = strFromU8(files["discloud.config"]);
    expect(config).toContain("NAME=NuvemBot-FreeBot");
    expect(config).toContain("TYPE=bot");
    expect(config).toContain("RAM=100");
    expect(strFromU8(files["index.js"])).toContain('setName("ping")');
    expect(config).not.toContain("TOKEN");
  });

  it("rejects an unsafe standalone application name", () => {
    expect(() => buildStandaloneDiscordBotArchive("invalid/name")).toThrow();
  });
});
