import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TRPCReactProvider } from "@/utils/trpc/provider";
import "@/styles/globals.css";
import { AuthProvider } from "@/components/auth/auth-provider";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Battleship Online",
  description: "Play Battleship against computer opponents.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-svh antialiased">
        <TRPCReactProvider>
          <AuthProvider>
            <a className="skip-link" href="#main-content">
              Skip to content
            </a>
            <SiteHeader />
            <main id="main-content" className="app-container" tabIndex={-1}>
              {children}
            </main>
          </AuthProvider>
        </TRPCReactProvider>
      </body>
    </html>
  );
}
