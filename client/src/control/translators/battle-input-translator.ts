import { implementsTrait } from "@ddd-ts/traits";
import { Battle } from "../../engine/battle/battle";
import { ScreenPosition } from "../../shared/position";
import { MouseEventType } from "../mouse-event-handler";
import { DescriptionHud, TDescriptor } from "../../shared/traits/render/huds/item-descriptor";
import { BattleState } from "../../shared/gamestate";
import { SliderBattleSpeed } from "../../shared/hud-element/battle/slider-speed";
import { showBattleHover } from "../../engine/grid/battle-synergy";

export class BattleInputToIntentTranslator {
	handle(screenPosition: ScreenPosition, eventType: MouseEventType, battle: Battle) {
		const state = battle.getState();
		const focus = this.determinateFocus(screenPosition, state);
		this.dragSpeedCursor(screenPosition, eventType, battle);
		// The stars of the piece under the mouse follow it, and go when it leaves.
		if (eventType === "move") {
			showBattleHover(state.grid, focus instanceof SliderBattleSpeed ? undefined : focus);
		}
		if (eventType === "move" && battle.hoverBanners(screenPosition)) {
			state.grid.clearSynergiesTiles();
			battle.setDescriptionHud(null);
			return;
		}
		if (!focus) {
			battle.setDescriptionHud(null);
			return;
		}
		if (focus instanceof SliderBattleSpeed && eventType === "down") {
			battle.speedCursor.focused = true;
			return battle.speedCursor.moveCursor(screenPosition);
		}
		if (implementsTrait(focus, TDescriptor) && eventType === "move") {
			return battle.setDescriptionHud(new DescriptionHud(focus));
		}
	}
	// Drags the speed slider's cursor once it was pressed, until the release.
	dragSpeedCursor(screenPosition: ScreenPosition, eventType: MouseEventType, battle: Battle) {
		if (eventType === "move" && battle.speedCursor.focused) {
			battle.speedCursor.moveCursor(screenPosition);
		}
		if (eventType === "up") {
			battle.speedCursor.focused = false;
		}
	}

	// The speed slider alone, for the summary, whose HUDs cover the rest of the battle: whether the press was on it.
	handleSpeedSlider(screenPosition: ScreenPosition, eventType: MouseEventType, battle: Battle) {
		this.dragSpeedCursor(screenPosition, eventType, battle);
		if (eventType !== "down" || !battle.speedCursor.contains(screenPosition)) return false;
		battle.speedCursor.focused = true;
		battle.speedCursor.moveCursor(screenPosition);
		return true;
	}

	determinateFocus(screenPosition: ScreenPosition, state: BattleState) {
		for (const hudElement of state.hudElements) {
			if (hudElement instanceof SliderBattleSpeed && hudElement.contains(screenPosition)) {
				return hudElement;
			}
		}
		const grid = state.grid;
		const gridPosition = grid.screenToGridPosition(screenPosition);
		const cell = grid.gridPositionToCell(gridPosition);
		if (cell) {
			for (const unit of state.units) {
				if (unit.contains(gridPosition)) {
					return unit;
				}
			}
			const gridElement = grid.getElement(cell);
			if (gridElement) {
				return gridElement;
			}
		}
		return undefined;
	}
}
