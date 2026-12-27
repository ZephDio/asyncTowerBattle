import { Derive } from "@ddd-ts/traits";
import { HudElementResources } from "../../renderer/resources/hud-element.resources";
import { IconResources } from "../../renderer/resources/icons.resources";
import { HitBox } from "../hitbox/hitboxe";
import { Rectangle } from "../hitbox/shapes/rectangle";
import { ScreenPosition } from "../position";
import { TCollider } from "../traits/engine/core/TCollider";
import { THitbox } from "../traits/engine/core/THitbox";
import { Science } from "../traits/engine/science";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";
import { HudTooltip } from "./battle/army-resume/hud-tooltip";
import { SCIENCE_NAMES } from "./science-panel";

// Sizes in screen units, from the ribbon's images at the army banner's density (5 image pixels per unit, see
// scripts/generate-science-ribbon.py).
const PIXEL = 1 / 5;
const WIDTH = 30 * PIXEL;
const TOP = 14 * PIXEL;
const SEGMENT = 22 * PIXEL;
const TAIL = 9 * PIXEL;
const STAMP = 16 * PIXEL;
const HALO = 20 * PIXEL;
// The ribbon grows a segment for each seal up to FULL_LENGTH seals, then keeps that length: the seals come closer
// together, and once they would touch they alternate left and right of the ribbon by ZIGZAG.
const FULL_LENGTH = 5;
const ZIGZAG = 6 * PIXEL;

// The seals of the sciences an army holds. In battle they hang on a ribbon beside each army's banner, top to bottom; in
// the shop ("grid" layout) they stack on the army banner under the gold purse, up to 15, in quincunx: rows of `wide`
// seals and rows of one less between them. The fewer the seals, the bigger and the further apart they are. Hovering a
// seal opens its science's scroll (see SciencePanel), clicking it keeps the scroll open. Nothing is drawn when the
// army holds no science.
// In screen units at the banner's full scale: the seals' size, the distance between two seals of a row and between two
// rows, for up to `max` seals.
const GRID_TIERS = [
	{ max: 2, wide: 2, stamp: 3.8, pitchX: 4.2, pitchY: 3.6 },
	{ max: 6, wide: 2, stamp: 3.3, pitchX: 3.7, pitchY: 3.1 },
	{ max: 10, wide: 3, stamp: 2.7, pitchX: 2.95, pitchY: 2.5 },
	{ max: 15, wide: 3, stamp: 2.3, pitchX: 2.5, pitchY: 2.1 },
];
const gridTier = (seals: number) => GRID_TIERS.find((tier) => seals <= tier.max) ?? GRID_TIERS[GRID_TIERS.length - 1]!;

export class ScienceHud extends Derive(
	TCollider,
	THitbox(new HitBox([[new Rectangle({ width: WIDTH, height: TOP + TAIL }), new ScreenPosition({ x: 0, y: 0 })]])),
	TDrawable,
	TRenderable,
) {
	drawPriority = DrawPriority.HUD;
	position: ScreenPosition;
	sciences: Science[];
	private top: number;
	private readonly grid: boolean;
	private readonly stamp: number;
	// Where each seal of the grid layout is, from the middle of the top of the grid.
	private readonly slots: { x: number; y: number }[] = [];

	// `anchor` is the middle of the top, where the ribbon hangs from or the grid of seals starts.
	constructor(
		army: { sciences: ReadonlySet<Science> },
		anchor: ScreenPosition,
		private pinned: Science | null = null,
		layout: "ribbon" | "grid" = "ribbon",
		// The grid layout follows the scale of the banner it sits on.
		scale = 1,
	) {
		super({});
		this.grid = layout === "grid";
		this.sciences = Object.values(Science).filter((science) => army.sciences.has(science));
		const tier = gridTier(this.seals);
		this.stamp = this.grid ? tier.stamp * scale : STAMP;
		this.top = anchor.y;
		let rows = 0;
		for (let placed = 0; placed < this.seals; rows++) {
			const inRow = Math.min(rows % 2 === 0 ? tier.wide : tier.wide - 1, this.seals - placed);
			for (let column = 0; column < inRow; column++) {
				this.slots.push({
					x: (column - (inRow - 1) / 2) * tier.pitchX * scale,
					y: (rows * tier.pitchY + tier.stamp / 2) * scale,
				});
			}
			placed += inRow;
		}
		const size = this.grid
			? {
					width: (tier.wide - 1) * tier.pitchX * scale + this.stamp,
					height: Math.max(0, (rows - 1) * tier.pitchY + tier.stamp) * scale,
				}
			: { width: WIDTH, height: TOP + this.segments * SEGMENT + TAIL };
		this.position = new ScreenPosition({ x: anchor.x, y: this.top - size.height / 2 });
		this.hitbox = new HitBox([[new Rectangle(size), new ScreenPosition({ x: 0, y: 0 })]]);
	}

	get seals() {
		return this.sciences.length;
	}

	private get segments() {
		return Math.min(this.seals, FULL_LENGTH);
	}

	// From one seal's center to the next.
	private get spacing() {
		return this.seals > 0 ? (this.segments * SEGMENT) / this.seals : SEGMENT;
	}

	// The center of the seal of the science at `index`.
	private sealCenter(index: number) {
		if (this.grid) {
			const slot = this.slots[index]!;
			return new ScreenPosition({ x: this.position.x + slot.x, y: this.top - slot.y });
		}
		const zigzag = this.spacing < STAMP ? (index % 2 === 0 ? -ZIGZAG : ZIGZAG) : 0;
		return new ScreenPosition({ x: this.position.x + zigzag, y: this.top - TOP - (index + 0.5) * this.spacing });
	}

	// The science of the nearest seal under `point`, as seals overlap once they zigzag.
	scienceAt(point: ScreenPosition): Science | null {
		let nearest: { science: Science; distance: number } | null = null;
		this.sciences.forEach((science, index) => {
			const center = this.sealCenter(index);
			const dx = point.x - center.x;
			const dy = point.y - center.y;
			if (Math.abs(dx) > this.stamp / 2 || Math.abs(dy) > this.stamp / 2) return;
			const distance = Math.hypot(dx, dy);
			if (!nearest || distance < nearest.distance) nearest = { science, distance };
		});
		return nearest ? (nearest as { science: Science }).science : null;
	}

	// The tooltip naming the seal under `point`, opening toward the board like the banner buffs' ones.
	tooltipAt(point: ScreenPosition): HudTooltip | null {
		const science = this.scienceAt(point);
		if (!science) return null;
		const center = this.sealCenter(this.sciences.indexOf(science));
		const side = this.position.x < 50 ? "right" : "left";
		return new HudTooltip(center, this.stamp / 2, side, () => [`${SCIENCE_NAMES[science]} science`]);
	}

	draw(context: CanvasRenderingContext2D) {
		if (this.sciences.length === 0) return;
		context.save();
		context.imageSmoothingEnabled = false;
		const { top: topImage, segment, tail } = HudElementResources.scienceRibbon;
		const piece = (image: HTMLImageElement, fromTop: number, height: number) =>
			this.drawImage(
				context,
				this.getCanvasSize(context, WIDTH, height),
				this.getCanvasPosition(context, new ScreenPosition({ x: this.position.x, y: this.top - fromTop - height / 2 })),
				image,
			);
		if (!this.grid) {
			piece(topImage.image, 0, TOP);
			for (let index = 0; index < this.segments; index++) piece(segment.image, TOP + index * SEGMENT, SEGMENT);
			piece(tail.image, TOP + this.segments * SEGMENT, TAIL);
		}
		const pinnedIndex = this.pinned ? this.sciences.indexOf(this.pinned) : -1;
		if (pinnedIndex >= 0) {
			this.drawImage(
				context,
				this.getCanvasSize(context, this.grid ? this.stamp * 1.25 : HALO, this.grid ? this.stamp * 1.25 : HALO),
				this.getCanvasPosition(context, this.sealCenter(pinnedIndex)),
				HudElementResources.scienceRibbon.halo.image,
			);
		}
		this.sciences.forEach((science, index) =>
			this.drawImage(
				context,
				this.getCanvasSize(context, this.stamp, this.stamp),
				this.getCanvasPosition(context, this.sealCenter(index)),
				IconResources.scienceStamps[science].image,
			),
		);
		context.restore();
	}
}
