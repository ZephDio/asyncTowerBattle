import { Rarity, TRarity } from "../../../../../shared/traits/engine/rarity";
import { Derive } from "@ddd-ts/traits";
import { TShopBlueprint } from "../../../../../shared/traits/engine/shop-blueprint";
import { Science, TRequiresScience } from "../../../../../shared/traits/engine/science";
import { THitbox } from "../../../../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../../shared/hitbox/shapes/rectangle";
import { Cell, GridPosition } from "../../../../../shared/position";
import { Description, TDescriptor } from "../../../../../shared/traits/render/huds/item-descriptor";
import { DrawPriority, TImageDrawable } from "../../../../../shared/traits/render/image-drawable";
import { STANDARD_CELL_SIZE } from "../../../../grid/tgrid";
import { FoodTag, TotemTag } from "../../../../../shared/traits/engine/tags/building/building-tags";
import { TotemResources } from "../../../../../renderer/resources/totem.resources";
import { ReserveGranary } from "../../recruit/implementation/reserve-granary";

const cellRectangle = () => new Rectangle({ width: STANDARD_CELL_SIZE, height: STANDARD_CELL_SIZE });

// ooo
export class ReserveGranaryBlueprint extends Derive(
	TRarity(Rarity.Legendary),
	TShopBlueprint(40, 5),
	TRequiresScience(Science.Plague),
	// One square per cell of the footprint, relative to the anchor cell (the left one)
	THitbox(
		new HitBox([
			[cellRectangle(), new GridPosition({ x: 0, y: 0 })],
			[cellRectangle(), new GridPosition({ x: STANDARD_CELL_SIZE, y: 0 })],
			[cellRectangle(), new GridPosition({ x: 2 * STANDARD_CELL_SIZE, y: 0 })],
		]),
	),
	TDescriptor,
	TImageDrawable(
		TotemResources.reserveGranary.image,
		TotemResources.reserveGranary.size,
		DrawPriority.NormalGridElement,
	),
	TotemTag,
	FoodTag,
) {
	// Percent added to the hunger damage the enemy units take, counted at battle start.
	readonly hungerDamagePercent = 30;

	// Buffs drawn at random (units' or towers', one stack each) when the enemy hits its first famine.
	readonly famineBuffs = 15;

	// Food gained by the army, and lost by the enemy, for each enemy unit that dies.
	readonly foodPerEnemyDeath = 1;

	description = new Description("Reserve Granary", [
		`Enemy hunger damage`,
		`+${this.hungerDamagePercent}%`,
		"",
		"When an enemy unit dies :",
		`gain ${this.foodPerEnemyDeath}🌽, the enemy`,
		`loses ${this.foodPerEnemyDeath}🌽`,
		"",
		"When the enemy first",
		"hits famine :",
		`gain ${this.famineBuffs} random`,
		"army buffs",
	]);

	toRecruit(cell: Cell) {
		return new ReserveGranary(cell, this);
	}
}
