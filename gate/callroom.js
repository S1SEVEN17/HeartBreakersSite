/* ============================================================================
 * HB CALLS (TEST) — Hub backend: the CallRoom Durable Object + /calls/* routes
 *
 * (Dec 3 2026, user: "I want to create this calling script, but I want it to be in a secondary script that works
 * alongside the Suite when installed, this is only for testing and will eventually be embedded into the Suite
 * script." + the rules picked from the approved mockups - see the script "HB Calls (Test)" (calls/ in this repo) and
 * the project memory area "hb-calls-module".)
 *
 * WHAT IT IS
 *   One CallRoom per faction. It is the ONE referee for war hit calls: every call / cancel / release goes through it,
 *   one message at a time (a Durable Object handles one event at a time), so two members can never both win the same
 *   target. Every change is pushed at once to every connected tester over WebSocket (hibernation API - the object
 *   sleeps between messages), with a numbered `seq` so a late message can never undo a newer one.
 *   It is SEPARATE from the Chain Watch room (chainroom.js): that room allowed one connection per member (until Dec 4 2026), and a second
 *   connection from the test script would knock the Suite's Chain Watch offline.
 *
 * RULES (user's decisions, Dec 3 2026)
 *   - 1 call per member; first tap wins ("taken" otherwise); calling another target needs a second tap (switch).
 *   - Enemies in hospital (or jail) can be called = QUEUED. A queued call becomes live when they come out (alert to
 *     the caller: "out" or "revived" when it was well before the timer).
 *   - Travelling enemies can't be called. Abroad enemies can be called ONLY by members in the same country, and
 *     members abroad can only call enemies in that country (both directions).
 *   - A LIVE call is released when its target becomes unavailable for ANY reason (hospital, jail, federal,
 *     travelling): the caller's own win (the script reads Torn's fight result), a status change seen in any tester's
 *     war list, or the Hub's own read below. A loss / stalemate / escape keeps the call.
 *   - A call is released when the CALLER becomes unavailable: hospital, jail, federal, travelling, or Offline 5+ min.
 *   - Leaders can clear anyone's call.
 *
 * TORN API (Hub key HUB_TORN_KEY, V2, key in the Authorization header, comment "HB Calls"):
 *   while a ranked war is matched AND (a tester is connected or a call exists), every 30 s:
 *     faction/{enemy}/members (their status + where they are) and faction/members (our callers' status / last action)
 *   = 4 calls a minute at most; nothing at all while nobody is connected and no call is open.
 *
 * CAT (0.2.0, Dec 3 2026 - user: "Is there a way I can make this compatible with the CAT calling system while we
 *   transition over to using the Suite as a primary method?", picked options 1 + 2 with source labels; "2. Yes" =
 *   testers who have CAT pass CAT's calls to the Hub). Testers whose war list shows CAT's buttons send what CAT shows
 *   as called ("cat": [[tid, caller name, mine, target name]], the whole list, only on a change + every 30 s while
 *   something is called). The room keeps the latest list (S.cat, last report wins - every CAT user sees the same CAT
 *   state), pushes it to every tester (so testers WITHOUT CAT see CAT calls, labelled CAT), and refuses an HB call on a
 *   target CAT shows as called by someone else (why "cat") - first tap wins across both systems. The list goes stale
 *   (and is dropped) 2 min after the last report. The Hub never talks to CAT's server and never sees a CAT login.
 *
 * 0.3.0 (Dec 4 2026, user picked "1-4, 7, 8, 13" from the calling brainstorm, after mockups):
 *   RALLY ("1. no limit"): other members JOIN a live call (c.j = {pid: name}, any number; one rally per member at a
 *     time). Joining isn't a call. Joiners drop off when the call ends, or when they become unavailable themselves
 *     (same rules as a caller). Message "join" {tid} toggles; event {k:"join", on, n}.
 *   CHAIN BONUS ("All, but leadership can remove called bonuses. All bonuses count. Warn of bonuses the same as the
 *     chain watching script"): the Chain Watch room (chainroom.js) owns the bonus - it pushes {cur, next, warn, pid,
 *     name} here (/chain) whenever the chain count or the bonus holder changes (no Torn requests), and "bonus"
 *     {do:"claim"|"drop"} from a tester is passed to its /calls-bonus: anyone claims the NEXT bonus for themselves
 *     (first claim wins), the holder or a leader removes it. The Suite shows the same holder.
 *   IDLE CALLERS ("Last Action > 10 minutes = prompt user for response, clear call if no response"): from the 30 s
 *     faction/members read the room knows each caller's last action. 10+ min -> event {k:"ask"} (the caller's script
 *     asks "still on X?") and c.idle = minutes (others see the call fade with a timer); no "keep" within 60 s ->
 *     released (why "c_idle"). "keep" holds it for another 10 min.
 *
 * 0.3.2 (Dec 4 2026) NEED HELP (user: "Any attack page, send to everyone."): message "help" {tid, tname} from any
 *   attack page -> event {k:"help"} to every tester (Join = the caller's rally, or Attack when nobody called the target).
 *   One request per member every 2 minutes.
 *
 * Suite 0.3.49 (Dec 10 2026) ASSIST REQUESTS replace NEED HELP. User: "CAT has "Assist" buttons ... How can we implement
 *   these into Suite calling system" -> the approved mockups: from the attack page a member asks the faction for help on
 *   that target - Smoke, Tear Gas, Pepper Spray, Flash Grenade or Help (S.as = {tid: {tid, tname, kind, pid, name, at,
 *   fs, j}}). "Assist Requests end when the enemy dies, or when the fight ends. (All attackers die). Requests can also be
 *   cleared by the person who initiated it." · "When an attack begins, it has 5 minutes to complete. People who join an
 *   attack share that same 5 minute window and it does not increase." -> fs = when the asker's fight started (their
 *   attack page reports it); the request ends at fs + 5 min - paused until then (at most 10 min). Members
 *   who tap Assist / Help on the war page join it (j = {pid: name}); everyone in it who loses / stalemates / runs
 *   out of time is "out" (o = {pid: 1}) - all of them out = the fight is over. Message "as" {do: ask|fs|join|out|end}
 *   -> event {k:"as"} (on/off) and {k:"asj"} (someone joined). One request per member and one per target.
 *
 * IDENTITY: the script gets a session token from /cw/hello (the Chain Watch hello - client-reported {pid, faction},
 *   checked against the Hub's member list; no Torn key is ever sent) and opens /calls/ws?token=... The same token is
 *   used by /calls/sync (the no-WebSocket fallback; since 0.2.4 a long poll - held up to 20 s until something changes).
 * ========================================================================== */
import { verifyToken, leaderPos, cwStub } from "./chainroom.js";
import { CALLS_LATEST } from "./calls_version.js";   // (Dec 4 2026) the published HB Calls version -> its update prompt
import { rawKeep } from "./rawkeep.js";   // 💾 (Dec 18 2026) Torn answers kept as read - see rawkeep.js
const RAW_ROOM_GAP_MS = 60 * 1000;          // this room reads every 10-15 s: the newest answer is kept once a minute

const TORN_COMMENT = "HB Calls";
// (Dec 10 2026, user: "Hub cadence is fine how you suggested it" - "15 s pre-war, 10 s during the war, from war announcement
// until the end") the Hub's reads (enemy + our members, 2 Torn calls) run the WHOLE war window - from the moment the war
// is announced (the worker's "Right now" run sees it and wakes this room, callsWake) until it ends - whether or not anyone
// is connected or calling. Every read carries Torn's `timestamp` (tornGet), which skips Torn's ~30 s response cache:
// the Dec 2026 cache check showed both member lists change 5 s apart with it (no global cache), so each read is current.
// (This replaces the old 30 s / 2 min reads AND the Suite 0.3.48 "landing checks" - with a read at least every 15 s, a
// separate read at each traveller's landing time adds nothing.)
const READ_WAR_MS = 10e3;                   // once the war has started
const READ_PREWAR_MS = 15e3;                // announced, not started yet
const OFFLINE_RELEASE_MS = 5 * 60e3;        // caller Offline for this long -> call released
const CLIENT_TRUST_MS = 60e3;               // a tester's fresh status report beats an older-looking Hub read for this long
const REVIVE_EARLY_S = 60;                  // out of hospital this much before the timer = "revived"
const MAX_LOG = 40;
const CAT_STALE_MS = 120e3;                 // (0.2.0) CAT calls nobody has reported for this long are dropped
const IDLE_ASK_MS = 10 * 60e3;              // (0.3.0) caller's last action this long ago -> "still on it?"
const IDLE_ANSWER_MS = 60e3;                // (0.3.0) no answer within this -> call released
// (Suite 0.3.41, user: "These timers should be adjustable by leadership in the suite and hub.") the three caller timers
// above are now the DEFAULTS; leaders set them in the Suite (⚙ Settings -> 📞 Calls) or the Hub (calls.html), saved in
// D1 oc_config 'calls' {offMin, idleMin, answerSec} (with who / when). The room reads it at most once a minute, and at
// once when a leader saves (POST /config from the worker). Every script gets them in its state (cfg).
// (0.3.41) idleMin = AWAY: offline or idle this long -> "still on it?" (offline no longer has its own timer)
// (0.3.41) hospMin = a caller in hospital this long -> "still on it?" (hospital no longer releases the call at once)
export const CALLS_DEFAULT_CONFIG = { idleMin: IDLE_ASK_MS / 60e3, hospMin: 5, answerSec: IDLE_ANSWER_MS / 1e3 };
// (Dec 10 2026) the worker's "Right now" run calls this whenever a ranked war is announced or running, so the room's
// reads start at the announcement even if nobody has opened Torn yet (and pick up again after a Worker restart)
export async function callsWake(env) { try { if (env.CALLROOM) await stub(env).fetch("https://do/wake", { method: "POST" }); } catch (e) { /* next run */ } }
// =====================================================================================================================
// 🔌 WAR CALLING ON / OFF + TESTERS (Dec 27 2026, user: "I want to fully disable the war calling features, switching back
// to CAT for now. Keep them built, but I want to hide all Suite UI elements and changes that come with it ... Add a toggle
// on the HUB for leaders to enable/disable this" -> "Termed War - This can remain. Testing while turned off - Add a
// whitelist for users who calls are enabled for during testing." -> "Build and publish as required update.")
// D1 oc_config (env 'prod', k 'calls_on'): {on: bool, testers: [{pid, name, by, at}]} - leaders set it on the Hub's
// Calls settings page (worker.js callsLeaderRoute "gate"). Nothing saved yet = OFF (the faction uses CAT).
//   - the Suite asks GET /calls/gate?pid=<its userID> on every page load -> {on: this member may use calling, all}
//     and starts its calling module only when on (otherwise Torn's war pages are left to CAT / FFScouter / Torn)
//   - this room refuses a connection, a long poll or any message from a member the switch doesn't allow ({t: "off"}),
//     and on a save closes their open connections and clears their calls - an old Suite or the retired HB Calls (Test)
//     can't call while it's off. Testers only ever meet other testers here.
// No Torn call. The whitelist holds member ids + names only.
// =====================================================================================================================
let GATE = { at: 0, v: null };
export async function callsGate(env, force) {
  if (!force && GATE.v && Date.now() - GATE.at < 30e3) return GATE.v;
  let v = { on: false, testers: [] }, by = "", ts = 0;
  try { const row = await env.OC_DB.prepare("SELECT v, by, ts FROM oc_config WHERE env = 'prod' AND k = 'calls_on'").first();
    if (row) { const x = JSON.parse(row.v) || {}; v = { on: x.on === true, testers: Array.isArray(x.testers) ? x.testers.filter(t => t && Number(t.pid) > 0) : [] }; by = row.by || ""; ts = Number(row.ts) || 0; } }
  catch (e) { if (GATE.v) return GATE.v; }                                  // storage hiccup: the last known switch
  GATE = { at: Date.now(), v: Object.assign(v, { set_by: by, set_at: ts }) };
  return GATE.v;
}
export const gateAllows = (g, pid) => !!g && (g.on === true || (g.testers || []).some(t => Number(t.pid) === Number(pid)));
export async function callsConfigPushed(env) { try { return (await (await stub(env).fetch("https://do/config", { method: "POST" })).json()).ok === true; } catch (e) { return false; } }
// (Dec 4 2026, user: "Allow multiple connections instead of replacing them for the calling script.") A member may keep
// several live connections (two browsers, PDA + PC, several tabs). Only past this many is their OLDEST one closed
// (code 4000 "replaced", which HB Calls already treats as "connected in another tab" and doesn't retry), so a leaked
// or forgotten tab can't pile up connections forever.
const MAX_WS_PER_MEMBER = 6;
const HELP_EVERY_MS = 120e3;                // (0.3.2) one "Need help" per member this often
// (Dec 8 2026, HB Suite 0.3.41 - termed wars) 🩹 MED-OUT DEALS. User: "An option to designate Med-Out targets, before
// calling/attacking. Should show the enemy and the members name who is initiating it." -> "30 minutes for all med-outs
// and hidden alerts." · "These are initiated by members only. One med out agreement per member active at any given
// time." · the termed warnings stop only for the member who made the deal. S.mo = {pid: {tid, tname, name, at, until}};
// a new deal replaces the member's old one; ends on "end", after 30 min, or when the war changes.
const MO_MS = 30 * 60e3;
// (Suite 0.3.49) ASSIST REQUESTS - see the header. A fight has 5 minutes; joiners share the asker's window.
const AS_FIGHT_MS = 5 * 60e3;
// (Suite 0.3.49 test 5, user: "The 5 minute timer starts when the user requests assistance. This timer should remain paused
// until the fight begins.") the 5 minutes only run from the asker's fight start (fs); until then the request waits, paused -
// for at most AS_WAIT_MS (a request whose fight never starts doesn't stay on everyone's war page for the rest of the war)
const AS_WAIT_MS = 10 * 60e3;
const AS_KINDS = { smoke: "Smoke", tear: "Tear Gas", pepper: "Pepper Spray", flash: "Flash Grenade", help: "Help" };

const CORS = {
  "Access-Control-Allow-Origin": "https://www.torn.com",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, CORS) });
const facId = env => Number(env.FACTION_ID) || 51384;
const stub = env => env.CALLROOM.get(env.CALLROOM.idFromName(String(facId(env))));

// state groups: who can be hit (Okay at home, or Abroad) vs not
const AVAIL = new Set(["Okay", "Abroad"]);
const QUEUEABLE = new Set(["Hospital", "Jail"]);      // can be called now, live when they come out
// "In a Chinese hospital" -> China. Torn's travel destinations.
const ADJ = { mexican: "Mexico", canadian: "Canada", hawaiian: "Hawaii", caymanian: "Cayman Islands", british: "United Kingdom",
  argentinian: "Argentina", argentine: "Argentina", swiss: "Switzerland", japanese: "Japan", chinese: "China", emirati: "UAE",
  "south african": "South Africa" };
const PLACES = ["Mexico", "Canada", "Hawaii", "Cayman Islands", "United Kingdom", "Argentina", "Switzerland", "Japan", "China", "UAE", "South Africa"];
function whereFrom(st, desc) {
  const d = String(desc || "");
  if (st === "Traveling") return "air";
  if (st === "Abroad") { const p = PLACES.find(x => new RegExp("^In (the )?" + x, "i").test(d)); return p || "Abroad"; }
  const m = /^In an? ([a-z ]+?) (hospital|jail)/i.exec(d);
  if (m && ADJ[m[1].toLowerCase()]) return ADJ[m[1].toLowerCase()];
  return "Torn";
}

const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// (Suite 0.3.47, user: "CAT's Statuses for travelling, abroad, etc, hospital timers, etc. How can we implement these into
// the base Suite without CAT dependency?" -> both lists, style A) the war feed carries, per member, Torn's status
// description ("Traveling to Mexico" / "Returning to Torn from Mexico" / "In Mexico"), the plane type while travelling
// (v2 status.plane_image_type: airliner / light_aircraft / private_jet) and the FLIGHT START (dep, unix seconds): the
// midpoint between the last reading that didn't show this flight and the first that did (so +-15 s at the 30 s
// cadence). 0 = not seen leaving (the Suite shows no ETA). Worked out from the previous reading - no extra Torn call.
const DEP_GAP_MS = 3 * 60e3;      // previous reading older than this = the start wasn't seen
// (Suite 0.3.48, user: "The player is flying FROM Mexico TO Torn. The plane indicator should indicate Torn for return
// flights.") a flight as {home, place}: home = flying to Torn (however Torn words it - "Returning to Torn from Mexico",
// "Traveling to Torn from Mexico"...), place = the other end. Compared this way, not as text, so a flight whose
// wording differs between the API and a report (or whose place came in later) is still the same flight.
export function travelOf(desc) {
  const d = String(desc || ""), home = /\breturning\b|\bto torn\b/i.test(d);
  const m = home ? /\bfrom (?:the )?(.+?)\s*$/i.exec(d) : /\bto (?:the )?(.+?)(?:\s+from\b.*)?\s*$/i.exec(d);
  return { home, place: m ? m[1].trim().toLowerCase() : "" };
}
// (Suite 0.3.48, user: "#1 and #2. If a user uses business class, and returns to torn, any additional "Airliner" flights
// would be suggested at business class timers. Use the matching times if they switch back to private jet or airstrip.")
// One-way minutes per country: standard (airliner) / airstrip (light aircraft) / private jet / business class (an
// airliner too - Torn's status can't tell it from standard, so it's LEARNT: see stLearn).
const FLIGHT_MIN = { mexico: [26, 18, 13, 8], cayman: [35, 25, 18, 11], canada: [41, 29, 20, 12], hawaii: [134, 94, 67, 40],
  "united kingdom": [159, 111, 80, 48], uk: [159, 111, 80, 48], argentina: [167, 117, 83, 50], switzerland: [175, 123, 88, 53],
  japan: [225, 158, 113, 68], china: [242, 169, 121, 72], uae: [271, 190, 135, 81], "united arab emirates": [271, 190, 135, 81], "south africa": [297, 208, 149, 89] };
const flightRow = place => { const p = String(place || "").toLowerCase(); const k = Object.keys(FLIGHT_MIN).find(x => p.includes(x)); return k ? FLIGHT_MIN[k] : null; };
const isAirliner = pt => !pt || /airliner/i.test(pt);     // unknown plane (a report, before the Hub's read) counts as airliner
const sameFlight = (a, b) => { const x = travelOf(a), y = travelOf(b); return x.home === y.home && (!x.place || !y.place || x.place === y.place); };
export function travelDep(st, desc, prev, prevAt, now) {
  if (st !== "Traveling") return 0;
  if (prev && prev.state === "Traveling") return sameFlight(prev.desc, desc) ? Number(prev.dep) || 0 : 0;   // same flight keeps its start
  if (prev && prevAt && now - prevAt <= DEP_GAP_MS) return Math.round((Number(prevAt) + now) / 2000);
  return 0;
}
// (Dec 10 2026) a war feed row with what the live status table knows for that member (newest state from members' pages,
// flight start to the second, business class, when the state began, revive setting) - the backup feed = the live data
export function liveRow(x, r) {
  if (!r) return x;
  return Object.assign({}, x, { state: r.state, until: Number(r.until) || 0, desc: r.desc || x.desc || "", dep: Number(r.dep) || Number(x.dep) || 0,
    pt: r.pt || x.pt || "", sp: r.sp || "", t: Number(r.t) || 0, rv: r.rv || x.rv || "",
    la: r.la || x.la || "", lt: Number(r.lt) || Number(x.lt) || 0 });
}
// one member of a v2 faction/{id}/members reading -> the war feed's shape (prev = the same member in the last feed)
export function feedRow(m, prev, prevAt, now) {
  const s = m.status || {}, st = String(s.state || "").slice(0, 20), desc = String(s.description || "").slice(0, 60);
  return { pid: Number(m.id), name: String(m.name || "").slice(0, 40), level: Math.max(0, Math.min(100, Number(m.level) || 0)),
    state: st, until: Number(s.until) || 0, la: String((m.last_action || {}).status || "").slice(0, 12), lt: Number((m.last_action || {}).timestamp) || 0,
    desc, dep: travelDep(st, desc, prev, prevAt, now), pt: st === "Traveling" ? String(s.plane_image_type || "").slice(0, 20) : "",
    rv: enemyRv(m) };       // (Suite 0.3.48, user: revive icon without CAT) - (Dec 12 2026) the enemy's: see enemyRv
}
// (Dec 12 2026, user: "Our revives status are shown, but not the enemies." -> "Green for Everyone, Red for Noone/Friends &
// Faction only." / "Use the HUBs primary secret key. I own that API key and I am able to revive players, so it should read
// accurately.") Torn gives another faction's revive_setting as "Unknown"; is_revivable says whether the KEY's owner can
// revive the player - feedRow is only used for the enemy faction, read with the Hub's own key (HUB_TORN_KEY here and in
// the worker's war feed), whose owner can revive. So: revive_setting when Torn gives it (Everyone -> green; anything else ->
// red), else is_revivable true -> "Everyone" (green), false -> "No one / F&F" (red: no one, or their own faction only).
// The Suite colours by the words (every = green, no one = red). Nothing when Torn gives neither.
export function enemyRv(m) {
  const rs = String((m && m.revive_setting) || "");
  if (rs && !/unknown/i.test(rs)) return /every/i.test(rs) ? "Everyone" : "No one / F&F";
  if (m && m.is_revivable === true) return "Everyone";
  if (m && m.is_revivable === false) return "No one / F&F";
  return "";
}

/* ----------------------------------------------------------------------------
 * ROUTER — /calls/ws (WebSocket), /calls/sync (fallback). Identity = the /cw/hello session token.
 * -------------------------------------------------------------------------- */
export async function callRoute(request, env, url) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (!env.CALLROOM) return json({ ok: false, error: "calls aren't set up on the Hub yet" }, 503);
  const p = url.pathname;
  // 🔌 (Dec 27 2026) may this member use calling? (the Suite asks on every page load - see callsGate)
  if (p === "/calls/gate") {
    const g = await callsGate(env), pid = Number(url.searchParams.get("pid")) || 0;
    return json({ ok: true, on: gateAllows(g, pid), all: g.on === true });
  }
  if (p === "/calls/ws") {
    if (request.headers.get("Upgrade") !== "websocket") return json({ ok: false, error: "expected_websocket" }, 426);
    const pid = await verifyToken(env, url.searchParams.get("token"));
    if (!pid) return json({ ok: false, error: "bad_token" }, 403);
    if (!gateAllows(await callsGate(env), pid)) return json({ ok: false, off: true, error: "calls_off" }, 403);   // 🔌 (Dec 27 2026)
    return stub(env).fetch(new Request(`https://do/ws?pid=${pid}`, request));
  }
  if (p === "/calls/sync" && request.method === "POST") {
    let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: "bad_json" }, 400); }
    const pid = await verifyToken(env, b && b.token);
    if (!pid) return json({ ok: false, error: "bad_token" }, 403);
    if (!gateAllows(await callsGate(env), pid)) return json({ ok: false, off: true, error: "calls_off" });   // 🔌 (Dec 27 2026) the Suite stops polling
    const r = await stub(env).fetch("https://do/sync", { method: "POST", body: JSON.stringify({ pid, out: Array.isArray(b.out) ? b.out.slice(0, 20) : [], since: Number(b.since) || 0, wait: Number(b.wait) || 0 }) });
    // (Dec 4 2026) passed straight through (was: awaited + re-sent), so a held long poll's headers reach the script AT
    // ONCE - see "HEADERS FIRST" in the room's /sync below
    return new Response(r.body, { status: r.status, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, CORS) });
  }
  return json({ ok: false, error: "not_found" }, 404);
}

/* ============================================================================
 * THE DURABLE OBJECT
 * ========================================================================== */
export class CallRoom {
  constructor(state, env) {
    this.state = state; this.env = env;
    this.s = null;                                   // loaded from storage on first use (survives hibernation)
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); } catch (e) { /* older runtime */ }
  }
  async load() {
    if (this.s) return this.s;
    this.s = (await this.state.storage.get("s")) || {};
    this.s = Object.assign({ seq: 0, wid: 0, fid: 0, start: 0, calls: {}, en: {}, enAt: 0, ours: {}, oursAt: 0, log: [], cat: {}, catAt: 0, mo: {}, as: {}, ra: {} }, this.s);
    return this.s;
  }
  // (Suite 0.3.41) the leaders' caller timers (D1 oc_config 'calls'), kept a minute
  async cfgLoad(force) {
    const now = Date.now();
    if (!force && this.cfgV && now - this.cfgAt < 60e3) return this.cfgV;
    this.cfgAt = now;
    let v = {}, by = "", ts = 0;
    try { const row = await this.env.OC_DB.prepare("SELECT v, by, ts FROM oc_config WHERE env = 'prod' AND k = 'calls'").first();
      if (row) { v = JSON.parse(row.v) || {}; by = row.by || ""; ts = Number(row.ts) || 0; } } catch (e) { /* defaults */ }
    this.cfgV = Object.assign({}, CALLS_DEFAULT_CONFIG, v, { set_by: by, set_at: ts });
    return this.cfgV;
  }
  cfgMs() { const c = this.cfgV || CALLS_DEFAULT_CONFIG;
    return { ask: Math.max(1, Number(c.idleMin) || 10) * 60e3, hosp: Math.max(1, Number(c.hospMin) || 5) * 60e3, ans: Math.max(15, Number(c.answerSec) || 60) * 1e3 }; }
  cfgOut() { const c = this.cfgV || CALLS_DEFAULT_CONFIG; return { idleMin: c.idleMin, hospMin: c.hospMin != null ? c.hospMin : 5, answerSec: c.answerSec, by: c.set_by || "", at: c.set_at || 0 }; }
  // (0.1.1, user picked "#3") allowUnconfirmed: replies / pushes go out without waiting for the write to be confirmed
  async save() { await this.state.storage.put("s", this.s, { allowUnconfirmed: true }); }

  async fetch(request) {
    const url = new URL(request.url);
    await this.load();
    if (url.pathname === "/ws") {
      const pid = Number(url.searchParams.get("pid"));
      // (Dec 4 2026) several connections per member are allowed (before: a new one closed the old with 4000 "replaced",
      // so Torn open in Firefox + Chrome, or PC + PDA, kept knocking each other off live). Over MAX_WS_PER_MEMBER the
      // oldest goes. Each socket carries {at} (its open time) so "oldest" survives hibernation.
      const mine = this.state.getWebSockets(String(pid));
      if (mine.length >= MAX_WS_PER_MEMBER) {
        const at = w => { try { return Number((w.deserializeAttachment() || {}).at) || 0; } catch (e) { return 0; } };
        mine.sort((a, b) => at(a) - at(b)).slice(0, mine.length - MAX_WS_PER_MEMBER + 1)
          .forEach(old => { try { old.close(4000, "replaced"); } catch (e) { /* */ } });
      }
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1], [String(pid)]);
      try { pair[1].serializeAttachment({ at: Date.now() }); } catch (e) { /* */ }
      await this.ensureAlarm();
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (url.pathname === "/wake") {                       // (Dec 10 2026) the worker saw a ranked war: make sure the reads run
      this.ctxAt = 0; await this.warCtx();
      if (this.s.wid && this.s.fid) await this.ensureAlarm();
      return Response.json({ ok: true, war: !!this.s.wid });
    }
    if (url.pathname === "/config") {                     // (Suite 0.3.41) a leader saved the caller timers
      await this.cfgLoad(true);
      // 🔌 (Dec 27 2026) ... or the war calling switch / testers: members it doesn't allow are told "off", their
      // connections closed and their calls cleared
      const g = await callsGate(this.env, true);
      for (const ws of this.state.getWebSockets()) { const wp = Number((this.state.getTags(ws) || [])[0]) || 0;
        if (!gateAllows(g, wp)) { try { ws.send(JSON.stringify({ t: "off" })); ws.close(4001, "calls_off"); } catch (e) { /* closed */ } } }
      for (const tid of Object.keys(this.s.calls || {})) if (!gateAllows(g, this.s.calls[tid].pid)) delete this.s.calls[tid];
      this.s.seq++; await this.save(); this.broadcastState();
      return Response.json({ ok: true });
    }
    if (url.pathname === "/chain") {
      // (0.3.0) the Chain Watch room's chain count + bonus holder (sent only when they change)
      let b = {}; try { b = await request.json(); } catch (e) { /* ignore */ }
      const S = this.s, prev = S.chain || {}, now = Date.now();
      S.chain = { cur: Number(b.cur) || 0, next: Number(b.next) || 0, warn: Number(b.warn) || 0, pid: Number(b.pid) || 0, name: String(b.name || "").slice(0, 40), at: now };
      const ev = [];
      if ((prev.pid || 0) !== S.chain.pid || (prev.next || 0) !== S.chain.next && S.chain.pid)
        ev.push({ k: "bonus", at: now, next: S.chain.next, by: S.chain.pid ? S.chain.name : (prev.name || ""), byPid: S.chain.pid || prev.pid || 0, on: !!S.chain.pid });
      await this.commit(ev);
      return Response.json({ ok: true });
    }
    if (url.pathname === "/sync") {
      const b = await request.json(), pid = Number(b.pid), out = [];
      this.syncAt = this.syncAt || {}; this.syncAt[pid] = Date.now();
      for (const m of b.out || []) { const t0 = Date.now(); const r = await this.onMsg(pid, m); if (r) { if (r.t === "res") r.pt = Date.now() - t0; out.push(r); } }
      await this.ensureAlarm();
      // (0.2.4 - TornPDA on iOS can't open the WebSocket: "The operation is insecure") LONG POLL: a client that has
      // nothing to send and is already up to date waits here until the next change (commit() answers it at once with
      // the same "up" a WebSocket gets, events included) or until `wait` seconds pass (max 20).
      const wait = Math.min(20, Math.max(0, Number(b.wait) || 0));
      if (wait && !out.length && (this.s.seq || 0) <= (Number(b.since) || 0)) {
        // (Dec 4 2026, user: "On Chrome, it seems like the Suite is taking a very long time to load data from the Hub." /
        // "Still loading slowly.") HEADERS FIRST: Tampermonkey on Chrome (MV3) holds an extension-wide lock on
        // GM_xmlhttpRequest from a request's start until its response HEADERS arrive (Tampermonkey issue #2215). A held
        // long poll used to send its headers only when it answered (up to 15 s), so every Suite request on that browser
        // waited behind it. Now the headers + a leading space (valid JSON whitespace) go out straight away and the body
        // follows when the calls change or `wait` runs out - same JSON for the script, no lock held.
        const { readable, writable } = new TransformStream(), wr = writable.getWriter(), enc = new TextEncoder();
        wr.write(enc.encode(" ")).catch(() => {});
        (async () => {
          const up = await new Promise(res => {
            const w = { res }; (this.waiters = this.waiters || new Set()).add(w);
            w.t = setTimeout(() => { this.waiters.delete(w); res(null); }, wait * 1000);
          });
          if (up) out.push(up);
          this.syncAt[pid] = Date.now();
          out.push(await this.snap(pid));
          try { await wr.write(enc.encode(JSON.stringify({ ok: true, in: out }))); await wr.close(); } catch (e) { /* the script went away */ }
        })();
        return new Response(readable, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
      }
      // the full state every time (small) - the client ignores it when its seq is already newer
      out.push(await this.snap(pid));
      return Response.json({ ok: true, in: out });
    }
    return new Response("not found", { status: 404 });
  }

  /* ---- WebSocket events (hibernation) ---------------------------------------- */
  async webSocketMessage(ws, raw) {
    await this.load();
    const pid = Number((this.state.getTags(ws) || [])[0]) || 0;
    let m; try { m = JSON.parse(String(raw)); } catch (e) { return; }
    const t0 = Date.now();
    const r = await this.onMsg(pid, m);
    if (r && r.t === "res") r.pt = Date.now() - t0;                  // (0.1.1) Hub processing time, for the test log
    if (r) { try { ws.send(JSON.stringify(r)); } catch (e) { /* closed */ } }
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) { /* */ } }
  async webSocketError() { /* the client reconnects */ }

  /* ---- war context from the Hub's own "Right now" reading (D1, no Torn call) -- */
  async warCtx() {
    const S = this.s, now = Date.now();
    // (Suite 0.3.41, user: "New war: this should happen when a war ends.") past the war's end time: read again now
    if (this.ctxAt && now - this.ctxAt < 20e3 && !(S.wid && S.end && S.end * 1000 <= now)) return;
    this.ctxAt = now;
    try {
      const row = await this.env.OC_DB.prepare("SELECT data FROM oc_snap WHERE env = 'hub' AND ds = 'now'").first();
      const d = row ? JSON.parse(row.data) : null;
      let w = d && d.wars && d.wars.ranked; if (Array.isArray(w)) w = w[0];
      const nowS = Math.floor(now / 1000);
      const wid = w && !(w.end && w.end <= nowS) ? Number(w.war_id || w.id) || 0 : 0;
      let fid = 0;
      if (wid && w.factions) {
        const F = Array.isArray(w.factions) ? w.factions : Object.entries(w.factions).map(([id, f]) => Object.assign({ id }, f));
        const them = F.find(f => Number(f.id) !== facId(this.env)); fid = Number(them && them.id) || 0;
      }
      if (wid !== S.wid) {                               // a new war (or the war ended): start clean
        S.wid = wid; S.fid = fid; S.start = wid ? Number(w.start) || 0 : 0; S.calls = {}; S.en = {}; S.enAt = 0; S.cat = {}; S.catAt = 0; S.mo = {}; S.as = {}; S.ra = {}; S.seq++;
        S.stx = { en: {}, ours: {} }; S.sseq = (S.sseq || 0) + 1;                           // (Suite 0.3.48) a new war: a clean status table
        S.speed = {};                                    // (Suite 0.3.48, user: "No memory between wars. Every war should reset Business class markers.")
        S.tt = {};                                       // (Dec 11 2026) ✈ CAT accuracy test: flights in progress (results stay in D1)
        await this.save(); this.broadcastState();
      } else { S.fid = fid; S.start = wid ? Number(w.start) || 0 : 0; }
      S.end = wid ? Number(w.end) || 0 : 0;                // (Suite 0.3.41) known end -> calls clear the moment it passes
    } catch (e) { /* keep the last context */ }
  }

  /* ---- messages from a tester -------------------------------------------------- */
  async onMsg(pid, m) {
    if (!gateAllows(await callsGate(this.env), pid)) return { t: "off" };   // 🔌 (Dec 27 2026) calling is off for this member
    if (!m || !pid) return null;
    const S = this.s, now = Date.now(), t = String(m.t || "");
    if (t === "hello") { await this.warCtx(); await this.cfgLoad(); return await this.snap(pid); }
    if (t === "st") { await this.warCtx();
      // (Dec 10 2026, user: "Why is this happening? This is not my faction or my war." - VANTREX vs MAHABHARATA showed Calls)
      // a report only counts for players on the Hub's OWN read of the enemy faction / of our faction. Before, any row a
      // Suite reported was added to the enemy list, so one Suite that took another war's page for ours put those players
      // in S.en - and then every Suite saw that page as our war (and reported more of it). Until the first read is in,
      // nothing is taken.
      const okEn = r => { const id = Number(r && r[0]) || 0; return !!(id && S.en[id] && S.en[id].name); };   // name = on the Hub's read
      const okOu = r => { const id = Number(r && r[0]) || 0; return !!(id && S.ours[id]); };
      const L = (Array.isArray(m.list) ? m.list.slice(0, 120) : []).filter(okEn);
      this.applyReports(pid, L, now);
      // (Suite 0.3.48) + the live status table (enemy rows) and our list's rows (m.ours)
      this.stFromReports("en", L, now); if (Array.isArray(m.ours)) this.stFromReports("ours", m.ours.slice(0, 120).filter(okOu), now);
      await this.commitIfChanged(); return null; }
    const res = (ok, extra) => Object.assign({ t: "res", rid: m.rid || null, ok, at: now }, extra || {});
    // (Dec 11 2026) ✈ CAT accuracy test: CAT's predicted landings a tester's war page shows - [[side, id, landing (unix s)]]
    if (t === "tt") { this.ttCat(Array.isArray(m.list) ? m.list.slice(0, 150) : [], now); return null; }
    if (t === "call") {
      await this.warCtx();
      if (!S.wid || !S.fid) return res(false, { why: "nowar" });
      const tid = Number(m.tid) || 0; if (!tid) return res(false, { why: "bad" });
      // (0.1.1, user picked "#2": never read Torn while answering a tap) - answered from what the room already knows;
      // the alarm keeps statuses fresh every 30 s while any tester is connected
      const pre = [];
      const E = S.en[tid] || null, tst = E ? E.st : String(m.tst || "Okay");
      const refuse = async extra => { if (pre.length) await this.commit(pre); return res(false, extra); };
      if (tst === "Traveling") return refuse({ why: "travel" });
      if (tst === "Federal" || tst === "Fallen") return refuse({ why: "gone" });
      const C = S.ours[pid];
      if (C && !AVAIL.has(C.st)) return refuse({ why: "you", st: C.st });
      const tloc = E ? E.loc : "Torn", cloc = C ? C.loc : "Torn";
      if (tloc !== cloc) return refuse({ why: "loc", tloc, cloc });
      const cur = S.calls[tid];
      if (cur && cur.pid !== pid) return refuse({ why: "taken", by: cur.name, byPid: cur.pid });
      // (Suite 0.3.41, user: "A med agreement call should never cancel, until the agreement ends or until the user cancels
      // the agreement.") a live med-out deal holds the enemy for the member who made it - nobody else can call them
      const md = this.moOn(tid, now);
      if (md && md.pid !== pid) return refuse({ why: "mo", by: md.name, byPid: md.pid, until: md.until });
      if (cur && cur.pid === pid) { if (pre.length) await this.commit(pre); return res(true, { tid, same: true }); }
      // (0.2.0) CAT shows someone else's call on this target -> refused (first tap wins across HB and CAT)
      const cname = (C && C.name) || String(m.name || "");
      const cc = this.catFresh(now) && S.cat[tid];
      if (cc && !sameName(cc[0], cname)) return refuse({ why: "cat", by: cc[0] });
      const mine = Object.keys(S.calls).find(k => S.calls[k].pid === pid);
      if (mine && !m.sw) return refuse({ why: "have", cur: Number(mine), curName: S.calls[mine].tname });
      const ev = pre.slice();
      if (mine) { ev.push(this.release(Number(mine), "switch", pid, now)); }
      const name = (C && C.name) || String(m.name || "").slice(0, 40) || ("#" + pid);
      S.calls[tid] = { pid, name, tname: String(m.tname || (E && E.name) || "#" + tid).slice(0, 40), at: now, q: !!(E && QUEUEABLE.has(E.st)), loc: tloc };
      ev.push({ k: "call", tid, tname: S.calls[tid].tname, by: name, byPid: pid, q: S.calls[tid].q, at: now });
      await this.commit(ev);
      return res(true, { tid, q: S.calls[tid].q });
    }
    if (t === "cancel") {
      const mine = Object.keys(S.calls).find(k => S.calls[k].pid === pid);
      if (!mine) return res(true, { none: true });
      await this.commit([this.release(Number(mine), "cancel", pid, now)]);
      return res(true, {});
    }
    if (t === "win") {
      const tid = Number(m.tid) || 0, c = S.calls[tid];
      // the attacker's own fight result: the target is in hospital now - releases ANY live call on them
      if (S.en[tid]) S.en[tid] = Object.assign({}, S.en[tid], { st: "Hospital", t: now, src: "win" });   // (Dec 10 2026) only a player on the enemy list
      const ev = [];
      if (c) ev.push(this.release(tid, c.pid === pid ? "win" : "hit", pid, now));
      if (S.as && S.as[tid]) ev.push(this.asEnd(tid, "dead", pid, now));       // (Suite 0.3.49) the enemy is down: the assist is over
      if (S.ra && S.ra[tid]) ev.push(this.raEnd(tid, "dead", now));            // (Suite 0.3.50) ... and so is a rally on them
      if (ev.length) await this.commit(ev); else await this.save();
      return res(true, {});
    }
    if (t === "join") {
      // (0.3.0) RALLY: join / leave someone else's live call (any number of joiners; one rally per member)
      await this.warCtx();
      const tid = Number(m.tid) || 0, c = S.calls[tid];
      if (!c) return res(false, { why: "nocall" });
      if (c.pid === pid) return res(false, { why: "own" });
      const C = S.ours[pid], name = (C && C.name) || String(m.name || "").slice(0, 40) || ("#" + pid), ev = [];
      const jev = (k, o, on) => ({ k: "join", tid: Number(k), tname: o.tname, by: name, byPid: pid, on, owner: o.name, ownerPid: o.pid, n: Object.keys(o.j || {}).length, at: now });
      if (c.j && c.j[pid]) { delete c.j[pid]; ev.push(jev(tid, c, false)); await this.commit(ev); return res(true, { on: false }); }
      if (C && !AVAIL.has(C.st)) return res(false, { why: "you", st: C.st });
      const E = S.en[tid], tloc = E ? E.loc : "Torn", cloc = C ? C.loc : "Torn";
      if (tloc !== cloc) return res(false, { why: "loc", tloc, cloc });
      Object.keys(S.calls).forEach(k => { const o = S.calls[k]; if (Number(k) !== tid && o.j && o.j[pid]) { delete o.j[pid]; ev.push(jev(k, o, false)); } });
      c.j = c.j || {}; c.j[pid] = name;
      ev.push(jev(tid, c, true));
      await this.commit(ev);
      return res(true, { on: true, n: Object.keys(c.j).length });
    }
    if (t === "bonus") {
      // (0.3.0) claim / drop the next chain bonus hit - kept by the Chain Watch room (one holder for the Suite and HB)
      const C = S.ours[pid];
      try {
        const r = await cwStub(this.env).fetch("https://do/calls-bonus", { method: "POST",
          body: JSON.stringify({ pid, name: (C && C.name) || String(m.name || "").slice(0, 40), lead: !!(C && C.lead), do: m.do === "drop" ? "drop" : "claim" }) });
        const d = await r.json();
        return res(!!d.ok, { why: d.why || null, by: d.name || null, next: d.at || null });
      } catch (e) { return res(false, { why: "chain" }); }
    }
    if (t === "help") {
      // (0.3.2) NEED HELP from an attack page -> everyone (rate-limited per member)
      const tid = Number(m.tid) || 0; if (!tid) return res(false, { why: "bad" });
      S.helpAt = S.helpAt || {};
      const last = Number(S.helpAt[pid]) || 0;
      if (now - last < HELP_EVERY_MS) return res(false, { why: "wait", s: Math.ceil((HELP_EVERY_MS - (now - last)) / 1000) });
      S.helpAt[pid] = now;
      const C = S.ours[pid], name = (C && C.name) || String(m.name || "").slice(0, 40) || ("#" + pid), E = S.en[tid], c = S.calls[tid];
      await this.commit([{ k: "help", tid, tname: String(m.tname || (E && E.name) || (c && c.tname) || ("#" + tid)).slice(0, 40), by: name, byPid: pid,
        st: E ? E.st : "", loc: E ? E.loc : "", caller: c ? c.name : "", callerPid: c ? c.pid : 0, at: now }]);
      return res(true, {});
    }
    if (t === "as") {
      // (Suite 0.3.49) ASSIST REQUESTS (see the header): ask / fs (the asker's fight started) / join / out / end
      S.as = S.as || {}; this.asSweep(now);
      const tid = Number(m.tid) || 0, d = String(m.do || ""), C = S.ours[pid], name = (C && C.name) || String(m.name || "").slice(0, 40) || ("#" + pid);
      if (d === "ask") {
        const kind = AS_KINDS[m.kind] ? String(m.kind) : ""; if (!tid || !kind) return res(false, { why: "bad" });
        // (Suite 0.3.49 test 5, user: "Non-War assists shouldn't be a thing. Disable these requests on non-war hits.") only
        // while our ranked war is running, and only on a member of the enemy faction
        await this.warCtx();
        // (Dec 10 2026, user: "Non-war should mean targets outside of our currently enlisted war.") from the moment the war
        // is matched (announced) - not only once it has started
        if (!S.wid || !S.fid) return res(false, { why: "nowar" });
        if (!S.en[tid]) return res(false, { why: "notenemy" });
        const cur = S.as[tid];
        if (cur && cur.pid !== pid) return res(false, { why: "taken", by: cur.name, kind: cur.kind });
        const ev = [];
        // one request per member: a request on another target is ended first
        Object.keys(S.as).forEach(k => { if (Number(k) !== tid && S.as[k].pid === pid) ev.push(this.asEnd(Number(k), "switch", pid, now)); });
        const E = S.en[tid], fs = Math.min(now, Number(m.fs) || 0);
        S.as[tid] = { tid, tname: String(m.tname || (E && E.name) || (cur && cur.tname) || ("#" + tid)).slice(0, 40), kind, pid, name,
          at: cur ? cur.at : now, fs: fs > now - AS_FIGHT_MS ? fs : (cur ? cur.fs : 0), j: cur ? cur.j || {} : {}, o: cur ? cur.o || {} : {} };
        const a = S.as[tid];
        ev.push({ k: "as", on: true, tid, tname: a.tname, kind, by: name, byPid: pid, fs: a.fs, ch: !!cur, at: now });
        await this.commit(ev);
        return res(true, { tid, kind, fs: a.fs, end: this.asEndAt(a) });
      }
      const a = S.as[tid]; if (!a) return res(true, { none: true });
      if (d === "fs") {                                   // the asker's fight started (their attack page saw it)
        if (a.pid !== pid || a.fs) return res(true, {});
        a.fs = Math.min(now, Math.max(now - AS_FIGHT_MS, Number(m.fs) || now));
        await this.commit([]); return res(true, { end: this.asEndAt(a) });
      }
      if (d === "join") {                                 // a member opened the attack page for this target
        if (a.pid === pid || (a.j && a.j[pid])) return res(true, { same: true });
        a.j = a.j || {}; a.j[pid] = name;
        await this.commit([{ k: "asj", tid, tname: a.tname, kind: a.kind, by: name, byPid: pid, owner: a.name, ownerPid: a.pid, n: Object.keys(a.j).length, at: now }]);
        return res(true, { n: Object.keys(a.j).length });
      }
      if (d === "out") {                                  // lost / stalemate / ran out of time: out of this fight
        if (a.pid !== pid && !(a.j && a.j[pid])) return res(true, {});
        a.o = a.o || {}; a.o[pid] = 1;
        const all = [a.pid].concat(Object.keys(a.j || {}).map(Number)).every(p => a.o[p]);
        await this.commit(all ? [this.asEnd(tid, "fight", pid, now)] : []);
        return res(true, { over: all });
      }
      if (d === "end") {                                  // the asker clears it (or a leader)
        if (a.pid !== pid && !(C && C.lead)) return res(false, { why: "notyours" });
        await this.commit([this.asEnd(tid, a.pid === pid ? "cleared" : "leader", pid, now)]);
        return res(true, {});
      }
      return res(false, { why: "bad" });
    }
    if (t === "ra") {
      // (Suite 0.3.50 test, user: "Rally button doesn't work when CAT is disabled. Create our own Rally system." - picked:
      // anyone can rally ANY enemy (not only called ones; a teammate's call is still joined with "join"), ends when the
      // target is hospitalized / jailed / flies or when everyone has left; count + names on the button, row glow).
      // S.ra = {tid: {tid, tname, by, byPid, at, j: {pid: name}}} - "ra" {do: "tog"} joins / leaves; one rally per member
      // (joining another target leaves the previous one). Events {k:"ra", on} (started / ended) and {k:"raj"} (joined / left).
      S.ra = S.ra || {};
      const tid = Number(m.tid) || 0, C = S.ours[pid], name = (C && C.name) || String(m.name || "").slice(0, 40) || ("#" + pid);
      if (!tid || String(m.do || "") !== "tog") return res(false, { why: "bad" });
      await this.warCtx();
      if (!S.wid || !S.fid) return res(false, { why: "nowar" });          // (Dec 10 2026) the enlisted war - started or not
      const E = S.en[tid]; if (!E || !E.name) return res(false, { why: "notenemy" });
      if (!AVAIL.has(E.st)) return res(false, { why: "down", st: E.st });
      const ev = [], cur = S.ra[tid];
      if (cur && cur.j && cur.j[pid]) {                                 // in it: leave (the last one out ends it)
        delete cur.j[pid];
        ev.push(Object.keys(cur.j).length ? { k: "raj", on: false, tid, tname: cur.tname, by: name, byPid: pid, n: Object.keys(cur.j).length, at: now } : this.raEnd(tid, "left", now));
        await this.commit(ev); return res(true, { on: false, n: S.ra[tid] ? Object.keys(S.ra[tid].j).length : 0 });
      }
      // one rally per member: leave any other first
      Object.keys(S.ra).forEach(k => { const r = S.ra[k]; if (Number(k) === tid || !r.j || !r.j[pid]) return; delete r.j[pid];
        ev.push(Object.keys(r.j).length ? { k: "raj", on: false, tid: Number(k), tname: r.tname, by: name, byPid: pid, n: Object.keys(r.j).length, at: now } : this.raEnd(Number(k), "left", now)); });
      if (!cur) { S.ra[tid] = { tid, tname: String(m.tname || E.name || ("#" + tid)).slice(0, 40), by: name, byPid: pid, at: now, j: { [pid]: name } };
        ev.push({ k: "ra", on: true, tid, tname: S.ra[tid].tname, by: name, byPid: pid, n: 1, at: now }); }
      else { cur.j = cur.j || {}; cur.j[pid] = name; ev.push({ k: "raj", on: true, tid, tname: cur.tname, by: name, byPid: pid, n: Object.keys(cur.j).length, at: now }); }
      await this.commit(ev); return res(true, { on: true, n: Object.keys(S.ra[tid].j).length });
    }
    if (t === "keep") {
      // (0.3.0) the caller answered "still on it?" - keep the call for another 10 minutes
      const mine = Object.keys(S.calls).find(k => S.calls[k].pid === pid);
      if (!mine) return res(true, { none: true });
      const c = S.calls[mine]; c.keep = now; delete c.ask; delete c.idle;
      await this.commit([{ k: "keep", tid: Number(mine), tname: c.tname, owner: c.name, ownerPid: pid, at: now }]);
      return res(true, {});
    }
    if (t === "cat") {
      // (0.2.0) what CAT's buttons show on this tester's war list: [[tid, caller name, mine (1/0), target name]]
      await this.warCtx();
      if (!S.wid) return null;
      const meName = (S.ours[pid] && S.ours[pid].name) || String(m.name || "").slice(0, 40);
      const next = {};
      (Array.isArray(m.list) ? m.list.slice(0, 120) : []).forEach(r => {
        const tid = Number(r && r[0]) || 0; if (!tid) return;
        const nm = r[2] ? meName : String(r[1] || "").trim().slice(0, 40);
        if (nm) next[tid] = [nm, String(r[3] || (S.en[tid] && S.en[tid].name) || ("#" + tid)).slice(0, 40)];
      });
      const prev = this.catFresh(now) ? S.cat : {}, ev = [];
      Object.keys(prev).forEach(k => { if (!next[k]) ev.push({ k: "cat", tid: Number(k), tname: prev[k][1], by: prev[k][0], on: false, rp: pid, at: now }); });
      Object.keys(next).forEach(k => { if (!prev[k] || prev[k][0] !== next[k][0]) ev.push({ k: "cat", tid: Number(k), tname: next[k][1], by: next[k][0], on: true, rp: pid, at: now }); });
      S.cat = next; S.catAt = now;
      if (ev.length) await this.commit(ev); else await this.save();
      return null;
    }
    if (t === "mo") {
      // (Suite 0.3.41) 🩹 set / end YOUR med-out deal (one per member, 30 min) - the termed warnings stop for you only
      await this.warCtx();
      if (!S.wid) return res(false, { why: "nowar" });
      S.mo = S.mo || {};
      const C = S.ours[pid], name = (C && C.name) || String(m.name || "").slice(0, 40) || ("#" + pid), old = S.mo[pid], ev = [];
      if (m.do === "end") {
        // (Suite 0.3.41, user: "Leaders should have a way to override med agreements, mainly for if the users logout and
        // the deal is no longer active, but still exists in the script.") a leader ends ANY member's deal (m.pid)
        const who = Number(m.pid) || pid;
        if (who !== pid && !(S.ours[pid] && S.ours[pid].lead)) return res(false, { why: S.oursAt ? "leaders" : "notyet" });
        const o = S.mo[who];
        if (!o) return res(true, { none: true });
        delete S.mo[who]; ev.push({ k: "mo", on: false, tid: o.tid, tname: o.tname, by: name, byPid: pid, owner: o.name, ownerPid: who, leader: who !== pid, at: now });
        await this.commit(ev); return res(true, { tname: o.tname, owner: o.name });
      }
      const tid = Number(m.tid) || 0; if (!tid) return res(false, { why: "bad" });
      // (Suite 0.3.41) one deal per enemy: a teammate's live deal or call on them comes first
      const md = this.moOn(tid, now);
      if (md && md.pid !== pid) return res(false, { why: "mo", by: md.name, byPid: md.pid });
      const cc0 = S.calls[tid];
      if (cc0 && cc0.pid !== pid) return res(false, { why: "taken", by: cc0.name, byPid: cc0.pid });
      const E = S.en[tid], tname = String(m.tname || (E && E.name) || ("#" + tid)).slice(0, 40);
      if (old && old.tid !== tid) ev.push({ k: "mo", on: false, tid: old.tid, tname: old.tname, by: name, byPid: pid, at: now, sw: true });
      S.mo[pid] = { tid, tname, name, at: now, until: now + MO_MS };
      ev.push({ k: "mo", on: true, tid, tname, by: name, byPid: pid, until: now + MO_MS, at: now });
      await this.commit(ev);
      return res(true, { tid, until: now + MO_MS, replaced: old && old.tid !== tid ? old.tname : null });
    }
    if (t === "clear") {
      const tid = Number(m.tid) || 0;
      if (!(S.ours[pid] && S.ours[pid].lead)) return res(false, { why: S.oursAt ? "leaders" : "notyet" });   // no Torn read on a tap (0.1.1)
      if (!S.calls[tid]) return res(true, { none: true });
      await this.commit([this.release(tid, "leader", pid, now)]);
      return res(true, {});
    }
    return null;
  }

  /* ---- releasing a call -> an event (committed by the caller of this) ------- */
  release(tid, why, byPid, now) {
    const S = this.s, c = S.calls[tid]; if (!c) return null;
    delete S.calls[tid];
    const by = byPid ? ((S.ours[byPid] && S.ours[byPid].name) || ("#" + byPid)) : null;
    return { k: "rel", tid, tname: c.tname, owner: c.name, ownerPid: c.pid, why, by, byPid: byPid || 0, at: now,
             j: c.j ? Object.keys(c.j).map(Number) : [] };              // (0.3.0) the rally's joiners lose it too
  }

  /* ---- (Suite 0.3.48) LIVE STATUS TABLE + PUSHES -------------------------------------------------------------
   * user: "Anything to make the war data updates via the hub to suite perform better or more efficient? ... accurate
   * data delivered quickly and efficiently ... 30-60+ members" -> "1. Yes. 2. Yes. 3. Yes."
   * S.stx = { en: {id: row}, ours: {id: row} }, row = {state, until, desc, dep, pt, la, lt, t (ms, last change), src}.
   * Filled by the Hub's 30 s reads AND by members' reports of what their war page shows. After every read / batch of
   * reports, ONLY the rows that changed go to every connected Suite in one message {t:"stx", sseq, now, fid, en, ours}
   * (sseq numbered: a Suite that sees a gap asks for the full table - it comes in every "snap"). This room handles one
   * message at a time, so two reports can never cross or overwrite each other; the first report of a change wins,
   * repeats are ignored, and a report must say what it changed FROM (a lagging page can't undo a newer change). Times
   * are this room's clock (a reporter's device clock never matters). */
  stKey(r) { return [r.state, r.until || 0, r.desc || "", r.dep || 0, r.pt || "", r.sp || "", r.rv || "", r.la || "", r.la === "Online" ? 0 : (r.lt || 0)].join("|"); }
  // (Suite 0.3.48) BUSINESS CLASS, learnt: when an airliner flight lands (Traveling -> anything else) with a known flight
  // start and place, its real length is compared with that country's standard time: a third or less of it = business
  // class (Torn's business ticket), around the standard time = standard. Kept per player (S.speed, both lists) for THIS
  // war only - a new war starts with none (user: "No memory between wars. Every war should reset Business class
  // markers."); private jet / airstrip flights leave it as it is (their own times are used).
  // =====================================================================================================================
  // ✈ CAT ACCURACY TEST (Dec 11 2026). User: "I want to test the accuracy of our system vs CAT ... Build CAT accuracy test,
  // this should be kept on the HUB. Update Suite as necessary for the reads that are needed, if any. These reads should
  // already happen with the war hub data." Our war only (this room). For every flight of either list that LANDS:
  //   ACTUAL   the moment the live table saw Traveling end (a member's page "rep" = to the second; the room's read "hub"
  //            = within 10-15 s)
  //   OURS     the flight start the live table holds (dep: "rep" = seen leaving, "hub" = between two reads) + the flight
  //            time for that country / plane / learnt business class (FLIGHT_MIN) - what the Suite shows (+-3% window)
  //   LA       SHADOW (not shown anywhere): at the room's first read of the flight, a member who isn't Online -> take-off
  //            = their Last Action (buying the ticket is an action) ("la"); Online -> Last Action only caps it ("cap", no
  //            prediction)
  //   CAT      testers' Suites with CAT running send CAT's own ETA for flying rows (op "tt", at most once a minute each):
  //            the first and the latest prediction are kept
  // One row per landing in D1 travel_test (no names, no player ids - the same as flightLog); kept 30 days; the leaders'
  // Hub page (Calls settings) shows the summary (worker callsLeaderRoute "travtest.json"). No extra Torn calls.
  // =====================================================================================================================
  ttEntry(side, id, now) { const S = this.s; S.tt = S.tt || {}; const k = side + ":" + id;
    if (!S.tt[k]) { S.tt[k] = { first: now }; const ks = Object.keys(S.tt); if (ks.length > 400) ks.sort((a, b) => S.tt[a].first - S.tt[b].first).slice(0, ks.length - 400).forEach(x => delete S.tt[x]); }
    return S.tt[k]; }
  ttLa(side, id, r, now) {
    const e = this.ttEntry(side, id, now); if (e.laK) return;
    const lt = Number(r.lt) || 0; if (!lt) return;
    // not Online = nothing done since buying the ticket -> Last Action IS the take-off; Online but the last action only
    // seconds old at the first sighting (Suite 0.3.53: a page sees the take-off itself) -> the same; otherwise only a cap
    if (String(r.la || "") !== "Online" || now / 1000 - lt <= 30) { e.laK = "la"; e.laDep = lt; } else { e.laK = "cap"; e.laCap = lt; }
  }
  ttCat(list, now) {
    const T = (this.s.stx || {});
    for (const x of list) {
      const side = x && x[0] === "ours" ? "ours" : "en", id = Number(x && x[1]) || 0, land = Number(x && x[2]) || 0;
      if (!id || !land || !(T[side] && T[side][id] && T[side][id].state === "Traveling")) continue;
      const e = this.ttEntry(side, id, now);
      if (!e.c1) e.c1 = [Math.round(now / 1000), land]; e.c2 = [Math.round(now / 1000), land]; e.cn = (e.cn || 0) + 1;
    }
  }
  async ttLand(side, id, prev, row) {
    const S = this.s, k = side + ":" + id, e = (S.tt || {})[k]; if (S.tt) delete S.tt[k];
    try {
      const f = travelOf(prev.desc), fr = flightRow(f.place); if (!fr || !this.env.OC_DB) return;
      const pt = String(prev.pt || ""), idx = /private/i.test(pt) ? 2 : /light/i.test(pt) ? 1 : prev.sp === "biz" ? 3 : 0, fl = fr[idx] * 60;
      const actual = Math.round((Number(row.t) || Date.now()) / 1000), ours = Number(prev.dep) ? Number(prev.dep) + fl : 0;
      const la = e && e.laK === "la" && e.laDep ? e.laDep + fl : 0;
      if (!ours && !la && !(e && e.c1)) return;                          // nothing to compare
      const D = this.env.OC_DB;
      if (!this.ttReady) { await D.prepare("CREATE TABLE IF NOT EXISTS travel_test (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, wid INTEGER, side TEXT, home INTEGER, place TEXT, plane TEXT, fl INTEGER, actual INTEGER, actual_src TEXT, ours INTEGER, ours_src TEXT, la INTEGER, la_kind TEXT, cat1 INTEGER, cat1_at INTEGER, cat2 INTEGER, cat2_at INTEGER, cat_n INTEGER)").run(); this.ttReady = true; }
      await D.prepare("INSERT INTO travel_test (at, wid, side, home, place, plane, fl, actual, actual_src, ours, ours_src, la, la_kind, cat1, cat1_at, cat2, cat2_at, cat_n) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(Date.now(), Number(S.wid) || 0, side, f.home ? 1 : 0, String(f.place || "").slice(0, 30), ["airliner", "airstrip", "private jet", "business"][idx], fl,
          actual, row.src === "rep" ? "page" : "hub", ours, String(prev.ds || ""), la, e && e.laK ? e.laK : "", e && e.c1 ? e.c1[1] : 0, e && e.c1 ? e.c1[0] : 0,
          e && e.c2 ? e.c2[1] : 0, e && e.c2 ? e.c2[0] : 0, e ? e.cn || 0 : 0).run();
      if (Math.random() < 0.05) await D.prepare("DELETE FROM travel_test WHERE at < ?").bind(Date.now() - 30 * 864e5).run();
    } catch (x) { /* the test never gets in the way */ }
  }
  stLearn(side, id, prev, now) {
    if (!prev || !prev.dep || !isAirliner(prev.pt)) return;
    const f = travelOf(prev.desc), fr = flightRow(f.place); if (!fr) return;
    const took = now / 1000 - Number(prev.dep), std = fr[0] * 60;
    if (took <= 0) return;
    const S = this.s; S.speed = S.speed || {}; const k = side + ":" + id, r = took / std;
    let biz = null;
    if (r <= 0.45) biz = true; else if (r >= 0.8 && r <= 1.3) biz = false;
    if (biz == null) return;
    if (!S.speed[k] || S.speed[k].biz !== biz) this.spDirty = true;
    S.speed[k] = { biz, at: now };
    const keys = Object.keys(S.speed); if (keys.length > 600) keys.sort((a, b) => S.speed[a].at - S.speed[b].at).slice(0, keys.length - 600).forEach(x => delete S.speed[x]);
  }
  // (Dec 9 2026, user: "Add a hub check to verify this data. Monitor the current warring factions and their travel,
  // monitor their plane icon type and their travel times and see if they match up. After running this for a few days we
  // can check back to determine how accurate the assumption is. Continue as normal, following your assumption, for now")
  // THE ASSUMPTION: Torn's status.plane_image_type says how someone travels - private_jet = private jet times,
  // light_aircraft = airstrip times, airliner = standard (or business) times. Every landing with a known flight start is
  // logged: plane type, the far end, direction, measured flight time, and where the start / landing times came from
  // (a member's page "rep" = to the second, the Hub's 30 s read "hub" = up to ~30 s out). NO names or ids. Kept in this
  // room's storage (last 1500) and mirrored to D1 oc_snap 'flight:log' for .github/workflows/flightcheck.yml, which
  // prints counts only: for each plane type, which column (standard / airstrip / private / business) the times matched.
  async flightLog(side, prev, row) {
    try {
      if (!prev.dep) return;
      const f = travelOf(prev.desc), fr = flightRow(f.place); if (!fr) return;
      const landAt = row.t || Date.now(), took = Math.round(landAt / 1000 - Number(prev.dep)); if (took <= 0 || took > 6 * 3600) return;
      const e = { at: landAt, side, place: f.place, home: f.home ? 1 : 0, pt: String(prev.pt || ""), took,
        mins: fr, depSrc: prev.ds || "", landSrc: row.src || "" };
      if (!this.flog) this.flog = (await this.state.storage.get("flog")) || [];
      this.flog.push(e); if (this.flog.length > 1500) this.flog = this.flog.slice(-1500);
      await this.state.storage.put("flog", this.flog);
      await this.shareSnap("flight:log", this.flog, Date.now());
    } catch (e) { /* the check never gets in the way */ }
  }
  // the travel speed shown for a flight: "biz" for an airliner flight of a player learnt to fly business
  stSp(side, id, row) {
    if (row.state !== "Traveling" || !isAirliner(row.pt)) return "";
    const sp = this.s.speed && this.s.speed[side + ":" + id]; return sp && sp.biz ? "biz" : "";
  }
  stPut(side, id, row, out) {
    const S = this.s; S.stx = S.stx || { en: {}, ours: {} }; const T = S.stx[side] = S.stx[side] || {};
    const prev = T[id];
    if (prev && prev.state === "Traveling" && row.state !== "Traveling") {   // landed
      this.flightLog(side, prev, row);                                 // (Dec 9 2026) the plane-type check (see flightLog)
      this.ttLand(side, id, prev, row);                                // (Dec 11 2026) ✈ CAT accuracy test (see ttLand)
      this.stLearn(side, id, prev, row.t || Date.now()); }
    row.sp = this.stSp(side, id, row);
    if (prev && this.stKey(prev) === this.stKey(row)) return;
    T[id] = row; (out[side] = out[side] || {})[id] = row;
  }
  stSend(out) {
    if (this.spDirty) { this.spDirty = false; this.save().catch(() => { /* the next save */ }); }   // (Suite 0.3.48) learnt speeds kept
    if (!out.en && !out.ours) return;
    const S = this.s; S.sseq = (S.sseq || 0) + 1;
    const msg = JSON.stringify({ t: "stx", sseq: S.sseq, now: Date.now(), fid: S.fid, en: out.en || {}, ours: out.ours || {} });
    for (const ws of this.state.getWebSockets()) { try { ws.send(msg); } catch (e) { /* closed */ } }
  }
  stFromRead(side, rows, now) {           // the Hub's read -> the table (a member's report under a minute old wins over it)
    const S = this.s, out = {}, T = (S.stx && S.stx[side]) || {};
    rows.forEach(r => { const prev = T[r.pid];
      if (prev && prev.src === "rep" && now - (prev.t || 0) < CLIENT_TRUST_MS && prev.state !== r.state) return;   // the API is behind the page
      const row = { state: r.state, until: r.until || 0, desc: r.desc || "", dep: r.dep || 0, pt: r.pt || "", la: r.la || "", lt: r.lt || 0, rv: r.rv || "", src: "hub",
        t: prev && prev.state === r.state ? prev.t || now : now };
      // a report's flight start (to the second) beats the read's estimate for the same flight
      if (row.state === "Traveling" && prev && prev.state === "Traveling" && prev.dep && sameFlight(prev.desc, row.desc)) { row.dep = prev.dep; row.ds = prev.ds || ""; }
      else if (row.state === "Traveling" && row.dep) row.ds = "hub";     // (Dec 9 2026) the read's own estimate
      if (row.state === "Traveling") this.ttLa(side, r.pid, r, now);  // (Dec 11 2026) ✈ test: the Last Action flight start (shadow)
      this.stPut(side, r.pid, row, out); });
    this.stSend(out);
  }
  stFromReports(side, list, now) {        // [[id, state, until, from]] from a member's war page
    const S = this.s, out = {}; S.stx = S.stx || { en: {}, ours: {} }; const T = S.stx[side] = S.stx[side] || {};
    const nowS = Math.floor(now / 1000);
    for (const r of list) {
      const id = Number(r && r[0]) || 0, st = String(r && r[1] || "").slice(0, 20), from = r && r[3] != null ? String(r[3]) : null;
      if (!id || !st) continue;
      const prev = T[id];
      if (prev && prev.state === st) continue;                              // already known - the first report won
      if (prev && from != null && from !== "" && from !== prev.state) continue;   // the page was behind what's known
      const row = { state: st, until: 0, desc: "", dep: 0, pt: "", la: prev ? prev.la : "", lt: prev ? prev.lt : 0, rv: prev ? prev.rv || "" : "", src: "rep", t: now };
      // (Suite 0.3.53) the page's own data: where to (Torn's destination code, as text) + exact last action + online state
      const rDesc = String((r && r[4]) || "").slice(0, 60), rLt = Number(r && r[5]) || 0, rLa = String((r && r[6]) || "").slice(0, 12);
      if (rLt) { row.lt = rLt; if (rLa) row.la = rLa; }
      if (st === "Hospital" || st === "Jail") row.until = Number(r[2]) || 0;
      if (st === "Traveling") { row.dep = nowS; row.ds = "rep";             // left just now (to the second, this room's clock)
        const pl = prev && prev.state === "Abroad" ? /^In (?:the )?(.+)$/i.exec(prev.desc || "") : null;
        if (pl) row.desc = "Returning to Torn from " + pl[1];               // abroad -> flying: it's the flight home
        if (rDesc && (!row.desc || travelOf(rDesc).place)) row.desc = rDesc; // (Suite 0.3.53) the page's destination
        if (rLt) this.ttLa(side, id, { lt: rLt, la: rLa || "Online" }, now);   // ✈ test: Last Action at take-off, from the page
      }
      if (st === "Abroad" && prev && prev.state === "Traveling") { const f = travelOf(prev.desc); if (!f.home && f.place) row.desc = "In " + f.place.replace(/\b\w/g, c => c.toUpperCase()); }
      this.stPut(side, id, row, out);
    }
    this.stSend(out);
  }

  /* ---- status reports from testers' war lists: [[tid, state, until]] -------- */
  applyReports(pid, list, now) {
    const S = this.s; this.pending = this.pending || [];
    for (const r of list) {
      const tid = Number(r && r[0]) || 0, st = String(r && r[1] || ""); if (!tid || !st) continue;
      const prev = S.en[tid] || { st: "Okay", loc: "Torn" };
      if (prev.st === st) { continue; }
      // the war list says "Abroad" without the country - keep the Hub's country
      S.en[tid] = Object.assign({}, prev, { st, until: Number(r[2]) || (st === prev.st ? prev.until : 0) || 0, t: now, src: "client" });
      if (st === "Okay") S.en[tid].loc = "Torn";
      this.onEnemyChange(tid, prev, S.en[tid], now, pid);
    }
  }
  onEnemyChange(tid, prev, cur, now, byPid) {
    const S = this.s, c = S.calls[tid];
    this.pending = this.pending || [];
    // (Suite 0.3.49) "Assist Requests end when the enemy dies": hospital (or jail / federal / travelling) ends it
    if (S.as && S.as[tid] && !AVAIL.has(cur.st)) this.pending.push(this.asEnd(tid, cur.st === "Hospital" ? "dead" : "t_" + cur.st.toLowerCase(), 0, now));
    // (Suite 0.3.50) a rally ends the same way: the target hospitalized / jailed / gone travelling
    if (S.ra && S.ra[tid] && !AVAIL.has(cur.st)) this.pending.push(this.raEnd(tid, cur.st === "Hospital" ? "dead" : "t_" + cur.st.toLowerCase(), now));
    if (!c) return;
    if (c.q) {
      if (AVAIL.has(cur.st)) {                                         // came out: the queued call is live now
        c.q = false; c.loc = cur.loc || c.loc;
        const early = prev.until && prev.until - Math.floor(now / 1000) > REVIVE_EARLY_S;
        this.pending.push({ k: "live", tid, tname: c.tname, owner: c.name, ownerPid: c.pid, why: early ? "revived" : "out", at: now });
      } else if (cur.st === "Traveling" || cur.st === "Federal" || cur.st === "Fallen") {
        this.pending.push(this.release(tid, "t_" + cur.st.toLowerCase(), 0, now));
      }
      return;
    }
    if (!AVAIL.has(cur.st)) this.pending.push(this.release(tid, "t_" + cur.st.toLowerCase(), 0, now));
    else if (cur.st === "Abroad" && cur.loc && c.loc && cur.loc !== c.loc) this.pending.push(this.release(tid, "t_moved", 0, now));
  }
  async commitIfChanged() {
    const ev = (this.pending || []).filter(Boolean); this.pending = [];
    if (ev.length) await this.commit(ev); else await this.save();
  }

  /* ---- save + push to everyone --------------------------------------------------- */
  async commit(events) {
    const S = this.s, ev = (events || []).filter(Boolean);
    S.seq++;
    ev.forEach(e => { S.log.unshift(e); });
    S.log = S.log.slice(0, MAX_LOG);
    await this.save();
    const msg = JSON.stringify({ t: "up", seq: S.seq, now: Date.now(), calls: S.calls, cat: this.catOut(), chain: S.chain || null, mo: this.moOut(), as: this.asOut(), ra: S.ra || {}, cfg: this.cfgOut(), ev });
    for (const ws of this.state.getWebSockets()) { try { ws.send(msg); } catch (e) { /* closed */ } }
    // (0.2.4) answer every waiting long poll with the same update
    if (this.waiters && this.waiters.size) { const up = JSON.parse(msg); for (const w of this.waiters) { clearTimeout(w.t); w.res(up); } this.waiters.clear(); }
    await this.ensureAlarm();
  }
  broadcastState() {
    for (const ws of this.state.getWebSockets()) {
      const pid = Number((this.state.getTags(ws) || [])[0]) || 0;
      this.snap(pid).then(m => { try { ws.send(JSON.stringify(m)); } catch (e) { /* */ } });
    }
  }
  async snap(pid) {
    const S = this.s, me = S.ours[pid] || null;
    // (0.3.0) + the name, so a script away from the war list can offer "next target" by name
    const en = {}; Object.entries(S.en).forEach(([id, e]) => { en[id] = [e.st, e.loc || "Torn", e.until || 0, e.name || ""]; });
    const ours = {}; Object.entries(S.ours).forEach(([id, o]) => { ours[id] = [o.st, o.loc]; });
    // (Suite 0.3.48) + the whole live status table (stx) with its number (sseq)
    return { t: "snap", seq: S.seq, now: Date.now(), wid: S.wid, fid: S.fid, start: S.start, calls: S.calls, cat: this.catOut(), chain: S.chain || null, mo: this.moOut(), as: this.asOut(), ra: S.ra || {}, en, ours,
             stx: { sseq: S.sseq || 0, fid: S.fid, en: (S.stx && S.stx.en) || {}, ours: (S.stx && S.stx.ours) || {} },
             me: { pid, lead: me ? !!me.lead : null, name: me ? me.name : "" } /* lead null = the member list isn't read yet */, log: S.log.slice(0, 20),
             testers: this.testerCount(), latest: CALLS_LATEST /* (Dec 4 2026) update prompt */, cfg: this.cfgOut() };
  }

  // (Dec 4 2026) "N testers" = members connected, not connections (one member can now hold several)
  testerCount() {
    const ids = new Set();
    for (const ws of this.state.getWebSockets()) { const t = (this.state.getTags(ws) || [])[0]; if (t) ids.add(t); }
    return ids.size;
  }

  /* ---- (0.2.0) CAT calls: fresh only (a report in the last 2 min) ------------------- */
  catFresh(now) { return now - (this.s.catAt || 0) < CAT_STALE_MS; }
  // (Suite 0.3.41) live 🩹 med-out deals only (expired ones are dropped here and on the next save)
  // (Suite 0.3.41) the live med-out deal on an enemy, if any: {pid, name, until, ...}
  moOn(tid, now) { const S = this.s; for (const k of Object.keys(S.mo || {})) { const d = S.mo[k]; if (d && d.tid === tid && d.until > now) return Object.assign({ pid: Number(k) }, d); } return null; }
  moOut() { const S = this.s, now = Date.now(), o = {};
    Object.keys(S.mo || {}).forEach(k => { const d = S.mo[k]; if (d && d.until > now) o[k] = d; else delete S.mo[k]; });
    return o; }
  catOut() { return this.catFresh(Date.now()) ? (this.s.cat || {}) : {}; }
  // (Suite 0.3.49) ASSIST REQUESTS: when one ends (its 5-minute fight window; 5 min after asking while the fight hasn't
  // started), ending one (-> an event), dropping the ones whose time is up, and the live list every script gets
  raEnd(tid, why, now) {                  // (Suite 0.3.50) a rally is over -> {k:"ra", on:false}
    const S = this.s, r = S.ra && S.ra[tid]; if (!r) return null;
    delete S.ra[tid];
    return { k: "ra", on: false, tid, tname: r.tname, by: r.by, byPid: r.byPid, why, j: Object.keys(r.j || {}).map(Number), at: now };
  }
  asEndAt(a) { return a.fs ? a.fs + AS_FIGHT_MS : a.at + AS_WAIT_MS; }   // (test 5) paused until the fight starts
  asEnd(tid, why, byPid, now) {
    const S = this.s, a = S.as && S.as[tid]; if (!a) return null;
    delete S.as[tid];
    return { k: "as", on: false, tid, tname: a.tname, kind: a.kind, by: a.name, byPid: a.pid, why, who: byPid || 0, j: Object.keys(a.j || {}).map(Number), at: now };
  }
  asSweep(now) {
    const S = this.s, ev = [];
    Object.keys(S.as || {}).forEach(k => { if (now >= this.asEndAt(S.as[k])) ev.push(this.asEnd(Number(k), "time", 0, now)); });
    return ev;
  }
  asOut() { const S = this.s, now = Date.now(), o = {};
    Object.keys(S.as || {}).forEach(k => { const a = S.as[k]; if (now < this.asEndAt(a)) o[k] = Object.assign({}, a, { end: this.asEndAt(a) }); });
    return o; }

  /* ---- the Hub's backup read (alarm) ---------------------------------------------- */
  async ensureAlarm() {
    const cur = await this.state.storage.getAlarm();
    if (!cur) await this.state.storage.setAlarm(Date.now() + 5000);
  }
  async alarm() {
    await this.load(); await this.warCtx(); await this.cfgLoad();
    const S = this.s, now = Date.now();
    // (Dec 10 2026) no war announced (or it ended): stop. A war = reads until it ends, connected or not (READ_WAR_MS).
    if (!S.wid || !S.fid) { await this.save(); return; }
    // (0.2.0) nobody with CAT has reported for 2 min: drop the CAT calls (they'd be out of date)
    if (Object.keys(S.cat || {}).length && !this.catFresh(now)) {
      const ev = Object.keys(S.cat).map(k => ({ k: "cat", tid: Number(k), tname: S.cat[k][1], by: S.cat[k][0], on: false, rp: 0, stale: true, at: now }));
      S.cat = {}; await this.commit(ev);
    }
    const started = S.start && S.start <= Math.floor(now / 1000);
    // (Dec 10 2026) 10 s once the war has started, 15 s from the announcement until then (see READ_WAR_MS)
    const every = started ? READ_WAR_MS : READ_PREWAR_MS;
    if (now - Math.min(S.enAt || 0, S.oursAt || 0) >= every - 1500) {
      this.pending = [];
      await this.readEnemy(now);
      await this.readOurs(now);
      this.checkCallers(now);
      this.pending.push(...this.asSweep(now));                                     // (Suite 0.3.49) assist requests whose 5 min are up
      const ev = this.pending.filter(Boolean); this.pending = [];
      if (ev.length) await this.commit(ev);
      else { S.seq++; await this.save(); this.broadcastState(); }                  // new statuses / locations
    }
    // the next read `every` after the last one (anchored to the read, so the gap doesn't creep by the read's own time)
    const lastRead = Math.min(S.enAt || 0, S.oursAt || 0);
    await this.state.storage.setAlarm(Math.max(Date.now() + 2000, lastRead + every));
  }
  async tornGet(path) {
    // API: Heart Breakers Hub - HB Calls (faction/{enemy}/members, faction/members) - every 15 s from the war's
    // announcement, every 10 s once it starts, until it ends. `timestamp` = now (s): skips Torn's ~30 s response cache
    // so every read is current (Dec 10 2026 - see READ_WAR_MS).
    const key = this.env.HUB_TORN_KEY; if (!key) return null;
    const base = this.env.TORN_API_BASE || "https://api.torn.com", sep = path.includes("?") ? "&" : "?";
    try {
      const r = await fetch(`${base}/v2/${path}${sep}timestamp=${Math.floor(Date.now() / 1000)}&comment=${encodeURIComponent(TORN_COMMENT)}`,
        { headers: { Authorization: "ApiKey " + String(key).trim(), Accept: "application/json" } });
      const d = await r.json(); if (!d || d.error) return null;
      await rawKeep(this.env, "v2/" + path, d, "calls", RAW_ROOM_GAP_MS);   // 💾 the newest answer, once a minute (rawkeep.js)
      return d;
    } catch (e) { return null; }
  }
  // (Dec 9 2026, user: "Some of these calls are replicated.") SHARED READINGS: what this room reads every 30 s is written
  // to D1 for the rest of the Hub - the enemy list as the shared war feed (oc_snap hub 'war:feed', the same shape
  // warFeedSx serves to every Suite: Last action, FF / Est, War tab - so the Hub doesn't read it again), and our member
  // list as 'members:30s' (Chain Watch uses it instead of its own read while it's fresh). Never blocks the room.
  async shareSnap(ds, data, now) {
    if (!this.env.OC_DB) return;
    try { await this.env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', ?, ?, ?, 'calls') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(ds, now, JSON.stringify(data)).run(); } catch (e) { /* the next read */ }
  }
  async readEnemy(now) {
    const S = this.s, d = await this.tornGet(`faction/${S.fid}/members`); if (!d) return;
    const M = Array.isArray(d.members) ? d.members : Object.values(d.members || {});
    { // (Suite 0.3.47) + desc / dep / pt (feedRow) - the previous feed (this room's last one, or the stored one once) gives the flight starts
      if (!this.feedPrev && this.env.OC_DB) { try { const r = await this.env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'hub' AND ds = 'war:feed'").first();
        const D = r ? JSON.parse(r.data) : null; if (D && Number(D.fid) === Number(S.fid) && Array.isArray(D.members)) this.feedPrev = { fid: Number(S.fid), at: Number(r.as_of), m: Object.fromEntries(D.members.map(x => [x.pid, x])) }; } catch (e) { /* no previous feed */ } }
      const P = this.feedPrev && this.feedPrev.fid === Number(S.fid) ? this.feedPrev : { at: 0, m: {} };
      const feed = M.filter(m => m && Number(m.id) > 0).slice(0, 150).map(m => feedRow(m, P.m[Number(m.id)], P.at, now));
      if (feed.length) {
        this.stFromRead("en", feed, now);                               // (Suite 0.3.48) -> the live table + push
        // (Dec 10 2026, user: "Yes, the backup should show the same data as the live feed when possible.") the shared war
        // feed (the Suites' fallback when their live connection isn't up) is written FROM the live table: the members'
        // fresher page reports, flight starts to the second, business class (sp), when each state began (t) and the
        // revive setting - not just this read's plain Torn values
        const live = feed.map(x => liveRow(x, ((S.stx || {}).en || {})[x.pid]));
        await this.shareSnap("war:feed", { fid: Number(S.fid), members: live, claim: 0 }, now);
        this.feedPrev = { fid: Number(S.fid), at: now, m: Object.fromEntries(live.map(x => [x.pid, x])) }; } }
    this.pending = this.pending || [];
    M.forEach(m => {
      const id = Number(m.id) || 0; if (!id) return;
      const st = String((m.status || {}).state || "Okay"), loc = whereFrom(st, (m.status || {}).description);
      const prev = S.en[id] || null, cur = { st, loc, until: Number((m.status || {}).until) || 0, name: String(m.name || ""), t: now, src: "hub" };
      // a tester's fresher report wins for a minute (Torn's API can lag a little behind the war page)
      if (prev && prev.src !== "hub" && now - (prev.t || 0) < CLIENT_TRUST_MS && prev.st !== st) { prev.name = cur.name; if (prev.st === "Abroad" || st === "Abroad") prev.loc = loc; return; }
      S.en[id] = cur;
      if (prev && (prev.st !== st || prev.loc !== loc)) this.onEnemyChange(id, prev, cur, now, 0);
    });
    // (Dec 10 2026) the enemy list = this read: players who aren't in the enemy faction (left it, or put there by a
    // report from another war's page before the check above) are dropped - from S.en and the live status table
    if (M.length) { const ids = new Set(M.map(m => String(Number(m.id) || 0)));
      Object.keys(S.en).forEach(id => { if (!ids.has(String(id))) delete S.en[id]; });
      const T = (S.stx || {}).en; if (T) Object.keys(T).forEach(id => { if (!ids.has(String(id))) delete T[id]; }); }
    S.enAt = now;
  }
  async readOurs(now) {
    const S = this.s, d = await this.tornGet("faction/members"); if (!d) return;
    const M = Array.isArray(d.members) ? d.members : Object.values(d.members || {});
    // (Suite 0.3.47) each of our members gets hb_dep = their flight start (travelDep, from this room's last reading) - the
    // war feed hands our list's statuses to the Suite from this snapshot
    { const P = this.ourPrev || { at: 0, m: {} }, nm = {};
      M.forEach(m => { const id = Number(m.id) || 0; if (!id) return; const s = m.status || {}, st = String(s.state || ""), desc = String(s.description || "").slice(0, 60);
        m.hb_dep = travelDep(st, desc, P.m[id], P.at, now); nm[id] = { state: st, desc, dep: m.hb_dep }; });   // (0.3.48: same flight = same direction + place)
      this.ourPrev = { at: now, m: nm }; }
    // (Suite 0.3.48) our list's rows -> the live table + push
    this.stFromRead("ours", M.filter(m => Number(m.id) > 0).slice(0, 150).map(m => { const s = m.status || {}, st = String(s.state || "").slice(0, 20);
      return { pid: Number(m.id), state: st, until: Number(s.until) || 0, desc: String(s.description || "").slice(0, 60), dep: Number(m.hb_dep) || 0,
        pt: st === "Traveling" ? String(s.plane_image_type || "").slice(0, 20) : "", la: String((m.last_action || {}).status || "").slice(0, 12), lt: Number((m.last_action || {}).timestamp) || 0,
        rv: String(m.revive_setting || "").slice(0, 24) }; }), now);
    // (Dec 10 2026) the shared copy of our list (the war feed's "ours" + Chain Watch) carries the live table's extras too:
    // hb_live = {state, until, desc, dep, pt, sp, t, rv} as the live table has them (see readEnemy)
    { const T = (S.stx || {}).ours || {}; M.forEach(m => { const r = T[Number(m.id)]; if (r) m.hb_live = liveRow({}, r); }); }
    if (M.length >= 5) await this.shareSnap("members:30s", M, now);       // (Dec 9 2026) for Chain Watch - see shareSnap
    const o = {};
    M.forEach(m => { const id = Number(m.id) || 0; if (!id) return;
      const st = String((m.status || {}).state || "Okay"), la = m.last_action || {};
      o[id] = { name: String(m.name || ""), st, loc: whereFrom(st, (m.status || {}).description), lead: leaderPos(this.env, m.position),
                off: String(la.status) === "Offline" ? Number(la.timestamp) || 0 : 0,
                act: Number(la.timestamp) || 0 }; });                    // (0.3.0) last action, for the idle prompt
    if (Object.keys(o).length) { S.ours = o; S.oursAt = now; }
  }
  checkCallers(now) {
    const S = this.s; this.pending = this.pending || [];
    const T = this.cfgMs();                                  // (Suite 0.3.41) the leaders' timers
    // (Suite 0.3.41, user: "Offline and Idle should be considered the same time and trigger the alert, then clear if not
    // answered.") AWAY = offline OR idle: one timer from the member's last action. Away that long -> "still on it?";
    // no Keep within the answer time -> released ("c_idle"). Offline no longer releases on its own.
    const lastMs = o => (o.act ? o.act * 1000 : 0) || (o.off ? o.off * 1000 : 0);
    const gone = o => !AVAIL.has(o.st) || (lastMs(o) && now - lastMs(o) >= T.ask + T.ans);   // rally joiners: away + answer time
    Object.keys(S.calls).forEach(k => {
      const c = S.calls[k], o = S.ours[c.pid]; if (!o) return;
      // (0.3.0) rally joiners who became unavailable drop off (same rules as a caller)
      Object.keys(c.j || {}).forEach(jp => { const oj = S.ours[jp]; if (oj && gone(oj)) { const nm = c.j[jp]; delete c.j[jp];
        this.pending.push({ k: "join", tid: Number(k), tname: c.tname, by: nm, byPid: Number(jp), on: false, auto: true, owner: c.name, ownerPid: c.pid, n: Object.keys(c.j).length, at: now }); } });
      if (o.st === "Hospital") {
        // (Suite 0.3.41) HOSPITAL keeps the call: after hospMin in hospital (since the room first saw it) the caller gets
        // the same "still on it?" - Keep holds it another hospMin, no answer within the answer time -> released
        if (!c.hosp) c.hosp = now;
        const inMs = now - c.hosp, kept = c.keep && now - c.keep < T.hosp;
        if (inMs >= T.hosp && !kept) {
          c.idle = Math.floor(inMs / 60000);
          if (!c.ask) { c.ask = now; this.pending.push({ k: "ask", tid: Number(k), tname: c.tname, owner: c.name, ownerPid: c.pid, idle: c.idle, hosp: true, ans: Math.round(T.ans / 1000), at: now }); }
          else if (now - c.ask >= T.ans) this.pending.push(this.release(Number(k), "c_hospital", 0, now));
        }
        return;
      }
      if (c.hosp) { delete c.hosp; delete c.ask; delete c.idle; }   // out of hospital: back to the normal rules
      if (!AVAIL.has(o.st)) this.pending.push(this.release(Number(k), "c_" + o.st.toLowerCase(), 0, now));
      else if (lastMs(o)) {
        // (0.3.0) AWAY (idle or offline): last action X min ago -> ask the caller; no "keep" within the answer time -> released
        const idleMs = now - lastMs(o), kept = c.keep && now - c.keep < T.ask;
        if (idleMs >= T.ask && !kept) {
          c.idle = Math.floor(idleMs / 60000);
          if (!c.ask) { c.ask = now; this.pending.push({ k: "ask", tid: Number(k), tname: c.tname, owner: c.name, ownerPid: c.pid, idle: c.idle, ans: Math.round(T.ans / 1000), at: now }); }
          else if (now - c.ask >= T.ans) this.pending.push(this.release(Number(k), "c_idle", 0, now));
        } else if (idleMs < T.ask) { delete c.idle; delete c.ask; if (c.keep && !kept) delete c.keep; }
      }
    });
  }
}
