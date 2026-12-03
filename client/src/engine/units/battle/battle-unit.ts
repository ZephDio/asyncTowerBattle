import { ImplementsTrait, Subtrait } from "@ddd-ts/traits";
import { TCollider } from "../../../shared/traits/engine/core/TCollider";
import { HTHitbox } from "../../../shared/traits/engine/core/THitbox";
import { HTImageDrawable } from "../../../shared/traits/render/image-drawable";
import { TLifeBarRenderable } from "../../../shared/traits/render/huds/life-bar-renderable";
import { GridPosition } from "../../../shared/position";
import { TSizable } from "../../../shared/traits/engine/core/sizable";
import { BattleArmyHooks } from "../../army/battle/battle-army";
import { BattlePath } from "../../path/battle/battle-path";
import { PathFinder } from "../../battle/path-finder";
import { Action } from "../../../shared/action";
import { movementSpeedToDistancePerTick } from "../../../shared/seconds";
import {
	HTDescriptor,
	LiveLine,
	TLiveDescriptor,
	UnitLinesDescription,
	formatStat,
	liveStat,
} from "../../../shared/traits/render/huds/item-descriptor";
import { TStatsRenderable } from "../../../shared/traits/render/huds/stat-renderable";
import { HTTag } from "../../../shared/traits/engine/tags/tagged";
import { HTRarity } from "../../../shared/traits/engine/rarity";
import { TIdleAnimation } from "../../../shared/traits/render/idle-animation";

export const TBattleUnit = Subtrait(
	[
		TCollider,
		HTHitbox,
		HTImageDrawable,
		TSizable,
		TLifeBarRenderable,
		TStatsRenderable,
		HTDescriptor,
		TLiveDescriptor,
		HTTag,
		HTRarity,
		TIdleAnimation,
	],
	(base) => {
		abstract class IBattleUnit extends base {
			hunger = 0;
			clock: number = 0;
			abstract override position: GridPosition;
			abstract enemyPath: BattlePath;
			abstract hooks: BattleArmyHooks;

			abstract pathFinder: PathFinder;

			attackAction = null as null | Action;
			canMove() {
				return this.stats.canMove();
			}
			isAlive() {
				return this.stats.health > 0;
			}
			tick() {
				this.clock++;
				this.stats.tick();
				this.consumeFood();
				if (!this.pathFinder.isArrived) {
					this.followPath();
					return;
				}
				if (this.attackAction === null) {
					this.attackAction = new Action(this.stats.attackSpeed, () => {
						this.attackCastle();
						this.attackAction = null;
					});
					return;
				}
				this.attackAction.tick();
			}
			move(newPosition: GridPosition) {
				this.position.x = newPosition.x;
				this.position.y = newPosition.y;
			}

			// Scales the movement speed of this tick. A unit with its own gait (the Frog's hops) overrides it; the
			// scale must average 1 over the gait, so the movement speed stat stays the unit's average speed.
			movementMultiplier(): number {
				return 1;
			}

			followPath(): void {
				if (this.canMove() && !this.pathFinder.isArrived) {
					const newPosition = this.pathFinder.getNextPosition(
						this.position,
						movementSpeedToDistancePerTick(this.stats.movementSpeed) * this.movementMultiplier(),
					);
					this.move(newPosition);
				}
			}

			// Production time only matters before the unit exists, so it keeps its static value.
			liveLines(): Record<Exclude<keyof UnitLinesDescription, "production time">, LiveLine> {
				const { stats } = this;
				return {
					health: liveStat(
						`${formatStat(stats.health)}/${formatStat(stats.maxHealth)}`,
						stats.health,
						stats.base.maxHealth,
					),
					"castle damage": liveStat(formatStat(stats.castleDamage), stats.castleDamage, stats.base.castleDamage),
					"move speed": liveStat(formatStat(stats.movementSpeed), stats.movementSpeed, stats.base.movementSpeed),
					"food consumption": liveStat(formatStat(stats.foodCost), stats.foodCost, stats.base.foodCost, false),
				};
			}

			attackCastle() {
				const castle = this.enemyPath.alliedCastle;
				const before = castle.stats.health;
				castle.takeHit(this.stats.castleDamage);
				// The damage dealt is the health the castle lost: a shield absorbs a hit, and the killing blow counts what was left.
				this.hooks.log("castleDamage", before - Math.max(castle.stats.health, 0));
				this.hooks.notifyEnemyCastleHit();
				// Reaching the castle is not a death: the unit leaves the battle without its on-death effects.
				this.hooks.removeUnit(this, "castle");
			}

			consumeFood() {
				if (!(this.clock % 64 === 0)) return;
				// A caged unit can't eat: it starves, with the food it would have eaten left to the army.
				if (this.stats.isCaged) {
					this.starve();
					return;
				}
				const succes = this.hooks.alliedFoodHooks.consumeFood(this.stats.foodCost);
				if (succes) {
					this.stats.heal(1);
					return;
				}
				this.starve();
			}

			// Hunger grows by 2 each time the unit can't eat; the enemy's Reserve Granary raises the damage it deals.
			starve() {
				this.hunger += 2;
				const percent = this.hooks.alliedArmyBuffHooks.getHungerDamagePercent();
				this.stats.takeHungerDamage(this.hunger * (1 + percent / 100));
			}
		}
		return IBattleUnit;
	},
);

export type AnyBattleUnit = ImplementsTrait<typeof TBattleUnit>;
