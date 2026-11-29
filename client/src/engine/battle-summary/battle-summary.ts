import { Derive } from "@ddd-ts/traits";
import { SummaryState } from "../../shared/gamestate";

import { Game } from "../game";
import { PercentToReal } from "../../renderer/implementation/canvas-renderer";
import { TDrawable } from "../../shared/traits/render/drawable";
import { TRenderable } from "../../shared/traits/render/renderable";
import { RenderableState } from "../../renderer/renderer";
import { DrawPriority } from "../../shared/traits/render/image-drawable";
import { Battle } from "../battle/battle";
import { BattleVerdictHud } from "./huds/battle-verdict-hud";
import { HideHud } from "./huds/hide-hud";
import { NextRoundHud } from "./huds/next-round-hud";
import { LifeRemainingHud } from "./huds/life-remaining-hud";
import { ScreenPosition } from "../../shared/position";
import { LogsHud } from "./huds/logs-hud";
import { BattleLogHud } from "./huds/battle-log-hud";
import { BattleLog } from "../battle-log/battle-log";

export class BattleVerdict extends Derive(TDrawable, TRenderable) {
	hiddenState: { hidden: boolean } = { hidden: false };
	hideHud: HideHud;
	battleVerdictHud: BattleVerdictHud;
	nextRoundHud: NextRoundHud;
	lifeRemainingHud: LifeRemainingHud;
	battleLogHud: BattleLogHud;
	logsHud: LogsHud;
	// Whether the battle log takes the middle of the screen in place of the verdict and the next round button.
	logsState: { open: boolean } = { open: false };
	constructor(
		public verdict: "Victory" | "Defeat",
		public life: number,
		runOver = false,
		log: BattleLog = new BattleLog(),
		duration: () => number = () => 0,
	) {
		super({});
		this.hideHud = new HideHud(this.hiddenState);
		this.battleVerdictHud = new BattleVerdictHud(this.verdict);
		this.nextRoundHud = new NextRoundHud(runOver);
		this.lifeRemainingHud = new LifeRemainingHud(this.life);
		this.battleLogHud = new BattleLogHud(log, duration, PercentToReal({ x: 50, y: 50 }));
		this.logsHud = new LogsHud(this.logsState);
	}

	toggleHide() {
		this.hiddenState.hidden = !this.hiddenState.hidden;
	}
	drawPriority = DrawPriority.HUD;

	draw(context: CanvasRenderingContext2D): void {
		this.hideHud.render(context);
		if (this.hiddenState.hidden) return;
		this.logsHud.render(context);
		if (this.logsState.open) {
			this.battleLogHud.render(context);
			return;
		}
		this.battleVerdictHud.render(context);
		this.nextRoundHud.render(context);
		this.lifeRemainingHud.render(context);
	}

	// What is on screen: nothing but the hide button once hidden, and the open battle log hides the verdict and the next round button.
	getHudElements() {
		if (this.hiddenState.hidden) return [this.hideHud];
		if (this.logsState.open) return [this.hideHud, this.logsHud];
		return [this.hideHud, this.logsHud, this.battleVerdictHud, this.nextRoundHud, this.lifeRemainingHud];
	}

	toggleLogs() {
		this.logsState.open = !this.logsState.open;
	}

	get position() {
		return PercentToReal({ x: 50, y: 50 });
	}
}

export class BattleSummary {
	public battleVerdict: BattleVerdict;

	constructor(
		public battle: Battle,
		public verdict: "Victory" | "Defeat",

		public onSummaryQuit: Game["handleSummaryQuit"],

		public life: number,
		runOver = false,
		public onReplay: (tick: number) => void = () => {},
	) {
		this.battleVerdict = new BattleVerdict(verdict, this.life, runOver, this.battle.log, () => this.battle.timer.clock);
	}

	getState(): SummaryState {
		const summaryState: SummaryState = {
			type: "summary",
			battleVerdict: this.battleVerdict,
			grid: this.battle.battlefield.grid,
			battleState: this.battle.getState(),
			hudElements: this.battleVerdict.getHudElements(),
			hidden: this.battleVerdict.hiddenState.hidden,
		};
		return summaryState;
	}

	getDrawables(): RenderableState {
		const renderState = this.battle.getDrawables();
		renderState.renderables.push(this.battleVerdict);
		return renderState;
	}

	quitSummary() {
		this.onSummaryQuit();
	}

	toggleHide() {
		this.battleVerdict.toggleHide();
	}

	toggleLogs() {
		this.battleVerdict.toggleLogs();
	}

	// A press on the open battle log: its tabs choose the metric shown, and its time line replays the battle from there.
	pressLogs(point: ScreenPosition) {
		if (!this.battleVerdict.logsState.open || this.battleVerdict.hiddenState.hidden) return;
		const hud = this.battleVerdict.battleLogHud;
		const metric = hud.tabAt(point);
		if (metric) hud.select(metric);
		const tick = hud.tickAt(point);
		if (tick !== undefined) this.onReplay(tick);
	}
}
