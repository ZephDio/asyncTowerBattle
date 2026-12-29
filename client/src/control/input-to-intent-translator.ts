import { Game } from "../engine/game";
import { ScreenPosition } from "../shared/position";
import { ArmyGrid } from "../engine/grid/grid";
import { MouseEventType } from "./mouse-event-handler";
import { Battle } from "../engine/battle/battle";
import { ShopPhase } from "../engine/shop/shop";
import { BattleSummary } from "../engine/battle-summary/battle-summary";
import { ShopInputToIntentTranslator } from "./translators/shop-input-translator";
import { BattleInputToIntentTranslator } from "./translators/battle-input-translator";
import { BattleSummaryInputToIntentTranslator } from "./translators/battlesummary-input-translator";
import { GameWrapper } from "../engine/wrap";
import { StartBattleButton } from "../shared/hud-element/start-battle-button";
import { MainMenu } from "../engine/menu/main-menu";
import { RunResume } from "../engine/run-resume/run-resume";
import { RunResumeInputToIntentTranslator } from "./translators/run-resume-input-translator";
import { MainMenuInputToIntentTranslator } from "./translators/main-menu-input-translator";

export interface PlayerIntent {
	intent: string;
}

// Intents sent by the page shell around the canvas (React), rather than read from mouse positions on the canvas.
export type GameIntent =
	| { intent: "open-tutorial" }
	| { intent: "close-tutorial" }
	| { intent: "load-saved-game" }
	| { intent: "forget-saved-game" };
export type SendGameIntent = (intent: GameIntent) => void;
// What the page shell holds of the game: a way to send it intents, and to hear when the tutorial opens or closes.
export type GameLink = {
	send: SendGameIntent;
	// Returns the unsubscribe function.
	onTutorialChange: (listener: (open: boolean) => void) => () => void;
};

ArmyGrid;

export class InputToIntent {
	battleTranslator: BattleInputToIntentTranslator;
	shopTranslator: ShopInputToIntentTranslator;
	battleSummaryTranslator: BattleSummaryInputToIntentTranslator;
	mainMenuTranslator: MainMenuInputToIntentTranslator;
	runResumeTranslator = new RunResumeInputToIntentTranslator();
	constructor(public gameWrap: GameWrapper) {
		this.battleTranslator = new BattleInputToIntentTranslator();
		this.shopTranslator = new ShopInputToIntentTranslator();
		this.battleSummaryTranslator = new BattleSummaryInputToIntentTranslator(this.battleTranslator);
		this.mainMenuTranslator = new MainMenuInputToIntentTranslator(gameWrap);
	}

	handleIntent({ intent }: GameIntent) {
		if (intent === "open-tutorial") this.gameWrap.openTutorial();
		if (intent === "close-tutorial") this.gameWrap.closeTutorial();
		if (intent === "load-saved-game") this.gameWrap.loadSavedGame();
		if (intent === "forget-saved-game") this.gameWrap.forgetSavedGame();
	}

	// Set from the press that closed the tutorial until its release, so that whole gesture stays out of the game.
	private swallowingGesture = false;

	handle(screenPosition: ScreenPosition, eventType: MouseEventType) {
		if (eventType === "cancel") {
			this.swallowingGesture = false;
			this.gameWrap.game?.shop?.holderControl.hold?.onRelease();
			return;
		}
		// The open tutorial covers the game: any click on the canvas closes it and does nothing else.
		if (this.gameWrap.tutorial || this.swallowingGesture) {
			if (eventType === "down" || eventType === "right-click") {
				this.gameWrap.closeTutorial();
				this.swallowingGesture = eventType === "down";
			}
			if (eventType === "up") this.swallowingGesture = false;
			return;
		}
		if (this.gameWrap.game?.descriptionLocked && this.handleLockedDescription(screenPosition, eventType)) return;
		//this.isGameAction() TODO
		const phase = this.determinatePhase(this.gameWrap);
		if (phase instanceof Battle) {
			if (this.gameWrap.game?.mode.interceptInput(eventType, screenPosition)) return;
			this.battleTranslator.handle(screenPosition, eventType, phase);
		}
		if (phase instanceof ShopPhase) {
			this.shopTranslator.handle(screenPosition, eventType, phase);
		}
		if (phase instanceof BattleSummary) {
			if (this.gameWrap.game?.mode.interceptInput(eventType, screenPosition)) return;
			this.battleSummaryTranslator.handle(screenPosition, eventType, phase);
		}
		if (phase instanceof RunResume) {
			this.runResumeTranslator.handle(screenPosition, eventType, phase);
		}
		if (phase instanceof MainMenu) {
			this.mainMenuTranslator.handle(screenPosition, eventType, phase);
		}
	}
	isHolding() {
		return !!this.gameWrap.game?.shop?.holderControl.hold;
	}

	// For a finger: the piece in hand rests at `rest` when no finger holds it, and its descriptor is shown. While a finger
	// drags it there is no descriptor, so the grid stays in view.
	holdForTouch(rest: ScreenPosition | null) {
		const shop = this.gameWrap.game?.shop;
		if (!shop?.holderControl.hold) return;
		if (!rest) return shop.setDescriptionHud(null);
		shop.holderControl.rest(rest);
		this.shopTranslator.describeHeld(shop);
	}

	// Keeps the descriptor under the mouse on screen, in the shop. Returns whether it is locked now.
	lockDescription() {
		const { game } = this.gameWrap;
		if (!game?.shop || game.shop.isLocked || game.shop.holderControl.hold || this.gameWrap.tutorial) return false;
		return game.lockDescription();
	}

	// While the descriptor is locked, hovering leaves it as it is, except over the scroll itself, which opens the small
	// scroll of the keyword under the mouse and takes every event, and the start battle button does nothing. Any other
	// click unlocks it and acts as usual. Returns whether the event was taken.
	private handleLockedDescription(screenPosition: ScreenPosition, eventType: MouseEventType) {
		const game = this.gameWrap.game as Game;
		const { shop } = game;
		if (!shop) {
			game.unlockDescription();
			return false;
		}
		const hud = game.descriptionHud;
		const over = !!hud?.contains(screenPosition);
		if (eventType === "move") hud?.hoverKeywordAt(over ? screenPosition : null);
		if (over) return true;
		if (eventType !== "down" && eventType !== "right-click") return false;
		const focus = this.shopTranslator.determinateFocus(shop, shop.getState(), screenPosition);
		if (focus instanceof StartBattleButton) return true;
		game.unlockDescription();
		return false;
	}

	determinatePhase(gameWrap: GameWrapper) {
		if (gameWrap.state === "game") {
			const game = gameWrap.game as Game;
			if (game.battle) {
				return game.battle;
			}
			if (game.shop) {
				return game.shop;
			}
			if (game.battleSummary) {
				return game.battleSummary;
			}
			if (game.runResume) {
				return game.runResume;
			}
			throw new Error("No Active Phase");
		}
		if (gameWrap.state === "mainMenu") {
			return gameWrap.mainMenu;
		}
		throw new Error("No Active Phase");
	}
}
