import type { Metadata } from "next";
import Link from "next/link";
import type { ReactElement } from "react";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { Button } from "@/components/ui/button";
import { getSubject } from "@/utils/supabase/auth";

export const metadata: Metadata = {
  title: "Leaderboard | Battleship Online",
  description: "See the global Battleship Online rankings by total points.",
};

export default async function LeaderboardPage(): Promise<ReactElement> {
  const subject = await getSubject();

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">Battleship Online</p>
          <h1 className="text-2xl font-semibold">Leaderboard</h1>
          <p className="text-muted-foreground text-sm">
            Players are ranked by total points. Tied scores share a rank.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/">Play Battleship</Link>
          </Button>
          {subject && (
            <Button asChild variant="outline" size="sm">
              <Link href="/friends">Following list</Link>
            </Button>
          )}
        </div>
      </header>
      <LeaderboardTable key={subject?.id} viewerId={subject?.id} />
    </main>
  );
}
