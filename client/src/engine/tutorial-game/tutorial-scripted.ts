import { Cell } from "../../shared/position";
import { EnvironmentGeneration } from "../environment/env-generation";
import { Forest } from "../environment/forest";
import { Rock } from "../environment/rock";
import { ArmyGrid } from "../grid/grid";
import { RoundGrowth } from "../grid/grid-sizes";
import { BOT_NAME, MatchMaker, Opponent } from "../match-maker/match-maker";
import { TutorialScript } from "./tutorial-script";

// The rocks and trees of the script, in place of the drawn ones: each call to `generateForRound` is the next round.
export class ScriptedEnvironment extends EnvironmentGeneration {
	private round = 0;
	constructor(private script: TutorialScript) {
		super();
	}

	override generateForRound(grid: ArmyGrid, _growth: RoundGrowth) {
		const round = this.script.rounds[Math.min(this.round++, this.script.rounds.length - 1)];
		if (!round) return [];
		this.created = [
			...round.trees.map(([x, y]) => new Forest(new Cell({ x, y }))),
			...round.rocks.map(([x, y]) => new Rock(new Cell({ x, y }))),
		];
		for (const element of this.created) grid.setElement(element);
		return this.created;
	}
}

// The script's opponents. It asks no server and keeps nothing.
export class TutorialMatchMaker extends MatchMaker {
	constructor(private script: TutorialScript) {
		super();
	}

	async getOpponent(round: number): Promise<Opponent> {
		const scripted = this.script.rounds[Math.min(round, this.script.rounds.length) - 1];
		if (!scripted) throw new Error("The tutorial has no round");
		return { ...scripted.opponent(), playerName: BOT_NAME };
	}
}
