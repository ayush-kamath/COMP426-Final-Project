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
    .min(1, "Enter a username.")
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
