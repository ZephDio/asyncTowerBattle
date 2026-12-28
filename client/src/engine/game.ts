import { GrassSeed } from "./grid/grass-seed";
import { Battle } from "./battle/battle";
import { BattleState, GameState, ResumeState, ShopState, SummaryState } from "../shared/gamestate";
import { BattleSummary } from "./battle-summary/battle-summary";
import { ShopPhase } from "./shop/shop";
import { OfferReservations } from "./shop/retail/offer-reservations";
import { GamePerformance, MatchMaker, Opponent } from "./match-maker/match-maker";
import { RoundsTracker } from "./rounds/tracker";
import { DescriptionHud } from "../shared/traits/render/huds/item-descriptor";
import { RenderableState } from "../renderer/renderer";
import { BattleRandomSeed } from "./battle/battle-random-seed";
import { Faction } from "./menu/main-menu";
import { Army } from "./army/army";
import { armyGridCenter } from "./grid/grid";
import { GridGrowth } from "./grid/grid-growth";
import { ShopEntrance } from "./shop/entrance/shop-entrance";
import { environmentStep, grantedStep, growthStep, slideStep } from "./shop/entrance/entrance-steps";
import { ScreenPosition } from "../shared/position";
import { SKIP_GROWTH_ANIMATION } from "../debug/debug-flag";
import { loggedInPlayer } from "../auth/session";
import { deriveSeed } from "../shared/run-random";
import { deleteSavedGame, saveGame } from "./saved-game/saved-game-api";
import { RestoredGame, SavedGame, restoreGame, serializeGame } from "./saved-game/saved-game";
import { RunResume } from "./run-resume/run-resume";
import { STARTING_LIVES } from "./game-rules";
import { GameMode } from "./game-mode";
import { StandardMode } from "./standard-mode";

export class Game {
	army: Army;
	battle = null as null | Battle;
	battleSummary: null | BattleSummary = null;
	runResume: null | RunResume = null;
	shop: null | ShopPhase = null;
	rounds: RoundsTracker;
	// The seed of the run, drawn when it starts: the offers, the environment and the seed of the player's board all come
	// from it, so a run that is left and continued plays out the same.
	readonly runSeed: number;
	// The player the run is played by, so a run never saves under another account after a logout and a login.
	private readonly playerId = loggedInPlayer()?.id;
	life = STARTING_LIVES;
	performance: GamePerformance = { wins: 0, losses: 0 };

	descriptionHud: null | DescriptionHud = null;
	matchMaker: MatchMaker;
	// Set while the shop waits for the opponent, so the start button can't ask twice.
	searchingOpponent = false;
	// The offers the player reserved, kept from one shop to the next and saved with the game.
	readonly offerReservations: OfferReservations;
	constructor(
		public chosenClass: Faction,
		private endGame: () => void,
		resumed?: RestoredGame,
		// What kind of run this is: the standard one, or another (the scripted tutorial).
		readonly mode: GameMode = new StandardMode(),
	) {
		this.matchMaker = mode.matchMaker();
		this.runSeed = resumed?.runSeed ?? mode.seed();
		GrassSeed.value = this.runSeed;
		this.army = resumed?.army ?? mode.startingArmy(chosenClass, this.runSeed);
		this.offerReservations = new OfferReservations(resumed?.reservedOffers);
		this.rounds = new RoundsTracker(this.army, mode.environment(), this.runSeed);
		if (!resumed) {
			this.startShop();
			return;
		}
		this.rounds.rounds = resumed.round;
		this.life = resumed.life;
		this.performance = resumed.performance;
		if (resumed.phase === "battle" && resumed.opponent) this.startBattle(resumed.opponent);
		else this.openShop();
	}

	// The game a player left, back at the start of the phase it was saved in: the shop with the gold and the offers it
	// had on entering (the offers are drawn again, except the reserved ones), or the battle against the opponent the
	// player was matched with.
	static resume(saved: SavedGame, endGame: () => void) {
		const restored = restoreGame(saved);
		return new Game(restored.faction, endGame, restored);
	}

	async getState(): Promise<GameState> {
		if (this.battle) return this.getBattleState();
		if (this.battleSummary) return this.getSummaryState();
		if (this.runResume) return this.runResume.getState() as ResumeState;
		return this.getShopState();
	}

	getBattleState() {
		if (!this.battle) return {} as BattleState;
		const state = this.battle.getState();
		return state;
	}

	getSummaryState() {
		if (!this.battleSummary) return {} as SummaryState;
		return this.battleSummary.getState();
	}

	getShopState() {
		if (!this.shop) return {} as ShopState;
		return this.shop.getState();
	}

	handleEndBattle(battleVerdict: "Victory" | "Defeat", battle: Battle) {
		this.mode.battleEnded();
		if (this.mode.countsDefeats) {
			if (battleVerdict === "Defeat") {
				this.life--;
				this.performance.losses++;
			} else {
				this.performance.wins++;
			}
		}
		// A finished run can't be continued, even from its last summary or its resume screen.
		if (this.isRunOver && this.savesForPlayer) deleteSavedGame();
		this.startBattleSummary(battle, battleVerdict);
		this.battle = null;
	}

	get isRunOver() {
		return this.mode.isRunOver(this.life, this.rounds.round);
	}

	handleSummaryQuit() {
		this.battleSummary = null;
		if (this.isRunOver && !this.mode.endsWithResume) {
			this.endGame();
			return;
		}
		if (this.isRunOver) {
			this.startRunResume();
			return;
		}
		const grid = this.army.grid;
		const before = { width: grid.width, height: grid.height, cellSize: grid.cellSize };
		const corner = grid.bottomLeftCornerPosition.clone();
		let from = grid.centerPosition.clone();
		// The shop grows the grid, so the grid slides from the battle to where the grown grid rests.
		this.startShop();
		const shop = this.shop;
		if (!shop) return;
		if (SKIP_GROWTH_ANIMATION) {
			// Debug runs have no entrance: the shop is there at once.
			const rest = armyGridCenter(grid);
			grid.centerPosition.x = rest.x;
			grid.centerPosition.y = rest.y;
			grid.updateCornerPosition();
			return;
		}
		const grows = before.width !== grid.width || before.height !== grid.height;
		const growth = grows ? new GridGrowth(before, grid) : null;
		if (growth) {
			// The grown grid starts where the old one was: same top left corner.
			from = new ScreenPosition({
				x: corner.x + (grid.width * grid.cellSize) / 2,
				y: corner.y + (grid.height * grid.cellSize) / 2,
			});
			shop.growGrid(growth);
		}
		const granted = this.rounds.grantedTiles;
		const environment = this.rounds.newEnvironment;
		shop.startEntrance(
			new ShopEntrance([
				slideStep(grid, from, growth),
				...(growth ? [growthStep(growth, () => shop.endGrowth())] : []),
				...(granted.length > 0
					? [
							grantedStep(
								() => shop.showGranted(granted),
								() => shop.isTossing,
								() => shop.clearTosses(),
							),
						]
					: []),
				...(environment.length > 0 ? [environmentStep(environment)] : []),
			]),
		);
	}

	startRunResume() {
		this.setDescriptionHud(null);
		const result = { life: this.life, wins: this.performance.wins, round: this.rounds.round };
		this.runResume = new RunResume(
			this.army,
			result,
			this.handleResumeQuit.bind(this),
			this.setDescriptionHud.bind(this),
		);
	}

	handleResumeQuit() {
		this.runResume = null;
		this.endGame();
	}

	// The shop stays on screen until the opponent board arrives.
	async handleShopQuit() {
		if (this.searchingOpponent) return;
		this.mode.shopLeft();
		this.searchingOpponent = true;
		const opponent = await this.matchMaker.getOpponent(
			this.rounds.round,
			this.army,
			this.performance,
			deriveSeed(this.runSeed, "battle", this.rounds.round),
		);
		this.searchingOpponent = false;
		this.shop = null;
		this.save("battle", opponent);
		this.startBattle(opponent);
	}

	getRenderState() {
		this.mode.frame(this);
		let state = null as null | RenderableState;
		if (this.battle) {
			state = this.battle.getDrawables();
		}
		if (this.battleSummary) {
			state = this.battleSummary.getDrawables();
		}
		if (this.runResume) {
			state = this.runResume.getDrawables();
		}
		if (this.shop) {
			state = this.shop!.getDrawables();
		}
		if (!state) throw new Error("No state found");
		if (this.descriptionHud) state!.renderables.push(this.descriptionHud);
		const keywordTooltip = this.descriptionHud?.keywordTooltip();
		if (keywordTooltip) state.renderables.push(keywordTooltip);
		state.renderables.push(...this.mode.overlay(this));
		return state;
	}

	startShop() {
		this.rounds.update();
		this.openShop();
		this.mode.collectGold(this.army, this.rounds.round);
		this.army.onShopEnter();
		this.save("shop");
	}

	openShop() {
		this.mode.roundStarted(this.rounds.round);
		this.army.setRound(this.rounds.round);
		this.shop = new ShopPhase(
			this.army,
			this.handleShopQuit.bind(this),
			this.setDescriptionHud.bind(this),
			this.rounds.round,
			this.life,
			this.runSeed,
			this.offerReservations,
			this.mode.shopGuard,
		);
	}

	// Keeps the game as it stands at the start of a shop or of a battle, for the player to continue from there. A game
	// that can't be saved still plays.
	private get savesForPlayer() {
		if (!this.mode.saves) return false;
		return this.playerId !== undefined && loggedInPlayer()?.id === this.playerId;
	}

	private save(phase: SavedGame["phase"], opponent?: Opponent) {
		if (!this.savesForPlayer) return;
		try {
			saveGame(
				serializeGame({
					phase,
					army: this.army,
					round: this.rounds.round,
					runSeed: this.runSeed,
					life: this.life,
					performance: this.performance,
					reservedOffers: this.offerReservations.all(),
					opponent,
				}),
			);
		} catch (error) {
			console.warn("The game could not be saved", error);
		}
	}

	startBattleSummary(battle: Battle, battleVerdict: "Victory" | "Defeat") {
		this.battleSummary = new BattleSummary(
			battle,
			battleVerdict,
			this.handleSummaryQuit.bind(this),
			this.life,
			this.isRunOver,
		);
	}

	startBattle({ army, randomSeed, playerName }: Opponent) {
		this.army.setRound(this.rounds.round);
		army.setRound(this.rounds.round);
		this.battle = new Battle(
			this.army,
			army,
			new BattleRandomSeed(randomSeed),
			this.handleEndBattle.bind(this),
			this.setDescriptionHud.bind(this),
			{ allied: loggedInPlayer()?.name ?? "Guest", enemy: playerName },
		);
		this.battle.init();
		this.mode.battleStarted(this.battle);
	}

	// Set while the player keeps the descriptor on screen: hovering no longer changes it (see InputToIntent).
	descriptionLocked = false;

	setDescriptionHud(descriptionHud: DescriptionHud | null) {
		if (this.descriptionLocked) return;
		this.descriptionHud = descriptionHud;
	}

	lockDescription() {
		if (this.descriptionHud) this.descriptionLocked = true;
		return this.descriptionLocked;
	}

	unlockDescription() {
		this.descriptionLocked = false;
		this.descriptionHud = null;
	}
}
