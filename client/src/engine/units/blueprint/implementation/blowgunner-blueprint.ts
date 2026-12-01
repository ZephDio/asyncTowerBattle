import { Rarity, TRarity } from "../../../../shared/traits/engine/rarity";
import { Derive } from "@ddd-ts/traits";
import { HitBox } from "../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../shared/hitbox/shapes/rectangle";
import { THitbox } from "../../../../shared/traits/engine/core/THitbox";
import { Cell, GridPosition } from "../../../../shared/position";
import { DrawPriority, TImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { TDrawable } from "../../../../shared/traits/render/drawable";
import { TShopBlueprint } from "../../../../shared/traits/engine/shop-blueprint";
import { TDescriptor, UnitDescription } from "../../../../shared/traits/render/huds/item-descriptor";
import { castSpeedFromSeconds, castSpeedToSecond, secondsToFrame } from "../../../../shared/seconds";
import { KinfolkTag } from "../../../../shared/traits/engine/tags/species/species-tag";
import { ForestTag } from "../../../../shared/traits/engine/tags/biome/biome-tags";
import { TBaseStats } from "../../../stats/base-stats";
import { UnitResources } from "../../../../renderer/resources/unit.resources";
import { Blowgunner } from "../../recruit/implementation/blowgunner";
import { PoisonDart } from "../../../projectile/blueprint/implementation/poison-dart";

export class BlowgunnerBlueprint extends Derive(
	TRarity(Rarity.Epic),
	TShopBlueprint(20, 6),
	THitbox(new HitBox([[new Rectangle({ width: 2, height: 2 }), new GridPosition({ x: 0, y: 0 })]])),
	TDrawable,
	TDescriptor,
	TImageDrawable(UnitResources.blowgunner.image, UnitResources.blowgunner.size, DrawPriority.NormalGridElement),
	TBaseStats({
		health: 20,
		speed: 3,
		castSpeed: castSpeedFromSeconds(2.2),
		attackSpeed: secondsToFrame(0.3),
		castleDamage: 1.8,
		projectileDamage: 2,
		foodConsumptionOnCast: NaN,
		foodConsumption: 3,
		summonTime: secondsToFrame(2),
	}),
	ForestTag,
	KinfolkTag,
) {
	// The seconds a dart's poison lasts on the unit it hits.
	readonly poisonSeconds = 1;

	override description = new UnitDescription(
		"Blowgunner",
		[
			`every ${castSpeedToSecond(this.stats.castSpeed)} seconds`,
			"blow a poison dart",
			`dealing ${this.stats.projectileDamage} damage`,
			`and poison for ${this.poisonSeconds}s`,
		],
		this,
	);

	toRecruit(cell: Cell) {
		return new Blowgunner(cell, this);
	}

	getProjectile() {
		return new PoisonDart();
	}
}
