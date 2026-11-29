import { Battle } from "../battle/battle";
import { BattleRandomSeed } from "../battle/battle-random-seed";

// A finished battle shown again on its board, from any tick, behind its summary. Battles are deterministic, so the
// same armies and seed play exactly as the battle did. Its verdict and log are already known: the replay only runs
// the battle up to the tick it shows, keeps nothing it logs, and its end changes nothing.
export class BattleReplay {
	battle: Battle;

	constructor(private readonly played: Battle) {
		this.battle = this.restart();
	}

	get tick() {
		return this.battle.timer.clock;
	}

	// Shows the board at `tick`, waiting there with the speed at 0. Going forward runs the ticks in between at once;
	// going back starts the battle over, as a battle can't be run backwards.
	seek(tick: number) {
		if (tick < this.tick) {
			this.battle.stop();
			this.battle = this.restart();
		}
		this.battle.runUntil(tick);
		this.battle.stopSpeed();
	}

	stop() {
		this.battle.stop();
	}

	private restart() {
		const { played } = this;
		const battle = new Battle(
			played.alliedArmy,
			played.enemyArmy,
			new BattleRandomSeed(played.randomSeed.seed),
			() => {},
			played.setDescriptionHud,
			played.playerNames,
		);
		// The board is already in place, and the banners already stand where the intro slides them to.
		battle.animationOver = true;
		battle.start();
		return battle;
	}
}
