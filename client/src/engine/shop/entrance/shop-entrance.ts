// One step of the shop's entrance: it starts when the one before it is over, and it is over when its animation is.
export type EntranceStep = {
	start(now: number): void;
	isDone(now: number): boolean;
	// Leaves the step's final state, whether it ran to its end or was skipped. It must be safe to call at any time, once
	// started or not.
	end(): void;
};

// What plays when a shop opens after a battle: the grid slides back, grows, the path tiles it gives go to the reserve,
// the new rocks and trees grow onto it. The steps play one after the other, each waiting for the previous one. The shop
// is locked while the entrance runs, and a click skips what is left, so nothing is ever left half done.
export class ShopEntrance {
	private index = 0;
	private started = false;

	constructor(private readonly steps: EntranceStep[]) {}

	get isDone() {
		return this.index >= this.steps.length;
	}

	// Moves the steps along: called every frame.
	update(now = performance.now()) {
		while (!this.isDone) {
			const step = this.steps[this.index]!;
			if (!this.started) {
				step.start(now);
				this.started = true;
			}
			if (!step.isDone(now)) return;
			step.end();
			this.index++;
			this.started = false;
		}
	}

	// Brings the shop to its final state at once.
	skip() {
		while (!this.isDone) {
			this.steps[this.index]!.end();
			this.index++;
		}
		this.started = false;
	}
}
