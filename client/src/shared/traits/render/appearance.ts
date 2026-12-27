const easeOutBack = (t: number) => 1 + 3.6 * (t - 1) ** 3 + 2.6 * (t - 1) ** 2;

// A piece that appears on a grid: hidden until it starts, then it grows from its base with a bounce, and a ring spreads
// on the ground under it to show where it landed. Times are in performance.now() time.
export class Appearance {
	static readonly DURATION_MS = 560;
	// A piece that was hidden but never started, because the shop that was to show it went away, shows after this.
	static readonly GIVE_UP_MS = 6000;
	startedAt = Number.POSITIVE_INFINITY;
	private readonly createdAt = performance.now();

	start(at = performance.now()) {
		this.startedAt = at;
	}

	// How big the piece is drawn, 0 while it has not started, a bit over 1 at the top of its bounce, then 1.
	factor(now: number) {
		if (this.gaveUp(now)) return 1;
		if (now < this.startedAt) return 0;
		const t = Math.min(1, (now - this.startedAt) / Appearance.DURATION_MS);
		return t >= 1 ? 1 : easeOutBack(t);
	}

	// 0 to 1 over the whole appearance, for the ring.
	progress(now: number) {
		if (this.gaveUp(now)) return 1;
		if (now < this.startedAt) return 0;
		return Math.min(1, (now - this.startedAt) / Appearance.DURATION_MS);
	}

	isOver(now: number) {
		return this.gaveUp(now) || now - this.startedAt >= Appearance.DURATION_MS;
	}

	private gaveUp(now: number) {
		return this.startedAt === Number.POSITIVE_INFINITY && now - this.createdAt >= Appearance.GIVE_UP_MS;
	}
}

export const appearanceOf = (element: object): Appearance | undefined =>
	(element as { appearance?: Appearance }).appearance;
