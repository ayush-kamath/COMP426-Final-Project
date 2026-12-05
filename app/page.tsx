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
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-10 sm:px-6">
      <nav className="flex flex-wrap items-start justify-end gap-2">
        <Button asChild variant="ghost">
          <Link href="/manual">Game manual</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/leaderboard">Leaderboard</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/friends">Following list</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/profile/settings">Profile settings</Link>
        </Button>
        <LogoutButton />
      </nav>
      <div className="grid border md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="console-panel flex min-w-0 flex-col justify-between gap-6 p-5 sm:p-8 lg:p-10">
          <h1 className="max-w-[12ch] text-[clamp(2.125rem,5.3vw,4.25rem)] leading-[0.98] font-bold tracking-[-0.07em]">
            Battleship Online
          </h1>
          <PlayerSummary initialProfile={profile} />
        </div>
        <NewGame />
      </div>
      <GameHistory key={profile.id} viewerId={profile.id} />
    </main>
  );
}
