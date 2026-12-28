// Loaded first: the tower modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../../engine/match-maker/board-serializer";
import { MortarBlueprint } from "../../../../engine/constructs/tower/blueprint/implementation/mortar-blueprint";
import { StunTrapBlueprint } from "../../../../engine/trap/blueprint/implementation/stun-trap-blueprint";
import { DescriptionHud } from "./item-descriptor";

describe("DescriptionHud.getScrollRows", () => {
	it("keeps the standard size for a short description", () => {
		const hud = new DescriptionHud(new StunTrapBlueprint({}));
		expect(hud.getScrollRows(195, 1)).toBe(195);
	});

	it("grows when the lines do not fit the standard size, and by more when the text is drawn larger than the scroll's art pixel", () => {
		const hud = new DescriptionHud(new MortarBlueprint({}));
		const grown = hud.getScrollRows(100, 1);
		expect(grown).toBeGreaterThan(100);
		expect(hud.getScrollRows(100, 1.2)).toBeGreaterThan(grown);
	});
});
