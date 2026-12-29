import { CanvasRenderer, PercentToReal } from "../renderer/implementation/canvas-renderer";
import { ScreenPosition } from "../shared/position";
import { InputToIntent } from "./input-to-intent-translator";
import { PointerKind, PointerPresence, primaryCannotHover } from "./pointer-presence";
import { LONG_PRESS_MS, TouchGesture } from "./touch-gesture";
import { HELD_REST_POSITION, heldPosition } from "../engine/shop/holder/rest-spot";

// "cancel" is the browser taking a gesture away (a call, a system swipe): whatever the player holds goes back.
export type MouseEventType = "down" | "up" | "move" | "right-click" | "cancel";

// A piece dragged by a finger is drawn this far above it (a share of the canvas height), so the finger does not hide it.
export const TOUCH_LIFT = 0.04;
// The browser sends the mouse events of a touch after it ends. They are the touch again and are ignored this long.
const EMULATED_MOUSE_MS = 700;
// Where a move that clears the hover goes: off the game.
const OFF_SCREEN = { x: -10000, y: -10000 };

type TouchState = { id: number; gesture: TouchGesture; consumed: boolean; timer?: ReturnType<typeof setTimeout> };

// The keys that lock the descriptor on screen, besides the middle mouse button.
const LOCK_KEYS = ["Space", "AltLeft", "AltRight"];

export class MouseEventHandler {
	// Whether the left button went down inside the game area and is still held.
	private pressing = false;
	private readonly listeners = new AbortController();
	private readonly presence = new PointerPresence(primaryCannotHover);
	// Only the first finger plays; the others are ignored until it leaves.
	private touch: TouchState | null = null;
	private lastTouchAt = Number.NEGATIVE_INFINITY;

	constructor(
		private readonly renderer: CanvasRenderer,
		private readonly inputToIntentTranslator: InputToIntent,
	) {
		// Presses start a gesture only inside the game area, so clicks on the side menu or the login screen stay out of
		// the game. Moves and releases are read on the whole window, so a drag keeps going when the cursor leaves the
		// canvas, but only reach the game during such a drag or, for moves, over the game area itself: an element
		// covering the canvas, such as the login screen, takes them.
		const { signal } = this.listeners;
		this.listenToTouch(signal);
		renderer.container.addEventListener(
			"mousedown",
			(event) => {
				if (this.isEmulated()) return;
				if (event.button === 1) {
					event.preventDefault();
					this.inputToIntentTranslator.lockDescription();
					return;
				}
				if (event.button === 2) return;
				this.pressing = true;
				this.onMouseEvent(event, "down");
			},
			{ signal },
		);

		window.addEventListener(
			"mouseup",
			(event) => {
				if (this.isEmulated() || event.button === 2 || !this.pressing) return;
				this.pressing = false;
				this.onMouseEvent(event, "up");
			},
			{ signal },
		);
		window.addEventListener(
			"mousemove",
			(event) => {
				if (this.isEmulated()) return;
				if (this.pressing || this.isOverGame(event)) this.onMouseEvent(event, "move");
			},
			{ signal },
		);
		window.addEventListener(
			"keydown",
			(event) => {
				if (event.repeat || !LOCK_KEYS.includes(event.code) || this.isTyping(event)) return;
				if (this.inputToIntentTranslator.lockDescription()) event.preventDefault();
			},
			{ signal },
		);
		renderer.container.addEventListener(
			"contextmenu",
			(event) => {
				event.preventDefault();
				// A long press opens it on a phone: the long press is read from the touch itself.
				if (this.isEmulated() || (event as PointerEvent).pointerType === "touch") return;
				this.onMouseEvent(event, "right-click");
			},
			{ signal },
		);
	}

	dispose() {
		this.listeners.abort();
		clearTimeout(this.touch?.timer);
	}

	private isActive(touch: TouchState) {
		return this.touch === touch;
	}

	private isEmulated() {
		return performance.now() - this.lastTouchAt < EMULATED_MOUSE_MS;
	}

	private listenToTouch(signal: AbortSignal) {
		const { container } = this.renderer;
		// Which pointer is on screen, from every pointer event of any kind, before the game reads them.
		for (const [name, state] of [
			["pointerdown", "down"],
			["pointermove", "move"],
			["pointerup", "up"],
			["pointercancel", "up"],
		] as const) {
			window.addEventListener(
				name,
				(event) => {
					const kind = event.pointerType as PointerKind;
					if (kind !== "mouse" && kind !== "pen" && kind !== "touch") return;
					if (kind === "touch") {
						this.lastTouchAt = performance.now();
						if (!event.isPrimary) return;
					}
					this.presence.seen(kind, state);
				},
				{ capture: true, signal },
			);
		}
		container.addEventListener(
			"pointerdown",
			(event) => {
				if (event.pointerType !== "touch" || !event.isPrimary || this.touch) return;
				event.preventDefault();
				container.setPointerCapture(event.pointerId);
				const point = { x: event.clientX, y: event.clientY };
				const gesture = new TouchGesture(point.x, point.y, performance.now());
				const touch: TouchState = { id: event.pointerId, gesture, consumed: false };
				this.touch = touch;
				const holding = this.inputToIntentTranslator.isHolding();
				this.emit(point, "move");
				this.emit(point, "down");
				// Nothing in hand: a long press that stays still is the right click, on the piece the touch just grabbed.
				if (!holding) {
					touch.timer = setTimeout(() => {
						if (!this.isActive(touch) || gesture.dragging) return;
						touch.consumed = true;
						this.emit(point, "cancel");
						this.emit(point, "right-click");
					}, LONG_PRESS_MS);
				}
			},
			{ signal },
		);
		container.addEventListener(
			"pointermove",
			(event) => {
				const touch = this.touch;
				if (event.pointerType !== "touch" || !touch || event.pointerId !== touch.id || touch.consumed) return;
				const point = { x: event.clientX, y: event.clientY };
				if (touch.gesture.move(point.x, point.y)) {
					clearTimeout(touch.timer);
					this.emit(this.lifted(point), "move");
				}
			},
			{ signal },
		);
		container.addEventListener(
			"pointerup",
			(event) => {
				const touch = this.touch;
				if (event.pointerType !== "touch" || !touch || event.pointerId !== touch.id) return;
				clearTimeout(touch.timer);
				if (touch.consumed) {
					this.touch = null;
					return this.settle();
				}
				const point = { x: event.clientX, y: event.clientY };
				touch.gesture.move(point.x, point.y);
				// Released where the piece is drawn, so the gesture is still the current one for `lifted`.
				this.emit(this.lifted(point), "up");
				this.touch = null;
				// A tap leaves the hover under the finger, which is how a piece's descriptor is read; a drag leaves none.
				this.emit(touch.gesture.dragging ? OFF_SCREEN : point, "move");
			},
			{ signal },
		);
		container.addEventListener(
			"pointercancel",
			(event) => {
				const touch = this.touch;
				if (event.pointerType !== "touch" || !touch || event.pointerId !== touch.id) return;
				clearTimeout(touch.timer);
				this.touch = null;
				this.emit(OFF_SCREEN, "cancel");
				this.emit(OFF_SCREEN, "move");
			},
			{ signal },
		);
	}

	// A dragged piece is drawn above the finger, and what it lands on is read there too.
	private lifted(point: { x: number; y: number }) {
		if (!this.touch?.gesture.dragging || !this.inputToIntentTranslator.isHolding()) return point;
		return { x: point.x, y: point.y - this.renderer.pageSize().height * TOUCH_LIFT };
	}

	private emit(point: { x: number; y: number }, type: MouseEventType) {
		this.inputToIntentTranslator.handle(this.pixelPositionToRelative(point), type);
		this.settle();
	}

	// With no pointer on screen the piece in hand rests under the grid. By touch, the descriptor of what is in hand
	// stays up. A mouse is never touched by this.
	private settle() {
		if (this.presence.lastKind !== "touch") return;
		this.inputToIntentTranslator.holdForTouch(this.presence.present ? null : heldPosition(null, HELD_REST_POSITION));
	}

	private isTyping(event: KeyboardEvent) {
		const target = event.target;
		if (!(target instanceof HTMLElement)) return false;
		return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
	}

	private isOverGame(event: MouseEvent) {
		return event.target instanceof Node && this.renderer.container.contains(event.target);
	}

	onMouseEvent(event: MouseEvent, type: MouseEventType) {
		const mousePosition = { x: event.x, y: event.y };
		const relativePosition = this.pixelPositionToRelative(mousePosition);
		this.inputToIntentTranslator.handle(relativePosition, type);
	}

	// onMouseMove(event: MouseEvent) {
	// 	const mousePosition = { x: event.x, y: event.y };
	// 	const relativePosition = this.pixelPositionToRelative(mousePosition);
	// 	this.inputToIntentTranslator.translateMouseMoveInput(relativePosition);
	// }

	// onClick(event: MouseEvent): void {
	// 	const mousePosition = { x: event.x, y: event.y };
	// 	const relativePosition = this.pixelPositionToRelative(mousePosition);
	// 	this.inputToIntentTranslator.translateClickInput(relativePosition);
	// }

	// onMouseUp(event: MouseEvent): any {
	// 	const mousePosition = { x: event.x, y: event.y };
	// 	const relativePosition = this.pixelPositionToRelative(mousePosition);
	// 	this.inputToIntentTranslator.translateMouseReleaseInput(relativePosition);
	// }

	pixelPositionToRelative(position: { x: number; y: number }) {
		const origin = this.renderer.pageOrigin();
		const { width, height } = this.renderer.pageSize();
		const pixelPosition = {
			x: position.x - origin.x,
			y: position.y - origin.y,
		};
		const relativePosition = PercentToReal({
			x: pixelPosition.x / (width / 100),
			y: 100 - pixelPosition.y / (height / 100),
		});
		// const shape = new HitShape("ellipse", { width: 5, height: 5 });
		return new ScreenPosition(relativePosition);
	}
}
