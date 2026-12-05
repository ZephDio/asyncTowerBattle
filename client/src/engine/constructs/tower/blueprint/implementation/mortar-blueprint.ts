import { Rarity, TRarity } from "../../../../../shared/traits/engine/rarity";
import { Derive, ImplementsTrait } from "@ddd-ts/traits";
import { TShopBlueprint } from "../../../../../shared/traits/engine/shop-blueprint";
import { HitBox } from "../../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../../shared/hitbox/shapes/rectangle";
import { THitbox } from "../../../../../shared/traits/engine/core/THitbox";
import { Cell, GridPosition } from "../../../../../shared/position";
import { DrawPriority, TImageDrawable } from "../../../../../shared/traits/render/image-drawable";
import { TDescriptor, TowerDescription } from "../../../../../shared/traits/render/huds/item-descriptor";
import { TBaseStats } from "../../../../stats/base-stats";
import { castSpeedFromSeconds } from "../../../../../shared/seconds";
import { TowerResources } from "../../../../../renderer/resources/tower.resources";
import { TowerTag } from "../../../../../shared/traits/engine/tags/building/building-tags";
import { TTargeting } from "../../../../../shared/traits/engine/targeting";
import { STANDARD_CELL_SIZE } from "../../../../grid/tgrid";
import { TargetZone } from "../../../../target-zone/target-zone";
import { TSynergy } from "../../../../../shared/traits/engine/synergy";
import { PatternEffect } from "../../../../pattern-effect/pattern-effect";
import { GridElement } from "../../../../../shared/traits/engine/core/grid-element";
import { Mortar } from "../../recruit/implementation/mortar";

const cellRectangle = () => new Rectangle({ width: STANDARD_CELL_SIZE, height: STANDARD_CELL_SIZE });

// xssx
// soos
// xddx
// Two cells side by side (o) with a star (s) on each side and above, and a target cell (d) under each. The anchor is
// the left cell.
export class MortarBlueprint extends Derive(
	TRarity(Rarity.Rare),
	TShopBlueprint(15, 8),
	// One square per cell, relative to the anchor cell (the left one)
	THitbox(
		new HitBox([
			[cellRectangle(), new GridPosition({ x: 0, y: 0 })],
			[cellRectangle(), new GridPosition({ x: STANDARD_CELL_SIZE, y: 0 })],
		]),
	),
	TDescriptor,
	TImageDrawable(TowerResources.mortar.image, TowerResources.mortar.size, DrawPriority.NormalGridElement),
	TBaseStats({
		health: NaN,
		castleDamage: NaN,
		projectileDamage: 7,
		attackSpeed: NaN,
		castSpeed: castSpeedFromSeconds(2),
		speed: NaN,
		foodConsumption: NaN,
		foodConsumptionOnCast: 3.5,
		summonTime: NaN,
	}),
	TSynergy,
	TowerTag,
	TTargeting,
) {
	// A shell that hits at least this many units gives the army a tower cast speed stack.
	readonly unitsForBuff = 4;

	// The percent of cast speed it gains for each of its stars with nothing on it, counted at battle start.
	readonly castSpeedPercentPerEmptyStar = 5;

	// A star lights when nothing is on it. The pattern asks about the empty cells of the grid too (onEmptyCells), and
	// never about the ones out of it.
	patternCondition = (gridElement: ImplementsTrait<typeof GridElement> | undefined) => gridElement === undefined;

	// The two cells above the tower, and the cell on each side of it
	override patternEffect: PatternEffect = new PatternEffect(
		[new Cell({ x: 0, y: 1 }), new Cell({ x: 1, y: 1 }), new Cell({ x: -1, y: 0 }), new Cell({ x: 2, y: 0 })],
		this.patternCondition.bind(this),
		true,
	);

	// The cells under the tower, where the shell is aimed
	override targetZone = new TargetZone([new Cell({ x: 0, y: -1 }), new Cell({ x: 1, y: -1 })]);

	description = new TowerDescription(
		"Mortar",
		[
			"When an enemy is in",
			"its target zone, fires",
			"a shell that explodes,",
			"hitting every unit",
			"in its area",
			"",
			`Hits ${this.unitsForBuff} units or more :`,
			"gain 1 🔮",
			"",
			`Each empty ▣ : +${this.castSpeedPercentPerEmptyStar}% 💠`,
		],
		this,
	);

	toRecruit(cell: Cell) {
		return new Mortar(cell, this);
	}
}
