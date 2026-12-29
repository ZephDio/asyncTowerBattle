import { ScreenPosition, Cell } from "../../shared/position";
import { RenderableState } from "../../renderer/renderer";
import { MeterOffset, MeterSize } from "../../shared/hud-element/battle/army-resume/pixel-meter";
import { RefreshBellHud } from "../../shared/hud-element/refresh-bell-hud";
import { StartBattleButton } from "../../shared/hud-element/start-battle-button";
import { STANDARD_CELL_SIZE } from "../grid/tgrid";
import { GameView } from "../game-mode";
import { RETAIL_SLOTS } from "../shop/retail/retail";
import {
	TutorialArrowHud,
	TutorialDimHud,
	TutorialHighlightHud,
	TutorialMessageHud,
	TutorialPathArrowsHud,
	tutorialQuitButton,
} from "./tutorial-hud";
import { TutorialRun, activeStarCells } from "./tutorial-run";
import { TutorialPointer } from "./tutorial-script";

type Arrows = (TutorialArrowHud | TutorialPathArrowsHud)[];

const toRight = (position: ScreenPosition, width: number) =>
	new TutorialArrowHud(position.add(new ScreenPosition({ x: width / 2 + 0.5, y: 0 })));
const above = (position: ScreenPosition, height: number) =>
	new TutorialArrowHud(position.add(new ScreenPosition({ x: 0, y: height / 2 + 0.3 })), "down");
const below = (position: ScreenPosition, height: number) =>
	new TutorialArrowHud(position.add(new ScreenPosition({ x: 0, y: -(height / 2 + 0.3) })), "up");

// What each pointer of a script points at, resolved from the run's current layout. A pointer that has nothing to point at in
// the phase on screen (the bell during a battle) gives no arrow.
const POINTERS: Record<TutorialPointer, (view: GameView) => Arrows> = {
	speedSlider: ({ battle }) => (battle ? [toRight(battle.speedCursor.position, battle.speedCursor.size.width)] : []),
	foodBar: ({ battle }) => {
		if (!battle) return [];
		const bar = battle.alliedArmyResume.foodBar;
		return [toRight(bar.position.add(new ScreenPosition({ x: MeterOffset, y: 0 })), MeterSize.width)];
	},
	refreshBell: ({ shop }) => {
		if (!shop) return [];
		const bell = new RefreshBellHud();
		return [below(bell.position, bell.size.height)];
	},
	reserveTab: ({ shop }) => (shop ? [above(shop.reserveTab.position, shop.reserveTab.size.height)] : []),
	path: ({ shop, army }) => (shop ? [new TutorialPathArrowsHud(army.grid, army.partialPath)] : []),
	castle: ({ shop, army }) => {
		const castle = army.castle;
		if (!shop || !castle) return [];
		const grid = army.grid;
		const center = grid.gridToScreenPosition(castle.position);
		const halfHeight = ((castle.layout.height * STANDARD_CELL_SIZE) / 2) * (grid.cellSize / STANDARD_CELL_SIZE);
		return [new TutorialArrowHud(center.add(new ScreenPosition({ x: 0, y: halfHeight * 0.66 })), "down")];
	},
	activeStar: ({ shop, army }) => {
		if (!shop) return [];
		const grid = army.grid;
		return activeStarCells(army).map((cell) => {
			const center = grid.gridToScreenPosition(grid.cellToGrid(cell));
			return new TutorialArrowHud(center.add(new ScreenPosition({ x: 0, y: grid.cellSize * 0.35 })), "down");
		});
	},
	startButton: ({ shop }) => {
		if (!shop) return [];
		const button = new StartBattleButton({});
		return [toRight(button.position, button.size.width)];
	},
	defaultUnit: ({ shop }) => (shop ? [new TutorialArrowHud(shop.getArmyHud().defaultUnitAnchor)] : []),
};

// The message box of the step (or of the interrupt panel on screen), its arrows and its highlights, drawn over the phase.
export const tutorialOverlay = (run: TutorialRun, view: GameView): RenderableState["renderables"] => {
	const { shop, army } = view;
	const quit = [tutorialQuitButton];
	if (!run.message) return quit;
	const step = run.step;
	const interrupt = run.interrupt;
	const hud: RenderableState["renderables"] = [
		new TutorialMessageHud(
			run.message,
			interrupt ? "click or tap to continue" : run.hint,
			run.deniedAt,
			!!shop,
			step?.narrow,
		),
	];
	if (!interrupt && step?.until.type === "next" && !step.pointer && !step.highlight && !step.allow)
		hud.push(new TutorialDimHud());
	const pointer = interrupt ? interrupt.pointer : step?.pointer;
	if (pointer) hud.push(...POINTERS[pointer](view));
	hud.push(...quit);
	if (interrupt || !shop || !step?.highlight) return hud;
	const cells = (step.highlight.cells ?? []).map(([x, y]) => new Cell({ x, y }));
	const offers = (step.highlight.offers ?? []).map((slot) => new Cell(RETAIL_SLOTS[slot] ?? { x: 0, y: 0 }));
	return [
		...hud,
		...(cells.length > 0 ? [new TutorialHighlightHud(army.grid, cells)] : []),
		...(offers.length > 0 ? [new TutorialHighlightHud(shop.retail.grid, offers)] : []),
	];
};
