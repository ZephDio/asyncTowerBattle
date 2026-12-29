import { useCallback, useEffect, useState } from "react";
import { logout, resumeSession } from "../auth/auth-api";
import { type Player, type Session, storedTokens } from "../auth/session";
import { DEBUG_BRIDGE } from "../debug/debug-flag";
import { openTutorialOnFirstTime } from "./first-time-steps";
import { FullscreenButton } from "./fullscreen-button";
import { GameCanvas } from "./game-canvas";
import { HelpButton } from "./help-button";
import type { GameLink } from "../control/input-to-intent-translator";
import { LoginScreen } from "./login-screen";
import { playerSteps } from "./player-steps";
import { MenuToggle, SideMenu } from "./side-menu";
import { RotateHint } from "./rotate-hint";
import { useFullscreen } from "./use-fullscreen";

// "resuming" while the stored session is being checked, "choosing" while the login screen is up.
export type Account =
	| { kind: "resuming" }
	| { kind: "choosing" }
	| { kind: "guest" }
	| { kind: "player"; player: Player };

// Debug runs, such as the headless game tools, never show the login screen: they resume the stored session, which the
// tools put there to play as a registered player, and play as a guest without one.
const initialAccount: Account = DEBUG_BRIDGE && !storedTokens() ? { kind: "guest" } : { kind: "resuming" };
const withoutSession: Account = DEBUG_BRIDGE ? { kind: "guest" } : { kind: "choosing" };

export function App() {
	const [menuOpen, setMenuOpen] = useState(false);
	// In fullscreen the game is the whole screen: the buttons and the menu over it are hidden.
	const fullscreen = useFullscreen();
	const closeMenu = useCallback(() => setMenuOpen(false), []);
	const [account, setAccount] = useState<Account>(initialAccount);
	const [game, setGame] = useState<GameLink | null>(null);

	useEffect(() => {
		if (initialAccount.kind !== "resuming") return;
		resumeSession()
			.catch(() => undefined)
			.then((session) => setAccount(session ? { kind: "player", player: session.player } : withoutSession));
	}, []);

	// The player's running game is offered in the main menu once they are logged in, and withdrawn when they are not.
	useEffect(() => {
		if (!game || account.kind === "resuming" || account.kind === "choosing") return;
		game.send({ intent: account.kind === "player" ? "load-saved-game" : "forget-saved-game" });
	}, [game, account]);

	// The tutorial opens by itself the first time a registered player connects, and each time a guest starts playing: a
	// guest has no account to remember it. Debug runs, such as the headless game tools, never get it: it would cover the
	// game they drive.
	const guest = account.kind === "guest";
	const playerId = account.kind === "player" ? account.player.id : undefined;
	useEffect(() => {
		if (!game || DEBUG_BRIDGE) return;
		let current = true;
		// A player who logged out while their steps were being read gets nothing.
		const open = () => {
			if (current) game.send({ intent: "open-tutorial" });
			return current;
		};
		if (guest) open();
		else if (playerId) openTutorialOnFirstTime(playerSteps(), open);
		return () => {
			current = false;
		};
	}, [game, guest, playerId]);

	const onSession = useCallback((session: Session) => setAccount({ kind: "player", player: session.player }), []);
	const logOut = useCallback(() => {
		setMenuOpen(false);
		setAccount({ kind: "choosing" });
		logout();
	}, []);

	return (
		<div className="h-dvh w-screen overflow-hidden bg-black">
			{/* Mounted from the start and never unmounted: the login screen covers it. */}
			<GameCanvas onStart={setGame} />
			{!fullscreen && (
				<>
					<HelpButton game={game} />
					<SideMenu open={menuOpen} onClose={closeMenu} account={account} onLogOut={logOut} />
					<MenuToggle open={menuOpen} onToggle={() => setMenuOpen(!menuOpen)} />
				</>
			)}
			{account.kind === "choosing" && (
				<LoginScreen onSession={onSession} onGuest={() => setAccount({ kind: "guest" })} />
			)}
			<FullscreenButton filled={fullscreen} />
			<RotateHint />
		</div>
	);
}
