// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { Cell } from "../../shared/position";
import { CrowCageResources } from "../../renderer/resources/path.resources";
import { crowCageImage } from "./crow-cage-shape";

const up = new Cell({ x: 0, y: 1 });
const down = new Cell({ x: 0, y: -1 });
const left = new Cell({ x: -1, y: 0 });
const right = new Cell({ x: 1, y: 0 });

describe("Crow Cage image", () => {
	it("stands its two poles beside a vertical path", () => {
		expect(crowCageImage([up, down])).toBe(CrowCageResources.vertical);
	});

	it("puts a horizontal path's gibbet in the bottom right corner, as the rising turns", () => {
		expect(crowCageImage([left, right])).toBe(CrowCageResources.turnRising);
	});

	it("puts the gibbet in the turn's free bottom corner", () => {
		expect(crowCageImage([up, right])).toBe(CrowCageResources.turnRising);
		expect(crowCageImage([left, down])).toBe(CrowCageResources.turnRising);
		expect(crowCageImage([up, left])).toBe(CrowCageResources.turnFalling);
		expect(crowCageImage([right, down])).toBe(CrowCageResources.turnFalling);
	});
});
