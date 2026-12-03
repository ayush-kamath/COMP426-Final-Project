import "server-only";
import type { Subject } from "@/server/models/auth";
import { createSupabaseServerClient } from "@/utils/supabase/clients/server";
import { getSupabaseConfig } from "@/utils/supabase/config";

export async function getSubject(): Promise<Subject | null> {
  if (!getSupabaseConfig()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims.sub) {
    return null;
  }

  return { id: data.claims.sub };
}
