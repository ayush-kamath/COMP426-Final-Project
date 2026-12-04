CREATE TYPE "attack_result" AS ENUM('hit', 'miss');--> statement-breakpoint
CREATE TYPE "difficulty" AS ENUM('easy', 'hard');--> statement-breakpoint
CREATE TYPE "game_status" AS ENUM('setup', 'active', 'completed', 'forfeited');--> statement-breakpoint
CREATE TYPE "orientation" AS ENUM('horizontal', 'vertical');--> statement-breakpoint
CREATE TYPE "owner" AS ENUM('player', 'computer');--> statement-breakpoint
CREATE TYPE "ship_type" AS ENUM('carrier', 'battleship', 'cruiser', 'submarine', 'destroyer');--> statement-breakpoint
CREATE TABLE "friends" (
	"user_id" uuid,
	"friend_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "friends_pkey" PRIMARY KEY("user_id","friend_id"),
	CONSTRAINT "friends_no_self" CHECK ("user_id" <> "friend_id")
);
--> statement-breakpoint
ALTER TABLE "friends" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "games" (
	"game_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"status" "game_status" DEFAULT 'setup'::"game_status" NOT NULL,
	"winner" "owner",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"score" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "games_state_consistent" CHECK (
      ("status" in ('setup', 'active') and "winner" is null and "finished_at" is null and "score" = 0)
      or ("status" = 'completed' and "winner" is not null and "finished_at" is not null and "score" >= 0)
      or ("status" = 'forfeited' and "winner" is not null and "winner" = 'computer' and "finished_at" is not null and "score" between -10 and 0)
    )
);
--> statement-breakpoint
ALTER TABLE "games" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "moves" (
	"move_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"game_id" uuid NOT NULL,
	"player" "owner" NOT NULL,
	"row" integer NOT NULL,
	"col" integer NOT NULL,
	"result" "attack_result" NOT NULL,
	"sunk_result" boolean DEFAULT false NOT NULL,
	"move_number" integer NOT NULL,
	CONSTRAINT "moves_game_player_cell_unique" UNIQUE("game_id","player","row","col"),
	CONSTRAINT "moves_game_number_unique" UNIQUE("game_id","move_number"),
	CONSTRAINT "moves_cell_in_bounds" CHECK ("row" between 0 and 9 and "col" between 0 and 9),
	CONSTRAINT "moves_number_positive" CHECK ("move_number" > 0),
	CONSTRAINT "moves_sunk_requires_hit" CHECK (not "sunk_result" or "result" = 'hit')
);
--> statement-breakpoint
ALTER TABLE "moves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ships" (
	"ship_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"game_id" uuid NOT NULL,
	"owner" "owner" NOT NULL,
	"ship_type" "ship_type" NOT NULL,
	"start_row" integer NOT NULL,
	"start_column" integer NOT NULL,
	"orientation" "orientation" NOT NULL,
	CONSTRAINT "ships_game_owner_type_unique" UNIQUE("game_id","owner","ship_type"),
	CONSTRAINT "ships_origin_in_bounds" CHECK ("start_row" between 0 and 9 and "start_column" between 0 and 9),
	CONSTRAINT "ships_end_in_bounds" CHECK (
      (case when "orientation" = 'horizontal' then "start_column" else "start_row" end)
      + (case "ship_type" when 'carrier' then 5 when 'battleship' then 4 when 'cruiser' then 3 when 'submarine' then 3 else 2 end) <= 10
    )
);
--> statement-breakpoint
ALTER TABLE "ships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "users" (
	"user_id" uuid PRIMARY KEY,
	"username" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"total_score" integer DEFAULT 0 NOT NULL,
	"avatar_url" text,
	CONSTRAINT "users_username_length" CHECK (length(trim("username")) between 1 and 32),
	CONSTRAINT "users_total_score_nonnegative" CHECK ("total_score" >= 0)
);
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "friends_friend_idx" ON "friends" ("friend_id");--> statement-breakpoint
CREATE INDEX "games_user_created_idx" ON "games" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "users_score_idx" ON "users" ("total_score");--> statement-breakpoint
ALTER TABLE "friends" ADD CONSTRAINT "friends_user_id_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "friends" ADD CONSTRAINT "friends_friend_id_users_user_id_fkey" FOREIGN KEY ("friend_id") REFERENCES "users"("user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_user_id_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "moves" ADD CONSTRAINT "moves_game_id_games_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("game_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ships" ADD CONSTRAINT "ships_game_id_games_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("game_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
