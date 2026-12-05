import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateScore,
  cellKey,
  chooseComputerAttack,
  fleetPositionError,
  generateFleet,
  placementError,
  resolveAttack,
  shipCells,
  sunkShips,
} from "@/server/game/rules";
import type { Attack, ShipPlacement } from "@/server/models/game";

test("partial fleets allow valid edge placements and reject overlap and overflow", () => {
  const carrier: ShipPlacement = {
    type: "carrier",
    row: 0,
    col: 5,
    orientation: "horizontal",
  };
  const destroyer: ShipPlacement = {
    type: "destroyer",
    row: 8,
    col: 9,
    orientation: "vertical",
  };
  assert.equal(fleetPositionError([]), undefined);
  assert.equal(fleetPositionError([carrier, destroyer]), undefined);
  assert.equal(
    fleetPositionError([{ ...carrier, col: 6 }]),
    "Ships must fit entirely within the board.",
  );
  assert.equal(
    fleetPositionError([{ ...destroyer, row: 9 }]),
    "Ships must fit entirely within the board.",
  );
  assert.equal(
    fleetPositionError([carrier, { ...destroyer, row: 0 }]),
    "Ships cannot overlap.",
  );
  assert.equal(
    fleetPositionError([carrier, { ...destroyer, row: 1 }]),
    undefined,
  );
  assert.equal(
    placementError([carrier, destroyer]),
    "Place exactly one of each of the five ship types.",
  );
});

test("random fleets always contain five valid, nonoverlapping ships", () => {
  for (let i = 0; i < 100; i++) {
    const fleet = generateFleet();
    assert.equal(placementError(fleet), undefined);
    assert.equal(new Set(fleet.flatMap(shipCells).map(cellKey)).size, 15);
  }
});

test("a one-cell submarine fits the corner and sinks on its first hit", () => {
  for (const orientation of ["horizontal", "vertical"] as const) {
    const submarine: ShipPlacement = {
      type: "submarine",
      row: 9,
      col: 9,
      orientation,
    };
    assert.deepEqual(shipCells(submarine), [{ row: 9, col: 9 }]);
    assert.equal(fleetPositionError([submarine]), undefined);
    assert.deepEqual(resolveAttack([submarine], [], { row: 9, col: 9 }), {
      row: 9,
      col: 9,
      result: "hit",
      sunk: true,
    });
  }
});

test("easy mode ignores earlier hits while hard mode pursues their neighbors", () => {
  const attacks: Attack[] = [{ row: 5, col: 5, result: "hit", sunk: false }];
  assert.deepEqual(
    chooseComputerAttack("easy", attacks, [], () => 0),
    { row: 0, col: 0 },
  );
  assert.deepEqual(
    chooseComputerAttack("hard", attacks, [], () => 0),
    { row: 4, col: 5 },
  );
});

test("hard mode keeps unresolved targets after a miss and respects board edges", () => {
  const attacks: Attack[] = [
    { row: 0, col: 0, result: "hit", sunk: false },
    { row: 1, col: 0, result: "miss", sunk: false },
  ];
  assert.deepEqual(chooseComputerAttack("hard", attacks), { row: 0, col: 1 });
});

test("hard mode prefers both ends of horizontal and vertical hit lines", () => {
  const lines = [
    {
      hits: [
        { row: 4, col: 4 },
        { row: 4, col: 5 },
      ],
      ends: [
        { row: 4, col: 3 },
        { row: 4, col: 6 },
      ],
    },
    {
      hits: [
        { row: 4, col: 4 },
        { row: 5, col: 4 },
      ],
      ends: [
        { row: 3, col: 4 },
        { row: 6, col: 4 },
      ],
    },
  ];
  for (const { hits, ends } of lines) {
    const attacks = hits.map((cell): Attack => ({
      ...cell,
      result: "hit",
      sunk: false,
    }));
    assert.deepEqual(
      chooseComputerAttack("hard", attacks, [], () => 0),
      ends[0],
    );
    assert.deepEqual(
      chooseComputerAttack("hard", attacks, [], () => 0.99),
      ends[1],
    );
  }
});

test("hard mode returns to side neighbors when hits belong to touching ships", () => {
  const fleet: ShipPlacement[] = [
    { type: "destroyer", row: 0, col: 0, orientation: "vertical" },
    { type: "cruiser", row: 0, col: 1, orientation: "vertical" },
  ];
  const attacks: Attack[] = [];
  for (const col of [0, 1, 2]) {
    attacks.push(resolveAttack(fleet, attacks, { row: 0, col }));
  }

  assert.deepEqual(
    chooseComputerAttack("hard", attacks, [], () => 0),
    {
      row: 1,
      col: 0,
    },
  );
  assert.deepEqual(
    chooseComputerAttack("hard", attacks, [], () => 0.99),
    {
      row: 1,
      col: 1,
    },
  );
});

test("sunk ships stop attracting attacks while other unresolved hits remain targets", () => {
  const destroyer: ShipPlacement = {
    type: "destroyer",
    row: 0,
    col: 0,
    orientation: "horizontal",
  };
  const attacks: Attack[] = [
    { row: 0, col: 0, result: "hit", sunk: false },
    { row: 0, col: 1, result: "hit", sunk: true },
  ];
  assert.deepEqual(
    chooseComputerAttack("hard", attacks, [destroyer], () => 0),
    { row: 0, col: 2 },
  );
  attacks.push({ row: 0, col: 2, result: "hit", sunk: false });
  assert.deepEqual(
    chooseComputerAttack("hard", attacks, [destroyer], () => 0),
    { row: 1, col: 2 },
  );
});

test("both strategies can exhaust the board without repeating a cell", () => {
  for (const difficulty of ["easy", "hard"] as const) {
    const fleet = generateFleet();
    const attacks: Attack[] = [];
    for (let i = 0; i < 100; i++) {
      const cell = chooseComputerAttack(
        difficulty,
        attacks,
        sunkShips(fleet, attacks),
      );
      assert.ok(!attacks.some((attack) => cellKey(attack) === cellKey(cell)));
      attacks.push(resolveAttack(fleet, attacks, cell));
    }
    assert.equal(
      attacks.filter((attack) => attack.result === "hit").length,
      15,
    );
    assert.equal(attacks.filter((attack) => attack.sunk).length, 5);
    assert.equal(
      calculateScore(attacks, difficulty, true),
      difficulty === "easy" ? 375 : 475,
    );
    assert.equal(calculateScore(attacks, difficulty, false), 275);
  }
});

test("winning efficiency bonuses decrease by five points per additional player guess", () => {
  const fleet = generateFleet(() => 0);
  const hits: Attack[] = [];
  for (const cell of fleet.flatMap(shipCells))
    hits.push(resolveAttack(fleet, hits, cell));
  const occupied = new Set(hits.map(cellKey));
  const misses: Attack[] = [];
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      if (!occupied.has(cellKey({ row, col })))
        misses.push({ row, col, result: "miss", sunk: false });
    }
  }
  for (const difficulty of ["easy", "hard"] as const) {
    const base = difficulty === "easy" ? 375 : 475;
    for (let extraGuesses = 0; extraGuesses <= misses.length; extraGuesses++) {
      const attacks = [...misses.slice(0, extraGuesses), ...hits];
      assert.equal(
        calculateScore(attacks, difficulty, true),
        base + 5 * (100 - attacks.length),
      );
      assert.equal(calculateScore(attacks, difficulty, false), 275);
    }
  }
});
