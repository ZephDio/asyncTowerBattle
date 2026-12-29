import { Subtrait } from "@ddd-ts/traits";
import { BasicBattleBarrack } from "./implementation/battle-basic-barrack";
import { VeterantBattleBarrack } from "./implementation/battle-veterant-barrack";
import { WaveBattleBarrack } from "./implementation/battle-wave-barrack";
import { RushBattleBarrack } from "./implementation/battle-rush-barrack";
import { HuntersAcademyBattleBarrack } from "./implementation/battle-hunters-academy";
import { TCollider } from "../../../../shared/traits/engine/core/TCollider";
import { HTHitbox } from "../../../../shared/traits/engine/core/THitbox";
import { Cast, Caster } from "../../../../shared/traits/engine/cast";
import { HTImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { TUnitPreviewHudRenderable } from "../../../../shared/traits/render/huds/unit-preview-enderable";
import { GridElement } from "../../../../shared/traits/engine/core/grid-element";
import { HaveStats } from "../../../stats/stats";
import { HTDescriptor, TLiveDescriptor } from "../../../../shared/traits/render/huds/item-descriptor";
import { AnyUnit } from "../../../units/recruit/unit";
import { TStatsRenderable } from "../../../../shared/traits/render/huds/stat-renderable";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { barrackLines } from "../barrack-lines";
import { AnyBarrack } from "../recruit/barrack";
import { TCasterHudRenderable } from "../../../../shared/traits/render/huds/caster-camembert-renderable";
import { topRightHud } from "../../../../shared/traits/render/huds/caster-hud-placement";
import { SpawnParticle } from "../../../area-effect/implementation/spawn-particle";
import { GridPosition } from "../../../../shared/position";
import { HTTag } from "../../../../shared/traits/engine/tags/tagged";
import { HTRarity } from "../../../../shared/traits/engine/rarity";

export type AnyBattleBarrack =
	| BasicBattleBarrack
	| WaveBattleBarrack
	| VeterantBattleBarrack
	| RushBattleBarrack
	| HuntersAcademyBattleBarrack;

export const BattleBarrack = Subtrait(
	[
		TCollider,
		HTHitbox,
		Caster,
		HTImageDrawable,
		TUnitPreviewHudRenderable,
		TStatsRenderable,
		GridElement,
		HaveStats,
		HTDescriptor,
		TLiveDescriptor,
		HTTag,
		HTRarity,
		TCasterHudRenderable,
	],
	(base) => {
		abstract class BattleBarrack extends base {
			abstract castCost: number;
			abstract onCastResolve(): void;
			abstract unitRecruit: AnyUnit | null;
			abstract hooks: BattleArmyHooks;
			abstract barrack: AnyBarrack;

			override casterHudPosition() {
				return topRightHud(this.gridShape, this.orientation);
			}

			// A spark from the barrack to the point its unit spawns at. Visual only.
			launchSpawnParticle(spawnPoint: GridPosition) {
				this.hooks.addAreaEffect(
					new SpawnParticle(
						this.gridShape.getCenterPosition(this.cell, this.orientation),
						spawnPoint.clone(),
						this.hooks,
					),
					this,
				);
			}

			tick() {
				super.tickCast();
			}

			get bondedUnit() {
				return this.unitRecruit ?? this.hooks.getDefaultUnit();
			}

			liveLines() {
				return barrackLines(this.bondedUnit, this.castSpeed, this.stats.base.castSpeed);
			}

			casts(): void {
				this.castInProgress = new Cast(this, this.onCastResolve.bind(this), this.bondedUnit.stats.summonTime);
			}
		}
		return BattleBarrack;
	},
);
