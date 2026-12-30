import { TRPCError } from "@trpc/server";
import { buildDiscordBotArchive, getManagedBotName, MANAGED_MARKER } from "./discloud-bot";

const API_BASE = "https://api.discloud.app/v2";
const API_TIMEOUT_MS = 15_000;
const BOT_TOKEN_KEY = "DISCORD_BOT_TOKEN";

type JsonRecord = Record<string, unknown>;
type AppRecord = {
  id?: unknown;
  name?: unknown;
  type?: unknown;
  online?: unknown;
  ram?: unknown;
  mainFile?: unknown;
  lang?: unknown;
};
type AccountRecord = {
  userID?: unknown;
  username?: unknown;
  plan?: unknown;
  ramUsedMb?: unknown;
  totalRamMb?: unknown;
  apps?: unknown;
};
type Fetcher = typeof fetch;

function archiveBlob(archive: Uint8Array): Blob {
  const buffer = new ArrayBuffer(archive.byteLength);
  new Uint8Array(buffer).set(archive);
  return new Blob([buffer], { type: "application/zip" });
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractAppEnvironment(response: JsonRecord): JsonRecord {
  const data = isRecord(response.data) ? response.data : response;
  for (const key of ["vars", "variables", "env"]) {
    if (isRecord(data[key])) return data[key] as JsonRecord;
  }
  const metadata = new Set(["status", "statusCode", "message", "app", "id"]);
  const entries = Object.entries(data).filter(([key]) => !metadata.has(key));
  if (entries.every(([, value]) => typeof value === "string")) return Object.fromEntries(entries);
  throw new TRPCError({ code: "BAD_GATEWAY", message: "Não foi possível ler as variáveis da app sem risco de sobrescrever configurações." });
}

function providerError(status: number): TRPCError {
  if (status === 401) return new TRPCError({ code: "UNAUTHORIZED", message: "O token da API Discloud foi recusado. Confira ou substitua a credencial segura." });
  if (status === 403) return new TRPCError({ code: "FORBIDDEN", message: "A conta Discloud não permite esta operação ou não tem o recurso necessário." });
  if (status === 404) return new TRPCError({ code: "NOT_FOUND", message: "O aplicativo NuvemBot não foi encontrado na Discloud." });
  if (status === 429) return new TRPCError({ code: "TOO_MANY_REQUESTS", message: "A Discloud limitou temporariamente as chamadas. Aguarde e tente novamente." });
  if (status >= 500) return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "A API Discloud está indisponível no momento." });
  return new TRPCError({ code: "BAD_GATEWAY", message: "A API Discloud recusou a operação. Nenhum detalhe sensível foi exibido." });
}

class DiscloudClient {
  constructor(private readonly token: string, private readonly fetcher: Fetcher = fetch) {}

  private async request(path: string, options: { method?: string; json?: unknown; form?: FormData } = {}): Promise<JsonRecord> {
    const headers = new Headers({ "api-token": this.token });
    let body: BodyInit | undefined;
    if (options.form) {
      body = options.form;
    } else if (options.json !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.json);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.fetcher(`${API_BASE}${path}`, {
        method: options.method ?? "GET",
        headers,
        body,
        signal: controller.signal,
      });
    } catch {
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Não foi possível conectar à API Discloud. Tente novamente mais tarde." });
    } finally {
      clearTimeout(timeout);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw providerError(response.status || 502);
    }
    if (!isRecord(data)) throw providerError(response.status || 502);
    const providerStatus = typeof data.status === "string" ? data.status.toLowerCase() : "";
    const bodyStatus = typeof data.statusCode === "number" ? data.statusCode : 200;
    if (!response.ok || providerStatus === "error" || bodyStatus >= 400) {
      throw providerError(response.status >= 400 ? response.status : bodyStatus);
    }
    return data;
  }

  async currentUser(): Promise<AccountRecord> {
    const data = await this.request("/user");
    const user = isRecord(data.user) ? data.user : data;
    if (typeof user.userID !== "string" || !/^\d{3,32}$/.test(user.userID)) {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "A resposta da conta Discloud não pôde ser validada." });
    }
    return user as AccountRecord;
  }

  async applications(): Promise<AppRecord[]> {
    const data = await this.request("/app/all");
    const apps = data.apps;
    if (Array.isArray(apps)) return apps.filter(isRecord) as AppRecord[];
    if (isRecord(apps)) {
      if (typeof apps.id === "string") return [apps as AppRecord];
      return Object.values(apps).filter(isRecord) as AppRecord[];
    }
    return [];
  }

  async appEnvironment(appId: string): Promise<JsonRecord> {
    const data = await this.request(`/env/app/${encodeURIComponent(appId)}`);
    return extractAppEnvironment(data);
  }

  async setAppEnvironment(appId: string, variables: JsonRecord): Promise<void> {
    await this.request(`/env/app/${encodeURIComponent(appId)}`, { method: "PUT", json: { vars: variables } });
  }

  async appInfo(appId: string): Promise<AppRecord> {
    const data = await this.request(`/app/${encodeURIComponent(appId)}`);
    const app: unknown = Array.isArray(data.apps) ? data.apps[0] : isRecord(data.apps) ? data.apps : isRecord(data.app) ? data.app : data;
    if (!isRecord(app) || typeof app.id !== "string") throw new TRPCError({ code: "BAD_GATEWAY", message: "A Discloud retornou um estado de app inválido." });
    return app as AppRecord;
  }

  async appStatus(appId: string): Promise<JsonRecord> {
    const data = await this.request(`/app/${encodeURIComponent(appId)}/status`);
    const status = Array.isArray(data.apps) ? data.apps[0] : isRecord(data.apps) ? data.apps : data;
    return isRecord(status) ? status : {};
  }

  async uploadArchive(archive: Uint8Array): Promise<string> {
    const form = new FormData();
    form.append("file", archiveBlob(archive), "nuvembot-discord.zip");
    const data = await this.request("/upload", { method: "POST", form });
    const app = isRecord(data.app) ? data.app : null;
    if (!app || typeof app.id !== "string") {
      throw new TRPCError({ code: "BAD_GATEWAY", message: "A Discloud não confirmou o ID do aplicativo criado." });
    }
    return app.id;
  }

  async commitArchive(appId: string, archive: Uint8Array): Promise<void> {
    const form = new FormData();
    form.append("file", archiveBlob(archive), "nuvembot-discord.zip");
    await this.request(`/app/${encodeURIComponent(appId)}/commit`, { method: "PUT", form });
  }

  async control(appId: string, action: "start" | "stop" | "restart"): Promise<void> {
    await this.request(`/app/${encodeURIComponent(appId)}/${action}`, { method: "PUT" });
  }
}

function getClient(): DiscloudClient {
  const token = process.env.DISCLOUD_API_TOKEN?.trim();
  if (!token) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "A credencial segura da API Discloud ainda não está configurada." });
  return new DiscloudClient(token);
}

function requireBotToken(): string {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "O token do bot Discord ainda não está configurado por formulário protegido." });
  return token;
}

function isBot(app: AppRecord): boolean {
  return app.type === 0 || app.type === "0" || app.type === "bot";
}

function selectNamedBot(apps: AppRecord[], name: string): AppRecord | null {
  const matches = apps.filter(app => app.name === name);
  if (matches.length > 1) throw new TRPCError({ code: "CONFLICT", message: "Há mais de um aplicativo com o identificador NuvemBot; nenhuma ação foi executada." });
  if (matches.length === 1 && !isBot(matches[0])) {
    throw new TRPCError({ code: "CONFLICT", message: "O identificador reservado do NuvemBot já pertence a outro tipo de app; nenhuma ação foi executada." });
  }
  return matches[0] ?? null;
}

function mergeBotEnvironment(existing: JsonRecord, token: string): JsonRecord {
  return { ...existing, [BOT_TOKEN_KEY]: token, [MANAGED_MARKER]: "true" };
}

async function findApp(client: DiscloudClient, userId: string): Promise<{ name: string; app: AppRecord | null }> {
  const name = getManagedBotName(userId);
  return { name, app: selectNamedBot(await client.applications(), name) };
}

async function assertManaged(client: DiscloudClient, appId: string): Promise<JsonRecord> {
  const variables = await client.appEnvironment(appId);
  if (variables[MANAGED_MARKER] !== "true") {
    throw new TRPCError({ code: "CONFLICT", message: "O app encontrado não tem a marca de propriedade do NuvemBot; nenhuma alteração foi feita." });
  }
  return variables;
}

export type DiscloudOverview = {
  configured: boolean;
  botTokenConfigured: boolean;
  account: null | { username: string | null; plan: string | null; ramUsedMb: number | null; totalRamMb: number | null };
  bot: null | { id: string; name: string; managed: boolean; online: boolean | null; ramMb: number | null; language: string | null; memory: string | null; cpu: string | null };
};

export async function getDiscloudOverview(): Promise<DiscloudOverview> {
  const configured = Boolean(process.env.DISCLOUD_API_TOKEN?.trim());
  const botTokenConfigured = Boolean(process.env.DISCORD_BOT_TOKEN?.trim());
  if (!configured) return { configured: false, botTokenConfigured, account: null, bot: null };

  const client = getClient();
  const user = await client.currentUser();
  const { app } = await findApp(client, String(user.userID));
  const account = {
    username: typeof user.username === "string" ? user.username : null,
    plan: typeof user.plan === "string" ? user.plan : null,
    ramUsedMb: typeof user.ramUsedMb === "number" ? user.ramUsedMb : null,
    totalRamMb: typeof user.totalRamMb === "number" ? user.totalRamMb : null,
  };
  if (!app || typeof app.id !== "string") return { configured, botTokenConfigured, account, bot: null };

  const variables = await client.appEnvironment(app.id);
  const managed = variables[MANAGED_MARKER] === "true";
  if (!managed) {
    return {
      configured,
      botTokenConfigured,
      account,
      bot: { id: app.id, name: String(app.name ?? ""), managed: false, online: null, ramMb: null, language: null, memory: null, cpu: null },
    };
  }
  const [details, status] = await Promise.all([client.appInfo(app.id), client.appStatus(app.id)]);
  return {
    configured,
    botTokenConfigured,
    account,
    bot: {
      id: app.id,
      name: String(app.name ?? ""),
      managed: true,
      online: typeof details.online === "boolean" ? details.online : null,
      ramMb: typeof details.ram === "number" ? details.ram : null,
      language: typeof details.lang === "string" ? details.lang : null,
      memory: typeof status.memory === "string" ? status.memory : null,
      cpu: typeof status.cpu === "string" ? status.cpu : null,
    },
  };
}

type BotAction = "start" | "stop" | "restart" | "deploy";
let operationQueue: Promise<unknown> = Promise.resolve();

function serializeOperation<T>(operation: () => Promise<T>): Promise<T> {
  const next = operationQueue.then(operation, operation);
  operationQueue = next.then(() => undefined, () => undefined);
  return next;
}

async function runDeploy(): Promise<{ success: true; online: boolean | null }> {
  const token = requireBotToken();
  const client = getClient();
  const user = await client.currentUser();
  const { name, app: existing } = await findApp(client, String(user.userID));
  const archive = buildDiscordBotArchive(String(user.userID));
  let appId: string;
  let variables: JsonRecord = {};

  if (existing) {
    if (typeof existing.id !== "string") throw new TRPCError({ code: "BAD_GATEWAY", message: "A Discloud app não tem um ID válido." });
    appId = existing.id;
    variables = await assertManaged(client, appId);
    await client.commitArchive(appId, archive);
  } else {
    appId = await client.uploadArchive(archive);
  }

  await client.setAppEnvironment(appId, mergeBotEnvironment(variables, token));
  await client.control(appId, existing ? "restart" : "start");
  const details = await client.appInfo(appId);
  return { success: true, online: typeof details.online === "boolean" ? details.online : null };
}

async function runControl(action: Exclude<BotAction, "deploy">): Promise<{ success: true }> {
  const client = getClient();
  const user = await client.currentUser();
  const { app } = await findApp(client, String(user.userID));
  if (!app || typeof app.id !== "string") throw new TRPCError({ code: "NOT_FOUND", message: "O bot NuvemBot ainda não foi criado na Discloud." });
  await assertManaged(client, app.id);
  await client.control(app.id, action);
  return { success: true };
}

export function deployNuvemBotDiscord(): Promise<{ success: true; online: boolean | null }> {
  return serializeOperation(runDeploy);
}

export function controlNuvemBotDiscord(action: "start" | "stop" | "restart"): Promise<{ success: true }> {
  return serializeOperation(() => runControl(action));
}

export const discloudTestHelpers = { isBot, getManagedBotName, selectNamedBot, mergeBotEnvironment, extractAppEnvironment };
