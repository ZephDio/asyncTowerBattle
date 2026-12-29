import { useEffect, useState } from "react";

// A phone held upright fits a tiny 16:9 canvas: it asks to be turned sideways. It covers the game only (the buttons and
// the login screen stay above it). A window of a computer, whose pointer is
// fine, never sees it, whatever its shape.
const UPRIGHT_TOUCH = "(orientation: portrait) and (pointer: coarse)";

export function RotateHint() {
	const [upright, setUpright] = useState(() => window.matchMedia(UPRIGHT_TOUCH).matches);
	useEffect(() => {
		const query = window.matchMedia(UPRIGHT_TOUCH);
		const update = () => setUpright(query.matches);
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);
	if (!upright) return null;
	return (
		<div className="fixed inset-0 z-[15] flex flex-col items-center justify-center gap-4 bg-black p-8 text-center">
			<p className="font-title text-2xl text-amber-100">Turn your phone sideways to play</p>
		</div>
	);
}
