import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
import {
  DifficultySchema,
  GameStatusSchema,
  OwnerSchema,
  OrientationSchema,
  ShipTypeSchema,
} from "@/server/models/game";

export const difficultyEnum = pgEnum("difficulty", DifficultySchema.enum);
export const gameStatusEnum = pgEnum("game_status", GameStatusSchema.enum);
export const ownerEnum = pgEnum("owner", OwnerSchema.enum);
export const orientationEnum = pgEnum("orientation", OrientationSchema.enum);
export const shipTypeEnum = pgEnum("ship_type", ShipTypeSchema.enum);
export const attackResultEnum = pgEnum("attack_result", ["hit", "miss"]);

export const users = pgTable(
  "users",
  {
    id: uuid("user_id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    totalScore: integer("total_score").notNull().default(0),
    avatarUrl: text("avatar_url"),
  },
  (table) => [
    check(
      "users_username_length",
      sql`length(trim(${table.username})) between 1 and 32`,
    ),
    check("users_total_score_nonnegative", sql`${table.totalScore} >= 0`),
    index("users_score_idx").on(table.totalScore),
  ],
).enableRLS();

export const games = pgTable(
  "games",
  {
    id: uuid("game_id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    difficulty: difficultyEnum("difficulty").notNull(),
    status: gameStatusEnum("status").notNull().default("setup"),
    winner: ownerEnum("winner"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    score: integer("score").notNull().default(0),
  },
  (table) => [
    index("games_user_created_idx").on(table.userId, table.createdAt),
    check(
      "games_state_consistent",
      sql`
      (${table.status} in ('setup', 'active') and ${table.winner} is null and ${table.finishedAt} is null and ${table.score} = 0)
      or (${table.status} = 'completed' and ${table.winner} is not null and ${table.finishedAt} is not null and ${table.score} >= 0)
      or (${table.status} = 'forfeited' and ${table.winner} is not null and ${table.winner} = 'computer' and ${table.finishedAt} is not null and ${table.score} between -10 and 0)
    `,
    ),
  ],
).enableRLS();

export const ships = pgTable(
  "ships",
  {
    id: uuid("ship_id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    owner: ownerEnum("owner").notNull(),
    type: shipTypeEnum("ship_type").notNull(),
    row: integer("start_row").notNull(),
    col: integer("start_column").notNull(),
    orientation: orientationEnum("orientation").notNull(),
  },
  (table) => [
    unique("ships_game_owner_type_unique").on(
      table.gameId,
      table.owner,
      table.type,
    ),
    check(
      "ships_origin_in_bounds",
      sql`${table.row} between 0 and 9 and ${table.col} between 0 and 9`,
    ),
    check(
      "ships_end_in_bounds",
      sql`
      (case when ${table.orientation} = 'horizontal' then ${table.col} else ${table.row} end)
      + (case ${table.type} when 'carrier' then 5 when 'battleship' then 4 when 'cruiser' then 3 when 'submarine' then 1 else 2 end) <= 10
    `,
    ),
  ],
).enableRLS();

export const moves = pgTable(
  "moves",
  {
    id: uuid("move_id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    player: ownerEnum("player").notNull(),
    row: integer("row").notNull(),
    col: integer("col").notNull(),
    result: attackResultEnum("result").notNull(),
    sunk: boolean("sunk_result").notNull().default(false),
    moveNumber: integer("move_number").notNull(),
  },
  (table) => [
    unique("moves_game_player_cell_unique").on(
      table.gameId,
      table.player,
      table.row,
      table.col,
    ),
    unique("moves_game_number_unique").on(table.gameId, table.moveNumber),
    check(
      "moves_cell_in_bounds",
      sql`${table.row} between 0 and 9 and ${table.col} between 0 and 9`,
    ),
    check("moves_number_positive", sql`${table.moveNumber} > 0`),
    check(
      "moves_sunk_requires_hit",
      sql`not ${table.sunk} or ${table.result} = 'hit'`,
    ),
  ],
).enableRLS();

export const friends = pgTable(
  "friends",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    friendId: uuid("friend_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.friendId] }),
    index("friends_friend_idx").on(table.friendId),
    check("friends_no_self", sql`${table.userId} <> ${table.friendId}`),
  ],
).enableRLS();
