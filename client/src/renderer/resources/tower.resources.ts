import { createImage } from "../../shared/image";
import { Size } from "../../shared/size";
import { SpriteSheet } from "../../shared/sprite-sheet";

export type ShapedResource = {
	size: Size;
	image: HTMLImageElement;
	shape: string;
};

export type Resource = {
	size: Size;
	image: HTMLImageElement;
};

export class TowerResources {
	// Visual of the windmill turret, which replaces the green tower (same stats, same "green" serialized key).
	static windmillTurret: ShapedResource = {
		size: {
			width: 5.2,
			height: 7.1,
		},
		image: createImage("/resources/towers/windmill-turret.png"),
		shape: "rectangle",
	};

	// A horizontal 2x1 piece: two cells wide, drawn taller than its footprint
	static blacksmithTower: ShapedResource = {
		size: { width: 9.8, height: (9.8 * 172) / 232 },
		image: createImage("/resources/towers/blacksmith-tower.png"),
		shape: "rectangle",
	};

	static blue: ShapedResource = {
		size: {
			width: 5,
			height: 8,
		},
		image: createImage("/resources/towers/blue.png"),
		shape: "ellipse",
	};

	static frost: ShapedResource = {
		size: {
			width: 5,
			height: 8,
		},
		image: createImage("/resources/towers/frost.png"),
		shape: "ellipse",
	};

	static witchHouse: ShapedResource = {
		size: {
			width: 4.71,
			height: 9.616,
		},
		image: createImage("/resources/towers/poison-tower.png"),
		shape: "rectangle",
	};

	// An L drawn over its 2x2 cell box, one 98px quadrant per cell, the bottom left one left empty
	static drill: ShapedResource = {
		size: {
			width: 9.8,
			height: 9.8,
		},
		image: createImage("/resources/towers/drill-tower.png"),
		shape: "rectangle",
	};

	// Two dwarf pillars raising their hammers over the free middle cell (sodos, 3 cells wide), 294x196, from
	// Two cells wide, 200x105 pixels, at the Powder Magazine's pixel size: scripts/generate-mortar.py
	static mortar: ShapedResource = {
		size: { width: 9.8, height: (9.8 * 105) / 200 },
		image: createImage("/resources/towers/mortar.png"),
		shape: "rectangle",
	};

	// scripts/generate-stone-hammer.py
	static stoneHammer: ShapedResource = {
		size: { width: 3 * 4.9, height: 2 * 4.9 },
		image: createImage("/resources/towers/stone-hammer.png"),
		shape: "rectangle",
	};
	// The still pose then the 3 frames of the slam, played when its cast resolves
	static stoneHammerSheet = SpriteSheet.fromJson(
		"/resources/towers/stone-hammer.sheet.png",
		"/resources/towers/stone-hammer.sheet.json",
	);

	// A one cell tree house, 106x133, its wide crown spanning the cell
	static forestCabin: ShapedResource = {
		size: { width: 5.1, height: (5.1 * 133) / 106 },
		image: createImage("/resources/towers/forest-cabin.png"),
		shape: "rectangle",
	};

	// A vertical 1x2 piece, one cell wide and two tall. The 90x196 sprite keeps its aspect ratio.
	static lighthouse: ShapedResource = {
		size: { width: 5.3, height: (5.3 * 196) / 90 },
		image: createImage("/resources/towers/magic-lighthouse.png"),
		shape: "rectangle",
	};

	static purple: ShapedResource = {
		size: {
			width: 5,
			height: 8,
		},
		image: createImage("/resources/towers/purple.png"),
		shape: "rectangle",
	};
}
