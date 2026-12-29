import { GameWrapper } from "../../engine/wrap";
import { Cell, ScreenPosition } from "../../shared/position";
import { Size } from "../../shared/size";
import { Renderer } from "../renderer";
import { GROUND_EXTRA, LANDSCAPE_HEIGHT, LANDSCAPE_WIDTH, type Landscape, paintLandscape } from "./landscape";

export const proportion = 16 / 9;
// The screen's height in units (a hundredth of its width, y going up from the bottom).
export const SCREEN_HEIGHT = 100 / proportion;

// The canvas backing store is never wider than this, however large or dense the screen: past it the browser scales
// the canvas up, as a 4K screen would otherwise redraw four times the pixels every frame.
export const MAX_RENDER_WIDTH = 2560;

// How long the backdrop takes to scroll between the shop's view and the battle's.
const BACKDROP_SCROLL_MS = 700;

export const PercentToReal = (position: { x: number; y: number }) => {
	return new ScreenPosition({
		x: position.x,
		y: position.y / proportion,
	});
};

export function getRelativePositionPercent(position: ScreenPosition, size: Size, percent: { x: number; y: number }) {
	return new ScreenPosition({
		x: position.x + (size.width / 100) * (percent.x - 50),
		y: position.y + (size.height / 100) * (percent.y - 50),
	});
}

export class CanvasRenderer implements Renderer {
	public context: CanvasRenderingContext2D;
	private stopped = false;
	constructor(
		public gameWrap: GameWrapper,
		public container: HTMLElement,
		public canvas: HTMLCanvasElement,
	) {
		const context = this.canvas.getContext("2d");
		if (!context) throw new Error();
		this.context = context;
	}

	async draw() {
		const { grids, renderables, backdrops = [] } = this.gameWrap.getRenderState();
		this.drawBackGround();
		for (const backdrop of backdrops) backdrop.render(this.context);
		for (const { grid, drawables, transform } of grids) {
			this.context.save();
			transform?.(this.context);
			grid.render(this.context);
			const gridElementDrawables = grid.getDrawables();
			[...gridElementDrawables, ...drawables]
				.sort((drawableA, drawableB) => {
					let positionA = drawableA.position.clone();
					let positionB = drawableB.position.clone();
					if (drawableA.position instanceof Cell) {
						positionA = grid.cellToGrid(drawableA.position);
					}
					if (drawableB.position instanceof Cell) {
						positionB = grid.cellToGrid(drawableB.position);
					}
					return positionB.y - positionA.y;
				})
				.sort((drawableA, drawableB) => drawableA.drawPriority - drawableB.drawPriority)
				.map((drawable) => drawable.render(this.context, grid));
			this.context.restore();
		}
		// A grid hover effect can leave the context translucent; the HUDs on top are drawn opaque.
		this.context.globalAlpha = 1;
		renderables
			.sort((drawableA, drawableB) => drawableA.drawPriority - drawableB.drawPriority)
			.map((drawable) => drawable.render(this.context));
	}

	// The landscape, painted once in a small canvas (its clouds, birds and flags move each frame) and scaled up with hard pixels.
	private landscape: Landscape | null = null;

	// The landscape row at the top of the screen: 0 in the shop, GROUND_EXTRA in battle, eased between the two.
	private scroll = { from: 0, to: 0, start: 0 };

	private landscapeTop(now: number) {
		const scene = this.gameWrap.backdropScene();
		const target = scene === "battle" ? GROUND_EXTRA : 0;
		if (target !== this.scroll.to) {
			this.scroll = { from: this.landscapeTopAt(now), to: target, start: now };
		}
		return Math.round(this.landscapeTopAt(now));
	}

	private landscapeTopAt(now: number) {
		const { from, to, start } = this.scroll;
		const progress = Math.min(1, Math.max(0, (now - start) / BACKDROP_SCROLL_MS));
		const eased = progress * progress * (3 - 2 * progress);
		return from + (to - from) * eased;
	}

	drawBackGround() {
		this.landscape ??= paintLandscape();
		this.context.imageSmoothingEnabled = false;
		const top = this.landscapeTop(performance.now());
		this.context.drawImage(
			this.landscape.draw(performance.now() / 1000),
			0,
			top,
			LANDSCAPE_WIDTH,
			LANDSCAPE_HEIGHT,
			0,
			0,
			this.canvas.width,
			this.canvas.height,
		);
	}

	// Ends the draw loop; a frame already waiting does not draw again.
	stop() {
		this.stopped = true;
	}

	init() {
		const render = async () => {
			if (this.stopped) return;
			const before = new Date();
			this.sizeGame();
			this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
			await this.draw();
			if (this.stopped) return;
			const after = new Date();
			const diff = after.getTime() - before.getTime();
			await new Promise((res: any) => setTimeout(() => res(), 15 - diff));
			if (this.stopped) return;
			window.requestAnimationFrame(render);
		};
		render();
	}

	// The canvas's top left corner in page pixels. offsetLeft/offsetTop would be relative to the nearest positioned
	// ancestor, which the React layout around the canvas can introduce.
	pageOrigin() {
		const { left, top } = this.canvas.getBoundingClientRect();
		return { x: left, y: top };
	}

	// The canvas's size in page (CSS) pixels, which is not its backing store's size on a dense or very large screen.
	pageSize() {
		const { width, height } = this.canvas.getBoundingClientRect();
		return { width, height };
	}

	// The largest 16:9 canvas the container holds, centered by the container: the whole window when it is 16:9. Its
	// backing store follows the screen's pixel density up to MAX_RENDER_WIDTH, and the context starts every frame from
	// its default state, as resizing the canvas used to reset it.
	sizeGame() {
		const box = this.container.getBoundingClientRect();
		const pageWidth = Math.max(1, Math.floor(Math.min(box.width, box.height * proportion)));
		const pageHeight = Math.max(1, Math.round(pageWidth / proportion));
		const density = Math.min(window.devicePixelRatio || 1, MAX_RENDER_WIDTH / pageWidth);
		const width = Math.max(1, Math.round(pageWidth * density));
		const height = Math.max(1, Math.round(width / proportion));
		const { style } = this.canvas;
		const cssWidth = `${pageWidth}px`;
		const cssHeight = `${pageHeight}px`;
		if (style.width !== cssWidth) style.width = cssWidth;
		if (style.height !== cssHeight) style.height = cssHeight;
		if (this.canvas.width !== width) this.canvas.width = width;
		if (this.canvas.height !== height) this.canvas.height = height;
		this.context.reset();
	}
}
