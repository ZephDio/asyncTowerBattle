# Tutorial game

A scripted run started by the **Tutorial** button of the main menu (not the "?" help scroll, `TutorialPanelHud`). It lives in `client/src/engine/tutorial-game/`.

A tutorial run is never saved, never counted and never calls the server: `TutorialMode` turns off `save`, `deleteSavedGame` and the remote match maker, and the player's saved game is untouched (`GameWrapper.startTutorial` does not delete it). The player cannot lose a life; the run ends after the last scripted round, back to the menu. A **Quit tutorial** button in the top right corner (drawn by the overlay, taken by `TutorialGuard` in the shop and by `TutorialMode.interceptInput` in a battle or its summary) leaves for the menu at any time.

## How it plugs into the engine

Two seams, both with a standard default, so no engine code knows about the tutorial:

- `GameMode` (`engine/game-mode.ts`): `Game` asks its mode for the seed, the starting army, the environment, the opponents, the income, whether the run is over, whether it is saved or counts defeats, and calls its hooks when a round starts, the shop is left, a battle starts or ends, and each frame (the mode can also draw an overlay and take clicks during a battle). `TutorialMode` (`tutorial-mode.ts`) is the scripted mode.
- `ShopGuard` (`engine/shop/shop-guard.ts`): the shop's translator asks it before each action (`permit`), the shop tells it what happened (`notify`), it sees pointer events first (`interceptPointer`) and can fix the offers (`offers`). `TutorialGuard` (`tutorial-guard.ts`) is the tutorial's.

The rest of the folder: `tutorial-run.ts` (the steps' state), `tutorial-overlay.ts` (the box, the arrows and their pointers), `tutorial-hud.ts` (the widgets), `tutorial-scripted.ts` (the scripted environment and opponents), `validate-script.ts`.

## Writing a tutorial

A tutorial is a `TutorialScript` (`tutorial-script.ts`); `demo-tutorial.ts` is the example. Pass your script to `GameWrapper.startTutorial(script)`.

```
TutorialScript
├─ name, faction, completeMessage
├─ rounds[]            one per shop/battle of the run
│   ├─ offers[6]       blueprint class per shop slot (null = empty): 0 1 / 2 3 / 4 5, top row first
│   ├─ refreshes[]     optional: the offers each ring of the shop's bell brings (the last stays once used up)
│   ├─ gold            the gold of the shop (no income formula)
│   ├─ trees[], rocks[] fixed cells [x, y]
│   └─ opponent()      the enemy Army and its battle seed
├─ interrupts[]        optional: a panel shown once when something happens in a battle (`on: "famine"`, in a `round`):
│                      the battle pauses, the panel (message, `pointer`) waits for a click, then the battle resumes
└─ steps[]             played in order
    ├─ id, message     the text of the box (under the army grid in the shop)
    ├─ round           optional: the step starts in this round's shop (the summary before it shows no box)
    ├─ highlight       { cells, offers } lit with a pulsing frame
    ├─ clickBox        optional, with `until: next`: only a click on the message box ends the step (the board can be edited meanwhile)
    ├─ requirePath     optional: the step only ends while the path joins the door to the castle
    ├─ openReserve     optional: the reserve stays open under the step
    ├─ narrow          optional: a narrower box that leaves the reserve panel's tiles free
    ├─ pinStars        optional: the synergy stars lit when the step starts stay on the grid whatever the mouse does (a faked hover); only a click (not releasing the piece) ends a click-to-continue step
    ├─ pointer         "defaultUnit" | "speedSlider" | "startButton" | "activeStar" | "foodBar" | "castle" | "path" | "reserveTab" | "refreshBell": a pixel arrow (under the bell's rope), at the default unit of the left banner, at the battle speed slider, at the Start Battle button, or above each gold synergy star on the army grid, at the player's food bar in the battle, over the castle or the reserve tab, or (`path`) red arrows gliding along the enemy route
    ├─ allow           what is NOT locked during the step
    └─ until           what ends the step
```

The start board is the 8x6 grid with the fixed path around it (`PathFactory.default`); cells are `[x, y]` with y counting up from the bottom row.

### What can be locked (`allow`)

Everything is locked unless listed: `buy` (offer slots that can be picked up), `drop` (army grid cells a held piece's footprint can cover: a two cell piece needs both cells listed, or `"any"` for free building), `dropPath` (path tiles may also be dropped anywhere, besides the `drop` cells), `move` (grab pieces on the grid: `true`, or `"path"` for the path tiles only), `reserve`, `refresh`, `startBattle`, `cyclePath`. A locked action is ignored, a held piece goes back, and the message box flashes red. The checks are `TutorialRun.permit`, asked by `ShopInputToIntentTranslator`.

### What ends a step (`until`)

`next` (click the box), `bought` (slot), `placed` (a piece stands on a cell), `pathComplete`, `boughtAll` (every listed offer of the round is bought, in any order), `synergyOn` (the piece in hand lights a gold synergy star, or is already placed on `placed`), `startBattle`, `battleEnd`. `{star}` in a message is drawn as the gold star icon.

Scripts are checked when a run is created (`validateScript`): bad cells, slots, duplicate ids, rocks on the path... throw an error listing every problem.

## Debug

With `?debug`, the bridge has `startTutorial` and `tutorialState` (`{ step, index, complete, message }`).
