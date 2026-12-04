# Battleship Online

## Backend setup

Use Node.js 22.12 or newer and run `npm install`. Copy `.env.example` to `.env.local` and fill in your Supabase URL, publishable key, and PostgreSQL connection string. Run `npm run db:migrate` to apply the checked-in migration to that Supabase project, then `npm run dev`.

The application tables reference Supabase's existing `auth.users` table. Use a server database role that owns the application tables or bypasses RLS, such as the Supabase PostgreSQL connection. RLS is enabled on all application tables and access is handled by tRPC through the server database connection.

After Supabase authentication, call `profiles.handleNewUser` with a username once before creating games. Repeated calls return the existing profile.

## tRPC API

All procedures are available through `/api/trpc` and the existing typed client in `utils/trpc/api.ts`.

| Procedure                       | Access        | Input                              |
| ------------------------------- | ------------- | ---------------------------------- |
| `profiles.getProfile`           | Public        | `{ userId }`                       |
| `profiles.getAuthedUserProfile` | Authenticated | None                               |
| `profiles.handleNewUser`        | Authenticated | `{ username }`                     |
| `profiles.addFriend`            | Authenticated | `{ friendId }`                     |
| `profiles.getFriends`           | Authenticated | None                               |
| `profiles.removeFriend`         | Authenticated | `{ friendId }`                     |
| `profiles.updateAvatar`         | Authenticated | `{ avatarUrl }`                    |
| `games.createGame`              | Authenticated | `{ difficulty: "easy" \| "hard" }` |
| `games.getGames`                | Authenticated | None                               |
| `games.getGame`                 | Authenticated | `{ gameId }`                       |
| `games.setShips`                | Authenticated | `{ gameId, ships }`                |
| `games.setAttack`               | Authenticated | `{ gameId, row, col }`             |
| `games.forfeitGame`             | Authenticated | `{ gameId }`                       |
| `leaderboard.getLeaderboard`    | Public        | None                               |

IDs must be UUIDs. Usernames are trimmed and contain 1–32 characters. Friend lists are directional, matching the API plan. Duplicate friend additions and removals succeed safely. `updateAvatar` stores an HTTP(S) URL after an upload to Supabase Storage. Passing `null` clears the avatar.

Games use a 10×10 board with zero-based coordinates. Place one carrier (5 cells), battleship (4), cruiser (3), submarine (3), and destroyer (2). Each placement has `{ type, row, col, orientation: "horizontal" | "vertical" }`. Ships must fit within the board and cannot overlap. Ships may touch. The player attacks first, followed by one computer attack per turn. Repeated attacks return `CONFLICT`.

Easy mode randomly chooses an untried cell. Hard mode targets untried orthogonal neighbors of previous hits, remembers targets across requests, and removes targets belonging to sunk ships. It returns to random guesses when it has no targets.

`getGame` returns player ships and both attack histories, including each attack's `sunk` flag. The computer's ship placements remain private. It also returns `pointsEarned`, matching the game history response. `setAttack` returns `computerAttack: null` when the player wins before the computer's turn.

Points are awarded when a game completes. Each player hit earns 10 points and each sunk ship earns 25 additional points. Winning adds 100 points on easy or 200 on hard. A loss earns the player's hit and sinking points. Forfeiting deducts up to 10 lifetime points, with a floor of zero. The game records the actual deduction, and retrying a forfeit returns that same result. `totalGamesPlayed` counts completed and forfeited games. Tied leaderboard scores share a rank.

Turns, setup, and forfeits run in transactions that lock the game row. Final scores update atomically with completion. Calls can access only the authenticated user's games.

## Verification

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`. Tests apply the migration to an isolated, in-memory PostgreSQL engine and exercise the routers, game logic, authorization, score updates, rollback, and repeated requests.
