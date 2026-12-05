import { Rarity, TRarity } from "../../../../shared/traits/engine/rarity";
import { Derive } from "@ddd-ts/traits";
import { Cell, GridPosition } from "../../../../shared/position";
import { CrowCage } from "../../recruit/implementation/crow-cage";
import { TShopBlueprint } from "../../../../shared/traits/engine/shop-blueprint";
import { DrawPriority, TImageDrawable } from "../../../../shared/traits/render/image-drawable";
import { THitbox } from "../../../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../../shared/hitbox/shapes/rectangle";
import { Description, TDescriptor } from "../../../../shared/traits/render/huds/item-descriptor";
import { CrowCageResources } from "../../../../renderer/resources/path.resources";
import { Science, TRequiresScience } from "../../../../shared/traits/engine/science";
import { TrapTag } from "../../../../shared/traits/engine/tags/building/building-tags";

// The first crossed science piece: the shop offers it only to an army that holds both the Plague and the Trap
// sciences, and both scrolls list it. It cages the first enemy unit it finds under it.
const CROW_CAGE_PRIORITY = DrawPriority.NormalGridElement + 0.1;

export class CrowCageBlueprint extends Derive(
	TRarity(Rarity.Rare),
	TShopBlueprint(15, 7),
	TRequiresScience(Science.Plague, Science.Trap),
	// Drawn just over the units, as its gallows stands at the front of its tile: a unit walking the path passes behind it,
	// and a caught one is drawn inside the cage.
	TImageDrawable(CrowCageResources.vertical.image, CrowCageResources.size, CROW_CAGE_PRIORITY),
	TDescriptor,
	TrapTag,
	THitbox(new HitBox([[new Rectangle({ width: 4.9, height: 4.9 }), new GridPosition({ x: 0, y: 0 })]])),
) {
	description = new Description("Crow Cage", [
		"Place it on a path tile.",
		"Cages the first enemy in:",
		"it can't move, eat or cast,",
		"only hunger hurts it",
		"Re-arms 1s after it dies",
	]);

	toRecruit(cell: Cell) {
		return new CrowCage(cell, this);
	}
}
