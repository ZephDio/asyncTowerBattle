import { useEffect, useState } from "react";

// Whether the page fills the screen. The browser's own F11 only resizes the window: it fires no `fullscreenchange`,
// and `display-mode: fullscreen` matches in browsers that report it, so a window as large as the screen counts too, on
// a computer. A phone's page is as large as its screen without being fullscreen, and keeps its buttons.
const isFullscreen = () =>
	document.fullscreenElement !== null ||
	window.matchMedia("(display-mode: fullscreen)").matches ||
	(window.matchMedia("(pointer: fine)").matches &&
		window.innerWidth >= screen.width &&
		window.innerHeight >= screen.height);

export function useFullscreen() {
	const [fullscreen, setFullscreen] = useState(isFullscreen);
	useEffect(() => {
		const update = () => setFullscreen(isFullscreen());
		const display = window.matchMedia("(display-mode: fullscreen)");
		window.addEventListener("resize", update);
		document.addEventListener("fullscreenchange", update);
		display.addEventListener("change", update);
		return () => {
			window.removeEventListener("resize", update);
			document.removeEventListener("fullscreenchange", update);
			display.removeEventListener("change", update);
		};
	}, []);
	return fullscreen;
}
