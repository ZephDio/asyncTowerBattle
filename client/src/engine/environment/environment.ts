import { Subtrait } from "@ddd-ts/traits";
import { TGCollider } from "../../shared/traits/engine/core/TGCollider";
import { THitbox } from "../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../shared/hitbox/hitboxe";
import { Rectangle } from "../../shared/hitbox/shapes/rectangle";
import { GridPosition } from "../../shared/position";
import type { BattleGrid } from "../grid/battle-grid";
import { TRenderable } from "../../shared/traits/render/renderable";
import type { Appearance } from "../../shared/traits/render/appearance";

export const TEnvironmentElement = Subtrait(
	[
		TGCollider,
		THitbox(new HitBox([[new Rectangle({ width: 4, height: 4 }), new GridPosition({ x: 0, y: 0 })]])),
		TRenderable,
	],
	(base) => {
		abstract class IEnvironmentElement extends base {
			// Set while the element grows onto the grid after a round change (see Appearance).
			appearance?: Appearance;

			// Copy of the element on the enemy half of the battle grid.
			abstract toEnemy(grid: BattleGrid): IEnvironmentElement;
		}

		return IEnvironmentElement;
	},
);
