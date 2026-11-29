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
import { castSpeedFromSeconds, secondsToFrame } from "../../../../shared/seconds";
import { KinfolkTag } from "../../../../shared/traits/engine/tags/species/species-tag";
import { ForestTag } from "../../../../shared/traits/engine/tags/biome/biome-tags";
import { Science, TRequiresScience } from "../../../../shared/traits/engine/science";
import { Ent } from "../../recruit/implementation/ent";
import { TBaseStats } from "../../../stats/base-stats";
import { UnitResources } from "../../../../renderer/resources/unit.resources";

export class EntBlueprint extends Derive(
	TRarity(Rarity.Epic),
	TShopBlueprint(15, 6),
	TRequiresScience(Science.Elf),
	THitbox(new HitBox([[new Rectangle({ width: 3, height: 3 }), new GridPosition({ x: 0, y: 0 })]])),
	TDrawable,
	TDescriptor,
	TImageDrawable(UnitResources.ent.image, UnitResources.ent.size, DrawPriority.NormalGridElement),
	TBaseStats({
		health: 30,
		speed: 2,
		castSpeed: castSpeedFromSeconds(6),
		attackSpeed: secondsToFrame(0.3),
		castleDamage: 3,
		projectileDamage: NaN,
		foodConsumptionOnCast: NaN,
		foodConsumption: 1.5,
		summonTime: secondsToFrame(5),
		range: NaN,
	}),
	ForestTag,
	KinfolkTag,
) {
	override description = new UnitDescription(
		"Ent",
		["Gains 3 max Health", "per Forest you own", "", "Throw a root that", "slow a building", "by 60% for 3s"],
		this,
	);
	toRecruit(cell: Cell) {
		return new Ent(cell, this);
	}
}
