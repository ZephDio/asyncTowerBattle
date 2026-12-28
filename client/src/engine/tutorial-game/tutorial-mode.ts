import { Army } from "../army/army";
import { ArmyFactory } from "../army/army-fixtures";
import { Battle } from "../battle/battle";
import { GameMode, GameView } from "../game-mode";
import { Faction } from "../menu/main-menu";
import { ShopGuard } from "../shop/shop-guard";
import type { MouseEventType } from "../../control/mouse-event-handler";
import { ScreenPosition } from "../../shared/position";
import { RenderableState } from "../../renderer/renderer";
import { ScriptedEnvironment, TutorialMatchMaker } from "./tutorial-scripted";
import { TutorialGuard } from "./tutorial-guard";
import { tutorialQuitButton } from "./tutorial-hud";
import { tutorialOverlay } from "./tutorial-overlay";
import { TutorialRun } from "./tutorial-run";

// A scripted run: a fixed seed, the board, shop and opponents of the script, steps with locks and panels. It is never
// saved, never counted, never asks the server, can't be lost, and ends back in the menu.
export class TutorialMode extends GameMode {
	override readonly saves = false;
	override readonly countsDefeats = false;
	override readonly endsWithResume = false;
	override readonly shopGuard: ShopGuard;
	private battle: Battle | null = null;
	private pinned: Army["grid"]["synergiesEffects"] | null = null;
	private reserveHeldOpen = false;

	// `quit` leaves the tutorial for the menu: the Quit button of the overlay calls it.
	constructor(
		readonly run: TutorialRun,
		private quit: () => void = () => {},
	) {
		super();
		this.shopGuard = new TutorialGuard(run, quit);
	}

	override seed() {
		return 1;
	}

	// The fixed path around the grid, not a drawn one.
	override startingArmy(faction: Faction) {
		return ArmyFactory.default(faction);
	}

	override environment() {
		return new ScriptedEnvironment(this.run.script);
	}

	override matchMaker() {
		return new TutorialMatchMaker(this.run.script);
	}

	// The script's gold replaces what the army had.
	override collectGold(army: Army, round: number) {
		army.getEconomyHooks().addGold(this.run.gold(round) - army.goldEconomy.golds.amount);
	}

	override isRunOver(_life: number, round: number) {
		return round >= this.run.roundCount;
	}

	override roundStarted(round: number) {
		this.run.currentRound = round;
	}

	override shopLeft() {
		this.run.emit({ type: "startBattle" });
	}

	override battleStarted(battle: Battle) {
		this.battle = battle;
		// The first famine of the player's army interrupts the battle with a panel, if the script has one.
		battle.battlefield.alliedArmy.foodEconomy.onFamine(() => {
			if (this.run.raise("famine")) battle.paused = true;
		});
	}

	override battleEnded() {
		this.run.emit({ type: "battleEnd" });
	}

	// Reads the board for the steps, keeps pinned stars and a held-open reserve where the step wants them.
	override frame({ army, shop }: GameView) {
		if (!shop) return;
		this.run.update(army, !!shop.holderControl.hold);
		this.pin(army);
		const keepOpen = this.run.step?.openReserve === true;
		if (keepOpen) shop.showReserve();
		else if (this.reserveHeldOpen) shop.hideReserve();
		this.reserveHeldOpen = keepOpen;
	}

	// The synergy stars lit when a step that pins them started stay on the grid whatever the mouse does (a faked hover);
	// they are cleared when the step is over.
	pin(army: Army) {
		if (!this.run.pinsStars) {
			if (this.pinned) army.grid.clearSynergiesTiles();
			this.pinned = null;
			return;
		}
		this.pinned ??= [...army.grid.synergiesEffects];
		army.grid.synergiesEffects = this.pinned;
	}

	override overlay(view: GameView): RenderableState["renderables"] {
		return tutorialOverlay(this.run, view);
	}

	// While a panel interrupts the battle the click that closes it resumes the battle; everything else is ignored.
	override interceptInput(eventType: MouseEventType, position: ScreenPosition) {
		const run = this.run;
		if (eventType === "down" && tutorialQuitButton.contains(position)) {
			this.quit();
			return true;
		}
		if (!run.interrupt) return false;
		if (eventType === "down" && run.canContinue()) {
			run.interrupt = null;
			if (this.battle) this.battle.paused = false;
		}
		return true;
	}
}
