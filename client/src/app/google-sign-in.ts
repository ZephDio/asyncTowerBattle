export type AuthTab = "login" | "register";

// Same rules as the server's playerName.
export const NAME_LENGTH = { min: 2, max: 20 };

export const isValidPseudo = (pseudo: string) =>
	pseudo.trim().length >= NAME_LENGTH.min && pseudo.trim().length <= NAME_LENGTH.max;

export const PSEUDO_HINT = `Pick a pseudo of ${NAME_LENGTH.min} to ${NAME_LENGTH.max} characters to create your player`;

export type GoogleFailure = { status?: number; message?: string };

// What to do once the server refused a Google attempt.
export type GoogleNext =
	// The Google account has no player yet and a valid pseudo is typed: create it with that pseudo.
	| { kind: "register" }
	// The pseudo is missing or invalid: ask for it in its field and keep the credential.
	| { kind: "ask-pseudo" }
	// Another player has this pseudo: say so in its field and keep the credential.
	| { kind: "pseudo-taken" }
	// The Google account already has a player: log in with it.
	| { kind: "login" }
	| { kind: "error"; message?: string };

// `attempt` is what was just tried: "login" on the Log in tab, "register" on the Register tab or once the pseudo was
// given for a credential kept after a refusal.
export const afterGoogleFailure = (attempt: AuthTab, pseudo: string, failure: GoogleFailure): GoogleNext => {
	if (attempt === "login" && failure.status === 404)
		return isValidPseudo(pseudo) ? { kind: "register" } : { kind: "ask-pseudo" };
	if (attempt === "register" && failure.status === 409) {
		if (/\bname\b/i.test(failure.message ?? "")) return { kind: "pseudo-taken" };
		return { kind: "login" };
	}
	return { kind: "error", message: failure.message };
};
