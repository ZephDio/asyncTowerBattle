import { Explosion } from "./implementation/explosion";
import { FallenAntler } from "./implementation/fallen-antler";
import { FrostNova } from "./implementation/frost-nova";
import { HammerSlam } from "./implementation/hammer-slam";
import { HealWave } from "./implementation/heal-wave";
import { LighthouseBeam } from "./implementation/lighthouse-beam";
import { PoisonGround } from "./implementation/poison-ground";
import { PowderTrail } from "./implementation/powder-trail";
import { BuffPopup } from "./implementation/buff-popup";
import { SpawnParticle } from "./implementation/spawn-particle";

export type AreaEffect =
	| Explosion
	| PoisonGround
	| HealWave
	| FrostNova
	| FallenAntler
	| PowderTrail
	| LighthouseBeam
	| HammerSlam
	| SpawnParticle
	| BuffPopup;
