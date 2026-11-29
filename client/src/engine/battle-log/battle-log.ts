export const BATTLE_METRICS = ["towerShot", "unitSpawn", "unitDie", "castleDamage"] as const;

export type BattleMetric = (typeof BATTLE_METRICS)[number];

// One thing that happened: how much, and at which battle tick (`Battle.timer.clock`).
export type LogEntry = { amount: number; tick: number };

// Every entry of one metric, in tick order. A curve is the amounts summed over tick windows.
export class MetricLog {
	readonly entries: LogEntry[] = [];
	private sum = 0;

	add(tick: number, amount: number) {
		this.entries.push({ amount, tick });
		this.sum += amount;
	}

	get total() {
		return this.sum;
	}

	// The running total at the start and at the end of each of `windows` equal tick windows over [0, endTick]: a curve of
	// what had happened by then (`windows + 1` values, the first one 0).
	cumulative(windows: number, endTick: number): number[] {
		const values = [0];
		let next = 0;
		let running = 0;
		for (let window = 1; window <= windows; window++) {
			const limit = (window * endTick) / windows;
			while (next < this.entries.length && (this.entries[next] as LogEntry).tick <= limit) {
				running += (this.entries[next] as LogEntry).amount;
				next++;
			}
			values.push(running);
		}
		return values;
	}
}

// What happened to one army, seen from that army: its towers' shots, its units' spawns and deaths, the damage its units deal to the enemy castle.
export class ArmyBattleLog {
	private readonly metrics = Object.fromEntries(BATTLE_METRICS.map((metric) => [metric, new MetricLog()])) as Record<
		BattleMetric,
		MetricLog
	>;

	add(metric: BattleMetric, tick: number, amount = 1) {
		this.metrics[metric].add(tick, amount);
	}

	metric(metric: BattleMetric): MetricLog {
		return this.metrics[metric];
	}

	total(metric: BattleMetric) {
		return this.metrics[metric].total;
	}
}

// Write-only for the battle: nothing in the simulation reads it, so a log never changes the outcome.
export class BattleLog {
	readonly allied = new ArmyBattleLog();
	readonly enemy = new ArmyBattleLog();
}
