import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getSubject } from "@/utils/supabase/auth";

export default async function LoginPage() {
  if (await getSubject()) redirect("/");
  return (
    <main className="grid min-h-svh place-items-center px-4 py-8 sm:px-6">
      <section
        aria-labelledby="sign-in-heading"
        className="bg-card w-full max-w-[26rem] overflow-clip rounded-lg border"
      >
        <header className="console-panel flex flex-wrap items-center justify-between gap-3 px-5 py-6 sm:px-7">
          <div className="space-y-1.5">
            <p className="text-muted-foreground text-sm">Battleship Online</p>
            <h1
              id="sign-in-heading"
              className="text-3xl leading-tight font-bold"
            >
              Sign in
            </h1>
          </div>
          <Link
            href="/leaderboard"
            className="text-muted-foreground hover:text-foreground ml-auto py-2 text-sm underline underline-offset-4"
          >
            Leaderboard
          </Link>
        </header>
        <AuthForm mode="login" className="rounded-none border-0 sm:p-7" />
        <nav className="flex justify-center border-t px-5 py-3 text-sm sm:px-7">
          <Link
            href="/signup"
            className="py-1 font-medium underline underline-offset-4"
          >
            Create account
          </Link>
        </nav>
      </section>
    </main>
  );
}
