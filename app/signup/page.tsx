import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getSubject } from "@/utils/supabase/auth";

export default async function SignupPage() {
  if (await getSubject()) redirect("/");
  return (
    <main className="mx-auto max-w-sm space-y-6 px-4 py-16">
      <header className="space-y-2">
        <p className="text-muted-foreground text-sm">Battleship Online</p>
        <h1 className="text-2xl font-semibold">Create an account</h1>
        <p className="text-muted-foreground text-sm">
          Choose a username and sign up with your email.
        </p>
      </header>
      <AuthForm mode="signup" />
      <p className="text-sm">
        Already playing?{" "}
        <Link href="/login" className="underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
