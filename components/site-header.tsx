"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/panel";

const links = [
  { href: "/", label: "Play" },
  { href: "/history", label: "History" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/friends", label: "Friends" },
  { href: "/profile", label: "Profile" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, client, loading } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function signOut() {
    if (!client) return;
    setPending(true);
    setError("");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      router.push("/login");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Couldn’t sign out. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="wordmark">
          Battleship <span>Online</span>
        </Link>
        <nav aria-label="Main navigation">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={
                (
                  href === "/"
                    ? pathname === "/" || pathname.startsWith("/games/")
                    : pathname.startsWith(href)
                )
                  ? "page"
                  : undefined
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-account">
          {!loading &&
            (user ? (
              <Button
                variant="outline"
                onClick={() => void signOut()}
                disabled={pending}
              >
                {pending ? "Signing out…" : "Sign out"}
              </Button>
            ) : (
              <Button variant="outline" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            ))}
        </div>
      </div>
      {error && (
        <div className="header-error">
          <Notice error>{error}</Notice>
        </div>
      )}
    </header>
  );
}
