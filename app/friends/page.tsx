import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactElement } from "react";
import { FriendsList } from "@/components/friends/friends-list";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Following list | Battleship Online",
  description: "See the players you follow and their total points.",
};

export default async function FriendsPage(): Promise<ReactElement> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/profile/setup");

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">Battleship Online</p>
          <h1 className="text-2xl font-semibold">Following list</h1>
          <p className="text-muted-foreground text-sm">
            See how the players you follow are scoring.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/">Back to home</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/leaderboard">Leaderboard</Link>
          </Button>
        </div>
      </header>
      <FriendsList key={profile.id} viewerId={profile.id} />
    </main>
  );
}
