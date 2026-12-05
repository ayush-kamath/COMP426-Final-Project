"use server";

import type { User } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createCaller } from "@/server/api/root";
import { initializeProfile } from "@/server/auth/profile";
import { requireSubject } from "@/server/auth/session";
import {
  LoginInputSchema,
  SignupInputSchema,
  type AuthFormState,
} from "@/server/models/auth";
import { NewUserInputSchema } from "@/server/models/profile";
import { createSupabaseServerClient } from "@/utils/supabase/clients/server";

function invalidForm(error: z.ZodError, formData: FormData): AuthFormState {
  const username = formData.get("username");
  const email = formData.get("email");
  return {
    fieldErrors: z.flattenError(error).fieldErrors,
    values: {
      username: typeof username === "string" ? username : undefined,
      email: typeof email === "string" ? email : undefined,
    },
  };
}

function authError(error: { code?: string }, fallback: string): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Email or password is incorrect. Check both and try again.";
    case "user_already_exists":
      return "An account already exists. Try signing in.";
    case "weak_password":
      return "Choose a stronger password.";
    case "over_request_rate_limit":
      return "Too many attempts. Wait a few minutes and try again.";
    default:
      return fallback;
  }
}

async function profileDestination(user: User): Promise<"/" | "/profile/setup"> {
  try {
    const ready = await initializeProfile(
      user,
      createCaller({ subject: { id: user.id } }).profiles,
    );
    return ready ? "/" : "/profile/setup";
  } catch {
    // Keep the successful login; profile setup can be retried independently.
    return "/profile/setup";
  }
}

function redirectAfterAuth(
  destination: "/" | "/profile/setup" | "/login",
): never {
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function login(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = LoginInputSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return invalidForm(input.error, formData);

  const values = { email: input.data.email };
  const fallback = "Couldn't sign in. Try again.";
  let destination: "/" | "/profile/setup";
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword(input.data);
    if (error) return { error: authError(error, fallback), values };
    if (!data.user) return { error: fallback, values };
    destination = await profileDestination(data.user);
  } catch {
    return { error: fallback, values };
  }

  redirectAfterAuth(destination);
}

export async function signup(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = SignupInputSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return invalidForm(input.error, formData);

  const { username, email, password } = input.data;
  const values = { username, email };
  const fallback = "Couldn't create your account. Try again.";
  let destination: "/" | "/profile/setup";
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    });
    if (error) return { error: authError(error, fallback), values };
    if (!data.session) {
      return {
        error: "Couldn't finish signing up. You can try signing in.",
        values,
      };
    }
    destination = await profileDestination(data.session.user);
  } catch {
    return { error: fallback, values };
  }

  redirectAfterAuth(destination);
}

export async function completeProfile(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const subject = await requireSubject();
  const input = NewUserInputSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return invalidForm(input.error, formData);

  try {
    await createCaller({ subject }).profiles.handleNewUser(input.data);
  } catch {
    return {
      error: "Couldn't save your display name. Try again.",
      values: input.data,
    };
  }
  redirectAfterAuth("/");
}

export async function logout(): Promise<AuthFormState> {
  const failure = { error: "Couldn't sign out. Try again." };
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return failure;
  } catch {
    return failure;
  }
  redirectAfterAuth("/login");
}
