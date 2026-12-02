import { Rarity, TRarity } from "../../../../../shared/traits/engine/rarity";
import { Derive, ImplementsTrait } from "@ddd-ts/traits";
import { HitBox } from "../../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../../shared/hitbox/shapes/rectangle";
import { THitbox } from "../../../../../shared/traits/engine/core/THitbox";
import { Cell, GridPosition } from "../../../../../shared/position";
import { DrawPriority, TImageDrawable } from "../../../../../shared/traits/render/image-drawable";
import { TShopBlueprint } from "../../../../../shared/traits/engine/shop-blueprint";
import { Science, TGrantsScience } from "../../../../../shared/traits/engine/science";
import { CAST_TIME, CasterDescription, TDescriptor } from "../../../../../shared/traits/render/huds/item-descriptor";
import { TotemResources } from "../../../../../renderer/resources/totem.resources";
import { TotemTag } from "../../../../../shared/traits/engine/tags/building/building-tags";
import { hasTag } from "../../../../../shared/traits/engine/tags/tagged";
import { TSynergy } from "../../../../../shared/traits/engine/synergy";
import { GridElement } from "../../../../../shared/traits/engine/core/grid-element";
import { PatternEffect } from "../../../../pattern-effect/pattern-effect";
import { STANDARD_CELL_SIZE } from "../../../../grid/tgrid";
import { TBaseStats } from "../../../../stats/base-stats";
import { castSpeedFromSeconds } from "../../../../../shared/seconds";
import { RatNest } from "../../recruit/implementation/rat-nest";

// sss
// sos
// sss
export class RatNestBlueprint extends Derive(
	TRarity(Rarity.Rare),
	TShopBlueprint(20, 10),
	TGrantsScience(Science.Plague),
	THitbox(
		new HitBox([
			[new Rectangle({ width: STANDARD_CELL_SIZE, height: STANDARD_CELL_SIZE }), new GridPosition({ x: 0, y: 0 })],
		]),
	),
	TDescriptor,
	TImageDrawable(TotemResources.ratNest.image, TotemResources.ratNest.size, DrawPriority.NormalGridElement),
	TSynergy,
	TotemTag,
	TBaseStats({
		health: NaN,
		castleDamage: NaN,
		projectileDamage: NaN,
		castSpeed: castSpeedFromSeconds(4),
		attackSpeed: NaN,
		speed: NaN,
		foodConsumption: NaN,
		foodConsumptionOnCast: NaN,
		summonTime: NaN,
	}),
) {
	// Food each cast removes from the enemy army.
	readonly removedFood = 5;
	// Food removed on top of it for each Food monument on its stars, counted at battle start.
	readonly removedFoodPerFoodMonument = 0.5;

	patternCondition = (gridElement: ImplementsTrait<typeof GridElement> | undefined) => {
		if (!gridElement) return false;
		return hasTag(gridElement, "Food");
	};

	override patternEffect = new PatternEffect(
		[
			new Cell({ x: -1, y: 1 }),
			new Cell({ x: 0, y: 1 }),
			new Cell({ x: 1, y: 1 }),
			new Cell({ x: -1, y: 0 }),
			new Cell({ x: 1, y: 0 }),
			new Cell({ x: -1, y: -1 }),
			new Cell({ x: 0, y: -1 }),
			new Cell({ x: 1, y: -1 }),
		],
		this.patternCondition.bind(this),
	);

	description = new CasterDescription(
		"Rat Nest",
		[
			`Every ${CAST_TIME} seconds :`,
			`remove ${this.removedFood} 🌽 from the enemy`,
			"",
			`▣ Food monument:`,
			`+${this.removedFoodPerFoodMonument} 🌽 removed`,
		],
		this,
	);

	toRecruit(cell: Cell) {
		return new RatNest(cell, this);
	}
}
