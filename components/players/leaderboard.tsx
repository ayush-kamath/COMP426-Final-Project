"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice, Panel } from "@/components/ui/panel";
import { api } from "@/utils/trpc/api";

export function Leaderboard() {
  const leaderboard = api.leaderboard.getLeaderboard.useQuery(undefined, {
    retry: false,
  });
  return (
    <Panel
      title="Player rankings"
      description="Ranked by lifetime points. Tied scores share a rank."
    >
      {leaderboard.isPending ? (
        <Notice>Loading leaderboard…</Notice>
      ) : leaderboard.error ? (
        <div className="stack">
          <Notice error>
            We couldn’t load the leaderboard. Please try again.
          </Notice>
          <Button variant="outline" onClick={() => void leaderboard.refetch()}>
            Try again
          </Button>
        </div>
      ) : leaderboard.data.players.length === 0 ? (
        <EmptyState>
          No players yet. Complete a game to start earning points.
        </EmptyState>
      ) : (
        <div className="table-wrapper">
          <table>
            <caption className="sr-only">
              Player rankings by lifetime score
            </caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Player</th>
                <th scope="col" className="numeric">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.data.players.map((player) => (
                <tr key={player.userId}>
                  <td>{player.rank}</td>
                  <td>
                    <Link href={`/players/${player.userId}`}>
                      {player.username}
                    </Link>
                  </td>
                  <td className="numeric">
                    {player.totalPoints.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
