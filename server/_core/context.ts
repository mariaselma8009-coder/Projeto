import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { authenticateAdminRequest, type AdminUser } from "./adminAuth";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: AdminUser | null;
};

export async function createContext(
  opts: CreateExpressContextOptions,
): Promise<TrpcContext> {
  let user: AdminUser | null = null;
  try {
    user = await authenticateAdminRequest(opts.req);
  } catch {
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
