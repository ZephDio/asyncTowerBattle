import { Stats } from "./stats";

const stats = (maxHealth: number) => new Stats(maxHealth, 0, 0, 0, 0, 0, 0, () => {});

describe("Stats.addMaxHealth", () => {
	it("adds a flat amount of max health, and the same health", () => {
		const unit = stats(10);

		unit.addMaxHealth(3);

		expect(unit.maxHealth).toBeCloseTo(13);
		expect(unit.health).toBeCloseTo(13);
	});

	it("adds the flat amounts up, whatever the base max health", () => {
		const unit = stats(40);

		unit.addMaxHealth(1);
		unit.addMaxHealth(2);

		expect(unit.maxHealth).toBeCloseTo(43);
	});

	it("adds a percent of the base max health", () => {
		const unit = stats(10);

		unit.addMaxHealth(50, true);

		expect(unit.maxHealth).toBeCloseTo(15);
		expect(unit.health).toBeCloseTo(15);
	});

	it("doesn't heal past what was lost", () => {
		const unit = stats(10);
		unit.takeDamage(4);

		unit.addMaxHealth(2);

		expect(unit.maxHealth).toBeCloseTo(12);
		expect(unit.health).toBeCloseTo(8);
	});

	it("adds a percent of the max health with its flat bonuses", () => {
		const unit = stats(10);
		unit.addMaxHealth(2);

		unit.addMaxHealth(10, true);

		expect(unit.maxHealth).toBeCloseTo(13.2);
		expect(unit.health).toBeCloseTo(13.2);
	});
});

describe("Stats.addFlat", () => {
	const unit = (castleDamage: number) => new Stats(10, castleDamage, 0, 0, 0, 0, 0, () => {});

	it("adds to the base value before the percent modifiers", () => {
		const animal = unit(2);

		animal.addFlat("castleDamage", 1);
		animal.basePercentStat.castleDamage += 10;

		expect(animal.castleDamage).toBeCloseTo(3.3);
	});

	it("is boosted by a percent modifier given before it too", () => {
		const animal = unit(2);
		animal.basePercentStat.castleDamage += 10;

		animal.addFlat("castleDamage", 1);

		expect(animal.castleDamage).toBeCloseTo(3.3);
	});

	it("keeps the base value apart, for the trend of the live stats", () => {
		const animal = unit(2);

		animal.addFlat("castleDamage", 1);

		expect(animal.base.castleDamage).toBe(2);
	});

	it("raises health by the boosted max health gained", () => {
		const elf = new Stats(10, 0, 0, 0, 0, 0, 0, () => {});
		elf.addMaxHealth(10, true);

		elf.addFlat("maxHealth", 2);

		expect(elf.maxHealth).toBeCloseTo(13.2);
		expect(elf.health).toBeCloseTo(13.2);
	});

	it("leaves health alone for the other stats", () => {
		const elf = new Stats(10, 0, 0, 0, 0, 0, 0, () => {});

		elf.addFlat("movementSpeed", 1);

		expect(elf.health).toBe(10);
	});
});

describe("Stats.removeArmyBuffs", () => {
	it("takes a vitality stack back off the max health", () => {
		const unit = stats(100);
		unit.applyArmyBuffs([["vitality", 2]]);
		expect(unit.maxHealth).toBeCloseTo(106);

		unit.removeArmyBuffs([["vitality", 1]]);

		expect(unit.maxHealth).toBeCloseTo(103);
	});

	it("keeps the current health when it is still under the new max health", () => {
		const unit = stats(100);
		unit.applyArmyBuffs([["vitality", 2]]);
		unit.takeDamage(40);
		expect(unit.health).toBeCloseTo(66);

		unit.removeArmyBuffs([["vitality", 2]]);

		expect(unit.maxHealth).toBeCloseTo(100);
		expect(unit.health).toBeCloseTo(66);
	});

	it("caps the current health to the new max health", () => {
		const unit = stats(100);
		unit.applyArmyBuffs([["vitality", 10]]);
		expect(unit.health).toBeCloseTo(130);

		unit.removeArmyBuffs([["vitality", 4]]);

		expect(unit.maxHealth).toBeCloseTo(118);
		expect(unit.health).toBeCloseTo(118);
	});

	it("leaves the flat and the other percent bonuses of the max health in place", () => {
		const unit = stats(100);
		unit.addMaxHealth(20);
		unit.addMaxHealth(10, true);
		unit.applyArmyBuffs([["vitality", 5]]);
		// (100 + 20) * (100 + 10 + 15)%
		expect(unit.maxHealth).toBeCloseTo(150);

		unit.removeArmyBuffs([["vitality", 5]]);

		// (100 + 20) * (100 + 10)%
		expect(unit.maxHealth).toBeCloseTo(132);
		expect(unit.health).toBeCloseTo(132);
	});

	it("gives the health back with a stack added again", () => {
		const unit = stats(100);
		unit.applyArmyBuffs([["vitality", 2]]);
		unit.takeDamage(40);
		unit.removeArmyBuffs([["vitality", 2]]);

		unit.applyArmyBuffs([["vitality", 2]]);

		expect(unit.maxHealth).toBeCloseTo(106);
		expect(unit.health).toBeCloseTo(72);
	});

	it("takes the other buffs off their own stat, next to the other sources", () => {
		const unit = new Stats(10, 0, 5, 4, 2, 0, 0, () => {});
		unit.applyArmyBuffs([
			["movement-speed", 5],
			["cast-speed", 5],
			["projectile-damage", 5],
		]);
		unit.setModifier("movementSpeed", "slow", -50);
		expect(unit.movementSpeed).toBeCloseTo(4 * 1.1 * 0.5);

		unit.removeArmyBuffs([
			["movement-speed", 2],
			["cast-speed", 5],
			["projectile-damage", 1],
		]);

		expect(unit.movementSpeed).toBeCloseTo(4 * 1.06 * 0.5);
		expect(unit.castSpeed).toBeCloseTo(2);
		expect(unit.projectileDamage).toBeCloseTo(5 * 1.16);
	});
});
