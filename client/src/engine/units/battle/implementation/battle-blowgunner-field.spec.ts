// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { Battlefield } from "../../../battle/battlefield/battlefield";
import { LocalMatchMaker } from "../../../match-maker/local-match-maker";
import { BattlePoisonDart } from "../../../projectile/battle/implementation/battle-poison-dart";
import { UnitRecruitFixture } from "../../recruit/unit-fixtures";
import type { Army } from "../../../army/army";
import type { BattleArmy } from "../../../army/battle/battle-army";

const BATTLE_TICKS = 32 * 60;

const withBlowgunners = (army: Army) => {
	for (const barrack of army.barracks) {
		if ("setUnit" in barrack) barrack.setUnit(UnitRecruitFixture.blowgunner);
	}
	return army;
};

// The round 1 board on both sides, the Blowgunners in every barrack of one side: the darts that side fires, how many
// hit, and the vertical direction they fly in.
const battle = (side: "allied" | "enemy") => {
	const allied = LocalMatchMaker.board(1).army;
	const enemy = LocalMatchMaker.board(1).army;
	withBlowgunners(side === "allied" ? allied : enemy);
	let over = false;
	const field = new Battlefield(
		allied,
		enemy,
		() => {
			over = true;
		},
		() => 0.5,
		{ clock: 0 },
	);
	field.triggerBattleStartEffects();
	const army: BattleArmy = side === "allied" ? field.alliedArmy : field.enemyArmy;
	const hit = jest.spyOn(BattlePoisonDart.prototype, "hit");
	const darts = new Set<BattlePoisonDart>();
	for (let tick = 0; tick < BATTLE_TICKS && !over; tick++) {
		field.tick();
		for (const projectile of army.projectiles.keys()) {
			if (projectile instanceof BattlePoisonDart) darts.add(projectile);
		}
	}
	const hits = hit.mock.calls.length;
	hit.mockRestore();
	return { fired: darts.size, hits, directions: new Set([...darts].map((dart) => Math.sign(dart.vector.y))) };
};

describe("Blowgunner in a battle", () => {
	it("blows darts that hit enemy units", () => {
		const { fired, hits } = battle("allied");
		expect(fired).toBeGreaterThan(0);
		expect(hits).toBeGreaterThan(0);
	});

	it("plays the same on the opponent's board, its darts flying the other way", () => {
		const allied = battle("allied");
		const enemy = battle("enemy");
		expect(enemy.fired).toBe(allied.fired);
		expect(enemy.hits).toBe(allied.hits);
		expect(allied.directions.size).toBe(1);
		expect(enemy.directions.size).toBe(1);
		expect([...enemy.directions][0]).toBe(-[...allied.directions][0]!);
	});
});
