import { Derive } from "@ddd-ts/traits";
import { GridPosition, ScreenPosition } from "../../../shared/position";
import { TDrawable } from "../../../shared/traits/render/drawable";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";
import { IconResources } from "../../../renderer/resources/icons.resources";
import { drawOutlinedText } from "../../../shared/hud-element/battle/army-resume/pixel-meter";
import type { Buff } from "../../army/battle/army-buff";

// Ticks a popup stays on screen (0.625 s at 32 ticks per second).
export const BUFF_POPUP_TICKS = 20;
// How high it rises, in grid units.
const RISE = 2;
// Where the entries of a cloud sit around its center, in grid units, each spreading further as the popup rises.
const CLOUD: readonly [number, number][] = [
	[-4.2, 0.4],
	[4.2, 0.8],
	[-2.6, 3.2],
	[2.6, 3.6],
	[-6.4, 2.6],
	[6.4, 2.8],
	[0, 5.4],
	[0, -1.8],
];
const ICON_SIDE = 2.4;
// The text of the gains of each army: a light pastel green for the player's, a pastel orange-yellow for the opponent's.
const TEXT_COLOR = { allied: "#b9f2b1", enemy: "#ffd68a" };

export type PopupKind = Buff | "food" | "castle-health";

const ICONS: Record<PopupKind, HTMLImageElement> = {
	food: IconResources.food.image,
	"castle-health": IconResources.castleShield.image,
	"movement-speed": IconResources.armyBuffMovespeed.image,
	vitality: IconResources.armyBuffVitality.image,
	"projectile-damage": IconResources.armyBuffAttack.image,
	"cast-speed": IconResources.armyBuffTowerCastSpeed.image,
};

export type BuffGain = { kind: PopupKind; amount: number };

const formatAmount = (amount: number) => `+${Number.isInteger(amount) ? amount : Number(amount.toFixed(1))}`;

// What a building or a unit just gave the army (a buff or food): "+X" and its icon rising over it, fading out. What it gives at the same
// moment join one popup, which spreads them as a cloud. Only a visual: it changes no stat and is not saved.
export class BuffPopup extends Derive(TDrawable, TRenderable) {
	type = "buff-popup" as const;
	drawPriority = DrawPriority.HUD;
	clock = 0;
	gains: BuffGain[] = [];

	constructor(
		public position: GridPosition,
		public hooks: { removeAreaEffect: (effect: BuffPopup) => void },
		public side: "allied" | "enemy" = "allied",
	) {
		super({});
	}

	// A gain of a kind the popup already shows adds to it.
	// Restarts the popup, so what a building gives while it is still showing joins the same cloud.
	add(kind: PopupKind, amount: number) {
		this.clock = 0;
		const shown = this.gains.find((gain) => gain.kind === kind);
		if (shown) shown.amount += amount;
		else this.gains.push({ kind, amount });
	}

	tick() {
		if (this.clock++ >= BUFF_POPUP_TICKS) this.hooks.removeAreaEffect(this);
	}

	// 0 when it appears, 1 when it is gone.
	get age() {
		return Math.min(1, this.clock / BUFF_POPUP_TICKS);
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number): void {
		if (this.gains.length === 0 || this.age >= 1) return;
		const age = this.age;
		const rise = RISE * (1 - (1 - age) ** 2);
		const spread = 0.75 + 0.25 * age;
		const cloud = this.gains.length > 1;
		const iconSize = this.getCanvasSize(context, ICON_SIDE, ICON_SIDE, scale);
		const smoothing = context.imageSmoothingEnabled;
		context.imageSmoothingEnabled = false;
		context.globalAlpha = age < 0.5 ? 1 : Math.max(0, 1 - (age - 0.5) * 2);
		this.gains.forEach((gain, index) => {
			const [x, y] = cloud ? (CLOUD[index % CLOUD.length] ?? [0, 0]) : [0, 0];
			const center = this.getCanvasPosition(
				context,
				position.add(new ScreenPosition({ x: x * spread * scale, y: (y * spread + rise) * scale })),
			);
			const text = formatAmount(gain.amount);
			const fontSize = iconSize.height * 0.68;
			const textWidth = text.length * fontSize * 0.55;
			const left = center.x - (textWidth + iconSize.width) / 2;
			drawOutlinedText(context, text, left, center.y, fontSize, TEXT_COLOR[this.side], "left");
			this.drawImage(context, iconSize, { x: left + textWidth + iconSize.width / 2, y: center.y }, ICONS[gain.kind]);
		});
		context.globalAlpha = 1;
		context.imageSmoothingEnabled = smoothing;
	}
}
