import { useEffect, useState } from "react";
import { fullscreenAction } from "./fullscreen-action";

const stroke = {
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 2,
	strokeLinecap: "round",
	strokeLinejoin: "round",
} as const;

// The small button in the top right corner of the page: enters fullscreen, and leaves it again while the page asked
// for it. It is over the page, not the canvas, so the game never sees its clicks. It stays above the login screen.
export function FullscreenButton({ filled }: { filled: boolean }) {
	const [requested, setRequested] = useState(() => document.fullscreenElement !== null);
	useEffect(() => {
		const update = () => setRequested(document.fullscreenElement !== null);
		document.addEventListener("fullscreenchange", update);
		return () => document.removeEventListener("fullscreenchange", update);
	}, []);
	const action = fullscreenAction({ requested, filled });
	if (!action || !document.fullscreenEnabled) return null;
	const exit = action === "exit";
	return (
		<button
			className={`fixed top-6 right-6 z-50 grid size-11 cursor-pointer place-items-center rounded-xl border border-white/10 bg-neutral-800/80 text-neutral-200 shadow-lg shadow-black/40 backdrop-blur transition-all hover:bg-neutral-700 hover:text-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none ${exit ? "opacity-40 hover:opacity-100 focus-visible:opacity-100" : ""}`}
			aria-label={exit ? "Exit fullscreen" : "Enter fullscreen"}
			onClick={(event) => {
				// The button keeps the focus otherwise, and a later Space or Enter would toggle it again.
				event.currentTarget.blur();
				if (exit) document.exitFullscreen().catch(() => undefined);
				else document.documentElement.requestFullscreen().catch(() => undefined);
			}}
		>
			<svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" {...stroke}>
				{exit ? (
					<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
				) : (
					<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
				)}
			</svg>
		</button>
	);
}
