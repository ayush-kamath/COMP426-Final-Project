import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createCaller } from "@/server/api/root";
import { findProfile } from "@/server/auth/profile";
import { getSubject } from "@/utils/supabase/auth";

export const requireSubject = cache(async () => {
  const subject = await getSubject();
  if (!subject) redirect("/login");
  return subject;
});

export const getCurrentProfile = cache(async () => {
  const subject = await requireSubject();
  return findProfile(createCaller({ subject }).profiles);
});
