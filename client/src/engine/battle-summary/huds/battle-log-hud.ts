import { Derive } from "@ddd-ts/traits";
import { TDrawable } from "../../../shared/traits/render/drawable";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";
import { ScreenPosition } from "../../../shared/position";
import { PercentToReal } from "../../../renderer/implementation/canvas-renderer";
import { HudTooltip } from "../../../shared/hud-element/battle/army-resume/hud-tooltip";
import { BATTLE_METRICS, BattleLog, BattleMetric } from "../../battle-log/battle-log";

export const METRIC_LABELS: Record<BattleMetric, string> = {
	towerShot: "Tower shots",
	unitSpawn: "Units spawned",
	unitDie: "Units died",
	castleDamage: "Castle damage",
};

const INK = "#161c2e";
const SIZE = { width: 23, height: 23 };

const formatTotal = (total: number) => `${Math.round(total)}`;

// The raw total of each battle metric, for the allied army and the enemy one, on a scroll at the right of the summary.
export class BattleLogHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.HUD;
	constructor(
		public log: BattleLog,
		public position: ScreenPosition = PercentToReal({ x: 88, y: 80.8 }),
	) {
		super({});
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition): void {
		const unit = this.getCanvasSize(context, 1, 1).width;
		const p = Math.max(2, Math.round(unit * 0.16));
		const columns = Math.round((SIZE.width * unit) / p);
		const rows = Math.round((SIZE.height * unit) / p);
		const center = this.getCanvasPosition(context, position);
		const left = Math.round(center.x - (columns * p) / 2);
		const top = Math.round(center.y - (rows * p) / 2);
		context.save();
		context.globalAlpha = 1;
		HudTooltip.drawScroll(context, left, top, columns, rows, p);
		context.fillStyle = INK;
		context.textBaseline = "middle";
		context.textAlign = "center";
		context.font = `${2.4 * unit}px title`;
		context.fillText("Battle log", center.x, top + 4 * unit);

		const alliedX = center.x + 3.8 * unit;
		const enemyX = center.x + 8 * unit;
		context.font = `${1.3 * unit}px text`;
		context.fillText("You", alliedX, top + 7.2 * unit);
		context.fillText("Foe", enemyX, top + 7.2 * unit);
		BATTLE_METRICS.forEach((metric, index) => {
			const y = top + (10 + index * 3) * unit;
			context.textAlign = "left";
			context.font = `${1.25 * unit}px text`;
			context.fillText(METRIC_LABELS[metric], left + 3 * unit, y);
			context.textAlign = "center";
			context.font = `${1.8 * unit}px text`;
			context.fillText(formatTotal(this.log.allied.total(metric)), alliedX, y);
			context.fillText(formatTotal(this.log.enemy.total(metric)), enemyX, y);
		});
		context.restore();
	}
}
