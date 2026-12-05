import { z } from "zod";

export const BOARD_SIZE = 10;
export const SHIP_LENGTHS = {
  carrier: 5,
  battleship: 4,
  cruiser: 3,
  submarine: 1,
  destroyer: 2,
} as const;

export const SHIP_NAMES = {
  carrier: "Carrier",
  battleship: "Battleship",
  cruiser: "Cruiser",
  submarine: "Submarine",
  destroyer: "Destroyer",
} as const;

export const DifficultySchema = z.enum(["easy", "hard"]);
export const GameStatusSchema = z.enum([
  "setup",
  "active",
  "completed",
  "forfeited",
]);
export const OwnerSchema = z.enum(["player", "computer"]);
export const OrientationSchema = z.enum(["horizontal", "vertical"]);
export const ShipTypeSchema = z.enum([
  "carrier",
  "battleship",
  "cruiser",
  "submarine",
  "destroyer",
]);
export const CellSchema = z.object({
  row: z
    .number()
    .int()
    .min(0)
    .max(BOARD_SIZE - 1),
  col: z
    .number()
    .int()
    .min(0)
    .max(BOARD_SIZE - 1),
});
export const ShipPlacementSchema = CellSchema.extend({
  type: ShipTypeSchema,
  orientation: OrientationSchema,
});
export const AttackSchema = CellSchema.extend({
  result: z.enum(["hit", "miss"]),
  sunk: z.boolean(),
});
export const GameIdInputSchema = z.object({ gameId: z.uuid() });
export const GameSummarySchema = z.object({
  gameId: z.uuid(),
  difficulty: DifficultySchema,
  status: GameStatusSchema,
  winner: OwnerSchema.nullable(),
  pointsEarned: z.number().int(),
});
export const GameHistorySchema = GameSummarySchema.extend({
  createdAt: z.date(),
  finishedAt: z.date().nullable(),
  totalGuesses: z.number().int().nonnegative(),
});
export const GameStateSchema = GameSummarySchema.extend({
  playerShips: z.array(ShipPlacementSchema),
  sunkComputerShips: z.array(ShipPlacementSchema),
  playerAttacks: z.array(AttackSchema),
  computerAttacks: z.array(AttackSchema),
});
export const SetShipsInputSchema = GameIdInputSchema.extend({
  ships: z.array(ShipPlacementSchema).length(5),
});
export const SetAttackInputSchema = GameIdInputSchema.extend(CellSchema.shape);
export const SetAttackOutputSchema = z.object({
  playerAttack: AttackSchema,
  computerAttack: AttackSchema.nullable(),
  status: GameStatusSchema,
  winner: OwnerSchema.nullable(),
  pointsEarned: z.number().int(),
});

export type Cell = z.infer<typeof CellSchema>;
export type ShipPlacement = z.infer<typeof ShipPlacementSchema>;
export type Attack = z.infer<typeof AttackSchema>;
export type Difficulty = z.infer<typeof DifficultySchema>;
