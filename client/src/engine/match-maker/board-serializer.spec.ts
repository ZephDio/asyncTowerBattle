import { implementsTrait } from "@ddd-ts/traits";
import { Cell } from "../../shared/position";
import { GRID_GROWTH_CYCLE } from "../grid/grid-sizes";
import { deserializeBoard, serializeBoard } from "./board-serializer";
import { LocalMatchMaker } from "./local-match-maker";
// After the serializer: loaded first, these run into the engine's grid <-> render traits import cycle.
import { shopBlueprints } from "../shop/retail/retail-filler";
import { TowerBuilder } from "../constructs/tower/recruit/tower-fixtures";
import { Unit } from "../units/recruit/unit";
import { ReserveGranary } from "../constructs/totem/recruit/implementation/reserve-granary";
import { Cauldron } from "../constructs/totem/recruit/implementation/cauldron";
import { Butchery } from "../constructs/totem/recruit/implementation/butchery";
import { HuntersAcademy } from "../constructs/barrack/recruit/implementation/hunters-academy";
import { Science } from "../../shared/traits/engine/science";
import { Stonemason } from "../constructs/totem/recruit/implementation/stonemason";

const rounds = GRID_GROWTH_CYCLE.map((_, index) => index + 1);

const shopUnits = shopBlueprints()
	.map((blueprint) => new blueprint({}).toRecruit(new Cell({ x: 0, y: 0 })))
	.filter((recruit) => implementsTrait(recruit, Unit));

describe("board serializer", () => {
	it.each(rounds)("rebuilds the local round %i board from its serialized form", (round) => {
		const { army, randomSeed } = LocalMatchMaker.board(round);
		const board = serializeBoard(army, round, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(serializeBoard(opponent.army, round, opponent.randomSeed)).toEqual(board);
		expect(opponent.army.path.length).toBe(army.path.length);
		expect(opponent.army.defaultUnit.constructor).toBe(army.defaultUnit.constructor);
	});

	it("serializes and rebuilds the blacksmith tower under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		const board = serializeBoard(army, 4, randomSeed);
		const blacksmiths = board.elements.filter((element) => element.kind === "tower" && element.type === "blacksmith");

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(blacksmiths).toHaveLength(1);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("BlacksmithTower");
	});

	it("serializes and rebuilds a forest cabin under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		army.grid.setElement(new TowerBuilder().celled(new Cell({ x: 0, y: 0 })).buildForestCabin());
		const board = serializeBoard(army, 4, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(board.elements.some((element) => element.kind === "tower" && element.type === "forest-cabin")).toBe(true);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("ForestCabin");
		expect(serializeBoard(opponent.army, 4, opponent.randomSeed)).toEqual(board);
	});

	it("serializes and rebuilds a stonemason under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		army.grid.setElement(new Stonemason(new Cell({ x: 0, y: 0 })));
		const board = serializeBoard(army, 4, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(board.elements.some((element) => element.kind === "totem" && element.type === "stonemason")).toBe(true);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("Stonemason");
		expect(serializeBoard(opponent.army, 4, opponent.randomSeed)).toEqual(board);
	});

	it("serializes and rebuilds a butchery under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		army.grid.setElement(new Butchery(new Cell({ x: 0, y: 0 })));
		const board = serializeBoard(army, 4, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(board.elements.some((element) => element.kind === "totem" && element.type === "butchery")).toBe(true);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("Butchery");
		expect(serializeBoard(opponent.army, 4, opponent.randomSeed)).toEqual(board);
	});

	it("serializes and rebuilds a reserve granary under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		army.grid.setElement(new ReserveGranary(new Cell({ x: 0, y: 0 })));
		const board = serializeBoard(army, 4, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(board.elements.some((element) => element.kind === "totem" && element.type === "reserve-granary")).toBe(true);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("ReserveGranary");
		expect(serializeBoard(opponent.army, 4, opponent.randomSeed)).toEqual(board);
	});

	it("serializes and rebuilds a cauldron under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		army.grid.setElement(new Cauldron(new Cell({ x: 0, y: 0 })));
		const board = serializeBoard(army, 4, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(board.elements.some((element) => element.kind === "totem" && element.type === "cauldron")).toBe(true);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("Cauldron");
	});

	it("serializes and rebuilds a hunter's academy under its own type", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		army.grid.setElement(new HuntersAcademy(new Cell({ x: 0, y: 0 })));
		const board = serializeBoard(army, 4, randomSeed);

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(board.elements.some((element) => element.kind === "barrack" && element.type === "hunters-academy")).toBe(
			true,
		);
		expect(opponent.army.grid.getRecruits().map((recruit) => recruit.constructor.name)).toContain("HuntersAcademy");
	});

	it("still loads a board holding traps, though the army has no Trap science", () => {
		const { army, randomSeed } = LocalMatchMaker.board(4);
		const board = serializeBoard(army, 4, randomSeed);
		const [first, second] = board.elements.filter((element) => element.kind === "path");
		if (first?.kind !== "path" || second?.kind !== "path") throw new Error("The round 4 board has no path");
		first.trap = "slowing";
		second.trap = "stun";

		const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

		expect(opponent.army.sciences.has(Science.Trap)).toBe(false);
		expect(serializeBoard(opponent.army, 4, opponent.randomSeed)).toEqual(board);
	});

	it("knows every unit the shop sells", () => {
		expect(shopUnits.map((unit) => unit.constructor.name)).toEqual(expect.arrayContaining(["GoGoat", "ParadiseBird"]));
	});

	it.each(shopUnits.map((unit) => [unit.constructor.name, unit] as const))(
		"rebuilds a barrack holding a %s",
		(_name, unit) => {
			const { army, randomSeed } = LocalMatchMaker.board(1);
			const barrack = army.barracks[0];
			if (!barrack) throw new Error("The round 1 board has no barrack");
			barrack.setUnit(unit);
			const board = serializeBoard(army, 1, randomSeed);

			const opponent = deserializeBoard(JSON.parse(JSON.stringify(board)));

			expect(opponent.army.barracks.map((rebuilt) => rebuilt.unitRecruit?.constructor)).toContain(unit.constructor);
			expect(serializeBoard(opponent.army, 1, opponent.randomSeed)).toEqual(board);
		},
	);
});
