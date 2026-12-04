"use client";

import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-sm space-y-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Unable to load this page</h1>
      <p className="text-muted-foreground text-sm">
        There was a problem loading your account. Please try again.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
      <LogoutButton />
    </main>
  );
}
