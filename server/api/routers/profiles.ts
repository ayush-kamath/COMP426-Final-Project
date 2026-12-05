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
  UpdateProfileInputSchema,
} from "@/server/models/profile";

const publicProfileColumns = {
  id: users.id,
  username: users.username,
  avatarUrl: users.avatarUrl,
  totalPoints: users.totalScore,
};

const FriendViewerSchema = z.object({ viewerId: z.uuid().optional() });
const FriendMutationSchema = FriendInputSchema.extend(FriendViewerSchema.shape);

function assertProfileViewer(subjectId: string, viewerId?: string): void {
  // Authorization comes from the session. The viewer ID detects a stale page.
  if (viewerId === undefined || viewerId === subjectId) return;
  throw new TRPCError({
    code: "FORBIDDEN",
    message: "Your account changed. Reload the page and try again.",
  });
}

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
    .input(FriendMutationSchema)
    .output(SuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.subject.id;
      assertProfileViewer(userId, input.viewerId);
      if (input.friendId === userId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You cannot follow yourself.",
        });
      }
      const profiles = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(inArray(users.id, [userId, input.friendId]));
      if (profiles.length !== 2) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Both users must have profiles before following a player.",
        });
      }
      await ctx.db
        .insert(friends)
        .values({ userId, friendId: input.friendId })
        .onConflictDoNothing();
      return { success: true };
    }),

  getFriends: protectedDatabaseProcedure
    .input(FriendViewerSchema.optional())
    .output(
      z.object({
        friends: z.array(
          ProfileSchema.pick({ id: true, username: true, totalPoints: true }),
        ),
      }),
    )
    .query(async ({ ctx, input }) => {
      assertProfileViewer(ctx.subject.id, input?.viewerId);
      const friendProfiles = await ctx.db
        .select({
          id: users.id,
          username: users.username,
          totalPoints: users.totalScore,
        })
        .from(friends)
        .innerJoin(users, eq(friends.friendId, users.id))
        .where(eq(friends.userId, ctx.subject.id))
        .orderBy(desc(users.totalScore), asc(users.username), asc(users.id));
      return { friends: friendProfiles };
    }),

  removeFriend: protectedDatabaseProcedure
    .input(FriendMutationSchema)
    .output(SuccessSchema)
    .mutation(async ({ ctx, input }) => {
      assertProfileViewer(ctx.subject.id, input.viewerId);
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

  updateProfile: protectedDatabaseProcedure
    .input(UpdateProfileInputSchema)
    .output(
      z.object({
        profile: ProfileSchema,
        replacedAvatarUrl: ProfileSchema.shape.avatarUrl,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      assertProfileViewer(ctx.subject.id, input.viewerId);
      const ownProfile = eq(users.id, ctx.subject.id);

      return ctx.db.transaction(async (tx) => {
        const [current] = await tx
          .select({ avatarUrl: users.avatarUrl })
          .from(users)
          .where(ownProfile)
          .for("update");
        if (!current) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Profile not found.",
          });
        }

        const { avatar, username } = input;
        const avatarChanged = avatar && avatar.avatarUrl !== current.avatarUrl;
        if (avatarChanged && avatar.previousUrl !== current.avatarUrl) {
          throw new TRPCError({
            code: "CONFLICT",
            message:
              "Your avatar changed in another tab. Reload and try again.",
          });
        }

        const [profile] = await tx
          .update(users)
          .set({ username, avatarUrl: avatar?.avatarUrl })
          .where(ownProfile)
          .returning(publicProfileColumns);
        return {
          profile,
          replacedAvatarUrl: avatarChanged ? current.avatarUrl : null,
        };
      });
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
