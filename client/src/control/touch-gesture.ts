// A finger moving less than this many pixels is still, so a tap is not read as a drag.
export const TAP_SLOP_PX = 10;
// A finger kept still on the screen this long is a long press.
export const LONG_PRESS_MS = 450;

export type TouchGestureKind = "tap" | "long-press" | "drag";

// One finger's gesture from the touch down: still (a tap, or a long press once held long enough) until it moves past the
// slop, then a drag for good, so shaking back to the start does not turn it into a tap.
export class TouchGesture {
	private dragged = false;

	constructor(
		private readonly startX: number,
		private readonly startY: number,
		private readonly startedAt: number,
	) {}

	move(x: number, y: number) {
		if (Math.hypot(x - this.startX, y - this.startY) > TAP_SLOP_PX) this.dragged = true;
		return this.dragged;
	}

	get dragging() {
		return this.dragged;
	}

	kind(now: number): TouchGestureKind {
		if (this.dragged) return "drag";
		return now - this.startedAt >= LONG_PRESS_MS ? "long-press" : "tap";
	}
}
