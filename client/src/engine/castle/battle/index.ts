import { Cast, Caster } from "../../../shared/traits/engine/cast";
import { ImplementsTrait, Subtrait } from "@ddd-ts/traits";
import { HTHitbox } from "../../../shared/traits/engine/core/THitbox";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { HTDescriptor } from "../../../shared/traits/render/huds/item-descriptor";
import { GridElement } from "../../../shared/traits/engine/core/grid-element";
import { HTImageDrawable } from "../../../shared/traits/render/image-drawable";
import { GridPosition } from "../../../shared/position";
import { BattleArmyHooks } from "../../army/battle/battle-army";
import { HTTag } from "../../../shared/traits/engine/tags/tagged";
import { HTRarity } from "../../../shared/traits/engine/rarity";
import { HTGrantsScience } from "../../../shared/traits/engine/science";

export type AnyBattleCastle = ImplementsTrait<typeof TBattleCastle>;

export const TBattleCastle = Subtrait(
	[HTHitbox, TRenderable, HTImageDrawable, GridElement, Caster, HTDescriptor, HTTag, HTRarity, HTGrantsScience],
	(base) => {
		abstract class TBattleCastle extends base {
			abstract override position: GridPosition;
			// Where the enemy units strike: this castle's door on the board.
			abstract doorPosition: GridPosition;
			// Where the units of this castle's army spawn and enter the opponent's board, above (or, mirrored, below) the door.
			abstract spawnPosition: GridPosition;
			abstract produceFood(): void;
			public hooks: BattleArmyHooks;
			initHooks(hooks: BattleArmyHooks) {
				this.hooks = hooks;
			}

			casts() {
				this.castInProgress = new Cast(
					this,
					this.onCastResolve.bind(this),
					this.hooks.getDefaultUnit().stats.summonTime,
				);
			}

			isAlive() {
				return this.stats.health > 0;
			}

			tick() {
				this.produceFood();
				this.tickCast();
			}

			// Logs the health actually lost, so the blow that kills counts only what was left.
			override takeHit(hitDamage: number) {
				const before = this.stats.health;
				super.takeHit(hitDamage);
				this.hooks.log("castleDamage", before - Math.max(this.stats.health, 0));
			}

			takeDamage(damageAmount: number) {
				this.stats.takeDamage(damageAmount);
			}

			onCastResolve() {
				this.hooks.addUnits(
					this.hooks.getDefaultUnit().toBattle(this.spawnPosition.clone(), this.hooks.getEnemyPath(), this.hooks),
					this,
				);
				this.finishCast(true);
			}
		}
		return TBattleCastle;
	},
);
