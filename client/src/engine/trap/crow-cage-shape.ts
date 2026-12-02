import { Subtrait } from "@ddd-ts/traits";
import { Cell } from "../../shared/position";
import { TImageVariant } from "../../shared/traits/render/image-variant";
import { CrowCageImage, CrowCageResources } from "../../renderer/resources/path.resources";
import { TPathConnections } from "../tile/path-shape";

// Draws the Crow Cage image matching the path under it, unturned: its poles must stay upright beside the path.
export const TCrowCageShape = Subtrait([TPathConnections, TImageVariant], (base) => {
	abstract class ICrowCageShape extends base {
		getImageVariant() {
			return { image: crowCageImage(this.pathConnections).image, theta: 0 };
		}
	}
	return ICrowCageShape;
});

// The design for the path's connections, with where its cage hangs.
export function crowCageImage(connections: Cell[]): CrowCageImage {
	const [a, b] = connections;
	if (!a || !b || (a.x === 0 && b.x === 0)) return CrowCageResources.vertical;
	// A path running left and right leaves both bottom corners free: it takes the gibbet of the rising turns.
	if (a.y === 0 && b.y === 0) return CrowCageResources.turnRising;
	// A turn: the gibbet stands in the bottom corner the path leaves free, bottom right when it joins up and right or
	// down and left, bottom left otherwise.
	const across = a.x !== 0 ? a : b;
	const along = a.x !== 0 ? b : a;
	return across.x === along.y ? CrowCageResources.turnRising : CrowCageResources.turnFalling;
}
