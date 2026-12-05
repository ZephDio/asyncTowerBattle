import { ImplementsTrait, Subtrait, implementsTrait } from "@ddd-ts/traits";
import { HTHitbox } from "../../../../shared/traits/engine/core/THitbox";
import { TCasterHudRenderable } from "../../../../shared/traits/render/huds/caster-camembert-renderable";
import { Cast, Caster } from "../../../../shared/traits/engine/cast";
import { HTImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { GridElement } from "../../../../shared/traits/engine/core/grid-element";
import { HaveStats } from "../../../stats/stats";
import { Tower } from "../recruit/tower";
import {
	HTDescriptor,
	LiveLine,
	TLiveDescriptor,
	TowerLinesDescription,
	formatStat,
	liveStat,
} from "../../../../shared/traits/render/huds/item-descriptor";
import { castSpeedToSecond } from "../../../../shared/seconds";
import { TStatsRenderable } from "../../../../shared/traits/render/huds/stat-renderable";
import { HTTag } from "../../../../shared/traits/engine/tags/tagged";
import { HTRarity } from "../../../../shared/traits/engine/rarity";
import { BoardOrientation } from "../../../../shared/traits/engine/core/board-orientation";
import { TargetZone } from "../../../target-zone/target-zone";
import { Cell } from "../../../../shared/position";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { TSynergy } from "../../../../shared/traits/engine/synergy";

export type AnyBattleTower = ImplementsTrait<typeof BattleTower>;

export const BattleTower = Subtrait(
	[
		HTHitbox,
		TCasterHudRenderable,
		Caster,
		HTImageDrawable,
		TStatsRenderable,
		GridElement,
		HaveStats,
		HTDescriptor,
		TLiveDescriptor,
		HTTag,
		HTRarity,
	],
	(base, Props) => {
		abstract class BattleTower extends base {
			targetZone: TargetZone;
			readonly hooks: BattleArmyHooks;
			// The recruit's synergy, if it has one: where the battle tower's stars come from, to show them on hover.
			readonly recruitSynergy: ImplementsTrait<typeof TSynergy> | undefined;
			constructor(
				props: {
					orientation: BoardOrientation;
					recruit: ImplementsTrait<typeof Tower>;
					hooks: BattleArmyHooks;
				} & typeof Props,
			) {
				super(props);
				this.hooks = props.hooks;
				this.recruitSynergy = implementsTrait(props.recruit, TSynergy) ? props.recruit : undefined;
				this.orientation = props.orientation;
				this.gridShape = props.recruit.gridShape;
				this.targetZone = props.recruit.targetZone;
			}

			// Whether a battle cell, such as the one an enemy stands on, is one of the tower's target cells.
			isInTargetZone(cell: Cell | undefined) {
				if (!cell) return false;
				return this.targetZone
					.getRelativeCells(this.orientation)
					.some((relative) => relative.x + this.cell.x === cell.x && relative.y + this.cell.y === cell.y);
			}

			abstract onCastResolve(): void;

			tick() {
				this.stats.tick();
				this.tickCast();
			}

			isAlive() {
				return true;
			}

			liveLines(): Record<keyof TowerLinesDescription, LiveLine> {
				const { stats } = this;
				const castTime = stats.castSpeed > 0 ? `${castSpeedToSecond(stats.castSpeed)}s` : "stopped";
				return {
					"projectile damage": liveStat(
						formatStat(stats.projectileDamage),
						stats.projectileDamage,
						stats.base.projectileDamage,
					),
					"cast speed": liveStat(castTime, stats.castSpeed, stats.base.castSpeed),
					"food consumption": liveStat(formatStat(stats.foodCost), stats.foodCost, stats.base.foodCost, false),
				};
			}

			// Every tower ends its casts here, so a finished cast is a shot for all of them, new ones included.
			override finishCast(sucess: boolean = true) {
				if (sucess) this.hooks.log("towerShot");
				super.finishCast(sucess);
			}

			casts(): void {
				this.castInProgress = new Cast(this, this.onCastResolve.bind(this));
			}
		}
		return BattleTower;
	},
);
