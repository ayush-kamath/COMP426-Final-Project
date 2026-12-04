import { asc, desc, sql } from "drizzle-orm";
import { z } from "zod";
import { createTRPCRouter, databaseProcedure } from "@/server/api/trpc";
import { users } from "@/server/db/schema";

export const leaderboardRouter = createTRPCRouter({
  getLeaderboard: databaseProcedure
    .output(
      z.object({
        players: z.array(
          z.object({
            userId: z.uuid(),
            username: z.string(),
            totalPoints: z.number().int().nonnegative(),
            rank: z.number().int().positive(),
          }),
        ),
      }),
    )
    .query(async ({ ctx }) => ({
      players: await ctx.db
        .select({
          userId: users.id,
          username: users.username,
          totalPoints: users.totalScore,
          rank: sql<number>`rank() over (order by ${users.totalScore} desc)`.mapWith(
            Number,
          ),
        })
        .from(users)
        .orderBy(desc(users.totalScore), asc(users.username), asc(users.id)),
    })),
});
