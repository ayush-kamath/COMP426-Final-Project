import { z } from "zod";

export const ProfileSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
  totalPoints: z.number().int().nonnegative(),
});
export const AuthedProfileSchema = ProfileSchema.extend({
  totalGamesPlayed: z.number().int().nonnegative(),
});
export const NewUserInputSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Enter a display name.")
    .max(32, "Use 32 characters or fewer."),
});
export const FriendInputSchema = z.object({ friendId: z.uuid() });
export const SuccessSchema = z.object({ success: z.literal(true) });
export const AvatarInputSchema = z.object({
  avatarUrl: z
    .url({ protocol: /^https?$/ })
    .max(2048)
    .nullable(),
});

export const UpdateProfileInputSchema = z
  .object({
    viewerId: z.uuid(),
    username: NewUserInputSchema.shape.username.optional(),
    avatar: AvatarInputSchema.extend({
      previousUrl: ProfileSchema.shape.avatarUrl,
    }).optional(),
  })
  .refine(
    ({ username, avatar }) => username !== undefined || avatar !== undefined,
  );
