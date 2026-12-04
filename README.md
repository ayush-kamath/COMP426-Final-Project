# Battleship Online

## Local setup

Run `npm install`, copy `.env.example` to `.env.local`, and fill in the Supabase
project URL, publishable key, and PostgreSQL connection string. Apply the existing
schema with `npm run db:migrate`, then start the app with `npm run dev`.

## Authentication

In Supabase Authentication → Sign In / Providers → Email, enable email/password
signups and turn **Confirm Email** off. Registration signs the user in immediately;
there is no email confirmation step or callback URL to configure.

Visit `/signup` to register with a username, email, and password, or `/login` to
sign in to an existing account.

After registration or sign in, the app initializes the public profile through
`profiles.handleNewUser` using the signup username. Existing profiles are kept.
Accounts without a valid signup username are sent to `/profile/setup`. The home
page requires authentication and shows the user's actual points and games played.
Sign out clears the session in the current browser.

Verify with `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.
