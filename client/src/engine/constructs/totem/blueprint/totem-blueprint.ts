import { BakeryBlueprint } from "./implementation/bakery-blueprint";
import { BosquetBlueprint } from "./implementation/bosquet-blueprint";
import { FletcheryBlueprint } from "./implementation/fletchery-blueprint";
import { RatNestBlueprint } from "./implementation/rat-nest-blueprint";
import { ReserveGranaryBlueprint } from "./implementation/reserve-granary-blueprint";
import { BreweryBlueprint } from "./implementation/brewery-blueprint";
import { CropsFieldBlueprint } from "./implementation/crops-field-blueprint";
import { CornFieldBlueprint } from "./implementation/corn-field-blueprint";
import { MineBlueprint } from "./implementation/mine-blueprint";
import { AnvilTotemBlueprint } from "./implementation/anvil-blueprint";
import { WindmillBlueprint } from "./implementation/windmill-blueprint";
import { GobelinPortalBlueprint } from "./implementation/gobelin-portal-blueprint";
import { PowderMagazineBlueprint } from "./implementation/powder-magazine-blueprint";
import { RedObeliskBlueprint } from "./implementation/red-obelisk";
import { CauldronBlueprint } from "./implementation/cauldron-blueprint";
import { ButcheryBlueprint } from "./implementation/butchery-blueprint";
import { StonemasonBlueprint } from "./implementation/stonemason-blueprint";

export type AnyTotemBlueprint =
	| AnvilTotemBlueprint
	| GobelinPortalBlueprint
	| WindmillBlueprint
	| CropsFieldBlueprint
	| CornFieldBlueprint
	| BakeryBlueprint
	| MineBlueprint
	| BreweryBlueprint
	| PowderMagazineBlueprint
	| RedObeliskBlueprint
	| BosquetBlueprint
	| FletcheryBlueprint
	| RatNestBlueprint
	| ReserveGranaryBlueprint
	| StonemasonBlueprint
	| ButcheryBlueprint
	| CauldronBlueprint;
