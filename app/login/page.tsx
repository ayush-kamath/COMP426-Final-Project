import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getSubject } from "@/utils/supabase/auth";

export default async function LoginPage() {
  if (await getSubject()) redirect("/");
  return (
    <main className="mx-auto max-w-sm space-y-6 px-4 py-16">
      <header className="space-y-2">
        <p className="text-muted-foreground text-sm">Battleship Online</p>
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <p className="text-muted-foreground text-sm">
          Sign in to save your games and scores.
        </p>
      </header>
      <AuthForm mode="login" />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-sm">
        <p>
          New player?{" "}
          <Link href="/signup" className="underline">
            Create an account
          </Link>
        </p>
        <Link href="/leaderboard" className="underline">
          Leaderboard
        </Link>
      </div>
    </main>
  );
}
