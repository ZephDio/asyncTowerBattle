import { Derive } from "@ddd-ts/traits";
import { TDrawable } from "../../../shared/traits/render/drawable";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";
import { ScreenPosition } from "../../../shared/position";
import { PercentToReal } from "../../../renderer/implementation/canvas-renderer";
import { HudTooltip } from "../../../shared/hud-element/battle/army-resume/hud-tooltip";
import { IconResources } from "../../../renderer/resources/icons.resources";
import { BATTLE_METRICS, BattleLog, BattleMetric } from "../../battle-log/battle-log";

export const METRIC_LABELS: Record<BattleMetric, string> = {
	towerShot: "Tower shots",
	unitSpawn: "Units spawned",
	unitDie: "Units died",
	castleDamage: "Castle damage",
};

// The tab of each metric: placeholders, any icon of the game fits.
const METRIC_ICONS: Record<BattleMetric, { image: HTMLImageElement }> = {
	towerShot: IconResources.attack,
	unitSpawn: IconResources.vitality,
	unitDie: IconResources.emptyHeartContainer,
	castleDamage: IconResources.castleDamage,
};

const INK = "#161c2e";
const ALLIED_COLOR = "#2f6fdc";
const ENEMY_COLOR = "#d83a3a";
// Screen units, as the other panels: the scroll, then the tabs and the chart inside it, from the scroll's top left.
const SIZE = { width: 38, height: 28 };
// The tabs are against the scroll's left edge, like an agenda's, from its top down, and the chart starts where they end.
// TABS.x and TABS.y are in art pixels of the scroll: the tabs' outline lies on the sheet's left outline and under the top
// roll's, with no margin. The chart leaves room on its left for the values of the y axis.
const TABS = { x: 4, y: 9, width: 5, height: 4.6 };
const CHART = { x: 9.6, y: 5, width: 25.8, height: 16 };
// The scroll's art pixel in screen units, as `draw` rounds it.
const ART_PIXEL = 0.16;
// The time line's strip under the chart, its ticks and their times, in screen units.
const TIME_LINE_HEIGHT = 2.8;
const WINDOWS = 48;
const TIME_TICKS = 5;
const MS_PER_TICK = 31.25;

export const formatTime = (tick: number) => {
	const seconds = Math.round((tick * MS_PER_TICK) / 1000);
	return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;
};

// The round values drawn on the y axis, a step of 1, 2 or 5 times a power of ten, about four of them up to `max`.
export const keyValues = (max: number) => {
	const raw = Math.max(max / 4, 1);
	const magnitude = 10 ** Math.floor(Math.log10(raw));
	const step =
		([1, 2, 5, 10] as const).map((factor) => factor * magnitude).find((candidate) => candidate >= raw) ?? raw;
	const values: number[] = [];
	for (let value = step; value <= max; value += step) values.push(value);
	return values;
};

const formatTotal = (total: number) => `${Math.round(total)}`;

// The battle's metrics as curves, one tab per metric: the running total of each army over the battle's time, scaled on the
// highest total of the two, with the time line under it.
export class BattleLogHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.HUD;
	selected: BattleMetric = BATTLE_METRICS[0];

	constructor(
		public log: BattleLog,
		// The tick the battle ended at, the end of the time line.
		public duration: () => number,
		// The tick the replay behind the summary shows, marked on the chart.
		public replayTick: () => number | undefined = () => undefined,
		public position: ScreenPosition = PercentToReal({ x: 50, y: 50 }),
	) {
		super({});
	}

	// The metric whose tab is under `point`, if any. Screen positions are y-up like the rest of the game.
	tabAt(point: ScreenPosition): BattleMetric | undefined {
		const x = point.x - this.position.x + SIZE.width / 2;
		const y = SIZE.height / 2 - (point.y - this.position.y);
		const tabsX = TABS.x * ART_PIXEL;
		const tabsY = TABS.y * ART_PIXEL;
		if (x < tabsX || x > tabsX + TABS.width) return undefined;
		return y >= tabsY ? BATTLE_METRICS[Math.floor((y - tabsY) / TABS.height)] : undefined;
	}

	// The battle tick under `point` when it is on the time line, the strip under the chart; the last tick is left out,
	// as replaying up to it would end the battle at once.
	tickAt(point: ScreenPosition): number | undefined {
		const x = point.x - this.position.x + SIZE.width / 2 - CHART.x;
		const y = SIZE.height / 2 - (point.y - this.position.y) - CHART.y - CHART.height;
		if (x < -0.5 || x > CHART.width + 0.5 || y < -0.5 || y > TIME_LINE_HEIGHT) return undefined;
		const end = this.duration();
		const ratio = Math.min(Math.max(x / CHART.width, 0), 1);
		return Math.min(Math.round(ratio * end), Math.max(end - 1, 0));
	}

	select(metric: BattleMetric) {
		this.selected = metric;
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition): void {
		const unit = this.getCanvasSize(context, 1, 1).width;
		const p = Math.max(2, Math.round(unit * ART_PIXEL));
		const columns = Math.round((SIZE.width * unit) / p);
		const rows = Math.round((SIZE.height * unit) / p);
		const center = this.getCanvasPosition(context, position);
		const left = Math.round(center.x - (columns * p) / 2);
		const top = Math.round(center.y - (rows * p) / 2);
		context.save();
		context.globalAlpha = 1;
		HudTooltip.drawScroll(context, left, top, columns, rows, p);
		this.drawTabs(context, left + TABS.x * p, top + TABS.y * p, unit, p);
		this.drawChart(context, left + CHART.x * unit, top + CHART.y * unit, unit);
		context.restore();
	}

	private drawTabs(context: CanvasRenderingContext2D, left: number, top: number, unit: number, p: number) {
		BATTLE_METRICS.forEach((metric, index) => {
			const x = left;
			const y = top + index * TABS.height * unit;
			const selected = metric === this.selected;
			context.fillStyle = selected ? "#f4dca4" : "#c79a5e";
			context.fillRect(x, y, TABS.width * unit, TABS.height * unit);
			context.strokeStyle = INK;
			context.lineWidth = 2 * p;
			context.strokeRect(x, y, TABS.width * unit, TABS.height * unit);
			const icon = METRIC_ICONS[metric].image;
			if (!icon.complete || icon.naturalWidth === 0) return;
			const size = TABS.height * 0.62 * unit;
			context.globalAlpha = selected ? 1 : 0.6;
			context.imageSmoothingEnabled = false;
			context.drawImage(icon, x + (TABS.width * unit - size) / 2, y + (TABS.height * unit - size) / 2, size, size);
			context.globalAlpha = 1;
		});
	}

	private drawChart(context: CanvasRenderingContext2D, x: number, y: number, unit: number) {
		const width = CHART.width * unit;
		const height = CHART.height * unit;
		const end = Math.max(this.duration(), 1);
		const alliedLog = this.log.allied.metric(this.selected);
		const enemyLog = this.log.enemy.metric(this.selected);
		const max = Math.max(alliedLog.total, enemyLog.total, 1);

		context.fillStyle = "#838b93";
		context.fillRect(x, y, width, height);
		context.strokeStyle = INK;
		context.lineWidth = Math.max(2, unit * 0.3);
		context.strokeRect(x, y, width, height);

		const ticks = keyValues(max);
		context.strokeStyle = "rgba(22, 28, 46, 0.25)";
		context.lineWidth = Math.max(1, unit * 0.1);
		for (const value of ticks) {
			const line = y + height - (value / max) * height;
			context.beginPath();
			context.moveTo(x, line);
			context.lineTo(x + width, line);
			context.stroke();
		}

		context.lineJoin = "round";
		context.lineWidth = Math.max(2, unit * 0.38);
		for (const [curve, color] of [
			[enemyLog.cumulative(WINDOWS, end), ENEMY_COLOR],
			[alliedLog.cumulative(WINDOWS, end), ALLIED_COLOR],
		] as const) {
			context.strokeStyle = color;
			context.beginPath();
			curve.forEach((value, window) => {
				const px = x + (window / WINDOWS) * width;
				const py = y + height - (value / max) * height;
				if (window === 0) context.moveTo(px, py);
				else context.lineTo(px, py);
			});
			context.stroke();
		}

		const replayTick = this.replayTick();
		if (replayTick !== undefined) {
			const px = x + (Math.min(replayTick, end) / end) * width;
			context.strokeStyle = "#f4dca4";
			context.lineWidth = Math.max(2, unit * 0.25);
			context.beginPath();
			context.moveTo(px, y);
			context.lineTo(px, y + height + 0.7 * unit);
			context.stroke();
		}

		context.fillStyle = INK;
		context.textBaseline = "middle";
		context.textAlign = "right";
		context.font = `${1.3 * unit}px text`;
		const valueY = (value: number) => y + height - (value / max) * height;
		const labelX = x - 0.7 * unit;
		context.fillText(formatTotal(max), labelX, valueY(max));
		context.fillText("0", labelX, valueY(0));
		for (const value of ticks) {
			if (valueY(value) - valueY(max) < 2.2 * unit) continue;
			context.fillText(formatTotal(value), labelX, valueY(value));
		}

		context.textAlign = "left";
		context.font = `${1.5 * unit}px text`;
		context.fillText(METRIC_LABELS[this.selected], x, y - 1.2 * unit);
		context.textAlign = "right";
		context.fillStyle = ALLIED_COLOR;
		context.fillText(`You ${formatTotal(alliedLog.total)}`, x + width - 6.2 * unit, y - 1.2 * unit);
		context.fillStyle = ENEMY_COLOR;
		context.fillText(`Foe ${formatTotal(enemyLog.total)}`, x + width, y - 1.2 * unit);

		context.fillStyle = INK;
		context.strokeStyle = INK;
		context.textAlign = "center";
		context.font = `${1.1 * unit}px text`;
		for (let tick = 0; tick <= TIME_TICKS; tick++) {
			const px = x + (tick / TIME_TICKS) * width;
			context.beginPath();
			context.moveTo(px, y + height);
			context.lineTo(px, y + height + 0.7 * unit);
			context.stroke();
			context.textAlign = tick === 0 ? "left" : tick === TIME_TICKS ? "right" : "center";
			context.fillText(formatTime((tick / TIME_TICKS) * end), px, y + height + 1.9 * unit);
		}
	}
}
