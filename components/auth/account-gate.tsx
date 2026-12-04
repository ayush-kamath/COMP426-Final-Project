"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { TextField } from "@/components/ui/text-field";
import { api } from "@/utils/trpc/api";

export function AccountGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const profile = api.profiles.getAuthedUserProfile.useQuery(undefined, {
    enabled: !!user,
    retry: false,
  });
  if (loading) return <Notice>Checking your account…</Notice>;
  if (!user)
    return (
      <Panel
        title="Sign in to continue"
        description="Save games, earn points, and keep track of your fleet."
      >
        <div className="actions">
          <Button asChild>
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/register">Create account</Link>
          </Button>
        </div>
      </Panel>
    );
  if (profile.isPending) return <Notice>Loading your profile…</Notice>;
  if (profile.error?.data?.code === "NOT_FOUND")
    return (
      <ProfileSetup
        initialUsername={
          typeof user.user_metadata.username === "string"
            ? user.user_metadata.username
            : ""
        }
      />
    );
  if (profile.error)
    return (
      <div className="stack">
        <Notice error>
          We couldn’t load your profile. {profile.error.message}
        </Notice>
        <Button variant="outline" onClick={() => void profile.refetch()}>
          Try again
        </Button>
      </div>
    );
  return children;
}

function ProfileSetup({ initialUsername }: { initialUsername: string }) {
  const [username, setUsername] = useState(initialUsername);
  const utils = api.useUtils();
  const create = api.profiles.handleNewUser.useMutation({
    onSuccess: () => utils.profiles.getAuthedUserProfile.invalidate(),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create.mutate({ username: username.trim() });
  }
  return (
    <Panel
      title="Choose your player name"
      description="This name appears on your profile and the leaderboard."
    >
      <form onSubmit={submit} className="form-stack">
        <TextField
          label="Player name"
          name="username"
          autoComplete="nickname"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          maxLength={32}
          required
        />
        {create.error && <Notice error>{create.error.message}</Notice>}
        <Button disabled={create.isPending || !username.trim()}>
          {create.isPending ? "Creating profile…" : "Save player name"}
        </Button>
      </form>
    </Panel>
  );
}
