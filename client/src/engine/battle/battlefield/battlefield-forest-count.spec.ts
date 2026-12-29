// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { ArmyFactory } from "../../army/army-fixtures";
import { Army } from "../../army/army";
import { Forest } from "../../environment/forest";
import { Cell } from "../../../shared/position";
import { LocalMatchMaker } from "../../match-maker/local-match-maker";
import { Faction } from "../../menu/main-menu";
import { Battlefield } from "./battlefield";
import { ArmyGrid } from "../../grid/grid";

const freeCells = (army: Army, count: number) => {
	const cells: Cell[] = [];
	for (let x = 0; x < army.grid.width && cells.length < count; x++) {
		for (let y = 0; y < army.grid.height && cells.length < count; y++) {
			const cell = new Cell({ x, y });
			if (!army.grid.tiles.has(ArmyGrid.posToString(cell))) cells.push(cell);
		}
	}
	return cells;
};

const forests = (army: Army) => army.environment.filter((element) => element instanceof Forest).length;

describe("the side of the armies in battle", () => {
	it("tells the opponent's army apart, to color its gain popups", () => {
		const { alliedArmy, enemyArmy } = new Battlefield(
			ArmyFactory.default(Faction.Elf),
			LocalMatchMaker.board(1).army,
			() => {},
			() => 0.5,
			{ clock: 0 },
		);

		expect([alliedArmy.side, enemyArmy.side]).toEqual(["allied", "enemy"]);
	});
});

describe("the Forests an army owns in battle", () => {
	it("counts the trees of its own half only", () => {
		const allied = ArmyFactory.default(Faction.Elf);
		const enemy = LocalMatchMaker.board(1).army;
		const alliedBefore = forests(allied);
		const enemyBefore = forests(enemy);
		freeCells(allied, 3).forEach((cell) => allied.grid.setElement(new Forest(cell)));
		freeCells(enemy, 1).forEach((cell) => enemy.grid.setElement(new Forest(cell)));

		const { alliedArmy, enemyArmy } = new Battlefield(
			allied,
			enemy,
			() => {},
			() => 0.5,
			{ clock: 0 },
		);

		expect(alliedArmy.countWithTag("Forest")).toBe(alliedBefore + 3);
		expect(enemyArmy.countWithTag("Forest")).toBe(enemyBefore + 1);
		expect(alliedArmy.getHooks().countAlliedWithTag("Forest")).toBe(alliedArmy.countWithTag("Forest"));
	});
});
