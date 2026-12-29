// The cast glow: while a piece casts, its sprite is lit from the bottom up, the lit part's top edge sitting at the
// cast's progress along the sprite's height, and the cast resolves when the light reaches the top. The part the light
// has not reached is slightly darkened and the lit part slightly brightened, so the sprite's average lighting stays
// close to its resource's.
const CAST_SHADE_ALPHA = 0.14;
const CAST_LIGHT_ALPHA = 0.16;
const CAST_EDGE_ALPHA = 0.35;

// What the glow reads from a piece. The render layer must not import the engine's `Caster` trait (an import cycle),
// so a piece is read structurally: anything with a cast in progress glows, unless it sets `showsCastGlow` to false
// (the castle, which casts all battle long).
export type CastGlowSource = {
	castInProgress?: { progress: number; cost: number } | null;
	showsCastGlow?: boolean;
};

// How far the light has climbed, from 0 to 1, or null when the piece shows no glow.
export const castGlowRatio = (piece: CastGlowSource): number | null => {
	if (piece.showsCastGlow === false) return null;
	const cast = piece.castInProgress;
	if (!cast || cast.cost <= 0) return null;
	return Math.min(1, Math.max(0, cast.progress / cast.cost));
};

const silhouettes = new WeakMap<HTMLImageElement, HTMLImageElement>();

// A black copy of the sprite that keeps its alpha, drawn over it to darken only its pixels.
const silhouetteOf = (image: HTMLImageElement): HTMLImageElement | null => {
	const known = silhouettes.get(image);
	if (known) return known;
	if (!image.complete || image.naturalWidth === 0 || typeof document === "undefined") return null;
	const canvas = document.createElement("canvas");
	canvas.width = image.naturalWidth;
	canvas.height = image.naturalHeight;
	const context = canvas.getContext("2d");
	if (!context) return null;
	context.drawImage(image, 0, 0);
	context.globalCompositeOperation = "source-in";
	context.fillStyle = "black";
	context.fillRect(0, 0, canvas.width, canvas.height);
	const silhouette = canvas as unknown as HTMLImageElement;
	silhouettes.set(image, silhouette);
	return silhouette;
};

// Draws the glow over a sprite already drawn: `drawSprite(image, alpha)` redraws that same sprite (same position, turn
// and frame) from `image` at `alpha`, and `box` is where the sprite sits in canvas pixels.
export const drawCastGlow = (
	context: CanvasRenderingContext2D,
	box: { left: number; bottom: number; width: number; height: number },
	ratio: number,
	image: HTMLImageElement,
	drawSprite: (image: HTMLImageElement) => void,
) => {
	const litHeight = box.height * ratio;
	const edge = Math.max(2, Math.round(box.height * 0.04));
	const shade = silhouetteOf(image);
	if (shade && ratio < 1) {
		context.save();
		context.beginPath();
		context.rect(box.left, box.bottom - box.height, box.width, box.height - litHeight);
		context.clip();
		context.globalAlpha = CAST_SHADE_ALPHA;
		drawSprite(shade);
		context.restore();
	}
	if (ratio <= 0) return;
	for (const [height, alpha] of [
		[litHeight, CAST_LIGHT_ALPHA],
		[edge, CAST_EDGE_ALPHA],
	] as const) {
		context.save();
		context.globalCompositeOperation = "lighter";
		context.beginPath();
		context.rect(box.left, box.bottom - litHeight, box.width, height);
		context.clip();
		context.globalAlpha = alpha;
		drawSprite(image);
		context.restore();
	}
};
