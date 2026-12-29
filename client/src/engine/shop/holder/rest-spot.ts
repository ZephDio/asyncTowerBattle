import { ScreenPosition } from "../../../shared/position";

// Where a piece in hand rests when no pointer is on screen to hold it under (a finger that lifted): under the army grid,
// left of the reserve tab, in the free grass. In screen units, so it is the same on any window size.
export const HELD_REST_POSITION = new ScreenPosition({ x: 46, y: 6.4 });

// Where the held piece is drawn: under the pointer, or at rest when there is none.
export const heldPosition = (pointer: ScreenPosition | null, rest = HELD_REST_POSITION) => pointer ?? rest;
