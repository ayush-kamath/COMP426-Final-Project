import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";
import { systemRouter } from "@/server/api/routers/system";
import { profilesRouter } from "@/server/api/routers/profiles";
import { gamesRouter } from "@/server/api/routers/games";
import { leaderboardRouter } from "@/server/api/routers/leaderboard";

export const appRouter = createTRPCRouter({
  system: systemRouter,
  profiles: profilesRouter,
  games: gamesRouter,
  leaderboard: leaderboardRouter,
});

export type AppRouter = typeof appRouter;
export const createCaller = createCallerFactory(appRouter);
