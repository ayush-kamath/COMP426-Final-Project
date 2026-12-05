import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  createTRPCRouter,
  protectedDatabaseProcedure,
} from "@/server/api/trpc";
import type { Database, Transaction } from "@/server/db";
import { games, moves, ships, users } from "@/server/db/schema";
import {
  calculateScore,
  cellKey,
  chooseComputerAttack,
  generateFleet,
  hitCellKeys,
  placementError,
  resolveAttack,
  SCORING,
  shipCells,
  sunkShips,
} from "@/server/game/rules";
import {
  DifficultySchema,
  GameIdInputSchema,
  GameHistorySchema,
  GameStateSchema,
  GameSummarySchema,
  SetAttackInputSchema,
  SetAttackOutputSchema,
  SetShipsInputSchema,
  ShipTypeSchema,
  type Attack,
  type ShipPlacement,
} from "@/server/models/game";
import { SuccessSchema } from "@/server/models/profile";

const gameSummaryColumns = {
  gameId: games.id,
  difficulty: games.difficulty,
  status: games.status,
  winner: games.winner,
  pointsEarned: games.score,
};
const placementColumns = {
  type: ships.type,
  row: ships.row,
  col: ships.col,
  orientation: ships.orientation,
};
const attackColumns = {
  row: moves.row,
  col: moves.col,
  result: moves.result,
  sunk: moves.sunk,
  player: moves.player,
};

type GameAttacks = {
  playerAttacks: Attack[];
  computerAttacks: Attack[];
};

function revealedComputerShips(
  fleet: ShipPlacement[],
  attacks: Attack[],
): ShipPlacement[] {
  const sinkingShots = new Set(
    attacks.filter((attack) => attack.sunk).map(cellKey),
  );
  if (sinkingShots.size === 0) return [];

  const occupied = new Set(fleet.flatMap(shipCells).map(cellKey));
  const hits = hitCellKeys(attacks);
  return fleet.filter((ship) => {
    if (shipCells(ship).some((cell) => sinkingShots.has(cellKey(cell)))) {
      return true;
    }
    if (ship.type !== "submarine" || !hits.has(cellKey(ship))) return false;

    // Older submarines occupied three cells. A recorded sinking shot may be on the former tail.
    const { row, col, orientation } = ship;
    const legacyTail = [1, 2].map((offset) =>
      cellKey({
        row: row + (orientation === "vertical" ? offset : 0),
        col: col + (orientation === "horizontal" ? offset : 0),
      }),
    );
    return (
      legacyTail.every((key) => hits.has(key) && !occupied.has(key)) &&
      legacyTail.some((key) => sinkingShots.has(key))
    );
  });
}

async function readGameAttacks(
  tx: Transaction,
  gameId: string,
): Promise<GameAttacks> {
  const attacks = await tx
    .select(attackColumns)
    .from(moves)
    .where(eq(moves.gameId, gameId))
    .orderBy(asc(moves.moveNumber));
  const playerAttacks: Attack[] = [];
  const computerAttacks: Attack[] = [];
  for (const { player, ...attack } of attacks) {
    const history = player === "player" ? playerAttacks : computerAttacks;
    history.push(attack);
  }
  return { playerAttacks, computerAttacks };
}

async function ownedGame(
  db: Database | Transaction,
  userId: string,
  gameId: string,
  lock = false,
): Promise<typeof games.$inferSelect> {
  const query = db
    .select()
    .from(games)
    .where(and(eq(games.id, gameId), eq(games.userId, userId)));
  const [game] = lock ? await query.for("update") : await query;
  if (!game)
    throw new TRPCError({ code: "NOT_FOUND", message: "Game not found." });
  return game;
}

export const gamesRouter = createTRPCRouter({
  createGame: protectedDatabaseProcedure
    .input(z.object({ difficulty: DifficultySchema }))
    .output(
      GameSummarySchema.pick({ gameId: true, status: true, difficulty: true }),
    )
    .mutation(async ({ ctx, input }) => {
      const [profile] = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, ctx.subject.id));
      if (!profile)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Create your profile first with profiles.handleNewUser.",
        });
      const [game] = await ctx.db
        .insert(games)
        .values({ userId: ctx.subject.id, difficulty: input.difficulty })
        .returning({
          gameId: games.id,
          status: games.status,
          difficulty: games.difficulty,
        });
      return game;
    }),

  getGames: protectedDatabaseProcedure
    .input(z.object({ viewerId: z.uuid().optional() }).optional())
    .output(z.object({ games: z.array(GameHistorySchema) }))
    .query(async ({ ctx, input }) => {
      if (input?.viewerId && input.viewerId !== ctx.subject.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      return {
        games: await ctx.db
          .select({
            ...gameSummaryColumns,
            createdAt: games.createdAt,
            finishedAt: games.finishedAt,
            totalGuesses: count(moves.id),
          })
          .from(games)
          .leftJoin(
            moves,
            and(eq(moves.gameId, games.id), eq(moves.player, "player")),
          )
          .where(eq(games.userId, ctx.subject.id))
          .groupBy(games.id)
          .orderBy(desc(games.createdAt), desc(games.id)),
      };
    }),

  getGame: protectedDatabaseProcedure
    .input(GameIdInputSchema)
    .output(GameStateSchema)
    .query(({ ctx, input }) =>
      ctx.db.transaction(
        async (tx) => {
          const game = await ownedGame(tx, ctx.subject.id, input.gameId);
          const fleet = await tx
            .select({ ...placementColumns, owner: ships.owner })
            .from(ships)
            .where(eq(ships.gameId, game.id));
          const attacks = await readGameAttacks(tx, game.id);
          return {
            gameId: game.id,
            difficulty: game.difficulty,
            status: game.status,
            winner: game.winner,
            pointsEarned: game.score,
            playerShips: fleet.filter((ship) => ship.owner === "player"),
            sunkComputerShips: revealedComputerShips(
              fleet.filter((ship) => ship.owner === "computer"),
              attacks.playerAttacks,
            ),
            ...attacks,
          };
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      ),
    ),

  setShips: protectedDatabaseProcedure
    .input(SetShipsInputSchema)
    .output(SuccessSchema.extend({ status: z.literal("active") }))
    .mutation(async ({ ctx, input }) => {
      const error = placementError(input.ships);
      if (error) throw new TRPCError({ code: "BAD_REQUEST", message: error });

      return ctx.db.transaction(async (tx) => {
        const game = await ownedGame(tx, ctx.subject.id, input.gameId, true);
        if (game.status !== "setup")
          throw new TRPCError({
            code: "CONFLICT",
            message: "Ships can only be placed during setup.",
          });
        await tx.insert(ships).values([
          ...input.ships.map((ship) => ({
            ...ship,
            gameId: game.id,
            owner: "player" as const,
          })),
          ...generateFleet().map((ship) => ({
            ...ship,
            gameId: game.id,
            owner: "computer" as const,
          })),
        ]);
        await tx
          .update(games)
          .set({ status: "active" })
          .where(eq(games.id, game.id));
        return { success: true as const, status: "active" as const };
      });
    }),

  setAttack: protectedDatabaseProcedure
    .input(SetAttackInputSchema)
    .output(SetAttackOutputSchema)
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        // Serialize turns, forfeits, and setup on this game before reading its state.
        const game = await ownedGame(tx, ctx.subject.id, input.gameId, true);
        if (game.status !== "active")
          throw new TRPCError({
            code: "CONFLICT",
            message: "Only active games accept attacks.",
          });

        const fleet = await tx
          .select({ ...placementColumns, owner: ships.owner })
          .from(ships)
          .where(eq(ships.gameId, game.id));
        const playerShips = fleet.filter((ship) => ship.owner === "player");
        const computerShips = fleet.filter((ship) => ship.owner === "computer");
        const { playerAttacks, computerAttacks } = await readGameAttacks(
          tx,
          game.id,
        );
        if (
          playerAttacks.some(
            (attack) => attack.row === input.row && attack.col === input.col,
          )
        ) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "You have already attacked this cell.",
          });
        }

        const nextMoveNumber =
          playerAttacks.length + computerAttacks.length + 1;
        const cell = { row: input.row, col: input.col };
        const playerAttack = resolveAttack(computerShips, playerAttacks, cell);
        playerAttacks.push(playerAttack);
        const fleetSize = ShipTypeSchema.options.length;
        const playerWon =
          sunkShips(computerShips, playerAttacks).length === fleetSize;

        let winner: (typeof games.$inferSelect)["winner"] = playerWon
          ? "player"
          : null;
        let computerAttack: Attack | null = null;
        if (!playerWon) {
          const target = chooseComputerAttack(
            game.difficulty,
            computerAttacks,
            sunkShips(playerShips, computerAttacks),
          );
          computerAttack = resolveAttack(playerShips, computerAttacks, target);
          computerAttacks.push(computerAttack);
          if (sunkShips(playerShips, computerAttacks).length === fleetSize) {
            winner = "computer";
          }
        }

        const status = winner ? ("completed" as const) : ("active" as const);
        const pointsEarned = winner
          ? calculateScore(playerAttacks, game.difficulty, playerWon)
          : 0;

        const turnMoves: (typeof moves.$inferInsert)[] = [
          {
            ...playerAttack,
            gameId: game.id,
            player: "player",
            moveNumber: nextMoveNumber,
          },
        ];
        if (computerAttack)
          turnMoves.push({
            ...computerAttack,
            gameId: game.id,
            player: "computer",
            moveNumber: nextMoveNumber + 1,
          });
        await tx.insert(moves).values(turnMoves);
        if (winner) {
          await tx
            .update(games)
            .set({
              status,
              winner,
              score: pointsEarned,
              finishedAt: new Date(),
            })
            .where(eq(games.id, game.id));
          await tx
            .update(users)
            .set({ totalScore: sql`${users.totalScore} + ${pointsEarned}` })
            .where(eq(users.id, ctx.subject.id));
        }
        return { playerAttack, computerAttack, status, winner, pointsEarned };
      }),
    ),

  forfeitGame: protectedDatabaseProcedure
    .input(GameIdInputSchema)
    .output(
      SuccessSchema.extend({
        status: z.literal("forfeited"),
        winner: z.literal("computer"),
        pointsEarned: z.number().int().nonpositive(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        const game = await ownedGame(tx, ctx.subject.id, input.gameId, true);
        if (game.status === "setup")
          throw new TRPCError({
            code: "CONFLICT",
            message: "Confirm your fleet and start the game before forfeiting.",
          });
        if (game.status === "completed")
          throw new TRPCError({
            code: "CONFLICT",
            message: "Completed games cannot be forfeited.",
          });
        let pointsEarned = game.score;
        if (game.status === "active") {
          const [profile] = await tx
            .select({ totalScore: users.totalScore })
            .from(users)
            .where(eq(users.id, game.userId))
            .for("no key update");
          const totalScore = Math.max(
            0,
            profile.totalScore - SCORING.forfeitPenalty,
          );
          pointsEarned = totalScore - profile.totalScore;

          await tx
            .update(users)
            .set({ totalScore })
            .where(eq(users.id, game.userId));
          await tx
            .update(games)
            .set({
              status: "forfeited",
              winner: "computer",
              score: pointsEarned,
              finishedAt: new Date(),
            })
            .where(eq(games.id, game.id));
        }
        return {
          success: true as const,
          status: "forfeited" as const,
          winner: "computer" as const,
          pointsEarned,
        };
      }),
    ),
});
