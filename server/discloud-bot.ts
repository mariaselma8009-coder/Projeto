import { strToU8, zipSync } from "fflate";

export const MANAGED_MARKER = "NUVEMBOT_MANAGED";

const BOT_SOURCE = `import { Client, Events, SlashCommandBuilder } from "discord.js";

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  console.error("CONFIG_MISSING_DISCORD_BOT_TOKEN");
  setInterval(() => {}, 60_000);
} else {
  const client = new Client({ intents: [] });

  client.once(Events.ClientReady, async readyClient => {
    console.log("BOT_READY");
    try {
      await readyClient.application.commands.set([
        new SlashCommandBuilder()
          .setName("ping")
          .setDescription("Verifica se o bot está respondendo")
          .toJSON(),
      ]);
      console.log("SLASH_COMMANDS_REGISTERED");
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "UNKNOWN";
      console.error("SLASH_COMMAND_REGISTRATION_FAILED", /^[0-9]{1,8}$/.test(code) ? code : "UNKNOWN");
    }
  });

  client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "ping") return;
    await interaction.reply({ content: \`Pong! Latência: \${client.ws.ping} ms\` });
  });

  client.on(Events.Error, error => {
    const code = error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "UNKNOWN";
    console.error("DISCORD_CLIENT_ERROR", /^[A-Z0-9_]{1,40}$/.test(code) ? code : "UNKNOWN");
  });

  client.login(token).catch(error => {
    const code = error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "UNKNOWN";
    console.error("DISCORD_LOGIN_FAILED", /^[A-Z0-9_]{1,40}$/.test(code) ? code : "UNKNOWN");
    process.exit(1);
  });
}
`;

function accountSuffix(userId: string): string {
  if (!/^\d{3,32}$/.test(userId)) {
    throw new Error("Discloud user ID has an unexpected format");
  }
  return userId.slice(-18);
}

export function getManagedBotName(userId: string): string {
  return `NuvemBot-${accountSuffix(userId)}`;
}

function buildArchiveForName(name: string): Uint8Array {
  const config = [
    `NAME=${name}`,
    "TYPE=bot",
    "MAIN=index.js",
    "RAM=100",
    "VERSION=latest",
    "START=npm start",
  ].join("\n");
  const packageJson = JSON.stringify(
    {
      name: "nuvembot-discord",
      version: "1.0.0",
      private: true,
      type: "module",
      scripts: { start: "node index.js" },
      dependencies: { "discord.js": "^14.21.0" },
    },
    null,
    2,
  );
  const marker = JSON.stringify({ managedBy: "NuvemBot", version: 1 });

  return zipSync(
    {
      "discloud.config": strToU8(config),
      "index.js": strToU8(BOT_SOURCE),
      "nuvembot-managed.json": strToU8(marker),
      "package.json": strToU8(packageJson),
    },
    { level: 6 },
  );
}

export function buildDiscordBotArchive(userId: string): Uint8Array {
  return buildArchiveForName(getManagedBotName(userId));
}

export function buildStandaloneDiscordBotArchive(name = "NuvemBot-FreeBot"): Uint8Array {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/.test(name)) {
    throw new Error("Bot name must be 3-32 characters using letters, numbers, hyphens or underscores");
  }
  return buildArchiveForName(name);
}
