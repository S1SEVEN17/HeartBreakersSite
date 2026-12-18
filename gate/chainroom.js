/* ============================================================================
 * Faction Chain Watch — Hub backend (ChainRoom Durable Object + /cw/* routes)
 *
 * Phase 1 of the Chain Watch migration off Firebase (project doc claude/chainwatch-hub-contract.md).
 * Imported by gate/worker.js: `export {ChainRoom}` (so wrangler can bind the class) and cwRoute for /cw/*.
 * Leaders change the settings on /l/chainwatch.html (worker.js cwLeaderRoute -> D1 oc_config 'chainwatch'), which
 * pokes this object's /config so every connected script gets the new values at once.
 *
 * WHAT THIS IS
 *   One Durable Object instance per faction ("ChainRoom"). It is the single source of truth for the shared
 *   chain-watch layer: the chain timer, the queue, retaliations, queued members' online/idle status, and the
 *   faction settings. It holds the members' WebSocket connections and PUSHES every change to all of them the
 *   instant it happens. It reads Torn ONCE for the whole faction on a self-scheduled alarm (Hub key HUB_TORN_KEY,
 *   Torn V2, key in the Authorization header - never in the address), and folds in the chain readings scripts send
 *   from their own keys (which can only ever make the timer look *shorter* — contract §3).
 *
 * WHY A DURABLE OBJECT
 *   - It holds the ~50 live WebSockets and broadcasts to them with no polling.
 *   - Own storage + one self-scheduled alarm, so the poll loop lives in one place and survives restarts.
 *   - WebSocket *hibernation* API + alarms only (never setInterval) + an automatic ping/pong reply that doesn't wake
 *     the object: it sleeps between events, which keeps it inside the Free plan (§8).
 *
 * IDENTITY MODEL (OC identity addendum, Nov 9 2026)
 *   The script NEVER sends its Torn key. It sends {pid, faction, name}; the Hub trusts it, scoped to Heart Breakers
 *   (FACTION_ID) and - when the Hub has a member list - to current members. Damage from a spoofed pid is contained:
 *     - (Dec 4 2026) several live connections per pid (two browsers / PC + PDA / tabs; was: a new one replaced the old);
 *       only past MAX_WS_PER_MEMBER is the oldest closed,
 *     - leader rights come from the Hub's own member list (LEADER_POSITIONS), never the client,
 *     - a script's chain reading can only shorten the timer, never hide a break,
 *     - the Hub's OWN Torn reads are what move the queue on hits and drive retals.
 *
 * Changes from the first draft (Hub chat review, Nov 9 2026):
 *   - D1 binding is env.OC_DB; Torn reads are V2 with the key in the Authorization header (site rule) and V2 shapes
 *     (faction/chain, faction/attacks, faction/members - V2 'basic' has no member list).
 *   - Session secret derived from the existing Worker secrets (no hard-coded fallback, no new secret to set).
 *   - A replaced socket's close no longer drops the NEW connection; "done" retals stay done; a Hub read can't
 *     lengthen a fresher (shorter) script reading with the same count; hello re-reads members at most every 10 min
 *     and refuses pids not on the member list; /cw/sync devices keep the loop running; settings reload on save;
 *     the governor reports both levels (70% degraded / 90% fall back).
 * ========================================================================== */
import { SUITE_LATEST, SUITE_REQUIRED } from "./suite_version.js";   // the published Suite version -> scripts' update banner (Nov 15 2026)
import { rawKeep } from "./rawkeep.js";   // 💾 (Dec 18 2026) Torn answers kept as read - see rawkeep.js
const RAW_ROOM_GAP_MS = 60 * 1000;          // this room reads every 10-15 s: the newest answer is kept once a minute


/* ----------------------------------------------------------------------------
 * CONSTANTS (contract §4/§5/§8). (Until Dec 10 2026 the timers were generous on purpose - Torn caches each key's
 * response ~30 s, so reading faster just re-read the same bytes. Reads now carry Torn's `timestamp`, which skips that
 * cache - see CHAIN_FLOOR_MS.)
 * -------------------------------------------------------------------------- */

const TORN_COMMENT = "Heart Breakers Hub"; // on every Torn call the Hub makes (site rule)

// HOW OFTEN THE HUB READS TORN (Dec 10 2026 rework - replaces the old 30 s / 60 s / 2 min table and "nobody connected
// => alarm off"). User: "The hub should always run chain watch reads at least every 10 seconds, regardless of state. This
// ensures constant up to date reads. Shorter times can be filled in as needed." · "Attacks (retals) read can go to 15
// seconds." · queued members' online / idle every 10 s: "Yes." · the Hub's "Chain timer" stored-key opt-in REMOVED
// ("Shouldn't be necessary"). Every read carries Torn's `timestamp` (tornGet), which skips Torn's ~30 s response cache,
// so each answer is current - the reason faster reads are worth making at all (before, a read inside Torn's cache
// window just got the same bytes back).
//   chain     ALWAYS at least every CHAIN_FLOOR_MS - live or not, queued or not, anyone connected or not; never slowed
//             by the degraded mode. Faster only when it matters: CHAIN_LOW_MS while a live chain has <= 30 s left and
//             nobody's page is feeding the live bar; CHAIN_SETTLE_MS once the timer has run out with a count still up
//             (until Torn settles it); one read HIT_CONFIRM_MS after a member's Suite saw their fight end in a hit.
//   attacks   every ATTACKS_EVERY_MS, always (hits move the queue, enemy hits open retals)
//   members   every MEMBERS_EVERY_MS while someone is queued or a chain is live (online / idle of queued members);
//             during a war the calling room's 10 s read of the same list is reused (no second call)
// Members' Suites no longer read the chain on a timer: they send page readings (live, no API) and read with their own
// key ONLY as a backup, while the Hub's own chain reads are failing (hub_ok false after HUB_FAILS_BACKUP in a row).
const CHAIN_FLOOR_MS = 10000;
const CHAIN_LOW_MS = 5000;
const CHAIN_LOW_LEFT_MS = 30000;
const CHAIN_SETTLE_MS = 3000;
const PAGE_LIVE_MS = 10000;                // a page reading this fresh = someone's Torn tab is showing the live bar
const HIT_CONFIRM_MS = 3000;               // Torn counts the hit when the fight ends - read just after
const ATTACKS_EVERY_MS = 15000;
const MEMBERS_EVERY_MS = 10000;
const HUB_FAILS_BACKUP = 2;
const MEMBERS_HELLO_MAX_AGE_MS = 10 * 60 * 1000; // a hello re-reads the member list only if it's older than this

const RETAL_WINDOW_MS = 5 * 60 * 1000;    // a retaliation is open for 5 min after the enemy's hit
const HITTING_FLAG_MS = 20000;            // "I'm hitting now" lasts this long then auto-clears (was 45 s; 20 s per the
                                          // alerts addendum UPDATE, Nov 10 2026 - the script uses 20 s too)
const CALL_TTL_MS = 90000;                // a "called" retal lapses if not taken
const SCRIPT_READING_FRESH_MS = 35000;    // a script reading younger than this beats the Hub's (cached) read
const IDLE_WIPE_MS = 5 * 60 * 1000;       // chain ended + queue empty this long => clear transient data
const CONN_STALE_MS = 70000;              // a socket with no msg/ping for this long is treated as gone
// (Dec 4 2026, user: "Yes. Update Chain watch also." - after HB Calls' room was changed the same way) a member may keep
// several live connections (two browsers, PC + PDA, several tabs) instead of the newest closing the older one. Only
// past this many is their OLDEST closed (1000 "replaced" - the Suite then moves that one to /cw/sync, as before).
const MAX_WS_PER_MEMBER = 6;
// IDLE / OFFLINE (chainwatch-idle-offline-addendum, Nov 10 2026): a queued member whose script sends `presence`
// heartbeats (every 45 s while the Torn tab is visible) is IDLE after 3 min without one; OFFLINE = no live socket
// and no recent /cw/sync. Both are skipped for up / backup (like Away) but still get alert 3 and Panic.
const IDLE_AFTER_MS = 180000;
// OFFLINE REMOVAL (Nov 15 2026, user: "Offline for more than 60 minutes removes you from the Chain Watch hub. When you
// come back, your script should rejoin the chain watch."): a queued member whose script has been gone (no live socket,
// no /cw/sync) for this long is taken out of the queue and marked `rejoin`; their next state says me.rejoin = true and
// the script joins again by itself. The mark is dropped when they join / leave, or after REJOIN_KEEP_MS.
const OFFLINE_REMOVE_MS = 60 * 60 * 1000;
const REJOIN_KEEP_MS = 7 * 24 * 3600 * 1000;
// HUB-DRIVEN PANIC (same addendum §6): sent at 30 s, then 15 s left, once each per chain lap
const PANIC_STAGES = [{ stage: 1, sec: 30 }, { stage: 2, sec: 15 }];
// ROOM STAYS AWAKE FOR SLOW POLLERS (Nov 15 2026, user: "Chain is showing inactive when not in focus ... When out of
// focus, it should rely on HUB updates" / "the hub either wasn't detecting this properly or wasnt sending out the
// information properly"): browsers slow a background tab's timers to about one a minute, so a polling script there
// syncs every ~60 s. With the 45 s window below the room counted NOBODY present between those polls, stopped its Torn
// read loop, and each poll was answered with the reading from before the previous poll (or none). Now: the ROOM stays
// awake for SYNC_PRESENT_MS after any poll (members still show idle/offline after 45 s as before), and a poll that
// finds the chain reading older than its normal cadence gets a fresh Torn read BEFORE it is answered (handleSync).
const SYNC_PRESENT_MS = 150000;
const SYNC_STALE_MS = 45000;              // a /cw/sync device counts as present this long after its last sync
const SESSION_TTL_MS = 24 * 3600 * 1000;  // HMAC session token lifetime
const PING = '{"t":"ping"}', PONG = '{"t":"pong"}'; // answered by the runtime without waking the object

// Member-supplied "stats" (energy/cooldowns) — used for queue auto-remove rules (§5).
const HIT_ENERGY_COST = 25;
const BOOSTER_CD_CEILING = 24 * 3600;     // booster usable while cooldown < 24h (stacks to 24h) - the BASE cap only:
// BOOSTER CAP PER MEMBER (Nov 19 2026, user: "Booster cooldowns can be upgraded to a maximum of 48 hours ... Can we reliably
// determine the max cooldown (currently 29 hours) and base the icon/reading/kicked from queue from that?" -> "#1 with #2 as
// a backup ... Usable (for boosters) means anything below the max cooldown."): the cap used is, in order,
//   1. the member's own (stats.bmax, seconds) - HB Suite 0.2.90+ reads the member's perks once an hour, on the hour
//   2. the faction's (this.mem.boostMax) - worker.js reads the faction's upgrades once a day with the Hub key (/boostmax)
//   3. BOOSTER_CD_CEILING (24 h)
const BOOSTER_CD_MAX = 48 * 3600;         // Torn's highest possible cap - anything above is ignored as a misread
const FAIL_RESULTS = ["Lost", "Stalemate", "Interrupted", "Assist", "Escape", "Timeout"]; // not a landed hit
const BONUS_HITS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
const CHAIN_TIMEOUT_S = 300;              // every hit resets the chain timer to 5 minutes
const MIN_PACE_HITS_PER_HOUR = 12;        // the slowest pace that keeps a chain alive (1 hit / 5 min)
const CONFIRM_READ_GAP_MS = 10000;
// PAGE READINGS (Nov 11 2026, user): the chain count + timer read off Torn's own page (chain bar / faction chain box)
// by a member's script - live, no API call. A higher count from a page is taken straight away; for this long after
// a page reading a LOWER count from a (cached) Torn API read is ignored while the page timer says the chain's alive.
const PAGE_TRUST_MS = 45000;
// TORN'S API OVERRULES A BAD PAGE COUNT (Nov 18 2026, user screenshot: Torn showed chain 1 with 2:26 left, the Hub held
// 10 with the same timer - a page reading had read the wrong number (likely "Next bonus (10)"), and the "a lower API
// count is a stale cache" rules below then threw away every correct reply while the bad reading kept the timer alive).
// A LOWER count from Torn's API is only a stale cache for as long as Torn caches (~30 s). When every API reply for
// API_LOW_ACCEPT_MS is lower than the Hub's count, the API wins. After that, for PAGE_DISTRUST_MS, a page reading HIGHER
// than the Hub's count no longer moves it on its own - it asks Torn's API to confirm (like a script reading).
const API_LOW_ACCEPT_MS = 40000;
const PAGE_DISTRUST_MS = 10 * 60 * 1000;
// Torn: every attack resets the chain timer to 5 minutes, and 5 minutes is the most it can ever show (user, Nov 11
// 2026). Every timer the Hub accepts is capped at this; readings past it (+ a little clock slack) are rejected.
const CHAIN_TIMER_MAX_MS = 300000;
const CHAIN_TIMER_SLACK_MS = 3000;
const PAGE_MAX_JUMP = 10;                  // a page reading can move the count up by at most this much at once        // a higher count from a script -> one confirming Hub read, at most every 10 s
// PAGE-READING FILTER (Nov 13 2026, user: "There will be countless chain updates coming in at any given time, so we
// need a way to filter these out. I would be fine with a 5-10 second delay"). Every focused member's script reports
// the same chain, each with its own small clock offset, so the same count arrives many times with end times a
// little apart. A NEW count is still taken from the first reporter at once (the hit is the news); for the SAME count
// a page timer only replaces the Hub's when it differs by more than PAGE_SAME_TOL_MS and the last re-time of this
// count is at least PAGE_RETIME_GAP_MS old - anything else just refreshes the page trust (no save, no broadcast).
const PAGE_SAME_TOL_MS = 2000;
const PAGE_RETIME_GAP_MS = 5000;
const RECRUIT_DAYS = 3;
// HUB-SENT ALERTS (Nov 2026, user): the Hub times every chain alert itself (it knows the timer to the second) and
// pushes {t:"alert"} to the members it's for - a background tab still gets a WebSocket message at once, while a
// script's own timers can be throttled to once a minute. "I'm hitting" PAUSES alerts until a hit lands or the flag
// runs out (20 s). The script shows / sounds them per the member's own alert choices.
const ALERT_EARLY_MS = 400;               // fire an alert this much before its exact second (network time)
const TEST_ALERT_GAP_MS = 5000;           // "Test my alerts" at most once per 5 s per member                   // Torn: members can't add chain hits during their first 72 h (Recruit)
// (STORED-KEY CHAIN READS - the "Chain timer (during live chains)" opt-in - removed Dec 10 2026, see CHAIN_FLOOR_MS)

// Free-plan self-governor (§8): incoming DO requests per UTC day (100k free).
const WS_MESSAGE_WEIGHT = 1 / 20;          // Cloudflare bills 20 incoming WebSocket messages as 1 request
const DAILY_DO_REQUEST_SOFT = 70000;      // 70% -> "degraded": timers doubled
const DAILY_DO_REQUEST_HARD = 90000;      // 90% -> scripts fall back to their own reads

// Default faction settings — the current Firebase values set by Chris5295 (contract §7).
export const CW_DEFAULT_CONFIG = {
  topAlertSeconds: 90,
  restAlertSeconds: 60,
  thirdAlertSeconds: 30,
  firstAlertPrimaryOnly: true,
  minChain: 25,
  // (handoffSeconds / the "backup alert" was REMOVED Nov 10 2026, user: "Delete this. The normal alerts should
  //  suffice." - alert 2 already reaches #1 and #2. An old saved value is ignored and no longer sent to scripts.)
  // Nov 2026 (user): bonus heads-up this many hits before a bonus milestone
  bonusWarnHits: 5,
  // DUMPING HITS (Nov 15 2026, HB Suite 0.2.48, user: "a 'Dumping hits' function ... for users who join the queue, but
  // need to dump their energy quickly before going offline ... protects the chain bonuses"): off until a leader turns
  // it on; dumpBuffer = hits before each bonus nobody may dump into; dumpCover = scripts cover the attack button for
  // dumpers inside the buffer (tap to uncover - a warning, never a block).
  dumpOn: false, dumpBuffer: 10, dumpCover: true,
  set_by: "Chris5295 [974757]",
  set_at: 0,
};
const EDIT_PATH = "/l/chainwatch.html";   // the Leaders Hub settings page (public path; the folder name stays secret)

/* ----------------------------------------------------------------------------
 * SHARED HELPERS (CORS + JSON) — the same allow-list and {ok:false,error} shape as the /oc/* endpoints
 * -------------------------------------------------------------------------- */
const CW_CORS = {
  "Access-Control-Allow-Origin": "https://www.torn.com",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-API-Key, Authorization",
  "Access-Control-Max-Age": "86400",
};
function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, CW_CORS),
  });
}
function errResponse(error, status = 400) { return jsonResponse({ ok: false, error }, status); }
function factionId(env) { return Number(env.FACTION_ID) || 51384; }
export function leaderPos(env, position) {   // (Dec 3 2026) also used by callroom.js
  // same rule as worker.js isLeader (LEADER_POSITIONS from config.json gate.leader_positions)
  const want = String(env.LEADER_POSITIONS || "Leader,Co-leader").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return want.includes(String(position || "").toLowerCase());
}
export function cwStub(env) { return env.CHAINROOM.get(env.CHAINROOM.idFromName(String(factionId(env)))); }

/* ----------------------------------------------------------------------------
 * SESSION TOKEN — HMAC(pid . exp). Binds a connection to a pid + 24 h TTL so the profile isn't re-sent with every
 * message. Not a security boundary (identity is client-trusted). Secret: CW_SESSION_SECRET if set, else derived
 * from the Worker's existing secrets (like the site's own session secret) — never a constant in code.
 * -------------------------------------------------------------------------- */
async function hmac(env, data) {
  const secret = env.CW_SESSION_SECRET || env.SESSION_SECRET || `${env.MEMBER_DIR}|${env.LEADER_DIR}|hb-chainwatch`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function makeToken(env, pid) {
  const exp = Date.now() + SESSION_TTL_MS;
  const body = `${pid}.${exp}`;
  return { token: `${body}.${await hmac(env, body)}`, exp };
}
export async function verifyToken(env, token) {   // (Dec 3 2026) also used by callroom.js (HB Calls test)
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [pid, exp, sig] = parts;
  if (!(Number(exp) > Date.now())) return null;
  const good = await hmac(env, `${pid}.${exp}`);
  if (sig.length !== good.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ good.charCodeAt(i);
  return diff === 0 && Number(pid) > 0 ? Number(pid) : null;
}

/* ----------------------------------------------------------------------------
 * ROUTER — /cw/hello, /cw/ws, /cw/sync. One ChainRoom per faction (idFromName(faction id)).
 * -------------------------------------------------------------------------- */
export async function cwRoute(request, env, url) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CW_CORS });
  if (!env.CHAINROOM) return errResponse("chain watch isn't set up on the Hub yet", 503);
  const path = url.pathname;

  // ---- POST /cw/hello : client-reported identity -> session token ----------
  // Body: { pid, faction, name, ver?, pda? }. No key, ever (identity addendum).
  if (path === "/cw/hello" && request.method === "POST") {
    let body;
    try { body = await request.json(); } catch (e) { return errResponse("bad_json", 400); }
    const pid = Number(body && body.pid);
    if (!Number.isInteger(pid) || pid <= 0) return errResponse("missing_identity", 400);
    if (Number(body.faction) !== factionId(env)) return errResponse("wrong_faction", 403);
    // the room checks the member list (and refreshes it if older than 10 min) and works out leader rights
    const reg = await cwStub(env).fetch("https://do/register", {
      method: "POST", body: JSON.stringify({ pid, name: String(body.name || "").slice(0, 40) }),
    });
    let r = {};
    try { r = await reg.json(); } catch (e) { /* ignore */ }
    if (!r.ok) return errResponse(r.error || "not_member", 403);
    const t = await makeToken(env, pid);
    return jsonResponse({ ok: true, token: t.token, player_id: pid, name: r.name, is_leader: !!r.is_leader, expires: t.exp });
  }

  // ---- GET /cw/ws?token=...&faction=... : WebSocket upgrade --------------
  // (the token is the Hub's own session token, not a Torn key)
  if (path === "/cw/ws") {
    if (request.headers.get("Upgrade") !== "websocket") return errResponse("expected_websocket", 426);
    const pid = await verifyToken(env, url.searchParams.get("token"));
    if (!pid) return errResponse("bad_token", 403);
    const fac = Number(url.searchParams.get("faction")) || factionId(env);
    if (fac !== factionId(env)) return errResponse("wrong_faction", 403);
    return cwStub(env).fetch(new Request(`https://do/ws?pid=${pid}`, request));
  }

  // ---- POST /cw/sync : no-WebSocket fallback (§6) --------------------------
  // Body: { token, out: [msgs §2], since }. Returns { ok, in: [msgs §3], now }.
  if (path === "/cw/sync" && request.method === "POST") {
    let body;
    try { body = await request.json(); } catch (e) { return errResponse("bad_json", 400); }
    const pid = await verifyToken(env, body && body.token);
    if (!pid) return errResponse("bad_token", 403);
    const out = Array.isArray(body.out) ? body.out.slice(0, 20) : [];
    // (Dec 4 2026) + since / wait for the long poll; the room's answer is passed straight through (not awaited and
    // re-sent) so a held poll's headers reach the script at once - see "LONG POLL" in handleSync
    const res = await cwStub(env).fetch("https://do/sync", { method: "POST", body: JSON.stringify({ pid, out, since: Number(body.since) || 0, wait: Number(body.wait) || 0 }) });
    return new Response(res.body, { status: res.status, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, CW_CORS) });
  }

  return errResponse("not_found", 404);
}

/* ============================================================================
 * THE DURABLE OBJECT
 * ========================================================================== */
export class ChainRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.storage = state.storage;
    this.mem = null;          // the room, loaded lazily in ensureLoaded()
    // pid -> { ws, name, all } live sockets (rebuilt from hibernated sockets after a wake). (Dec 4 2026) `all` = every
    // live socket of that member (several allowed); `ws` = their newest. Send with sendPid / broadcast, which reach all.
    this.conns = new Map();
    // (Dec 4 2026) LONG POLL for /cw/sync devices: syncVer goes up on every change pushed to members (broadcast /
    // per-member notices); a held /cw/sync answers when it moves past the `since` it was asked with. Starts at the
    // clock so a restarted room is always "newer" than what a script last saw (it answers at once).
    this.syncVer = Date.now();
    this.syncWaiters = new Set();
    // pings are answered by the runtime itself: no wake-up, no billed request (§8)
    try { state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG)); } catch (e) { /* older runtime */ }
  }

  /* ---- persistence: one compact object holds the whole room ---------------- */
  async ensureLoaded() {
    if (this.mem) return;
    const saved = await this.storage.get("room");
    this.mem = Object.assign({
      chain: null,           // { current, max, cooldown, modifier, expires_at, as_of, src }
      queue: {},             // pid -> { pid, name, joined_at, hitting_until, stats, hits }
      status: {},            // pid -> { status, relative, ts }   (queued members only)
      retals: {},            // id  -> { id, attacker_id, attacker_name, attacker_faction, ts, expires_at, call_by, call_at, done }
      config: null,
      members: {},           // pid -> { name, position, is_leader }  (Hub's own faction/members read)
      membersAt: 0,
      syncSeen: {},          // pid -> last /cw/sync (ms)
      lastChainEndedAt: 0,
      usageDay: todayUTC(),
      usageCount: 0,
      level: 0,              // 0 normal, 1 degraded (>=70%), 2 fall back (>=90%)
      lastErr: "",           // last Torn error code (status line only)
      bonus: null,           // {at, pid, name, by, set_at} - a leader's "Assign bonus" (cleared once `at` is reached)
      turnUp: 0, turnUpAt: 0,// who's up (#1 eligible) and since when (for the backup alert)
      lastStats: {},         // pid -> the member's last stats report (kept after they leave the queue - schedule check)
      notices: {},           // pid -> [messages] waiting for a /cw/sync device
      chainFails: 0,         // (Dec 10 2026) the Hub's chain reads that failed in a row (>= HUB_FAILS_BACKUP -> hub_ok false)
      shiftNudged: {},       // shift id -> when the "your shift has started" nudge went out (Nov 10 2026)
      att: {},               // shift id -> {s, hits, first, lastHit, dirty} attendance while the shift runs (Nov 10 2026)
      attTick: 0, attFlushAt: 0,
    }, saved || {});
    // (Dec 10 2026) the "Chain timer" opt-in is gone: drop any stored (encrypted) member keys this room still holds
    ["cwOptin", "cwOptinUsed", "cwOptinBad", "optinReads", "optinDay"].forEach((k) => { delete this.mem[k]; });
    // Chain Watching Schedule (script addendum): kept in memory only, re-read from D1 when it changes / hourly
    this.sched = null; this.schedAt = 0; this.schedDirty = false;
    if (!this.mem.config) this.mem.config = await this.loadConfig();
    // Recover live sockets after a hibernation wake.
    for (const ws of this.state.getWebSockets()) {
      const meta = ws.deserializeAttachment() || {};
      if (meta.pid) this.addConn(meta.pid, ws, meta.name, true);
    }
  }

  /* ---- (Dec 4 2026) several live sockets per member ----------------------------------------------------------- */
  addConn(pid, ws, name, noCap) {
    let c = this.conns.get(pid);
    if (!c) { c = { ws, name, all: new Set() }; this.conns.set(pid, c); }
    c.all.add(ws); c.ws = ws; if (name) c.name = name;
    if (!noCap && c.all.size > MAX_WS_PER_MEMBER) {
      const at = (w) => { try { return Number((w.deserializeAttachment() || {}).at) || 0; } catch (e) { return 0; } };
      [...c.all].filter((w) => w !== ws).sort((a, b) => at(a) - at(b)).slice(0, c.all.size - MAX_WS_PER_MEMBER)
        .forEach((old) => { try { old.close(1000, "replaced"); } catch (e) { /* ignore */ } this.dropConn(pid, old); });
    }
  }
  dropConn(pid, ws) {
    const c = this.conns.get(pid);
    if (!c) return;
    c.all.delete(ws);
    if (!c.all.size) this.conns.delete(pid);
    else if (c.ws === ws) c.ws = [...c.all].pop();
  }
  // send one already-JSON'd message to every live socket of a member; returns how many took it
  sendPid(pid, s) {
    const c = this.conns.get(pid); let n = 0;
    if (!c) return 0;
    for (const ws of [...c.all]) { try { ws.send(s); n++; } catch (e) { this.dropConn(pid, ws); } }
    return n;
  }
  socketCount() { let n = 0; for (const c of this.conns.values()) n += c.all.size; return n; }
  async save() { await this.storage.put("room", this.mem); }

  async loadConfig() {
    // D1 oc_config 'chainwatch' (saved on the Leaders Hub); defaults until a leader saves.
    try {
      if (this.env.OC_DB) {
        const row = await this.env.OC_DB.prepare("SELECT v, by, ts FROM oc_config WHERE env = 'prod' AND k = 'chainwatch'").first();
        if (row && row.v) {
          return Object.assign({}, CW_DEFAULT_CONFIG, JSON.parse(row.v), { set_by: row.by || "", set_at: Number(row.ts) || 0 });
        }
      }
    } catch (e) { /* defaults */ }
    return Object.assign({}, CW_DEFAULT_CONFIG);
  }

  /* ---- DO request router (called through cwStub) ------------------------- */
  async fetch(request) {
    await this.ensureLoaded();
    this.countUsage();
    const path = new URL(request.url).pathname;
    if (path === "/register") return this.handleRegister(request);
    if (path === "/ws")       return this.handleWsUpgrade(request, new URL(request.url));
    if (path === "/sync")     return this.handleSync(request);
    if (path === "/config")   return this.handleConfigReload();
    if (path === "/status")   return this.handleStatus(new URL(request.url).searchParams.get("detail") === "1");
    // (Dec 4 2026, HB Calls 0.3.0 - user: chain bonuses can be called by anyone, "leadership can remove called bonuses",
    // warned "the same as the chain watching script") the HB Calls room passes a member's claim / drop here, so this
    // room stays the one place the bonus holder lives (the Suite shows the same holder)
    if (path === "/calls-bonus") {
      let b = {}; try { b = await request.json(); } catch (e) { /* ignore */ }
      const r = this.callsBonus(b);
      if (r.changed) { await this.save(); this.broadcastDeltas(); }
      return Response.json(r);
    }
    if (path === "/reading")  return this.handleWebReading(request);
    if (path === "/schedule-changed") {   // the Hub page changed a shift -> re-read + push to every script
      await this.reloadSchedule(true); this.broadcastDeltas();
      return Response.json({ ok: true });
    }
    if (path === "/wake") {       // (Dec 10 2026) worker.js, every 3 minutes: keep the always-on read loop running
      await this.ensureAlarm();
      return Response.json({ ok: true });
    }
    // 📡 HUB PUSH (Nov 19 2026, user picked "9. Yes" - the Hub sends a short note when something changes and the Suite
    // fetches only what changed): worker.js busNote POSTs {k, v, to} here and every connected Suite gets
    // {t: "bus", k, v} on the Chain Watch connection it already has open. to = "leaders" sends only to leaders (by the
    // member list); anything else = everyone. The newest value per k is kept (this.mem.bus) and sent once on connect
    // ({t: "bus", all}) so a Suite that was offline can tell what changed meanwhile. Notes only - never any data.
    if (path === "/bus") {
      let b = {}; try { b = await request.json(); } catch (e) { /* ignore */ }
      const k = String(b.k || "").slice(0, 20), v = String(b.v == null ? Date.now() : b.v).slice(0, 60);
      if (!/^[a-z_]+$/.test(k)) return Response.json({ ok: false });
      if (this.mem.bus && this.mem.bus[k] === v) return Response.json({ ok: true, same: true });   // nothing new
      this.mem.bus = Object.assign({}, this.mem.bus || {}, { [k]: v });
      const msg = JSON.stringify({ t: "bus", k, v }), leadersOnly = b.to === "leaders";
      let n = 0;
      for (const [pid, c] of this.conns) {
        if (leadersOnly && !(this.mem.members[pid] && this.mem.members[pid].is_leader)) continue;
        if (this.sendPid(pid, msg)) n++;
      }
      // (Dec 7 2026) LONG-POLL devices too (Chrome: Torn's CSP blocks the socket): a device that polled in the last 2 min
      // and has no socket gets the note with its next answer - held like a notice, and any waiting poll is woken now
      let q = 0;
      const recent = Date.now() - 120000;
      for (const p of Object.keys(this.mem.syncSeen || {})) {
        const pid = Number(p);
        if (!(this.mem.syncSeen[p] > recent) || this.conns.has(pid)) continue;
        if (leadersOnly && !(this.mem.members[pid] && this.mem.members[pid].is_leader)) continue;
        const L = (this.mem.notices[pid] || []).filter((x) => !(x && x.t === "bus" && x.k === k));
        L.push({ t: "bus", k, v }); this.mem.notices[pid] = L.slice(-20); q++;
      }
      await this.save();
      if (q) this.wakeSync();
      return Response.json({ ok: true, sent: n, polled: q });
    }
    // (Nov 19 2026) the faction's booster cap from its upgrades (worker.js boostMaxPull, daily) - see BOOSTER_CD_MAX
    if (path === "/boostmax") {
      let b = {}; try { b = await request.json(); } catch (e) { /* ignore */ }
      const v = Number(b.sec);
      if (v >= BOOSTER_CD_CEILING && v <= BOOSTER_CD_MAX && v !== this.mem.boostMax) { this.mem.boostMax = v; await this.save(); }
      return Response.json({ ok: true, boostMax: this.mem.boostMax || null });
    }
    if (path === "/board") return this.handleBoard();   // members' schedule page: live chain + queue (no Torn call)
    if (path === "/laststats") {   // schedule page: one member's last stats report (worker.js, signed-in member's own)
      const pid = Number(new URL(request.url).searchParams.get("pid"));
      return Response.json({ ok: true, stats: this.mem.lastStats[pid] || null });
    }
    return new Response("not found", { status: 404 });
  }

  /* ---- /register : member check + leader rights (from /cw/hello) ---------- */
  async handleRegister(request) {
    const body = await request.json();
    const pid = Number(body.pid);
    if (Date.now() - (this.mem.membersAt || 0) > MEMBERS_HELLO_MAX_AGE_MS) await this.readMembers(Date.now());
    const haveList = Object.keys(this.mem.members).length > 0;
    const m = this.mem.members[pid];
    await this.save();
    // with a member list: current members only. Without one (Torn down): trust the client, like the OC endpoints.
    if (haveList && !m) return Response.json({ ok: false, error: "not_member" });
    return Response.json({ ok: true, name: (m && m.name) || body.name || "", is_leader: !!(m && m.is_leader) });
  }

  /* ---- /ws : accept the socket with hibernation --------------------------- */
  async handleWsUpgrade(request, url) {
    const pid = Number(url.searchParams.get("pid"));
    if (!pid) return new Response("no pid", { status: 400 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const name = (this.mem.members[pid] && this.mem.members[pid].name) || "Unknown";
    server.serializeAttachment({ pid, name, seen: Date.now(), at: Date.now() });   // at = opened (oldest goes first past the cap)
    this.state.acceptWebSocket(server);
    this.sendTo(server, { t: "bus", all: this.mem.bus || {} });   // 📡 HUB PUSH: what changed while this Suite was away

    // (Dec 4 2026) several live connections per member (was §1 "one per member: the older one is closed", which kept
    // two browsers / PC + PDA knocking each other off live). Only past MAX_WS_PER_MEMBER does the oldest go.
    this.addConn(pid, server, name);

    await this.ensureAlarm();                       // first connection: start the read loop
    if (!this.sched) await this.reloadSchedule(false);
    this.sendTo(server, this.snapshotMessage(pid)); // full snapshot right away
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ---- hibernation callbacks ---------------------------------------------- */
  async webSocketMessage(ws, raw) {
    await this.ensureLoaded();
    this.countUsage(WS_MESSAGE_WEIGHT);   // billed 20:1
    const meta = ws.deserializeAttachment() || {};
    const pid = meta.pid;
    if (!pid) return;
    meta.seen = Date.now();
    ws.serializeAttachment(meta);
    // (Dec 4 2026) every live socket of the member speaks for them (a socket we don't know yet - e.g. after a wake - joins)
    { const c = this.conns.get(pid); if (!c || !c.all.has(ws)) this.addConn(pid, ws, meta.name, true); }
    let msg;
    try { msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw)); } catch (e) { return; }
    await this.onMessage(pid, msg);
  }
  async webSocketClose(ws) {
    const meta = ws.deserializeAttachment() || {};
    // forget only THIS socket; the member stays connected while any other of theirs is open
    if (meta.pid) this.dropConn(meta.pid, ws);
    try { ws.close(1000, "bye"); } catch (e) { /* already closed */ }
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }

  /* ---- message handling (script -> Hub, contract §2) --------------------- */
  async onMessage(pid, msg) {
    const t = msg && msg.t;
    if (!t) return;
    let changed = false;
    // any message from a queued member is proof of life (presence heartbeat, join, stats, away, hitting, sync poll)
    const qLive = this.mem.queue[pid], wasPresence = qLive ? this.presenceOf(qLive, Date.now()) : null;
    if (qLive) qLive.last_seen = Date.now();
    switch (t) {
      // PRESENCE heartbeat (idle/offline addendum): marks the script as heartbeat-capable; idle -> active is broadcast
      case "presence": {
        if (qLive) { qLive.presence_cap = true; if (wasPresence !== "active") changed = true; }
        break;
      }
      case "chain": changed = this.applyScriptChain(msg); break;       // shorten-only (§3)
      case "stats": {
        const st = sanitizeStats(msg);
        this.mem.lastStats[pid] = st;            // kept for the Chain Watching Schedule's energy check
        const q = this.mem.queue[pid];
        if (q) { q.stats = st; changed = true; } else await this.save();
        break;
      }
      case "bonus": changed = this.doAssignBonus(pid, msg); break;
      // CHAIN WATCHING SCHEDULE from the script (addendum): same rules as the Hub page (cwShiftAdd / cwShiftDelete)
      case "shift_add": case "shift_cancel": case "shift_remove": changed = await this.doShift(pid, t, msg); break;
      case "join": changed = this.doJoin(pid, msg); break;
      // AWAY (addendum, Nov 2026): stay in the queue but don't get picked as up / backup until back
      case "away": {
        const q = this.mem.queue[pid];
        if (q && !!msg.on !== !!q.away) { q.away = !!msg.on; q._offlineSince = 0; changed = true; }
        break;
      }
      case "leave":
        if (this.mem.rejoin) delete this.mem.rejoin[pid];  // chose to leave: no automatic rejoin
        if (this.mem.queue[pid]) { delete this.mem.queue[pid]; delete this.mem.status[pid]; changed = true; }
        // (Nov 15 2026, user: "Leaving the queue does not stop alerts") chain alerts still waiting for this member's
        // next /cw/sync are dropped
        if (this.mem.notices[pid]) {
          const keep = this.mem.notices[pid].filter((n) => n.t !== "panic" && !(n.t === "alert" && (n.kind === "timer" || n.kind === "up")));
          if (keep.length) this.mem.notices[pid] = keep; else delete this.mem.notices[pid];
        }
        break;
      case "hitting": {
        // "I'm hitting" also PAUSES alerts 1 & 2 for everyone until a hit lands or the flag runs out (20 s) - alert 3
        // and Panic still fire (Nov 10 2026, user)
        const q = this.mem.queue[pid];
        if (q) { q.hitting_until = msg.on ? Date.now() + HITTING_FLAG_MS : 0; changed = true; }
        if (q && !msg.on) await this.ensureAlertAlarm();   // paused alerts may be due straight away
        break;
      }
      case "test_alert": {   // "Test my alerts": the full path - script -> Hub -> back to this member only
        const now = Date.now(), last = (this._testAt = this._testAt || {})[pid] || 0;
        if (now - last < TEST_ALERT_GAP_MS) break;
        this._testAt[pid] = now;
        this.notify(pid, { t: "alert", kind: "test", test: true, stage: 0, seconds: 0, now,
          chain: (this.mem.chain && this.mem.chain.current) || 0, text: "Test alert from the Hub - if you can see / hear this, your alerts work." });
        break;
      }
      case "diag": {   // 🔍 Alert check (HB Suite 0.2.21, leaders): the Hub's alert log + why it is / isn't alerting now
        const me = this.mem.members[pid];
        if (!me || !me.is_leader) break;
        const now = Date.now(), c = this.mem.chain || {};
        this.notify(pid, { t: "diag", now, why: this.alertWhyNot(now), chain: c.current || 0,
          left: c.expires_at ? Math.round((c.expires_at - now) / 1000) : null, src: c.src || "",
          stages: this.alertStages().map((x) => x.sec), min_chain: Number((this.mem.config || {}).minChain) || 0,
          sockets: this.socketCount(), members_live: this.conns.size, sync_devices: Object.keys(this.mem.syncSeen).length,
          // (Nov 15 2026) how the Hub knows the chain: its last Torn API answer, any read error, the last page reading
          api: this.mem.apiSaid || null, api_low: this.mem.apiLow || 0, api_err: this.mem.chainErr || "",
          api_read_at: this.mem._chainAt || 0, page_at: c.page_at || 0,
          queue: this.orderedQueue().map((x) => ({ pid: x.pid, name: x.name, can_hit: x.can_hit, away: x.away, presence: x.presence,
            via: this.conns.has(Number(x.pid)) ? "ws" : (this.mem.syncSeen[x.pid] ? "sync" : "none") })),
          log: (this.mem.alertLog || []).slice(-30) });
        break;
      }
      // VERIFY (HB Suite 0.2.22, user: "When a chain reaches 0, force an API/Hub check to make sure its actually dead"):
      // a script's timer ran out with a count still up -> read Torn's faction/chain now (shared 10 s gap, so a whole
      // queue asking at once is still ONE Torn call). A dead chain comes back as 0 and ends every alert.
      case "verify": { const c = this.mem.chain; if (c && c.current > 0) this.requestConfirmRead(); break; }
      case "landed": await this.hitConfirm(); break;           // (Dec 10 2026) a Suite saw its fight end in a hit - see hitConfirm
      case "retal": changed = this.doRetalAction(pid, msg); break;
      case "dump": changed = this.doDump(pid, msg); break;             // DUMPING HITS (Nov 15 2026)
      default: break; // hello / ping: nothing to store
    }
    if (changed) {
      await this.save();
      this.broadcastDeltas();
      if (t === "join") await this.ensureAlarm();
      if (t === "chain") await this.ensureAlertAlarm();    // a shorter timer can bring an alert forward
    }
  }

  /* ---- JOIN (queue rules live here now, §5) ------------------------------- */
  doJoin(pid, msg) {
    if (this.mem.rejoin) delete this.mem.rejoin[pid];      // (Nov 15 2026) back in - the offline mark is done
    if (this.mem.queue[pid]) return false;
    const m = this.mem.members[pid] || {};
    // RECRUITS (Nov 2026, user): Torn doesn't count chain hits from members in their first 72 h, so they can't join
    // - and they're told why.
    if (isRecruit(m)) {
      const d = Number(m.days);
      this.notify(pid, { t: "notice", kind: "join_refused", reason: "recruit", now: Date.now(),
        text: "You're still a Recruit, so your hits won't count toward the chain yet. Torn only counts chain hits from "
          + "members who've been in the faction for 72 hours" + (Number.isFinite(d) ? ` (you joined ${d} day${d === 1 ? "" : "s"} ago)` : "")
          + ". You can join the queue once your Recruit status ends." });
      return false;
    }
    this.mem.queue[pid] = {
      pid,
      name: m.name || (this.conns.get(pid) && this.conns.get(pid).name) || "Unknown",
      joined_at: Date.now(), hitting_until: 0, away: false, last_seen: Date.now(),
      stats: msg.stats ? sanitizeStats(msg.stats) : (this.mem.lastStats[pid] || null), hits: 0,
    };
    if (msg.stats) this.mem.lastStats[pid] = this.mem.queue[pid].stats;
    return true;
  }

  /* ---- DUMPING HITS (Nov 15 2026, HB Suite 0.2.48, user) ---------------------------------------------------
   * A queued member who has to go offline burns their energy fast. To keep bonus hits for the expected hitter:
   *   - leaders set config.dumpBuffer: the last N hits before every bonus are protected (no dumping into them);
   *   - the Hub hands out an ALLOWANCE: min(their energy / 25, hits to the next bonus - buffer - what other dumpers
   *     still hold). Everyone's allowance comes out of the same room, so two dumpers can't be promised the same hits;
   *   - {t:"dump", do:"ask"} -> {t:"dump", kind:"offer"|"refused"} (nothing reserved); do:"start" reserves it
   *     (queue row .dump = {st:"on", allow, done, stop_at, bonus}); do:"hit" {done} reports progress; do:"stop" ends;
   *   - a dumper is never #1 / #2 (extras) while st "on";
   *   - dumpCheck: allowance used / chain at stop_at -> kind "done" (room left: may ask again) or kind "stop"
   *     (inside the buffer: st "stopped", kept so the script can cover the attack button); when that bonus is taken
   *     -> kind "reopen" to everyone stopped or refused (user: told automatically when room opens up again).
   * Anyone in the queue may dump (user: "Anyone"). The Hub only counts and tells - it can't stop a hit.
   * --------------------------------------------------------------------------------------------------------- */
  dumpRoom(pid) {
    const cfg = this.mem.config || CW_DEFAULT_CONFIG, cur = (this.mem.chain && Number(this.mem.chain.current)) || 0;
    const next = dumpBonus(cur), buffer = Math.max(1, Number(cfg.dumpBuffer) || CW_DEFAULT_CONFIG.dumpBuffer);
    let held = 0;
    for (const q of Object.values(this.mem.queue)) {
      if (Number(q.pid) === Number(pid) || !q.dump || q.dump.st !== "on") continue;
      held += Math.max(0, Math.min(q.dump.allow - q.dump.done, q.dump.stop_at - cur));
    }
    return { cur, next, buffer, held, room: next ? next - cur - buffer - held : 999 };
  }
  doDump(pid, msg) {
    const q = this.mem.queue[pid], cfg = this.mem.config || CW_DEFAULT_CONFIG, now = Date.now();
    const say = (kind, o) => this.notify(pid, Object.assign({ t: "dump", kind, now }, o));
    if (!q) { say("refused", { text: "Join the queue first." }); return false; }
    if (msg.do === "stop") { if (!q.dump && !q.dumpWait) return false; delete q.dump; delete q.dumpWait; return true; }
    if (msg.do === "hit") {
      if (!q.dump || q.dump.st !== "on") return false;
      const d = Math.max(q.dump.done, Math.min(q.dump.allow, Math.floor(Number(msg.done)) || 0));
      if (d === q.dump.done) return false;
      q.dump.done = d; this.dumpCheck(now); return true;
    }
    if (msg.do !== "ask" && msg.do !== "start") return false;
    if (!cfg.dumpOn) { say("refused", { text: "Dumping is switched off by leaders." }); return false; }
    const R = this.dumpRoom(pid), e = energyNow(q, now),
      eh = e == null || !(q.stats && Number(q.stats.energyMax) > 0) ? null : Math.floor(e / HIT_ENERGY_COST);   // null = energy not known (no stats reading): capped at 50
    if (eh === 0) { say("refused", { text: "You don't have the energy for a hit." }); return false; }
    if (R.room <= 0) {
      q.dumpWait = R.next;                                   // told when this bonus has been taken
      say("refused", { wait: true, bonus: R.next, buffer: R.buffer,
        text: `No dumping until the bonus at ${R.next} is taken - the last ${R.buffer} hits before it are protected` + (R.next - R.cur > R.buffer ? " (other dumpers hold the rest)." : ".") });
      return true;
    }
    const allow = Math.min(eh == null ? 50 : eh, R.room);
    // stop_at counts the hits other dumpers still hold (they land in between); capped = the room, not their energy,
    // set the allowance - so they still have energy when it's used up
    const stopAt = R.cur + R.held + allow, capped = eh == null || allow < eh;
    if (msg.do === "ask") { say("offer", { allow, stop_at: stopAt, energy_hits: eh, bonus: R.next, buffer: R.buffer, chain: R.cur }); return false; }
    q.dump = { st: "on", allow, done: 0, stop_at: stopAt, bonus: R.next, at: now, capped };
    delete q.dumpWait;
    say("started", { allow, stop_at: q.dump.stop_at, bonus: R.next, buffer: R.buffer, chain: R.cur });
    return true;
  }
  // run whenever the chain or a dumper's count moves; true = something changed (caller saves / broadcasts)
  dumpCheck(now) {
    const cfg = this.mem.config || CW_DEFAULT_CONFIG, cur = (this.mem.chain && Number(this.mem.chain.current)) || 0;
    const next = dumpBonus(cur), buffer = Math.max(1, Number(cfg.dumpBuffer) || CW_DEFAULT_CONFIG.dumpBuffer);
    let changed = false;
    for (const q of Object.values(this.mem.queue)) {
      const pid = Number(q.pid), d = q.dump;
      if (q.dumpWait && (!cur || next !== q.dumpWait)) {
        if (cur && cfg.dumpOn) this.notify(pid, { t: "dump", kind: "reopen", now, text: `Dumping is open again - the bonus at ${q.dumpWait} has been taken.` });
        delete q.dumpWait; changed = true;
      }
      if (!d) continue;
      if (d.st === "on") {
        const gone = !this.conns.has(pid) && !(this.mem.syncSeen[pid] && now - this.mem.syncSeen[pid] <= SYNC_PRESENT_MS);
        if (gone || !cfg.dumpOn || !cur) { delete q.dump; changed = true; continue; }       // left / switched off / chain over
        const inside = next && next - cur <= buffer;
        if (d.done >= d.allow && !d.capped) {                // out of energy: finished, nothing to protect against
          delete q.dump; changed = true;
          this.notify(pid, { t: "dump", kind: "done", now, chain: cur, done: d.done, allow: d.allow, finished: true, text: `Dump finished - ${d.done} hit${d.done === 1 ? "" : "s"}.` });
        } else if (inside) {
          d.st = "stopped"; changed = true;
          this.notify(pid, { t: "dump", kind: "stop", now, bonus: next, buffer, chain: cur, done: d.done, allow: d.allow,
            text: `STOP - the next ${next - cur} hit${next - cur === 1 ? " is" : "s are"} reserved for the bonus at ${next}.` });
        } else if (d.done >= d.allow || cur >= d.stop_at) {
          delete q.dump; changed = true;
          this.notify(pid, { t: "dump", kind: "done", now, chain: cur, done: d.done, allow: d.allow,
            text: d.done >= d.allow ? `Dump finished - ${d.done} hit${d.done === 1 ? "" : "s"}.` : `Chain reached ${d.stop_at} - your dump allowance is over. Ask again if you still have energy.` });
        }
      } else if (d.st === "stopped" && (!cur || next !== d.bonus)) {
        if (cur && cfg.dumpOn) this.notify(pid, { t: "dump", kind: "reopen", now, text: `Dumping is open again - the bonus at ${d.bonus} has been taken.` });
        delete q.dump; changed = true;
      }
    }
    return changed;
  }

  /* ---- ASSIGN BONUS (Nov 2026, user): a leader names who takes the next bonus hit (script button) ---------- */
  doAssignBonus(pid, msg) {
    const me = this.mem.members[pid];
    if (!me || !me.is_leader) { this.notify(pid, { t: "notice", kind: "bonus_refused", text: "Only leaders can assign the bonus hit.", now: Date.now() }); return false; }
    if (msg.pid == null || msg.pid === 0) { if (!this.mem.bonus) return false; this.mem.bonus = null; return true; }
    const who = this.mem.members[Number(msg.pid)];
    if (!who) { this.notify(pid, { t: "notice", kind: "bonus_refused", text: "That player isn't on the member list.", now: Date.now() }); return false; }
    const cur = (this.mem.chain && this.mem.chain.current) || 0;
    const at = Number(msg.at) > cur && BONUS_HITS.includes(Number(msg.at)) ? Number(msg.at) : nextBonus(cur);
    this.mem.bonus = { at, pid: Number(msg.pid), name: who.name, by: `${me.name} [${pid}]`, set_at: Date.now() };
    return true;
  }

  /* ---- (HB Calls 0.3.0) claim / drop the NEXT bonus from HB Calls: anyone claims it for themselves (first claim
   * wins), the holder or a leader drops it. Same mem.bonus the leader "Assign bonus" uses (cleared once reached). */
  callsBonus(b) {
    const pid = Number(b.pid) || 0, lead = !!b.lead || !!(this.mem.members[pid] && this.mem.members[pid].is_leader);
    const cur = (this.mem.chain && this.mem.chain.current) || 0, next = nextBonus(cur), B = this.mem.bonus;
    const active = B && B.at > cur ? B : null;
    if (!pid) return { ok: false, why: "bad" };
    if (b.do === "drop") {
      if (!active) return { ok: true, none: true };
      if (active.pid !== pid && !lead) return { ok: false, why: "notyours", name: active.name, at: active.at };
      this.mem.bonus = null; return { ok: true, changed: true };
    }
    if (!next) return { ok: false, why: "nobonus" };
    if (active && active.pid !== pid) return { ok: false, why: "taken", name: active.name, at: active.at };
    if (active) return { ok: true, same: true, at: active.at };
    const name = String(b.name || (this.mem.members[pid] || {}).name || ("#" + pid)).slice(0, 40);
    this.mem.bonus = { at: next, pid, name, by: `${name} [${pid}] (HB Calls)`, set_at: Date.now() };
    return { ok: true, changed: true, at: next };
  }
  /* ---- (HB Calls 0.3.0) send the chain count + bonus holder to the HB Calls room when they change (no Torn calls) */
  pushCalls(base) {
    try {
      if (!this.env.CALLROOM) return;
      const c = this.mem.chain || {}, b = (base && base.bonus) || null;
      const key = JSON.stringify({ cur: Number(c.current) || 0, next: b ? b.next || 0 : 0, warn: b ? b.warn_from || 0 : 0,
        pid: b && b.pid ? Number(b.pid) : 0, name: b && b.name ? b.name : "" });
      if (key === this._callsPush) return;
      this._callsPush = key;
      const room = this.env.CALLROOM.get(this.env.CALLROOM.idFromName(String(factionId(this.env))));
      const pr = room.fetch("https://do/chain", { method: "POST", body: key }).catch(() => { this._callsPush = ""; });
      try { if (this.state.waitUntil) this.state.waitUntil(pr); } catch (e) { /* not available */ }
    } catch (e) { /* HB Calls must never break Chain Watch */ }
  }

  /* ---- schedule: script sign-up / cancel / leader remove -> D1, then push the new schedule to everyone ---- */
  async doShift(pid, t, msg) {
    if (!this.env.OC_DB) { this.notify(pid, { t: "notice", kind: "shift_refused", text: "The schedule isn't available right now.", now: Date.now() }); return false; }
    const m = this.mem.members[pid] || {};
    let r;
    if (t === "shift_add") {
      r = await cwShiftAdd(this.env, pid, m.name || (this.conns.get(pid) || {}).name || "Unknown", msg.start, msg.hours, msg.role,
                           await cwStatsFor(this.env, pid, this.mem.lastStats[pid]), msg.minutes);
    } else if (t === "shift_remove") {
      if (!m.is_leader) r = { ok: false, error: "Only leaders can remove other members' shifts." };
      else r = await cwShiftDelete(this.env, msg.id, pid, true);
    } else {
      r = await cwShiftDelete(this.env, msg.id || null, pid, false);   // own registration only
    }
    if (!r.ok) { this.notify(pid, { t: "notice", kind: "shift_refused", text: r.error, now: Date.now() }); return false; }
    await this.reloadSchedule(true);
    return true;
  }
  async reloadSchedule(dirty) {
    try { this.sched = this.env.OC_DB ? await cwShiftRows(this.env) : []; this.schedAt = Date.now(); if (dirty) this.schedDirty = true; }
    catch (e) { /* keep the last copy */ }
  }
  // the addendum's payload: {shifts: [{id, pid, name, start, hours, minutes, role, est_hits, need_hits}], mine, mine_ids, max_shifts}
  schedulePayload(pid) {
    const rows = this.sched || [];
    const mineAll = rows.filter((x) => Number(x.pid) === Number(pid));   // up to CW_MAX_SHIFTS, earliest first
    const mine = mineAll[0];
    return {
      shifts: rows.map((x) => ({ id: x.id, pid: x.pid, name: x.name, start: x.start_at,
                                hours: Math.round((x.end_at - x.start_at) / 1800) / 2,   // half-hour steps (0.5, 1, 1.5 ...)
                                minutes: Math.round((x.end_at - x.start_at) / 60),
                                role: x.role, est_hits: x.est_hits, need_hits: x.need_hits })),
      mine: mine ? mine.id : null,                 // earliest (kept for older scripts)
      mine_ids: mineAll.map((x) => x.id),           // Nov 10 2026: all of this member's shifts (max 2)
      max_shifts: CW_MAX_SHIFTS,
    };
  }

  /* ---- SHIFT START NUDGE (Nov 10 2026, user: "Start shift nudge") -------------------------------------------------
   * When a scheduled watcher's shift is running and they're here (script connected / syncing) but NOT in the queue,
   * the Hub sends them ONE alert per shift:
   *   {t:"alert", kind:"shift_start", stage:0, shift:{id, role, role_name, start, end}, text, now}
   * The script sounds / notifies it like the other alerts and shows "Join the queue". A member who wasn't here when
   * the shift started gets it when they connect (while the shift still runs). Already queued at the start = no
   * nudge. The room wakes at the shift's start for members who are here, so it lands on time.
   * ------------------------------------------------------------------------------------------------------------- */
  shiftNudges(now) {
    if (!this.sched) return;
    const nowS = Math.floor(now / 1000), live = new Set(this.sched.map((x) => String(x.id)));
    Object.keys(this.mem.shiftNudged).forEach((id) => { if (!live.has(id)) delete this.mem.shiftNudged[id]; });
    for (const x of this.sched) {
      if (x.start_at > nowS || x.end_at <= nowS || this.mem.shiftNudged[x.id]) continue;
      const pid = Number(x.pid);
      if (this.mem.queue[pid]) { this.mem.shiftNudged[x.id] = now; continue; }   // already in the queue - nothing to say
      if (!this.conns.has(pid) && !this.mem.syncSeen[pid]) continue;              // not here yet - when they connect
      this.mem.shiftNudged[x.id] = now;
      const roleName = CW_ROLES[x.role] || x.role;
      const t = (s) => new Date(s * 1000).toISOString().slice(11, 16);
      this.notify(pid, { t: "alert", kind: "shift_start", stage: 0, now,
        shift: { id: x.id, role: x.role, role_name: roleName, start: x.start_at, end: x.end_at },
        text: `Your chain watch shift has started (${roleName}, ${t(x.start_at)}-${t(x.end_at)} TCT) - join the queue.` });
    }
  }
  nextShiftNudgeAt(now) {
    if (!this.sched) return null;
    let at = null;
    for (const x of this.sched) {
      const ms = x.start_at * 1000, pid = Number(x.pid);
      if (ms <= now || this.mem.shiftNudged[x.id] || this.mem.queue[pid]) continue;
      if (!this.conns.has(pid) && !this.mem.syncSeen[pid]) continue;
      if (at == null || ms < at) at = ms;
    }
    return at;
  }

  /* ---- SHIFT ATTENDANCE (Nov 10 2026, user: "Shift attendance") --------------------------------------------------
   * For each running shift: seconds the watcher spent in the queue (not away) and their landed hits during the
   * shift. Kept in mem.att, written to D1 cw_att every 5 min and when the shift ends (one upsert per shift). The
   * schedule page turns it into kept (in the queue >= half the shift) / partly / missed (never in the queue - also
   * when the room never saw them, i.e. no cw_att row). Counted only while the room runs - it runs whenever anyone
   * (incl. the watcher) has Chain Watch open, so a watcher who's there is always counted.
   * ------------------------------------------------------------------------------------------------------------- */
  trackAttendance(now) {
    const last = this.mem.attTick || now;
    this.mem.attTick = now;
    if (!this.sched) return;
    const dt = Math.max(0, Math.min(now - last, 300000)) / 1000;   // gap since the last tick (max 5 min)
    const nowS = now / 1000;
    for (const x of this.sched) {
      if (x.start_at > nowS || x.end_at <= nowS - dt) continue;     // not running during this gap
      const q = this.mem.queue[Number(x.pid)];
      if (!q || q.away) continue;
      const a = this.mem.att[x.id] || (this.mem.att[x.id] = { s: 0, hits: 0, first: 0, lastHit: 0, end: x.end_at, dirty: true });
      // only the part of the gap inside the shift
      const from = Math.max(nowS - dt, x.start_at, (Number(q.joined_at) || 0) / 1000), to = Math.min(nowS, x.end_at);
      if (to > from) { a.s += to - from; a.dirty = true; }
      if (!a.first) { a.first = Math.floor(Math.max(Number(q.joined_at) / 1000 || nowS, x.start_at)); a.dirty = true; }
    }
  }
  attendanceHits(rows, FAC, facOf) {
    if (!this.sched || !this.sched.length) return;
    rows.forEach(({ a, ended, res }) => {
      if (!ended || facOf(a.attacker) !== FAC || FAIL_RESULTS.includes(res)) return;
      const pid = Number((a.attacker && a.attacker.id) || 0), es = ended / 1000;
      const x = this.sched.find((r) => Number(r.pid) === pid && r.start_at <= es && es < r.end_at);
      if (!x) return;
      const at = this.mem.att[x.id] || (this.mem.att[x.id] = { s: 0, hits: 0, first: 0, lastHit: 0, end: x.end_at, dirty: true });
      if (ended <= at.lastHit) return;                             // already counted (rows are oldest first)
      at.lastHit = ended; at.hits++; at.dirty = true;
    });
  }
  async flushAttendance(now, force) {
    const ids = Object.keys(this.mem.att);
    if (!ids.length || !this.env.OC_DB) return;
    const nowS = now / 1000, due = force || now - (this.mem.attFlushAt || 0) >= 300000;
    const write = ids.filter((id) => this.mem.att[id].dirty && (due || this.mem.att[id].end <= nowS));
    if (write.length) {
      this.mem.attFlushAt = now;
      for (const id of write) {
        const a = this.mem.att[id];
        try {
          await this.env.OC_DB.prepare("INSERT INTO cw_att (shift_id, in_queue_s, hits, first_in, updated) VALUES (?, ?, ?, ?, ?) " +
            "ON CONFLICT (shift_id) DO UPDATE SET in_queue_s = excluded.in_queue_s, hits = excluded.hits, first_in = excluded.first_in, updated = excluded.updated")
            .bind(Number(id), Math.round(a.s), a.hits, a.first || null, now).run();
          a.dirty = false;
        } catch (e) { /* table not there yet - next flush */ }
      }
    }
    // ended + written: forget it
    ids.forEach((id) => { const a = this.mem.att[id]; if (a.end <= nowS && !a.dirty) delete this.mem.att[id]; });
  }

  /* ---- (Dec 4 2026) wake held /cw/sync long polls: something changed for members ---- */
  wakeSync() {
    this.syncVer++;
    if (!this.syncWaiters.size) return;
    const ws = [...this.syncWaiters]; this.syncWaiters.clear();
    ws.forEach((w) => { clearTimeout(w.t); w.res(true); });
  }

  /* ---- a message for one member (WebSocket now, or held for their next /cw/sync) ---- */
  notify(pid, obj) {
    const c = this.conns.get(pid);
    if (c) { this.sendPid(pid, JSON.stringify(obj)); return; }          // (Dec 4 2026) every open tab / browser of theirs
    const list = (this.mem.notices[pid] = (this.mem.notices[pid] || []).concat(obj).slice(-5));
    this.wakeSync();                                                     // a held poll of theirs answers now
    return list;
  }

  /* ---- RETAL actions (call / release / done) ----------------------------- */
  doRetalAction(pid, msg) {
    const r = this.mem.retals[msg.id];
    if (!r || r.done) return false;
    const name = (this.mem.members[pid] && this.mem.members[pid].name) || "someone";
    if (msg.action === "call") { r.call_by = name; r.call_at = Date.now(); }
    else if (msg.action === "release") { if (r.call_by !== name) return false; r.call_by = null; r.call_at = 0; }
    else if (msg.action === "done") { r.done = true; }
    else return false;
    return true;
  }

  /* ---- CHAIN: script-sourced reading (shorten-only, §3) ------------------- */
  applyScriptChain(msg) {
    if (msg && msg.src === "page") return this.applyPageChain(msg);
    const now = Date.now();
    const cur = Number(msg.current) || 0;
    // `end` (Torn's absolute expiry, epoch s) is preferred; `timeout` (seconds left, frozen in Torn's cache) is the
    // fallback for older scripts
    const reading_expires = this.chainExpiry(msg, now);
    if (!reading_expires || cur <= 0) return false;      // a script can never start/stop a chain on its own
    const c = this.mem.chain;
    if (!c || (!c.current && now - c.as_of > 60000)) {
      // No (recent) Hub baseline -> accept it as a provisional reading; the Hub read confirms/corrects `current`.
      // A Hub reading of 0 from the last minute wins: a late script reading can't bring a broken chain back.
      this.mem.chain = {
        current: cur, max: Number(msg.max) || cur, cooldown: Number(msg.cooldown) || 0,
        modifier: msg.modifier != null ? Number(msg.modifier) : null,
        expires_at: reading_expires, as_of: now, src: "script",
      };
      return true;
    }
    if (cur > c.current && c.current > 0 && cur - c.current <= 10) {
      // CONFIRMED-HIT REFRESH (Nov 2026, user): a higher count means a hit probably just landed - but a reading
      // could be wrong, so the Hub CONFIRMS it with one read of its own (at most every 10 s) instead of trusting it.
      // Nothing changes until that read says so.
      this.requestConfirmRead();
      return false;
    }
    if (cur !== c.current) return false;                // only for the count the Hub itself saw
    if (reading_expires < c.expires_at) { c.expires_at = reading_expires; c.as_of = now; c.src = "script"; return true; }
    return false;
  }

  /* ---- PAGE READING (Nov 11 2026, user: "set that up") ----------------------------------------------------------
   * script -> Hub {t:"chain", src:"page", current, max?, end_ms?, remaining_ms?}
   *   current       the count on Torn's page (chain bar / faction chain box)
   *   end_ms        when the page timer hits 0, on the HUB clock (script: Date.now() + hubOffset + remaining) - preferred
   *   remaining_ms  the page timer (ms) - used when end_ms is missing (the Hub adds it to its own now)
   * Torn's page is updated live by Torn itself, so it beats any API read (whose reply can be cached for seconds):
   *   - a HIGHER count (by 1..10) is taken at once: new lap, alerts re-armed, a fresh timer - no waiting for the
   *     Hub's confirming API read;
   *   - the SAME count: the page timer replaces the Hub's (either way, within 0..300 s) - it's the real one;
   *   - a lower count / 0 is never taken from a page (a script can't stop a chain) - it asks the Hub for a read.
   * For PAGE_TRUST_MS after a page reading, applyHubChain ignores a LOWER count from Torn's API while the page timer
   * still has time left (a cached reply from before the hit), so the timer can't jump back.
   * ------------------------------------------------------------------------------------------------------------- */
  applyPageChain(msg) {
    const now = Date.now();
    const cur = Math.floor(Number(msg.current) || 0);
    let end = Number(msg.end_ms) || 0;
    const cap = now + CHAIN_TIMER_MAX_MS + CHAIN_TIMER_SLACK_MS;
    if (!(end > now - 5000 && end <= cap)) end = Number(msg.remaining_ms) > 0 ? now + Number(msg.remaining_ms) : 0;
    if (!(end > now && end <= cap)) end = 0;
    if (end) end = Math.min(end, now + CHAIN_TIMER_MAX_MS);  // never more than 5 minutes
    const c = this.mem.chain;
    if (cur <= 0 || !end) {                              // page shows no live chain / no timer: let Torn's API decide
      if (c && c.current > 0) this.requestConfirmRead();
      return false;
    }
    if (c && c.current > 0 && cur < c.current) { this.requestConfirmRead(); return false; }
    if (c && c.current > 0 && cur > c.current + PAGE_MAX_JUMP) { this.requestConfirmRead(); return false; }
    // (Nov 18 2026) after Torn's API overruled a page count, higher page counts are confirmed by the API first
    if (c && cur > c.current && now < (this.mem.pageDistrustUntil || 0)) { this.requestConfirmRead(); return false; }
    // PAGE-READING FILTER (see the constants): the same count again - re-time only for a real difference, at most
    // once per PAGE_RETIME_GAP_MS; otherwise just keep the page trust fresh (nothing saved / broadcast)
    if (c && cur === c.current && c.expires_at
        && (Math.abs(c.expires_at - end) <= PAGE_SAME_TOL_MS || now - (c.retime_at || c.as_of || 0) < PAGE_RETIME_GAP_MS)) {
      c.page_at = now;
      return false;
    }
    this.mem.chain = {
      current: cur, max: Number(msg.max) || (c && c.max) || cur, cooldown: 0,
      modifier: c && c.modifier != null ? c.modifier : null,
      expires_at: end, as_of: now, src: "page", page_at: now, cooldown_until: 0,
      retime_at: now,                                    // PAGE-READING FILTER: when this count was last (re)timed
    };
    if (this.mem.bonus && cur >= this.mem.bonus.at) this.mem.bonus = null;
    this.mem.lastChainEndedAt = 0;
    if (!c || cur !== c.current) this.requestConfirmRead();   // a new hit: the Hub's own read catches up (attacks etc.)
    return true;
  }

  // CHAIN OVER (Nov 15 2026, user: "If its dead, ensure alerts are no longer going out"): alerts / Panic still waiting
  // for a polling device's next /cw/sync are thrown away, and this lap's alert state is reset
  dropPendingAlerts() {
    for (const p of Object.keys(this.mem.notices)) {
      const keep = (this.mem.notices[p] || []).filter((n) => n.t !== "panic" && !(n.t === "alert" && (n.kind === "timer" || n.kind === "up")));
      if (keep.length) this.mem.notices[p] = keep; else delete this.mem.notices[p];
    }
    this.mem.alertLap = null; this.mem.alertUpSent = 0;
  }
  requestConfirmRead() {
    const now = Date.now();
    if (now - (this.mem._confirmAt || 0) < CONFIRM_READ_GAP_MS) return;
    this.mem._confirmAt = now;
    this.mem._chainAt = 0;                               // the chain read is due on the next alarm...
    this.storage.setAlarm(now + 250).catch(() => {});    // ...which runs now (it reschedules itself after)
  }

  /* ---- CHAIN EXPIRY (Nov 10 2026, user: the script timer ran ~7 s behind Torn's) ---------------------------------
   * Torn's `timeout` is FROZEN in its response cache (the same 83 s came back three times over 8 s), so
   * `now + timeout` always shows MORE time than is left - by however old the cached response is. Torn also sends
   * `end` = the exact epoch second the chain times out, which stays correct while cached. Use `end` whenever it's
   * there; `timeout` only as a fallback for readers that don't send it.
   * ------------------------------------------------------------------------------------------------------------- */
  chainExpiry(chain, now) {
    const end = Number(chain && chain.end) || 0;
    if (end > 1e9 && end * 1000 > now - 60000 && end * 1000 <= now + CHAIN_TIMER_MAX_MS + CHAIN_TIMER_SLACK_MS)
      return Math.min(end * 1000, now + CHAIN_TIMER_MAX_MS);
    const timeout = Number(chain && chain.timeout) || 0;
    return timeout > 0 && timeout <= 300 ? now + timeout * 1000 : 0;   // 5 minutes at most
  }

  /* ---- CHAIN: Hub-sourced reading (authoritative for `current`) ---------- */
  applyHubChain(chain) {
    const now = Date.now();
    const cur = Number(chain.current) || 0;
    // a page reading (Torn's live page) is newer than this API reply: a lower count from Torn's cache is ignored
    // while the page timer still has time left; a SAME count with an exact `end` still refines the timer
    const pg = this.mem.chain;
    this.mem.apiSaid = { cur, left: Number(chain.timeout) || 0, at: now };   // what Torn's API last answered (🔍 Alert check)
    // (Nov 18 2026) the same LOWER count from the API for longer than Torn's cache lasts -> the API wins (see the constants)
    let apiWins = false;
    if (pg && pg.current > 0 && cur < pg.current) {
      const lo = this.mem.apiLowSeen;
      // continuously lower since lo.at (new hits may move both counts meanwhile - it's "lower every time" that counts)
      if (!lo) this.mem.apiLowSeen = { at: now };
      else if (now - lo.at >= API_LOW_ACCEPT_MS) apiWins = true;
    } else this.mem.apiLowSeen = null;
    if (apiWins) {
      console.log(`chain: Torn's API kept saying ${cur} (Hub held ${pg.current} from ${pg.src}) - the API wins`);
      this.mem.pageDistrustUntil = now + PAGE_DISTRUST_MS; this.mem.apiLowSeen = null; this.mem.apiLow = 0;
      pg.page_at = 0;                                     // the held reading loses its page trust
    }
    if (!apiWins && pg && pg.page_at && now - pg.page_at < PAGE_TRUST_MS && pg.expires_at > now && cur < pg.current) return;
    // A CHAIN CAN'T END BEFORE ITS TIMER (Nov 15 2026, user: "Chain is showing inactive when not in focus, meanwhile
    // there's an active chain going on. When out of focus, it should rely on HUB updates."): the count only ever goes
    // up while the timer runs, so an API reply with a LOWER count (or 0) than the one the Hub holds - while that
    // reading's timer still has time left - is a stale / cached / not-yet-counted reply, whatever the reading came
    // from. It's ignored (and counted, mem.apiLow) instead of wiping the live chain once the 45 s page trust ran out
    // and nobody had Torn in focus. When the timer does run out, the next API read decides as before.
    if (!apiWins && pg && pg.current > 0 && pg.expires_at > now && cur < pg.current) { this.mem.apiLow = (this.mem.apiLow || 0) + 1; return; }
    this.mem.apiLow = 0;
    const exact = Number(chain.end) > 1e9;                // Torn's absolute expiry - right even from a cached reply
    let expires = cur > 0 ? this.chainExpiry(chain, now) : 0;
    const prev = this.mem.chain;
    // Only without `end`: the Hub's `timeout` can be up to ~30 s old (Torn's cache). If a script read the SAME count
    // more recently and saw less time left, keep the shorter value (never show more time than a fresh reading did).
    if (!exact && prev && cur > 0 && prev.current === cur && prev.src === "script" && now - prev.as_of < SCRIPT_READING_FRESH_MS
        && prev.expires_at && prev.expires_at < expires) expires = prev.expires_at;
    // no `end` in this reply but a fresh page reading of the same count: the page timer is the real one
    if (!exact && prev && cur > 0 && prev.current === cur && prev.page_at && now - prev.page_at < PAGE_TRUST_MS && prev.expires_at)
      expires = prev.expires_at;
    this.mem.chain = {
      current: cur, max: Number(chain.max) || cur, cooldown: Number(chain.cooldown) || 0,
      modifier: chain.modifier != null ? Number(chain.modifier) : null,
      expires_at: expires, as_of: now, src: "hub",
      page_at: prev && prev.current === cur ? prev.page_at || 0 : 0,   // page trust survives a same-count Hub read
      // COOLDOWN (Nov 2026): after a break Torn cools the chain 6 s per hit - when the next chain can start
      cooldown_until: cur === 0 && Number(chain.cooldown) > 0 ? now + Number(chain.cooldown) * 1000 : 0,
    };
    // the assigned bonus is done once the chain reaches it (or a live chain ENDS).
    // (Nov 14 2026 FIX, user: "Assigning chain bonus doesn't work"): this used to clear it whenever the count read 0,
    // so a bonus assigned before a chain started (next bonus = 10) was wiped by the very next Hub read.
    if (this.mem.bonus && (cur >= this.mem.bonus.at || (prev && prev.current > 0 && cur === 0))) this.mem.bonus = null;
    if (prev && prev.current > 0 && cur === 0) { this.mem.lastChainEndedAt = now; this.dropPendingAlerts(); }
    if (cur > 0) this.mem.lastChainEndedAt = 0;
  }

  /* ======================================================================
   * THE ALARM — the single self-scheduled loop. NEVER setInterval.
   * ==================================================================== */
  async ensureAlarm() {
    const at = await this.storage.getAlarm(), soon = Date.now() + 1000;
    // no alarm yet, or the room has no chain reading at all (after an idle wipe) and the next tick is far off:
    // read straight away so a member who just connected doesn't wait for the first timer
    // (Dec 10 2026) the loop is always on now - an alarm further off than one chain read (+ slack) is also pulled in
    if (at == null || (!this.mem.chain && at > soon + 4000) || at > soon + CHAIN_FLOOR_MS + 2000) await this.storage.setAlarm(soon);
  }

  present(now) {
    // anyone here? live sockets, or a /cw/sync device seen recently
    Object.keys(this.mem.syncSeen).forEach((p) => { if (now - this.mem.syncSeen[p] > SYNC_PRESENT_MS) delete this.mem.syncSeen[p]; });
    return this.conns.size > 0 || Object.keys(this.mem.syncSeen).length > 0;
  }

  async alarm() {
    await this.ensureLoaded();
    this.countUsage();
    const now = Date.now();
    this.pruneConns(now);
    const here = this.present(now);
    const live = !!(this.mem.chain && this.mem.chain.current > 0);
    const queued = Object.keys(this.mem.queue).length > 0;
    const mult = this.mem.level >= 1 ? 2 : 1;               // degraded: attacks / members slow down - the chain floor never does

    // ---- Hub Torn reads (API: Heart Breakers Hub - Chain Watch), each on its own clock - see CHAIN_FLOOR_MS ----
    const hitDue = this.mem._hitReadAt && this.mem._hitReadAt <= now + 250;
    if (hitDue || now - (this.mem._chainAt || 0) >= this.chainGap(now) - 500) {
      this.mem._chainAt = now; this.mem._hitReadAt = 0;
      const d = await this.tornGet("faction/chain");
      this.mem.chainErr = d && d.chain ? "" : (!this.env.HUB_TORN_KEY ? "no Hub key" : (this.mem.lastErr || "no reply"));   // (Nov 15 2026) for 🔍 Alert check
      // (Dec 10 2026) failures in a row -> hub_ok false (extras): members' Suites read the chain with their own keys
      // until a Hub read works again
      this.mem.chainFails = d && d.chain ? 0 : Math.min(99, (this.mem.chainFails || 0) + 1);
      if (d && d.chain) this.applyHubChain(d.chain);
    }
    if (due(this.mem._attacksAt, ATTACKS_EVERY_MS * mult, now)) {
      this.mem._attacksAt = now;
      const from = Math.floor((now - RETAL_WINDOW_MS) / 1000) - 5;
      const d = await this.tornGet(`faction/attacks?from=${from}&limit=100&sort=DESC`);
      if (d && d.attacks) this.ingestAttacks(d.attacks, now);
    }
    if ((live || queued) && due(this.mem.membersAt, MEMBERS_EVERY_MS * mult, now)) {
      await this.readMembers(now);
    }

    // nobody here: the reads above still run (always-on), only the members-facing housekeeping waits for someone
    if (!here) {
      this.mem.attTick = 0; await this.flushAttendance(now, true);
      this.expireRetals(now); this.maybeIdleWipe(now); this.updateLevel();
      await this.save();
      await this.storage.setAlarm(this.nextReadAt(Date.now()));
      return;
    }

    // ---- housekeeping ----
    // schedule: drop ended shifts once an hour passes (shifts end on whole hours) - 1 D1 read
    if (this.sched && Math.floor(now / 1800000) !== Math.floor(this.schedAt / 1800000)) await this.reloadSchedule(true);   // shifts end on :00 / :30
    if (this.sched == null) await this.reloadSchedule(false);
    this.shiftNudges(now);                                 // "your shift has started - join the queue"
    this.trackAttendance(now);                             // time in the queue during each running shift
    await this.flushAttendance(now);
    this.expireRetals(now);
    this.enforceQueueRules(now);
    this.maybeIdleWipe(now);
    try { this.dumpCheck(now); } catch (e) { /* dumping must never break the loop */ }
    this.checkAlerts(now);
    this.updateLevel();
    await this.save();
    this.broadcastDeltas();

    let next = this.nextReadAt(now);
    const al = this.nextAlertAt(now);                      // an alert due before the next read: wake up for it
    if (al && al < next) next = Math.max(now + 250, al);
    const ni = this.nextIdleAt(now);                       // a member going idle: wake so `up` moves on time
    if (ni && ni < next) next = Math.max(now + 250, ni + 100);
    const ex = live ? Number(this.mem.chain.expires_at) || 0 : 0;   // the timer running out: wake to confirm (Nov 15 2026)
    if (ex > now && ex + 1500 < next) next = ex + 1500;
    const ns = this.nextShiftNudgeAt(now);                 // a present member's shift starting before then: wake for it
    if (ns && ns < next) next = Math.max(now + 250, ns);
    await this.storage.setAlarm(next);
  }

  /* ---- (Dec 10 2026) the chain read's gap right now - see CHAIN_FLOOR_MS -------------------------------------- */
  chainGap(now) {
    const c = this.mem.chain;
    if (!(c && c.current > 0)) return CHAIN_FLOOR_MS;
    const left = (Number(c.expires_at) || 0) - now;
    if (left <= 0) return CHAIN_SETTLE_MS;                 // ran out with a count up: did it break, or did a hit save it?
    const pageLive = c.page_at && now - c.page_at < PAGE_LIVE_MS;
    if (left <= CHAIN_LOW_LEFT_MS && !pageLive) return CHAIN_LOW_MS;
    return CHAIN_FLOOR_MS;
  }
  // when the next Torn read is due (chain / a hit confirm / attacks / members) - the alarm never sleeps past it
  nextReadAt(now) {
    const mult = this.mem.level >= 1 ? 2 : 1;
    let next = (this.mem._chainAt || 0) + this.chainGap(now);
    if (this.mem._hitReadAt) next = Math.min(next, this.mem._hitReadAt);
    next = Math.min(next, (this.mem._attacksAt || 0) + ATTACKS_EVERY_MS * mult);
    const c = this.mem.chain;
    if ((c && c.current > 0) || Object.keys(this.mem.queue).length) next = Math.min(next, (this.mem.membersAt || 0) + MEMBERS_EVERY_MS * mult);
    return Math.max(now + 250, next);
  }
  // (Dec 10 2026) a member's Suite read their fight's result ("You hospitalized / mugged / left X") -> one chain read
  // HIT_CONFIRM_MS later (Torn adds the hit when the fight ends). One pending at a time; never sooner than the next
  // read already planned.
  async hitConfirm() {
    const now = Date.now(), at = now + HIT_CONFIRM_MS;
    if (this.mem._hitReadAt && this.mem._hitReadAt <= at) return;
    if ((this.mem._chainAt || 0) + this.chainGap(now) <= at) return;   // the regular read comes first anyway
    this.mem._hitReadAt = at;
    const cur = await this.storage.getAlarm();
    if (cur == null || cur > at) await this.storage.setAlarm(at);
  }

  /* ---- member list: names, leader rights, online status of queued members (1 call) ---- */
  async readMembers(now) {
    this.mem.membersAt = now;
    // (Dec 9 2026, user: "Some of these calls are replicated.") the calling room reads our member list during a war and
    // shares it (oc_snap hub 'members:30s', callroom.js shareSnap) - used when it's fresher than our own cadence
    // (Dec 10 2026: under MEMBERS_EVERY_MS - 1 s; the war room reads every 10 s once the war starts); otherwise our own
    // read as before
    let d = null;
    try { const row = this.env.OC_DB ? await this.env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'hub' AND ds = 'members:30s'").first() : null;
      if (row && now - Number(row.as_of) < MEMBERS_EVERY_MS - 1000) { const L = JSON.parse(row.data); if (Array.isArray(L) && L.length >= 5) d = { members: L }; } } catch (e) { d = null; }
    if (!d) d = await this.tornGet("faction/members");
    if (!d || !Array.isArray(d.members)) return;
    const members = {}, status = {};
    d.members.forEach((mm) => {
      const id = String(mm.id);
      members[id] = { name: mm.name || "Unknown", position: String(mm.position || ""), is_leader: leaderPos(this.env, mm.position),
                      days: mm.days_in_faction != null ? Number(mm.days_in_faction) : null };
      const la = mm.last_action || {}, ps = mm.status || {};
      // state: Okay / Hospital / Jail / Traveling / Abroad / Federal ... + until (epoch s) - members who can't
      // attack right now go to the back of the queue until they're Okay (§5)
      // la_at (Dec 11 2026): Torn's last action time (epoch s) - the Suite's "hits ready" counts an idle member whose
      // last action is under 10 min old (user: "Idle is a very loose status")
      if (this.mem.queue[id]) status[id] = { status: la.status || "Unknown", relative: la.relative || "", la_at: Number(la.timestamp) || 0, ts: now,
        state: String(ps.state || ""), until: Number(ps.until) || 0, desc: String(ps.description || "").slice(0, 60) };
    });
    this.mem.members = members;
    this.mem.status = status;
    // anyone who left the faction drops out of the queue
    Object.keys(this.mem.queue).forEach((p) => { if (!members[p]) delete this.mem.queue[p]; });
  }

  /* ---- attacks -> retals + hit detection (contract §3 hit, §5 queue) ----- */
  ingestAttacks(attacks, now) {
    const FAC = String(factionId(this.env));
    const facOf = (side) => String((side && side.faction && side.faction.id) || "");
    const rows = (Array.isArray(attacks) ? attacks : Object.values(attacks)).filter(Boolean)
      .map((a) => ({ a, ended: Number(a.ended || a.started || 0) * 1000, res: String(a.result || "") }))
      .sort((x, y) => x.ended - y.ended);

    // our landed hits on each enemy (latest time) - a retal is done once we've hit the attacker after their hit
    const ourHitOn = {};
    rows.forEach(({ a, ended, res }) => {
      if (facOf(a.attacker) !== FAC || FAIL_RESULTS.includes(res) || !a.defender) return;
      const d = String(a.defender.id || "");
      if (d) ourHitOn[d] = Math.max(ourHitOn[d] || 0, ended);
    });

    // queued members' landed hits: counted + logged (energy estimate); the queue reorders by energy
    rows.forEach(({ a, ended, res }) => {
      const atkId = String((a.attacker && a.attacker.id) || "");
      const q = this.mem.queue[atkId];
      if (!q || facOf(a.attacker) !== FAC || FAIL_RESULTS.includes(res)) return;
      if (!ended || now - ended > 120000) return;               // only fresh hits
      if (q._lastHitTs && ended <= q._lastHitTs) return;        // already counted
      q._lastHitTs = ended;
      // ENERGY ORDER (Nov 2026, user): the queue is ordered by current energy, so a hit no longer moves the member
      // to the back - it's logged so their estimated energy drops 25 straight away (until their next stats report).
      q.hitTimes = (q.hitTimes || []).concat(ended).slice(-20);
      q.hitting_until = 0;
      q.hits = (q.hits || 0) + 1;
      this.queueHit(Number(atkId), q.hits);
    });

    // SHIFT ATTENDANCE (Nov 10 2026): landed hits by a scheduled watcher during their own shift (queued or not)
    this.attendanceHits(rows, FAC, facOf);

    // incoming enemy hits become retal targets (5-min window)
    const next = {};
    rows.forEach(({ a, ended, res }) => {
      if (!ended || now - ended > RETAL_WINDOW_MS) return;
      if (facOf(a.defender) !== FAC) return;                    // incoming only
      if (!a.attacker || a.is_stealthed) return;                // stealthed: no target
      if (facOf(a.attacker) === FAC) return;                    // not our own
      if (FAIL_RESULTS.includes(res)) return;
      if (a.modifiers && Number(a.modifiers.overseas) > 1) return; // overseas: can't quick-retal
      const attackerId = Number(a.attacker.id) || 0;
      if (!attackerId) return;
      if ((ourHitOn[String(attackerId)] || 0) >= ended) return; // we've already hit them back
      const id = String(a.code || a.id || `${attackerId}-${ended}`);
      const old = this.mem.retals[id];
      next[id] = {
        id, attacker_id: attackerId, attacker_name: String(a.attacker.name || ""),
        attacker_faction: (a.attacker.faction && a.attacker.faction.name) || "",
        ts: ended, expires_at: ended + RETAL_WINDOW_MS,
        call_by: old ? old.call_by || null : null, call_at: old ? old.call_at || 0 : 0,
        done: !!(old && old.done),                              // "done" stays done
      };
    });
    this.mem.retals = next;
  }
  queueHit(pid, n) { (this._pendingHits = this._pendingHits || []).push({ pid, n }); }

  expireRetals(now) {
    Object.keys(this.mem.retals).forEach((id) => {
      const r = this.mem.retals[id];
      if (now - r.ts > RETAL_WINDOW_MS) delete this.mem.retals[id];
      else if (r.call_by && now - r.call_at > CALL_TTL_MS) { r.call_by = null; r.call_at = 0; }
    });
  }

  /* ---- queue auto-remove rules (contract §5) ----------------------------- */
  enforceQueueRules(now) {
    const cooling = this.coolingDown(now);
    this.orderedQueue(true).forEach((q, idx) => {
      const s = q.stats, e = energyNow(q, now);
      if (s && e != null && e < HIT_ENERGY_COST && !canRestoreEnergy(s, now, this.mem.boostMax)) {   // under 25e, no way back
        delete this.mem.queue[q.pid]; delete this.mem.status[q.pid]; return;
      }
      // (The old "#1 / #2 Offline in Torn for 5 min -> removed" rule is gone - Nov 11 2026, user: inactive members
      //  are never removed, only flagged and sorted below active members.)
      // OFFLINE 60 MIN -> REMOVED, REJOINS ON RETURN (Nov 15 2026, user) - see OFFLINE_REMOVE_MS
      // "offline" here = the member's SCRIPT is gone (no socket, no recent /cw/sync) - not Torn's Offline status, so
      // someone AFK with the page open isn't dropped (and then rejoined) every hour
      const gone = !this.conns.has(Number(q.pid)) && !(this.mem.syncSeen[q.pid] && now - this.mem.syncSeen[q.pid] <= SYNC_STALE_MS);
      if (gone) {
        if (!q.offline_since) q.offline_since = now;
        else if (now - q.offline_since >= OFFLINE_REMOVE_MS) {
          delete this.mem.queue[q.pid]; delete this.mem.status[q.pid];
          const R = (this.mem.rejoin = this.mem.rejoin || {}); R[q.pid] = now;
          Object.keys(R).forEach((p) => { if (now - R[p] > REJOIN_KEEP_MS) delete R[p]; });
          return;
        }
      } else if (q.offline_since) delete q.offline_since;
      void idx; void cooling;
    });
  }

  /* ---- idle wipe (contract §5) ------------------------------------------ */
  coolingDown(now) {
    const c = this.mem.chain;
    return !!(c && !c.current && c.cooldown_until && c.cooldown_until > (now || Date.now()));
  }
  maybeIdleWipe(now) {
    const live = !!(this.mem.chain && this.mem.chain.current > 0);
    if (live || Object.keys(this.mem.queue).length || this.coolingDown(now)) return;
    if (!this.mem.lastChainEndedAt) { this.mem.lastChainEndedAt = now; return; }
    if (now - this.mem.lastChainEndedAt < IDLE_WIPE_MS) return;
    // transient data cleared; settings + member list kept. The chain reading is KEPT - it's the Hub's latest
    // Torn read (clearing it here wiped every fresh idle-time reading straight after it was taken).
    this.mem.queue = {}; this.mem.status = {}; this.mem.retals = {};
  }

  /* ---- self-governor (§8) ----------------------------------------------- */
  // Counted the way Cloudflare bills Durable Object requests (Nov 10 2026, user: "Fix the counter"): an HTTP request
  // or an alarm = 1, an incoming WebSocket message = 1/20 (Cloudflare's 20:1 ratio; protocol pings via the auto-
  // response are free and never reach here). Before this, every socket message counted as 1, so heartbeats / readings
  // could trip "degraded" while real billed usage was a few percent.
  countUsage(weight) {
    if (!this.mem) return;
    const day = todayUTC();
    if (this.mem.usageDay !== day) { this.mem.usageDay = day; this.mem.usageCount = 0; }
    this.mem.usageCount += weight == null ? 1 : weight;
  }
  modeOf() { return this.mem.level >= 1 ? "degraded" : "normal"; }
  reasonOf() { return this.mem.level >= 2 ? "daily_limit" : this.mem.level === 1 ? "near_daily_limit" : ""; }
  updateLevel() {
    const lvl = this.mem.usageCount >= DAILY_DO_REQUEST_HARD ? 2 : this.mem.usageCount >= DAILY_DO_REQUEST_SOFT ? 1 : 0;
    if (lvl === this.mem.level) return;
    this.mem.level = lvl;
    // "daily_limit" = scripts fall back to their own reads (§6); "near_daily_limit" = Hub timers doubled
    this.broadcast({ t: "mode", mode: this.modeOf(), reason: this.reasonOf(), now: Date.now() });
  }

  /* ---- connection pruning (sockets that stopped pinging) ------------------ */
  pruneConns(now) {
    for (const [pid, c] of this.conns) {
      for (const ws of [...c.all]) {                                     // (Dec 4 2026) each of the member's sockets
        let meta = {}; try { meta = ws.deserializeAttachment() || {}; } catch (e) { /* closed */ }
        let auto = 0;
        try { const d = this.state.getWebSocketAutoResponseTimestamp(ws); auto = d ? d.getTime() : 0; } catch (e) { /* none */ }
        if (now - Math.max(meta.seen || 0, auto) > CONN_STALE_MS) {
          try { ws.close(1001, "stale"); } catch (e) { /* ignore */ }
          this.dropConn(pid, ws);
        }
      }
    }
  }

  /* ---- Torn GET: V2, Hub key in the Authorization header (never in the address) ---- */
  async tornGet(path) {
    // API: Heart Breakers Hub - Chain Watch (faction/chain, faction/attacks, faction/members)
    // (Dec 10 2026) `timestamp` = now (s): skips Torn's ~30 s response cache, so every read is current (CHAIN_FLOOR_MS)
    const key = this.env.HUB_TORN_KEY;
    if (!key) return null;
    const base = this.env.TORN_API_BASE || "https://api.torn.com";
    const sep = path.includes("?") ? "&" : "?";
    try {
      const res = await fetch(`${base}/v2/${path}${sep}timestamp=${Math.floor(Date.now() / 1000)}&comment=${encodeURIComponent(TORN_COMMENT)}`,
        { headers: { Authorization: "ApiKey " + String(key).trim(), Accept: "application/json" } });
      const data = await res.json();
      if (data && data.error) { this.mem.lastErr = `${path.split("?")[0]} ${data.error.code}`; return null; }
      await rawKeep(this.env, "v2/" + path, data, "chain", RAW_ROOM_GAP_MS);   // 💾 the newest answer, once a minute (rawkeep.js)
      return data;
    } catch (e) { this.mem.lastErr = `${path.split("?")[0]} fetch`; return null; }
  }

  /* ======================================================================
   * OUTBOUND — snapshot + deltas (contract §3). ws.send() isn't a billed DO request, so every change goes out at once.
   * ==================================================================== */
  snapshotMessage(pid) {
    const me = this.mem.members[pid] || {};
    return {
      t: "state", now: Date.now(),
      boost_max: this.mem.boostMax || null,               // (Nov 19 2026) the faction's booster cap (s) - see BOOSTER_CD_MAX
      suite: { latest: SUITE_LATEST, required: SUITE_REQUIRED },   // (Nov 15 2026) update banner
      chain: this.mem.chain, queue: this.orderedQueue(), status: this.mem.status,
      retals: this.openRetals(), config: this.publicConfig(),
      me: { pid, is_leader: !!me.is_leader, phase_ms: this.phaseFor(pid),
            // (Nov 15 2026) removed for being offline 60+ min -> the script rejoins by itself
            rejoin: !!(this.mem.rejoin && this.mem.rejoin[pid] && Date.now() - this.mem.rejoin[pid] < REJOIN_KEEP_MS && !this.mem.queue[pid]),
            // leaders get the member list for the script's "Assign bonus" picker
            members: me.is_leader ? Object.keys(this.mem.members).map((k) => ({ pid: Number(k), name: this.mem.members[k].name })) : undefined },
      mode: this.modeOf(), reason: this.reasonOf(),
      ...this.extras(),
      schedule: this.schedulePayload(pid),
    };
  }
  broadcastDeltas() {
    const now = Date.now();
    try { this.dumpCheck(now); } catch (e) { /* dumping must never break a sync */ }
    try { this.checkAlerts(now); } catch (e) { /* alerts must never break a sync */ }
    const base = Object.assign({
      t: "sync", now, chain: this.mem.chain, queue: this.orderedQueue(), status: this.mem.status,
      suite: { latest: SUITE_LATEST, required: SUITE_REQUIRED },
      retals: this.openRetals(), config: this.publicConfig(),
    }, this.extras());
    if (this.schedDirty && this.sched) {
      // schedule changed: each member gets it with their own `mine`
      this.schedDirty = false;
      for (const [pid, c] of this.conns) {
        this.sendPid(pid, JSON.stringify(Object.assign({}, base, { schedule: this.schedulePayload(pid) })));
      }
      this.wakeSync();                                          // (Dec 4 2026) polling devices: fresh snapshot now
    } else this.broadcast(base);
    this.pushCalls(base);                                     // (HB Calls 0.3.0) chain count + bonus holder
    if (this._pendingHits && this._pendingHits.length) {
      this._pendingHits.forEach((h) => this.broadcast(Object.assign({ t: "hit" }, h, { now })));
      this._pendingHits = [];
    }
  }
  broadcast(obj) {
    const s = JSON.stringify(obj);
    for (const pid of [...this.conns.keys()]) this.sendPid(pid, s);
    this.wakeSync();                                            // (Dec 4 2026) and held /cw/sync polls answer with a snapshot
  }
  sendTo(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ } }

  /* ---- HUB-SENT ALERTS (Nov 2026, user) ------------------------------------------------------------------------
   * One "lap" = one chain count: when the count goes up (a hit landed) every stage is armed again.
   *   timer   stage 1..3 at config top/rest/third seconds left - stage 1 to the member who's UP only when
   *           firstAlertPrimaryOnly, else (and stages 2..3) to everyone in the queue who can act
   *   up      "you're up" - once, to the member who becomes UP (not below minChain either - Nov 10 2026)
   *   (backup - removed Nov 10 2026, user: the normal alerts suffice; alert 2 goes to #1 and #2)
   * Nothing below minChain. Alerts 1 & 2 are paused (held, not dropped) while anyone's "I'm hitting" flag is on -
   * when it runs out without a hit, the most urgent one that came due is sent; ALERT 3 AND PANIC ARE NEVER HELD
   * (Nov 10 2026, user). Away / can't-attack members get no timer alerts.
   * Message: {t:"alert", kind:"timer"|"up"|"backup"|"test", stage, seconds (threshold), remaining_ms, expires_at,
   *           chain, now, paused?:false} - sent only to the members it's for (sync devices: held for their next sync).
   * ------------------------------------------------------------------------------------------------------------- */
  alertStages() {
    const c = this.mem.config || CW_DEFAULT_CONFIG;
    return [Number(c.topAlertSeconds), Number(c.restAlertSeconds), Number(c.thirdAlertSeconds)]
      .map((v, i) => ({ stage: i + 1, sec: Math.floor(v) || 0 })).filter((x) => x.sec > 0).sort((a, b) => b.sec - a.sec);
  }
  alertPausedBy(now) {
    const q = Object.values(this.mem.queue).find((x) => x.hitting_until > now);
    return q ? { pid: q.pid, name: q.name, until: q.hitting_until } : null;
  }
  alertLap() {
    const c = this.mem.chain, cur = (c && c.current) || 0;
    if (!this.mem.alertLap || this.mem.alertLap.count !== cur) this.mem.alertLap = { count: cur, sent: [] };
    return this.mem.alertLap;
  }
  // when the next alert is due (ms) - so the alarm wakes up exactly then; null = nothing pending
  nextAlertAt(now) {
    const c = this.mem.chain, cfg = this.mem.config || CW_DEFAULT_CONFIG;
    if (!c || !(c.current > 0) || !c.expires_at || c.current < (Number(cfg.minChain) || 0)) return null;
    const p = this.alertPausedBy(now);
    const lap = this.alertLap(), st = this.alertStages();
    let t = null;
    st.forEach((s, i) => {
      if (lap.sent.includes(s.stage)) return;
      let at = c.expires_at - s.sec * 1000 - ALERT_EARLY_MS;
      if (p && i < st.length - 1) at = Math.max(at, p.until + 50);   // alerts 1 & 2 wait for the pause to end
      if (t == null || at < t) t = at;
    });
    for (const s of PANIC_STAGES) if (!(lap.panic || []).includes(s.stage)) { const at = c.expires_at - s.sec * 1000 - ALERT_EARLY_MS; if (t == null || at < t) t = at; }
    return t != null && t < c.expires_at ? Math.max(t, now) : null;
  }
  async ensureAlertAlarm() {
    const at = this.nextAlertAt(Date.now());
    if (at == null) return;
    const cur = await this.storage.getAlarm();
    if (cur == null || at < cur) await this.storage.setAlarm(Math.max(Date.now() + 100, at));
  }
  sendAlert(pids, msg) {
    this.logAlert(msg.kind, msg.stage, msg.chain, msg.remaining_ms, pids);
    for (const pid of new Set(pids)) if (pid) this.notify(Number(pid), Object.assign({ t: "alert" }, msg));
  }
  /* ---- ALERT LOG (Nov 15 2026, user: "None of the alerts are firing for the Suite Chain Watch. Test Alert seems to be
   * working fine") - the last 30 alerts the Hub sent: when, which, chain count, seconds left, and who it went to
   * (ws = live socket, held = waiting for that member's next /cw/sync poll). Kept with the room (saved);
   * leaders read it with {t:"diag"} from the Suite (🔍 Alert check). No keys, no Torn data beyond the chain count. */
  logAlert(kind, stage, chain, leftMs, pids) {
    const to = [...new Set(pids)].filter(Boolean).map((p) => ({ pid: Number(p), name: (this.mem.members[p] || {}).name || "",
      via: this.conns.has(Number(p)) ? "ws" : (this.mem.syncSeen[p] ? "held" : "none") }));
    (this.mem.alertLog = this.mem.alertLog || []).push({ at: Date.now(), kind, stage: stage || 0, chain: chain || 0,
      left: leftMs != null ? Math.round(leftMs / 1000) : null, to });
    if (this.mem.alertLog.length > 30) this.mem.alertLog.splice(0, this.mem.alertLog.length - 30);
  }
  // why the Hub isn't sending timer alerts right now (one line, for 🔍 Alert check)
  alertWhyNot(now) {
    const c = this.mem.chain, cfg = this.mem.config || CW_DEFAULT_CONFIG;
    if (!c || !(c.current > 0)) return "the Hub sees no live chain";
    if (!c.expires_at || c.expires_at <= now) return "the Hub's chain timer has run out (waiting for a new reading)";
    if (c.current < (Number(cfg.minChain) || 0)) return `chain ${c.current} is below the minimum chain (${cfg.minChain}) - no alerts yet`;
    if (!this.alertStages().length) return "no alert times are set";
    const q = this.orderedQueue();
    if (!q.length) return "nobody is in the queue";
    if (!q.some((x) => x.can_hit)) return "nobody in the queue can attack (hospital / jail / flying)";
    return "armed - alerts go out at " + this.alertStages().map((x) => x.sec + "s").join(" / ") + " left";
  }
  checkAlerts(now) {
    const c = this.mem.chain, cfg = this.mem.config || CW_DEFAULT_CONFIG;
    if (!c || !(c.current > 0) || !c.expires_at) return;
    if (c.expires_at <= now) return;                       // timer ran out: nothing (not even "You're up") until Torn confirms (Nov 15 2026)
    const ex = this.extras(), turn = ex.turn;
    // "you're up" - once per change of who's up. NOT below minChain (Nov 10 2026, user: "NO alerts should go out
    // before the set minimum chain, even the 'You're up' alerts"). Whoever is up when the chain reaches the minimum
    // gets it then.
    const belowMin = c.current < (Number(cfg.minChain) || 0);
    if (turn && turn.up && !belowMin && this.mem.alertUpSent !== turn.up) {
      this.mem.alertUpSent = turn.up;
      this.sendAlert([turn.up], { kind: "up", stage: 0, seconds: 0, chain: c.current, expires_at: c.expires_at,
        remaining_ms: c.expires_at - now, reason: turn.reason, now });
    }
    if (c.current < (Number(cfg.minChain) || 0) || c.expires_at <= now) return;
    // "I'm hitting" PAUSE SCOPE (idle/offline addendum item 6 + alerts addendum UPDATE 6, Nov 10 2026, user): the
    // pause holds ONLY alerts 1 & 2 (until a hit lands or the flag runs out). Alert 3 and Panic fire regardless -
    // a claimed hit isn't a landed hit.
    const paused = !!this.alertPausedBy(now);
    const lap = this.alertLap(), left = c.expires_at - now;
    // who a timer alert goes to: queued members who can act (not in hospital / jail / flying) - INCLUDING idle /
    // offline (they get alert 3 and Panic as a last resort - idle/offline addendum §4) and AWAY (Nov 14 2026, user:
    // "Away status should still get alerts like normal if they are queued" - replaces "away gets no alerts"; away
    // members are still never #1 / #2 for the turn)
    const able = this.orderedQueue().filter((x) => x.can_hit).map((x) => x.pid);
    let ableActive = this.orderedQueue().filter((x) => x.can_hit && x.presence === "active").map((x) => x.pid);
    if (!ableActive.length) ableActive = able;           // only inactive members left: they get alerts 1-2 too
    // HUB-DRIVEN PANIC (idle/offline addendum §6): {t:"panic"} at 30 s, then 15 s left, once each per lap, to the
    // alert-3 set; NOT held by "I'm hitting"; nothing below minChain; if both came due at once only the 15 s one goes.
    lap.panic = lap.panic || [];
    for (const p of PANIC_STAGES) {
      if (lap.panic.includes(p.stage) || left > p.sec * 1000 + ALERT_EARLY_MS) continue;
      lap.panic.push(p.stage);
      if (PANIC_STAGES.some((x) => !lap.panic.includes(x.stage) && left <= x.sec * 1000 + ALERT_EARLY_MS)) continue;
      this.logAlert("panic", p.stage, c.current, left, able);
      for (const pid of new Set(able)) this.notify(Number(pid), { t: "panic", seconds: p.sec, stage: p.stage, chain: c.current, now });
    }
    const stages = this.alertStages();
    for (const s of stages) {
      if (lap.sent.includes(s.stage) || left > s.sec * 1000 + ALERT_EARLY_MS) continue;
      const i = stages.indexOf(s), last = i === stages.length - 1;
      if (paused && !last) continue;                       // alerts 1 & 2: held while someone's hitting
      lap.sent.push(s.stage);
      // the most urgent stage reached wins: if a later stage is also due, or was already sent (e.g. alert 3 went out
      // during a pause), this one is skipped - no burst, and no alert 1/2 after alert 3
      if (stages.slice(i + 1).some((x) => lap.sent.includes(x.stage) || left <= x.sec * 1000 + ALERT_EARLY_MS)) continue;
      // RECIPIENTS BY QUEUE POSITION (alerts addendum UPDATE, Nov 10 2026, user):
      //   alert 1 -> #1 only (who's up; config.firstAlertPrimaryOnly - off = everyone, as before)
      //   alert 2 -> #1 and #2 only (who's up + backup)      alert 3 -> everyone in the queue who can act
      // #1 / #2 = turn.up / turn.backup (the assigned bonus hitter is #1 when the next hit is the bonus);
      // away / hospital / jail / flying members are never #1 / #2 and never in `able`.
      const idx = this.alertStages().findIndex((x) => x.stage === s.stage);
      const top = turn ? [turn.up, turn.backup].filter(Boolean) : [];
      // (#1 / #2 are always active members; stage 1 "off" / no turn falls back to the ACTIVE set)
      const to = idx === 0 ? (cfg.firstAlertPrimaryOnly && top.length ? top.slice(0, 1) : ableActive)
               : idx === 1 ? (top.length ? top : ableActive)
               : able;
      this.sendAlert(to, { kind: "timer", stage: s.stage, seconds: s.sec, chain: c.current, expires_at: c.expires_at,
        remaining_ms: left, now });
    }
  }

  /* ---- turn / bonus / runway / cooldown (Nov 2026, user) - carried in every state + sync --------------------
   * turn    {up, backup, since, reason}: `up` = who should hit next (#1 who can attack; the assigned bonus hitter
   *         when the next hit IS the bonus), `backup` = the next one after them (#2 - gets alert 2 with #1).
   *         `since` = later of: last hit, up changed.
   * bonus   {next, warn_from, pid, name, by}: next bonus milestone, from which count to show the heads-up, who's
   *         assigned (null = nobody).
   * runway  {banked_hits, regen_per_hour, hits_to_bonus, bonus_reachable, hours}: from the queue's energy now -
   *         hours = how long the queue alone keeps the chain at the slowest safe pace (null = regen covers it).
   * cooldown {until} when the chain is cooling down (the queue is for the next chain; offline removal paused).
   * ----------------------------------------------------------------------------------------------------------- */
  extras() {
    const now = Date.now();
    const c = this.mem.chain || {};
    const cur = Number(c.current) || 0;
    const q = this.orderedQueue();
    // up / backup: can attack, not away, and ACTIVE (idle / offline are passed over like away - addendum §3)
    // ... unless nobody active is left: then the inactive ones who can attack (user, Nov 11 2026: "unless they are
    // the last people remaining in the queue")
    // (active first, then inactive - so an inactive member is #1 / #2 only when there aren't enough active ones)
    // (Nov 15 2026) a member who is DUMPING (dump.st "on") is outside the turn order - never #1 / #2
    const dumping = (x) => !!(x.dump && x.dump.st === "on");
    const able = q.filter((x) => x.can_hit && !x.away && !dumping(x) && x.presence === "active")
      .concat(q.filter((x) => x.can_hit && !x.away && !dumping(x) && x.presence !== "active"));
    const cfg = this.mem.config || CW_DEFAULT_CONFIG;
    const next = nextBonus(cur);
    const b = this.mem.bonus && this.mem.bonus.at === next ? this.mem.bonus : null;
    // who's up: the bonus hitter when the very next hit is the (assigned) bonus, else #1 who can attack
    let up = able[0] ? able[0].pid : 0, reason = "order";
    if (b && cur > 0 && cur === next - 1) { up = b.pid; reason = "bonus"; }
    const backup = (able.find((x) => x.pid !== up) || {}).pid || 0;
    if (up !== this.mem.turnUp) { this.mem.turnUp = up; this.mem.turnUpAt = now; }
    const lastHit = cur > 0 && c.expires_at ? c.expires_at - CHAIN_TIMEOUT_S * 1000 : 0;
    // runway
    let banked = 0, regen = 0;
    // (Nov 15 2026, user: "Do not include 'Offline' members in the Runway at a safe pace calculation") - offline
    // members' energy and regen don't count toward banked hits / regen / hours / bonus reachable
    q.filter((x) => x.presence !== "offline").forEach((x) => {
      if (x.energy != null) banked += Math.floor(x.energy / HIT_ENERGY_COST);
      const s = x.stats;
      if (s && Number(s.energyInt) > 0 && (x.energy == null || x.energy < Number(s.energyMax))) regen += (Number(s.energyInc) || 0) * 3600 / Number(s.energyInt) / HIT_ENERGY_COST;
    });
    regen = Math.round(regen * 10) / 10;
    const toBonus = next ? next - cur : 0;
    // PACE (HB Suite 0.2.31, Nov 15 2026, user: "Chain goal on the hero: hits left to the next bonus and an estimated
    // time to reach it at the current pace"): a sample [ms, count] each time the count changes, kept for 15 minutes;
    // pace = hits per minute over that window (needs 2+ minutes and 3+ hits of history, else null).
    let P = this.mem.pace || (this.mem.pace = []);
    if (!cur || (P.length && cur < P[P.length - 1][1])) P = this.mem.pace = [];                // chain over / new chain
    if (cur && (!P.length || P[P.length - 1][1] !== cur)) P.push([now, cur]);
    while (P.length > 1 && now - P[0][0] > 15 * 60000) P.shift();
    let pace = null;
    if (P.length > 1 && now - P[0][0] >= 120000 && cur - P[0][1] >= 3) pace = Math.round((cur - P[0][1]) / ((now - P[0][0]) / 60000) * 100) / 100;
    return {
      turn: cur > 0 ? { up, backup, since: Math.max(this.mem.turnUpAt, lastHit), reason } : null,
      bonus: next ? { next, warn_from: Math.max(1, next - (Number(cfg.bonusWarnHits) || 0)),
                      pid: b ? b.pid : null, name: b ? b.name : null, by: b ? b.by : null,
                      to_go: toBonus, pace_per_min: pace,                                    // (0.2.31) chain goal
                      eta_s: pace > 0 ? Math.round(toBonus / pace * 60) : null } : null,
      runway: { banked_hits: banked, regen_per_hour: regen, hits_to_bonus: toBonus, bonus_reachable: banked >= toBonus,
                hours: regen >= MIN_PACE_HITS_PER_HOUR ? null : Math.round(banked / (MIN_PACE_HITS_PER_HOUR - regen) * 10) / 10 },
      cooldown: this.coolingDown(now) ? { until: c.cooldown_until } : null,
      hub_ok: (this.mem.chainFails || 0) < HUB_FAILS_BACKUP,   // (Dec 10 2026) false -> Suites read the chain with their own keys
      // alerts paused by "I'm hitting" {pid, name, until} or null
      alerts_paused: this.alertPausedBy(now),
    };
  }

  /* ---- views ------------------------------------------------------------ */
  // QUEUE ORDER (Nov 2026, user): most CURRENT energy first (energy bar only - refills / Xanax not counted).
  // Members who can't attack right now (hospital, jail, travelling/abroad...) go to the back - still in energy order
  // - until they're Okay again (their `until` time passing counts, no need to wait for the next member read).
  // Ties: earlier join first. Members who haven't reported stats yet go last within their group, in join order.
  // "active" | "idle" | "offline" for a queued member (idle/offline addendum §2). Idle needs a script that sends
  // `presence` heartbeats (presence_cap) - older scripts never go idle, they can only be offline.
  // INACTIVE MEMBERS (Nov 11 2026, user): also "offline" when Torn itself shows them Offline (faction/members,
  // read every minute for queued members). Torn "Idle" alone does NOT count - watchers often sit waiting.
  presenceOf(q, now) {
    const pid = Number(q.pid);
    const sync = this.mem.syncSeen[pid] && now - this.mem.syncSeen[pid] <= SYNC_STALE_MS;
    if (!this.conns.has(pid) && !sync) return "offline";
    const st = this.mem.status[pid];
    if (st && st.status === "Offline") return "offline";
    if (q.presence_cap && now - (Number(q.last_seen) || Number(q.joined_at) || 0) >= IDLE_AFTER_MS) return "idle";
    return "active";
  }
  // when the next active member goes idle (ms) - the alarm wakes then so `up` moves on time
  nextIdleAt(now) {
    let at = null;
    for (const q of Object.values(this.mem.queue)) {
      if (!q.presence_cap || this.presenceOf(q, now) !== "active") continue;
      const t = (Number(q.last_seen) || 0) + IDLE_AFTER_MS;
      if (at == null || t < at) at = t;
    }
    return at;
  }
  orderedQueue(raw) {
    const now = Date.now();
    // ORDER (Nov 11 2026, user: inactive members shouldn't be queued at the top unless they're the last ones left):
    //   1. can attack + active   2. can attack + INACTIVE (idle / offline / Torn Offline)   3. can't attack
    //   then most energy first, then who joined first. Inactive members are only flagged and sorted down, never
    //   removed for being inactive (user: "Never, just flag").
    const list = Object.values(this.mem.queue).map((q) => {
      const presence = this.presenceOf(q, now), ok = canAttack(this.mem.status[q.pid], now);
      return { q, e: energyNow(q, now), ok, presence, grp: !ok ? 2 : presence === "active" ? 0 : 1 };
    }).sort((a, b) => (a.grp - b.grp) || ((b.e == null ? -1 : b.e) - (a.e == null ? -1 : a.e)) || (a.q.joined_at - b.q.joined_at));
    if (raw) return list.map((x) => x.q);
    return list.map(({ q, e, ok, presence }) => ({
      pid: q.pid, name: q.name, joined_at: q.joined_at, energy: e, can_hit: ok, away: !!q.away,
      hitting_until: q.hitting_until || 0, stats: q.stats || null, hits: q.hits || 0,
      presence,                                    // "active" | "idle" | "offline" (idle/offline addendum §5)
      la_at: Number((this.mem.status[q.pid] || {}).la_at) || 0,   // Torn last action, epoch s (0 = not read yet) - Dec 11 2026
      inactive: presence !== "active",             // flag for the queue row (Nov 11 2026)
      // DUMPING HITS (Nov 15 2026): {st "on"|"stopped", allow, done, left, stop_at, bonus} or null
      dump: q.dump ? { st: q.dump.st, allow: q.dump.allow, done: q.dump.done, left: Math.max(0, q.dump.allow - q.dump.done), stop_at: q.dump.stop_at, bonus: q.dump.bonus } : null,
    }));
  }
  openRetals() {
    const now = Date.now();
    return Object.values(this.mem.retals)
      .filter((r) => r && !r.done && now - r.ts <= RETAL_WINDOW_MS)
      .sort((a, b) => b.ts - a.ts)
      .map((r) => ({
        id: r.id, attacker_id: r.attacker_id, attacker_name: r.attacker_name, attacker_faction: r.attacker_faction,
        ts: r.ts, expires_at: r.expires_at, call_by: r.call_by || null, call_at: r.call_at || 0,
      }));
  }
  publicConfig() {
    // Only the alert settings go to scripts (Discord, phase 3, will stay server-side).
    const c = this.mem.config || CW_DEFAULT_CONFIG;
    const origin = String(this.env.HUB_ORIGIN || "https://hb-gate.heartbreakers.workers.dev").replace(/\/$/, "");
    return {
      topAlertSeconds: c.topAlertSeconds, restAlertSeconds: c.restAlertSeconds, thirdAlertSeconds: c.thirdAlertSeconds,
      firstAlertPrimaryOnly: !!c.firstAlertPrimaryOnly, minChain: c.minChain,
      bonusWarnHits: c.bonusWarnHits != null ? Number(c.bonusWarnHits) : CW_DEFAULT_CONFIG.bonusWarnHits,
      dumpOn: !!c.dumpOn, dumpBuffer: Math.max(1, Number(c.dumpBuffer) || CW_DEFAULT_CONFIG.dumpBuffer), dumpCover: c.dumpCover !== false,
      edit_url: origin + EDIT_PATH, set_by: c.set_by || "", set_at: c.set_at || 0,
    };
  }

  /* ---- §4 phase offset: spread connected contributors across the 30 s window --- */
  phaseFor(pid) {
    const ids = [...new Set([...this.conns.keys(), pid])].sort((a, b) => a - b);
    return Math.round((Math.max(0, ids.indexOf(pid)) / ids.length) * 30000);
  }

  /* ---- /sync fallback (no WebSocket) ------------------------------------ */
  async handleSync(request) {
    const body = await request.json();
    const pid = Number(body.pid);
    this.mem.syncSeen[pid] = Date.now();
    if (this.mem.queue[pid]) this.mem.queue[pid].last_seen = Date.now();   // a sync poll is a presence signal (addendum §1)
    for (const m of body.out || []) await this.onMessage(pid, m);
    // FRESH BEFORE ANSWERING (Nov 15 2026): the chain reading is older than its cadence (the loop was asleep, or this
    // device polls slowly from a background tab) -> one Torn read now, shared with the loop's own timer (_chainAt), so
    // never more often than the loop itself would read. (Dec 10 2026: the loop reads at least every 10 s, always - this
    // only fires if the loop has stalled for some reason.)
    {
      const t = Date.now();
      const cadence = CHAIN_FLOOR_MS;
      if (this.mem.level < 2 && t - (this.mem._chainAt || 0) > cadence + 5000) {
        this.mem._chainAt = t;
        const d = await this.tornGet("faction/chain");
        this.mem.chainErr = d && d.chain ? "" : (!this.env.HUB_TORN_KEY ? "no Hub key" : (this.mem.lastErr || "no reply"));
        if (d && d.chain) { this.applyHubChain(d.chain); this.checkAlerts(Date.now()); }
      }
    }
    try { this.dumpCheck(Date.now()); } catch (e) { /* dumping must never break a sync */ }
    await this.save();
    await this.ensureAlarm();   // keep Hub reads going for these devices too
    if (!this.sched) await this.reloadSchedule(false);
    // (Dec 4 2026, user picked "Instant Chain Watch updates in Chrome") LONG POLL: a device with nothing to send, no
    // notices waiting and nothing new since its last answer (`since` = the syncVer it was given) is held until the next
    // change (wakeSync) or `wait` s (max 20). HEADERS FIRST: the headers + a leading space (valid JSON whitespace) go
    // out at once and the JSON follows - Tampermonkey on Chrome locks GM_xmlhttpRequest from a request's start until
    // its response headers arrive (Tampermonkey #2215), so a poll that sent nothing for 15 s held up every other Suite
    // request. Polls without `wait` (hidden tabs, older Suites) answer straight away as before.
    const wait = Math.min(20, Math.max(0, Number(body.wait) || 0));
    if (wait && !(body.out || []).length && !(this.mem.notices[pid] || []).length && this.syncVer <= (Number(body.since) || 0)) {
      const { readable, writable } = new TransformStream(), wr = writable.getWriter(), enc = new TextEncoder();
      wr.write(enc.encode(" ")).catch(() => {});
      (async () => {
        await new Promise((res) => { const w = { res }; this.syncWaiters.add(w); w.t = setTimeout(() => { this.syncWaiters.delete(w); res(false); }, wait * 1000); });
        let txt;
        try {
          this.mem.syncSeen[pid] = Date.now();                       // still here (presence)
          const held = this.mem.notices[pid] || [];
          if (held.length) { delete this.mem.notices[pid]; await this.save(); }
          txt = JSON.stringify({ ok: true, in: [this.snapshotMessage(pid)].concat(held), now: Date.now(), v: this.syncVer });
        } catch (e) { txt = JSON.stringify({ ok: false, error: "sync_failed" }); }
        try { await wr.write(enc.encode(txt)); await wr.close(); } catch (e) { /* the script went away */ }
      })();
      return new Response(readable, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    }
    const held = this.mem.notices[pid] || [];
    if (held.length) { delete this.mem.notices[pid]; await this.save(); }
    return Response.json({ ok: true, in: [this.snapshotMessage(pid)].concat(held), now: Date.now(), v: this.syncVer });
  }

  /* ---- /config : a leader saved new settings on the Hub -> reload + push ---- */
  async handleConfigReload() {
    this.mem.config = await this.loadConfig();
    await this.save();
    this.broadcast({ t: "sync", now: Date.now(), config: this.publicConfig() });
    return Response.json({ ok: true, config: this.publicConfig() });
  }

  /* ---- /reading : a chain reading from the Hub homepage's "Right Now" card (Nov 2026) ----------------------
   * Members with the Hub homepage open read faction/chain with their OWN Public key in their browser every 15 s
   * (the key never leaves that browser). worker.js /m/cw/reading forwards the reading here (signed-in members only,
   * the pid comes from the site's sign-in, not the client). Recycled as a script-style reading: the same
   * shorten-only rule (§3) applies, it never starts the room's read loop, and the page only sends it during a live
   * chain when Torn's data actually changed (~2 a minute per open page).
   * ------------------------------------------------------------------------------------------------------- */
  async handleWebReading(request) {
    let b = {};
    try { b = await request.json(); } catch (e) { /* ignore */ }
    const changed = this.applyScriptChain({
      current: b.current, max: b.max, timeout: b.timeout, end: b.end, cooldown: b.cooldown, modifier: b.modifier,
    });
    const day = todayUTC();
    if (this.mem.webDay !== day) { this.mem.webDay = day; this.mem.webReadings = 0; }
    this.mem.webReadings = (this.mem.webReadings || 0) + 1;
    await this.save();
    if (changed) this.broadcastDeltas();
    return Response.json({ ok: true, used: changed });
  }

  /* ---- /status : counts only (Leaders' settings page + the OC check workflow) ---- */
  // /board (Nov 10 2026, user: "more information on the chain watching schedule page - who's currently scheduled,
  // who's next, stats"): what the room already holds, for the members' schedule page. Same data every script in the
  // queue already gets over the socket (names, energy estimate, can-attack) - no keys, no full stats, no Torn call.
  handleBoard() {
    const now = Date.now();
    this.pruneConns(now);
    const c = this.mem.chain || null, x = this.extras();
    const queue = this.orderedQueue().map((q) => ({ pid: q.pid, name: q.name, energy: q.energy, can_hit: q.can_hit,
      away: q.away, hits: q.hits, connected: this.conns.has(q.pid) || !!this.mem.syncSeen[q.pid],
      presence: q.presence, inactive: q.inactive }));
    return Response.json({ ok: true, now,
      chain: c ? { current: Number(c.current) || 0, max: Number(c.max) || 0, expires_at: c.expires_at || 0, as_of: c.as_of || 0,
                   // seen_at (Nov 13 2026): when the room last had this reading CONFIRMED - its own Torn read or a
                   // focused member's page reading of the same count (filtered ones too) - for "updated ... ago"
                   seen_at: Math.max(c.as_of || 0, c.page_at || 0),
                   cooldown_until: this.coolingDown(now) ? c.cooldown_until : 0 } : null,
      turn: x.turn, bonus: x.bonus, runway: x.runway, alerts_paused: x.alerts_paused,
      queue, connected: this.conns.size });
  }

  async handleStatus(detail) {
    const now = Date.now();
    this.pruneConns(now);
    // detail=1 (Leaders' Chain Watch page only): the queue in order with each member's reported energy /
    // cooldowns / refill, online status and whether their script is connected - no keys, nothing from Torn here
    const queue = detail ? this.orderedQueue().map((q) => Object.assign(q, {
      status: this.mem.status[q.pid] || null, connected: this.conns.has(q.pid) || !!this.mem.syncSeen[q.pid],
    })) : undefined;
    return Response.json({ queue, now, extras: detail ? this.extras() : undefined,
      ok: true, connected: this.conns.size, sync_devices: Object.keys(this.mem.syncSeen).length,
      queued: Object.keys(this.mem.queue).length, chain: this.mem.chain ? this.mem.chain.current : 0,
      retals: this.openRetals().length, members: Object.keys(this.mem.members).length,
      mode: this.modeOf(), reason: this.reasonOf(), requests_today: Math.round(this.mem.usageCount),
      alarm: (await this.storage.getAlarm()) != null, last_error: this.mem.lastErr || "",
      homepage_readings_today: this.mem.webDay === todayUTC() ? this.mem.webReadings || 0 : 0,
      chain_read_fails: this.mem.chainFails || 0,       // (Dec 10 2026) in a row; >= HUB_FAILS_BACKUP = Suites' backup reads
    });
  }
}

/* ----------------------------------------------------------------------------
 * small helpers
 * -------------------------------------------------------------------------- */
// A queued member's energy NOW, estimated from their last stats report (scripts send it every 60-180 s): the reported
// bar, minus 25 for each hit the Hub saw since that report, plus natural regen ticks (only up to max - a stacked bar
// doesn't regen). null = no report yet.
function energyNow(q, now) {
  const s = q && q.stats;
  if (!s) return null;
  let e = Number(s.energyCur) || 0;
  const max = Number(s.energyMax) || 0, at = Number(s.at) || now;
  e -= HIT_ENERGY_COST * (q.hitTimes || []).filter((t) => t > at).length;
  const inc = Number(s.energyInc) || 0, int = Number(s.energyInt) || 0, tick = Number(s.energyTick) || 0;
  if (inc > 0 && int > 0 && e < max) {
    const el = (now - at) / 1000;
    const ticks = tick > 0 ? (el >= tick ? 1 + Math.floor((el - tick) / int) : 0) : Math.floor(el / int);
    e = Math.min(max, e + ticks * inc);
  }
  return Math.max(0, Math.round(e));
}
// Can this queued member attack right now? Unknown status counts as yes (don't punish a missing read).
// Hospital / Jail / Federal jail / mid-flight (Traveling) can't attack. Abroad CAN (they hit targets in that country,
// which still counts for the chain), so Abroad stays in the normal order.
const CANT_ATTACK = ["Hospital", "Jail", "Federal", "Traveling", "Fallen"];
function canAttack(st, now) {
  if (!st || !st.state || !CANT_ATTACK.includes(st.state)) return true;
  return !!(st.until && st.until * 1000 <= now);         // hospital / jail time is up, or the plane has landed
}
function isRecruit(m) {
  if (!m) return false;
  return /^recruit$/i.test(String(m.position || "")) || (m.days != null && Number(m.days) < RECRUIT_DAYS);
}
function nextBonus(cur) { return BONUS_HITS.find((b) => b > (Number(cur) || 0)) || 0; }
// DUMPING (Nov 15 2026, user: "Exempt 10 bonus from dump protection."): the bonus dumping protects - the next one,
// skipping the bonus at 10 (with 10 protected hits a new chain could never be dumped into until it passed 10)
function dumpBonus(cur) { return BONUS_HITS.find((b) => b !== 10 && b > (Number(cur) || 0)) || 0; }
function due(last, every, now) { return !!every && now - (last || 0) >= every - 1000; }
function todayUTC() { return new Date().toISOString().slice(0, 10); }
function sanitizeStats(s) {
  s = s || {};
  const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  return {
    energyCur: n(s.energyCur), energyMax: n(s.energyMax),
    energyInc: n(s.energyInc), energyInt: n(s.energyInt), energyTick: n(s.energyTick),
    drug: n(s.drug), booster: n(s.booster), refill: n(s.refill), at: Date.now(),
    // (Nov 19 2026) the member's own booster cap in seconds (see BOOSTER_CD_MAX), null = not known
    bmax: Number(s.bmax) >= BOOSTER_CD_CEILING && Number(s.bmax) <= BOOSTER_CD_MAX ? Number(s.bmax) : null,
    // MEDICAL COOLDOWN (Nov 16 2026, HB Suite 0.2.60, user: "Medical can be shown."): seconds left, from the member's own
    // reading; null when their script doesn't send it (older than 0.2.60) - the queue then draws the icon grey
    medical: s.medical == null || !Number.isFinite(Number(s.medical)) ? null : Number(s.medical),
  };
}
function canRestoreEnergy(s, now, factionMax) {
  if (!s) return true;                                     // unknown -> don't drop on a guess
  // cooldowns were reported as seconds left at s.at - count them down to now
  const el = Math.max(0, ((now || Date.now()) - (Number(s.at) || 0)) / 1000);
  if (Number(s.refill) === 1) return true;
  if (Number(s.drug) - el <= 0) return true;               // drug cooldown clear
  // booster usable while below the cap: the member's own, else the faction's, else 24 h (see BOOSTER_CD_MAX)
  if (Number(s.booster) - el < (Number(s.bmax) || Number(factionMax) || BOOSTER_CD_CEILING)) return true;
  return false;
}

/* ----------------------------------------------------------------------------
 * CHAIN WATCHING SCHEDULE energy check (Nov 2026, user): can this member cover a shift ALONE (one hit every 5 min)?
 * From their last stats report (`at` = when): energy at the shift start (regen up to max), regen during the shift,
 * plus what they can restore - the daily refill (+max, if unused, or if the shift is on a later TCT day: refills reset
 * at 00:00 TCT) and one Xanax (+250, if the drug cooldown is clear by the start). Boosters aren't counted.
 * The schedule page runs the same formula for its preview (tools/chainwatch_schedule.html cover()).
 * -> {hits, need, start_e, regen_e, refill_e, xanax_e} or null (no report)
 * -------------------------------------------------------------------------- */
export function cwEnergyCover(s, startS, endS) {
  if (!s || !(Number(s.energyMax) > 0)) return null;
  const at = Number(s.at) || Date.now(), max = Number(s.energyMax);
  const inc = Number(s.energyInc) || 5, int = Number(s.energyInt) || 600;
  const toStart = Math.max(0, startS - at / 1000), dur = Math.max(0, endS - Math.max(startS, at / 1000));
  let e = Number(s.energyCur) || 0;
  if (e < max) e = Math.min(max, e + Math.floor(toStart / int) * inc);
  const regen = Math.floor(dur / int) * inc;
  const day = (t) => Math.floor(t / 86400);
  const refill = Number(s.refill) === 1 || day(startS) > day(at / 1000) ? max : 0;
  const xanax = Number(s.drug) - toStart <= 0 ? 250 : 0;
  const need = Math.ceil((endS - startS) / 300);
  return { hits: Math.floor((e + regen + refill + xanax) / HIT_ENERGY_COST), need,
           start_e: Math.round(e), regen_e: regen, refill_e: refill, xanax_e: xanax };
}

/* ============================================================================
 * CHAIN WATCHING SCHEDULE core (contract §10 + claude/chainwatch-schedule-script-addendum.md) - ONE set of rules for
 * both ways in: the Hub page (worker.js /m/cw/schedule) and the script (WebSocket shift_add / shift_cancel /
 * shift_remove, handled by the ChainRoom). D1 table cw_shift. No Torn call.
 * ========================================================================== */
export const CW_ROLES = { primary: "Primary", backup: "Backup", backup2: "2nd backup" };
// Nov 10 2026 (user): the calendar is at most 48 hours ahead, in 30-minute slots (shifts start on :00 / :30 TCT and
// last 30 min - 6 h in 30-minute steps)
export const CW_MAX_HOURS = 6, CW_AHEAD_S = 48 * 3600, CW_SLOT_S = 1800;
// Nov 10 2026 (user): a member may hold up to 2 shifts at once, and never two roles in the same 30-minute slot
// (their own shifts can't overlap)
export const CW_MAX_SHIFTS = 2;

// every shift that hasn't ended, inside the 7-day window
export async function cwShiftRows(env) {
  const nowS = Math.floor(Date.now() / 1000);
  const { results } = await env.OC_DB.prepare("SELECT id, pid, name, role, start_at, end_at, est_hits, need_hits FROM cw_shift " +
    "WHERE end_at > ? AND start_at < ? ORDER BY start_at, role").bind(nowS, nowS + CW_AHEAD_S).all();
  return results || [];
}

// the member's latest energy reading: their Chain Watch script report (lastStats, from the room) or the opt-in War
// readiness reading (D1 oc_snap hub/readiness) - whichever is newer
export async function cwStatsFor(env, pid, scriptStats) {
  let best = scriptStats ? Object.assign({ src: "script" }, scriptStats) : null;
  try {
    const r = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'hub' AND ds = 'readiness'").first();
    const data = r ? JSON.parse(r.data) : null;
    const list = data && Array.isArray(data.members) ? data.members : [];
    const m = list.find((x) => Number(x.id) === Number(pid) && !x.err) || null;
    if (m && m.energy && (!best || Number(r.as_of) > Number(best.at))) {
      const e = m.energy, rate = e.cur < e.max && e.full > 0 ? (e.max - e.cur) / e.full : 0;   // energy per second
      best = { src: "readiness", energyCur: e.cur, energyMax: e.max, energyInc: 5, energyInt: rate > 0 ? Math.round(5 / rate) : 600,
               drug: Number((m.cd || {}).drug) || 0, booster: Number((m.cd || {}).booster) || 0,
               refill: m.refill === false ? 1 : 0, at: Number(r.as_of) };
    }
  } catch (e) { /* script reading only */ }
  return best;
}

// sign up -> {ok, cover} or {ok:false, error, status}
// hours may be in half-hour steps (0.5 ... 6); `minutes` (30 ... 360) is accepted too
export async function cwShiftAdd(env, pid, name, start, hours, role, stats, minutes) {
  const nowS = Math.floor(Date.now() / 1000);
  start = Math.floor(Number(start)); role = String(role || "");
  const slots = minutes != null && minutes !== "" ? Math.round(Number(minutes) / 30) : Math.round(Number(hours) * 2);   // 30-minute slots
  const no = (error, status) => ({ ok: false, error, status: status || 400 });
  if (!CW_ROLES[role]) return no("Pick a role: Primary, Backup or 2nd backup.");
  if (!(slots >= 1 && slots <= CW_MAX_HOURS * 2) || Math.abs((minutes != null && minutes !== "" ? Number(minutes) / 30 : Number(hours) * 2) - slots) > 1e-6)
    return no(`Shifts are 30 minutes to ${CW_MAX_HOURS} hours, in 30-minute steps.`);
  if (!Number.isFinite(start) || start % CW_SLOT_S) return no("Shifts start on the hour or half hour (TCT).");
  const end = start + slots * CW_SLOT_S;
  if (end <= nowS) return no("That time has already passed.");
  if (start < nowS - CW_SLOT_S || start > nowS + CW_AHEAD_S) return no("Pick a time within the next 48 hours.");
  const mine = (await env.OC_DB.prepare("SELECT id, role, start_at, end_at FROM cw_shift WHERE pid = ? AND end_at > ?").bind(pid, nowS).all()).results || [];
  if (mine.length >= CW_MAX_SHIFTS)
    return no(`You already have ${CW_MAX_SHIFTS} chain watch shifts - that's the most at once. Cancel one to pick another.`, 409);
  const own = mine.find((x) => x.start_at < end && x.end_at > start);   // one role per slot: own shifts can't overlap
  if (own) return no(`You're already ${CW_ROLES[own.role] || own.role} for part of that time - one role per time slot.`, 409);
  const clash = await env.OC_DB.prepare("SELECT name, start_at, end_at FROM cw_shift WHERE role = ? AND start_at < ? AND end_at > ? LIMIT 1")
    .bind(role, end, start).first();
  if (clash) return no(`${CW_ROLES[role]} is already taken by ${clash.name} for part of that time.`, 409);
  const cover = cwEnergyCover(stats, start, end);
  await env.OC_DB.prepare("INSERT INTO cw_shift (pid, name, role, start_at, end_at, created, est_hits, need_hits) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(pid, name, role, start, end, Date.now(), cover ? cover.hits : null, cover ? cover.need : Math.ceil((end - start) / 300)).run();
  return { ok: true, cover };
}

// cancel / remove -> {ok} or {ok:false, error, status}. id null = the member's own current registration.
export async function cwShiftDelete(env, id, pid, isLeader) {
  const nowS = Math.floor(Date.now() / 1000);
  const row = id ? await env.OC_DB.prepare("SELECT id, pid FROM cw_shift WHERE id = ?").bind(Number(id)).first()
                 : await env.OC_DB.prepare("SELECT id, pid FROM cw_shift WHERE pid = ? AND end_at > ? ORDER BY start_at LIMIT 1").bind(pid, nowS).first();
  if (!row) return { ok: false, error: id ? "That shift isn't on the schedule any more." : "You don't have a chain watch shift.", status: 404 };
  if (Number(row.pid) !== Number(pid) && !isLeader) return { ok: false, error: "You can only cancel your own shift - leaders can remove others'.", status: 403 };
  await env.OC_DB.prepare("DELETE FROM cw_shift WHERE id = ?").bind(row.id).run();
  await env.OC_DB.prepare("DELETE FROM cw_att WHERE shift_id = ?").bind(row.id).run().catch(() => {});   // its attendance too
  return { ok: true };
}

/* (Dec 10 2026) openSealedKey (members' stored keys for the "Chain timer" opt-in) removed with the opt-in */
