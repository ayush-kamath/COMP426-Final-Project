import Link from "next/link";
import type { ReactElement } from "react";
import { Button } from "@/components/ui/button";

export default function GameNotFound(): ReactElement {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Game not found</h1>
      <p className="text-muted-foreground text-sm">
        This game is unavailable. Return home to choose one of your games or
        create a new one.
      </p>
      <Button asChild>
        <Link href="/">Back to home</Link>
      </Button>
    </main>
  );
}
