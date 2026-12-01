import { Derive } from "@ddd-ts/traits";
import { HTHitbox } from "../../../../shared/traits/engine/core/THitbox";
import { GridPosition } from "../../../../shared/position";
import { HTImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { AnyBattleUnit } from "../../../units/battle/battle-unit";
import { TRenderable } from "../../../../shared/traits/render/renderable";
import { Orientable } from "../../../../shared/traits/engine/core/orientable";
import { Physic } from "../../../../shared/physic";
import { PoisonDart } from "../../blueprint/implementation/poison-dart";
import { Poisoned } from "../../../area-effect/implementation/poison-ground";

// A dart flying straight along its vector, like the Elf's arrow: the first enemy unit it touches takes its damage
// and is poisoned for `poisonTicks`.
export class BattlePoisonDart extends Derive(TRenderable, HTHitbox, HTImageDrawable, Orientable) {
	speed: number;

	constructor(
		public projectile: PoisonDart,
		public position: GridPosition,
		public hooks: BattleArmyHooks,
		public damage: number,
		public poisonTicks: number,
		public vector: GridPosition,
	) {
		super({ hitboxHolder: projectile, imageDrawable: projectile });
		this.setOrientation(Physic.getTheta(this.position, this.position.add(this.vector)));
		this.speed = this.projectile.baseSpeed;
	}

	followPath(): void {
		this.move(Physic.getNextPosition(this.position, this.orientation, this.speed));
		const found = this.hooks.searchEnemyInArea(this.position, this.hitbox)[0];
		if (found) {
			this.hit(found);
			this.hooks.removeProjectile(this);
			return;
		}
		const { maxX, maxY } = this.hooks.gridHooks.getBoundaries();
		if (this.position.x < 0 || this.position.x > maxX || this.position.y < 0 || this.position.y > maxY) {
			this.hooks.removeProjectile(this);
		}
	}

	tick() {
		this.followPath();
	}

	hit(found: AnyBattleUnit) {
		found.takeHit(this.damage);
		found.addCondition(Poisoned.by(this.hooks, "refresh", this.poisonTicks));
	}

	move(newPosition: GridPosition) {
		this.position.x = newPosition.x;
		this.position.y = newPosition.y;
	}
}
