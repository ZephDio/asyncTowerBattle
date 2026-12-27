// Set when the game is opened with `?debug`, as the game MCP server (.agents/mcp/server.py) does. Kept apart from the
// bridge so the engine can read it without importing the bridge.
export const DEBUG_BRIDGE = typeof location !== "undefined" && new URLSearchParams(location.search).has("debug");

// Debug runs have no shop entrance (the animations after a battle, which lock the shop for a moment) unless opened with
// `?growth` too.
export const SKIP_GROWTH_ANIMATION =
	DEBUG_BRIDGE && typeof location !== "undefined" && !new URLSearchParams(location.search).has("growth");
