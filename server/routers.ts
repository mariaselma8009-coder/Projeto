import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, publicProcedure, router } from "./_core/trpc";
import { ADMIN_SESSION_COOKIE, getAdminCookieOptions } from "./_core/adminAuth";
import { controlNuvemBotDiscord, deployNuvemBotDiscord, getDiscloudOverview } from "./discloud";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(ADMIN_SESSION_COOKIE, {
        ...getAdminCookieOptions(ctx.req),
        maxAge: 0,
      });
      ctx.res.setHeader("Cache-Control", "no-store");
      return { success: true } as const;
    }),
  }),

  discloud: router({
    overview: adminProcedure.query(() => getDiscloudOverview()),
    deploy: adminProcedure.mutation(() => deployNuvemBotDiscord()),
    start: adminProcedure.mutation(() => controlNuvemBotDiscord("start")),
    stop: adminProcedure.mutation(() => controlNuvemBotDiscord("stop")),
    restart: adminProcedure.mutation(() => controlNuvemBotDiscord("restart")),
  }),
});

export type AppRouter = typeof appRouter;
