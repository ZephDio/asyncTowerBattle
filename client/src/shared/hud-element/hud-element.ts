import { BattleClockHud } from "./battle/battle-clock";
import { CastleLifeBar } from "./battle/army-resume/castle-life-bar";
import { SliderBattleSpeed } from "./battle/slider-speed";
import { GoldHud } from "./gold-hud";
import { ArmyHud } from "./army-hud";
import { ScienceHud } from "./science-hud";
import { RefreshBellHud } from "./refresh-bell-hud";
import { StartBattleButton } from "./start-battle-button";
import { SelectDwarfButton } from "../../engine/menu/huds/select-dwarf-button";
import { SelectElfButton } from "../../engine/menu/huds/select-elf-button";
import { StartGameButton } from "../../engine/menu/huds/start-game-button";
import { ConcedeButton } from "../../engine/menu/huds/concede-button";
import { HideHud } from "../../engine/battle-summary/huds/hide-hud";
import { LogsHud } from "../../engine/battle-summary/huds/logs-hud";
import { BattleVerdictHud } from "../../engine/battle-summary/huds/battle-verdict-hud";
import { NextRoundHud } from "../../engine/battle-summary/huds/next-round-hud";
import { LifeRemainingHud } from "../../engine/battle-summary/huds/life-remaining-hud";
import { ContinueHud } from "../../engine/run-resume/continue-hud";

import { TutorialButton } from "../../engine/menu/huds/tutorial-button";

export type HudElement =
	| TutorialButton
	| StartGameButton
	| ConcedeButton
	| StartBattleButton
	| GoldHud
	| ArmyHud
	| ScienceHud
	| RefreshBellHud
	| CastleLifeBar
	| BattleClockHud
	| SliderBattleSpeed
	| SelectDwarfButton
	| SelectElfButton
	| HideHud
	| LogsHud
	| BattleVerdictHud
	| NextRoundHud
	| LifeRemainingHud
	| ContinueHud;
