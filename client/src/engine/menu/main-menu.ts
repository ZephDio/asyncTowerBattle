import { HudElement } from "../../shared/hud-element/hud-element";
import { FactionsSelectorHud as FactionSelectorHud } from "./huds/faction-selector";
import { StartGameButton } from "./huds/start-game-button";
import { ContinueGameButton } from "./huds/continue-game-button";
import { ConcedeButton } from "./huds/concede-button";
import { TutorialButton } from "./huds/tutorial-button";
import { SavedGame } from "../saved-game/saved-game";
export enum Faction {
	Dwarf = "Dwarf",
	Elf = "Elf",
}

export class MainMenu {
	startGameButton: StartGameButton = new StartGameButton({});
	classesSelectorHud = new FactionSelectorHud();
	// The game the logged-in player left running, which the Continue button reopens.
	savedGame: SavedGame | null = null;
	private continueGameButton = new ContinueGameButton({});
	private concedeButton = ConcedeButton.at(38);
	readonly tutorialButton = new TutorialButton(50);
	// With a saved game, Concede and Tutorial share the row under Continue.
	private readonly sideTutorialButton = new TutorialButton(62);

	setSavedGame(savedGame: SavedGame | null) {
		this.savedGame = savedGame;
	}

	// With a game to continue, Continue takes the place of Start Game and Concede sits under it.
	private get gameButtons() {
		return this.savedGame ? [this.continueGameButton, this.concedeButton] : [this.startGameButton];
	}

	private get tutorialButtons() {
		return this.savedGame ? [this.sideTutorialButton] : [this.tutorialButton];
	}

	getState(): MainMenuState {
		return {
			hudElements: [
				...this.gameButtons,
				...this.tutorialButtons,
				this.classesSelectorHud.selectDwarfButton,
				this.classesSelectorHud.selectElfButton,
			],
		};
	}
	getRenderState() {
		return {
			grids: [],
			renderables: [...this.gameButtons, ...this.tutorialButtons, this.classesSelectorHud],
		};
	}
}

export type MainMenuState = {
	hudElements: HudElement[];
};
