import { TCrowCageShape, crowCageImage } from "../../crow-cage-shape";
import { Derive } from "@ddd-ts/traits";
import { Cell, GridPosition } from "../../../../shared/position";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { CrowCage } from "../../recruit/implementation/crow-cage";
import { TCollider } from "../../../../shared/traits/engine/core/TCollider";
import { HTHitbox } from "../../../../shared/traits/engine/core/THitbox";
import { GridElement } from "../../../../shared/traits/engine/core/grid-element";
import { TRenderable } from "../../../../shared/traits/render/renderable";
import { HTImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { HTTag } from "../../../../shared/traits/engine/tags/tagged";
import { HTRarity } from "../../../../shared/traits/engine/rarity";
import { secondsToFrame } from "../../../../shared/seconds";
import { Caged } from "../../../stats/status/caged";
import type { AnyBattleUnit } from "../../../units/battle/battle-unit";

const CAGED_SIZE = 0.5;

export class BattleCrowCage extends Derive(
	TCollider,
	HTHitbox,
	GridElement,
	TRenderable,
	HTImageDrawable,
	TCrowCageShape,
	HTTag,
	HTRarity,
) {
	// The unit it holds, until that unit dies.
	prisoner: AnyBattleUnit | null = null;
	// Ticks left before it takes another unit, once its prisoner has died.
	rearm = 0;
	readonly rearmDelay = secondsToFrame(1);

	constructor(
		trap: CrowCage,
		public cell: Cell,
		public position: GridPosition,
		private hooks: BattleArmyHooks,
	) {
		super({ imageDrawable: trap, hitboxHolder: trap, tagHolder: trap, rarityHolder: trap });
	}

	// The first unit walking in is caged: it can't move or eat and nothing but its hunger hurts it (see Caged). The cage
	// opens a second after the unit dies, or is killed some other way (a sacrifice, for example), and takes the next one.
	tick() {
		if (this.prisoner) {
			if (this.prisoner.isAlive()) return;
			this.prisoner = null;
			this.rearm = this.rearmDelay;
		}
		if (this.rearm > 0) {
			this.rearm--;
			return;
		}
		const [unit] = this.hooks.searchEnemyInArea(this.position, this.hitbox);
		if (!unit) return;
		unit.addCondition(new Caged({}));
		// Put in the hanging cage, shrunk to fit it: the trap is drawn over the units, so the bars cover it.
		const { cage } = crowCageImage(this.pathConnections);
		unit.setSize(CAGED_SIZE);
		unit.move(new GridPosition({ x: this.position.x + cage.x, y: this.position.y + cage.y }));
		this.prisoner = unit;
	}
}
