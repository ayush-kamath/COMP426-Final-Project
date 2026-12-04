import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  createTRPCRouter,
  databaseProcedure,
  protectedDatabaseProcedure,
} from "@/server/api/trpc";
import { friends, games, users } from "@/server/db/schema";
import {
  AuthedProfileSchema,
  AvatarInputSchema,
  FriendInputSchema,
  NewUserInputSchema,
  ProfileSchema,
  SuccessSchema,
} from "@/server/models/profile";

const publicProfileColumns = {
  id: users.id,
  username: users.username,
  avatarUrl: users.avatarUrl,
  totalPoints: users.totalScore,
};

export const profilesRouter = createTRPCRouter({
  getProfile: databaseProcedure
    .input(z.object({ userId: z.uuid() }))
    .output(ProfileSchema)
    .query(async ({ ctx, input }) => {
      const [profile] = await ctx.db
        .select(publicProfileColumns)
        .from(users)
        .where(eq(users.id, input.userId));
      if (!profile)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Profile not found.",
        });
      return profile;
    }),

  getAuthedUserProfile: protectedDatabaseProcedure
    .output(AuthedProfileSchema)
    .query(async ({ ctx }) => {
      const [profile] = await ctx.db
        .select({ ...publicProfileColumns, totalGamesPlayed: count(games.id) })
        .from(users)
        .leftJoin(
          games,
          and(
            eq(games.userId, users.id),
            inArray(games.status, ["completed", "forfeited"]),
          ),
        )
        .where(eq(users.id, ctx.subject.id))
        .groupBy(users.id);
      if (!profile)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Create your profile first with profiles.handleNewUser.",
        });
      return profile;
    }),

  handleNewUser: protectedDatabaseProcedure
    .input(NewUserInputSchema)
    .output(ProfileSchema.pick({ id: true, username: true }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .insert(users)
        .values({ id: ctx.subject.id, username: input.username })
        .onConflictDoNothing({ target: users.id });
      const [profile] = await ctx.db
        .select({ id: users.id, username: users.username })
        .from(users)
        .where(eq(users.id, ctx.subject.id));
      return profile;
    }),

  addFriend: protectedDatabaseProcedure
    .input(FriendInputSchema)
    .output(SuccessSchema)
    .mutation(async ({ ctx, input }) => {
      if (input.friendId === ctx.subject.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You cannot add yourself as a friend.",
        });
      }
      const profiles = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.id, [ctx.subject.id, input.friendId]));
      if (profiles.length !== 2) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Both users must have profiles before adding a friend.",
        });
      }
      await ctx.db
        .insert(friends)
        .values({ userId: ctx.subject.id, friendId: input.friendId })
        .onConflictDoNothing();
      return { success: true };
    }),

  getFriends: protectedDatabaseProcedure
    .output(
      z.object({
        friends: z.array(
          ProfileSchema.pick({ id: true, username: true, totalPoints: true }),
        ),
      }),
    )
    .query(async ({ ctx }) => ({
      friends: await ctx.db
        .select({
          id: users.id,
          username: users.username,
          totalPoints: users.totalScore,
        })
        .from(friends)
        .innerJoin(users, eq(friends.friendId, users.id))
        .where(eq(friends.userId, ctx.subject.id))
        .orderBy(desc(users.totalScore), asc(users.username), asc(users.id)),
    })),

  removeFriend: protectedDatabaseProcedure
    .input(FriendInputSchema)
    .output(SuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(friends)
        .where(
          and(
            eq(friends.userId, ctx.subject.id),
            eq(friends.friendId, input.friendId),
          ),
        );
      return { success: true };
    }),

  updateAvatar: protectedDatabaseProcedure
    .input(AvatarInputSchema)
    .output(SuccessSchema.extend({ avatarUrl: ProfileSchema.shape.avatarUrl }))
    .mutation(async ({ ctx, input }) => {
      const [profile] = await ctx.db
        .update(users)
        .set({ avatarUrl: input.avatarUrl })
        .where(eq(users.id, ctx.subject.id))
        .returning({ avatarUrl: users.avatarUrl });
      if (!profile)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Create your profile first with profiles.handleNewUser.",
        });
      return { success: true, avatarUrl: profile.avatarUrl };
    }),
});
