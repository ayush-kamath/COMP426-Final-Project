import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { GET, POST } from "@/app/api/trpc/[trpc]/route";
import { createCaller } from "@/server/api/root";
import type { Database } from "@/server/db";
import { relations } from "@/server/db/relations";
import { games, moves, ships, users } from "@/server/db/schema";
import { cellKey, resolveAttack, shipCells } from "@/server/game/rules";
import { initializeProfile } from "@/server/auth/profile";
import type {
  Attack,
  Cell,
  Difficulty,
  ShipPlacement,
} from "@/server/models/game";

const client = new PGlite();
const db = drizzle({ client, relations });
// The PostgreSQL adapters share the query/transaction API used by the routes.
const database = db as unknown as Database;
const aliceId = randomUUID();
const bobId = randomUUID();
const alice = createCaller({ subject: { id: aliceId }, db: database });
const bob = createCaller({ subject: { id: bobId }, db: database });
const guest = createCaller({ subject: null, db: database });
const playerFleet: ShipPlacement[] = [
  { type: "carrier", row: 0, col: 0, orientation: "horizontal" },
  { type: "battleship", row: 2, col: 0, orientation: "horizontal" },
  { type: "cruiser", row: 4, col: 0, orientation: "horizontal" },
  { type: "submarine", row: 6, col: 0, orientation: "horizontal" },
  { type: "destroyer", row: 9, col: 0, orientation: "horizontal" },
];
const computerFleet: ShipPlacement[] = playerFleet.map((ship, i) => ({
  ...ship,
  row: i * 2 + 1,
  col: 5,
}));

before(async () => {
  await client.exec(
    "create schema auth; create table auth.users (id uuid primary key);",
  );
  await migrate(db, { migrationsFolder: "./supabase/migrations" });
});

beforeEach(async () => {
  await client.exec("truncate auth.users cascade;");
  await client.query("insert into auth.users (id) values ($1), ($2)", [
    aliceId,
    bobId,
  ]);
  await alice.profiles.handleNewUser({ username: " Alice " });
  await bob.profiles.handleNewUser({ username: "Bob" });
});

after(async () => {
  await client.close();
});

function trpcError(code: TRPCError["code"]) {
  return (error: unknown) => error instanceof TRPCError && error.code === code;
}

async function startGame(difficulty: Difficulty = "hard") {
  const game = await alice.games.createGame({ difficulty });
  await alice.games.setShips({ gameId: game.gameId, ships: playerFleet });
  await db
    .delete(ships)
    .where(and(eq(ships.gameId, game.gameId), eq(ships.owner, "computer")));
  await db.insert(ships).values(
    computerFleet.map((ship) => ({
      ...ship,
      gameId: game.gameId,
      owner: "computer" as const,
    })),
  );
  return game.gameId;
}

function emptyCells(fleet: ShipPlacement[]) {
  const occupied = new Set(fleet.flatMap(shipCells).map(cellKey));
  const cells: Cell[] = [];
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      if (!occupied.has(cellKey({ row, col }))) cells.push({ row, col });
    }
  }
  return cells;
}

async function seedTurns(
  gameId: string,
  playerCells: Cell[],
  computerCells: Cell[],
) {
  const playerAttacks: Attack[] = [];
  const computerAttacks: Attack[] = [];
  const rows: (typeof moves.$inferInsert)[] = [];
  for (let i = 0; i < playerCells.length; i++) {
    const playerAttack = resolveAttack(
      computerFleet,
      playerAttacks,
      playerCells[i],
    );
    const computerAttack = resolveAttack(
      playerFleet,
      computerAttacks,
      computerCells[i],
    );
    playerAttacks.push(playerAttack);
    computerAttacks.push(computerAttack);
    rows.push({
      ...playerAttack,
      gameId,
      player: "player",
      moveNumber: i * 2 + 1,
    });
    rows.push({
      ...computerAttack,
      gameId,
      player: "computer",
      moveNumber: i * 2 + 2,
    });
  }
  await db.insert(moves).values(rows);
}

test("HTTP entry point serves health and rejects unauthenticated game mutations", async () => {
  const response = await GET(
    new Request("http://localhost/api/trpc/system.health"),
  );
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).result.data.json, { status: "ok" });
  const unauthorized = await POST(
    new Request("http://localhost/api/trpc/games.createGame", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ json: { difficulty: "easy" } }),
    }),
  );
  assert.equal(unauthorized.status, 401);
});

test("all private procedures require authentication", async () => {
  const gameId = randomUUID();
  const calls = [
    guest.profiles.getAuthedUserProfile(),
    guest.profiles.handleNewUser({ username: "Guest" }),
    guest.profiles.addFriend({ friendId: bobId }),
    guest.profiles.getFriends(),
    guest.profiles.removeFriend({ friendId: bobId }),
    guest.profiles.updateAvatar({ avatarUrl: null }),
    guest.profiles.updateProfile({ viewerId: aliceId, username: "Captain" }),
    guest.games.createGame({ difficulty: "easy" }),
    guest.games.getGames(),
    guest.games.getGame({ gameId }),
    guest.games.setShips({ gameId, ships: playerFleet }),
    guest.games.setAttack({ gameId, row: 0, col: 0 }),
    guest.games.forfeitGame({ gameId }),
  ];
  for (const call of calls)
    await assert.rejects(call, trpcError("UNAUTHORIZED"));
});

test("profiles are public, creation is idempotent, and avatars can be updated or cleared", async () => {
  assert.deepEqual(
    await alice.profiles.handleNewUser({ username: "Replacement" }),
    { id: aliceId, username: "Alice" },
  );
  assert.deepEqual(await guest.profiles.getProfile({ userId: aliceId }), {
    id: aliceId,
    username: "Alice",
    avatarUrl: null,
    totalPoints: 0,
  });
  assert.equal(
    (await alice.profiles.getAuthedUserProfile()).totalGamesPlayed,
    0,
  );
  await alice.profiles.updateAvatar({
    avatarUrl: "https://example.com/avatar.png",
  });
  assert.equal(
    (await guest.profiles.getProfile({ userId: aliceId })).avatarUrl,
    "https://example.com/avatar.png",
  );
  await alice.profiles.updateAvatar({ avatarUrl: null });
  assert.equal(
    (await guest.profiles.getProfile({ userId: aliceId })).avatarUrl,
    null,
  );
  await assert.rejects(
    alice.profiles.updateAvatar({ avatarUrl: "javascript:alert(1)" }),
    trpcError("BAD_REQUEST"),
  );
  await assert.rejects(
    alice.profiles.handleNewUser({ username: "  " }),
    trpcError("BAD_REQUEST"),
  );
  await assert.rejects(
    guest.profiles.getProfile({ userId: randomUUID() }),
    trpcError("NOT_FOUND"),
  );
});

test("profile settings update the public display name and reject stale avatar edits", async () => {
  const previous = "https://example.com/original.png";
  const replacement = "https://example.com/replacement.png";
  await alice.profiles.updateAvatar({ avatarUrl: previous });
  await bob.profiles.addFriend({ friendId: aliceId });

  await assert.rejects(
    bob.profiles.updateProfile({ viewerId: aliceId, username: "Impersonator" }),
    trpcError("FORBIDDEN"),
  );
  await assert.rejects(
    alice.profiles.updateProfile({ viewerId: aliceId, username: "   " }),
    trpcError("BAD_REQUEST"),
  );

  const update = await alice.profiles.updateProfile({
    viewerId: aliceId,
    username: "  Captain  ",
    avatar: { avatarUrl: replacement, previousUrl: previous },
  });
  assert.equal(update.profile.username, "Captain");
  assert.equal(update.replacedAvatarUrl, previous);

  const retry = await alice.profiles.updateProfile({
    viewerId: aliceId,
    avatar: { avatarUrl: replacement, previousUrl: previous },
  });
  assert.equal(retry.replacedAvatarUrl, null);
  await assert.rejects(
    alice.profiles.updateProfile({
      viewerId: aliceId,
      username: "Stale name",
      avatar: { avatarUrl: null, previousUrl: previous },
    }),
    trpcError("CONFLICT"),
  );

  assert.deepEqual(await guest.profiles.getProfile({ userId: aliceId }), {
    id: aliceId,
    username: "Captain",
    avatarUrl: replacement,
    totalPoints: 0,
  });
  const [followed] = (await bob.profiles.getFriends()).friends;
  assert.equal(followed.username, "Captain");
  assert.equal(followed.avatarUrl, replacement);
  const ranked = (await guest.leaderboard.getLeaderboard()).players.find(
    ({ userId }) => userId === aliceId,
  );
  assert.equal(ranked?.username, "Captain");
  assert.equal(ranked?.avatarUrl, replacement);

  const nameOnly = await alice.profiles.updateProfile({
    viewerId: aliceId,
    username: "Skipper",
  });
  assert.equal(nameOnly.profile.avatarUrl, replacement);
  const removal = await alice.profiles.updateProfile({
    viewerId: aliceId,
    avatar: { avatarUrl: null, previousUrl: replacement },
  });
  assert.equal(removal.profile.username, "Skipper");
  assert.equal(removal.profile.avatarUrl, null);
  assert.equal(removal.replacedAvatarUrl, replacement);
  const rankedAfterRemoval = (
    await guest.leaderboard.getLeaderboard()
  ).players.find(({ userId }) => userId === aliceId);
  assert.equal(rankedAfterRemoval?.avatarUrl, null);
  assert.equal((await bob.profiles.getFriends()).friends[0].avatarUrl, null);
});

test("signup metadata initializes a missing profile using the authenticated caller", async () => {
  await db.delete(users).where(eq(users.id, aliceId));
  assert.equal(
    await initializeProfile(
      { user_metadata: { username: " Captain ", user_id: bobId } },
      alice.profiles,
    ),
    true,
  );
  const profile = await alice.profiles.getAuthedUserProfile();
  assert.equal(profile.id, aliceId);
  assert.equal(profile.username, "Captain");
  assert.equal(profile.totalPoints, 0);
  assert.equal((await bob.profiles.getAuthedUserProfile()).username, "Bob");
  await db.update(users).set({ totalScore: 42 }).where(eq(users.id, aliceId));
  await initializeProfile(
    { user_metadata: { username: "Replacement" } },
    alice.profiles,
  );
  const unchanged = await alice.profiles.getAuthedUserProfile();
  assert.equal(unchanged.username, "Captain");
  assert.equal(unchanged.totalPoints, 42);
});

test("missing username metadata waits for profile setup and never creates a partial profile", async () => {
  await db.delete(users).where(eq(users.id, aliceId));
  assert.equal(
    await initializeProfile({ user_metadata: {} }, alice.profiles),
    false,
  );
  assert.equal(
    (await db.select().from(users).where(eq(users.id, aliceId))).length,
    0,
  );
});

test("friend lists are directional and duplicate additions/removals are safe", async () => {
  await Promise.all([
    alice.profiles.addFriend({ friendId: bobId }),
    alice.profiles.addFriend({ friendId: bobId }),
  ]);
  assert.deepEqual((await alice.profiles.getFriends()).friends, [
    { id: bobId, username: "Bob", avatarUrl: null, totalPoints: 0 },
  ]);
  assert.deepEqual((await bob.profiles.getFriends()).friends, []);
  await assert.rejects(
    alice.profiles.addFriend({ friendId: aliceId }),
    trpcError("BAD_REQUEST"),
  );
  await assert.rejects(
    alice.profiles.addFriend({ friendId: randomUUID() }),
    trpcError("NOT_FOUND"),
  );
  await bob.profiles.addFriend({ friendId: aliceId });
  await alice.profiles.removeFriend({ friendId: bobId });
  await alice.profiles.removeFriend({ friendId: bobId });
  assert.equal((await alice.profiles.getFriends()).friends.length, 0);
  assert.equal((await bob.profiles.getFriends()).friends.length, 1);
});

test("friend actions reject a page left open under another account", async () => {
  await alice.profiles.addFriend({ viewerId: aliceId, friendId: bobId });
  await assert.rejects(
    bob.profiles.getFriends({ viewerId: aliceId }),
    trpcError("FORBIDDEN"),
  );
  await assert.rejects(
    bob.profiles.addFriend({ viewerId: aliceId, friendId: aliceId }),
    trpcError("FORBIDDEN"),
  );
  await assert.rejects(
    bob.profiles.removeFriend({ viewerId: aliceId, friendId: bobId }),
    trpcError("FORBIDDEN"),
  );
  assert.equal(
    (await bob.profiles.getFriends({ viewerId: bobId })).friends.length,
    0,
  );
  assert.equal(
    (await alice.profiles.getFriends({ viewerId: aliceId })).friends[0].id,
    bobId,
  );
});

test("the public leaderboard sorts scores and gives tied players the same rank", async () => {
  const thirdId = randomUUID();
  await client.query("insert into auth.users (id) values ($1)", [thirdId]);
  await db
    .insert(users)
    .values({ id: thirdId, username: "Carol", totalScore: 10 });
  await db.update(users).set({ totalScore: 20 });
  await db.update(users).set({ totalScore: 10 }).where(eq(users.id, thirdId));
  const { players } = await guest.leaderboard.getLeaderboard();
  assert.deepEqual(
    players.map((player) => [player.username, player.totalPoints, player.rank]),
    [
      ["Alice", 20, 1],
      ["Bob", 20, 1],
      ["Carol", 10, 3],
    ],
  );
});

test("UUID validation, missing profiles, and ownership checks protect every game operation", async () => {
  await assert.rejects(
    alice.games.getGame({ gameId: "g1" }),
    trpcError("BAD_REQUEST"),
  );
  await assert.rejects(
    alice.games.createGame({ difficulty: "medium" as "easy" }),
    trpcError("BAD_REQUEST"),
  );
  await db.delete(users).where(eq(users.id, aliceId));
  await assert.rejects(
    alice.games.createGame({ difficulty: "easy" }),
    trpcError("NOT_FOUND"),
  );
  await assert.rejects(
    alice.profiles.getAuthedUserProfile(),
    trpcError("NOT_FOUND"),
  );
  await assert.rejects(
    alice.profiles.updateAvatar({ avatarUrl: null }),
    trpcError("NOT_FOUND"),
  );
  await alice.profiles.handleNewUser({ username: "Alice" });
  const { gameId } = await alice.games.createGame({ difficulty: "easy" });
  await assert.rejects(bob.games.getGame({ gameId }), trpcError("NOT_FOUND"));
  await assert.rejects(
    bob.games.setShips({ gameId, ships: playerFleet }),
    trpcError("NOT_FOUND"),
  );
  await assert.rejects(
    bob.games.setAttack({ gameId, row: 0, col: 0 }),
    trpcError("NOT_FOUND"),
  );
  await assert.rejects(
    bob.games.forfeitGame({ gameId }),
    trpcError("NOT_FOUND"),
  );
  assert.equal((await bob.games.getGames()).games.length, 0);
});

test("invalid fleets and attacks are rejected before changing game state", async () => {
  const { gameId } = await alice.games.createGame({ difficulty: "easy" });
  const overlap = playerFleet.map((ship) => ({ ...ship, row: 0 }));
  const offBoard = playerFleet.map((ship) => ({ ...ship, col: 9 }));
  const duplicate = playerFleet.map((ship) => ({
    ...ship,
    type: "carrier" as const,
  }));
  for (const fleet of [overlap, offBoard, duplicate, playerFleet.slice(1)]) {
    await assert.rejects(
      alice.games.setShips({ gameId, ships: fleet }),
      trpcError("BAD_REQUEST"),
    );
  }
  await assert.rejects(
    alice.games.setAttack({ gameId, row: 0, col: 0 }),
    trpcError("CONFLICT"),
  );
  await assert.rejects(
    alice.games.setAttack({ gameId, row: -1, col: 0 }),
    trpcError("BAD_REQUEST"),
  );
  await assert.rejects(
    alice.games.setAttack({ gameId, row: 0, col: 10 }),
    trpcError("BAD_REQUEST"),
  );
  await assert.rejects(
    alice.games.setAttack({ gameId, row: 0.5, col: 0 }),
    trpcError("BAD_REQUEST"),
  );
  assert.equal((await alice.games.getGame({ gameId })).status, "setup");
  assert.equal((await db.select().from(ships)).length, 0);
});

test("setup runs once, persists both fleets, and keeps the computer's ships private", async () => {
  const { gameId } = await alice.games.createGame({ difficulty: "hard" });
  const results = await Promise.allSettled([
    alice.games.setShips({ gameId, ships: playerFleet }),
    alice.games.setShips({ gameId, ships: playerFleet }),
  ]);
  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  const state = await alice.games.getGame({ gameId });
  assert.equal(state.status, "active");
  assert.equal(state.playerShips.length, 5);
  assert.equal("computerShips" in state, false);
  assert.deepEqual(state.sunkComputerShips, []);
  assert.deepEqual(state.playerAttacks, []);
  assert.equal(
    (await db.select().from(ships).where(eq(ships.gameId, gameId))).length,
    10,
  );
  assert.equal(
    (await alice.profiles.getAuthedUserProfile()).totalGamesPlayed,
    0,
  );
});

test("one-cell submarines can be saved in the bottom-right corner", async () => {
  for (const orientation of ["horizontal", "vertical"] as const) {
    const { gameId } = await alice.games.createGame({ difficulty: "easy" });
    const fleet = playerFleet.map((ship) =>
      ship.type === "submarine"
        ? { ...ship, row: 9, col: 9, orientation }
        : ship,
    );
    await alice.games.setShips({ gameId, ships: fleet });
    const state = await alice.games.getGame({ gameId });
    assert.equal(state.status, "active");
    assert.deepEqual(
      state.playerShips.find((ship) => ship.type === "submarine"),
      {
        type: "submarine",
        row: 9,
        col: 9,
        orientation,
      },
    );
  }
});

test("turns report misses, hits, and sinking, and survive a new caller", async () => {
  const gameId = await startGame("easy");
  assert.equal(
    (await alice.games.setAttack({ gameId, row: 0, col: 0 })).playerAttack
      .result,
    "miss",
  );
  for (let col = 5; col < 10; col++) {
    const turn = await alice.games.setAttack({ gameId, row: 1, col });
    assert.equal(turn.playerAttack.result, "hit");
    assert.equal(turn.playerAttack.sunk, col === 9);
    assert.ok(turn.computerAttack);
    assert.equal(turn.pointsEarned, 0);
    if (col < 9) {
      const state = await alice.games.getGame({ gameId });
      assert.deepEqual(state.sunkComputerShips, []);
    }
  }
  const resumed = createCaller({ subject: { id: aliceId }, db: database });
  const state = await resumed.games.getGame({ gameId });
  assert.equal(state.playerAttacks.length, 6);
  assert.equal(state.computerAttacks.length, 6);
  assert.equal(state.playerAttacks[5].sunk, true);
  assert.deepEqual(state.sunkComputerShips, [computerFleet[0]]);
  assert.equal((await resumed.games.getGames()).games[0].gameId, gameId);
});

test("ship reveals use recorded sinking shots, including old three-cell submarines", async () => {
  const gameId = await startGame("easy");
  const submarine = computerFleet.find((ship) => ship.type === "submarine");
  assert.ok(submarine);
  const { row, col } = submarine;
  await db.insert(moves).values({
    gameId,
    player: "player",
    row,
    col,
    result: "hit",
    sunk: false,
    moveNumber: 1,
  });
  assert.deepEqual(
    (await alice.games.getGame({ gameId })).sunkComputerShips,
    [],
  );

  await db.insert(moves).values([
    {
      gameId,
      player: "player",
      row,
      col: col + 1,
      result: "hit",
      sunk: false,
      moveNumber: 2,
    },
    {
      gameId,
      player: "player",
      row,
      col: col + 2,
      result: "hit",
      sunk: true,
      moveNumber: 3,
    },
  ]);
  assert.deepEqual((await alice.games.getGame({ gameId })).sunkComputerShips, [
    submarine,
  ]);
});

test("hard mode extends a line of hits from persisted moves", async () => {
  const gameId = await startGame();
  const firstTwoCells = [
    { row: 0, col: 0 },
    { row: 0, col: 1 },
  ];
  await seedTurns(gameId, firstTwoCells, firstTwoCells);
  const resumed = createCaller({ subject: { id: aliceId }, db: database });
  const turn = await resumed.games.setAttack({ gameId, row: 0, col: 2 });
  assert.deepEqual(turn.computerAttack, {
    row: 0,
    col: 2,
    result: "hit",
    sunk: false,
  });
});

test("concurrent duplicate attacks produce exactly one computer reply", async () => {
  const gameId = await startGame();
  const results = await Promise.allSettled([
    alice.games.setAttack({ gameId, row: 0, col: 0 }),
    alice.games.setAttack({ gameId, row: 0, col: 0 }),
  ]);
  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assert.equal(
    (await db.select().from(moves).where(eq(moves.gameId, gameId))).length,
    2,
  );
});

test("a winning attack ends the game, skips the bot, and awards its score once", async () => {
  const gameId = await startGame();
  const targets = computerFleet.flatMap(shipCells);
  const finalAttack = { gameId, ...targets[targets.length - 1] };
  await seedTurns(
    gameId,
    targets.slice(0, -1),
    emptyCells(playerFleet).slice(0, targets.length - 1),
  );
  const turn = await alice.games.setAttack(finalAttack);
  assert.equal(turn.status, "completed");
  assert.equal(turn.winner, "player");
  assert.equal(turn.computerAttack, null);
  assert.equal(turn.pointsEarned, 900);
  const finished = await alice.games.getGame({ gameId });
  assert.deepEqual(new Set(finished.sunkComputerShips), new Set(computerFleet));
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 900);
  assert.equal(
    (await alice.profiles.getAuthedUserProfile()).totalGamesPlayed,
    1,
  );
  assert.equal(
    (await guest.leaderboard.getLeaderboard()).players[0].userId,
    aliceId,
  );
  await assert.rejects(
    alice.games.setAttack(finalAttack),
    trpcError("CONFLICT"),
  );
  await assert.rejects(
    alice.games.forfeitGame({ gameId }),
    trpcError("CONFLICT"),
  );
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 900);
});

test("a computer win completes the game and blocks additional turns", async () => {
  const gameId = await startGame();
  const hits = playerFleet.flatMap(shipCells);
  const computerCells = [...hits.slice(0, -1), { row: 8, col: 0 }];
  const misses = emptyCells(computerFleet);
  await seedTurns(gameId, misses.slice(0, computerCells.length), computerCells);
  const turn = await alice.games.setAttack({
    gameId,
    ...misses[computerCells.length],
  });
  assert.deepEqual(turn.computerAttack, {
    row: 9,
    col: 1,
    result: "hit",
    sunk: true,
  });
  assert.equal(turn.status, "completed");
  assert.equal(turn.winner, "computer");
  assert.equal(turn.pointsEarned, 0);
  await assert.rejects(
    alice.games.setAttack({ gameId, ...misses[computerCells.length + 1] }),
    trpcError("CONFLICT"),
  );
});

test("additional player guesses reduce the persisted winning score and lifetime total", async () => {
  const gameId = await startGame();
  const targets = computerFleet.flatMap(shipCells);
  const previousGuesses = [
    ...emptyCells(computerFleet).slice(0, 3),
    ...targets.slice(0, -1),
  ];
  await seedTurns(
    gameId,
    previousGuesses,
    emptyCells(playerFleet).slice(0, previousGuesses.length),
  );
  const finalAttack = { gameId, ...targets[targets.length - 1] };
  const result = await alice.games.setAttack(finalAttack);
  assert.equal(result.pointsEarned, 885);
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 885);
  assert.equal((await alice.games.getGame({ gameId })).pointsEarned, 885);
  const history = (await alice.games.getGames()).games[0];
  assert.equal(history.pointsEarned, 885);
  assert.equal(history.totalGuesses, 18);
  await assert.rejects(
    alice.games.setAttack(finalAttack),
    trpcError("CONFLICT"),
  );
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 885);
});

test("games in setup cannot be forfeited until the fleet is confirmed", async () => {
  await db.update(users).set({ totalScore: 6 }).where(eq(users.id, aliceId));
  const { gameId } = await alice.games.createGame({ difficulty: "easy" });
  await assert.rejects(
    alice.games.forfeitGame({ gameId }),
    trpcError("CONFLICT"),
  );
  const [game] = await db.select().from(games).where(eq(games.id, gameId));
  assert.equal(game.status, "setup");
  assert.equal(game.winner, null);
  assert.equal(game.finishedAt, null);
  assert.equal(game.score, 0);
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 6);
  assert.equal(
    (await alice.profiles.getAuthedUserProfile()).totalGamesPlayed,
    0,
  );
  await alice.games.setShips({ gameId, ships: playerFleet });
  assert.equal((await alice.games.forfeitGame({ gameId })).status, "forfeited");
});

test("retrying a forfeit deducts a low balance only once and stops at zero", async () => {
  await db.update(users).set({ totalScore: 6 }).where(eq(users.id, aliceId));
  const gameId = await startGame("easy");
  const results = await Promise.all([
    alice.games.forfeitGame({ gameId }),
    alice.games.forfeitGame({ gameId }),
  ]);
  for (const result of results) {
    assert.equal(result.pointsEarned, -6);
    assert.equal(result.status, "forfeited");
    assert.equal(result.winner, "computer");
  }
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 0);
  assert.equal(
    (await alice.profiles.getAuthedUserProfile()).totalGamesPlayed,
    1,
  );
  assert.equal((await alice.games.getGame({ gameId })).pointsEarned, -6);
  await assert.rejects(
    alice.games.setShips({ gameId, ships: playerFleet }),
    trpcError("CONFLICT"),
  );
});

test("game history includes unfinished and past games with player-only guess counts", async () => {
  const activeId = await startGame();
  await alice.games.setAttack({ gameId: activeId, row: 0, col: 0 });
  const setup = await alice.games.createGame({ difficulty: "easy" });
  const forfeited = await alice.games.createGame({ difficulty: "hard" });
  await alice.games.setShips({ gameId: forfeited.gameId, ships: playerFleet });
  const forfeit = await alice.games.forfeitGame({ gameId: forfeited.gameId });
  assert.equal(forfeit.pointsEarned, 0);
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 0);
  const [completed] = await db
    .insert(games)
    .values({
      userId: aliceId,
      difficulty: "easy",
      status: "completed",
      winner: "player",
      score: 375,
      finishedAt: new Date(),
    })
    .returning();
  await bob.games.createGame({ difficulty: "easy" });

  const { games: history } = await alice.games.getGames({ viewerId: aliceId });
  assert.equal(history.length, 4);
  const active = history.find((game) => game.gameId === activeId)!;
  assert.equal(active.status, "active");
  assert.equal(active.totalGuesses, 1);
  assert.equal(active.finishedAt, null);
  assert.ok(active.createdAt instanceof Date);
  assert.equal(
    history.find((game) => game.gameId === setup.gameId)!.totalGuesses,
    0,
  );
  assert.equal(
    history.find((game) => game.gameId === forfeited.gameId)!.status,
    "forfeited",
  );
  const past = history.find((game) => game.gameId === completed.id)!;
  assert.equal(past.pointsEarned, 375);
  assert.ok(past.finishedAt instanceof Date);
  assert.equal((await alice.games.getGames()).games.length, 4);
  await assert.rejects(
    bob.games.getGames({ viewerId: aliceId }),
    trpcError("FORBIDDEN"),
  );
});

test("simultaneous forfeits in different games share the available points", async () => {
  await db.update(users).set({ totalScore: 15 }).where(eq(users.id, aliceId));
  const firstId = await startGame("easy");
  const secondId = await startGame("hard");
  const results = await Promise.all([
    alice.games.forfeitGame({ gameId: firstId }),
    alice.games.forfeitGame({ gameId: secondId }),
  ]);
  assert.deepEqual(
    results.map((result) => result.pointsEarned).sort((a, b) => a - b),
    [-10, -5],
  );
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 0);
});

test("active forfeits discard hit points, persist the forfeited result, and block further play", async () => {
  const gameId = await startGame();
  await db.update(users).set({ totalScore: 100 }).where(eq(users.id, aliceId));
  const cell = shipCells(computerFleet[0])[0];
  const turn = await alice.games.setAttack({ gameId, ...cell });
  assert.equal(turn.playerAttack.result, "hit");
  const result = await alice.games.forfeitGame({ gameId });
  assert.deepEqual(result, {
    success: true,
    status: "forfeited",
    winner: "computer",
    pointsEarned: -10,
  });
  const state = await alice.games.getGame({ gameId });
  assert.equal(state.status, "forfeited");
  assert.equal(state.pointsEarned, -10);
  assert.equal(state.playerAttacks.length, 1);
  const [saved] = await db.select().from(games).where(eq(games.id, gameId));
  assert.ok(saved.finishedAt instanceof Date);
  const history = (await alice.games.getGames({ viewerId: aliceId })).games[0];
  assert.equal(history.status, "forfeited");
  assert.equal(history.pointsEarned, -10);
  assert.equal(history.totalGuesses, 1);
  assert.ok(history.finishedAt instanceof Date);
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 90);
  assert.equal(
    (await guest.leaderboard.getLeaderboard()).players[0].totalPoints,
    90,
  );
  assert.equal((await alice.games.forfeitGame({ gameId })).pointsEarned, -10);
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 90);
  await assert.rejects(
    alice.games.setAttack({ gameId, row: 0, col: 0 }),
    trpcError("CONFLICT"),
  );
  await assert.rejects(
    alice.games.setShips({ gameId, ships: playerFleet }),
    trpcError("CONFLICT"),
  );
});

test("retrying a historical forfeit preserves its recorded deduction", async () => {
  const [legacy] = await db
    .insert(games)
    .values({
      userId: aliceId,
      difficulty: "easy",
      status: "forfeited",
      winner: "computer",
      score: -6,
      finishedAt: new Date(),
    })
    .returning();
  assert.equal(
    (await alice.games.forfeitGame({ gameId: legacy.id })).pointsEarned,
    -6,
  );
  assert.equal((await alice.profiles.getAuthedUserProfile()).totalPoints, 0);
});

test("a failed score update rolls back the final attack and allows a safe retry", async () => {
  const gameId = await startGame();
  const targets = computerFleet.flatMap(shipCells);
  const finalAttack = { gameId, ...targets[targets.length - 1] };
  await seedTurns(
    gameId,
    targets.slice(0, -1),
    emptyCells(playerFleet).slice(0, targets.length - 1),
  );
  await db
    .update(users)
    .set({ totalScore: 2147483647 })
    .where(eq(users.id, aliceId));
  await assert.rejects(alice.games.setAttack(finalAttack));
  const state = await alice.games.getGame({ gameId });
  assert.equal(state.status, "active");
  assert.equal(state.playerAttacks.length, targets.length - 1);
  assert.equal(
    (await alice.profiles.getAuthedUserProfile()).totalPoints,
    2147483647,
  );
  await db.update(users).set({ totalScore: 0 }).where(eq(users.id, aliceId));
  assert.equal((await alice.games.setAttack(finalAttack)).pointsEarned, 900);
});

test("RLS prevents direct browser roles from reading hidden fleets", async () => {
  await startGame();
  await client.exec(
    "create role browser_test; grant usage on schema public to browser_test; grant select on all tables in schema public to browser_test;",
  );
  try {
    await client.exec("set role browser_test;");
    const result = await client.query("select * from ships;");
    assert.equal(result.rows.length, 0);
  } finally {
    await client.exec("reset role;");
  }
});

test("database constraints reject terminal games without a winner", async () => {
  await assert.rejects(
    db.insert(games).values({
      userId: aliceId,
      difficulty: "easy",
      status: "forfeited",
      winner: null,
      finishedAt: new Date(),
    }),
  );
  assert.equal((await alice.games.getGames()).games.length, 0);
});
