import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileSettings } from "@/components/profile/profile-settings";
import { getCurrentProfile } from "@/server/auth/session";

export default async function ProfileSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/profile/setup");

  return (
    <main className="mx-auto max-w-xl space-y-7 px-4 py-8 sm:px-6 sm:py-14">
      <header className="space-y-5">
        <Link
          href="/"
          className="text-muted-foreground inline-block text-sm underline-offset-4 hover:underline"
        >
          Back to home
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Profile settings
        </h1>
      </header>
      <ProfileSettings key={profile.id} initialProfile={profile} />
    </main>
  );
}
