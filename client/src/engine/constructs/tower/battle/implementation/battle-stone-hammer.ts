import { Derive } from "@ddd-ts/traits";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell, GridPosition } from "../../../../../shared/position";
import { BattleTower } from "../battle-tower";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { BattleStartTrigger } from "../../../../../shared/traits/engine/battle-start";
import { AnyBattleUnit } from "../../../../units/battle/battle-unit";
import { StoneHammer } from "../../recruit/implementation/stone-hammer";
import { Stunned } from "../../../../stats/status/stunned";
import { frameToSeconds, secondsToFrame } from "../../../../../shared/seconds";
import { TSpriteAnimation } from "../../../../../shared/traits/render/sprite-animation";
import { TowerResources } from "../../../../../renderer/resources/tower.resources";
import { HammerSlam } from "../../../../area-effect/implementation/hammer-slam";

export class BattleStoneHammer extends Derive(BattleTower, BattleStartTrigger, TSpriteAnimation) {
	// Whether a mountain stands on one of its stars, checked once when the battle starts
	stuns = false;
	// Battle ticks since the last slam started, null while the hammers rest
	slamTicks = null as null | number;

	constructor(
		private readonly recruit: StoneHammer,
		hooks: BattleArmyHooks,
		public readonly position: GridPosition,
		public readonly cell: Cell,
		orientation: BoardOrientation,
	) {
		super({
			recruit,
			orientation,
			hooks,
			casterRecruit: recruit,
			battleStartRecruit: recruit,
			imageDrawable: recruit,
			maxHealth: recruit.stats.health,
			castleDamage: recruit.stats.castleDamage,
			projectileDamage: recruit.stats.projectileDamage,
			movementSpeed: recruit.stats.speed,
			castSpeed: recruit.stats.castSpeed,
			attackSpeed: recruit.stats.attackSpeed,
			foodCost: recruit.stats.foodConsumptionOnCast,
			onDeath: () => {},
			hitboxHolder: recruit,
			descriptor: recruit,
			tagHolder: recruit,
			rarityHolder: recruit,
		});
	}

	// Each stone shield of its army that blocks a hit, from the battle start on, makes the slam stronger
	private gainShieldBlockDamage() {
		this.stats.addFlat("projectileDamage", this.recruit.tower.damagePerShieldBlock);
	}

	onBattleStart(): void {
		this.hooks.onAlliedStoneShieldBlock(this.gainShieldBlockDamage.bind(this));
		const { patternEffect, patternCondition } = this.recruit.tower;
		const stars = this.hooks.gridHooks.getRelativeNeighborsInArmy(
			this.cell,
			patternEffect.getRelativeCells(this.orientation),
		);
		this.stuns = stars.some((star) => patternCondition(star));
	}

	private isEnemyInTargetZone(enemyUnit: AnyBattleUnit) {
		return enemyUnit.isAlive() && this.isInTargetZone(this.hooks.gridHooks.getCell(enemyUnit.position));
	}

	// Every living enemy unit in the target zone. The search keeps none as its target: the criteria collects them.
	enemiesInTargetZone() {
		const found: AnyBattleUnit[] = [];
		this.hooks.searchTarget(this.position, (enemyUnit) => {
			if (this.isEnemyInTargetZone(enemyUnit)) found.push(enemyUnit);
			return false;
		});
		return found;
	}

	override tick() {
		super.tick();
		if (this.slamTicks === null) return;
		this.slamTicks++;
		// The slam lasts under a third of a second: past a second, the hammers are surely back at rest
		if (this.slamTicks > secondsToFrame(1)) this.slamTicks = null;
	}

	// The slam's frames while it plays, on the battle clock so it follows the battle's speed; the still image otherwise
	getSpriteFrame() {
		if (this.slamTicks === null) return null;
		const sheet = TowerResources.stoneHammerSheet;
		const elapsed = frameToSeconds(this.slamTicks) * 1000;
		const duration = sheet.tagDuration("slam");
		if (duration === null || elapsed >= duration) return null;
		const frame = sheet.frameAt("slam", elapsed);
		return frame ? { image: sheet.image, frame } : null;
	}

	private slam(enemies: AnyBattleUnit[]) {
		this.slamTicks = 0;
		for (const enemy of enemies) {
			enemy.takeHit(this.stats.projectileDamage);
			if (this.stuns) {
				const stun = new Stunned({});
				stun.duration = secondsToFrame(this.recruit.tower.stunSeconds);
				enemy.addCondition(stun);
			}
		}
		const [target] = this.targetZone.getRelativeCells(this.orientation);
		if (!target) return;
		const slamPosition = this.hooks.gridHooks.getRealPosition(target.add(this.cell));
		this.hooks.addAreaEffect(new HammerSlam(slamPosition, this.hooks), this);
	}

	// Waits, with the cast ready, until an enemy walks between the pillars, then slams every enemy there
	onCastResolve(): void {
		const enemies = this.enemiesInTargetZone();
		if (enemies.length === 0) return;
		const sucess = this.hooks.alliedFoodHooks.consumeFood(this.stats.foodCost);
		if (sucess) this.slam(enemies);
		this.finishCast(sucess);
	}
}
