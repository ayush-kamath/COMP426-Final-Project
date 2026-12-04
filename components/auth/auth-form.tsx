"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Notice, Panel } from "@/components/ui/panel";
import { TextField } from "@/components/ui/text-field";

export function AuthForm({
  register = false,
  confirmationFailed = false,
}: {
  register?: boolean;
  confirmationFailed?: boolean;
}) {
  const { client, user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState(
    confirmationFailed
      ? "The confirmation link could not be verified. Please sign in or try your email link again."
      : "",
  );
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending) return;
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email")).trim();
    const password = String(values.get("password"));
    setPending(true);
    setError("");
    setMessage("");
    try {
      if (register) {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: { username: String(values.get("username")).trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("Check your email to confirm your account, then sign in.");
          return;
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
      router.replace("/");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "We couldn’t sign you in. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  if (loading) return <Notice>Checking your account…</Notice>;
  if (user)
    return (
      <Panel title="You’re signed in">
        <Button asChild>
          <Link href="/">Go to games</Link>
        </Button>
      </Panel>
    );
  return (
    <div className="auth-container">
      <Panel
        title={register ? "Create an account" : "Welcome back"}
        description={
          register
            ? "Save your games and join the leaderboard."
            : "Sign in to pick up where you left off."
        }
      >
        {!client && (
          <Notice>
            Account access is unavailable until Supabase is configured.
          </Notice>
        )}
        <form onSubmit={submit} className="form-stack">
          {register && (
            <TextField
              label="Player name"
              name="username"
              autoComplete="nickname"
              minLength={1}
              maxLength={32}
              required
            />
          )}
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 8 : undefined}
            hint={register ? "Use at least 8 characters." : undefined}
            required
          />
          {error && <Notice error>{error}</Notice>}
          {message && <Notice>{message}</Notice>}
          <Button disabled={!client || pending}>
            {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
          </Button>
        </form>
        <p className="form-footer">
          {register ? "Already have an account? " : "New to Battleship? "}
          <Link href={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </Panel>
    </div>
  );
}
