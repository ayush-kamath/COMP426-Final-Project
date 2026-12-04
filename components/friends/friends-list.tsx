"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { useFriends } from "@/components/friends/use-friends";
import { Button } from "@/components/ui/button";
import { RetryNotice } from "@/components/ui/retry-notice";
import { api } from "@/utils/trpc/api";

const formatPoints = new Intl.NumberFormat("en-US");

type FriendsListProps = {
  viewerId: string;
};

export function FriendsList({ viewerId }: FriendsListProps): ReactElement {
  const { query: friendsQuery, refresh } = useFriends(viewerId);
  const remove = api.profiles.removeFriend.useMutation({
    onSettled: refresh,
  });
  const friends = friendsQuery.data?.friends ?? [];
  const removalTarget = remove.variables?.friendId;
  const removeFailed =
    remove.isError && friends.some((friend) => friend.id === removalTarget);
  const removeDisabled = remove.isPending || friendsQuery.isError;

  if (friendsQuery.isPending) {
    return (
      <p
        role="status"
        className="text-muted-foreground rounded-lg border p-4 text-sm"
      >
        Loading friends…
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {remove.isSuccess ? "Friend removed." : ""}
      </p>
      {friendsQuery.isError && (
        <RetryNotice
          message={
            friends.length
              ? "Could not refresh friends. Showing the last loaded list."
              : "Could not load your friends."
          }
          isRetrying={friendsQuery.isFetching}
          onRetry={() => void friendsQuery.refetch()}
        />
      )}
      {removeFailed && (
        <p role="alert" className="text-destructive text-sm">
          Could not remove this friend. Please try again.
        </p>
      )}
      {friends.length > 0 && (
        <ul aria-label="Your friends" className="divide-y rounded-lg border">
          {friends.map((friend) => (
            <li
              key={friend.id}
              className="flex items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0 wrap-anywhere">
                <p className="font-medium">{friend.username}</p>
                <p className="text-muted-foreground text-sm tabular-nums">
                  {formatPoints.format(friend.totalPoints)} total points
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Remove ${friend.username}`}
                disabled={removeDisabled}
                onClick={() => remove.mutate({ viewerId, friendId: friend.id })}
              >
                {remove.isPending && removalTarget === friend.id
                  ? "Removing…"
                  : "Remove"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {friends.length === 0 && !friendsQuery.isError && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-muted-foreground text-sm">
            No friends yet. Add players from the leaderboard to see their scores
            here.
          </p>
          <Button asChild size="sm">
            <Link href="/leaderboard">Find players</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
