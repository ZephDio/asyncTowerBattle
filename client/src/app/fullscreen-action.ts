export type FullscreenState = {
	// `document.fullscreenElement !== null`: fullscreen the page asked for, which it can leave.
	requested: boolean;
	// The page fills the screen (`useFullscreen`), asked for or by the browser's own F11.
	filled: boolean;
};

// What the button does: enter fullscreen, leave the one the page asked for, or nothing when the browser's F11 filled
// the screen, which only F11 can undo.
export function fullscreenAction({ requested, filled }: FullscreenState): "enter" | "exit" | null {
	if (requested) return "exit";
	return filled ? null : "enter";
}
