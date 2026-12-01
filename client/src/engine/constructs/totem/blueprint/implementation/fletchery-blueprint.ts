import { Rarity, TRarity } from "../../../../../shared/traits/engine/rarity";
import { Derive, ImplementsTrait } from "@ddd-ts/traits";
import { TShopBlueprint } from "../../../../../shared/traits/engine/shop-blueprint";
import { THitbox } from "../../../../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../../shared/hitbox/shapes/rectangle";
import { Cell, GridPosition } from "../../../../../shared/position";
import { Description, TDescriptor } from "../../../../../shared/traits/render/huds/item-descriptor";
import { DrawPriority, TImageDrawable } from "../../../../../shared/traits/render/image-drawable";
import { STANDARD_CELL_SIZE } from "../../../../grid/tgrid";
import { TotemTag } from "../../../../../shared/traits/engine/tags/building/building-tags";
import { hasTag } from "../../../../../shared/traits/engine/tags/tagged";
import { TSynergy } from "../../../../../shared/traits/engine/synergy";
import { GridElement } from "../../../../../shared/traits/engine/core/grid-element";
import { PatternEffect } from "../../../../pattern-effect/pattern-effect";
import { TotemResources } from "../../../../../renderer/resources/totem.resources";
import { Science, TRequiresScience } from "../../../../../shared/traits/engine/science";
import { Fletchery } from "../../recruit/implementation/fletchery";

// os
export class FletcheryBlueprint extends Derive(
	TRarity(Rarity.Rare),
	TShopBlueprint(20, 10),
	TRequiresScience(Science.Elf),
	THitbox(
		new HitBox([
			[new Rectangle({ width: STANDARD_CELL_SIZE, height: STANDARD_CELL_SIZE }), new GridPosition({ x: 0, y: 0 })],
		]),
	),
	TDescriptor,
	TImageDrawable(TotemResources.fletchery.image, TotemResources.fletchery.size, DrawPriority.NormalGridElement),
	TSynergy,
	TotemTag,
) {
	// Flat damage added at battle start to the projectiles of the army's units (not its towers).
	readonly projectileDamage = 1;
	// Cast speed percent the tower on its star gains at battle start.
	readonly towerCastSpeedPercent = 10;

	patternCondition = (gridElement: ImplementsTrait<typeof GridElement> | undefined) => {
		if (!gridElement) return false;
		return hasTag(gridElement, "Tower");
	};

	override patternEffect = new PatternEffect([new Cell({ x: 1, y: 0 })], this.patternCondition.bind(this));

	description = new Description("Fletchery", [
		"Start of battle:",
		`units' projectiles deal +${this.projectileDamage} ⚔️`,
		"",
		`▣ tower: +${this.towerCastSpeedPercent}% 💠`,
	]);

	toRecruit(cell: Cell) {
		return new Fletchery(cell, this);
	}
}
