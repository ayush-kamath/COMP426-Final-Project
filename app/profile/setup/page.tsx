import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentProfile } from "@/server/auth/session";

export default async function ProfileSetupPage() {
  if (await getCurrentProfile()) redirect("/");
  return (
    <main className="mx-auto max-w-sm space-y-6 px-4 py-16">
      <header className="space-y-2">
        <p className="text-muted-foreground text-sm">Battleship Online</p>
        <h1 className="text-2xl font-semibold">Finish your profile</h1>
        <p className="text-muted-foreground text-sm">
          You are signed in. Choose a public username to continue.
        </p>
      </header>
      <AuthForm mode="profile" />
      <LogoutButton />
    </main>
  );
}
