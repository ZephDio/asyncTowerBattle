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
}

// What happened to one army, seen from that army: its towers' shots, its units' spawns and deaths, the damage its own castle took.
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
