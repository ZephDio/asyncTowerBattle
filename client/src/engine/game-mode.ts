import { EnvironmentGeneration } from "./environment/env-generation";
import { Army } from "./army/army";
import { ArmyFactory } from "./army/army-fixtures";
import { Battle } from "./battle/battle";
import { MatchMaker } from "./match-maker/match-maker";
import { Faction } from "./menu/main-menu";
import { ShopPhase } from "./shop/shop";
import { ShopGuard, openShopGuard } from "./shop/shop-guard";
import { isRunOver } from "./game-rules";
import { newRunSeed } from "../shared/run-random";
import { RenderableState } from "../renderer/renderer";
import type { ScreenPosition } from "../shared/position";
import type { MouseEventType } from "../control/mouse-event-handler";

// What a mode may look at: the run as it stands.
export type GameView = { army: Army; shop: ShopPhase | null; battle: Battle | null };

// The rules of a run and the hooks around it: where the run starts, who it fights, whether it counts, and a way to watch
// and restrict it. `Game` asks its mode instead of branching, so a different kind of run (the scripted tutorial) is a
// mode and not an exception inside `Game`. The base class holds the standard rules; a mode extends it and overrides what
// differs, and says who the opponents are (`StandardMode` asks the server).
export abstract class GameMode {
	// Whether the run is saved for the player, and its defeats cost a life.
	readonly saves: boolean = true;
	readonly countsDefeats: boolean = true;
	// Whether the end of the run shows the run resume screen (otherwise it goes straight back to the menu).
	readonly endsWithResume: boolean = true;
	readonly shopGuard: ShopGuard = openShopGuard;

	seed(): number {
		return newRunSeed();
	}

	startingArmy(faction: Faction, runSeed: number): Army {
		return ArmyFactory.default(faction, runSeed);
	}

	environment(): EnvironmentGeneration {
		return new EnvironmentGeneration();
	}

	abstract matchMaker(): MatchMaker;

	// The gold a shop starts with, added to what the army has.
	collectGold(army: Army, round: number) {
		army.getEconomyHooks().addGold(20 + 5 * round);
	}

	isRunOver(life: number, round: number) {
		return isRunOver(life, round);
	}

	roundStarted(_round: number) {}
	shopLeft() {}
	battleStarted(_battle: Battle) {}
	battleEnded() {}
	// Called before each frame is drawn.
	frame(_view: GameView) {}
	// Extra things drawn over the phase.
	overlay(_view: GameView): RenderableState["renderables"] {
		return [];
	}
	// Returns true when the mode took the pointer event during a battle or its summary.
	interceptInput(_eventType: MouseEventType, _position: ScreenPosition) {
		return false;
	}
}
