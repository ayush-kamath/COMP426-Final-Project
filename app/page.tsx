import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentProfile } from "@/server/auth/session";

export default async function HomePage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/profile/setup");

  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <h1 className="text-2xl font-semibold">Battleship Online</h1>
        <LogoutButton />
      </header>
      <section className="space-y-4" aria-labelledby="welcome">
        <h2 id="welcome" className="text-xl font-medium">
          Welcome, {profile.username}.
        </h2>
        <dl className="grid grid-cols-2 gap-4 rounded-md border p-4">
          <div>
            <dt className="text-muted-foreground text-sm">Total points</dt>
            <dd className="mt-1 text-2xl font-semibold">
              {profile.totalPoints}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Games played</dt>
            <dd className="mt-1 text-2xl font-semibold">
              {profile.totalGamesPlayed}
            </dd>
          </div>
        </dl>
        <p className="text-muted-foreground text-sm">
          Your account is ready. Game setup and the battle board are coming
          next.
        </p>
      </section>
    </main>
  );
}
