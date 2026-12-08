// Layout constants shared by the composition and the app-side players.

// In-call safe areas (distances from each edge, in slide units at 1920 wide):
// badges along the top, the spotlight camera tile bottom left, guests in the
// bottom-right corner and the dock between them.
export const CALL_SAFE = { copyTop: 140, copyBottom: 328, visTop: 88, visBottom: 192, visLeft: 990, visRight: 40 };

// Composition height for a box, clamped so extreme shapes letterbox instead of
// stretching the layout.
export const compHeightFor = (w, h) => (w > 0 ? Math.max(860, Math.min(1500, Math.round((1920 * h) / w))) : 1080);

// Mode layouts draw on a fixed canvas. It matches the area a live call leaves
// free at 1920 x 1080 (below the badges, above the camera tile, guests and
// dock), so slides show at full size during a call. Shown alone, the same
// canvas is centred with more room above and below.
export const CANVAS = { w: 1700, h: 680 };
// Distances from each edge kept clear in a call (slide units at 1920 wide).
export const CALL_BOX = { left: 110, right: 110, top: 104, bottom: 296 };
