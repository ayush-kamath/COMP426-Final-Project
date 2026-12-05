import {
  BOARD_SIZE,
  OrientationSchema,
  SHIP_LENGTHS,
  ShipTypeSchema,
  type Attack,
  type Cell,
  type Difficulty,
  type ShipPlacement,
} from "@/server/models/game";

export const SCORING = {
  hit: 10,
  sunk: 25,
  easyWin: 100,
  hardWin: 200,
  efficiencyPerUntriedCell: 5,
  forfeitPenalty: 10,
} as const;

export function victoryBonus(difficulty: Difficulty): number {
  return difficulty === "hard" ? SCORING.hardWin : SCORING.easyWin;
}

export function cellKey(cell: Cell): string {
  return `${cell.row},${cell.col}`;
}

export function cellLabel(cell: Cell): string {
  return `${String.fromCharCode(65 + cell.row)}${cell.col + 1}`;
}

export function shipCells(ship: ShipPlacement): Cell[] {
  return Array.from({ length: SHIP_LENGTHS[ship.type] }, (_, offset) => ({
    row: ship.row + (ship.orientation === "vertical" ? offset : 0),
    col: ship.col + (ship.orientation === "horizontal" ? offset : 0),
  }));
}

function inBounds(cell: Cell): boolean {
  return (
    cell.row >= 0 &&
    cell.row < BOARD_SIZE &&
    cell.col >= 0 &&
    cell.col < BOARD_SIZE
  );
}

export function placementError(ships: ShipPlacement[]): string | undefined {
  const shipTypeCount = ShipTypeSchema.options.length;
  if (
    ships.length !== shipTypeCount ||
    new Set(ships.map((ship) => ship.type)).size !== shipTypeCount
  ) {
    return "Place exactly one of each of the five ship types.";
  }

  return fleetPositionError(ships);
}

export function fleetPositionError(ships: ShipPlacement[]): string | undefined {
  const occupied = new Set<string>();
  for (const ship of ships) {
    for (const cell of shipCells(ship)) {
      if (!inBounds(cell)) return "Ships must fit entirely within the board.";
      const key = cellKey(cell);
      if (occupied.has(key)) return "Ships cannot overlap.";
      occupied.add(key);
    }
  }
}

function randomChoice<T>(values: T[], random: () => number): T {
  if (values.length === 0) throw new Error("No available choices.");
  return values[Math.floor(random() * values.length)];
}

export function generateFleet(
  random: () => number = Math.random,
): ShipPlacement[] {
  const fleet: ShipPlacement[] = [];
  const occupied = new Set<string>();

  for (const type of ShipTypeSchema.options) {
    const candidates: ShipPlacement[] = [];
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        for (const orientation of OrientationSchema.options) {
          const ship = { type, row, col, orientation };
          if (
            shipCells(ship).every(
              (cell) => inBounds(cell) && !occupied.has(cellKey(cell)),
            )
          ) {
            candidates.push(ship);
          }
        }
      }
    }
    const ship = randomChoice(candidates, random);
    fleet.push(ship);
    shipCells(ship).forEach((cell) => occupied.add(cellKey(cell)));
  }
  return fleet;
}

export function hitCellKeys(attacks: Attack[]): Set<string> {
  return new Set(
    attacks.filter((attack) => attack.result === "hit").map(cellKey),
  );
}

function isShipSunk(ship: ShipPlacement, hits: ReadonlySet<string>): boolean {
  return shipCells(ship).every((cell) => hits.has(cellKey(cell)));
}

export function sunkShips(
  ships: ShipPlacement[],
  attacks: Attack[],
): ShipPlacement[] {
  const hits = hitCellKeys(attacks);
  return ships.filter((ship) => isShipSunk(ship, hits));
}

export function resolveAttack(
  ships: ShipPlacement[],
  previousAttacks: Attack[],
  cell: Cell,
): Attack {
  const target = cellKey(cell);
  const hitShip = ships.find((ship) =>
    shipCells(ship).some((occupied) => cellKey(occupied) === target),
  );
  if (!hitShip) return { ...cell, result: "miss", sunk: false };

  const hits = hitCellKeys(previousAttacks);
  hits.add(target);
  return { ...cell, result: "hit", sunk: isShipSunk(hitShip, hits) };
}

const ORTHOGONAL_OFFSETS = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

function hardAttackTargets(
  attacks: Attack[],
  knownSunkShips: ShipPlacement[],
  tried: ReadonlySet<string>,
): Cell[] {
  // Only revealed ships guide targeting on hard mode.
  const sunkCells = new Set(knownSunkShips.flatMap(shipCells).map(cellKey));
  const unresolvedHits = attacks.filter(
    (attack) => attack.result === "hit" && !sunkCells.has(cellKey(attack)),
  );
  const unresolvedHitKeys = new Set(unresolvedHits.map(cellKey));
  const lineEnds = new Map<string, Cell>();
  const otherNeighbors = new Map<string, Cell>();

  for (const hit of unresolvedHits) {
    for (const offset of ORTHOGONAL_OFFSETS) {
      const cell = { row: hit.row + offset.row, col: hit.col + offset.col };
      const key = cellKey(cell);
      if (!inBounds(cell) || tried.has(key)) continue;

      const opposite = {
        row: hit.row - offset.row,
        col: hit.col - offset.col,
      };
      const targets = unresolvedHitKeys.has(cellKey(opposite))
        ? lineEnds
        : otherNeighbors;
      targets.set(key, cell);
    }
  }

  // Touching ships can create a line of hits, so keep the other neighbors as a fallback.
  const targets = lineEnds.size > 0 ? lineEnds : otherNeighbors;
  return [...targets.values()];
}

export function chooseComputerAttack(
  difficulty: Difficulty,
  attacks: Attack[],
  knownSunkShips: ShipPlacement[] = [],
  random: () => number = Math.random,
): Cell {
  const tried = new Set(attacks.map(cellKey));
  if (difficulty === "hard") {
    const targets = hardAttackTargets(attacks, knownSunkShips, tried);
    if (targets.length > 0) return randomChoice(targets, random);
  }

  const available: Cell[] = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const cell = { row, col };
      if (!tried.has(cellKey(cell))) available.push(cell);
    }
  }
  return randomChoice(available, random);
}

export function calculateScore(
  attacks: Attack[],
  difficulty: Difficulty,
  won: boolean,
): number {
  const attackPoints = attacks.reduce(
    (total, attack) =>
      total +
      (attack.result === "hit" ? SCORING.hit : 0) +
      (attack.sunk ? SCORING.sunk : 0),
    0,
  );
  if (!won) return attackPoints;

  const untriedCells = Math.max(0, BOARD_SIZE * BOARD_SIZE - attacks.length);
  const efficiencyBonus = untriedCells * SCORING.efficiencyPerUntriedCell;
  return attackPoints + victoryBonus(difficulty) + efficiencyBonus;
}
