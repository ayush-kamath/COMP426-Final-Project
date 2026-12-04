import "server-only";
import type { User } from "@supabase/supabase-js";
import { TRPCError } from "@trpc/server";
import type { createCaller } from "@/server/api/root";
import { NewUserInputSchema } from "@/server/models/profile";

type ProfileProcedures = Pick<
  ReturnType<typeof createCaller>["profiles"],
  "getAuthedUserProfile" | "handleNewUser"
>;

export async function findProfile(profiles: ProfileProcedures) {
  try {
    return await profiles.getAuthedUserProfile();
  } catch (error) {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}

// Metadata supplies only a display name. The caller's verified session owns the row.
export async function initializeProfile(
  user: Pick<User, "user_metadata">,
  profiles: ProfileProcedures,
) {
  if (await findProfile(profiles)) return true;

  const input = NewUserInputSchema.safeParse({
    username: user.user_metadata.username,
  });
  if (!input.success) return false;

  await profiles.handleNewUser(input.data);
  return true;
}
