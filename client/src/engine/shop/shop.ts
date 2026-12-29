import { OfferSlotSignHud } from "../../shared/hud-element/entity-hud/offer-slot-sign-hud";
import { rarityOdds } from "./retail/rarity-odds";
import { RarityOddsHud } from "../../shared/hud-element/rarity-odds-hud";
import { ReserveSignHud } from "../../shared/hud-element/reserve-sign-hud";
import { ShopSignFeetHud, ShopSignHud } from "../../shared/hud-element/shop-sign-hud";
import { Cell, ScreenPosition } from "../../shared/position";
import { SCREEN_HEIGHT } from "../../renderer/implementation/canvas-renderer";
import type { MouseEventType } from "../../control/mouse-event-handler";
import { Army } from "../army/army";
import { Game } from "../game";
import { RETAIL_SLOTS, Retail } from "./retail/retail";
import { ShopGuard, openShopGuard } from "./shop-guard";
import { ShopState } from "../../shared/gamestate";
import { ImplementsTrait, implementsTrait } from "@ddd-ts/traits";
import { TSizable } from "../../shared/traits/engine/core/sizable";
import { StartBattleButton } from "../../shared/hud-element/start-battle-button";
import { TGrid } from "../grid/tgrid";
import { AnyUnit } from "../units/recruit/unit";
import { ArmyGrid } from "../grid/grid";
import { AnyRecruit } from "../../shared/traits/engine/recruit";
import { Buyable } from "./retail/buyable";
import { BELL_PIVOT, RefreshBellHud } from "../../shared/hud-element/refresh-bell-hud";
import { BellPhysics } from "./bell/bell-physics";
import { REFRESH_COST } from "./refresh-cost";
import { Holder } from "./holder/holder";
import { EconomyHooks } from "../gold/army-gold-economy";
import { PathPreview } from "../path/army/path-preview";
import { PathInvalidHud } from "../../shared/hud-element/path-invalid-hud";
import { ArmyHud } from "../../shared/hud-element/army-hud";
import { GridGrowth } from "../grid/grid-growth";
import { ShopEntrance } from "./entrance/shop-entrance";
import { ReserveTabHud } from "../../shared/hud-element/reserve-tab-hud";
import { ReserveToss, canToss } from "../../shared/hud-element/reserve-toss";
import { STANDARD_CELL_SIZE } from "../grid/tgrid";
import { ScienceHud } from "../../shared/hud-element/science-hud";
import { SciencePanel } from "../../shared/hud-element/science-panel";
import { Science } from "../../shared/traits/engine/science";
import { OfferReservations } from "./retail/offer-reservations";
import { ReservedSignHud } from "../../shared/hud-element/entity-hud/reserved-sign-hud";

// How far the reserve's wood frame stands from its grid's top (with the sign) and sides, in screen units.
const RESERVE_FRAME_TOP = 4.8;
const RESERVE_OPEN_MS = 180;
const RESERVE_USABLE_UNROLL = 0.85;
// The path tiles a growth gives are shown this big (sprite scale) and this long before they go to the reserve.
const GRANTED_SCALE = 3.4;
const GRANTED_HOLD_MS = 650;
const RESERVE_CLOSE_MS = 120;
const RESERVE_FRAME_SIDE = 1.2;

type ArmyHooks = {
	isValidDestinationCell: (cell: Cell) => boolean;
	removeRecruit: (recruit: AnyRecruit) => void;
	addRecruit: (recruit: AnyRecruit, grid: ImplementsTrait<typeof TGrid>) => void;
	getArmyGrid: () => ArmyGrid;
	pushToInventory: (recruit: AnyRecruit) => void;
	hasInventoryRoomFor: (recruit: AnyRecruit) => boolean;
	placeOver: (
		recruit: AnyRecruit,
		cell: Cell,
		grid: ImplementsTrait<typeof TGrid>,
		elements: AnyRecruit[],
	) => AnyRecruit | undefined;
	addUnit: (unit: AnyUnit) => void;
};

type RetailHooks = {
	buy: (buyable: Buyable) => void;
	addItem: (buyable: Buyable) => void;
	determinateGrid: (position: ScreenPosition) => ImplementsTrait<typeof TGrid> | undefined;
};

export type ShopPhaseHooks = {
	economyHooks: EconomyHooks;
	armyHooks: ArmyHooks;
	shopHooks: RetailHooks;
};

export class ShopPhase {
	readonly sign = new ShopSignHud({});
	private readonly signFeet = new ShopSignFeetHud(this.sign);
	signHovered = false;
	public retail: Retail;
	public holderControl = new Holder();
	// The bell hung from the sign. A ring (a click on it, or a swing that makes the clapper hit hard) rerolls the offers
	// once. `bellPressedAt` is when it last rang and `bellDeniedAt` when a ring was refused, for the bell's feedback.
	readonly bell = new BellPhysics(BELL_PIVOT);
	bellPressedAt: number | null = null;
	bellDeniedAt: number | null = null;
	private bellClock: number | null = null;
	economyHooks: EconomyHooks;
	// The science scroll kept open by a click on its seal, and the one previewed while its seal is hovered.
	pinnedScience: Science | null = null;
	hoveredScience: Science | null = null;
	private sciencePanels = new Map<Science, SciencePanel>();
	// The reserve grid opens while the mouse is over its tab or the open panel, and over a piece being dragged by the
	// debug tools (`reserveShown`, closed again at the next release).
	readonly reserveTab = new ReserveTabHud({});
	reserveOpen = false;
	reserveShown = false;
	// The army grid stretching to its new size, drawn as the old one until then (see GridGrowth), while the entrance runs.
	private growth: GridGrowth | null = null;
	// What plays when the shop opens after a battle (see ShopEntrance). The shop is locked until it is over.
	private entrance: ShopEntrance | null = null;

	growGrid(growth: GridGrowth) {
		this.growth = growth;
	}

	endGrowth() {
		this.growth = null;
	}

	startEntrance(entrance: ShopEntrance) {
		this.entrance = entrance;
	}

	// Nothing can be done in the shop while its entrance plays. Asking also moves the entrance along, so it ends even
	// when no frame is painted.
	get isLocked() {
		this.advanceEntrance();
		return this.entrance !== null;
	}

	private advanceEntrance() {
		this.entrance?.update();
		if (this.entrance?.isDone) this.entrance = null;
	}

	// Plays what is left of the entrance at once.
	skipEntrance() {
		this.entrance?.skip();
		this.entrance = null;
	}

	// The pieces the growth gave to the reserve are shown big in the middle of the screen, then sent to the reserve.
	showGranted(pieces: AnyRecruit[]) {
		const now = performance.now();
		const center = new ScreenPosition({ x: 50, y: SCREEN_HEIGHT / 2 });
		const spread = 18;
		pieces.filter(canToss).forEach((piece, index, all) => {
			const position = center.add(new ScreenPosition({ x: (index - (all.length - 1) / 2) * spread, y: 0 }));
			this.tosses.push(
				new ReserveToss(piece, position, GRANTED_SCALE, this.reserveTab.position, now + index * 150, GRANTED_HOLD_MS),
			);
		});
	}

	get isTossing() {
		return this.tosses.length > 0;
	}

	clearTosses() {
		this.tosses = [];
	}

	// The army grid, drawn once, or in several passes while it grows.
	private armyGridPasses(network = this.army.pathNetwork) {
		const entry = { grid: this.army.grid, drawables: [this.getPathPreview(network)] };
		if (!this.growth) return [entry];
		return this.growth.passes().map((transform) => ({ ...entry, transform }));
	}

	// How far the reserve panel has unrolled from its tab, 0 (closed) to 1 (open), following `reserveOpen`.
	private reserveUnroll = 0;
	private reserveUnrollAt = performance.now();
	// The pieces flying to the reserve tab.
	private tosses: ReserveToss[] = [];
	constructor(
		public army: Army,
		public onShopExit: Game["handleShopQuit"],

		public setDescriptionHud: Game["setDescriptionHud"],
		public round: number,
		public life: number,
		runSeed: number,
		reservations = new OfferReservations(),
		// What may be done in the shop and what is offered, when the run is not the standard one.
		readonly guard: ShopGuard = openShopGuard,
	) {
		this.retail = new Retail(
			round,
			runSeed,
			() => army.sciences,
			reservations,
			(slots, draw) => guard.offers(round, slots, draw),
		);
		this.economyHooks = army.getEconomyHooks();
	}

	exitShop() {
		if (this.isLocked) return;
		// The battle needs a door-to-castle path; the shop shows "Path invalid" until there is one.
		if (!this.army.pathNetwork.complete) return;
		this.holderControl.exit();
		// A swapped-out recruit with no room in the inventory is still in hand.
		if (this.holderControl.hold) return;
		this.onShopExit();
	}

	buy(buyable: Buyable) {
		this.economyHooks.spendGold(buyable.price);
		this.guard.notify({
			type: "bought",
			slot: RETAIL_SLOTS.findIndex(({ x, y }) => x === buyable.cell.x && y === buyable.cell.y),
		});
		this.retail.sell(buyable);
	}

	toggleReservation(buyable: Buyable) {
		this.retail.toggleReservation(buyable);
	}

	// Moves the bell along to `now` and rerolls for the ring it made, if any. Called with every frame and every pointer
	// event on the bell.
	tickBell(now = performance.now()) {
		// The clock only goes forward.
		if (this.bellClock !== null && now < this.bellClock) now = this.bellClock;
		if (this.bellClock !== null && !this.bell.isResting) this.bell.advance((now - this.bellClock) / 1000);
		this.bellClock = now;
		if (this.bell.takeRing()) this.ringBell(now);
	}

	// The bell rang: one reroll, if the shop allows it. A refused ring leaves the bell ringing and shakes its tag.
	ringBell(now = performance.now()) {
		this.bellPressedAt = now;
		if (!this.guard.permit({ type: "refresh" }) || !this.refresh()) this.bellDeniedAt = now;
	}

	// The offers cannot be redrawn while the player holds one: it has to be placed or put back first.
	refresh() {
		if (this.holderControl.hold || !this.economyHooks.canPurchase(REFRESH_COST)) return false;
		this.retail.refresh();
		this.economyHooks.spendGold(REFRESH_COST);
		this.guard.notify({ type: "refreshed" });
		return true;
	}

	selectItemFromRetail(buyable: Buyable, position: ScreenPosition) {
		this.holderControl.setHoldFromRetail(buyable, this.retail, position, this.getTokenHooks());
	}

	setHoldFromArmyRecruit(recruit: AnyRecruit, position: ScreenPosition, grid: ImplementsTrait<typeof TGrid>) {
		this.holderControl.setHoldFromArmyRecruit(recruit, this.army, position, this.getTokenHooks(), grid);
	}

	// The open reserve covers the army grid and the shop: its panel runs from the tab up past the grid's frame.
	private overReservePanel(position: ScreenPosition) {
		const { centerPosition, width, height, cellSize } = this.army.inventory;
		const tabBottom = this.reserveTab.position.y - this.reserveTab.size.height / 2;
		const top = centerPosition.y + (height * cellSize) / 2 + RESERVE_FRAME_TOP;
		return (
			Math.abs(position.x - centerPosition.x) <= (width * cellSize) / 2 + RESERVE_FRAME_SIDE &&
			position.y >= tabBottom &&
			position.y <= top
		);
	}

	// Called with every mouse event: the reserve opens over its tab and stays open over its panel.
	updateReserve(position: ScreenPosition, eventType: MouseEventType) {
		if (eventType === "up") this.reserveShown = false;
		this.reserveOpen =
			this.reserveShown || this.reserveTab.contains(position) || (this.reserveOpen && this.overReservePanel(position));
	}

	// Where each piece stands now, to read before it is moved.
	private captureTosses(elements: AnyRecruit[], grid: ImplementsTrait<typeof TGrid>) {
		return elements.filter(canToss).map((piece) => ({
			piece,
			position: grid.gridToScreenPosition(grid.cellToGrid(piece.cell)),
			scale: (grid.cellSize / STANDARD_CELL_SIZE) * (implementsTrait(piece, TSizable) ? piece.sizeScale : 1),
		}));
	}

	// Pieces a drop sends to the reserve fly to its tab one after the other, and the tab shakes as each lands.
	private startTosses(captured: ReturnType<ShopPhase["captureTosses"]>) {
		const now = performance.now();
		captured.forEach(({ piece, position, scale }, index) => {
			this.tosses.push(new ReserveToss(piece, position, scale, this.reserveTab.position, now + index * 120));
		});
	}

	// Moves the unroll toward the open or closed state: quick, so the panel never lags behind the mouse.
	private advanceReserve() {
		const now = performance.now();
		const step = (now - this.reserveUnrollAt) / (this.reserveOpen ? RESERVE_OPEN_MS : RESERVE_CLOSE_MS);
		this.reserveUnrollAt = now;
		this.reserveUnroll = Math.min(1, Math.max(0, this.reserveUnroll + (this.reserveOpen ? step : -step)));
		return this.reserveUnroll;
	}

	// The panel grows out of the tab's top edge: it springs a little past its size on opening and drops back evenly
	// on closing.
	private reserveTransform(unroll: number) {
		const eased = this.reserveOpen ? 1 + 2.2 * (unroll - 1) ** 3 + 1.2 * (unroll - 1) ** 2 : unroll * unroll;
		const tab = this.reserveTab;
		return (context: CanvasRenderingContext2D) => {
			const unit = context.canvas.width / 100;
			const pivot = {
				x: tab.position.x * unit,
				y: context.canvas.height - (tab.position.y + tab.size.height / 2) * unit,
			};
			context.translate(pivot.x, pivot.y);
			context.scale(0.7 + 0.3 * Math.min(1, eased), Math.max(0.001, eased));
			context.translate(-pivot.x, -pivot.y);
		};
	}

	private activeTosses() {
		const now = performance.now();
		for (const toss of this.tosses) {
			if (toss.isOver(now) && !toss.landed) {
				toss.landed = true;
				this.reserveTab.shake(now);
			}
		}
		this.tosses = this.tosses.filter((toss) => !toss.landed);
		return this.tosses;
	}

	// Lets go of a reserve held open by `showReserve`.
	hideReserve() {
		this.reserveShown = false;
		this.reserveOpen = false;
	}

	showReserve() {
		this.reserveShown = true;
		this.reserveOpen = true;
		this.reserveUnroll = 1;
	}

	// The open reserve covers what is under it, frame included: a point over its panel is its cell or nothing. It only
	// takes input once it has mostly unrolled, so it is hit where it is drawn.
	determineGrid(position: ScreenPosition) {
		if (this.reserveOpen && this.overReservePanel(position)) {
			const inventory = this.army.inventory;
			const usable = this.reserveUnroll >= RESERVE_USABLE_UNROLL;
			return usable && inventory.gridPositionToCell(inventory.screenToGridPosition(position)) ? inventory : undefined;
		}
		const grids = [this.army.grid, this.retail.grid];
		for (const grid of grids) {
			const gridPosition = grid.screenToGridPosition(position);
			const cell = grid.gridPositionToCell(gridPosition);
			if (cell) {
				return grid;
			}
		}
		return undefined;
	}

	getDrawables() {
		const network = this.army.pathNetwork;
		const unroll = this.advanceReserve();
		this.advanceEntrance();
		this.tickBell();
		return {
			backdrops: [this.signFeet],
			grids: [
				...this.armyGridPasses(network),
				{
					grid: this.retail.grid,
					drawables: [
						...this.retail.reservedOffers().map((buyable) => new ReservedSignHud(buyable)),
						...(this.retail.held ? [new OfferSlotSignHud(this.retail.held.cell, this.retail.held)] : []),
						...this.retail.soldOffers().map(({ cell, price }) => new OfferSlotSignHud(cell, undefined, price)),
					],
				},
				...(unroll > 0
					? [
							{
								grid: this.army.inventory,
								drawables: [this.getReserveSign()],
								transform: this.reserveTransform(unroll),
							},
						]
					: []),
			],
			renderables: [
				new StartBattleButton({}),
				this.sign,
				...(this.signHovered ? [new RarityOddsHud(rarityOdds(this.round), this.sign)] : []),
				new RefreshBellHud(this.bell, this.bellPressedAt, this.bellDeniedAt),
				this.getArmyHud(),
				this.reserveTab,
				...this.activeTosses(),
				this.getScienceHud(),
				...(this.sciencePanel ? [this.sciencePanel] : []),
				...(this.sciencePanel?.tooltip ? [this.sciencePanel.tooltip] : []),
				...(network.complete ? [] : [new PathInvalidHud()]),
				...(this.holderControl.hold ? [this.holderControl.hold] : []),
			],
		};
	}

	getReserveSign() {
		const { position, width, height, cellSize } = this.army.inventory;
		return new ReserveSignHud({ gridPosition: position, gridWidth: width, gridHeight: height, cellSize });
	}

	// Built from the army each time, since the grid widens between rounds and the gold changes.
	getArmyHud() {
		return new ArmyHud(this.army, this.round, this.life);
	}

	// Built each time too: the sciences change as pieces that grant one are placed or sold.
	getScienceHud() {
		const armyHud = this.getArmyHud();
		return new ScienceHud(this.army, armyHud.sealsAnchor, this.pinnedScience, "grid", armyHud.scale);
	}

	// The scroll shown: the pinned science's, else the hovered one's. Hovering another seal never replaces a pinned
	// scroll.
	get sciencePanel(): SciencePanel | null {
		const science = this.pinnedScience ?? this.hoveredScience;
		if (!science) return null;
		let panel = this.sciencePanels.get(science);
		if (!panel) {
			panel = new SciencePanel(science, this.army);
			this.sciencePanels.set(science, panel);
		}
		return panel;
	}

	// A click on a seal pins its scroll, or closes it when it is the pinned one.
	toggleScience(science: Science) {
		this.pinnedScience = this.pinnedScience === science ? null : science;
	}

	closeSciencePanel() {
		this.sciencePanel?.clearHover();
		this.pinnedScience = null;
	}

	getPathPreview(network = this.army.pathNetwork) {
		this.army.refreshPathConnections(network);
		return new PathPreview(network.junctions);
	}

	getTokenHooks(): ShopPhaseHooks {
		return {
			economyHooks: this.economyHooks,
			armyHooks: {
				pushToInventory: this.army.pushToInventory.bind(this.army),
				hasInventoryRoomFor: this.army.hasInventoryRoomFor.bind(this.army),
				placeOver: (recruit, cell, grid, elements) => {
					const captured = grid === this.army.inventory ? [] : this.captureTosses(elements.slice(1), grid);
					const held = this.army.placeOver(recruit, cell, grid, elements);
					this.startTosses(captured);
					return held;
				},
				isValidDestinationCell: this.army.isValidDestinationCell.bind(this.army),
				removeRecruit: this.army.removeRecruit.bind(this.army),
				addRecruit: this.army.addRecruit.bind(this.army),
				getArmyGrid: () => this.army.grid,
				addUnit: this.army.inventory.add.bind(this.army.inventory),
			},
			shopHooks: {
				buy: this.buy.bind(this),
				addItem: this.retail.addItem.bind(this.retail),
				determinateGrid: this.determineGrid.bind(this),
			},
		};
	}

	getState() {
		return {
			type: "shop",
			retail: this.retail,
			hold: this.holderControl.hold,
			hudElements: [new StartBattleButton({}), new RefreshBellHud(this.bell), this.getArmyHud(), this.getScienceHud()],
			towers: this.army.towers,
			castle: this.army.castle,
			grid: this.army.grid,
			path: this.army.isPathValid(),
			inventory: this.army.inventory,
		} as ShopState;
	}
}
