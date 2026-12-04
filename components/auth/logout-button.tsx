"use client";

import { useActionState } from "react";
import { logout } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import type { AuthFormState } from "@/server/models/auth";

export function LogoutButton() {
  const [state, action, pending] = useActionState<AuthFormState>(logout, {});
  return (
    <form action={action} className="space-y-2">
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      <p aria-live="polite" className="text-destructive text-sm">
        {state.error}
      </p>
    </form>
  );
}
