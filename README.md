# Battleship Online

## Local setup

Run `npm install`, copy `.env.example` to `.env.local`, and fill in the Supabase
project URL, publishable key, and PostgreSQL connection string. Apply the existing
schema with `npm run db:migrate`, then start the app with `npm run dev`.

## Authentication

In Supabase Authentication → Sign In / Providers → Email, enable email/password
signups and turn **Confirm Email** off. Registration signs the user in immediately;
there is no email confirmation step or callback URL to configure.

Visit `/signup` to register with a display name, email, and password, or `/login` to
sign in to an existing account.

After registration or sign in, the app initializes the public profile through
`profiles.handleNewUser` using the signup display name. Existing profiles are kept.
Accounts without a valid signup display name are sent to `/profile/setup`. The home
page requires authentication and shows total points and finished games.
Sign out clears the session in the current browser.

## Profile settings

Open **Profile settings** from the home page to edit your display name and
preview, replace, or remove your avatar. Select **Save changes** to apply your
edits. The home page, leaderboard, and following list use your display name.

To enable avatar uploads, run `supabase/avatar-storage.sql` in your Supabase
project's SQL Editor. It creates the public `avatars` bucket and grants signed-in
players permission to upload and remove files in their own folders. If the bucket
already exists, check that it is public and accepts JPG, PNG, and WebP files up
to 2 MB. Display name editing uses the existing profile table.

## Game setup

From the home page, choose Easy or Hard and select **Arrange fleet**. On the
10×10 board, select a ship, use **Rotate ship** to choose its direction, and click its
starting square. Keyboard users can move between squares with the arrow keys and
place ships with Enter or Space. Ships may touch, but cannot overlap or extend
beyond the board. Select a placed ship to move it, **Randomize fleet** for a
complete fleet, or **Clear fleet** to start over.

**Confirm fleet** saves all five ships and deploys the computer's fleet. The saved
fleet survives a page refresh and is accessible from **Unfinished games** on
the home page. Unconfirmed arrangements are kept only while the page is open.
After confirming, the game opens two boards: **Enemy waters** accepts attacks on
untried squares, and **Your waters** shows your fleet and the computer's replies.
Use the arrow keys to move and Enter or Space to fire. Hits, misses, sinking shots,
fleet damage, and recent turns are shown after each turn. Requests are serialized
in the UI, and a failed request rechecks the saved game before another action is
allowed. Refreshing or choosing **Resume battle** restores the recorded turns.

Sinking all five enemy ships wins the game. Results show the points actually
awarded: 10 per hit, 25 per ship sunk, and a victory bonus of 100 on Easy or 200 on
Hard. A win also earns 5 points per untried square. **Forfeit game** asks for
confirmation and deducts up to 10 points from your total, with a minimum total of 0.
Completed and forfeited games show a read-only board and **Play again** starts a
new game at the same difficulty. Returning home refreshes points and games played.

## Leaderboard

Visit `/leaderboard` from the sign-in screen, home page, or battle result to see
global rankings by total points. It is public, and players with equal scores
share a rank.

## Following list

While signed in, select **Follow** next to a player on the leaderboard.
Open **Following list** to see their total points or select **Unfollow**.

Verify with `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.
