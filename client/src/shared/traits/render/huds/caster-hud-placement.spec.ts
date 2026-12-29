// Loaded first: the engine modules run into the grid <-> render traits import cycle otherwise.
import "../../../../engine/match-maker/board-serializer";
import { Cell } from "../../../position";
import { STANDARD_CELL_SIZE } from "../../../../engine/grid/grid-scale";
import { GridShape } from "../../engine/core/grid-element";
import { BoardOrientation } from "../../engine/core/board-orientation";
import { TOWER_CASTER_HUD_OFFSET, topCenterHud, topRightHud } from "./caster-hud-placement";

const single = new GridShape();
const tall = new GridShape([new Cell({ x: 0, y: 0 }), new Cell({ x: 0, y: 1 })]);
const wide = new GridShape([new Cell({ x: 0, y: 0 }), new Cell({ x: 1, y: 0 })]);

describe("cast circle placement", () => {
	it("sits where the towers' does on a single cell", () => {
		expect(topCenterHud(single, BoardOrientation.Normal).y).toBeCloseTo(TOWER_CASTER_HUD_OFFSET.y);
		expect(topCenterHud(single, BoardOrientation.Normal).x).toBe(0);
	});

	it("rises with the height of the piece, on both sides of the board", () => {
		for (const orientation of [BoardOrientation.Normal, BoardOrientation.Mirrored]) {
			expect(topCenterHud(tall, orientation).y).toBeCloseTo(STANDARD_CELL_SIZE + 0.05);
		}
	});

	it("goes to the right corner of a barrack, beside the unit preview", () => {
		expect(topRightHud(wide, BoardOrientation.Normal).x).toBeCloseTo(STANDARD_CELL_SIZE);
		expect(topRightHud(single, BoardOrientation.Normal).x).toBeCloseTo(STANDARD_CELL_SIZE / 2);
	});
});
