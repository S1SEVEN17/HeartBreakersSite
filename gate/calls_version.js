// HB CALLS (TEST) - PUBLISHED VERSION (Dec 4 2026, user: "Add a prompt to update to the test script when available.")
// Bump CALLS_LATEST in the same commit as every pushed calls/HB Calls (Test).user.js: it deploys with the Worker and the
// CallRoom sends it in every state message (callroom.js snap -> `latest`), so scripts older than this show the
// "Update available" card + toast within seconds of the deploy (no extra request from the script).
export const CALLS_LATEST = "0.3.8";
