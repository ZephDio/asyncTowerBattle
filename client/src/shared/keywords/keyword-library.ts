// A keyword is something a description names with a symbol (an icon of the text font, see scripts/generate-icon-font.py)
// or, later, a word. Hovering it on a locked descriptor opens a small scroll with its title and lines.
export type Keyword = {
	id: string;
	title: string;
	lines: string[];
	// What stands for it in a description's text: the icons' emoji, matched with or without their variation selector.
	symbols?: string[];
	// Or a pattern for text that varies, such as a number; it must not be global or sticky.
	patterns?: RegExp[];
};

export type KeywordHit = { keyword: Keyword; start: number; end: number };

const VARIATION_SELECTOR = "️";

export class KeywordLibrary {
	private readonly byId = new Map<string, Keyword>();
	private readonly bySymbol = new Map<string, Keyword>();
	// Longest first, so a symbol never hides a longer one that starts with it.
	private symbols: string[] = [];
	private readonly patterns: { sticky: RegExp; keyword: Keyword }[] = [];

	define(keyword: Keyword): Keyword {
		if (this.byId.has(keyword.id)) throw new Error(`Keyword "${keyword.id}" is already defined`);
		this.byId.set(keyword.id, keyword);
		for (const symbol of keyword.symbols ?? []) {
			if (this.bySymbol.has(symbol)) throw new Error(`Symbol "${symbol}" already stands for a keyword`);
			this.bySymbol.set(symbol, keyword);
		}
		for (const pattern of keyword.patterns ?? []) {
			this.patterns.push({ sticky: new RegExp(pattern.source, "y"), keyword });
		}
		this.symbols = [...this.bySymbol.keys()].sort((a, b) => b.length - a.length);
		return keyword;
	}

	get(id: string): Keyword | undefined {
		return this.byId.get(id);
	}

	private matchPattern(text: string, index: number): KeywordHit | null {
		for (const { sticky, keyword } of this.patterns) {
			sticky.lastIndex = index;
			const match = sticky.exec(text);
			if (match && match[0].length > 0) return { keyword, start: index, end: index + match[0].length };
		}
		return null;
	}

	// The keywords named in a text, in order, with the range of the text each one covers.
	find(text: string): KeywordHit[] {
		const hits: KeywordHit[] = [];
		let index = 0;
		while (index < text.length) {
			const symbol = this.symbols.find((candidate) => text.startsWith(candidate, index));
			const keyword = symbol ? this.bySymbol.get(symbol) : undefined;
			if (!symbol || !keyword) {
				const matched = this.matchPattern(text, index);
				if (matched) {
					hits.push(matched);
					index = matched.end;
				} else index++;
				continue;
			}
			let end = index + symbol.length;
			if (text.startsWith(VARIATION_SELECTOR, end)) end += VARIATION_SELECTOR.length;
			hits.push({ keyword, start: index, end });
			index = end;
		}
		return hits;
	}
}

export const keywords = new KeywordLibrary();
