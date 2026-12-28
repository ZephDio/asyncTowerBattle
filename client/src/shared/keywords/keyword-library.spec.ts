import { KeywordLibrary, keywords } from "./keyword-library";
import "./descriptor-keywords";

describe("KeywordLibrary", () => {
	it("finds the symbols of a text with their range, taking the variation selector along", () => {
		const library = new KeywordLibrary();
		const food = library.define({ id: "food", symbols: ["🌽"], title: "Food", lines: [] });
		const attack = library.define({ id: "attack", symbols: ["⚔"], title: "Attack", lines: [] });
		const hits = library.find("⚔️: 3🌽/2s");
		expect(hits).toEqual([
			{ keyword: attack, start: 0, end: 2 },
			{ keyword: food, start: 5, end: 7 },
		]);
	});

	it("prefers the longest symbol and refuses a symbol or an id twice", () => {
		const library = new KeywordLibrary();
		const long = library.define({ id: "long", symbols: ["ab"], title: "", lines: [] });
		library.define({ id: "short", symbols: ["a"], title: "", lines: [] });
		expect(library.find("ab")[0]?.keyword).toBe(long);
		expect(() => library.define({ id: "other", symbols: ["a"], title: "", lines: [] })).toThrow();
		expect(() => library.define({ id: "long", title: "", lines: [] })).toThrow();
	});

	it("knows the start of battle words", () => {
		expect(keywords.find("Start of battle:")).toHaveLength(1);
	});

	it("knows the periodic effect line, whatever its number", () => {
		for (const text of ["Every 4.5 seconds :", "Every 2 seconds :"]) {
			const [hit] = keywords.find(text);
			expect(hit?.keyword.id).toBe("every-seconds");
			expect(hit?.end).toBe(text.length);
		}
	});

	it("knows every icon of the descriptors' text", () => {
		for (const symbol of ["🌽", "⚔", "💠", "🗡", "💚", "🥾", "⏱", "🪙", "❤", "▣", "☆", "🖤", "👢", "💖", "🏹", "🔮"]) {
			expect(keywords.find(symbol)).toHaveLength(1);
		}
	});
});
