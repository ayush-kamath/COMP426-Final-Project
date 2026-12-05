"use client";

import type { ReactElement } from "react";
import { useFriends } from "@/components/friends/use-friends";
import { PlayerAvatar } from "@/components/profile/player-avatar";
import { Button } from "@/components/ui/button";
import { RetryNotice } from "@/components/ui/retry-notice";
import { api, type RouterOutputs } from "@/utils/trpc/api";

const formatPoints = new Intl.NumberFormat("en-US");

type LeaderboardTableProps = {
  viewerId?: string;
};

type RankedPlayer =
  RouterOutputs["leaderboard"]["getLeaderboard"]["players"][number];

export function LeaderboardTable({
  viewerId,
}: LeaderboardTableProps): ReactElement {
  const leaderboard = api.leaderboard.getLeaderboard.useQuery(undefined, {
    refetchOnMount: "always",
    retry: false,
  });
  const { query: friendsQuery, refresh } = useFriends(viewerId);
  const add = api.profiles.addFriend.useMutation({
    onSettled: refresh,
  });
  const players = leaderboard.data?.players;
  const friendIds = new Set(
    friendsQuery.data?.friends.map((friend) => friend.id),
  );
  const addFailed = add.isError && !friendIds.has(add.variables.friendId);
  const addDisabled =
    !friendsQuery.data || friendsQuery.isError || add.isPending;

  function renderFriendAction(player: RankedPlayer): ReactElement | null {
    if (!viewerId) return null;
    const isViewer = player.userId === viewerId;
    if (isViewer || friendIds.has(player.userId)) {
      return (
        <span className="text-muted-foreground text-xs">
          {isViewer ? "You" : "Following"}
        </span>
      );
    }
    const addingPlayer =
      add.isPending && add.variables.friendId === player.userId;
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Follow ${player.username}`}
        disabled={addDisabled}
        onClick={() => add.mutate({ viewerId, friendId: player.userId })}
      >
        {addingPlayer ? "Following…" : "Follow"}
      </Button>
    );
  }

  if (leaderboard.isPending) {
    return (
      <p
        role="status"
        className="text-muted-foreground bg-card rounded-lg border p-4 text-sm"
      >
        Loading rankings…
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {add.isSuccess ? "Player followed." : ""}
      </p>
      {leaderboard.isError && (
        <RetryNotice
          message={
            players?.length
              ? "Couldn’t refresh rankings."
              : "Couldn’t load rankings."
          }
          isRetrying={leaderboard.isFetching}
          onRetry={() => void leaderboard.refetch()}
          retryLabel="Refresh rankings"
        />
      )}
      {viewerId && friendsQuery.isError && (
        <RetryNotice
          message="Couldn’t check who you follow."
          isRetrying={friendsQuery.isFetching}
          onRetry={() => void friendsQuery.refetch()}
          retryLabel="Refresh following list"
        />
      )}
      {addFailed && (
        <p role="alert" className="text-destructive text-sm">
          Couldn’t follow this player. Try again.
        </p>
      )}
      {players && players.length > 0 && (
        <div className="bg-card rounded-lg border">
          <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Global player rankings</caption>
            <thead className="bg-muted/50">
              <tr>
                <th
                  scope="col"
                  className="w-16 px-3 py-3 font-medium sm:w-20 sm:px-4"
                >
                  Rank
                </th>
                <th scope="col" className="px-3 py-3 font-medium sm:px-4">
                  Player
                </th>
                <th
                  scope="col"
                  className="w-28 px-3 py-3 text-right font-medium sm:w-36 sm:px-4"
                >
                  Total points
                </th>
              </tr>
            </thead>
            <tbody className="divide-y border-t">
              {players.map((player) => (
                <tr key={player.userId}>
                  <td className="px-3 py-3 font-mono tabular-nums sm:px-4">
                    {player.rank}
                  </td>
                  <th
                    scope="row"
                    aria-label={player.username}
                    className="px-3 py-3 font-medium wrap-anywhere sm:px-4"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="flex min-w-0 items-center gap-2">
                        <PlayerAvatar
                          username={player.username}
                          url={player.avatarUrl}
                          className="size-8 text-xs"
                        />
                        <span>{player.username}</span>
                      </span>
                      {renderFriendAction(player)}
                    </div>
                  </th>
                  <td className="px-3 py-3 text-right font-mono whitespace-nowrap tabular-nums sm:px-4">
                    {formatPoints.format(player.totalPoints)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {players?.length === 0 && !leaderboard.isError && (
        <p className="text-muted-foreground bg-card rounded-lg border p-4 text-sm">
          No rankings yet
        </p>
      )}
    </div>
  );
}
