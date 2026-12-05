import { Derive } from "@ddd-ts/traits";
import { Stats } from "../stats";
import { Status } from "../../../shared/traits/engine/status";

// A unit held by a Crow Cage: it can't move, eat, cast or be hurt by anything but its own hunger, and the enemy's towers,
// projectiles and area effects can't reach it (the battlefield's searches skip it). Only the cage lets it go, and it
// does when the unit is dead, so the status has no duration.
export class Caged extends Derive(Status) {
	key = "caged";
	clock = 0;
	duration = Infinity;
	stats: Stats;

	tick() {}

	stack() {}

	onRemove() {}
}
