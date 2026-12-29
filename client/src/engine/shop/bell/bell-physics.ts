// The shop's bell: a pendulum hung from the sign's arm, with a clapper that swings on its own inside it and a rope
// hanging from its foot. No canvas here, so the motion can be tested. Positions are screen units (1% of the canvas
// width, y up), times are seconds.
//
// The bell is stepped at a fixed 60 Hz from the real time it is given, so it moves the same at any frame rate. It rings
// when its clapper hits the bell's wall hard enough (a swing of about 28 degrees) or when it is clicked. A ring is spent
// until the gesture is over: the pointer let go and the bell settled below REARM_ENERGY, so one hard swing is one ring.

export type Point = { x: number; y: number };

// An item of a list that is known to be long enough.
export const at = <T>(list: readonly T[], index: number) => list[index] as T;

export const STEP = 1 / 60;
const MAX_STEPS = 15;

// Pendulum: pulled to rest by a gravity-like term, slowed by damping, in rad/s and 1/s.
const BELL_FREQUENCY = 3.6;
const BELL_DAMPING = 1.2;
const MAX_ANGLE = 1.1;
// The clapper hangs from the same pivot, shorter, so it swings faster and lags behind the bell.
const CLAPPER_FREQUENCY = 5;
const CLAPPER_DAMPING = 1.5;
// How far the clapper can leave the bell's axis before it hits the wall, and how much of its speed it keeps.
export const CLAPPER_LIMIT = 0.35;
const CLAPPER_BOUNCE = 0.4;
// Slowest hit of the clapper on the wall that is a ring (rad/s).
export const RING_SPEED = 1.2;
// A swing rings when the clapper hits both walls, one after the other, within this long (seconds).
export const DOUBLE_HIT_WINDOW = 1.2;
// While the rope is held, the bell is pulled to the angle of the pointer like a spring.
const PULL_STIFFNESS = 70;
const PULL_DAMPING = 9;
const MAX_PULL = 0.85;
// A click pushes the bell sideways by this much (rad/s), at least MIN_PUSH of it, away from where it was hit.
const CLICK_PUSH = 2.6;
const MIN_PUSH = 0.45;

export const REARM_ENERGY = 0.25;
const REST_ENERGY = 0.002;
const REST_ROPE_SPEED = 0.0004;

// Geometry, from the pivot along the bell's axis.
export const BELL_TOP = 0.48;
export const BELL_LENGTH = 3.48;
export const BELL_TOP_HALF_WIDTH = 1.08;
export const BELL_BOTTOM_HALF_WIDTH = 2.28;
export const ROPE_LENGTH = 5;
const ROPE_SEGMENTS = 6;
const ROPE_GRAVITY = 40;
const ROPE_DRAG = 0.97;
const ROPE_PASSES = 8;
// How near a point has to be to the rope to grab it: wide enough for a finger.
export const GRAB_RADIUS = 2.2;

export class BellPhysics {
	angle = 0;
	velocity = 0;
	// The clapper's own angle from straight down, not relative to the bell.
	clapper = 0;
	clapperVelocity = 0;
	// The rope, from the bell's foot to its end, moved in place.
	readonly rope: Point[];
	private readonly ropePrevious: Point[];
	// Whether a ring has happened since someone last took it (see takeRing).
	justRang = false;
	rings = 0;
	// Strength of the last clapper hit, for the feedback.
	lastHit = 0;
	private armed = true;
	private clock = 0;
	// The wall the clapper hit last (-1 left, 1 right, 0 none) and when, for the double hit a swing needs.
	private hitSide = 0;
	private hitAt = 0;
	private resting = true;
	private target: Point | null = null;
	private leftover = 0;

	constructor(readonly pivot: Point) {
		this.rope = Array.from({ length: ROPE_SEGMENTS + 1 }, () => ({ x: 0, y: 0 }));
		this.ropePrevious = this.rope.map(() => ({ x: 0, y: 0 }));
		this.hang();
	}

	get isHeld() {
		return this.target !== null;
	}

	get isResting() {
		return this.resting;
	}

	// Spent: it rang and has not settled since.
	get isArmed() {
		return this.armed;
	}

	// Of the bell alone, per unit of inertia: its speed and how high it has swung. Rings are measured against it.
	get energy() {
		return 0.5 * this.velocity * this.velocity + BELL_FREQUENCY ** 2 * (1 - Math.cos(this.angle));
	}

	// Where the bell's foot is, along its axis, `distance` below the pivot.
	axisPoint(distance: number, angle = this.angle): Point {
		return { x: this.pivot.x + Math.sin(angle) * distance, y: this.pivot.y - Math.cos(angle) * distance };
	}

	get ropeEnd() {
		return at(this.rope, this.rope.length - 1);
	}

	// Takes the ring if there is one, once.
	takeRing() {
		const rang = this.justRang;
		this.justRang = false;
		return rang;
	}

	// Moves the bell along by `seconds` of real time, in fixed steps.
	advance(seconds: number) {
		if (this.resting) return;
		this.leftover += Math.min(seconds, MAX_STEPS * STEP);
		while (this.leftover >= STEP) {
			this.leftover -= STEP;
			this.step(STEP);
			if (this.resting) {
				this.leftover = 0;
				return;
			}
		}
	}

	step(dt: number) {
		this.clock += dt;
		if (this.target) this.pull(dt);
		else this.swing(dt);
		this.swingClapper(dt);
		this.moveRope(dt);
		if (!this.target && !this.armed && this.energy < REARM_ENERGY) {
			this.armed = true;
			this.hitSide = 0;
		}
		if (!this.target && this.isQuiet()) {
			this.hang();
			this.resting = true;
		}
	}

	// A click on the bell at `x`: pushes it away from that side, and it rings at once, as a new gesture.
	impulse(x: number) {
		const reach = this.axisPoint((BELL_TOP + BELL_LENGTH) / 2);
		const side = Math.max(-1, Math.min(1, (reach.x - x) / BELL_BOTTOM_HALF_WIDTH));
		const push = Math.sign(side || 1) * Math.max(MIN_PUSH, Math.abs(side));
		this.wake();
		this.velocity += push * CLICK_PUSH;
		this.armed = true;
		this.ring(CLICK_PUSH);
	}

	// Takes the rope by its end: the pointer pulls it from now on. A new grab is a new gesture, so it can ring again.
	grab(point: Point) {
		this.wake();
		this.armed = true;
		this.hitSide = 0;
		this.target = { x: point.x, y: point.y };
	}

	drag(point: Point) {
		if (!this.target) return;
		this.target.x = point.x;
		this.target.y = point.y;
	}

	release() {
		this.target = null;
		this.wake();
	}

	// Whether `point` is on the bell's body: a trapezoid along its axis, turned with it.
	bodyContains(point: Point) {
		const local = this.toBell(point);
		if (local.y < BELL_TOP || local.y > BELL_LENGTH) return false;
		const half =
			BELL_TOP_HALF_WIDTH +
			((local.y - BELL_TOP) / (BELL_LENGTH - BELL_TOP)) * (BELL_BOTTOM_HALF_WIDTH - BELL_TOP_HALF_WIDTH);
		return Math.abs(local.x) <= half;
	}

	// Whether `point` is near the rope: any of its length, and the end more generously.
	ropeContains(point: Point) {
		const end = this.ropeEnd;
		if (Math.hypot(point.x - end.x, point.y - end.y) <= GRAB_RADIUS * 1.2) return true;
		for (let i = 1; i < this.rope.length; i++) {
			if (distanceToSegment(point, at(this.rope, i - 1), at(this.rope, i)) <= GRAB_RADIUS * 0.7) return true;
		}
		return false;
	}

	private toBell(point: Point): Point {
		const dx = point.x - this.pivot.x;
		const dy = this.pivot.y - point.y;
		const cos = Math.cos(this.angle);
		const sin = Math.sin(this.angle);
		// Along the axis (down) and across it.
		return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
	}

	private wake() {
		this.resting = false;
		this.leftover = 0;
	}

	private ring(strength: number) {
		if (!this.armed) return;
		this.armed = false;
		this.justRang = true;
		this.rings++;
		this.lastHit = strength;
	}

	private swing(dt: number) {
		const acceleration = -(BELL_FREQUENCY ** 2) * Math.sin(this.angle) - BELL_DAMPING * this.velocity;
		this.velocity += acceleration * dt;
		this.move(dt);
	}

	// The rope end held away from the bell's axis pulls the bell toward the angle it makes with the pivot.
	private pull(dt: number) {
		const target = this.target as Point;
		const aim = Math.atan2(target.x - this.pivot.x, this.pivot.y - target.y);
		const wanted = Math.max(-MAX_PULL, Math.min(MAX_PULL, aim));
		this.velocity += (PULL_STIFFNESS * (wanted - this.angle) - PULL_DAMPING * this.velocity) * dt;
		this.move(dt);
	}

	private move(dt: number) {
		this.angle += this.velocity * dt;
		if (Math.abs(this.angle) > MAX_ANGLE) {
			this.angle = Math.sign(this.angle) * MAX_ANGLE;
			if (this.velocity * this.angle > 0) this.velocity = 0;
		}
	}

	private swingClapper(dt: number) {
		this.clapperVelocity +=
			(-(CLAPPER_FREQUENCY ** 2) * Math.sin(this.clapper) - CLAPPER_DAMPING * this.clapperVelocity) * dt;
		this.clapper += this.clapperVelocity * dt;
		const relative = this.clapper - this.angle;
		if (Math.abs(relative) < CLAPPER_LIMIT) return;
		const side = Math.sign(relative);
		const speed = (this.clapperVelocity - this.velocity) * side;
		this.clapper = this.angle + side * CLAPPER_LIMIT;
		if (speed <= 0) return;
		this.clapperVelocity = this.velocity - CLAPPER_BOUNCE * (this.clapperVelocity - this.velocity);
		if (speed < RING_SPEED || !this.armed) return;
		const answered = this.hitSide === -side && this.clock - this.hitAt <= DOUBLE_HIT_WINDOW;
		this.hitSide = side;
		this.hitAt = this.clock;
		if (answered) this.ring(speed);
	}

	private moveRope(dt: number) {
		const rope = this.rope;
		const previous = this.ropePrevious;
		const anchor = this.axisPoint(BELL_LENGTH);
		const segment = ROPE_LENGTH / ROPE_SEGMENTS;
		const gravity = ROPE_GRAVITY * dt * dt;
		for (let i = 1; i < rope.length; i++) {
			const point = at(rope, i);
			const x = point.x;
			const y = point.y;
			point.x += (point.x - at(previous, i).x) * ROPE_DRAG;
			point.y += (point.y - at(previous, i).y) * ROPE_DRAG - gravity;
			at(previous, i).x = x;
			at(previous, i).y = y;
		}
		for (let pass = 0; pass < ROPE_PASSES; pass++) {
			at(rope, 0).x = anchor.x;
			at(rope, 0).y = anchor.y;
			if (this.target) this.pin(anchor, segment * ROPE_SEGMENTS);
			for (let i = 1; i < rope.length; i++) {
				const a = at(rope, i - 1);
				const b = at(rope, i);
				const dx = b.x - a.x;
				const dy = b.y - a.y;
				const distance = Math.hypot(dx, dy) || 1e-9;
				const correction = (distance - segment) / distance;
				const aFixed = i === 1;
				const bFixed = this.target !== null && i === rope.length - 1;
				const shareA = aFixed ? 0 : bFixed ? 1 : 0.5;
				const shareB = bFixed ? 0 : aFixed ? 1 : 0.5;
				a.x += dx * correction * shareA;
				a.y += dy * correction * shareA;
				b.x -= dx * correction * shareB;
				b.y -= dy * correction * shareB;
			}
		}
		at(rope, 0).x = anchor.x;
		at(rope, 0).y = anchor.y;
		at(previous, 0).x = anchor.x;
		at(previous, 0).y = anchor.y;
	}

	// The rope's end follows the pointer, within the rope's reach of the bell's foot.
	private pin(anchor: Point, reach: number) {
		const target = this.target as Point;
		const end = at(this.rope, this.rope.length - 1);
		const dx = target.x - anchor.x;
		const dy = target.y - anchor.y;
		const distance = Math.hypot(dx, dy);
		const scale = distance > reach ? reach / distance : 1;
		end.x = anchor.x + dx * scale;
		end.y = anchor.y + dy * scale;
	}

	private isQuiet() {
		if (this.energy > REST_ENERGY) return false;
		if (Math.abs(this.clapper - this.angle) > 0.01 || Math.abs(this.clapperVelocity) > 0.01) return false;
		let speed = 0;
		for (let i = 1; i < this.rope.length; i++) {
			speed +=
				Math.abs(at(this.rope, i).x - at(this.ropePrevious, i).x) +
				Math.abs(at(this.rope, i).y - at(this.ropePrevious, i).y);
		}
		return speed < REST_ROPE_SPEED;
	}

	private hang() {
		this.angle = 0;
		this.velocity = 0;
		this.clapper = 0;
		this.clapperVelocity = 0;
		const anchor = this.axisPoint(BELL_LENGTH);
		const segment = ROPE_LENGTH / ROPE_SEGMENTS;
		for (let i = 0; i < this.rope.length; i++) {
			at(this.rope, i).x = anchor.x;
			at(this.rope, i).y = anchor.y - i * segment;
			at(this.ropePrevious, i).x = at(this.rope, i).x;
			at(this.ropePrevious, i).y = at(this.rope, i).y;
		}
	}
}

function distanceToSegment(point: Point, a: Point, b: Point) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const length = dx * dx + dy * dy;
	const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
	return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}
