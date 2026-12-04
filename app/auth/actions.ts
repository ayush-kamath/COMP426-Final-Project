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

function publicFormValues(formData: FormData) {
  const username = formData.get("username");
  const email = formData.get("email");
  return {
    username: typeof username === "string" ? username : undefined,
    email: typeof email === "string" ? email : undefined,
  };
}

function authError(error: { code?: string }, fallback: string) {
  switch (error.code) {
    case "invalid_credentials":
      return "The email or password is incorrect.";
    case "user_already_exists":
      return "An account already exists. Try signing in.";
    case "weak_password":
      return "Choose a stronger password.";
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    default:
      return fallback;
  }
}

async function profileDestination(user: User) {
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

export async function login(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = LoginInputSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) {
    return {
      fieldErrors: z.flattenError(input.error).fieldErrors,
      values: publicFormValues(formData),
    };
  }

  const values = { email: input.data.email };
  let destination: string;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword(input.data);
    if (error) {
      return {
        error: authError(error, "Unable to sign in. Please try again."),
        values,
      };
    }
    if (!data.user)
      return { error: "Unable to sign in. Please try again.", values };
    destination = await profileDestination(data.user);
  } catch {
    return { error: "Unable to reach sign in. Please try again.", values };
  }

  revalidatePath("/", "layout");
  redirect(destination);
}

export async function signup(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = SignupInputSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) {
    return {
      fieldErrors: z.flattenError(input.error).fieldErrors,
      values: publicFormValues(formData),
    };
  }

  const { username, email, password } = input.data;
  const values = { username, email };
  let destination: string;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    });
    if (error) {
      return {
        error: authError(
          error,
          "Unable to create your account. Please try again.",
        ),
        values,
      };
    }
    if (!data.session) {
      return {
        error: "Unable to finish signing up. Please try signing in.",
        values,
      };
    }
    destination = await profileDestination(data.session.user);
  } catch {
    return { error: "Unable to reach sign up. Please try again.", values };
  }

  revalidatePath("/", "layout");
  redirect(destination);
}

export async function completeProfile(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const subject = await requireSubject();
  const input = NewUserInputSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) {
    return {
      fieldErrors: z.flattenError(input.error).fieldErrors,
      values: publicFormValues(formData),
    };
  }

  try {
    await createCaller({ subject }).profiles.handleNewUser(input.data);
  } catch {
    return {
      error: "Unable to save your profile. Please try again.",
      values: input.data,
    };
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function logout(): Promise<AuthFormState> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return { error: "Unable to sign out. Please try again." };
  } catch {
    return { error: "Unable to sign out. Please try again." };
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
