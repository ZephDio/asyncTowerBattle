import { afterGoogleFailure, isValidPseudo } from "./google-sign-in";

const noPlayer = { status: 404, message: "No player is registered with this Google account" };
const nameTaken = { status: 409, message: "Another player already has this name" };
const accountExists = { status: 409, message: "A player is already registered with this Google account" };

describe("isValidPseudo", () => {
	it("takes 2 to 20 characters once trimmed", () => {
		expect(isValidPseudo("")).toBe(false);
		expect(isValidPseudo(" a ")).toBe(false);
		expect(isValidPseudo("ab")).toBe(true);
		expect(isValidPseudo("a".repeat(20))).toBe(true);
		expect(isValidPseudo("a".repeat(21))).toBe(false);
	});
});

describe("afterGoogleFailure", () => {
	it("registers a new Google account from the login tab when a valid pseudo is typed", () => {
		expect(afterGoogleFailure("login", "Zeph", noPlayer)).toEqual({ kind: "register" });
	});

	it("asks for the pseudo in its field when it is empty or invalid", () => {
		expect(afterGoogleFailure("login", "", noPlayer)).toEqual({ kind: "ask-pseudo" });
		expect(afterGoogleFailure("login", "z", noPlayer)).toEqual({ kind: "ask-pseudo" });
	});

	it("says the pseudo is taken, not the email", () => {
		expect(afterGoogleFailure("register", "Zeph", nameTaken)).toEqual({ kind: "pseudo-taken" });
	});

	it("logs in an account that already has a player", () => {
		expect(afterGoogleFailure("register", "Zeph", accountExists)).toEqual({ kind: "login" });
	});

	it("shows any other failure", () => {
		expect(afterGoogleFailure("login", "Zeph", { status: 401, message: "bad" })).toEqual({
			kind: "error",
			message: "bad",
		});
		expect(afterGoogleFailure("register", "Zeph", {})).toEqual({ kind: "error", message: undefined });
	});
});
