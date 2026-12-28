import { Cell, ScreenPosition } from "../../shared/position";
import type { MouseEventType } from "../../control/mouse-event-handler";
import { ShopAction, ShopEvent, ShopGuard } from "../shop/shop-guard";
import { TutorialMessageHud, tutorialQuitButton } from "./tutorial-hud";
import { TutorialRun } from "./tutorial-run";

// The tutorial's hold on the shop: the step's allow-list, what the shop reports to the steps, the scripted offers, and
// the clicks that end a click-to-continue step.
export class TutorialGuard implements ShopGuard {
	constructor(
		private run: TutorialRun,
		private quit: () => void,
	) {}

	permit(action: ShopAction) {
		return this.run.permit(action);
	}

	notify(event: ShopEvent) {
		this.run.emit(event);
	}

	offers(round: number, slots: Cell[], draw: number) {
		return this.run.offers(round, slots, draw);
	}

	// A step that waits for a click ends on a click anywhere (on the box only, for a step that lets the player edit the
	// board), half a second after it appeared, and the release of that click is ignored.
	interceptPointer(eventType: MouseEventType, position: ScreenPosition) {
		const run = this.run;
		if (eventType === "down" && tutorialQuitButton.contains(position)) {
			run.swallowUp = true;
			this.quit();
			return true;
		}
		if (eventType === "up" && run.swallowUp) {
			run.swallowUp = false;
			return true;
		}
		const step = run.step;
		const onBox = !step?.clickBox || new TutorialMessageHud("", null, null, true, step.narrow).contains(position);
		if (eventType === "down" && onBox && run.canContinue()) {
			run.emit({ type: "next" });
			run.swallowUp = true;
			return true;
		}
		return false;
	}
}
