import { Derive } from "@ddd-ts/traits";
import { HudElementResources } from "../../renderer/resources/hud-element.resources";
import { SCREEN_HEIGHT } from "../../renderer/implementation/canvas-renderer";
import { Cell, ScreenPosition } from "../../shared/position";
import { TDrawable } from "../../shared/traits/render/drawable";
import { DrawPriority } from "../../shared/traits/render/image-drawable";
import { TRenderable } from "../../shared/traits/render/renderable";
import { TGrid } from "../grid/tgrid";
import { ImplementsTrait } from "@ddd-ts/traits";

// Over the battle's army banners (priority 8), which an arrow pointing at their food bar would otherwise go under.
const ARROW_PRIORITY = 9;

const STAR = "{star}";
type Box = { width: number; height: number; font: number; padding: number };
// Under the army grid in the shop. In the battle, small, top left under the speed slider and the clock, above the Guest banner.
const SHOP_BOX: Box = { width: 38, height: 12.2, font: 2.28, padding: 1.3 };
// The shop box when it has to stay clear of the reserve panel.
const NARROW_SHOP_BOX: Box = { ...SHOP_BOX, width: 30 };
const BATTLE_BOX: Box = { width: 28.5, height: 8.8, font: 1.55, padding: 0.9 };
// Where the battle box starts, under the clock (screen units from the top, and from the left).
const BATTLE_BOX_TOP = 9;
const BATTLE_BOX_LEFT = 1.5;
const FLASH_MS = 350;

// The message of the current step, on a parchment at the top of the screen. It flashes red when a locked action is tried.
export class TutorialMessageHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.Menu;
	position: ScreenPosition;
	private readonly box: Box;

	constructor(
		private message: string,
		// The line at the bottom right telling how to go on, when the step waits for the player.
		private hint: string | null,
		private deniedAt: number | null,
		// In the shop the box sits under the army grid; in the battle it is top left.
		private readonly inShop = true,
		narrow = false,
	) {
		super({});
		this.box = inShop ? (narrow ? NARROW_SHOP_BOX : SHOP_BOX) : BATTLE_BOX;
		this.position = inShop
			? new ScreenPosition({ x: 14 + this.box.width / 2, y: this.box.height / 2 + 0.3 })
			: new ScreenPosition({
					x: BATTLE_BOX_LEFT + this.box.width / 2,
					y: SCREEN_HEIGHT - BATTLE_BOX_TOP - this.box.height / 2,
				});
	}

	contains(point: ScreenPosition) {
		return (
			Math.abs(point.x - this.position.x) <= this.box.width / 2 &&
			Math.abs(point.y - this.position.y) <= this.box.height / 2
		);
	}

	// A line of text where {star} is the gold star icon.
	private drawTextLine(context: CanvasRenderingContext2D, line: string, x: number, y: number, fontSize: number) {
		let at = x;
		line.split(STAR).forEach((part, index) => {
			if (index > 0) {
				const icon = fontSize * 1.25;
				context.drawImage(HudElementResources.patternStarActive.image, at, y - icon * 0.85, icon, icon);
				at += icon;
			}
			context.fillText(part, at, y);
			at += context.measureText(part).width;
		});
	}

	private lines(context: CanvasRenderingContext2D, maxWidth: number) {
		const lines: string[] = [];
		let line = "";
		for (const word of this.message.split(" ")) {
			const next = line ? `${line} ${word}` : word;
			if (line && context.measureText(next.replaceAll(STAR, "\u2003")).width > maxWidth) {
				lines.push(line);
				line = word;
			} else line = next;
		}
		return [...lines, line];
	}

	// The "TUTORIAL" label stuck to the box's top edge so the box reads as a guide: on the left in the shop, on the right in the
	// battle, where the left of the box is under the clock.
	private drawTab(context: CanvasRenderingContext2D, left: number, top: number, width: number, unit: number) {
		const tabHeight = 1.9 * unit;
		const tabWidth = 9 * unit;
		const y = top - tabHeight + unit * 0.3;
		const x = this.inShop ? left + unit : left + width - unit - tabWidth;
		context.fillStyle = "#172634";
		context.fillRect(x, y, tabWidth, tabHeight);
		context.fillStyle = "#ffdc50";
		context.font = `${1.3 * unit}px title`;
		context.textAlign = "center";
		context.fillText("TUTORIAL", x + tabWidth / 2, y + tabHeight * 0.72);
	}

	draw(context: CanvasRenderingContext2D): void {
		const size = this.getCanvasSize(context, this.box.width, this.box.height);
		const unit = this.getCanvasSize(context, 1, 1).width;
		const center = this.getCanvasPosition(context, this.position);
		const left = center.x - size.width / 2;
		const top = center.y - size.height / 2;
		const border = unit * 0.6;
		const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 350);
		const flashing = this.deniedAt !== null && performance.now() - this.deniedAt < FLASH_MS;
		context.save();
		context.globalAlpha = 1;
		context.shadowColor = flashing ? "#c8322d" : "#ffdc50";
		context.shadowBlur = unit * (1.2 + 1.8 * pulse);
		context.fillStyle = flashing ? "#c8322d" : "#172634";
		context.fillRect(left, top, size.width, size.height);
		context.shadowBlur = 0;
		context.fillStyle = flashing ? "#c8322d" : "#d9a441";
		context.fillRect(left + border * 0.4, top + border * 0.4, size.width - border * 0.8, size.height - border * 0.8);
		context.fillStyle = flashing ? "#c8322d" : "#172634";
		context.fillRect(left + border * 0.8, top + border * 0.8, size.width - border * 1.6, size.height - border * 1.6);
		context.fillStyle = "#e8d9a8";
		context.fillRect(left + border, top + border, size.width - 2 * border, size.height - 2 * border);
		this.drawTab(context, left, top, size.width, unit);
		context.fillStyle = "#172634";
		context.textAlign = "left";
		const fontSize = this.box.font * unit;
		const padding = this.box.padding * unit;
		context.font = `${fontSize}px text`;
		const lines = this.lines(context, size.width - 2 * padding);
		lines.forEach((line, index) =>
			this.drawTextLine(
				context,
				line,
				left + padding,
				top + padding + fontSize * 0.85 + index * fontSize * 1.25,
				fontSize,
			),
		);
		if (this.hint) {
			context.textAlign = "right";
			context.fillText(this.hint, left + size.width - padding, top + size.height - padding * 1.15);
		}
		context.restore();
	}
}

// A pulsing frame on the cells a step points at.
export class TutorialHighlightHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.Menu;
	position = new ScreenPosition({ x: 0, y: 0 });

	constructor(
		private grid: ImplementsTrait<typeof TGrid>,
		private cells: readonly Cell[],
	) {
		super({});
	}

	draw(context: CanvasRenderingContext2D): void {
		const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 180);
		const side = this.getCanvasSize(context, this.grid.cellSize, this.grid.cellSize).width;
		context.save();
		context.globalAlpha = 1;
		context.lineWidth = Math.max(2, side * 0.08);
		context.strokeStyle = `rgba(255, 220, 80, ${pulse})`;
		context.fillStyle = `rgba(255, 220, 80, ${pulse * 0.25})`;
		for (const cell of this.cells) {
			const at = this.getCanvasPosition(context, this.grid.gridToScreenPosition(this.grid.cellToGrid(cell)));
			context.fillRect(at.x - side / 2, at.y - side / 2, side, side);
			context.strokeRect(at.x - side / 2, at.y - side / 2, side, side);
		}
		context.restore();
	}
}

// The arrow, as pixels: 1 is the arrow, 0 is nothing. It points left.
const ARROW = ["0001000000", "0011000000", "0111111111", "1111111111", "0111111111", "0011000000", "0001000000"];

export type ArrowDirection = "left" | "right" | "down" | "up";

// How far the arrow is turned from its drawing (tip on the left, body to the right), by the way it points.
const ARROW_TURN: Record<ArrowDirection, number> = { left: 0, right: Math.PI, down: -Math.PI / 2, up: Math.PI / 2 };

// A bobbing pixel arrow whose tip is at `tip`.
export class TutorialArrowHud extends Derive(TDrawable, TRenderable) {
	drawPriority = ARROW_PRIORITY;
	position = new ScreenPosition({ x: 0, y: 0 });

	constructor(
		private tip: ScreenPosition,
		private direction: ArrowDirection = "left",
	) {
		super({});
	}

	draw(context: CanvasRenderingContext2D): void {
		const pixel = Math.max(2, Math.floor(this.getCanvasSize(context, 0.6, 0.6).width));
		const bob = Math.round(Math.sin(performance.now() / 220) * pixel * 1.5);
		const at = this.getCanvasPosition(context, this.tip);
		const left = pixel + bob;
		const top = -(ARROW.length * pixel) / 2;
		context.save();
		context.translate(at.x, at.y);
		context.rotate(ARROW_TURN[this.direction]);
		context.globalAlpha = 1;
		ARROW.forEach((row, y) => {
			[...row].forEach((value, x) => {
				if (value !== "1") return;
				context.fillStyle = "#172634";
				context.fillRect(left + x * pixel + pixel * 0.35, top + y * pixel + pixel * 0.35, pixel, pixel);
			});
		});
		ARROW.forEach((row, y) => {
			[...row].forEach((value, x) => {
				if (value !== "1") return;
				context.fillStyle = "#ffdc50";
				context.fillRect(left + x * pixel, top + y * pixel, pixel, pixel);
			});
		});
		context.restore();
	}
}

// Darkens the screen under a step that only has to be read, so the message box is what the eye goes to.
export class TutorialDimHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.HoverHUD;
	position = new ScreenPosition({ x: 0, y: 0 });

	constructor() {
		super({});
	}

	draw(context: CanvasRenderingContext2D): void {
		context.save();
		context.globalAlpha = 1;
		context.fillStyle = "rgba(10, 14, 24, 0.45)";
		context.fillRect(0, 0, context.canvas.width, context.canvas.height);
		context.restore();
	}
}

const PATH_ARROW_SPACING = 3;
const PATH_ARROW_SPEED = 2.4;

// Red pixel arrows gliding along the enemy route from the door to the castle, in a loop: where the enemies will walk.
export class TutorialPathArrowsHud extends Derive(TDrawable, TRenderable) {
	drawPriority = ARROW_PRIORITY;
	position = new ScreenPosition({ x: 0, y: 0 });

	// `route` is the cells from the enemy door to the castle's entry.
	constructor(
		private grid: ImplementsTrait<typeof TGrid>,
		private route: readonly Cell[],
	) {
		super({});
	}

	private pointAt(context: CanvasRenderingContext2D, index: number) {
		const cell = this.route[Math.min(Math.max(index, 0), this.route.length - 1)] as Cell;
		return this.getCanvasPosition(context, this.grid.gridToScreenPosition(this.grid.cellToGrid(cell)));
	}

	draw(context: CanvasRenderingContext2D): void {
		const length = this.route.length - 1;
		if (length < 1) return;
		const pixel = Math.max(2, Math.floor(this.getCanvasSize(context, 0.34, 0.34).width));
		const travelled = (performance.now() / 1000) * PATH_ARROW_SPEED;
		context.save();
		context.globalAlpha = 1;
		const count = Math.ceil(length / PATH_ARROW_SPACING);
		for (let n = 0; n < count; n++) {
			const along = (travelled + n * PATH_ARROW_SPACING) % (count * PATH_ARROW_SPACING);
			if (along > length) continue;
			const index = Math.floor(along);
			const from = this.pointAt(context, index);
			const to = this.pointAt(context, index + 1);
			const mix = along - index;
			const x = from.x + (to.x - from.x) * mix;
			const y = from.y + (to.y - from.y) * mix;
			const angle = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI;
			this.drawArrow(context, x, y, angle, pixel);
		}
		context.restore();
	}

	private drawArrow(context: CanvasRenderingContext2D, x: number, y: number, angle: number, pixel: number) {
		context.save();
		context.translate(x, y);
		context.rotate(angle);
		const left = -(ARROW[0]?.length ?? 0) * pixel * 0.5;
		const top = -(ARROW.length * pixel) / 2;
		for (const [color, shift] of [
			["#4a0f0f", 0.35],
			["#e03030", 0],
		] as const) {
			context.fillStyle = color;
			ARROW.forEach((row, rowIndex) => {
				[...row].forEach((value, column) => {
					if (value !== "1") return;
					context.fillRect(left + (column + shift) * pixel, top + (rowIndex + shift) * pixel, pixel, pixel);
				});
			});
		}
		context.restore();
	}
}

// The button in the top right corner that leaves the tutorial for the menu, whatever the step.
export class TutorialQuitHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.Menu;
	readonly size = { width: 13, height: 3.6 };
	position = new ScreenPosition({ x: 100 - 13 / 2 - 1, y: SCREEN_HEIGHT - 3.6 / 2 - 1 });

	constructor() {
		super({});
	}

	contains(point: ScreenPosition) {
		return (
			Math.abs(point.x - this.position.x) <= this.size.width / 2 &&
			Math.abs(point.y - this.position.y) <= this.size.height / 2
		);
	}

	draw(context: CanvasRenderingContext2D): void {
		const size = this.getCanvasSize(context, this.size.width, this.size.height);
		const center = this.getCanvasPosition(context, this.position);
		const left = center.x - size.width / 2;
		const top = center.y - size.height / 2;
		const border = size.height * 0.1;
		context.save();
		context.globalAlpha = 1;
		context.fillStyle = "#172634";
		context.fillRect(left, top, size.width, size.height);
		context.fillStyle = "#e8d9a8";
		context.fillRect(left + border, top + border, size.width - 2 * border, size.height - 2 * border);
		context.fillStyle = "#172634";
		context.font = `${size.height * 0.45}px title`;
		context.textAlign = "center";
		context.fillText("Quit tutorial", center.x, center.y + size.height * 0.16);
		context.restore();
	}
}

// The one quit button of the overlay, shared by what draws it and what hit-tests it.
export const tutorialQuitButton = new TutorialQuitHud();
