import { TRPCError } from "@trpc/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactElement } from "react";
import { GameSession } from "@/components/game/game-session";
import { createCaller } from "@/server/api/root";
import { getCurrentProfile, requireSubject } from "@/server/auth/session";
import { GameIdInputSchema } from "@/server/models/game";

type GamePageProps = {
  params: Promise<{ gameId: string }>;
};

export default async function GamePage({
  params,
}: GamePageProps): Promise<ReactElement> {
  const subject = await requireSubject();
  const profile = await getCurrentProfile();
  if (!profile) redirect("/profile/setup");
  const input = GameIdInputSchema.safeParse(await params);
  if (!input.success) notFound();

  const game = await createCaller({ subject })
    .games.getGame(input.data)
    .catch((error: unknown) => {
      if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
      throw error;
    });

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <Link
        href="/"
        className="text-muted-foreground inline-block text-sm underline-offset-4 hover:underline"
      >
        Back to home
      </Link>
      <GameSession key={game.gameId} initialGame={game} />
    </main>
  );
}
