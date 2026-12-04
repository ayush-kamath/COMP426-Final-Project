"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AccountGate } from "@/components/auth/account-gate";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { TextField } from "@/components/ui/text-field";
import { PlayerAvatar } from "@/components/players/player-avatar";
import { api } from "@/utils/trpc/api";

export function OwnProfile() {
  return (
    <AccountGate>
      <OwnProfileContent />
    </AccountGate>
  );
}

function OwnProfileContent() {
  const profile = api.profiles.getAuthedUserProfile.useQuery();
  if (!profile.data) return <Notice>Loading your profile…</Notice>;
  return (
    <div className="two-columns">
      <ProfileDetails {...profile.data} />
      <AvatarForm
        key={profile.data.avatarUrl}
        avatarUrl={profile.data.avatarUrl}
      />
    </div>
  );
}

function ProfileDetails({
  id,
  username,
  avatarUrl,
  totalPoints,
  totalGamesPlayed,
}: {
  id: string;
  username: string;
  avatarUrl: string | null;
  totalPoints: number;
  totalGamesPlayed?: number;
}) {
  return (
    <Panel title="Player profile">
      <div className="stack">
        <div className="profile-heading">
          <PlayerAvatar username={username} avatarUrl={avatarUrl} />
          <h3>{username}</h3>
        </div>
        <dl className="profile-stats">
          <div>
            <dt>Lifetime points</dt>
            <dd>{totalPoints.toLocaleString()}</dd>
          </div>
          {totalGamesPlayed !== undefined && (
            <div>
              <dt>Games played</dt>
              <dd>{totalGamesPlayed}</dd>
            </div>
          )}
        </dl>
        <div className="field">
          <span className="field-label">Player ID</span>
          <p className="player-id">{id}</p>
          <p className="field-hint">
            Share this ID so other players can add you.
          </p>
        </div>
      </div>
    </Panel>
  );
}

function AvatarForm({ avatarUrl }: { avatarUrl: string | null }) {
  const [url, setUrl] = useState(avatarUrl ?? "");
  const utils = api.useUtils();
  const update = api.profiles.updateAvatar.useMutation({
    onSuccess: () => utils.profiles.invalidate(),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update.mutate({ avatarUrl: url.trim() || null });
  }
  return (
    <Panel title="Profile picture">
      <form className="form-stack" onSubmit={submit}>
        <TextField
          label="Image URL"
          type="url"
          value={url}
          maxLength={2048}
          onChange={(event) => setUrl(event.target.value)}
          hint="Use the HTTPS URL of an uploaded image. Leave empty to remove your picture."
        />
        {update.error && <Notice error>{update.error.message}</Notice>}
        {update.isSuccess && <Notice>Profile picture saved.</Notice>}
        <Button disabled={update.isPending}>
          {update.isPending ? "Saving…" : "Save picture"}
        </Button>
      </form>
    </Panel>
  );
}

export function PublicProfile({ userId }: { userId: string }) {
  const { user } = useAuth();
  const profile = api.profiles.getProfile.useQuery(
    { userId },
    { retry: false },
  );
  if (profile.isPending) return <Notice>Loading player…</Notice>;
  if (profile.error) return <Notice error>{profile.error.message}</Notice>;
  return (
    <div className="stack">
      <ProfileDetails {...profile.data} />
      {user && user.id !== userId ? (
        <AccountGate>
          <FriendAction userId={userId} />
        </AccountGate>
      ) : !user ? (
        <p>
          <Link href="/login">Sign in</Link> to add this player as a friend.
        </p>
      ) : (
        <Link href="/profile">Edit your profile picture</Link>
      )}
    </div>
  );
}

function FriendAction({ userId }: { userId: string }) {
  const utils = api.useUtils();
  const friends = api.profiles.getFriends.useQuery(undefined, { retry: false });
  const add = api.profiles.addFriend.useMutation({
    onSuccess: () => utils.profiles.getFriends.invalidate(),
  });
  const remove = api.profiles.removeFriend.useMutation({
    onSuccess: () => utils.profiles.getFriends.invalidate(),
  });
  const isFriend = friends.data?.friends.some((friend) => friend.id === userId);
  return (
    <div className="stack">
      {friends.error && (
        <Notice error>We couldn’t load your friends list.</Notice>
      )}
      {(add.error || remove.error) && (
        <Notice error>{add.error?.message ?? remove.error?.message}</Notice>
      )}
      <Button
        variant={isFriend ? "outline" : "default"}
        disabled={!friends.data || add.isPending || remove.isPending}
        onClick={() =>
          isFriend
            ? remove.mutate({ friendId: userId })
            : add.mutate({ friendId: userId })
        }
      >
        {add.isPending || remove.isPending
          ? "Updating…"
          : isFriend
            ? "Remove friend"
            : "Add friend"}
      </Button>
    </div>
  );
}
