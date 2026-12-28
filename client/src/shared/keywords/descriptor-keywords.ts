import { ArmyBuffPercent } from "../../engine/army/battle/army-buff";
import { Science } from "../traits/engine/science";
import { keywords } from "./keyword-library";

// The icons of the descriptors' text, as the text font draws them in place of emoji.
export const FOOD = keywords.define({
	id: "food",
	symbols: ["🌽"],
	title: "Food",
	lines: ["Towers eat it when they cast,", "units every 2 seconds"],
});
export const ATTACK = keywords.define({
	id: "attack",
	symbols: ["⚔"],
	title: "Attack",
	lines: ["Damage of each projectile"],
});
export const CAST_SPEED = keywords.define({
	id: "cast-speed",
	symbols: ["💠"],
	title: "Cast speed",
	lines: ["Time between two casts"],
});
export const CASTLE_DAMAGE = keywords.define({
	id: "castle-damage",
	symbols: ["🗡"],
	title: "Castle damage",
	lines: ["Damage dealt to the enemy", "castle when the unit reaches it"],
});
export const HEALTH = keywords.define({
	id: "health",
	symbols: ["💚"],
	title: "Health",
	lines: ["Damage a unit can take", "before it dies"],
});
export const MOVE_SPEED = keywords.define({
	id: "move-speed",
	symbols: ["🥾"],
	title: "Move speed",
	lines: ["How fast a unit walks"],
});
export const PRODUCTION_TIME = keywords.define({
	id: "production-time",
	symbols: ["⏱"],
	title: "Production time",
	lines: ["Time a barrack takes to", "produce this unit"],
});
export const GOLD = keywords.define({
	id: "gold",
	symbols: ["🪙"],
	title: "Gold",
	lines: ["Spent in the shop"],
});
export const CASTLE_LIFE = keywords.define({
	id: "castle-life",
	symbols: ["❤"],
	title: "Castle health",
	lines: ["What your castle can take", "before you lose a life"],
});
export const RUN_LIFE_LOST = keywords.define({
	id: "run-life-lost",
	symbols: ["🖤"],
	title: "Lost life",
	lines: ["A life of your run you lost"],
});
export const STAR = keywords.define({
	id: "star",
	symbols: ["▣", "☆"],
	title: "Star",
	lines: ["Fill the stars with the right", "pieces to gain some effects"],
});

// The army buffs: the same icons printed on a shield, the ones of the banner during a battle.
export const MOVE_SPEED_BUFF = keywords.define({
	id: "move-speed-buff",
	symbols: ["👢"],
	title: "Army buff: move speed",
	lines: [`Units' move speed +${ArmyBuffPercent["movement-speed"]}% per stack`],
});
export const HEALTH_BUFF = keywords.define({
	id: "health-buff",
	symbols: ["💖"],
	title: "Army buff: health",
	lines: [`Units' health +${ArmyBuffPercent.vitality}% per stack`],
});
export const ATTACK_BUFF = keywords.define({
	id: "attack-buff",
	symbols: ["🏹"],
	title: "Army buff: attack",
	lines: [`Towers' damage +${ArmyBuffPercent["projectile-damage"]}% per stack`],
});
export const CAST_SPEED_BUFF = keywords.define({
	id: "cast-speed-buff",
	symbols: ["🔮"],
	title: "Army buff: cast speed",
	lines: [`Towers' cast speed +${ArmyBuffPercent["cast-speed"]}% per stack`],
});

// The science stamps of the "Gain" line, drawn as images: one keyword per science.
export const scienceKeyword = (science: Science) => {
	const id = `science-${science}`;
	const name = science.charAt(0).toUpperCase() + science.slice(1);
	return (
		keywords.get(id) ??
		keywords.define({
			id,
			title: `${name} science`,
			lines: ["Held by your army when it owns", "a piece that grants it"],
		})
	);
};

// The words of the descriptors' text.
export const START_OF_BATTLE = keywords.define({
	id: "start-of-battle",
	symbols: ["Start of battle"],
	title: "Start of battle",
	lines: ["When the battle begins"],
});
export const EVERY_SECONDS = keywords.define({
	id: "every-seconds",
	patterns: [/Every \d+(\.\d+)? seconds ?:/],
	title: "Periodic effect",
	lines: ["Effect resolving every X seconds"],
});
