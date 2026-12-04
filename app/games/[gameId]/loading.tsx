import type { ReactElement } from "react";

export default function LoadingGame(): ReactElement {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <p role="status" className="text-muted-foreground">
        Loading your fleet…
      </p>
    </main>
  );
}
