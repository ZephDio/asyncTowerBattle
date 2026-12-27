import { ScreenPosition } from "../../../shared/position";
import { Appearance } from "../../../shared/traits/render/appearance";
import { TranslateAnimation } from "../../translate-animation/translate-animation";
import { ArmyGrid, armyGridCenter } from "../../grid/grid";
import { GridGrowth } from "../../grid/grid-growth";
import type { EntranceStep } from "./shop-entrance";

// How many ticks (31 ms each) the grid takes to slide back to its place after a battle.
export const SLIDE_TICKS = 20;
// The rocks and trees of a round grow onto the grid one after the other, this far apart.
const ENVIRONMENT_STAGGER_MS = 180;

// The grid slides from where the battle left it to its place in the shop. With a growth, the slide is also the zoom
// out of the old grid.
export function slideStep(grid: ArmyGrid, from: { x: number; y: number }, growth: GridGrowth | null): EntranceStep {
	let finished = false;
	const animation = new TranslateAnimation(
		SLIDE_TICKS,
		grid.centerPosition,
		armyGridCenter(grid),
		new ScreenPosition({ x: from.x, y: from.y }),
		() => {
			grid.updateCornerPosition();
			finished = true;
		},
		(_, time) => {
			grid.updateCornerPosition();
			growth?.setSlide(time / SLIDE_TICKS);
		},
	);
	return {
		start: () => animation.startAnimation(),
		isDone: () => finished,
		end: () => {
			animation.cancel();
			const rest = armyGridCenter(grid);
			grid.centerPosition.x = rest.x;
			grid.centerPosition.y = rest.y;
			grid.updateCornerPosition();
			growth?.setSlide(1);
			finished = true;
		},
	};
}

// The new rows and columns pop onto the grid (see GridGrowth); `done` puts the shop back to drawing the grid plainly.
export function growthStep(growth: GridGrowth, done: () => void): EntranceStep {
	return {
		start: (now) => growth.start(now),
		isDone: (now) => growth.isOver(now),
		end: done,
	};
}

// The pieces the growth gave go to the reserve: `show` shows them and `playing` tells while they are still on their way.
export function grantedStep(show: () => void, playing: () => boolean, clear: () => void): EntranceStep {
	return { start: show, isDone: () => !playing(), end: clear };
}

// The rocks and trees a round adds are hidden from the start, then grow onto the grid one after the other.
export function environmentStep(elements: { appearance?: Appearance }[]): EntranceStep {
	for (const element of elements) element.appearance = new Appearance();
	return {
		start: (now) =>
			elements.forEach((element, index) => element.appearance?.start(now + index * ENVIRONMENT_STAGGER_MS)),
		isDone: (now) => elements.every((element) => !element.appearance || element.appearance.isOver(now)),
		end: () => {
			for (const element of elements) element.appearance = undefined;
		},
	};
}
