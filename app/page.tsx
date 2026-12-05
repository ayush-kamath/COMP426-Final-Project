import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactElement } from "react";
import { LogoutButton } from "@/components/auth/logout-button";
import { NewGame } from "@/components/game/new-game";
import { GameHistory } from "@/components/game/game-history";
import { PlayerSummary } from "@/components/profile/player-summary";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/server/auth/session";

export default async function HomePage(): Promise<ReactElement> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/profile/setup");

  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <h1 className="text-2xl font-semibold">Battleship Online</h1>
        <div className="flex flex-wrap items-start gap-2">
          <Button asChild variant="outline">
            <Link href="/leaderboard">Leaderboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/friends">Following list</Link>
          </Button>
          <LogoutButton />
        </div>
      </header>
      <PlayerSummary initialProfile={profile} />
      <NewGame />
      <GameHistory key={profile.id} viewerId={profile.id} />
    </main>
  );
}
