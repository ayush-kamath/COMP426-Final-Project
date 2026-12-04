"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { AccountGate } from "@/components/auth/account-gate";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice, Panel } from "@/components/ui/panel";
import { TextField } from "@/components/ui/text-field";
import { api } from "@/utils/trpc/api";

export function Friends() {
  return (
    <AccountGate>
      <FriendsContent />
    </AccountGate>
  );
}

function FriendsContent() {
  const friends = api.profiles.getFriends.useQuery(undefined, { retry: false });
  const utils = api.useUtils();
  const [friendId, setFriendId] = useState("");
  const [validationError, setValidationError] = useState("");
  const add = api.profiles.addFriend.useMutation({
    onSuccess: async () => {
      setFriendId("");
      await utils.profiles.getFriends.invalidate();
    },
  });
  const remove = api.profiles.removeFriend.useMutation({
    onSuccess: () => utils.profiles.getFriends.invalidate(),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!z.uuid().safeParse(friendId.trim()).success) {
      setValidationError(
        "Enter a valid player ID. You can find it on their profile.",
      );
      return;
    }
    setValidationError("");
    add.mutate({ friendId: friendId.trim() });
  }
  return (
    <div className="two-columns">
      <Panel title="Your friends">
        {friends.isPending ? (
          <Notice>Loading friends…</Notice>
        ) : friends.error ? (
          <div className="stack">
            <Notice error>We couldn’t load your friends.</Notice>
            <Button variant="outline" onClick={() => void friends.refetch()}>
              Try again
            </Button>
          </div>
        ) : friends.data.friends.length === 0 ? (
          <EmptyState>
            Your friends list is empty. Add a player using their player ID, or
            visit a profile from the leaderboard.
          </EmptyState>
        ) : (
          <ul className="player-list">
            {friends.data.friends.map((friend) => (
              <li key={friend.id}>
                <div>
                  <Link href={`/players/${friend.id}`}>{friend.username}</Link>
                  <p className="text-muted-foreground">
                    {friend.totalPoints.toLocaleString()} points
                  </p>
                </div>
                <Button
                  variant="outline"
                  disabled={remove.isPending}
                  aria-label={`Remove ${friend.username} from friends`}
                  onClick={() => remove.mutate({ friendId: friend.id })}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
        {remove.error && <Notice error>{remove.error.message}</Notice>}
      </Panel>
      <Panel title="Add a friend">
        <form className="form-stack" onSubmit={submit}>
          <TextField
            label="Player ID"
            value={friendId}
            onChange={(event) => setFriendId(event.target.value)}
            error={validationError}
            hint="Players can share the ID from their profile."
            required
          />
          {add.error && <Notice error>{add.error.message}</Notice>}
          {add.isSuccess && <Notice>Friend added.</Notice>}
          <Button disabled={add.isPending}>
            {add.isPending ? "Adding friend…" : "Add friend"}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
