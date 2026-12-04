import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateScore,
  cellKey,
  chooseComputerAttack,
  generateFleet,
  placementError,
  resolveAttack,
  shipCells,
  sunkShips,
} from "@/server/game/rules";
import type { Attack, ShipPlacement } from "@/server/models/game";

test("random fleets always contain five valid, nonoverlapping ships", () => {
  for (let i = 0; i < 100; i++) {
    const fleet = generateFleet();
    assert.equal(placementError(fleet), undefined);
    assert.equal(new Set(fleet.flatMap(shipCells).map(cellKey)).size, 17);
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
  attacks.push({ row: 5, col: 5, result: "hit", sunk: false });
  assert.deepEqual(
    chooseComputerAttack("hard", attacks, [destroyer], () => 0),
    { row: 4, col: 5 },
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
      17,
    );
    assert.equal(attacks.filter((attack) => attack.sunk).length, 5);
    assert.equal(
      calculateScore(attacks, difficulty, true),
      difficulty === "easy" ? 395 : 495,
    );
    assert.equal(calculateScore(attacks, difficulty, false), 295);
  }
});
