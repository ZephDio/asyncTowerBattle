const params = typeof location !== "undefined" ? new URLSearchParams(location.search) : undefined;

// Dev science mode, turned on by opening the game with `?devs`: everything `?dev` does, and the army holds every
// science from the start, so every gated piece is offered.
export const DEV_SCIENCES = params?.has("devs") ?? false;

// Dev start mode, turned on by opening the game with `?dev` in the URL (`pnpm start:dev`): plenty of gold and flat
// rarity odds from the first round, to try pieces out quickly.
export const DEV_START = DEV_SCIENCES || (params?.has("dev") ?? false);
