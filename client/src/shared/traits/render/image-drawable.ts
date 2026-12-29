import { ImplementsTrait, Subtrait, implementsTrait } from "@ddd-ts/traits";
import { ScreenPosition } from "../../position";

import { TDrawable } from "./drawable";
import { Orientable } from "../engine/core/orientable";
import { Size } from "../../size";
import { TImageVariant } from "./image-variant";
import { TSpriteAnimation } from "./sprite-animation";
import { TBoardOriented } from "../engine/core/board-orientation";
import type { SpriteFrame } from "../../sprite-sheet";

export enum DrawPriority {
	BackGroundScreen = 0,
	BackGroundGrid = 1,
	CarpetStyleGridElement = 2,
	// Effects lying on the ground (fallen antler, poison): over the path tiles, which they can straddle, under pieces
	GroundEffect = 2.5,
	NormalGridElement = 3,
	FlyingGridElement = 4,
	HUD = 5,
	HoverHUD = 6,
	Menu = 7,
}

// How a piece's image is drawn on the opponent's board, where its footprint is mirrored through a point.
export enum EnemyRender {
	// Drawn as on the ally board, or with its own image for the opponent's view when the piece has one: a building
	// redrawn as the other player sees it (the Butchery), instead of turned by π.
	Normal = "normal",
	// Flipped left to right, for pieces whose details depend on their side.
	AxeFlip = "axe-flip",
	// Turned by π (flipped on both axes), for complex shapes that a single flip would not suit.
	FullFlip = "full-flip",
}

// While a piece casts, the part of its sprite the light has not reached is slightly darkened and the lit part slightly
// brightened, so the sprite's average lighting stays close to its resource's.
const CAST_SHADE_ALPHA = 0.14;
const CAST_LIGHT_ALPHA = 0.16;
const CAST_EDGE_ALPHA = 0.35;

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

export const TImageDrawable = (
	image: HTMLImageElement,
	size: Size,
	priority: number,
	enemyRender: EnemyRender = EnemyRender.Normal,
	enemyImage?: HTMLImageElement,
) =>
	Subtrait([TDrawable], (base) => {
		abstract class TImageDrawable extends base {
			drawable = {
				image: image,
				size: size,
				priority: priority,
				enemyRender: enemyRender,
				enemyImage: enemyImage,
			};

			get drawPriority() {
				return this.drawable.priority;
			}

			// A mirrored piece turns by π around its footprint's centre only if it asks for a full flip, a projectile faces
			// its flight angle.
			getImageAngle() {
				if (implementsTrait(this, TBoardOriented)) {
					return this.mirrored && this.drawable.enemyRender === EnemyRender.FullFlip ? Math.PI : undefined;
				}
				if (implementsTrait(this, Orientable)) return this.orientation;
				return undefined;
			}

			draw(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number): void {
				if (
					implementsTrait(this, TBoardOriented) &&
					this.mirrored &&
					this.drawable.enemyRender === EnemyRender.AxeFlip
				) {
					const center = this.getCanvasPosition(context, position);
					context.save();
					context.translate(center.x, center.y);
					context.scale(-1, 1);
					context.translate(-center.x, -center.y);
					this.drawUnflipped(context, position, scale);
					context.restore();
					return;
				}
				this.drawUnflipped(context, position, scale);
			}

			// While the piece casts, its sprite is lit from the bottom up: the lit part's top edge sits at the cast's progress
			// along the sprite's height, and the piece's cast resolves when it reaches the top.
			private drawSprite(
				context: CanvasRenderingContext2D,
				size: Size,
				position: { x: number; y: number },
				image: HTMLImageElement,
				theta?: number,
				frame?: SpriteFrame,
			) {
				this.drawImage(context, size, position, image, theta, frame);
				const piece = this as { castInProgress?: { progress: number; cost: number } | null; showsCastGlow?: boolean };
				if (piece.showsCastGlow === false) return;
				const cast = piece.castInProgress;
				if (!cast || cast.cost <= 0) return;
				const ratio = Math.min(1, Math.max(0, cast.progress / cast.cost));
				const left = position.x - size.width / 2;
				const bottom = position.y + size.height / 2;
				const litHeight = size.height * ratio;
				const edge = Math.max(2, Math.round(size.height * 0.04));
				const shade = silhouetteOf(image);
				if (shade && ratio < 1) {
					context.save();
					context.beginPath();
					context.rect(left, bottom - size.height, size.width, size.height - litHeight);
					context.clip();
					context.globalAlpha = CAST_SHADE_ALPHA;
					this.drawImage(context, size, position, shade, theta, frame);
					context.restore();
				}
				if (ratio <= 0) return;
				context.save();
				context.globalCompositeOperation = "lighter";
				context.beginPath();
				context.rect(left, bottom - litHeight, size.width, litHeight);
				context.clip();
				context.globalAlpha = CAST_LIGHT_ALPHA;
				this.drawImage(context, size, position, image, theta, frame);
				context.restore();
				context.save();
				context.globalCompositeOperation = "lighter";
				context.beginPath();
				context.rect(left, bottom - litHeight, size.width, edge);
				context.clip();
				context.globalAlpha = CAST_EDGE_ALPHA;
				this.drawImage(context, size, position, image, theta, frame);
				context.restore();
			}

			private drawUnflipped(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number): void {
				const size = this.getCanvasSize(context, this.drawable.size.width, this.drawable.size.height, scale);
				const canvasPosition = this.getCanvasPosition(context, position);
				const sprite = implementsTrait(this, TSpriteAnimation) ? this.getSpriteFrame() : null;
				if (sprite) {
					this.drawSprite(context, size, canvasPosition, sprite.image, this.getImageAngle(), sprite.frame);
					return;
				}
				const variant = implementsTrait(this, TImageVariant) ? this.getImageVariant() : null;
				if (variant) {
					this.drawSprite(context, size, canvasPosition, variant.image, variant.theta);
					return;
				}
				const enemyImage =
					implementsTrait(this, TBoardOriented) && this.mirrored ? this.drawable.enemyImage : undefined;
				this.drawSprite(context, size, canvasPosition, enemyImage ?? this.drawable.image, this.getImageAngle());
			}
		}
		return TImageDrawable;
	});

export const HTImageDrawable = Subtrait([TImageDrawable(new Image(), { width: 0, height: 0 }, 0)], (base, Props) => {
	return class HTImageDrawable extends base {
		constructor(props: { imageDrawable: ImplementsTrait<ReturnType<typeof TImageDrawable>> } & typeof Props) {
			super(props);
			this.draw = props.imageDrawable.draw;
			this.drawable = props.imageDrawable.drawable;
		}
	};
});
