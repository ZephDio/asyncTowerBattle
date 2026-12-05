import { BlacksmithTower } from "./implementation/blacksmith-tower";
import { WindmillTurret } from "./implementation/windmill-turret";
import { WindmillTurretBlueprint } from "../blueprint/implementation/windmill-turret-blueprint";
import { Cell } from "../../../../shared/position";
import { TowerBlueprintFixtures } from "../blueprint/tower-fixtures";
import { WitchHouseBlueprint } from "../blueprint/implementation/witch-house-blueprint";
import { WitchHouse } from "./implementation/witch-house";
import { ZappingTowerBlueprint } from "../blueprint/implementation/zapping-tower-blueprint";
import { ZappingTower } from "./implementation/zapping-tower";
import { FrostTowerBlueprint } from "../blueprint/implementation/frost-tower-blueprint";
import { FrostTower } from "./implementation/frost-tower";
import { BlacksmithTowerBlueprint } from "../blueprint/implementation/blacksmith-tower-blueprint";
import { DrillTowerBlueprint } from "../blueprint/implementation/drill-tower-blueprint";
import { DrillTower } from "./implementation/drill-tower";
import { LighthouseBlueprint } from "../blueprint/implementation/lighthouse-blueprint";
import { Lighthouse } from "./implementation/lighthouse";
import { ForestCabinBlueprint } from "../blueprint/implementation/forest-cabin-blueprint";
import { ForestCabin } from "./implementation/forest-cabin";
import { StoneHammerBlueprint } from "../blueprint/implementation/stone-hammer-blueprint";
import { StoneHammer } from "./implementation/stone-hammer";
import { MortarBlueprint } from "../blueprint/implementation/mortar-blueprint";
import { Mortar } from "./implementation/mortar";

export class TowerBuilder {
	cell: Cell;
	celled(position: Cell) {
		this.cell = position;
		return this;
	}
	buildBlacksmith(tower?: BlacksmithTowerBlueprint) {
		return new BlacksmithTower(this.cell, tower);
	}
	buildFrost(tower?: FrostTowerBlueprint) {
		return new FrostTower(this.cell, tower);
	}
	buildWindmillTurret(tower?: WindmillTurretBlueprint) {
		return new WindmillTurret(this.cell, tower);
	}
	buildYellow(tower?: WitchHouseBlueprint) {
		return new WitchHouse(this.cell, tower);
	}
	buildZapping(tower?: ZappingTowerBlueprint) {
		return new ZappingTower(this.cell, tower);
	}
	buildDrill(tower?: DrillTowerBlueprint) {
		return new DrillTower(this.cell, tower);
	}
	buildLighthouse(tower?: LighthouseBlueprint) {
		return new Lighthouse(this.cell, tower);
	}
	buildStoneHammer(tower?: StoneHammerBlueprint) {
		return new StoneHammer(this.cell, tower);
	}
	buildForestCabin(tower?: ForestCabinBlueprint) {
		return new ForestCabin(this.cell, tower);
	}
	buildMortar(tower?: MortarBlueprint) {
		return new Mortar(this.cell, tower);
	}
}

export class TowerFixtures {
	static get centerTower() {
		return new TowerBuilder().celled(new Cell({ x: 1, y: 2 })).buildBlacksmith(TowerBlueprintFixtures.blacksmith);
	}
	static get bottomLeftTower() {
		return new TowerBuilder()
			.celled(new Cell({ x: 1, y: 2 }))
			.buildWindmillTurret(TowerBlueprintFixtures.windmillTurret);
	}
	static get bottomMiddleTower() {
		return new TowerBuilder()
			.celled(new Cell({ x: 5, y: 3 }))
			.buildWindmillTurret(TowerBlueprintFixtures.windmillTurret);
	}
	static get bottomLeftYellowTower() {
		return new TowerBuilder().celled(new Cell({ x: 3, y: 1 })).buildYellow(TowerBlueprintFixtures.yellow);
	}
	static get middleZappingTower() {
		return new TowerBuilder().celled(new Cell({ x: 6, y: 3 })).buildZapping(TowerBlueprintFixtures.zapping);
	}
}
