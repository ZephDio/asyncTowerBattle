import { Rarity, TRarity } from "../../../../../shared/traits/engine/rarity";
import { Derive, ImplementsTrait } from "@ddd-ts/traits";
import { TShopBlueprint } from "../../../../../shared/traits/engine/shop-blueprint";
import { Science, TRequiresScience } from "../../../../../shared/traits/engine/science";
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
import { TSynergy } from "../../../../../shared/traits/engine/synergy";
import { PatternEffect } from "../../../../pattern-effect/pattern-effect";
import { GridElement } from "../../../../../shared/traits/engine/core/grid-element";
import { hasTag } from "../../../../../shared/traits/engine/tags/tagged";
import { TargetZone } from "../../../../target-zone/target-zone";
import { StoneHammer } from "../../recruit/implementation/stone-hammer";

const cellRectangle = () => new Rectangle({ width: STANDARD_CELL_SIZE, height: STANDARD_CELL_SIZE });

// sodos: two pillars (o) that don't touch, the hammer slamming the cell between them (d), a star (s) at each end.
// The anchor is the left pillar.
export class StoneHammerBlueprint extends Derive(
	TRarity(Rarity.Rare),
	TShopBlueprint(20, 6),
	TRequiresScience(Science.Dwarf),
	// One square per pillar, relative to the anchor cell (the left pillar)
	THitbox(
		new HitBox([
			[cellRectangle(), new GridPosition({ x: 0, y: 0 })],
			[cellRectangle(), new GridPosition({ x: 2 * STANDARD_CELL_SIZE, y: 0 })],
		]),
	),
	TDescriptor,
	TImageDrawable(TowerResources.stoneHammer.image, TowerResources.stoneHammer.size, DrawPriority.NormalGridElement),
	TBaseStats({
		health: NaN,
		castleDamage: NaN,
		projectileDamage: 20,
		attackSpeed: NaN,
		castSpeed: castSpeedFromSeconds(3.2),
		speed: NaN,
		foodConsumption: NaN,
		foodConsumptionOnCast: 6,
		summonTime: NaN,
	}),
	TSynergy,
	TowerTag,
	TTargeting,
) {
	readonly stunSeconds = 1;
	// The damage it gains each time a stone shield of its army blocks a hit
	readonly damagePerShieldBlock = 0.1;

	patternCondition = (gridElement: ImplementsTrait<typeof GridElement> | undefined) => {
		if (!gridElement) return false;
		return hasTag(gridElement, "Mountain");
	};

	// The stars are left of the left pillar and right of the right pillar
	override patternEffect: PatternEffect = new PatternEffect(
		[new Cell({ x: -1, y: 0 }), new Cell({ x: 3, y: 0 })],
		this.patternCondition.bind(this),
	);

	// The cell between the pillars, where the hammer falls
	override targetZone = new TargetZone([new Cell({ x: 1, y: 0 })]);

	description = new TowerDescription(
		"Stone Hammer",
		[
			"When a stone shield",
			`blocks a hit : +${this.damagePerShieldBlock} ⚔️`,
			"",
			"if a ▣ is a mountain :",
			`the slam stuns ${this.stunSeconds}s`,
		],
		this,
	);

	toRecruit(cell: Cell) {
		return new StoneHammer(cell, this);
	}
}
