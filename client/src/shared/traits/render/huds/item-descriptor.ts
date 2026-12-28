import { Derive, ImplementsTrait, Subtrait, Trait, implementsTrait } from "@ddd-ts/traits";
import { ScreenPosition } from "../../../position";
import { PercentToReal } from "../../../../renderer/implementation/canvas-renderer";
import { TRenderable } from "../renderable";
import { TDrawable } from "../drawable";
import {
	HANDLE_WIDTH,
	ROLL_END,
	ROLL_INK_BOTTOM,
	ROLL_INK_TOP,
	SHADE,
	ScrollShape,
	drawDescriptorScroll,
	scrollRows,
} from "./descriptor-scroll";
import { Tag, Tagged } from "../../engine/tags/tagged";
import { TBaseStats } from "../../../../engine/stats/base-stats";
import { castSpeedToSecond, frameToSeconds } from "../../../seconds";
import { TagBadge, drawTagBadgeRows, sortTags } from "./tag-badge";
import { rarityOf } from "../../engine/rarity";
import { IconResources } from "../../../../renderer/resources/icons.resources";
import { grantedSciencesOf } from "../../engine/science";
import { HudElementResources } from "../../../../renderer/resources/hud-element.resources";
import { Keyword, keywords } from "../../../keywords/keyword-library";
import { scienceKeyword } from "../../../keywords/descriptor-keywords";
import { HudTooltip } from "../../../hud-element/battle/army-resume/hud-tooltip";

export const TDescriptor = Trait((base) => {
	abstract class IDescriptor extends base {
		abstract description: Description;
	}

	return IDescriptor;
});

export type StatTrend = "better" | "worse" | "neutral";
export type LiveLine = { value: string; trend: StatTrend };

const TrendColors: Record<StatTrend, string> = {
	better: "#1e7b1e",
	worse: "#b3261e",
	neutral: "#000000",
};

// A stat a piece doesn't have is NaN, shown as 0.
export const formatStat = (value: number) => (Number.isNaN(value) ? "0" : `${Number(value.toFixed(2))}`);

// Compares a live stat to its base value. Pass higherIsBetter = false for costs and cooldowns.
export const liveStat = (value: string, current: number, base: number, higherIsBetter = true): LiveLine => {
	if (Number.isNaN(current) || Number.isNaN(base)) return { value, trend: "neutral" };
	const delta = current - base;
	if (Math.abs(delta) <= Math.abs(base) * 1e-6) return { value, trend: "neutral" };
	return { value, trend: delta > 0 === higherIsBetter ? "better" : "worse" };
};

// Implemented by battle entities whose descriptor shows values that change during the battle.
// These lines are read every frame and override static extra lines with the same key.
export const TLiveDescriptor = Trait((base) => {
	abstract class ILiveDescriptor extends base {
		abstract liveLines(): Record<string, string | LiveLine>;
	}

	return ILiveDescriptor;
});

// A description line is plain text, or segments where live values are drawn in their trend color.
export type DescriptionLine = string | (string | LiveLine)[];

// Implemented by battle entities whose description text holds values that change during the battle.
// These lines are read every frame and replace the static description lines.
export const TLiveDescriptionText = Trait((base) => {
	abstract class ILiveDescriptionText extends base {
		abstract liveDescription(): DescriptionLine[];
	}

	return ILiveDescriptionText;
});

export const HTDescriptor = Subtrait([TDescriptor], (base, Props) => {
	abstract class IDescriptor extends base {
		description: Description;
		// What this element is described as, so a battle entity shows the sciences its recruit grants (see grantedSciencesOf).
		describedBy: ImplementsTrait<typeof TDescriptor>;
		constructor(props: { descriptor: ImplementsTrait<typeof TDescriptor> } & typeof Props) {
			super(props);
			this.description = props.descriptor.description;
			this.describedBy = props.descriptor;
		}
	}

	return IDescriptor;
});

// The scroll is laid out in art pixels, drawn `p` canvas pixels each (see drawDescriptorScroll), about 0.16 screen units.
// The text stays this far from the sheet's sides: 4 art pixels from the rarity decorations, which end 13 from the side.
const TEXT_LEFT = 17;
const TITLE_SIZE = 15;
// Screen units per art pixel of the text's layout.
const ART_PIXEL = 0.16;
const TITLE_DROP = 1.5;
const LINE_SIZE = 10;
const LINE_HEIGHT = 13;
const SECTION_GAP = 0.5;
const TAG_SIZE = 9;
const TAG_ROW_HEIGHT = TAG_SIZE * 1.15;
const TAG_PADDING = 1;
// The scroll has the same size unless the description does not fit in it, then it grows downward. Both its rolls are tall enough for two rows of tags.
const ROLL_HEIGHT = Math.ceil(TAG_SIZE + TAG_ROW_HEIGHT) + ROLL_INK_TOP + ROLL_INK_BOTTOM + 2 * TAG_PADDING;
const MAX_TAGS = 4;
const TAGS_PER_ROW = 2;
const BODY_PADDING = 4;
// The room under the last line's baseline, in art pixels: its descenders and a little air.
const TEXT_BOTTOM = 4;
const STAMP_SIZE = 19;
// The scroll's box in screen units: its right edge, its top and its minimum size. It
// stands in the top right corner, over the shop, for what the player has (army, reserve, castle, battle), and left
// of the shop, between the army grid and the shop sign, for an offer of the shop.
const SCROLL_WIDTH = 25;
const SCROLL_HEIGHT = 31.2;
const SCROLL_RIGHT = 98.5;
export const SHOP_OFFER_SCROLL_RIGHT = 64.5;
const SCROLL_TOP = 3.5;

const INK = "rgb(22,28,46)";

// The icons of the text font go from 0.21em under the baseline to 1.035em above it (scripts/generate-icon-font.py).
const ICON_ABOVE = 1.035;
const ICON_BELOW = 0.21;

// Where a keyword is drawn on the scroll, in screen units (y up, as the mouse), as of the last frame.
export type KeywordZone = { keyword: Keyword; left: number; right: number; top: number; bottom: number };

export class DescriptionHud extends Derive(TRenderable, TDrawable) {
	drawPriority: 9;
	tags: Tag[];
	tagBadges: TagBadge[];
	// What the last frame drew: where each keyword is, and the scroll's box, in screen units.
	keywordZones: KeywordZone[] = [];
	bounds = { left: 0, right: 0, top: 0, bottom: 0 };
	hoveredKeyword: KeywordZone | null = null;

	constructor(
		public item: ImplementsTrait<typeof TDescriptor>,
		public position: ScreenPosition = PercentToReal({ x: 86, y: 73 }),
		// The scroll's right edge: the screen's by default, SHOP_OFFER_SCROLL_RIGHT for an offer of the shop.
		public right: number = SCROLL_RIGHT,
	) {
		super({});
		this.tags = implementsTrait(this.item, Tagged) ? this.item.tags : [];
		this.tagBadges = sortTags(this.tags)
			.slice(0, MAX_TAGS)
			.map((tag) => new TagBadge(tag));
	}

	get extraLines(): Record<string, string | LiveLine> {
		const staticLines = this.item.description.extraLines ?? {};
		if (!implementsTrait(this.item, TLiveDescriptor)) return staticLines;
		return { ...staticLines, ...this.item.liveLines() };
	}

	get descriptionLines(): DescriptionLine[] {
		if (!implementsTrait(this.item, TLiveDescriptionText)) return this.item.description.description;
		return this.item.liveDescription();
	}

	// The baseline of each line, stats then description, in art pixels under the top of the body.
	getLinesOffsets() {
		const offsets: number[] = [];
		const { statColumns, sectionStarts } = this.item.description;
		const statCount = Object.keys(this.extraLines).length;
		for (let index = 0; index < statCount; index++) {
			offsets.push((Math.floor(index / statColumns) + 0.8) * LINE_HEIGHT);
		}
		let row = Math.ceil(statCount / statColumns);
		this.descriptionLines.forEach((_, index) => {
			if (sectionStarts.includes(index)) row += SECTION_GAP;
			offsets.push((row + 0.8) * LINE_HEIGHT);
			row++;
		});
		// The "Gain" line of the sciences the piece grants, last.
		if (grantedSciencesOf(this.item).length > 0) {
			offsets.push((row + SECTION_GAP + 0.8) * LINE_HEIGHT);
			row += 1 + SECTION_GAP;
		}
		return { offsets, rows: row };
	}

	contains(point: ScreenPosition) {
		const { left, right, top, bottom } = this.bounds;
		return point.x >= left && point.x <= right && point.y >= bottom && point.y <= top;
	}

	// Hovers the keyword under the point, or none when the point is null or over none.
	hoverKeywordAt(point: ScreenPosition | null) {
		this.hoveredKeyword =
			point === null
				? null
				: (this.keywordZones.find(
						(zone) => point.x >= zone.left && point.x <= zone.right && point.y >= zone.bottom && point.y <= zone.top,
					) ?? null);
	}

	// The small scroll of the hovered keyword, on the left of the scroll.
	keywordTooltip(): HudTooltip | null {
		const zone = this.hoveredKeyword;
		if (!zone) return null;
		const position = new ScreenPosition({ x: this.bounds.left, y: (zone.top + zone.bottom) / 2 });
		return new HudTooltip(position, 0, "left", () => [zone.keyword.title, ...zone.keyword.lines]);
	}

	// The scroll's height in art pixels (whole canvas pixels, `p`): `minRows`, the standard size, or taller when the lines do not fit in it. The text is laid out in `q` canvas pixels per art pixel, `textScale` being q / p.
	getScrollRows(minRows: number, textScale: number) {
		const lastBaseline = this.getLinesOffsets().offsets.at(-1) ?? 0;
		const bodyNeeded = 2 * SHADE + BODY_PADDING + Math.ceil((lastBaseline + TEXT_BOTTOM) * textScale);
		return Math.max(minRows, 2 * ROLL_HEIGHT + bodyNeeded);
	}

	getShape(columns: number, rows: number): ScrollShape & { lines: ReturnType<DescriptionHud["getLinesOffsets"]> } {
		const lines = this.getLinesOffsets();
		const body = rows - ROLL_HEIGHT - ROLL_HEIGHT;
		return { columns, topRoll: ROLL_HEIGHT, bottomRoll: ROLL_HEIGHT, body, lines };
	}

	draw(context: CanvasRenderingContext2D, _position: ScreenPosition, scale: number) {
		const unit = this.getCanvasSize(context, 1, 1, scale).width;
		const p = Math.max(1, Math.round(unit * ART_PIXEL));
		// The scroll's art pixels are whole canvas pixels, but the text keeps its size in screen units (as before the scroll).
		const q = unit * ART_PIXEL;
		// The handles stick out of the box's sides.
		const columns = Math.floor((SCROLL_WIDTH * unit) / p) - 2 * (HANDLE_WIDTH - 1);
		const shape = this.getShape(columns, this.getScrollRows(Math.floor((SCROLL_HEIGHT * unit) / p), q / p));
		const left = Math.round(this.right * unit - (HANDLE_WIDTH - 1) * p - columns * p);
		const top = Math.round(SCROLL_TOP * unit);
		if (!drawDescriptorScroll(context, HudElementResources.descriptorScroll[rarityOf(this.item)], left, top, shape, p))
			return;

		const reach = (HANDLE_WIDTH - 1) * p;
		const toScreen = (x: number, y: number) => ({ x: x / unit, y: (context.canvas.height - y) / unit });
		const corner = toScreen(left - reach, top);
		const opposite = toScreen(left + columns * p + reach, top + scrollRows(shape) * p);
		this.bounds = { left: corner.x, right: opposite.x, top: corner.y, bottom: opposite.y };
		const zones: KeywordZone[] = [];
		const addZone = (keyword: Keyword, x: number, width: number, baseline: number, em: number) => {
			const from = toScreen(x, baseline - ICON_ABOVE * em);
			const to = toScreen(x + width, baseline + ICON_BELOW * em);
			zones.push({ keyword, left: from.x, right: to.x, top: from.y, bottom: to.y });
		};
		// Draws a text in the current font, and notes where the keywords in it land, squeezed as the text is.
		const fillText = (text: string, x: number, y: number, maxWidth?: number) => {
			context.fillText(text, x, y, maxWidth);
			const squeeze = maxWidth === undefined ? 1 : Math.min(1, maxWidth / Math.max(context.measureText(text).width, 1));
			for (const { keyword, start, end } of keywords.find(text)) {
				const before = context.measureText(text.slice(0, start)).width * squeeze;
				const width = context.measureText(text.slice(start, end)).width * squeeze;
				addZone(keyword, x + before, width, y, LINE_SIZE * q);
			}
		};

		context.save();
		context.fillStyle = INK;
		// Title, in the top roll between its ink rows and its curls
		const title = this.item.description.name;
		// A little lower than the roll's middle: the title font sits high, most titles having no descenders.
		const titleCenter = top + (ROLL_INK_TOP + (shape.topRoll - ROLL_INK_TOP - ROLL_INK_BOTTOM) / 2 + TITLE_DROP) * p;
		const titleWidth = (columns - 2 * ROLL_END - 4) * p;
		// Long titles get a smaller font so they fit between the curls instead of being squeezed.
		context.font = `${TITLE_SIZE * q}px title`;
		const fontSize = TITLE_SIZE * q * Math.min(1, titleWidth / context.measureText(title).width);
		context.font = `${fontSize}px title`;
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.fillText(title, left + (columns * p) / 2, titleCenter);
		context.textBaseline = "alphabetic";
		// Stats and description lines
		const lines = [...Object.entries(this.extraLines)];
		const description = this.descriptionLines;
		const bodyTop = top + (shape.topRoll + SHADE + BODY_PADDING) * p;
		const textLeft = left + TEXT_LEFT * p;
		const textWidth = (columns - 2 * TEXT_LEFT) * p;
		const { statColumns, statLabels } = this.item.description;
		const statWidth = textWidth / statColumns;
		context.font = `${LINE_SIZE * q}px text`;
		context.textAlign = "left";
		lines.forEach(([key, value], index) => {
			const x = textLeft + (index % statColumns) * statWidth;
			const y = bodyTop + (shape.lines.offsets[index] ?? 0) * q;
			const label = `${statLabels[key] ?? key}: `;
			if (typeof value === "string") {
				fillText(`${label}${value}`, x, y, statWidth);
				return;
			}
			const labelWidth = Math.min(context.measureText(label).width, statWidth);
			fillText(label, x, y, statWidth);
			context.fillStyle = TrendColors[value.trend];
			fillText(value.value, x + labelWidth, y, Math.max(0, statWidth - labelWidth));
			context.fillStyle = INK;
		});
		description.forEach((line, index) => {
			const y = bodyTop + (shape.lines.offsets[index + lines.length] ?? 0) * q;
			if (typeof line === "string") {
				fillText(line, textLeft, y, textWidth);
				return;
			}
			// Segments share the line's width, squeezed together when the line is too long.
			const texts = line.map((segment) => (typeof segment === "string" ? segment : segment.value));
			const widths = texts.map((text) => context.measureText(text).width);
			const totalWidth = widths.reduce((sum, width) => sum + width, 0);
			const squeeze = Math.min(1, textWidth / Math.max(totalWidth, 1));
			let x = textLeft;
			line.forEach((segment, segmentIndex) => {
				const width = (widths[segmentIndex] ?? 0) * squeeze;
				context.fillStyle = typeof segment === "string" ? INK : TrendColors[segment.trend];
				fillText(texts[segmentIndex] ?? "", x, y, Math.max(width, 1));
				x += width;
			});
			context.fillStyle = INK;
		});
		// Tags, in the bottom roll
		const rollTop = top + (rowsAbove(shape) + ROLL_INK_TOP) * p;
		const rollInner = shape.bottomRoll - ROLL_INK_TOP - ROLL_INK_BOTTOM;
		const tagsCenter = { x: left + (columns * p) / 2, y: rollTop + (rollInner / 2) * p };
		drawTagBadgeRows(context, this.tagBadges, tagsCenter, TAG_SIZE * q, (columns - 2 * ROLL_END - 4) * p, TAGS_PER_ROW);
		context.restore();
		// Sciences granted: a last line, "Gain" then the stamp of each science
		const granted = grantedSciencesOf(this.item);
		if (granted.length > 0) {
			context.save();
			context.fillStyle = INK;
			context.font = `${LINE_SIZE * q}px text`;
			context.textAlign = "left";
			context.textBaseline = "alphabetic";
			context.imageSmoothingEnabled = false;
			const y = bodyTop + (shape.lines.offsets[lines.length + description.length] ?? 0) * q;
			const label = "Gain";
			fillText(label, textLeft, y);
			const stamp = STAMP_SIZE * 0.85 * q;
			let x = textLeft + context.measureText(label).width + 0.5 * LINE_SIZE * q;
			for (const science of granted) {
				const stampTop = Math.round(y - LINE_SIZE * q * 0.35 - stamp / 2);
				context.drawImage(IconResources.scienceStamps[science].image, Math.round(x), stampTop, stamp, stamp);
				const stampFrom = toScreen(Math.round(x), stampTop);
				const stampTo = toScreen(Math.round(x) + stamp, stampTop + stamp);
				zones.push({
					keyword: scienceKeyword(science),
					left: stampFrom.x,
					right: stampTo.x,
					top: stampFrom.y,
					bottom: stampTo.y,
				});
				x += stamp * 1.1;
			}
			context.restore();
		}
		this.keywordZones = zones;
	}
}

// The rows above the bottom roll.
function rowsAbove(shape: ScrollShape) {
	return shape.topRoll + shape.body;
}

export class Description {
	// Extra lines are drawn as "label: value", statColumns per row. A line without a label shows its key.
	statLabels: Record<string, string> = {};
	statColumns = 1;
	// The description lines that start a new section, e.g. an effect after the weapon: a little space comes before them.
	sectionStarts: number[] = [];

	constructor(
		public name: string,
		public description: string[],

		public extraLines?: Record<string, string>,
	) {}
}

// Marks where a caster's cast time, in seconds, goes in its description lines.
export const CAST_TIME = "{cast time}";

// A description whose CAST_TIME lines show the blueprint's cast time, and the live one during battle.
export class CasterDescription extends Description {
	private readonly template: string[];
	private readonly baseCastSpeed: number;

	constructor(name: string, description: string[], caster: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		const castTime = `${castSpeedToSecond(caster.stats.castSpeed)}`;
		super(
			name,
			description.map((line) => line.replace(CAST_TIME, castTime)),
		);
		this.template = description;
		this.baseCastSpeed = caster.stats.castSpeed;
	}

	liveDescription(castSpeed: number): DescriptionLine[] {
		return this.template.map((line) => {
			const [before, after] = line.split(CAST_TIME);
			if (after === undefined) return line;
			if (castSpeed <= 0) return [liveStat("Stopped", castSpeed, this.baseCastSpeed)];
			return [before ?? "", liveStat(`${castSpeedToSecond(castSpeed)}`, castSpeed, this.baseCastSpeed), after];
		});
	}
}

export type TowerLinesDescription = {
	"projectile damage": string;
	"cast speed": string;
	"food consumption": string;
};
const TowerStatLabels: TowerLinesDescription = {
	"projectile damage": "⚔️",
	"cast speed": "💠",
	"food consumption": "🌽",
};

export class TowerDescription extends Description {
	override statLabels: Record<string, string> = TowerStatLabels;
	override statColumns = 2;

	constructor(name: string, description: string[], tower: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		const extraLines: TowerLinesDescription = {
			"projectile damage": Number.isNaN(tower.stats.projectileDamage) ? "0" : `${tower.stats.projectileDamage}`,
			"cast speed": `${castSpeedToSecond(tower.stats.castSpeed)}s`,
			"food consumption": `${tower.stats.foodConsumptionOnCast}`,
		};
		super(name, description, extraLines);
	}
}

// The blacksmith tower's description: the max health it gives to Kinfolk units, which grows during the battle.
export class BlacksmithDescription extends TowerDescription {
	constructor(name: string, tower: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		super(name, BlacksmithDescription.lines("0"), tower);
	}

	private static lines(value: string) {
		return ["Your Kinfolk units", `receive ${value}💚,`, "increase this value", "by 1 every 4 casts"];
	}

	liveDescription(value: number): DescriptionLine[] {
		return [
			"Your Kinfolk units",
			["receive ", liveStat(`${value}`, value, 0), "💚,"],
			"increase this value",
			"by 1 every 4 casts",
		];
	}
}

// The lighthouse's description: what its beams do, then, a little apart, its effect.
export class LighthouseDescription extends TowerDescription {
	override sectionStarts = [3];

	constructor(name: string, tower: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		super(
			name,
			["Each cast, two beams", "sweep left and right,", "then top and bottom", "Every 10 enemies hit:", "gain 1 🏹"],
			tower,
		);
	}
}

export type UnitLinesDescription = {
	health: string;
	"castle damage": string;
	"move speed": string;
	"food consumption": string;
	"production time": string;
};
// Units eat every 2 seconds (BattleUnit.consumeFood).
const UnitStatLabels: UnitLinesDescription = {
	health: "💚",
	"castle damage": "🗡️",
	"move speed": "🥾",
	"food consumption": "🌽/2s",
	"production time": "⏱",
};

export class UnitDescription extends Description {
	override statLabels: Record<string, string> = UnitStatLabels;
	override statColumns = 2;

	constructor(name: string, description: string[], unit: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		const extraLines: UnitLinesDescription = {
			health: `${unit.stats.health}`,
			"castle damage": `${unit.stats.castleDamage}`,
			"move speed": `${unit.stats.speed}`,
			"food consumption": `${unit.stats.foodConsumption}`,
			"production time": `${frameToSeconds(unit.stats.summonTime)}s`,
		};
		super(name, description, extraLines);
	}
}

// Marks where a unit's projectile damage goes in its description lines.
export const PROJECTILE_DAMAGE = "{projectile damage}";

// A unit description whose PROJECTILE_DAMAGE lines show the blueprint's projectile damage, and the live one during battle.
export class ProjectileUnitDescription extends UnitDescription {
	private readonly template: string[];
	private readonly baseProjectileDamage: number;

	constructor(name: string, description: string[], unit: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		const damage = formatStat(unit.stats.projectileDamage);
		super(
			name,
			description.map((line) => line.replace(PROJECTILE_DAMAGE, damage)),
			unit,
		);
		this.template = description;
		this.baseProjectileDamage = unit.stats.projectileDamage;
	}

	liveDescription(projectileDamage: number): DescriptionLine[] {
		return this.template.map((line) => {
			const [before, after] = line.split(PROJECTILE_DAMAGE);
			if (after === undefined) return line;
			return [before ?? "", liveStat(formatStat(projectileDamage), projectileDamage, this.baseProjectileDamage), after];
		});
	}
}

export type BarrackLinesDescription = {
	"production speed": string;
};
export class BarrackDescription extends Description {
	constructor(name: string, description: string[], barrack: ImplementsTrait<ReturnType<typeof TBaseStats>>) {
		const extraLines: BarrackLinesDescription = {
			"production speed": `x${barrack.stats.castSpeed}`,
		};
		super(name, description, extraLines);
	}
}
