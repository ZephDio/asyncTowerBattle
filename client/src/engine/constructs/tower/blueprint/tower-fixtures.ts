import { BlacksmithTowerBlueprint } from "./implementation/blacksmith-tower-blueprint";
import { DrillTowerBlueprint } from "./implementation/drill-tower-blueprint";
import { ForestCabinBlueprint } from "./implementation/forest-cabin-blueprint";
import { LighthouseBlueprint } from "./implementation/lighthouse-blueprint";
import { MortarBlueprint } from "./implementation/mortar-blueprint";
import { StoneHammerBlueprint } from "./implementation/stone-hammer-blueprint";
import { WindmillTurretBlueprint } from "./implementation/windmill-turret-blueprint";
import { WitchHouseBlueprint } from "./implementation/witch-house-blueprint";
import { ZappingTowerBlueprint } from "./implementation/zapping-tower-blueprint";

export class TowerBlueprintBuilder {
	buildYellow() {
		return new WitchHouseBlueprint({});
	}
	buildBlacksmith() {
		return new BlacksmithTowerBlueprint({});
	}
	buildWindmillTurret() {
		return new WindmillTurretBlueprint({});
	}
	buildZapping() {
		return new ZappingTowerBlueprint({});
	}
	buildDrill() {
		return new DrillTowerBlueprint({});
	}
	buildLighthouse() {
		return new LighthouseBlueprint({});
	}
	buildStoneHammer() {
		return new StoneHammerBlueprint({});
	}
	buildForestCabin() {
		return new ForestCabinBlueprint({});
	}
	buildMortar() {
		return new MortarBlueprint({});
	}
}

export class TowerBlueprintFixtures {
	static get windmillTurret() {
		return new TowerBlueprintBuilder().buildWindmillTurret();
	}
	static get blacksmith() {
		return new TowerBlueprintBuilder().buildBlacksmith();
	}

	static get yellow() {
		return new TowerBlueprintBuilder().buildYellow();
	}
	static get zapping() {
		return new TowerBlueprintBuilder().buildZapping();
	}
	static get drill() {
		return new TowerBlueprintBuilder().buildDrill();
	}
	static get lighthouse() {
		return new TowerBlueprintBuilder().buildLighthouse();
	}
	static get stoneHammer() {
		return new TowerBlueprintBuilder().buildStoneHammer();
	}
	static get forestCabin() {
		return new TowerBlueprintBuilder().buildForestCabin();
	}
	static get mortar() {
		return new TowerBlueprintBuilder().buildMortar();
	}
}
