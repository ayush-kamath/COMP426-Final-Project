"use client";

import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-sm space-y-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Couldn’t load this page</h1>
      <Button onClick={retry}>Load page again</Button>
      <LogoutButton />
    </main>
  );
}
