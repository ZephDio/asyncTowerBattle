export type PointerKind = "mouse" | "pen" | "touch";

// Whether a pointer is on screen to hold a piece under, decided from the pointer events themselves, never from the
// user agent. A mouse or a pen is there once it has been seen. A finger is there only while it touches the screen. Before
// any event, a device whose main input cannot hover (a phone) has none, and any other has one. A laptop with a touch
// screen switches with each event.
export class PointerPresence {
	private last: PointerKind | null = null;
	private fingerDown = false;

	constructor(private readonly primaryCannotHover: () => boolean) {}

	// A pointer event of `kind` was seen. `down` means the pointer is now pressed or in contact, `up` that it left.
	seen(kind: PointerKind, state: "down" | "move" | "up") {
		this.last = kind;
		if (kind === "touch") this.fingerDown = state !== "up";
		else this.fingerDown = false;
	}

	get present() {
		if (this.last === null) return !this.primaryCannotHover();
		if (this.last === "touch") return this.fingerDown;
		return true;
	}

	get lastKind() {
		return this.last;
	}
}

export const primaryCannotHover = () =>
	typeof window !== "undefined" &&
	typeof window.matchMedia === "function" &&
	window.matchMedia("(hover: none)").matches;
