import { Rarity, TRarity } from "../../../../shared/traits/engine/rarity";
import { Derive } from "@ddd-ts/traits";
import { TShopBlueprint } from "../../../../shared/traits/engine/shop-blueprint";
import { THitbox } from "../../../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../shared/hitbox/shapes/rectangle";
import { Cell, GridPosition } from "../../../../shared/position";
import { TDrawable } from "../../../../shared/traits/render/drawable";
import { DrawPriority, TImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { TDescriptor, UnitDescription } from "../../../../shared/traits/render/huds/item-descriptor";
import { TBaseStats } from "../../../stats/base-stats";
import { PlagueDoctor } from "../../recruit/implementation/plague-doctor";
import { castSpeedFromSeconds, secondsToFrame } from "../../../../shared/seconds";
import { UnitResources } from "../../../../renderer/resources/unit.resources";
import { KinfolkTag } from "../../../../shared/traits/engine/tags/species/species-tag";
import { Science, TRequiresScience } from "../../../../shared/traits/engine/science";

export class PlagueDoctorBlueprint extends Derive(
	TRarity(Rarity.Epic),
	TRequiresScience(Science.Plague),
	TShopBlueprint(15, 12),
	THitbox(new HitBox([[new Rectangle({ width: 2, height: 2 }), new GridPosition({ x: 0, y: 0 })]])),
	TDrawable,
	TDescriptor,
	TImageDrawable(UnitResources.plagueDoctor.image, UnitResources.plagueDoctor.size, DrawPriority.NormalGridElement),
	TBaseStats({
		health: 20,
		speed: 2,
		attackSpeed: secondsToFrame(0.3),
		castSpeed: castSpeedFromSeconds(2),
		castleDamage: 1,
		projectileDamage: NaN,
		foodConsumptionOnCast: NaN,
		foodConsumption: 1.5,
		summonTime: secondsToFrame(2.6),
	}),
	KinfolkTag,
) {
	// The castle damage the unit gains, once, when the enemy army hits its first famine.
	readonly famineCastleDamage = 1;

	override description = new UnitDescription(
		"Plague Doctor",
		[
			"Every 2 seconds :",
			"a random enemy unit",
			"takes hunger damage",
			"",
			"Enemy famine:",
			`+${this.famineCastleDamage} 🗡️ once`,
		],
		this,
	);

	toRecruit(cell: Cell) {
		return new PlagueDoctor(cell, this);
	}
}
