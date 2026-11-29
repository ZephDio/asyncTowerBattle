// Loaded first: the HUD modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { keyValues } from "./battle-log-hud";

describe("the key values of the y axis", () => {
	it.each([
		[32, [10, 20, 30]],
		[8, [2, 4, 6, 8]],
		[1, [1]],
		[400, [100, 200, 300, 400]],
		[27, [10, 20]],
	])("for a max of %s are %j", (max, values) => {
		expect(keyValues(max)).toEqual(values);
	});
});
