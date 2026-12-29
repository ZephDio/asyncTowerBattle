import { ArmyFactory } from "../army/army-fixtures";
import { Forest } from "../environment/forest";
import { Rock } from "../environment/rock";
import { Faction } from "../menu/main-menu";
import { Army } from "../army/army";
import { CastleFactory } from "../castle/recruit/castle-recruit-fixtures";
import { BasicBarrackBlueprint } from "../constructs/barrack/blueprint/implementation/basic-barrack-blueprint";
import { WindmillTurretBlueprint } from "../constructs/tower/blueprint/implementation/windmill-turret-blueprint";
import { TowerBuilder } from "../constructs/tower/recruit/tower-fixtures";
import { Cell } from "../../shared/position";
import { ArmyGrid } from "../grid/grid";
import { armyGridSize } from "../grid/grid-sizes";
import { REFRESH_COST } from "../shop/refresh-cost";
import { Inventory } from "../grid/inventory/unit-inventory";
import { PathFactory } from "../path/army/path-fixtures";
import { RushBarrackBlueprint } from "../constructs/barrack/blueprint/implementation/rush-barrack-blueprint";
import { CornFieldBlueprint } from "../constructs/totem/blueprint/implementation/corn-field-blueprint";
import { CropsFieldBlueprint } from "../constructs/totem/blueprint/implementation/crops-field-blueprint";
import { BakeryBlueprint } from "../constructs/totem/blueprint/implementation/bakery-blueprint";
import { PowderMagazineBlueprint } from "../constructs/totem/blueprint/implementation/powder-magazine-blueprint";
import { WindmillBlueprint } from "../constructs/totem/blueprint/implementation/windmill-blueprint";
import { LighthouseBlueprint } from "../constructs/tower/blueprint/implementation/lighthouse-blueprint";
import { ChoupissonBlueprint } from "../units/blueprint/implementation/choupisson-blueprint";
import { GoGoatBlueprint } from "../units/blueprint/implementation/go-goat-blueprint";
import { DwarfBlueprint } from "../units/blueprint/implementation/dwarf-blueprint";
import { TutorialCell, TutorialScript } from "./tutorial-script";

// The enemy of round 1: the castle, the same path around the grid and a single tower right above the bottom row of the
// path so that it shoots at the walkers.
const weakOpponent = () => {
	const size = armyGridSize(1);
	const grid = ArmyGrid.sized(size);
	const tower = new TowerBuilder().celled(new Cell({ x: 3, y: 1 })).buildWindmillTurret();
	for (const element of [CastleFactory.dwarf(size), tower, ...PathFactory.default]) grid.setElement(element);
	return { army: new Army(grid, new Inventory(), new DwarfBlueprint({})), randomSeed: 42 };
};

// The cells the grid gained in round 2: a row at the bottom and a column on the right.
const NEW_CELLS: TutorialCell[] = [
	...Array.from({ length: 9 }, (_, x): TutorialCell => [x, 0]),
	...Array.from({ length: 6 }, (_, y): TutorialCell => [8, y + 1]),
];

// What stays allowed in the rest of round 2's shop: the player can still edit the path (move its tiles, use the reserve's)
// before the second fight.
const PATH_EDITING = { move: "path", dropPath: true, reserve: true, cyclePath: true } as const;

type Spot = readonly [x: number, y: number];
type Barracks = { basic: Spot; rush: Spot };

// The player's barracks, in the top row of the board where the demo has them built, and the enemy's, moved to the middle of
// its board so that its buildings do not mix with the player's along the line where the two boards meet in the battle.
const PLAYER_BARRACKS: Barracks = { basic: [3, 6], rush: [4, 6] };
const ENEMY_BARRACKS: Barracks = { basic: [3, 3], rush: [4, 3] };

// A board of the 9x7 grid of rounds 2 and 3: the start path grown to 9x7, the Miller's Bolt, the Basic Barrack with the
// Go-Goat on it, the Rush Barrack, the rock and the trees, then `cornFields` Corn Fields, and for round 3 the new rock and
// a Powder Magazine.
export const round2Board = (cornFields: number, barracks = PLAYER_BARRACKS, round3 = false) => {
	const army = ArmyFactory.default(Faction.Dwarf);
	army.grid.grow(armyGridSize(2));
	const at = ([x, y]: Spot) => new Cell({ x, y });
	const basic = new BasicBarrackBlueprint({}).toRecruit(at(barracks.basic));
	basic.setUnit(new GoGoatBlueprint({}).toRecruit(at(barracks.basic)));
	const fields = (
		[
			[1, 5],
			[6, 3],
		] as const
	)
		.slice(0, cornFields)
		.map((spot) => new CornFieldBlueprint({}).toRecruit(at(spot)));
	const pieces = [
		new WindmillTurretBlueprint({}).toRecruit(at([2, 2])),
		basic,
		new RushBarrackBlueprint({}).toRecruit(at(barracks.rush)),
		new Rock(at([2, 4])),
		new Forest(at([5, 4])),
		new Forest(at([5, 5])),
		new Forest(at([6, 4])),
		...fields,
		...(round3 ? [new Rock(at([3, 5])), new PowderMagazineBlueprint({}).toRecruit(at([1, 3]))] : []),
	];
	for (const piece of pieces) army.grid.setElement(piece);
	return army;
};

// The enemy of round 2: the player's board with the barracks in the middle plus two Corn Fields, each adding 25 max food.
// The player's army runs out of food and starves around 25 seconds in, the enemy's does not, so it wins on food.
export const enemyBoard = (round: 2 | 3) => round2Board(2, ENEMY_BARRACKS, round === 3);

const foodOpponent = (round: 2 | 3) => () => ({ army: enemyBoard(round), randomSeed: 42 });

// The board: the start path runs down the left side, along the bottom row and up the right side (`PathFactory.default`),
// so the free cells are x 1 to 6, y 1 to 5. The tower goes on (2, 1), touching the bottom of the path, the barrack on
// (3, 5) in the top row, far from the path the player may edit; the rock at (2, 3) and the trees at (5, 3), (5, 4),
// (6, 3) stay out of the way. Round 2 grows the grid by a row at the top, which pushes every piece up by one: the barrack
// is then on (3, 6), and the Rush Barrack (two cells wide) goes on (4, 6) and (5, 6) beside it.
export const demoTutorial: TutorialScript = {
	name: "First steps",
	faction: Faction.Dwarf,
	interrupts: [
		{
			id: "famine",
			on: "famine",
			round: 2,
			message: "Units and towers eat food. At 0 you enter famine: towers stop working and units take hunger damage.",
			pointer: "foodBar",
		},
	],
	completeMessage: "Tutorial complete! Press Continue to go back to the menu.",
	rounds: [
		{
			offers: [WindmillTurretBlueprint, BasicBarrackBlueprint, GoGoatBlueprint, null, null, null],
			gold: 50,
			trees: [
				[5, 3],
				[5, 4],
				[6, 3],
			],
			rocks: [[2, 3]],
			opponent: weakOpponent,
		},
		{
			offers: [RushBarrackBlueprint, null, null, null, null, null],
			gold: 40,
			trees: [],
			rocks: [],
			opponent: foodOpponent(2),
		},
		{
			offers: [CropsFieldBlueprint, CornFieldBlueprint, null, null, null, null],
			// The first press of the bell.
			refreshes: [
				[
					WindmillBlueprint,
					BakeryBlueprint,
					BasicBarrackBlueprint,
					LighthouseBlueprint,
					ChoupissonBlueprint,
					PowderMagazineBlueprint,
				],
			],
			gold: 65,
			trees: [],
			rocks: [[3, 5]],
			opponent: foodOpponent(3),
		},
	],
	steps: [
		{
			id: "castle",
			message: "Welcome! This is your castle. Protect it: enemies want to destroy it.",
			pointer: "castle",
			until: { type: "next" },
		},
		{
			id: "path",
			message: "Enemies come in by the door on the right and walk this dirt path to your castle.",
			pointer: "path",
			until: { type: "next" },
		},
		{
			id: "place-tower",
			message: "Towers beside the path shoot enemies. Drag the Miller's Bolt onto the glowing cell.",
			highlight: { cells: [[2, 1]], offers: [0] },
			allow: { buy: [0], drop: [[2, 1]] },
			until: { type: "placed", cell: [2, 1] },
		},
		{
			id: "place-barrack",
			message: "Barracks send soldiers to attack the enemy castle. Drop this one on the glowing cell.",
			highlight: { cells: [[3, 5]], offers: [1] },
			allow: { buy: [1], drop: [[3, 5]] },
			until: { type: "placed", cell: [3, 5] },
		},
		{
			id: "default-unit",
			message: "A barrack produces the Basic unit by default.",
			pointer: "defaultUnit",
			until: { type: "next" },
		},
		{
			id: "unit-on-barrack",
			message: "Its production can be overridden: drop the Go-Goat on the barrack and it produces the Go-Goat instead.",
			highlight: { cells: [[3, 5]], offers: [2] },
			allow: { buy: [2], drop: [[3, 5]] },
			until: { type: "bought", slot: 2 },
		},
		{
			id: "start-battle",
			message: "Your defense is ready. Press Start Battle!",
			pointer: "startButton",
			allow: { startBattle: true },
			until: { type: "startBattle" },
		},
		{
			id: "battle",
			message: "Watch the fight. Use the slider to speed it up or slow it down.",
			pointer: "speedSlider",
			until: { type: "battleEnd" },
		},
		{
			id: "grid-grew",
			round: 2,
			message: "The grid grows as the rounds go by: more room to build. The new cells are lit.",
			highlight: { cells: NEW_CELLS },
			until: { type: "next" },
		},
		{
			id: "reserve-paths",
			round: 2,
			message: "When the grid grows, path tiles are added to your reserve.",
			pointer: "reserveTab",
			openReserve: true,
			narrow: true,
			until: { type: "next" },
		},
		{
			id: "edit-path",
			round: 2,
			message: "Edit the path! Move its tiles, or place the ones from your reserve.",
			allow: { move: "path", drop: "any", reserve: true, cyclePath: true },
			clickBox: true,
			narrow: true,

			requirePath: true,
			until: { type: "next" },
		},
		{
			id: "stars-intro",
			round: 2,
			message: "Some buildings get bonuses depending on their neighbours.",
			until: { type: "next" },
		},
		{
			id: "place-rush",
			round: 2,
			message: "For example, barracks want other barracks as neighbours. Buy the new one and place it next to yours.",
			highlight: {
				cells: [
					[4, 6],
					[5, 6],
				],
				offers: [0],
			},
			allow: {
				...PATH_EDITING,
				buy: [0],
				drop: [
					[4, 6],
					[5, 6],
				],
			},
			until: { type: "synergyOn", placed: [4, 6] },
		},
		{
			id: "gold-star",
			round: 2,
			message: "A gold star {star} shows that the synergy condition is working.",
			highlight: {
				cells: [
					[4, 6],
					[5, 6],
				],
			},
			pointer: "activeStar",
			pinStars: true,
			allow: {
				...PATH_EDITING,
				buy: [0],
				drop: [
					[4, 6],
					[5, 6],
				],
			},
			until: { type: "next" },
		},
		{
			id: "drop-rush",
			round: 2,
			message: "Now drop it on the glowing cells.",
			highlight: {
				cells: [
					[4, 6],
					[5, 6],
				],
			},
			allow: {
				...PATH_EDITING,
				buy: [0],
				drop: [
					[4, 6],
					[5, 6],
				],
			},
			until: { type: "placed", cell: [4, 6] },
		},
		{
			id: "stars-done",
			round: 2,
			message: "The two barracks touch: each one casts faster. Start the battle to see them work.",
			pointer: "startButton",
			allow: {
				...PATH_EDITING,
				startBattle: true,
			},
			until: { type: "startBattle" },
		},
		{
			id: "fields-intro",
			round: 3,
			message: "Fields produce food: the cure for famine. This time you decide where everything goes.",
			until: { type: "next" },
		},
		{
			id: "buy-fields",
			round: 3,
			message:
				"Buy the Crops Field and the Corn Field, and put them wherever you like. You can move your buildings too.",
			highlight: { offers: [0, 1] },
			allow: { buy: [0, 1], drop: "any", move: true, reserve: true },
			until: { type: "boughtAll", slots: [0, 1] },
		},
		{
			id: "bell",
			round: 3,
			message: `Not what you need? Ring the bell to reset your shop, for ${REFRESH_COST} gold. Click it, or swing its rope.`,
			pointer: "refreshBell",
			allow: { refresh: true, drop: "any", move: true, reserve: true },
			until: { type: "refreshed" },
		},
		{
			id: "round3-start",
			round: 3,
			message: "New offers! Buy what you like, arrange your army as you wish, then press Start Battle.",
			pointer: "startButton",
			allow: { buy: [0, 1, 2, 3, 4, 5], drop: "any", move: true, reserve: true, startBattle: true },
			until: { type: "startBattle" },
		},
		{
			id: "battle-3",
			round: 3,
			message: "Your fields feed the army. Watch it fight!",
			until: { type: "battleEnd" },
		},
	],
};
