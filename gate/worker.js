// =====================================================================================================
// Heart Breakers - GATEKEEPER (Cloudflare Worker, deployed with the site by tools/deploy_site.sh)
//
// Serves the whole site. The site's files are uploaded WITH this worker (Workers static assets, "ASSETS"
// binding, run_worker_first = true), so there is no other address they can be read from - every request
// comes through here first:
//   /login            sign in with a Torn API key - LIMITED access (Dec 14 2026; was Public, used once and thrown away).
//                     Torn is asked who the person is and which faction they're in; the key is then STORED encrypted as
//                     their Hub key (data/optin.json - the one My data & sharing uses), under the 📜 TORN API TERMS table.
//   /tos              (POST) Agree / Deny the key terms - members whose stored key predates the current terms (tosGate)
//                     A Heart Breakers member gets a signed pass (cookie "hb_s", 30 days, HttpOnly).
//   /logout           removes the pass
//   /m/mine.json      the signed-in member's OWN reliability / armory figures (from the leaders' db/private.json)
//   /l/gh/contents/*  leaders' tools save to the private data repo through here (faction token, never on devices)
//   /m/whoami.json    JSON {id, name, position, leader, since, until} for the signed-in member (My Account, menus, scripts)
//   /m/...            members' pages  (pass + still in the faction)
//   /m/me             -> their own profile (member.html?id=<their id>)
//   /l/...            leaders' pages  (pass + position in LEADER_POSITIONS)
//   /                 the dashboard: the Members Hub (/m/) for everyone (leaders' extras show there - Nov 12 2026)
//   /<image>          public images at the site root (the faction description banner: banner-animated.webp ...)
//   /oc/cpr           OC Payout Optimizer pass-rate sharing (D1 "OC_DB") - its own auth: the member's Torn key
//                     on every call (not the pass cookie). See OC OPTIMIZER below.
//   /oc/plan          OC Optimizer: the crimes leaders turned off + the caller's OWN assigned role (key-checked)
//   /l/oc/*           leaders' OC Management page: settings, deployed plan, shared rates (pass cookie, leaders)
//   /rc/push          Torn Recruit Scout script: leaders send scouted recruits (client-reported identity, no key)
//   /l/rc/*           leaders' Recruitment page: the shared recruits - claim, status, notes, remove (pass cookie, leaders)
//   /sx               Heart Breakers Hub userscript (in Torn, members + leaders): client-reported identity -> session - see HUB SCRIPT
//
// Nothing from GitHub shows through: GitHub's response headers are dropped (only type / caching headers are
// passed on) and GitHub's own error pages are replaced by ours, so visitors only ever see this address.
//
// Every visit re-checks the pass against the CURRENT member list (db/members.json, refreshed by the site
// every update), so someone who leaves the faction loses access straight away, and a
// leader who's demoted loses the leader pages. Images/fonts (png webp jpg gif ttf ico) are served WITHOUT
// a pass, because Torn announcements / newsletters and Discord load them without signing in.
//
// Folder names inside the upload are derived from the MEMBER_DIR / LEADER_DIR secrets
// (sha256(dir + "|gate"), first 32 hex chars) - generate.py writes there when the gate is on. They never
// appear in any page, link or log (and the files can't be reached without this worker anyway).
//
// Settings (wrangler.toml [vars] + secrets put by the workflow):
//   ASSETS             the site's files (binding from wrangler.toml [assets], uploaded by the deploy)
//   FACTION_ID         51384
//   LEADER_POSITIONS   comma list, e.g. "Leader,Co-leader"   (case-insensitive)
//   MEMBER_DIR, LEADER_DIR   (secrets - same values as the GitHub secrets)
//   SESSION_SECRET     (secret) signs the passes; changing it signs everyone out
//   (members' keys: the Limited key from sign-in, stored encrypted - see OPT-IN STATS and 📜 TORN API TERMS)
// =====================================================================================================

import {ocPlan} from "./oc_planner.js";   // shared OC team planner (also inlined into the OC Management page)
import {SUITE_LATEST} from "./suite_version.js";
import {rcCrit, rcQuick, rcFit, rcPct, rcVerdict, rcData} from "./rc_score.js";   // 🗂 (Dec 28 2026) the Suite's recruit score, for Hub checks
import {rawKeep, RAW_STATS} from "./rawkeep.js";   // 💾 (Dec 18 2026) every Torn answer read with the Hub key is kept - see rawkeep.js   // the published Suite version (OC Management Sharing tab: who is behind)
import {cwRoute, cwStub, CW_DEFAULT_CONFIG, CW_ROLES, CW_MAX_HOURS, CW_MAX_SHIFTS, CW_AHEAD_S, cwShiftRows, cwStatsFor, cwShiftAdd, cwShiftDelete} from "./chainroom.js";   // Faction Chain Watch room (Durable Object)
export {ChainRoom} from "./chainroom.js";   // the Durable Object class (wrangler.toml CHAINROOM binding)
import {callRoute, CALLS_DEFAULT_CONFIG, callsConfigPushed, callsWake, feedRow, travelDep, liveRow, callsGate} from "./callroom.js";    // 📞 HB Calls (test module, Dec 3 2026) - war hit calling room
export {CallRoom} from "./callroom.js";     // the Durable Object class (wrangler.toml CALLROOM binding)
export {OwRoom} from "./owroom.js";         // (Suite 0.3.52) other factions' wars - the Durable Object class (wrangler.toml OWROOM binding)

const COOKIE = "hb_s";
const API_COMMENT = "Heart Breakers Hub";        // on every Torn API call the site makes
const PASS_DAYS = 30;
const PUBLIC_EXT = /\.(png|webp|jpe?g|gif|ttf|ico)$/i;
const enc = new TextEncoder();

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function sha256hex(s) {
  const h = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function hmacKey(env) {
  const secret = env.SESSION_SECRET || (await sha256hex(`${env.MEMBER_DIR}|${env.LEADER_DIR}|hb-session`));
  return crypto.subtle.importKey("raw", enc.encode(secret), {name: "HMAC", hash: "SHA-256"}, false, ["sign", "verify"]);
}
async function makePass(env, user) {
  const body = b64u(enc.encode(JSON.stringify({...user, t: Date.now(), e: Date.now() + PASS_DAYS * 864e5})));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body)));
  return `${body}.${sig}`;
}
async function readPass(env, req) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const [body, sig] = m[1].split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(env), unb64u(sig), enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return p.e > Date.now() ? p : null;
  } catch (e) { return null; }
}
const cookie = (v, maxAge) => `${COOKIE}=${v}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

// hidden folder names inside the uploaded site
const physDir = async dir => (await sha256hex(`${dir}|gate`)).slice(0, 32);

// current members (db/members.json from the uploaded site - always the latest deploy)
// + THE HUB'S LIVE ROSTER ON TOP (Nov 17 2026, user: "Optimize the data" - one member list). The site file is rebuilt
// every 3 hours, so a new member waited up to 3 h to sign in and a member who left kept access as long. The Hub's own
// key reads the faction's members every 3 minutes (oc_snap hub 'members:live', written ONLY by ocFeedPull - never by a
// member's script), so that reading is laid over the file: members no longer in it are dropped, new ones are added
// {id, name, position, current}, and a changed position (leader / staff rights) applies at once.
// SAFETY: the live list is used only when it is under MEMBERS_LIVE_MAX_AGE old AND at least 5 members AND at least
// 60% the size of the file's list - a broken or half-read list can never lock the faction out; then the file stands
// alone, exactly as before. Read from D1 at most once a minute per Worker instance.
const MEMBERS_LIVE_MAX_AGE = 20 * 60 * 1000;
let LIVE_ROSTER = {at: 0, list: null, as_of: 0};
// RECRUITS STAY OUT OF ORGANIZED CRIMES (Nov 17 2026, user: "'Recruit' ranked employees should never be placed or
// counted, even if they have the script installed. They are restricted from entering organized crimes until they
// reach Heart Beat rank after 3 days of membership."): the ids of every member whose faction position is "Recruit",
// from the live member list (re-read every 3 minutes, so a promotion shows on the next run). Used to take them out of
// the member list the automatic planner works from (ocAutoPlan) and the one OC Management loads (summaries.json ->
// Team Builder pool, Auto-build, its counts). Unknown positions (no live list yet) exclude nobody.
const OC_NO_OC_POSITIONS = new Set(["recruit"]);
async function ocRecruitIds(env) {
  const R = await liveRoster(env).catch(() => null), out = new Set();
  for (const m of (R && R.list) || []) if (m && OC_NO_OC_POSITIONS.has(String(m.position || "").trim().toLowerCase())) out.add(String(m.id));
  return out;
}
const ocNoRecruits = (members, rec) => { if (!members || !rec || !rec.size) return members;
  const o = {}; for (const k of Object.keys(members)) if (!rec.has(String(k))) o[k] = members[k]; return o; };
async function liveRoster(env) {
  const now = Date.now();
  if (now - LIVE_ROSTER.at < 60000) return LIVE_ROSTER;
  LIVE_ROSTER = {at: now, list: null, as_of: 0};
  try {
    const r = env.OC_DB ? await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'hub' AND ds = 'members:live'").first() : null;
    const L = r ? JSON.parse(r.data) : null;
    if (Array.isArray(L)) LIVE_ROSTER = {at: now, list: L.filter(m => m && Number(m.id) > 0), as_of: Number(r.as_of) || 0};
  } catch (e) { /* the file stands alone */ }
  return LIVE_ROSTER;
}
async function currentMembers(env, ctx) {
  const r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(env.MEMBER_DIR)}/db/members.json`));
  if (!r.ok) return null;
  const d = await r.json();
  const map = new Map();
  for (const m of d.members || []) if (m.current) map.set(m.id, m);
  const live = await liveRoster(env);
  if (live.list && Date.now() - live.as_of < MEMBERS_LIVE_MAX_AGE && live.list.length >= 5 && live.list.length >= 0.6 * map.size) {
    const ids = new Set(live.list.map(m => Number(m.id)));
    for (const id of [...map.keys()]) if (!ids.has(Number(id))) map.delete(id);            // left the faction
    for (const m of live.list) {
      const id = Number(m.id), cur = map.get(id), pos = typeof m.position === "string" && m.position ? m.position : null;
      if (!cur) map.set(id, {id, name: String(m.name || "#" + id), position: pos || "", current: true});   // joined since the last site build
      else if (pos && pos !== cur.position) map.set(id, Object.assign({}, cur, {position: pos}));           // promoted / demoted
    }
  }
  return map;
}
function isLeader(env, position) {
  const want = String(env.LEADER_POSITIONS || "Leader,Co-leader").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  return want.includes(String(position || "").toLowerCase());
}

// 🧰 LOAN STAFF (HB Suite 0.2.62, Nov 16 2026, user: "Open Loans tab to Heart Stoppers+HR+Leadership roles."): who may
// see the OC item-loan list (who needs which item) besides leaders. env LOAN_POSITIONS = comma list (case-insensitive),
// default "Heart Stopper,HR" (the faction's position names, as in generate.py POSITION_ORDER; a trailing "s" is ignored
// so "Heart Stoppers" matches too). Leaders always count. Loans only - every other leaders' read stays leaders-only.
function isLoanStaff(env, position) {
  if (isLeader(env, position)) return true;
  const norm = x => String(x || "").trim().toLowerCase().replace(/s$/, "");
  const want = String(env.LOAN_POSITIONS || "Heart Stopper,HR").split(",").map(norm).filter(Boolean);
  return want.includes(norm(position));
}

// who is this? -> {id, name, position, leader, since, until} or null. Position comes from the live member list;
// since / until = when this device signed in / when the pass runs out (ms) - shown on My Account.
async function whoIs(env, ctx, req) {
  const p = await readPass(env, req);
  if (!p) return null;
  const members = await currentMembers(env, ctx);
  if (members) {
    const m = members.get(p.i);
    if (!m) return null;                     // left the faction -> no access
    return {id: p.i, name: m.name, position: m.position || "", leader: isLeader(env, m.position), since: p.t, until: p.e, tos: p.a || ""};
  }
  return {id: p.i, name: p.n, position: p.p || "", leader: isLeader(env, p.p), since: p.t, until: p.e, tos: p.a || ""};   // list unavailable: trust the pass
}

// ---------- pages ----------
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
function page(title, body, status = 200) {
  return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${esc(title)}</title><style>
body{background:#100a0b;color:#ddd;font:15px system-ui,sans-serif;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}
.box{background:#170d0e;border:1px solid #5c1c1a;border-radius:12px;max-width:440px;width:100%;padding:22px;box-shadow:0 10px 30px #000a}
h1{color:#e4382e;text-align:center;letter-spacing:3px;font-size:24px;margin:0 0 4px;text-transform:uppercase}.sub{text-align:center;color:#9a9a9c;font-size:13px;margin:0 0 16px}
label{display:block;color:#9a9a9c;font-size:12px;margin:10px 0 4px}input{width:100%;box-sizing:border-box;background:#1f1214;color:#eee;border:1px solid #4a1d1b;border-radius:8px;padding:11px;font:15px system-ui}
button{width:100%;margin-top:12px;background:#e4382e;color:#fff;border:0;border-radius:8px;padding:12px;font-weight:700;font-size:15px;cursor:pointer}
.err{background:#3a1312;border:1px solid #e4382e;color:#ffd2cf;border-radius:8px;padding:9px 12px;font-size:13px;margin:0 0 10px}
.tos{margin-top:16px;font-size:12px;color:#9a9a9c}.tos table{width:100%;border-collapse:collapse;margin-top:6px}.tos td{border-top:1px solid #2a1416;padding:5px 4px;vertical-align:top}
.tos td:first-child{color:#e8be5a;white-space:nowrap}a{color:#e8be5a}</style></head><body><div class="box">${body}</div></body></html>`,
    {status, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow"}});
}
// =====================================================================================================
// 📜 TORN API TERMS (Dec 14 2026). User: "Add the terms table for Torns API usage anywhere a key is asked for." +
// "Hub Sharing tab should use the HUB Sign-in API key you used. Switch this to asking for a limited API key." +
// "Show the new table to previously opted-in members and make them click "Agree." Deny will clear their key and all data."
// Torn's API ToS (torn.com/api.html#tos) wants this table "clearly and visibly" wherever a key is entered, with its five
// columns and its own wording. ONE key now: the Limited key a member signs in with is stored (encrypted, data/optin.json -
// see OPT-IN STATS) and is the key My data & sharing uses. TOS_V is the terms version: a stored entry without it (opted in
// before Dec 14 2026) gets the Agree / Deny page (tosGate) before any Hub page opens; Deny deletes the key + all its data.
// Same table on the sign-in page, the consent page and My data & sharing (generate.py puts TOS_HTML into that page).
// CHANGE THE TABLE (a new purpose) -> raise TOS_V, so everyone with a stored key agrees again.
// 📜 LEADERS' TERMS (Dec 28 2026). A new purpose that only LEADERS' keys are used for (recruitment checks on the Hub's
// Recruitment → Player list - user: "If a leader searches in the HUB, use their keys for the info") raises TOS_LV
// instead: user chose "Leaders re-agree only" - only leaders are asked to Agree again, members see nothing new.
// Versions are ISO dates, so "agreed >= needed" compares them; tosNeed(who) = the version this person must have agreed
// (leaders TOS_LV, members TOS_V). Sign-in stores the newest version (the table shown there is the newest).
// =====================================================================================================
const TOS_V = "2026-12-14";
const TOS_LV = "2026-12-28";                                         // leaders' terms (recruitment checks)
const TOS_NEWEST = TOS_LV > TOS_V ? TOS_LV : TOS_V;
const tosNeed = who => who && who.leader ? TOS_NEWEST : TOS_V;
const tosOk = (agreed, need) => !!agreed && String(agreed) >= need;
const TOS_ROWS = [
  ["Data Storage", "Persistent - until account deletion",
   "What you share (below, on My data &amp; sharing) and what the Hub reads with your key is kept until you delete it there, leave Heart Breakers, or your key stops working."],
  ["Data Sharing", "Faction",
   "Heart Breakers only - per item you choose: leaders, or the whole faction. Never outside the faction."],
  ["Purpose of Use", "Other - Heart Breakers faction tools",
   "Signing you in (your ID, name and faction) · only what you turn on: battle / work stats once a day, OC pass rates when a new crime appears, " +
   "&quot;Keep the Hub up to date&quot; reads · leaders' War payout calculator (the war report and attack log, when a leader opens it) · " +
   "the faction's armory history (a small, capped share of your key's daily limit, paused during wars and chains) · " +
   "leaders only: recruitment checks on the Recruitment page (a recruit's public profile and personal stats - one read each time the leader checks a player)."],
  ["Key Storage &amp; Sharing", "Stored / Used only for automation",
   "Encrypted on the Hub. Nobody can see it - leaders included - and it's never shared or logged."],
  ["Key Access Level", "Limited", "A Limited Access key (Full works but isn't needed)."],
];
const TOS_HTML = `<table class="tos-t"><tr><th>Torn API terms</th><th></th></tr>${TOS_ROWS.map(([h, v, d]) =>
  `<tr><td>${h}</td><td><b>${v}</b><br><span>${d}</span></td></tr>`).join("")}</table>
<div class="tos-n">Every request carries the comment "Heart Breakers Hub" (Torn → Settings → API Keys shows its log).
Delete your key and data any time on My data &amp; sharing. <a href="https://www.torn.com/api.html#tos" target="_blank" rel="noopener">Torn's API terms</a></div>`;
const TOS_CSS = `.tos-t{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}.tos-t th{text-align:left;color:#e8be5a;font-size:12px;letter-spacing:1px;text-transform:uppercase;padding:0 0 4px}
.tos-t td{border-top:1px solid #2a1416;padding:6px 4px;vertical-align:top}.tos-t td:first-child{color:#e8be5a;white-space:nowrap;padding-right:8px;width:1%}
.tos-t td b{color:#eee}.tos-t td span{color:#9a9a9c}.tos-n{font-size:11px;color:#9a9a9c;margin-top:6px}`;
function loginPage(next, err) {
  return page("Heart Breakers - Sign in", `<style>${TOS_CSS}</style><h1>Heart Breakers</h1><p class="sub">Members only - sign in with your Torn API key</p>
${err ? `<div class="err">${esc(err)}</div>` : ""}
<form method="post" action="/login"><input type="hidden" name="next" value="${esc(next)}">
<label>Torn API key with <b>Limited Access</b></label><input name="key" id="k" type="password" autocomplete="off" required minlength="16" maxlength="16" placeholder="16-character Limited key">
<div class="tos">Need a key? Torn → <a href="https://www.torn.com/preferences.php#tab=api" target="_blank" rel="noopener">Settings → API Keys</a> → create one with <b>Limited Access</b>
(name it e.g. "Heart Breakers Hub"). Signing in stores it on the Hub, encrypted - it's the key My data &amp; sharing uses.</div>
${TOS_HTML}
<button type="submit">Agree &amp; sign in</button></form>
<script>
// "keep my key in this browser" was removed Nov 12 2026 (the homepage's live war + chain come from the Hub now):
// forget any key an older version kept
try{localStorage.removeItem("hb_pub_key")}catch(e){}
</script>`);
}
// the Agree / Deny page for members whose stored key predates TOS_V (tosGate) - POST /tos {do: agree | deny, next}
function tosPage(who, next, err, leaderNew) {
  return page("Heart Breakers - Key terms", `<style>${TOS_CSS}.two{display:flex;gap:8px}.two button{flex:1}.two .no{background:#2a1416;color:#ffb4ae;border:1px solid #6b2420}</style>
<h1>Key terms</h1><p class="sub">${esc(who.name)}, your API key is stored on the Hub. These are the terms it's used under now -
please read them and choose.</p>${leaderNew ? `<p class="sub" style="color:#e8be5a">New for leaders: recruitment checks on the Recruitment page use your stored key (see Purpose of Use).</p>` : ""}${err ? `<div class="err">${esc(err)}</div>` : ""}
${TOS_HTML}
<form method="post" action="/tos"><input type="hidden" name="next" value="${esc(next)}">
<div class="two"><button type="submit" name="do" value="deny" class="no">Deny</button><button type="submit" name="do" value="agree">Agree</button></div></form>
<div class="tos">Deny deletes your stored key and all the data it shared (battle / work stats, OC pass rates) and signs you out.
You can sign in again any time - signing in stores a key under these terms.</div>`);
}

// ---------- sign in ----------
// (Dec 14 2026, 📜 TORN API TERMS above) a LIMITED key now - checked with Torn's key info, then stored encrypted as the
// member's Hub key (data/optin.json: replaces any key stored before, keeps their sharing choices; a new entry starts with
// everything off). The pass carries "a" = the terms version agreed, so tosGate doesn't ask again.
async function doLogin(env, req) {
  const f = await req.formData();
  const key = String(f.get("key") || "").trim(), next = safeNext(f.get("next"));
  if (!/^[A-Za-z0-9]{16}$/.test(key)) return loginPage(next, "That doesn't look like a Torn API key (16 letters/numbers).");
  let d, ki;
  try {
    // API: Heart Breakers Hub - sign-in: the key's access level (must be Limited or higher)
    ki = await (await fetch(`https://api.torn.com/key/?selections=info&key=${encodeURIComponent(key)}&comment=${encodeURIComponent(API_COMMENT)}`)).json();
    if (ki.error) return loginPage(next, `Torn said: ${ki.error.error || "error " + ki.error.code}`);
    if (!(Number(ki.access_level) >= 3)) return loginPage(next, `That's a${/^[aeiou]/i.test(ki.access_type || "") ? "n" : ""} ${ki.access_type || "low-access"} key - create a Limited Access key (Torn → Settings → API Keys).`);
    // API: Heart Breakers Hub - sign-in: who the key belongs to and their faction
    const r = await fetch(`https://api.torn.com/user/?selections=profile&key=${encodeURIComponent(key)}&comment=${encodeURIComponent(API_COMMENT)}`);
    d = await r.json();
  } catch (e) { return loginPage(next, "Couldn't reach Torn just now - try again in a minute."); }
  if (d.error) return loginPage(next, `Torn said: ${d.error.error || "error " + d.error.code}`);
  const fid = String((d.faction || {}).faction_id || "");
  if (fid !== String(env.FACTION_ID)) return page("Not a member", `<h1>Members only</h1><p class="sub">${esc(d.name)} [${esc(d.player_id)}] isn't in Heart Breakers,
so these pages aren't available. If you've just joined, try again after the next site update (up to 3 hours).</p>`, 403);
  const id = String(Number(d.player_id));
  if (env.GH_DISPATCH || env.GH_SAVE) {
    try {
      const sealed = await sealKey(env, key), now = Math.floor(Date.now() / 1000);
      await writeOptin(env, id, cur => Object.assign({bs: "off", ws: "off", ready: false, oc: false, since: now}, cur || {},
        {k: sealed, updated: now, tos: TOS_NEWEST, tos_at: now}), `Hub key stored at sign-in (by ${d.name} [${id}])`);
    } catch (e) { return loginPage(next, "Couldn't save your key on the Hub just now - try again in a minute."); }
  }
  const pass = await makePass(env, {i: d.player_id, n: d.name, p: (d.faction || {}).position || "", a: TOS_NEWEST});
  return new Response(null, {status: 302, headers: {Location: next, "Set-Cookie": cookie(pass, PASS_DAYS * 86400), "Cache-Control": "no-store"}});
}
// 📜 the terms check for signed-in members (pages only): pass already says TOS_V -> nothing. Else their stored entry:
// none, or agreed -> fine (the pass is re-signed with "a" so this is one read per pass) · stored before TOS_V -> the
// Agree / Deny page. A GitHub hiccup never locks anyone out (no page, no re-sign).
async function tosGate(env, req, who, next) {
  const need = tosNeed(who);                                 // (Dec 28 2026) leaders: TOS_LV
  if (tosOk(who.tos, need) || (!env.GH_DISPATCH && !env.GH_SAVE)) return null;
  let e;
  try { const {data} = await readOptin(env, false); e = data.members[String(Number(who.id))]; } catch (x) { return null; }
  if (e && e.k && !tosOk(e.tos, need)) return {page: tosPage(who, next, "", who.leader && tosOk(e.tos, TOS_V))};
  return {cookie: await repass(env, req, {a: need})};
}
// the current pass again with extra fields (same start / expiry) -> Set-Cookie value, or null
async function repass(env, req, extra) {
  const p = await readPass(env, req); if (!p) return null;
  const body = b64u(enc.encode(JSON.stringify(Object.assign({}, p, extra))));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body)));
  return cookie(`${body}.${sig}`, Math.max(60, Math.floor((p.e - Date.now()) / 1000)));
}
async function doTos(env, ctx, req) {
  const who = await whoIs(env, ctx, req);
  if (!who) return Response.redirect(new URL("/login", req.url).toString(), 302);
  const f = await req.formData().catch(() => null), next = safeNext(f && f.get("next")), act = String((f && f.get("do")) || "");
  const id = String(Number(who.id)), tag = `(by ${who.name} [${who.id}])`, now = Math.floor(Date.now() / 1000);
  try {
    if (act === "agree") {
      const need = tosNeed(who);                             // (Dec 28 2026) leaders agree to TOS_LV
      await writeOptin(env, id, cur => cur ? Object.assign({}, cur, {tos: need, tos_at: now}) : null, `Key terms agreed ${tag}`);
      return new Response(null, {status: 302, headers: {Location: next, "Set-Cookie": await repass(env, req, {a: need}), "Cache-Control": "no-store"}});
    }
    if (act === "deny") {
      await writeOptin(env, id, () => null, `Key terms denied - key and data deleted ${tag}`);
      await ocCprDrop(env, id);
      return new Response(page("Signed out", `<h1>Deleted</h1><p class="sub">Your key and the data it shared were deleted (saved stats go with the next
site update), and you're signed out.<br><br><a href="/login">Sign in again</a> - signing in stores a key under the current terms.</p>`).body,
        {status: 200, headers: {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Set-Cookie": cookie("", 0)}});
    }
  } catch (e) { return tosPage(who, next, e.message || "Something went wrong - try again."); }
  return tosPage(who, next);
}
// no / unknown "next" -> "/" (the dashboard: leaders land on the Leaders Hub, everyone else on the Members Hub)
const safeNext = n => { n = String(n || "/"); return /^\/[ml]\//.test(n) || n === "/" ? n : "/"; };

// ---------- proxy to the site's files ----------
// Only these headers are passed on - everything else GitHub sends (Server, X-GitHub-Request-Id, Via,
// X-Served-By, Access-Control-*, ...) is dropped so nothing points back at where the files live.
// (Kept from the GitHub Pages days - the files now come from the ASSETS upload.)
const KEEP_HEADERS = ["content-type", "etag", "last-modified"];
async function proxy(env, dir, rest, req, gated) {
  let path = rest || "";
  if (path === "" || path.endsWith("/")) path += "index.html";
  const where = dir ? `${await physDir(dir)}/` : "";          // dir "" = site root (public images only)
  const h0 = new Headers();
  const inm = req.headers.get("If-None-Match");
  if (inm) h0.set("If-None-Match", inm);
  const r = await env.ASSETS.fetch(new Request(new URL(`/${where}${path}`, req.url), {headers: h0}));
  if (!r.ok && r.status !== 304) return notFound();         // never show GitHub's own error page
  const h = new Headers();
  for (const k of KEEP_HEADERS) { const v = r.headers.get(k); if (v) h.set(k, v); }
  h.set("X-Robots-Tag", "noindex, nofollow");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Cache-Control", gated ? "private, max-age=60" : "public, max-age=300");
  return new Response(r.body, {status: r.status, headers: h});
}
// 📰 PUBLISHED IMAGES LIVE AT ONCE (Nov 23 2026, user: "Is there a faster way for the newsletters/announcements/etc to
// generate upon publishing?" + "The rebuild can still happen, but it can stay on its normal schedule. Generating
// newsletters should be independent from the main rebuild."): the Newsletter / Message Builder saves
// data/panels/<name>.png (+ -btn-N.png, .json) to the private data repo, and the site copies them to panels/ on its
// next FULL run. Until then this route serves a members' panels/*.png straight from the data repo (GitHub contents API,
// raw, the faction's token - never sent to the browser), kept in Cloudflare's edge cache for a day (published names are
// never reused - the builder picks <type>-YYYY-MM-DD, -2, -3 ...). Once the site has its own copy, that copy is used.
// A miss is cached for 30 s so a wrong link can't hammer GitHub. The data repo's notify workflow no longer starts a
// rebuild for data/panels/ (the members page's "Latest" list picks new ones up on the next scheduled full run).
// IN-MEMORY COPY (Nov 26 2026, user picked "5. Yes": "Ease the load on GitHub from new newsletter images"): the Hub runs
// on workers.dev, where Cloudflare's edge cache (caches.default) doesn't keep anything - so every view of a new image
// was a GitHub read until the next full run. Each Hub instance now keeps the last few published images in memory
// (PANEL_MEM: up to 12 images / 16 MB, 6 h; a miss for 60 s), so one GitHub read serves every view on that instance.
// Published names are never reused, so a kept copy can't go stale. The edge cache stays as a second layer.
const PANEL_MEM = new Map(), PANEL_MEM_MAX = 12, PANEL_MEM_BYTES = 16 * 1024 * 1024;
const panelHeaders = () => ({"Content-Type": "image/png", "Cache-Control": "public, max-age=86400", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff"});
function panelMemPut(name, buf) {
  PANEL_MEM.delete(name); PANEL_MEM.set(name, {buf, at: Date.now()});
  let total = 0; for (const v of PANEL_MEM.values()) total += v.buf ? v.buf.byteLength : 0;
  while (PANEL_MEM.size > PANEL_MEM_MAX || total > PANEL_MEM_BYTES) {
    const [k, v] = PANEL_MEM.entries().next().value; PANEL_MEM.delete(k); total -= v.buf ? v.buf.byteLength : 0; }
}
async function panelImage(env, ctx, dir, rest, req) {
  const site = await proxy(env, dir, rest, req, false);
  if (site.status === 200 || site.status === 304) return site;
  const name = rest.slice("panels/".length), now = Date.now();
  const m = PANEL_MEM.get(name);
  if (m && (m.buf ? now - m.at < 6 * 3600e3 : now - m.at < 60e3)) return m.buf ? new Response(m.buf, {status: 200, headers: panelHeaders()}) : notFound();
  const cache = caches.default, key = new Request("https://panels.hb/" + name);
  const hit = await cache.match(key).catch(() => null); if (hit) return hit.status === 200 ? hit : notFound();
  const tok = env.GH_SAVE || env.GH_DISPATCH;
  let buf = null;
  if (tok) { const r = await fetch(`https://api.github.com/repos/${DATA_REPO}/contents/data/panels/${encodeURIComponent(name)}?ref=main`, {
      headers: {Authorization: "Bearer " + tok, Accept: "application/vnd.github.raw", "User-Agent": "hb-gate"}}).catch(() => null);
    if (r && r.ok) buf = await r.arrayBuffer().catch(() => null); }
  if (!buf) { PANEL_MEM.set(name, {buf: null, at: now});
    ctx.waitUntil(cache.put(key, new Response("", {status: 404, headers: {"Cache-Control": "public, max-age=30"}})).catch(() => {})); return notFound(); }
  panelMemPut(name, buf);
  ctx.waitUntil(cache.put(key, new Response(buf.slice(0), {status: 200, headers: panelHeaders()})).catch(() => {}));
  return new Response(buf, {status: 200, headers: panelHeaders()});
}
const notFound = () => page("Not found", `<h1>Not found</h1><p class="sub">That page doesn't exist.
<br><br><a href="/m/">Go to the Members Hub</a></p>`, 404);

// USAGE REPORT (Nov 19 2026, user: "10. Yes" - "add a section to the live check showing Hub calls per type per day and
// Torn reads per member per hour"). Counts kept in memory per worker instance and added to D1 hub_usage (day, k, n)
// at most once a minute (or every 300 counts) - one small batched write, never one per request. Keys:
//   "p:<path group>"   every request (/sx ops are counted as "sx:<op>" / "sx:live:<what>" instead, /cw/<x> as "cw:<x>")
//   "torn:<what>"      Torn reads the Suites report in their check-in (Suite 0.2.89+, counts only - no keys, no data)
//   "tornm:<pid>"      the same, per member (for "Torn reads per member per hour" - shown as counts only)
// Read by the oc_check workflow (today + yesterday). Rows older than 8 days are dropped on the daily cleanup.
// 📡 HUB PUSH (Nov 19 2026, user picked "9. Yes"): a short note to every connected Suite that something changed, sent
// through the Chain Watch room (chainroom.js "/bus"). k = what changed, v = its new version (a signature or a time),
// to = "leaders" for leader-only data. Notes only - never any data; the Suite then fetches just that. Never throws,
// never holds the request up (ctx.waitUntil when there is one). The room ignores a note whose v hasn't changed.
//   crimes  the crime list changed (feeder upload / the Hub's own read)   plan  the deployed plan changed
//   loans   the loaned-utilities list changed (leaders + loan staff)    armory  the armory stock changed (leaders)
function busNote(env, ctx, k, v, to) {
  if (!env.CHAINROOM) return;
  const job = cwStub(env).fetch("https://do/bus", {method: "POST", body: JSON.stringify({k, v: String(v), to: to || null})}).catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(job);
  return job;
}
const USAGE = new Map(); let usageAt = Date.now();
async function usageTable(env) {
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS hub_usage (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, k))").run();
}
function usage(env, ctx, k, n = 1) {
  if (!env.OC_DB || !k) return;
  USAGE.set(k, (USAGE.get(k) || 0) + n);
  let tot = 0; for (const v of USAGE.values()) tot += v;
  // (Nov 27 2026, user: "Do 1-3") flushed every 5 minutes / 2,000 counts per Hub instance (was 1 min / 300): the
  // counters were over half of all database writes. Counts only - an instance that's shut down loses its last few.
  if (Date.now() - usageAt < 300000 && tot < 2000) return;
  usageAt = Date.now();
  const rows = [...USAGE.entries()]; USAGE.clear();
  const day = new Date().toISOString().slice(0, 10);
  const job = (async () => { try { await usageTable(env);
    const st = env.OC_DB.prepare("INSERT INTO hub_usage (day, k, n) VALUES (?, ?, ?) ON CONFLICT (day, k) DO UPDATE SET n = n + excluded.n");
    for (let i = 0; i < rows.length; i += 50) await env.OC_DB.batch(rows.slice(i, i + 50).map(([key, v]) => st.bind(day, key.slice(0, 80), v)));
    if (Math.random() < 0.02) await env.OC_DB.prepare("DELETE FROM hub_usage WHERE day < ?").bind(new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10)).run();
  } catch (e) { /* counts only - never break a request */ } })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(job);
}
const usageKey = p => p.startsWith("/sx") ? null : p.startsWith("/cw/") ? "cw:" + p.slice(4).split("/")[0] : p.startsWith("/m/") || p.startsWith("/l/") ? "p:" + p.slice(0, 3) + (p.slice(3).split("/")[0] || "") : "p:" + p.split("/").slice(0, 3).join("/");

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname;
    if (!HUB_ORIGIN) HUB_ORIGIN = url.origin;   // (Nov 23 2026) for {hub} in the Notify messages built here (ocNotifyMsgs)
    { const k = usageKey(p); if (k && !/\.(png|jpe?g|gif|webp|svg|ico|woff2?|css|js)$/i.test(p)) usage(env, ctx, k); }
    // the dashboard address: everyone lands on the Members Hub (Nov 12 2026, user: one home - leaders see their
    // "Needs attention" there; the Leaders Hub page was merged into it)
    if (p === "/") {
      const who = await whoIs(env, ctx, req);
      if (!who) return Response.redirect(`${url.origin}/login`, 302);
      return Response.redirect(url.origin + "/m/", 302);
    }
    if (p === "/login") return req.method === "POST" ? doLogin(env, req) : loginPage(safeNext(url.searchParams.get("next")));
    if (p === "/tos" && req.method === "POST") return doTos(env, ctx, req);   // (Dec 14 2026) 📜 key terms Agree / Deny
    // signing out also tells the login page to forget a key kept in this browser (?out=1)
    if (p === "/logout") return new Response(null, {status: 302, headers: {Location: "/login?out=1", "Set-Cookie": cookie("", 0)}});
    if (p === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n");
    // OC Payout Optimizer script (runs on torn.com, authenticates with the member's own Torn key)
    if (p === "/oc/cpr" || p === "/oc/cpr/read" || p === "/oc/cpr/delete") return ocRoute(env, ctx, req, url, p);
    if (p === "/oc/plan") return ocPlanRoute(env, ctx, req);
    if (p === "/oc/snapshot/read" || p === "/oc/snapshot/write" || p === "/oc/bundle" || p === "/oc/history") return ocFeedRoute(env, ctx, req, p);
    if (p === "/oc/history/stats") return ocHistStats(env);
    // Faction Chain Watch script (client-reported identity, no key) -> the ChainRoom Durable Object (chainroom.js)
    if (p.startsWith("/cw/")) return cwRoute(req, env, url);
    // 📞 HB Calls test script (same /cw/hello session token, no key) -> the CallRoom Durable Object (callroom.js)
    if (p.startsWith("/calls/")) return callRoute(req, env, url);
    // Torn Recruit Scout script (client-reported identity, no key; leaders only) -> the Recruitment page (RECRUITMENT below)
    if (p.startsWith("/rc/")) return rcScriptRoute(env, req, p);
    // Heart Breakers Hub userscript (leaders, in Torn): its own session (op "hello") instead of the pass cookie
    if (p === "/sx") return sxRoute(env, ctx, req);
    if (p === "/sx/export") return sxExport(env, req);
    const area = p.startsWith("/m/") || p === "/m" ? "m" : p.startsWith("/l/") || p === "/l" ? "l" : null;
    // public images at the site root (faction description banner) - one level only, images only
    if (!area && /^\/[\w.-]+$/.test(p) && PUBLIC_EXT.test(p)) return proxy(env, "", p.slice(1), req, false);
    if (!area) return notFound();
    if (p === "/m" || p === "/l") return Response.redirect(url.origin + p + "/", 302);
    const rest = p.slice(3);
    const dir = area === "m" ? env.MEMBER_DIR : env.LEADER_DIR;
    // images + fonts: open (Torn / Discord embed them without a pass)
    if (area === "m" && /^panels\/[\w.-]+\.png$/.test(rest)) return panelImage(env, ctx, dir, rest, req);   // (Nov 23 2026) live on publish
    if (area === "m" && PUBLIC_EXT.test(rest)) return proxy(env, dir, rest, req, false);
    const who = await whoIs(env, ctx, req);
    if (!who) {
      if (req.method === "GET" && (rest === "" || rest.endsWith(".html") || rest.endsWith("/") || rest === "me"))
        return Response.redirect(`${url.origin}/login?next=${encodeURIComponent(p + url.search)}`, 302);
      return new Response("Sign in first", {status: 401});
    }
    if (area === "l" && !who.leader)
      return page("Leaders only", `<h1>Leaders only</h1><p class="sub">${esc(who.name)}, this part of the site is for faction leaders.
<br><br><a href="/m/">Go to the Members Hub</a></p>`, 403);
    // 📜 (Dec 14 2026) key terms: a stored key from before TOS_V -> Agree / Deny first (pages only, once per pass)
    if (req.method === "GET" && !tosOk(who.tos, tosNeed(who)) && (rest === "" || rest.endsWith(".html") || rest.endsWith("/") || rest === "me")) {
      const g = await tosGate(env, req, who, p + url.search);
      if (g && g.page) return g.page;
      if (g && g.cookie) return new Response(null, {status: 302, headers: {Location: p + url.search, "Set-Cookie": g.cookie, "Cache-Control": "no-store"}});
    }
    if (rest === "me") return Response.redirect(`${url.origin}/m/member.html?id=${who.id}`, 302);
    if (rest === "whoami.json") return Response.json(who, {headers: {"Cache-Control": "no-store"}});
    // a member's OWN private figures (reliability, Xanax) - picked out of the leaders' db/private.json
    if (area === "m" && rest === "mine.json") return mine(env, who);
    // opt-in stats (own Limited key): settings / save / delete - always the signed-in member's own entry
    if (area === "m" && (rest === "optin" || rest === "optin.json")) return optinRoute(env, req, who);
    // "View my shared data" (My data & sharing): everything the signed-in member shares, and with whom
    if (area === "m" && rest === "shared.json") return mySharedData(env, who);
    // Hub homepage "Right Now" card: its chain reading (read in the member's browser with their own key - the key
    // never comes here) recycled for the Chain Watch queue's timer (chainroom.js /reading, shorten-only)
    if (area === "m" && rest === "cw/reading") return cwReading(env, req, who);
    // Chain Watching Schedule (members sign up for chain watch shifts; leaders can remove anyone's)
    if (area === "m" && (rest === "cw/schedule.json" || rest === "cw/schedule")) return cwSchedule(env, req, url, who);
    if (area === "m" && rest === "cw/live.json") return cwLive(env);
    // Hub homepage "Right now" (Nov 12 2026): live ranked war + chain from the Hub - no key from the member
    if (area === "m" && rest === "now.json") return hubNow(env);
    // 🔎 Enemy Scout for signed-in members (same answer as the Suite's op "scout"; no Torn call) - Dec 3 2026
    if (area === "m" && rest === "scout.json") return Response.json(await scoutView(env), {headers: {"Cache-Control": "no-store"}});
    // War targets page (Nov 12 2026): the ranked-war enemy's members right now (status, last action) - Hub key
    if (area === "m" && rest === "war/enemy.json") return warEnemy(env);
    // (Dec 14 2026) the war targets lists this member may see (🔒 leaders-only stat sharers' lists stay private)
    if (area === "m" && rest === "war/targets.json") return warTargetsFor(env, who);
    // Scripts directory (scripts.html): every member reads the listings; leaders add / edit / remove them
    if (area === "m" && (rest === "scripts.json" || rest === "scripts")) return scriptsRoute(env, req, url, who);
    // leaders: 📈 the Hub key's API usage (Dec 15 2026)
    if (area === "l" && rest === "apiusage.json") return apiUsage(env, url);
    // leaders: 🧮 the War payout calculator's Torn reads with the leader's own stored Hub key (Dec 14 2026)
    if (area === "l" && rest.startsWith("torn/")) return tornProxy(env, req, url, who, rest.slice(5));
    // leaders: OC Management page (oc.html) - settings / deployed plan / shared rates (D1)
    if (area === "l" && rest.startsWith("oc/")) return ocLeaderRoute(env, req, url, who, rest.slice(3));
    // leaders: Chain Watch settings (chainwatch.html) - D1 oc_config 'chainwatch', pushed to every connected script
    if (area === "l" && rest.startsWith("cw/")) return cwLeaderRoute(env, req, who, rest.slice(3));
    // leaders: 📞 Calls settings (calls.html) - the caller timers, D1 oc_config 'calls', pushed to the CallRoom (Suite 0.3.41)
    if (area === "l" && rest.startsWith("calls/")) return callsLeaderRoute(env, req, who, rest.slice(6));
    // leaders: 📢 Suite announcement page (suite-announce.html) - GET /l/ann/state.json, POST /l/ann/do {do: send|delete, ...}
    if (area === "l" && rest.startsWith("ann/")) {
      const H = {headers: {"Cache-Control": "no-store"}};
      if (req.method === "GET" && rest === "ann/state.json") return Response.json(await annDo(env, ctx, who, {do: "get"}), H);
      if (req.method === "POST" && rest === "ann/do") { let b; try { b = await req.json(); } catch (e) { b = null; }
        if (!b || !["send", "delete"].includes(b.do)) return Response.json({ok: false, error: "bad request"}, {status: 400});
        const out = await annDo(env, ctx, who, b); return Response.json(out, Object.assign({status: out.ok ? 200 : 400}, H)); }
      return new Response("not found", {status: 404});
    }
    // leaders: Recruitment page (recruitment.html) - recruits shared by the Torn Recruit Scout script (D1 rc_recruit)
    if (area === "l" && rest.startsWith("rc/")) return rcLeaderRoute(env, req, who, rest.slice(3));
    // leaders: live war readiness of members who opted in
    if (area === "l" && rest === "readiness.json") return readiness(env, ctx);
    // leaders' tools save through here (no GitHub token on their devices) - see ghProxy
    if (area === "l" && rest.startsWith("gh/contents/")) return ghProxy(env, req, who, rest.slice("gh/contents/".length));
    return proxy(env, dir, rest, req, true);
  },

  // ---------- timer: starts the update workflows (GitHub's own schedule proved unreliable) ----------
  // wrangler.toml [triggers]: "0,15,30,45 * * * *" -> Crime delay check (+ Faction banner on the hour),
  // "7,22,37,52 * * * *" -> Chain watch, "*/3 * * * *" -> OC data feed pull (no GitHub). Needs the GH_DISPATCH secret (token with Actions: write on CODE_REPO).
  async scheduled(event, env, ctx) {
    // "*/3 * * * *" -> the OC data feed: the Hub pulls OC data from Torn itself (ocFeedPull, below)
    if (event.cron.startsWith("*/3")) {
      ctx.waitUntil(ocFeedPull(env).catch(() => {}));
      ctx.waitUntil(cwShiftAlerts(env).catch(() => {}));   // Chain Watching Schedule: "your shift is starting" pings
      ctx.waitUntil(cwWake(env));                          // (Dec 10 2026) Chain Watch's always-on Torn reads keep running
      ctx.waitUntil(owKeysPush(env));                      // (Suite 0.3.52) opt-in keys -> the other-wars room (memory only)
      return;
    }
    const minute = new Date(event.scheduledTime).getUTCMinutes(), hour = new Date(event.scheduledTime).getUTCHours();
    // + tornprobability payouts once a day at 00:30 TCT (tp_payouts.yml - the community payout data, Nov 2026)
    const runs = event.cron.startsWith("7,") ? [["chainwatch.yml", {}]]
      : [["crimes.yml", {}]].concat(minute === 0 ? [["banner.yml", {scheduled: "1"}]] : [])
          .concat(minute === 30 && hour === 0 ? [["tp_payouts.yml", {}]] : []);
    ctx.waitUntil(Promise.all(runs.map(([wf, inputs]) => dispatch(env, wf, inputs))));
    // (Dec 10 2026) the "Chain timer" opt-in is removed: clear any leftover chain-timer flags (1 GitHub read; a write
    // only while some are left) - see cwOptinRetire
    if (!event.cron.startsWith("7,")) ctx.waitUntil(cwOptinRetire(env));
    // role weights + role names (tornprobability.com) - once a day
    if (!event.cron.startsWith("7,")) ctx.waitUntil(tpWeightsRefresh(env).catch(() => {}));
  },
};

const CODE_REPO = "S1SEVEN17/HeartBreakersSite";
const DATA_REPO = "S1SEVEN17/HeartBreakersLogo";       // private: config.json + data/

// ---------- leaders' saves (GET / PUT /l/gh/contents/<path>) ----------
// The leaders' tools (Payout Calculator, Newsletter Builder, Faction Description, Announcements) talk to GitHub's
// contents API THROUGH the gatekeeper: it checks the leader's pass (already done before we get here), adds the
// faction's own token (GH_DISPATCH secret = DATA_TOKEN, Contents: write on the data repo) and forwards the call.
// No GitHub token is needed - or ever shown - on any device. Only these paths can be read / written:
const GH_PATHS = [/^config\.json$/, /^data\/payouts\/[\w.-]+$/, /^data\/panels\/[\w.-]+$/];
// read-only for leaders (OC Management): the active crimes and the Refresh button's members + history rates
const GH_READ_ONLY = [/^data\/oc_active\.json$/, /^data\/oc_pool\.json$/];
async function ghProxy(env, req, who, path) {
  path = decodeURIComponent(path.split("?")[0]);
  const readOnly = GH_READ_ONLY.some(rx => rx.test(path));
  if (!readOnly && !GH_PATHS.some(rx => rx.test(path))) return new Response("Not allowed", {status: 403});
  if (readOnly && req.method !== "GET") return new Response("Read only", {status: 403});
  if (!["GET", "PUT"].includes(req.method)) return new Response("Method not allowed", {status: 405});
  // a custom header can't be sent cross-site without CORS approval -> blocks other sites posting with the cookie
  if (req.method === "PUT" && req.headers.get("X-HB-Save") !== "1") return new Response("Missing header", {status: 400});
  const tok = env.GH_SAVE || env.GH_DISPATCH;
  if (!tok) return new Response("Saving isn't set up (GH_DISPATCH secret missing)", {status: 503});
  let body;
  if (req.method === "PUT") {
    const j = await req.json().catch(() => null);
    if (!j || typeof j.content !== "string") return new Response("Bad request", {status: 400});
    // who saved it goes in the commit message (the commit itself is made with the faction's token)
    j.message = `${String(j.message || "Update " + path).slice(0, 200)} (by ${who.name} [${who.id}])`;
    // (Nov 23 2026) a published newsletter image doesn't start a site rebuild: the data repo's notify workflow skips
    // commits marked [bot]; the image is live at once through panelImage and the scheduled full run copies it
    if (/^data\/panels\//.test(path)) j.message += " [bot]";
    // (Nov 23 2026, user: "2. Yes") the Discord layout editor only changes how Discord posts look - no site rebuild;
    // the next post uses it (its commit message starts "Discord messages")
    if (path === "config.json" && /^Discord messages/i.test(String(j.message))) j.message += " [bot]";
    body = JSON.stringify(j);
  }
  const ref = new URL(req.url).searchParams.get("ref");
  const r = await fetch(`https://api.github.com/repos/${DATA_REPO}/contents/${path}${ref ? "?ref=" + encodeURIComponent(ref) : ""}`, {
    method: req.method, body,
    headers: {Authorization: "Bearer " + tok, Accept: "application/vnd.github+json", "User-Agent": "hb-gate",
              "Content-Type": "application/json"}});
  return new Response(r.body, {status: r.status, headers: {"Content-Type": "application/json", "Cache-Control": "no-store"}});
}

// =====================================================================================================
// HUB SCRIPT - the "Heart Breakers Hub" userscript (in Torn). History: Nov 11 2026 v1 leaders only (user: "a script
// that allows me to interact with certain aspects of the Hub from inside Torn"); same day: sign-in with the member's
// own API key kept on their device (link code REPLACED); then OPENED TO MEMBERS + LEADERS (user: "I want to open
// this to members and leaders ... as much functionality here as I have on the site").
// The Torn page can't use the Hub's pass cookie (other site, SameSite=Lax, and Torn PDA's requests carry no cookies),
// so the script signs in on its own:
// SIGN-IN: the script reads its own Torn profile with the member's key IN THE BROWSER and sends only
//   {pid, faction, name} (op "hello") - the Hub-wide client-reported identity pattern (OC / Chain Watch / Recruit
//   Scout). The key is never sent here. Accepted tradeoff (user chose it knowing): a modified script could claim
//   another member's id (incl. a leader's) - so it could see that member's private figures / leaders' data.
//   POST /sx  {op: "hello", pid, faction, name}   -> {ok, code, exp, me}: session "hbsx2.<pid>.<exp>.<sig>"
//                                                  (HMAC with the pass secret, SX_HOURS hours; the script signs in
//                                                  again by itself with the key kept on its device)
//   POST /sx  {code, op, ...}  (CORS torn.com; POST only, so Torn PDA's PDA_httpPost works too)
//     op "whoami"                               -> {ok, me: {id, name, position, leader}, exp}
//     op "read" {area: "m"|"l", path}           -> a file of the site: members' folder "db/<file>.json" (members);
//                                                  leaders' folder "db/<file>.json" or "payout_data/<file>.json"
//                                                  (LEADERS only)
//     op "mine"                                 -> the caller's OWN private figures (same as /m/mine.json)
//     op "live" {what}                          -> "board" (Chain Watch live board) | "schedule" (chain watch shifts)
//                                                  | "scripts" (Scripts directory) - members; "readiness" (war
//                                                  readiness, opted-in members) - LEADERS. Same handlers as the site.
//                                                  | "spawn" (OC spawn alerts, Nov 12 2026) - LEADERS (ocSpawnAlerts)
//     op "gh"   {method: "GET"|"PUT", path, ref?, body?}  -> the leaders' save route - LEADERS (ghProxy: same allowed
//                                                             paths - config.json, data/payouts/, data/panels/)
//     op "share_get" / "share_set" / "share_push" / "share_ping"  -> sharing FROM THE SCRIPT (see SCRIPT SHARING)
// Every call re-checks: session signature + not expired + STILL a current member (the Hub's member list); leader
// rights come from that list's position, never from the script - a demoted leader loses them at once.
// =====================================================================================================
const SX_HOURS = 24;
const SX_CORS = {"Access-Control-Allow-Origin": "https://www.torn.com", "Access-Control-Allow-Methods": "POST, OPTIONS",
                 "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400",
                 "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow"};
const sxJson = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {...SX_CORS, "Content-Type": "application/json"}});
// any Response -> the same body with the script's CORS headers
const sxPass = async (r) => new Response(await r.text(), {status: r.status, headers: {...SX_CORS, "Content-Type": "application/json"}});
async function sxSign(env, pid, exp) {
  return b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(`sx2|${pid}|${exp}`)));
}
// is this pid a current member? -> who (leader from the Hub's own list), or {error}
async function sxMember(env, ctx, pid) {
  const members = await currentMembers(env, ctx);
  const mm = members && members.get(Number(pid));
  if (!mm) return {error: "Not a current Heart Breakers member."};
  return {who: {id: Number(pid), name: mm.name, position: mm.position || "", leader: isLeader(env, mm.position), loans: isLoanStaff(env, mm.position)}};
}
// KEYLESS SIGN-IN - REMOVED Nov 18 2026 (user: "Keyless Suite users identification isnt working. Remove this until a
// later time." / "These never worked, names weren't being detected by the script automatically."). It was: a Suite
// without a key read its own name + ID from Torn's page (ID from #websocketConnectionData "userID" / the
// topBannerInitData script, name from the sidebar's "Name:" link a.menu-value___), signed in with hello {keyless},
// got a member-only "hbsx2k." session, and shared pass rates read from the crimes page's open seats (op cpr_page,
// checked against the Hub's crime list). See git history (commits "keyless") to rebuild it.
async function sxWho(env, ctx, code) {
  const m = /^hbsx2\.(\d+)\.(\d+)\.([\w-]+)$/.exec(String(code || "").trim());
  if (!m) return {error: "Signing in again..."};
  const [, pid, exp, sig] = m;
  let ok = false;
  try { ok = await crypto.subtle.verify("HMAC", await hmacKey(env), unb64u(sig), enc.encode(`sx2|${pid}|${exp}`)); } catch (e) { ok = false; }
  if (!ok || Number(exp) < Date.now()) return {error: "Signing in again..."};
  const a = await sxMember(env, ctx, pid);
  return a.who ? {who: a.who, exp: Number(exp)} : a;
}
const sxMe = (who) => ({id: who.id, name: who.name, position: who.position, leader: !!who.leader, loans: !!(who.leader || who.loans)});   // loans: may see the OC item-loan list (isLoanStaff)
// =====================================================================================================
// 💰 VAULT REQUESTS (Dec 10 2026, Heart Breakers Suite 0.3.51). User: "Brainstorm a 'Vault' tab for the Suite. This
// should be for users to request withdraws from their vault balances." -> decisions: "Only actual Leadership, Leader
// and Co-Leader roles have banking permissions. Not Heart Stoppers, Heart Breakers, Heart Beats or Recruits." ·
// "Members read their own balances. When fulfilling requests, leaders will call for an individuals balance to verify
// they have enough" (both with their own keys, in the Suite - the Hub reads nothing from Torn here) · "A badge, live
// new requests can receive a toast." · "One active request per member." · "One single flag for now, online only." ·
// no Discord.
//   op "vault" {do}:
//     mine                      -> {ok, active, history[10], banker}         (anyone)
//     ask {amount, online, note} -> {ok, req} | {ok:false, why: "active"|"bad"}  (one pending per member)
//     cancel                    -> {ok}                                        (your own pending one)
//     queue                     -> {ok, list}  pending requests, oldest first  (bankers)
//     count                     -> {ok, n, ids}                                (bankers - the badge / toast poll)
//     sent {id} / decline {id, reason} -> {ok}                                 (bankers - after they used Torn's Give)
// Money is never moved by the Hub or the Suite: a banker presses Torn's own Give button; "sent" only records it.
// BANKERS = env BANK_POSITIONS (comma list, case-insensitive), default "Leader,Co-leader,Leadership".
// =====================================================================================================
function isBanker(env, position) {
  // (Dec 10 2026, user: "There is a Leadership role also that has banking permissions, 3 roles total including Leader and
  // Co-Leader")
  const want = String(env.BANK_POSITIONS || "Leader,Co-leader,Leadership").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  return want.includes(String(position || "").trim().toLowerCase());
}
let VAULT_DB_OK = false;
async function vaultDb(env) {
  if (VAULT_DB_OK) return;
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS vault_req (id INTEGER PRIMARY KEY AUTOINCREMENT, pid INTEGER NOT NULL, name TEXT, amount INTEGER NOT NULL, " +
    "online INTEGER NOT NULL DEFAULT 0, note TEXT, status TEXT NOT NULL DEFAULT 'pending', at INTEGER NOT NULL, done_at INTEGER, by_pid INTEGER, by_name TEXT, reason TEXT)").run();
  await env.OC_DB.prepare("CREATE INDEX IF NOT EXISTS vault_req_pid ON vault_req (pid, at)").run();
  await env.OC_DB.prepare("CREATE INDEX IF NOT EXISTS vault_req_status ON vault_req (status, at)").run();
  VAULT_DB_OK = true;
}
const vaultRow = r => r ? {id: r.id, pid: r.pid, name: r.name, amount: r.amount, online: !!r.online, note: r.note || "", status: r.status, at: r.at,
  done_at: r.done_at || 0, by: r.by_name || "", reason: r.reason || ""} : null;
async function vaultOp(env, who, b) {
  if (!env.OC_DB) return {ok: false, error: "no database"};
  await vaultDb(env);
  const DB = env.OC_DB, d = String(b.do || ""), now = Date.now(), banker = isBanker(env, who.position);
  if (d === "mine") {
    const act = await DB.prepare("SELECT * FROM vault_req WHERE pid = ? AND status = 'pending' ORDER BY at DESC LIMIT 1").bind(who.id).first();
    const h = await DB.prepare("SELECT * FROM vault_req WHERE pid = ? AND status != 'pending' ORDER BY at DESC LIMIT 10").bind(who.id).all();
    return {ok: true, active: vaultRow(act), history: (h.results || []).map(vaultRow), banker};
  }
  if (d === "ask") {
    const amount = Math.floor(Number(b.amount) || 0);
    if (!(amount >= 1) || amount > 1e13) return {ok: false, why: "bad"};
    const act = await DB.prepare("SELECT id FROM vault_req WHERE pid = ? AND status = 'pending' LIMIT 1").bind(who.id).first();
    if (act) return {ok: false, why: "active"};
    const note = String(b.note || "").replace(/[<>]/g, "").slice(0, 120);
    const r = await DB.prepare("INSERT INTO vault_req (pid, name, amount, online, note, status, at) VALUES (?, ?, ?, ?, ?, 'pending', ?) RETURNING *")
      .bind(who.id, who.name, amount, b.online ? 1 : 0, note, now).first();
    return {ok: true, req: vaultRow(r)};
  }
  if (d === "cancel") {
    await DB.prepare("UPDATE vault_req SET status = 'cancelled', done_at = ? WHERE pid = ? AND status = 'pending'").bind(now, who.id).run();
    return {ok: true};
  }
  if (!banker) return {ok: false, why: "bankers", error: "Leader, Co-leader and Leadership only."};
  if (d === "queue") {
    const q = await DB.prepare("SELECT * FROM vault_req WHERE status = 'pending' ORDER BY at ASC LIMIT 100").all();
    // (Dec 11 2026, user: "User is online, but the script doesn't show it. Any time a status icon is shown via Suite, it
    // should match the data on the hub.") each requester's Online / Idle / Offline from the Hub's own member reading
    const list = (q.results || []).map(vaultRow), S = await hubMemberStatus(env);
    const on = {}; for (const r of list) { const x = S.m[String(r.pid)]; if (x) on[r.pid] = x; }
    return {ok: true, list, on, on_at: S.at};
  }
  if (d === "count") {
    const q = await DB.prepare("SELECT id FROM vault_req WHERE status = 'pending' ORDER BY at ASC LIMIT 100").all();
    const ids = (q.results || []).map(r => r.id);
    return {ok: true, n: ids.length, ids};
  }
  if (d === "sent" || d === "decline") {
    const id = Math.floor(Number(b.id) || 0); if (!id) return {ok: false, why: "bad"};
    const reason = d === "decline" ? String(b.reason || "").replace(/[<>]/g, "").slice(0, 120) : null;
    const r = await DB.prepare("UPDATE vault_req SET status = ?, done_at = ?, by_pid = ?, by_name = ?, reason = ? WHERE id = ? AND status = 'pending' RETURNING *")
      .bind(d === "sent" ? "sent" : "declined", now, who.id, who.name, reason, id).first();
    return r ? {ok: true, req: vaultRow(r)} : {ok: false, why: "gone"};
  }
  return {ok: false, why: "bad"};
}
async function sxRoute(env, ctx, req) {
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: SX_CORS});
  if (req.method !== "POST") return sxJson({ok: false, error: "POST only"}, 405);
  let b; try { b = await req.json(); } catch (e) { return sxJson({ok: false, error: "bad request"}, 400); }
  // sign in: client-reported identity (the script read it from Torn with its own key; no key comes here)
  if (b && b.op === "hello" && b.keyless)                    // keyless sign-in removed (Nov 18 2026, see above)
    return sxJson({ok: false, error: "Add your API key first: ⚙ → API key."}, 403);
  if (b && b.op === "hello") {
    if (String(b.faction) !== String(env.FACTION_ID)) return sxJson({ok: false, error: "Heart Breakers members only."}, 403);
    const l = await sxMember(env, ctx, b.pid);
    if (!l.who) return sxJson({ok: false, error: l.error}, 403);
    const exp = Date.now() + SX_HOURS * 36e5;
    return sxJson({ok: true, code: `hbsx2.${l.who.id}.${exp}.${await sxSign(env, l.who.id, exp)}`, exp, me: sxMe(l.who)});
  }
  const a = await sxWho(env, ctx, b && b.code);
  if (!a.who) return sxJson({ok: false, error: a.error, relink: true}, 401);
  const who = a.who, op = String(b.op || "");
  usage(env, ctx, "sx:" + op + (op === "live" ? ":" + String(b.what || "").slice(0, 24) : ""));   // USAGE REPORT
  // (Nov 27 2026, user: "Look into 4, name names" - one member ~120 Torn reads an hour): per member, which Hub ops
  // ("sxm:<pid>:<op>") and which Torn reads ("tornmt:<pid>:<type>") - read back only into the PRIVATE data repo
  // (oc_check -> data/usage_members.json), never printed in public logs
  if (who && who.id) usage(env, ctx, "sxm:" + who.id + ":" + op + (op === "live" ? ":" + String(b.what || "").slice(0, 16) : ""));
  // (Suite 0.2.89+) Torn reads since the last check-in, counts only: {what: n}
  if (op === "share_ping" && b.torn && typeof b.torn === "object") { let t = 0;
    for (const [w, n] of Object.entries(b.torn).slice(0, 30)) { const v = Math.max(0, Math.min(500, Math.round(Number(n) || 0))); if (v) { usage(env, ctx, "torn:" + String(w).replace(/[^\w:.-]/g, "").slice(0, 30), v); usage(env, ctx, "tornmt:" + who.id + ":" + String(w).replace(/[^\w:.-]/g, "").slice(0, 24), v); t += v; } }
    if (t) usage(env, ctx, "tornm:" + who.id, t); }
  if (op === "whoami") return sxJson({ok: true, me: sxMe(who), exp: a.exp});
  if (op === "read") {
    const area = b.area === "l" ? "l" : "m", path = String(b.path || "");
    if (area === "l" && !who.leader) return leadersOnly();
    const okPath = area === "l" ? /^(db|payout_data)\/[\w.-]+\.json$/ : /^db\/[\w.-]+\.json$/;
    if (!okPath.test(path)) return sxJson({ok: false, error: "not allowed"}, 403);
    const dir = area === "l" ? env.LEADER_DIR : env.MEMBER_DIR;
    const r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(dir)}/${path}`));
    if (!r.ok) return sxJson({ok: false, error: "not found"}, 404);
    return new Response(r.body, {status: 200, headers: {...SX_CORS, "Content-Type": "application/json"}});
  }
  if (op === "mine") return sxPass(await mine(env, who));
  // sharing from the script (the member's own key stays on their device) - see SCRIPT SHARING below
  if (op === "share_get" || op === "share_set" || op === "share_push" || op === "share_ping") return sxShareOp(env, who, op, b);
  // 📡 "LAST NOTIFIED" (HB Suite 0.2.56, Nov 15 2026, user: 'Add a "Notify" button next to the "No Script" users on the
  // "Not Sharing CPR" list. Add a "Last Notified" timestamp.'): leaders only - records that this leader pressed Notify
  // for member `pid` just now, shared between leaders (oc_config all/'cpr_notified' {pid: {ts, by}}; entries older
  // than 90 days dropped). Nothing is sent by the Hub - the leader sends the Torn mail themselves.
  // 📨 FILL HANDOFF (Nov 23 2026): the leader's Suite on torn.com (?hbfill=1) takes the message OC Management saved
  if (op === "notify_fill") {
    if (!who.leader) return leadersOnly();
    return sxJson({ok: true, fill: await ocFillTake(env, who, b.pid)});
  }
  if (op === "cprnote") {
    if (!who.leader) return leadersOnly();
    const pid = Number(b.pid); if (!pid) return sxJson({ok: false, error: "bad member"}, 400);
    const r0 = await env.OC_DB.prepare("SELECT v FROM oc_config WHERE env = 'all' AND k = 'cpr_notified'").first().catch(() => null);
    let m = {}; try { m = r0 ? JSON.parse(r0.v) || {} : {}; } catch (e) { m = {}; }
    const now = Date.now();
    Object.keys(m).forEach(k => { if (now - Number((m[k] || {}).ts) > 90 * 864e5) delete m[k]; });
    m[String(pid)] = {ts: now, by: String(who.name || "").slice(0, 40)};
    CFG_MEMO.clear();   // (Nov 27 2026) settings memo
    await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('all', 'cpr_notified', ?, ?, ?) ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by")
      .bind(JSON.stringify(m), now, String(who.name || "")).run();
    return sxJson({ok: true, pid, ts: now, by: m[String(pid)].by});
  }
  if (op === "live") {
    const what = String(b.what || ""), u = new URL("https://sx.local/"), get = new Request(u.toString());
    if (what === "board") return sxPass(await cwLive(env));
    if (what === "schedule") return sxPass(await cwSchedule(env, get, u, who));
    if (what === "scripts") return sxPass(await scriptsRoute(env, get, u, who));
    if (what === "readiness") return who.leader ? sxPass(await readiness(env, ctx)) : leadersOnly();
    if (what === "spawn") { if (!who.leader) return leadersOnly();
      const [A, U] = await Promise.all([ocSpawnAlerts(env), loansUtil(env)]);
      return sxJson(Object.assign({}, A, U, {missing: missingNotLoaned(A.missing, U)})); }   // + loaned utilities (0.2.79)   // + loaned utilities (0.2.79)
    // 🧰 "loans" (HB Suite 0.2.62): the item-loan lists ONLY (missing = member in / planned for a crime without the
    // role's item; needs = "pid:itemId" in use) for loan staff (isLoanStaff: Heart Stopper / HR + leaders). Nothing else
    // from the leaders' spawn read (notify list, delays, paused crimes) is included.
    // ✅ "recent" (HB Suite 0.2.68): the OC tab's Recently completed tile - everyone; see ocRecentFor
    if (what === "recent") return sxJson(await ocRecentFor(env, who));
    if (what === "armory") {                                   // 🧰 armory tracker - leaders only (see ARMORY_ITEMS)
      if (!who.leader) return leadersOnly();
      return sxJson(await liveMemo("armory", () => armoryView(env)));
    }
    if (what === "loans") {
      if (!(who.leader || who.loans)) return leadersOnly();
      const [A, U] = await Promise.all([ocSpawnAlerts(env), loansUtil(env)]);
      return sxJson(Object.assign({ok: true, as_of: A.as_of || null, missing: missingNotLoaned(A.missing, U), needs: A.needs || []}, U));
    }
    // 🚀 DEPLOYED CRIMES (HB Suite 0.2.23, Nov 15 2026, user: "Show Deployed Crimes in the OC Tab within a dropdown. Put
    // this under the Loans tab. This should only be seen by leadership."): the live OC plan's teams - crime, status
    // (needs spawn / recruiting / spawned), success, each member's slot, joined / queued, pass rate - the same teams as
    // OC Management's 🚀 Deployed tab. Leaders only; memoised like the other live reads. Also `sharing` (user: "Create a
    // 'Sharing' dropdown also for members who are sharing their CPR rates. Only visible by leadership.") - every current
    // member, whether they share their checkpoint pass rates with the Hub and when they last did (no rates themselves).
    if (what === "deployed") {
      if (!who.leader) return leadersOnly();
      const o = await liveMemo("deployed", () => ocPlanObj(env, "prod", {player_id: who.id}));
      // + cpr_notified {pid: {ts, by}} - when a leader last pressed Notify for a member without the script (HB Suite 0.2.56)
      const nt = await env.OC_DB.prepare("SELECT v FROM oc_config WHERE env = 'all' AND k = 'cpr_notified'").first().catch(() => null);
      let cprN = {}; try { cprN = nt ? JSON.parse(nt.v) || {} : {}; } catch (e) { cprN = {}; }
      const iv = await env.OC_DB.prepare("SELECT v FROM oc_config WHERE env = 'prod' AND k = 'invite'").first().catch(() => null);
      let invite = null; try { invite = iv ? JSON.parse(iv.v) || null : null; } catch (e) { invite = null; }
      return sxJson({ok: true, plan_ts: o.plan_ts || null, teams: o.teams || [], sharing: o.sharing || null, cpr_notified: cprN, invite_tpl: invite});   // + 📡 who shares CPR rates (0.2.23, leaders)
    }
    if (what === "myoc") return sxJson(await ocMine(env, who.id));   // the Hub script's Home "My OC" tile (Nov 14 2026)
    // HB SUITE (Nov 14 2026): the header's live status chips - ranked war + chain now (same as the site's now.json)
    // + 📢 the member's ANNOUNCEMENT tile (HB Suite 0.2.66): the shared "now" answer with this member's own view of the
    // current announcement added (annFor - audience checked here, per member; no extra request from the Suite)
    if (what === "now") { const anns = await annFor(env, who).catch(() => []);
      return sxJson(Object.assign({}, await liveMemo("now", () => hubNowData(env)), {announce: anns[0] || null, announces: anns},
      who.leader ? {armory: await liveMemo("armory:brief", () => armoryBrief(env)).catch(() => null)} : {})); }
    return sxJson({ok: false, error: "unknown"}, 400);
  }
  // 🤝 RECRUITMENT from the HB Suite script (Nov 14 2026) - leaders; the same list / actions as the Leaders' Recruitment
  // page (rcLeaderRoute): {do: "list"} -> {ok, recruits, me}; {do: "update", body: {pid, action, status?, note?}}
  if (op === "rc") {
    if (!who.leader) return leadersOnly();
    if (b.do === "list") return sxPass(await rcLeaderRoute(env, new Request("https://sx.local/list.json"), who, "list.json"));
    // PAGED (HB Suite 0.2.23, Nov 15 2026, user: "'Recruiting' tab should only show 30 listings at a time, as you scroll
    // down that list increases ... Once the Hub list becomes large, it would probably cause the script to crash"):
    // {do:"page", filter: open|mine|unclaimed|all, offset, limit (<= 50)} -> {recruits (best score first), total for
    // that filter, counts {open, mine, unclaimed, all}, me}. One page of rows per call instead of the whole list
    // ("list" stays for Torn Recruit Scout).
    if (b.do === "page") {
      if (!env.OC_DB) return sxJson({ok: false, error: "Hub storage isn't set up yet"}, 503);
      const me = Number(who.id), lim = Math.max(1, Math.min(50, Number(b.limit) || 30)), off = Math.max(0, Math.min(RC_MAX_ROWS, Number(b.offset) || 0));
      const W = {open: "status IN ('new','contacted')", mine: "claim_pid = ?1", unclaimed: "claim_pid IS NULL AND status NOT IN ('joined','declined')", all: "1 = 1"};
      const f = W[b.filter] ? b.filter : "open";
      try {
        // COUNTS MEMO (Nov 26 2026, "reduce the overall load"): the four counts scanned every recruit on every page call
        // (scrolling = one call per 30 rows); now kept a minute per leader (RC_CNT) and dropped on any recruit change
        const ck = String(me), cm = RC_CNT.get(ck);
        const cnt = cm && Date.now() - cm.at < 60e3 ? cm.v : await env.OC_DB.prepare("SELECT SUM(CASE WHEN status IN ('new','contacted') THEN 1 ELSE 0 END) AS open, " +
          "SUM(CASE WHEN claim_pid = ?1 THEN 1 ELSE 0 END) AS mine, SUM(CASE WHEN claim_pid IS NULL AND status NOT IN ('joined','declined') THEN 1 ELSE 0 END) AS unclaimed, " +
          "COUNT(*) AS all_n FROM rc_recruit WHERE removed_at IS NULL").bind(me).first() || {};
        if (!(cm && Date.now() - cm.at < 60e3)) RC_CNT.set(ck, {at: Date.now(), v: cnt});
        const rows = (await env.OC_DB.prepare("SELECT pid, name, data, sent_by, first_sent, updated, status, status_by, status_at, claim_pid, claim_name, claim_at, " +
          "note, note_by, note_at FROM rc_recruit WHERE removed_at IS NULL AND " + W[f] + " " +
          "ORDER BY COALESCE(CAST(json_extract(data, '$.fit.pct') AS REAL), -1) DESC, updated DESC LIMIT ?2 OFFSET ?3").bind(me, lim, off).all()).results || [];
        const counts = {open: Number(cnt.open) || 0, mine: Number(cnt.mine) || 0, unclaimed: Number(cnt.unclaimed) || 0, all: Number(cnt.all_n) || 0};
        const recruits = rows.map(r => { let d = {}; try { d = JSON.parse(r.data); } catch (e) {} return Object.assign({}, r, {data: d}); });
        return sxJson({ok: true, recruits, total: counts[f], counts, offset: off, me: {id: who.id, name: who.name}});
      } catch (e) { return sxJson({ok: true, recruits: [], total: 0, counts: {open: 0, mine: 0, unclaimed: 0, all: 0}, offset: off, me: {id: who.id, name: who.name}}); }   // table not there yet
    }
    if (b.do === "update") RC_CNT.clear();                       // (Nov 26 2026) counts change with this
    if (b.do === "update") return sxPass(await rcLeaderRoute(env, new Request("https://sx.local/update", {method: "POST",
      headers: {"X-HB-Save": "1", "Content-Type": "application/json"}, body: JSON.stringify(b.body || {})}), who, "update"));
    return sxJson({ok: false, error: "unknown"}, 400);
  }
  // ⚙ SHARED RECRUIT SETTINGS (HB Suite 0.2.17, Nov 14 2026, user: "Share recruitment settings among leaders. Alert when
  // changes are made."). LEADERS ONLY. One JSON for every leader's Suite: checks + limits + weights + must-haves, score
  // thresholds, mail subject + message, Hub-list auto-send + its score. (Calls per minute and the collector switch stay
  // per device.) {do:"get"} -> {data, updated, by, by_pid}; {do:"put", data, base} -> saved unless someone saved after
  // `base` (-> {ok:true, saved:false, conflict:true, by, updated}); force:true overwrites. Never a key - fields that look like one
  // are refused, and the whole thing is capped at 20 KB.
  // ⛓ CHAIN WATCH SETTINGS FROM THE SUITE (HB Suite 0.2.20, Nov 14 2026, user: "Dropdown for 'Chain Settings' to allow
  // leaders to change the settings in the script."). LEADERS ONLY. The same settings + the same checks as the Leaders
  // Hub page (cwLeaderRoute: D1 oc_config 'chainwatch', pushed to every connected script at once) - this just lets the
  // Suite read / save them. {do:"get"} -> {config, defaults}; {do:"put", data:{topAlertSeconds, restAlertSeconds,
  // thirdAlertSeconds, firstAlertPrimaryOnly, minChain, bonusWarnHits}} -> {ok, config, pushed} or {ok:false, error}.
  // (Suite 0.3.41) 📞 calls timers for the Suite's leaders: {do:"get"} -> {config, defaults}; {do:"put", data:{offMin,
  // idleMin, answerSec}} -> {ok, config, pushed}. Same route as the Hub page.
  if (op === "callscfg") {
    if (!who.leader) return leadersOnly();
    const sub = b.do === "put" ? "config" : "config.json";
    const r = new Request("https://hub/l/calls/" + sub, b.do === "put"
      ? {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(b.data || {})} : {method: "GET"});
    const res = await callsLeaderRoute(env, r, who, sub);
    let j = {}; try { j = await res.json(); } catch (e) {}
    return sxJson(j, res.status === 200 ? 200 : res.status);
  }
  if (op === "cwcfg") {
    if (!who.leader) return leadersOnly();
    const sub = b.do === "put" ? "config" : "config.json";
    const r = new Request("https://hub/l/cw/" + sub, b.do === "put"
      ? {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(b.data || {})} : {method: "GET"});
    const res = await cwLeaderRoute(env, r, who, sub);
    let j = {}; try { j = await res.json(); } catch (e) {}
    if (b.do !== "put" && j.ok) j = {ok: true, config: j.config, defaults: j.defaults};   // (no room status for the Suite)
    return sxJson(j, res.status === 200 ? 200 : res.status);
  }
  if (op === "rcset") {
    if (!who.leader) return leadersOnly();
    if (!env.OC_DB) return sxJson({ok: false, error: "Hub storage isn't set up yet"}, 503);
    await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS rc_settings (id INTEGER PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL, " +
      "by TEXT, by_pid INTEGER)").run();
    const cur = await env.OC_DB.prepare("SELECT data, updated, by, by_pid FROM rc_settings WHERE id = 1").first();
    if (b.do === "get") {
      let data = null; try { data = cur ? JSON.parse(cur.data) : null; } catch (e) {}
      return sxJson({ok: true, data, updated: cur ? Number(cur.updated) : 0, by: cur ? cur.by : null, by_pid: cur ? Number(cur.by_pid) : null});
    }
    if (b.do === "put") {
      const json = JSON.stringify(b.data || null);
      if (!b.data || typeof b.data !== "object" || json.length > 20000) return sxJson({ok: false, error: "Settings missing or too large."}, 400);
      if (/"[^"]*(key|token|secret|password)[^"]*"\s*:/i.test(json)) return sxJson({ok: false, error: "That looks like it contains a key - not saved."}, 400);
      if (cur && !b.force && Number(cur.updated) > Number(b.base || 0))
        return sxJson({ok: true, saved: false, conflict: true, by: cur.by, updated: Number(cur.updated)});   // ok:true so the Suite sees who
      const now = Date.now();
      await env.OC_DB.prepare("INSERT INTO rc_settings (id, data, updated, by, by_pid) VALUES (1, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET " +
        "data = excluded.data, updated = excluded.updated, by = excluded.by, by_pid = excluded.by_pid").bind(json, now, String(who.name || ""), Number(who.id)).run();
      return sxJson({ok: true, updated: now});
    }
    return sxJson({ok: false, error: "unknown"}, 400);
  }
  // 🗃 RECRUIT POOL (HB Suite 0.2.8, Nov 14 2026, user: "I noticed there was only a 1k limit of users. Can that be
  // increased, even if we dump most data except their userID and level? How feasible would it be to offload this data
  // to the HUB ... for later searching?" - chose a shared Hub pool). LEADERS ONLY. Every player a leader's Suite scans
  // (Recruit tab → Scan page) lands here as ONE small row - public Torn facts only, no keys, no stats beyond these:
  //   pid, name, level, fac (faction id, 0 = none, NULL = unknown), la (last action, epoch s), state (Okay / Hospital /
  //   Federal ...), bs (FFScouter estimate), pct (% of the scanning leader's checks passed), verdict (fit | near | fail |
  //   excl | ''), checked (ms of the last quick check), by (leader pid), added (ms first scanned)
  // so one leader's check spares every other leader the same Torn call, and the pool can be searched later.
  //   {do:"add",    players:[{pid, name, level?}]}            new scans (existing rows only get a name / level filled)
  //   {do:"update", players:[{pid, name, level, fac, la, state, bs, pct, verdict}]}   after quick checks (checked = now)
  //   {do:"search", lvl_min, lvl_max, fac:"none"|"any", checked:"never"|"stale"|"fresh"|"any", stale_days, verdict,
  //                 sort:"added"|"level"|"bs"|"pct", limit<=500, offset}  -> {rows, total}
  //   {do:"get",    pids:[...]<=500}  -> {rows}  (what the pool knows about these players)
  //   {do:"stats"}  -> {total, checked, fits, nofac}
  //   {do:"forget", pids:[...]}  (a leader removes rows, e.g. players who joined)
  // No Torn call here. D1 rc_pool; at most RC_POOL_MAX rows (the oldest never-checked rows make room first).
  if (op === "rcpool") {
    if (!who.leader) return leadersOnly();
    if (!env.OC_DB) return sxJson({ok: false, error: "Hub storage isn't set up yet"}, 503);
    const DB = env.OC_DB, now = Date.now();
    await rcPoolEnsure(DB);                                 // table + 0.2.9 columns, once per Worker instance
    const n = v => (v == null || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);
    const ids = a => (Array.isArray(a) ? a : []).map(Number).filter(x => Number.isInteger(x) && x > 0).slice(0, 500);
    const VERD = ["fit", "near", "fail", "excl", ""];
    // {do:"merge", players:[{pid, name, level, fac, la, state, bs, pct, verdict, checked (ms), contacted (ms), data?}]}
    //   (0.2.9 - exports + every check result): upsert keeping whichever side was checked LAST (checked = when that
    //   leader's Suite read Torn, never later than now); contacted keeps the latest; data kept when the newer side has none
    if (b.do === "merge") {
      const list = (Array.isArray(b.players) ? b.players : []).slice(0, 500).filter(x => x && Number.isInteger(Number(x.pid)) && Number(x.pid) > 0);
      if (!list.length) return sxJson({ok: true, n: 0});
      return sxJson({ok: true, n: await rcPoolMerge(env, DB, list, who, now)});
    }
    // {do:"contact", pid, name}: a leader messaged this player (Suite ✉ Message) - shared with every leader
    if (b.do === "contact") {
      const pid = Number(b.pid); if (!Number.isInteger(pid) || pid <= 0) return sxJson({ok: false, error: "Which player?"}, 400);
      await rcPoolRoom(DB, 1, env);
      await DB.prepare("INSERT INTO rc_pool (pid, name, by, added, contacted, contacted_by) VALUES (?,?,?,?,?,?) ON CONFLICT (pid) DO UPDATE SET " +
        "contacted = excluded.contacted, contacted_by = excluded.contacted_by, name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE rc_pool.name END")
        .bind(pid, String(b.name || "").slice(0, 40), who.id, now, now, String(who.name || "").slice(0, 40)).run();
      return sxJson({ok: true, contacted: now});
    }
    if (b.do === "add" || b.do === "update") {
      const list = (Array.isArray(b.players) ? b.players : []).slice(0, 500).filter(x => x && Number.isInteger(Number(x.pid)) && Number(x.pid) > 0);
      if (!list.length) return sxJson({ok: true, n: 0});
      await rcPoolRoom(DB, list.length, env);
      const ops = list.map(x => b.do === "add"
        ? DB.prepare("INSERT INTO rc_pool (pid, name, level, by, added) VALUES (?, ?, ?, ?, ?) ON CONFLICT (pid) DO UPDATE SET " +
            "name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE rc_pool.name END, level = COALESCE(excluded.level, rc_pool.level)")
            .bind(Number(x.pid), String(x.name || "").slice(0, 40), n(x.level), who.id, now)
        : DB.prepare("INSERT INTO rc_pool (pid, name, level, fac, la, state, bs, pct, verdict, checked, by, added) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) " +
            "ON CONFLICT (pid) DO UPDATE SET name = excluded.name, level = excluded.level, fac = excluded.fac, la = excluded.la, state = excluded.state, " +
            "bs = COALESCE(excluded.bs, rc_pool.bs), pct = excluded.pct, verdict = excluded.verdict, checked = excluded.checked, by = excluded.by")
            .bind(Number(x.pid), String(x.name || "").slice(0, 40), n(x.level), n(x.fac), n(x.la), String(x.state || "").slice(0, 20), n(x.bs),
                  n(x.pct), VERD.includes(x.verdict) ? x.verdict : "", now, who.id, now));
      for (let i = 0; i < ops.length; i += 100) await DB.batch(ops.slice(i, i + 100));
      return sxJson({ok: true, n: ops.length});
    }
    if (b.do === "get") {
      const p = ids(b.pids); if (!p.length) return sxJson({ok: true, rows: []});
      const {results} = await DB.prepare(`SELECT * FROM rc_pool WHERE pid IN (${p.map(() => "?").join(",")})`).bind(...p).all();
      return sxJson({ok: true, rows: (results || []).map(rcPoolRow)});
    }
    // {do:"dnc"} -> {pids}: every player on the shared don't-contact list (the Suite hides them from its pool)
    if (b.do === "dnc") {
      const {results} = await DB.prepare("SELECT pid FROM rc_pool WHERE dnc = 1").all();
      return sxJson({ok: true, pids: (results || []).map(r => Number(r.pid))});
    }
    if (b.do === "forget") {
      // (Dec 28 2026) a player on the shared don't-contact list keeps a bare row (id, name, the flag) so they stay hidden
      // for every leader - only their scouting data / check is cleared. Everyone else is deleted as before.
      const p = ids(b.pids), qm = p.map(() => "?").join(",");
      if (p.length) await DB.batch([
        DB.prepare(`DELETE FROM rc_pool WHERE pid IN (${qm}) AND (dnc IS NULL OR dnc = 0)`).bind(...p),
        DB.prepare(`UPDATE rc_pool SET data = NULL, checked = NULL, pct = NULL, verdict = NULL, bs = NULL WHERE pid IN (${qm}) AND dnc = 1`).bind(...p)]);
      return sxJson({ok: true, n: p.length});
    }
    if (b.do === "stats") {
      // (D1 ROW READS) one scan of the pool per RC_STATS_MS at most - kept in oc_snap hub 'rc:stats'; a merge clears it
      const memo = await ocSnapGet(env, "hub", "rc:stats").catch(() => null);
      if (memo && memo.data && memo.data.ok && now - memo.as_of < RC_STATS_MS) return sxJson(memo.data);
      const r = await DB.prepare("SELECT COUNT(*) AS total, SUM(checked IS NOT NULL) AS checked, SUM(verdict = 'fit') AS fits, " +
        "SUM(fac = 0) AS nofac, SUM(contacted IS NOT NULL) AS contacted, SUM(data IS NOT NULL) AS detailed FROM rc_pool").first();
      const N = k => Number(r && r[k]) || 0;
      const st = {ok: true, total: N("total"), checked: N("checked"), fits: N("fits"), nofac: N("nofac"), contacted: N("contacted"), detailed: N("detailed")};
      await ocSnapPut(env, "hub", "rc:stats", now, JSON.stringify(st), "hub").run().catch(() => {});
      return sxJson(st);
    }
    if (b.do === "search") {
      const w = [], v = [];
      if (n(b.lvl_min) != null) { w.push("level >= ?"); v.push(n(b.lvl_min)); }
      if (n(b.lvl_max) != null) { w.push("level <= ?"); v.push(n(b.lvl_max)); }
      if (b.fac === "none") w.push("(fac = 0 OR fac IS NULL)");
      const stale = now - Math.max(1, n(b.stale_days) || 7) * 864e5;
      if (b.checked === "never") w.push("checked IS NULL");
      else if (b.checked === "stale") { w.push("(checked IS NULL OR checked < ?)"); v.push(stale); }
      else if (b.checked === "fresh") { w.push("checked >= ?"); v.push(stale); }
      if (VERD.includes(b.verdict) && b.verdict) { w.push("verdict = ?"); v.push(b.verdict); }
      if (b.uncontacted) { w.push("contacted IS NULL"); }                            // (0.2.9) never messaged by a leader
      if (!b.with_dnc) w.push("(dnc IS NULL OR dnc = 0)");                            // (0.2.10) never the don't-contact list
      const where = w.length ? " WHERE " + w.join(" AND ") : "";
      const order = {level: "level DESC", bs: "bs DESC", pct: "pct DESC", added: "added DESC"}[b.sort] || "added DESC";
      const lim = Math.min(500, Math.max(1, n(b.limit) || 100)), off = Math.max(0, n(b.offset) || 0);
      // (Nov 26 2026) the filtered total kept 5 minutes per filter (POOL_CNT) - it scanned the pool on every page
      const pk = where + "|" + JSON.stringify(v), pm = POOL_CNT.get(pk);
      const tot = pm && Date.now() - pm.at < 300e3 ? pm.v : await DB.prepare("SELECT COUNT(*) AS c FROM rc_pool" + where).bind(...v).first();
      if (!(pm && Date.now() - pm.at < 300e3)) { if (POOL_CNT.size > 50) POOL_CNT.clear(); POOL_CNT.set(pk, {at: Date.now(), v: tot}); }
      const {results} = await DB.prepare(`SELECT * FROM rc_pool${where} ORDER BY ${order} NULLS LAST, pid LIMIT ? OFFSET ?`).bind(...v, lim, off).all();
      return sxJson({ok: true, rows: (results || []).map(rcPoolRow), total: Number(tot && tot.c) || 0});
    }
    return sxJson({ok: false, error: "unknown"}, 400);
  }
  // ⚙ SETTINGS SYNC (HB Suite 0.2.1, Nov 14 2026, user: "Settings Backup, include an option to upload settings to the
  // Hub to share between devices"): one small JSON per member (their OWN pid only) - the Suite's layout / module /
  // display choices. The Suite never puts an API key (Torn or FFScouter) in it. {data} -> saved; get -> {data, updated}
  if (op === "prefs_get" || op === "prefs_put" || op === "prefs_delete") {
    if (!env.OC_DB) return sxJson({ok: false, error: "Hub storage isn't set up yet"}, 503);
    await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS sx_prefs (pid INTEGER PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL)").run();
    if (op === "prefs_get") {
      const r = await env.OC_DB.prepare("SELECT data, updated FROM sx_prefs WHERE pid = ?").bind(who.id).first();
      let d = null; try { d = r ? JSON.parse(r.data) : null; } catch (e) { d = null; }
      return sxJson({ok: true, data: d, updated: r ? Number(r.updated) : null});
    }
    if (op === "prefs_delete") { await env.OC_DB.prepare("DELETE FROM sx_prefs WHERE pid = ?").bind(who.id).run(); return sxJson({ok: true}); }
    const txt = JSON.stringify(b.data && typeof b.data === "object" ? b.data : {});
    if (txt.length > 20000) return sxJson({ok: false, error: "Those settings are too big to save."}, 400);
    if (/"(key|apikey|api_key|ffkey)"\s*:/i.test(txt)) return sxJson({ok: false, error: "Settings can't include an API key."}, 400);
    const now = Date.now();
    await env.OC_DB.prepare("INSERT INTO sx_prefs (pid, data, updated) VALUES (?, ?, ?) ON CONFLICT (pid) DO UPDATE SET data = excluded.data, updated = excluded.updated")
      .bind(who.id, txt, now).run();
    return sxJson({ok: true, updated: now});
  }
  // 📢 ANNOUNCEMENTS from the Suite's leaders' Announce tab (HB Suite 0.2.66) - see annDo
  if (op === "announce") {
    if (!who.leader) return leadersOnly();
    const out = await annDo(env, ctx, who, b || {});
    return sxJson(out, out.ok ? 200 : 400);
  }
  // 🛰 SCRIPT-FIRST CRIME FEED (HB Suite 0.2.69) - see ocFeedSx
  if (op === "oc_feed") return sxJson(await ocFeedSx(env, ctx, who, b || {}));
  // ↻ PER-TAB REFRESH (HB Suite 0.3.18) - see hubRefresh
  if (op === "refresh") return sxJson(await hubRefresh(env, ctx, who, b || {}));
  // 🔎 ENEMY SCOUT (HB Suite 0.3.16) - see scoutView (members; no Torn call here)
  if (op === "scout") return sxJson(await scoutView(env));
  // ⚖ TERMED WAR MODE (HB Suite 0.3.38) - see termedDo (members read; leaders set)
  if (op === "termed") return sxJson(await termedDo(env, ctx, who, b || {}));
  // 🚨 HIGH PRIORITY TARGETS (HB Suite 0.3.20) - see warPrio (members read; leaders write notes)
  if (op === "war_prio") return sxJson(await warPrio(env, who, b || {}));
  // ⚔ WAR ENEMY FEED (HB Suite 0.2.71) - see warFeedSx
  if (op === "war_feed") return sxJson(await warFeedSx(env, who, b || {}));
  // ⚔ WAR LIST FF / ESTIMATES (HB Suite 0.3.41) - see warFfView (members; no Torn or FFScouter call here)
  if (op === "war_ff") return sxJson(await warFfView(env, who));
  // ⚔ OTHER FACTIONS' WARS (HB Suite 0.3.52) - page sightings, shared reads, the Hub's staggered reads, estimates: see owroom.js
  if (op === "ow") {
    if (!env.OWROOM) return sxJson({ok: false, error: "not set up"});
    const r = await owStub(env).fetch("https://do/op", {method: "POST", body: JSON.stringify({who: {id: Number(who.id), name: String(who.name || "")}, b: b || {}})});
    return sxJson(await r.json().catch(() => ({ok: false})));
  }
  // 🛰 KEEP THE HUB UP TO DATE (Dec 11 2026) - is it on (set on the Hub's My data & sharing page only): see keypoolSx
  if (op === "keypool") return sxJson(await keypoolSx(env, who, b || {}));
  // 🧰 ARMORY MINIMUMS (HB Suite 0.2.78): leaders set the stock level each tracked item should stay above.
  // {min: {key: n}} - only known keys, whole numbers 0..1,000,000; a key left out keeps its value
  // 🧰 LOANS FROM THE ARMOURY PAGE (HB Suite 0.2.79) - loan staff; see loansSeen
  if (op === "loans_seen") { if (!(who.leader || who.loans)) return leadersOnly(); return sxJson(await loansSeen(env, who, b || {})); }
  // 🚫 FACTION LOAN IGNORE LIST from the Suite (Dec 7 2026) - leaders only: {add: {iid, name}} or {remove: name}
  if (op === "loan_ignore") {
    if (!who.leader) return leadersOnly();
    const cur = (await ocConfig(env, "prod")).loan_ignore || [], by = `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`;
    let next = cur.slice();
    if (b && b.add && String(b.add.name || "").trim()) next.push({iid: Number(b.add.iid) || null, name: String(b.add.name)});
    else if (b && b.remove) next = cur.filter(x => loanIgnKey(x && x.name) !== loanIgnKey(b.remove));
    else return sxJson({ok: false, error: "add or remove required"}, 400);
    return sxJson({ok: true, loan_ignore: await loanIgnSave(env, next, by)});
  }
  // 🧰 LOANS FROM A LEADER'S REFRESH (Nov 19 2026, user: "4. Yes, but share data with the HUB when it's outdated."):
  // Suite 0.2.89+ uses the Hub's loaned-utilities list when it's under 3 minutes old; only when it's older does it read
  // Torn itself (faction utilities, the leader's own key) and hand the rows here, so every loan staff member gets them
  // too. {rows: [{pid, iid, item}]} - current members only, whole-number ids, at most 400 rows; replaces the Hub's
  // list only when the Hub's own copy is older than this one.
  if (op === "loans_put") { if (!(who.leader || who.loans)) return leadersOnly(); return sxJson(await loansPut(env, who, b || {})); }
  if (op === "armory_now") { if (!who.leader) return leadersOnly(); return sxJson(await armoryNow(env)); }   // 🧰 read the armory now (HB Suite 0.2.80)
  if (op === "armory_catalog") { if (!who.leader) return leadersOnly(); return sxJson(Object.assign({ok: true, cats: ARM_CATS}, await armoryCatalog(env))); }   // ➕ (Suite 0.3.7)
  if (op === "armory_cfg") {
    if (!who.leader) return leadersOnly();
    // {min} (every Suite) + (Suite 0.3.7) {removed: [...], custom: [{id}]} = the whole list after the leader's edits.
    // Added items are looked up in the catalog (name + category come from Torn, not from the request).
    const cfg = await armoryCfg(env), inb = (b && b.min && typeof b.min === "object") ? b.min : {};
    if (Array.isArray(b && b.removed)) cfg.removed = [...new Set(b.removed.map(String).filter(k => k === "blood" || ARMORY_ITEMS.some(it => it.key === k)))];
    if (Array.isArray(b && b.custom)) {
      const cat = new Map(((await armoryCatalog(env)).items || []).map(x => [x[0], x]));
      const old = new Map(cfg.custom.map(c => [c.id, c]));
      cfg.custom = [...new Set(b.custom.map(c => Number(c && c.id)).filter(i => i > 0))].slice(0, 500)
        .map(i => cat.has(i) ? {id: i, name: cat.get(i)[1], cat: cat.get(i)[2]} : old.get(i)).filter(Boolean);
    }
    const items = armoryItems(cfg), cur = armoryMinsOf(cfg, items);
    items.forEach(it => { if (inb[it.key] != null && Number.isFinite(Number(inb[it.key]))) cur[it.key] = Math.max(0, Math.min(1000000, Math.round(Number(inb[it.key])))); });
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'armory:cfg', ?, ?, ?) ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
      .bind(Date.now(), JSON.stringify({min: cur, removed: cfg.removed, custom: cfg.custom}), `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`).run();
    // a newly added item: read the armory now so its stock shows straight away
    if (Array.isArray(b && b.custom)) { try { await armoryNow(env); } catch (e) { /* next run */ } }
    delete LIVE_MEMO.armory; delete LIVE_MEMO["armory:brief"];
    return sxJson(await armoryView(env));
  }
  // 💰 VAULT (Dec 10 2026, Suite 0.3.51) - members ask for money from their faction balance; leaders send it on Torn
  if (op === "vault") return sxJson(await vaultOp(env, who, b || {}));
  // 📣 NOTIFY CONTACT LOG from the Hub script (Nov 14 2026) - leaders; same shared log as OC Management's Notify tab
  if (op === "oc_contacted") {
    if (!who.leader) return leadersOnly();
    const e = b.entry && typeof b.entry === "object" ? b.entry : {};
    if (!(Number(e.pid) > 0)) return sxJson({ok: false, error: "pid required"}, 400);
    return sxJson({ok: true, contacted: await ocContactLog(env, "prod", e, `${who.name} [${who.id}]`)});
  }
  if (op === "gh") {
    if (!who.leader) return leadersOnly();
    const method = b.method === "PUT" ? "PUT" : "GET", path = String(b.path || "");
    const u = new URL("https://sx.local/" + path); if (b.ref) u.searchParams.set("ref", String(b.ref));
    const inner = new Request(u.toString(), {method, headers: method === "PUT" ? {"X-HB-Save": "1", "Content-Type": "application/json"} : {},
                                             body: method === "PUT" ? JSON.stringify(b.body || {}) : undefined});
    return sxPass(await ghProxy(env, inner, who, path));
  }
  return sxJson({ok: false, error: "unknown op"}, 400);
}

// =====================================================================================================
// SCRIPT SHARING (Nov 11 2026, user: "Allow users to share their same data from the hub, but via the script. This is
// only updated when the script is active and their key is only saved locally to their device, which some users might
// find safer than uploading to the Hub.") - the same three things as My data & sharing, but the Hub never gets a key:
// the member's Heart Breakers Hub script reads Torn with its own key and sends only the readings.
//   battle stats / work stats: "off" | "leaders" | "faction" - read by the script ONCE A DAY (the first time it runs
//                               after 00:00 TCT - user's choice), sent with op "share_push" {bs: [day, str, def, spd, dex],
//                               ws: [day, man, int, end]}; kept as a daily series (SX_SHARE_DAYS) like data/optin_stats.json
//   OC pass rates / chain timer (added Nov 11 2026, user: "share the same stats from the hub script as is allowed from
//                               the HUB site"):
//     oc: the script reads ITS OWN v2 user/organizedcrimes only when the Hub has found a NEW crime (share_ping gives
//         oc_tag = the Hub's crime list signature; a changed tag = read once) - the Hub's rule for stored keys - and
//         sends [[crime, role label, rate], ...] -> oc_cpr (same rows as the OC Optimizer / Hub-key sharing).
//     cw: (REMOVED Dec 10 2026 - the Hub reads the chain itself at least every 10 s) was: during a live chain the
//         script read v2 faction/chain with its own key and sent the reading to the Chain Watch room.
//   war readiness:             true / false - read by the script ONLY WHILE A LEADER WATCHES (user's choice): the script
//                               asks every 2 min (op "share_ping" -> {want_ready}); want_ready = a leader opened War
//                               Readiness (site page or the script's Ready tab) in the last SX_WATCH_MS; then it reads
//                               and sends every minute (op "share_push" {rd: {...}}).
// Storage: D1 sx_share (one row per member; everything off = row deleted). Used by:
//   - War Readiness (readiness() merges script readings - newest of Hub-key / script reading per member)
//   - the site build: GET /sx/export (header X-HB-Export = sha256(MEMBER_DIR|LEADER_DIR|hb-sx-export) - only the update
//     workflow has those) -> generate.py merges the stats into db/private.json, db/optin_shared.json and Member stats
//   - "View my shared data" (out.script)
// =====================================================================================================
const SX_SHARE_DAYS = 400;                 // daily stats kept (same as the Hub's OPTIN_KEEP_DAYS)
const SX_WATCH_MS = 150000;                // a leader opened War Readiness this recently -> scripts send readiness
const SX_READY_MAX_MS = 10 * 60000;        // script readiness readings older than this aren't shown
let SX_SHARE_READY = false, SX_WATCH_WRITTEN = 0;
const SX_LEVELS = ["off", "leaders", "faction"];
async function sxShareTable(env) {
  if (SX_SHARE_READY || !env.OC_DB) return;
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS sx_share (pid INTEGER PRIMARY KEY, name TEXT, bs TEXT NOT NULL DEFAULT 'off', " +
    "ws TEXT NOT NULL DEFAULT 'off', ready INTEGER NOT NULL DEFAULT 0, bs_s TEXT, ws_s TEXT, rd TEXT, rd_at INTEGER, since INTEGER, updated INTEGER)").run();
  // oc / cw columns (added after the table first existed) - "duplicate column" errors are fine
  await env.OC_DB.prepare("ALTER TABLE sx_share ADD COLUMN oc INTEGER NOT NULL DEFAULT 0").run().catch(() => {});
  await env.OC_DB.prepare("ALTER TABLE sx_share ADD COLUMN cw INTEGER NOT NULL DEFAULT 0").run().catch(() => {});
  // SUITE VERSIONS (Nov 17 2026, user: 'Members who are "Sharing CPR Rates" should show their version number of the
  // script.'): sx_ver (pid, ver, pda, at) - the version each member's Suite reported with its 2-minute share_ping
  // (HB Suite 0.2.77+ sends {v, pda}). Its own table so a version never creates a sharing-settings row. Written only
  // when the version changed or the row is over a day old. Read by the leaders' sharing lists (ocPlanObj `sharing[].ver`,
  // /l/oc/config.json `vers`).
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS sx_ver (pid INTEGER PRIMARY KEY, ver TEXT, pda INTEGER NOT NULL DEFAULT 0, at INTEGER)").run();
  SX_SHARE_READY = true;
}
// {pid: {ver, pda, at}} - the Suite version each member last reported (sx_ver); {} when there's none / no table yet
async function sxVers(env) {
  try { await sxShareTable(env);
    const out = {};
    ((await env.OC_DB.prepare("SELECT pid, ver, pda, at FROM sx_ver").all()).results || []).forEach(r => { out[String(r.pid)] = {ver: r.ver, pda: !!r.pda, at: Number(r.at) || 0}; });
    return out;
  } catch (e) { return {}; }
}
async function sxShareRow(env, pid) {
  await sxShareTable(env);
  return env.OC_DB.prepare("SELECT * FROM sx_share WHERE pid = ?").bind(Number(pid)).first();
}
const sxJ = (t, d) => { try { return t ? JSON.parse(t) : d; } catch (e) { return d; } };
// a leader is looking at War Readiness (site page / script Ready tab): remembered in D1 so every Worker sees it
async function sxReadyWatched(env) {
  if (!env.OC_DB || Date.now() - SX_WATCH_WRITTEN < 30000) return;
  SX_WATCH_WRITTEN = Date.now();
  CFG_MEMO.clear();   // (Nov 27 2026) settings memo
  await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('all', 'sx_ready_watch', '1', ?, 'hub') " +
    "ON CONFLICT (env, k) DO UPDATE SET ts = excluded.ts").bind(Date.now()).run().catch(() => {});
}
async function sxShareOp(env, who, op, b) {
  if (!env.OC_DB) return sxJson({ok: false, error: "Hub storage isn't set up yet"}, 503);
  const pid = Number(who.id), now = Date.now();
  let row = await sxShareRow(env, pid);
  // CPR SHARING IS ON BY DEFAULT (Nov 15 2026, user: "Run all 3 fixes ... Switch all sharing an API key to 'On' for CPR
  // rates."): the old OC Optimizer shared pass rates automatically; the Suite asked first, so members who never opened
  // the sharing settings stopped updating. Now a member with no saved choice counts as OC pass rates ON (stats stay
  // off), and a member who turns it off keeps a row saying so (the row is no longer deleted when everything is off).
  const settings = r => ({bs: r ? r.bs : "off", ws: r ? r.ws : "off", ready: !!(r && r.ready), oc: r ? !!r.oc : true});   // (Dec 10 2026) no cw
  if (op === "share_get") {
    const bs = sxJ(row && row.bs_s, []), ws = sxJ(row && row.ws_s, []);
    return sxJson({ok: true, settings: settings(row), since: row ? row.since : null,
                   last: {bs: bs.length ? bs[bs.length - 1][0] : null, ws: ws.length ? ws[ws.length - 1][0] : null, rd_at: row ? row.rd_at : null}});
  }
  if (op === "share_set") {
    const lv = v => SX_LEVELS.includes(v) ? v : "off";
    const bs = lv(b.bs), ws = lv(b.ws), ready = b.ready ? 1 : 0, oc = b.oc ? 1 : 0, cw = 0;   // (Dec 10 2026) chain timer removed
    // OC pass rates turned off here: their shared rates go too - unless they still share them with a Hub key
    if (row && row.oc && !oc) {
      const {data} = await readOptin(env, false).catch(() => ({data: {members: {}}}));
      if (!((data.members || {})[String(pid)] || {}).oc) await ocCprDrop(env, String(pid)).catch(() => {});
    }
    // (everything off used to delete the row - it's kept now, so "OC pass rates off" stays the member's saved choice;
    //  the upsert below clears the readings of every part that's off)
    await env.OC_DB.prepare("INSERT INTO sx_share (pid, name, bs, ws, ready, oc, cw, since, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT (pid) DO UPDATE SET name = excluded.name, bs = excluded.bs, ws = excluded.ws, ready = excluded.ready, oc = excluded.oc, cw = excluded.cw, updated = excluded.updated, " +
      // a part turned off: its readings go too
      "bs_s = CASE WHEN excluded.bs = 'off' THEN NULL ELSE sx_share.bs_s END, ws_s = CASE WHEN excluded.ws = 'off' THEN NULL ELSE sx_share.ws_s END, " +
      "rd = CASE WHEN excluded.ready = 0 THEN NULL ELSE sx_share.rd END, rd_at = CASE WHEN excluded.ready = 0 THEN NULL ELSE sx_share.rd_at END")
      .bind(pid, who.name, bs, ws, ready, oc, cw, now, now).run();
    return sxJson({ok: true, settings: {bs, ws, ready: !!ready, oc: !!oc}});
  }
  if (op === "share_ping") {
    const out = {ok: true, settings: settings(row), want_ready: false, want_chain: false, oc_tag: null};
    if (typeof b.v === "string" && /^\d{1,3}\.\d{1,3}\.\d{1,4}$/.test(b.v))            // the Suite's version (see sx_ver)
      await env.OC_DB.prepare("INSERT INTO sx_ver (pid, ver, pda, at) VALUES (?, ?, ?, ?) ON CONFLICT (pid) DO UPDATE SET ver = excluded.ver, pda = excluded.pda, at = excluded.at " +
        "WHERE sx_ver.ver IS NOT excluded.ver OR sx_ver.pda IS NOT excluded.pda OR sx_ver.at < excluded.at - 86400000").bind(pid, b.v, b.pda ? 1 : 0, now).run().catch(() => {});
    if (row && row.ready) {
      const w = await env.OC_DB.prepare("SELECT ts FROM oc_config WHERE env = 'all' AND k = 'sx_ready_watch'").first().catch(() => null);
      out.want_ready = !!(w && now - Number(w.ts) < SX_WATCH_MS);
    }
    if (row ? row.oc : true) {               // the Hub's crime list signature - changes when it finds a NEW crime
      const st = ((await ocSnapGet(env, "hub", "oc-optin").catch(() => null)) || {data: {}}).data || {};
      const seen = (Array.isArray(st.seen) ? st.seen : []).map(Number).filter(Boolean);
      out.oc_tag = seen.length ? Math.max(...seen) + ":" + seen.length : "none";
      // + SEAT OPENED (see ocOptinPull): a free member's tag also changes when a seat opens anywhere
      if (Array.isArray(st.seated) && !st.seated.includes(pid)) out.oc_tag += ":o" + (Number(st.opened) || 0);
    }
    if (row ? row.oc : true) {               // 🛰 nobody's script is feeding the crimes right now (see ocFeedSx)
      const ls = await env.OC_DB.prepare("SELECT as_of FROM oc_snap WHERE env = 'hub' AND ds = 'feed:lease'").first().catch(() => null);
      out.feed_free = !(ls && now - Number(ls.as_of) < OC_FEED_LEASE_MS);
    }
    // (want_chain - the chain timer sharing - removed Dec 10 2026: the Hub reads the chain itself every 10 s)
    // ONE SYNC CALL (Nov 19 2026, user picked "7. Yes" - "combine the check-in, your OC check and alert badges into one
    // call every 2 minutes"): Suite 0.2.89+ sends sync: 1 and gets, in this same answer,
    //   myoc      exactly what op live "myoc" returns (the 📌 OC tile, the crime-changed check) - so the Suite no longer
    //             asks for it separately every 1-3 minutes
    //   alerts_v  leaders: a short signature of the leaders' alert list (ocSpawnAlerts, worked out at most once a
    //             minute for everyone) - the Suite re-reads the full list only when it changes
    if (b.sync) {
      try { out.myoc = await ocMine(env, pid); } catch (e) { /* the Suite asks live "myoc" itself */ }
      if (who.leader) try { out.alerts_v = await alertsSig(env); } catch (e) { /* no badge hint this time */ }
    }
    return sxJson(out);
  }
  // share_push: only the parts this member turned on; numbers only
  if (!row) {                                // no saved choice yet: OC pass rates on (the default), stats off
    await env.OC_DB.prepare("INSERT INTO sx_share (pid, name, bs, ws, ready, oc, cw, since, updated) VALUES (?, ?, 'off', 'off', 0, 1, 0, ?, ?) ON CONFLICT (pid) DO NOTHING")
      .bind(pid, who.name, now, now).run();
    row = await sxShareRow(env, pid);
    if (!row) return sxJson({ok: false, error: "Sharing from the script is off."}, 400);
  }
  const day = new Date(now).toISOString().slice(0, 10);
  const cutoff = new Date(now - SX_SHARE_DAYS * 864e5).toISOString().slice(0, 10);
  const nums = (a, n) => Array.isArray(a) && a.length === n ? a.map(x => Math.max(0, Math.round(Number(x) || 0))) : null;
  const sets = [], vals = [];
  const series = (old, vals_) => sxJ(old, []).filter(x => x[0] !== day && x[0] >= cutoff).concat([[day].concat(vals_)]);
  if (row.bs !== "off" && b.bs) { const v = nums(b.bs.slice(1), 4); if (v) { sets.push("bs_s = ?"); vals.push(JSON.stringify(series(row.bs_s, v))); } }
  if (row.ws !== "off" && b.ws) { const v = nums(b.ws.slice(1), 3); if (v) { sets.push("ws_s = ?"); vals.push(JSON.stringify(series(row.ws_s, v))); } }
  if (row.ready && b.rd && typeof b.rd === "object") {
    const bar = x => x && typeof x === "object" ? {cur: num0(x.cur), max: num0(x.max), full: num0(x.full)} : null;
    const cd = b.rd.cd || {}, st = b.rd.status || {};
    const rd = {energy: bar(b.rd.energy), nerve: bar(b.rd.nerve), happy: bar(b.rd.happy), life: bar(b.rd.life),
                cd: {drug: num0(cd.drug), booster: num0(cd.booster), medical: num0(cd.medical)},
                refill: b.rd.refill == null ? null : !!b.rd.refill,
                status: {state: String(st.state || "").slice(0, 20), desc: String(st.desc || "").slice(0, 120), until: num0(st.until)},
                last: num0(b.rd.last)};
    sets.push("rd = ?", "rd_at = ?"); vals.push(JSON.stringify(rd), now);
  }
  let extra = 0;
  if (row.oc && Array.isArray(b.oc)) {
    const roles = {};
    b.oc.slice(0, 200).forEach(x => { if (Array.isArray(x) && x.length === 3 && Number.isFinite(Number(x[2])))
      roles[ocFb(x[0]) + "|" + ocFb(ocBaseRole(x[1]))] = Math.max(0, Math.min(100, Math.round(Number(x[2])))); });
    if (Object.keys(roles).length) { await ocStoreRates(env, pid, who.name, roles, "script"); extra++; }
    // CHECKED JUST NOW (Nov 15 2026, user: "Why are their CPR rates not updating?" - the list's time only moved when a
    // rate CHANGED): every check from the script moves the member's time on, changed or not (also when Torn showed
    // them no open role this time), so "x ago" = when their script last checked
    await env.OC_DB.prepare("UPDATE oc_cpr SET ts = ? WHERE env = 'prod' AND faction_id = ? AND player_id = ?").bind(now, Number(env.FACTION_ID), pid).run().catch(() => {});
    CPR_PAGE.clear();                                          // (fix 4) "last shared" moved on
    extra++;
  }
  // (b.chain - chain readings from the chain timer sharing - removed Dec 10 2026)
  if (!sets.length) return sxJson({ok: true, saved: extra});
  await env.OC_DB.prepare(`UPDATE sx_share SET ${sets.join(", ")}, name = ? WHERE pid = ?`).bind(...vals, who.name, pid).run();
  return sxJson({ok: true, saved: sets.length});
}
function num0(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : 0; }
// script readiness rows for War Readiness (fresh readings of current members who share readiness)
async function sxReadyRows(env, members) {
  if (!env.OC_DB) return [];
  await sxShareTable(env).catch(() => {});
  const rows = (await env.OC_DB.prepare("SELECT pid, name, rd, rd_at FROM sx_share WHERE ready = 1 AND rd_at > ?")
    .bind(Date.now() - SX_READY_MAX_MS).all().catch(() => ({results: []}))).results || [];
  return rows.filter(r => !members || members.has(Number(r.pid))).map(r => {
    const m = (members && members.get(Number(r.pid))) || {};
    return Object.assign({id: Number(r.pid), name: m.name || r.name, position: m.position, via: "script", at: Math.floor(Number(r.rd_at) / 1000)}, sxJ(r.rd, {}));
  });
}
// GET /sx/export (the update workflow only) -> {members: {pid: {bs: {share, s}, ws: {share, s}, ready}}} - numbers only
async function sxExport(env, req) {
  const want = [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${env.MEMBER_DIR}|${env.LEADER_DIR}|hb-sx-export`)))]
    .map(x => x.toString(16).padStart(2, "0")).join("");
  if (!env.MEMBER_DIR || req.headers.get("X-HB-Export") !== want) return new Response("Not found", {status: 404});
  // ?oc=1 (Nov 16 2026, API usage review): the site's 15-minute crime check takes the open crimes + members' live
  // status from here (the Hub's / feeder's newest reading) instead of asking Torn again - {crimes, crimes_at, members,
  // members_at} (ms). The site falls back to its own calls when either is older than a few minutes.
  // ?oc=completed -> {crimes: the newest 100 completed crimes as Torn gave them (the Hub's own key, every 3 min), at}
  // ?oc=prices    -> {prices: {item id: {name, price}} (the Hub's daily item prices), at}
  // Both for the site build (generate.py hub_export), which falls back to its own Torn calls when they're stale.
  { const what = new URL(req.url).searchParams.get("oc");
    if (what === "completed" || what === "prices") {
      const r = env.OC_DB ? await (what === "completed" ? ocSnapGet(env, "hub", "completed:raw") : ocSnapGet(env, "prod", "prices")).catch(() => null) : null;
      return Response.json(what === "completed" ? {crimes: (r && r.data) || null, at: (r && r.as_of) || 0} : {prices: (r && r.data) || null, at: (r && r.as_of) || 0},
                           {headers: {"Cache-Control": "no-store"}});
    } }
  if (new URL(req.url).searchParams.get("oc") === "1") {
    const [c, m, ww] = env.OC_DB ? await Promise.all([ocSnapGet(env, "prod", "crimes").catch(() => null), ocSnapGet(env, "hub", "members:live").catch(() => null),
      ocSnapGet(env, "hub", "war-win").catch(() => null)]) : [null, null, null];
    // + war_windows (⚔ Nov 29 2026): the ranked wars the crime check ignores delays for
    return Response.json({crimes: (c && c.data) || null, crimes_at: (c && c.as_of) || 0, members: (m && m.data) || null, members_at: (m && m.as_of) || 0,
                          war_windows: ww && Array.isArray(ww.data) ? ww.data : null},
                         {headers: {"Cache-Control": "no-store"}});
  }
  const out = {members: {}};
  if (env.OC_DB) {
    await sxShareTable(env).catch(() => {});
    const rows = (await env.OC_DB.prepare("SELECT pid, bs, ws, ready, oc, bs_s, ws_s, since FROM sx_share").all().catch(() => ({results: []}))).results || [];
    rows.forEach(r => {
      const x = {ready: !!r.ready, since: r.since};
      if (r.bs !== "off") x.bs = {share: r.bs, s: sxJ(r.bs_s, [])};
      if (r.ws !== "off") x.ws = {share: r.ws, s: sxJ(r.ws_s, [])};
      out.members[String(r.pid)] = x;
    });
    // SHARING SOURCES for leaders (db/private.json optin.via): everyone sharing anything, any way
    try {
      const {data} = await readOptin(env, false);
      const ocopt = await shareSrcOcopt(env);
      const sxBy = Object.fromEntries(rows.map(r => [String(r.pid), {bs: r.bs, ws: r.ws, ready: !!r.ready, oc: !!r.oc}]));
      const ids = new Set(Object.keys(data.members || {}).concat(Object.keys(sxBy), Object.keys(ocopt)));
      out.via = {};
      ids.forEach(i => { out.via[i] = shareVia((data.members || {})[i], sxBy[i], ocopt[i]).via; });
    } catch (e) { /* leave via out */ }
    // the scripts directory's install links - the site build reads Greasy Fork for them (Greasy Fork blocks Workers)
    const sc = (await env.OC_DB.prepare("SELECT install_url FROM hub_script").all().catch(() => ({results: []}))).results || [];
    out.scripts = sc.map(r => r.install_url).filter(Boolean);
    // ⛓ CHAIN WATCH SHIFTS (Nov 30 2026) for the reliability rating's Chain Watch bonus: every shift that ended in the
    // last 90 days with the time the member spent in the queue during it (cw_att, written by the ChainRoom). The site
    // build gives +3 per 1,000+ chain where the member KEPT a shift (in the queue >= half of it) - never negative.
    try {
      const nowS = Math.floor(Date.now() / 1000);
      const cr = (await env.OC_DB.prepare("SELECT s.pid, s.start_at, s.end_at, a.in_queue_s FROM cw_shift s LEFT JOIN cw_att a ON a.shift_id = s.id " +
        "WHERE s.end_at <= ? AND s.end_at > ?").bind(nowS, nowS - 90 * 86400).all()).results || [];
      out.cw_shifts = cr.map(r => [Number(r.pid), Number(r.start_at), Number(r.end_at), Number(r.in_queue_s) || 0]);
    } catch (e) { out.cw_shifts = null; }   // cw_att not there yet
  }
  return Response.json(out, {headers: {"Cache-Control": "no-store"}});
}
// what the member shares from the script, for "View my shared data"
async function sxShareOwn(env, id) {
  const r = await sxShareRow(env, id).catch(() => null);
  if (!r) return null;
  return {bs: r.bs, ws: r.ws, ready: !!r.ready, oc: !!r.oc, since: r.since, stats: {bs: sxJ(r.bs_s, []), ws: sxJ(r.ws_s, [])},
          rd: r.rd ? Object.assign({at: Math.floor(Number(r.rd_at) / 1000)}, sxJ(r.rd, {})) : null};
}

// =====================================================================================================
// SHARING SOURCES (Nov 11 2026, user: "I want to be able to differentiate which method they're using to share their
// stats. If they're using the HUB Site, HUB Script, OC Script, etc. This can be shown in their 'My stored data' and
// also visible to leadership"). Each shared thing -> the ways it's being shared:
//   "site"   = Hub site, My data & sharing (a key stored on the Hub)            - from data/optin.json
//   "script" = the Heart Breakers Hub script (key stays on the device)          - from D1 sx_share
//   "ocopt"  = the OC Optimizer script (OC pass rates it publishes, /oc/cpr)   - from D1 share_src
// share_src (pid, kind, src, ts) records who WROTE OC pass rates and when (any source; the OC Optimizer has no
// setting to read, so its rates are the only record). Shown: View my shared data (via + who sees it) and to leaders
// (generate.py puts optin.via into db/private.json: Member stats, the Hub script).
// =====================================================================================================
const SHARE_SRC_DAYS = 60;                 // an OC Optimizer share counts as "sharing" for this long after its last write
const SHARE_SRC_NAMES = {site: "Hub site", script: "Hub script", ocopt: "OC Optimizer script"};
let SHARE_SRC_READY = false;
async function shareSrcTable(env) {
  if (SHARE_SRC_READY || !env.OC_DB) return;
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS share_src (pid INTEGER NOT NULL, kind TEXT NOT NULL, src TEXT NOT NULL, ts INTEGER NOT NULL, " +
                          "PRIMARY KEY (pid, kind, src))").run();
  SHARE_SRC_READY = true;
}
async function shareSrcMark(env, pid, kind, src) {
  if (!env.OC_DB) return;
  await shareSrcTable(env);
  await env.OC_DB.prepare("INSERT INTO share_src (pid, kind, src, ts) VALUES (?, ?, ?, ?) ON CONFLICT (pid, kind, src) DO UPDATE SET ts = excluded.ts")
    .bind(Number(pid), kind, src, Date.now()).run();
}
// recent OC Optimizer shares -> {pid: ts}
async function shareSrcOcopt(env) {
  if (!env.OC_DB) return {};
  await shareSrcTable(env).catch(() => {});
  const rows = (await env.OC_DB.prepare("SELECT pid, ts FROM share_src WHERE kind = 'oc' AND src = 'ocopt' AND ts > ?")
    .bind(Date.now() - SHARE_SRC_DAYS * 864e5).all().catch(() => ({results: []}))).results || [];
  return Object.fromEntries(rows.map(r => [String(r.pid), Number(r.ts)]));
}
// one member: {via: {bs: [...], ws, ready, oc}, level: {bs, ws}} (Dec 10 2026: cw - the chain timer - removed) from their Hub opt-in (e), script sharing (x) and
// a recent OC Optimizer share (ocTs)
function shareVia(e, x, ocTs) {
  const lv = ["off", "leaders", "faction"], wide = (a, b) => lv[Math.max(lv.indexOf(a || "off"), lv.indexOf(b || "off"))];
  const on = v => v && v !== "off";
  const via = {bs: [], ws: [], ready: [], oc: []};
  if (e) { if (on(e.bs)) via.bs.push("site"); if (on(e.ws)) via.ws.push("site"); if (e.ready) via.ready.push("site"); if (e.oc) via.oc.push("site"); }
  if (x) { if (on(x.bs)) via.bs.push("script"); if (on(x.ws)) via.ws.push("script"); if (x.ready) via.ready.push("script"); if (x.oc) via.oc.push("script"); }
  if (ocTs) via.oc.push("ocopt");
  return {via, level: {bs: wide(e && e.bs, x && x.bs), ws: wide(e && e.ws, x && x.ws)}};
}

// ---------- a member's own private figures ----------
// db/private.json (leaders' folder, written by generate.py): {members: {"<id>": {...reliability, xanax...}}}.
// Members may only see THEIR entry; leaders read the whole file from /l/db/private.json.
async function mine(env, who) {
  const r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(env.LEADER_DIR)}/db/private.json`));
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  return Response.json(Object.assign({id: who.id}, (j.members || {})[String(who.id)] || {},
                                     {averages: j.averages || {}, weights: j.weights || null, rules: j.rules || null}),
                       {headers: {"Cache-Control": "no-store"}});
}
async function dispatch(env, wf, inputs) {
  if (!env.GH_DISPATCH) { console.log("GH_DISPATCH secret missing"); return; }
  const r = await fetch(`https://api.github.com/repos/${CODE_REPO}/actions/workflows/${wf}/dispatches`, {
    method: "POST", body: JSON.stringify({ref: "main", inputs}),
    headers: {Authorization: "Bearer " + env.GH_DISPATCH, Accept: "application/vnd.github+json",
              "User-Agent": "hb-gate", "Content-Type": "application/json"}});
  console.log(`dispatch ${wf}: ${r.status}`);
}



// =====================================================================================================
// OPT-IN STATS (members' own Limited key) - battle stats, work stats, war readiness. Everything is opt-in.
//   GET    /m/optin.json      the signed-in member's own settings (never the key)
//   PUT    /m/optin           {bs, ws, ready, oc, hub} - bs / ws: "off" | "leaders" | "faction"; the rest true / false.
//                             (Dec 14 2026) no key here: the key is the Limited one stored at sign-in (doLogin). Every
//                             entry also has tos = the terms version agreed (📜 TORN API TERMS). Everything off keeps the key.
//   DELETE /m/optin           delete my key and settings (their stats are removed by the next update)
//   GET    /l/readiness.json  leaders: live war readiness (energy, happy, cooldowns, refill, status) for every
//                             member who turned "war readiness" on - read from Torn with THEIR key, ~1 min cache
// Storage: data/optin.json in the private data repo {v, members: {id: {k, bs, ws, ready, since, updated}}}.
//   k = the key encrypted with AES-256-GCM (base64url of iv + ciphertext): the encryption key is
//   sha256(MEMBER_DIR|LEADER_DIR|hb-optin) - the same secrets the update workflow has, so it can read the stats.
//   The plain key is never stored, logged or sent to a browser.
// Deleted automatically (generate.py optin_update): when the member leaves the faction or Torn says the key is
// gone (deleted / account deleted) - and whenever the member deletes it here.
// =====================================================================================================
const OPTIN_PATH = "data/optin.json";
const SHARE = ["off", "leaders", "faction"];
async function optinKey(env) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(`${env.MEMBER_DIR}|${env.LEADER_DIR}|hb-optin`));
  return crypto.subtle.importKey("raw", raw, {name: "AES-GCM"}, false, ["encrypt", "decrypt"]);
}
async function sealKey(env, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name: "AES-GCM", iv}, await optinKey(env), enc.encode(key));
  const all = new Uint8Array(12 + ct.byteLength); all.set(iv, 0); all.set(new Uint8Array(ct), 12);
  return b64u(all);
}
async function openKey(env, sealed) {
  const all = unb64u(sealed);
  const pt = await crypto.subtle.decrypt({name: "AES-GCM", iv: all.slice(0, 12)}, await optinKey(env), all.slice(12));
  return new TextDecoder().decode(pt);
}
function ghHeaders(env) {
  return {Authorization: "Bearer " + (env.GH_SAVE || env.GH_DISPATCH), Accept: "application/vnd.github+json",
          "User-Agent": "hb-gate", "Content-Type": "application/json"};
}
// read data/optin.json -> {data, sha}; cached in memory a short while for the readiness page
let OPTIN_CACHE = {t: 0, v: null};
async function readOptin(env, fresh) {
  if (!fresh && OPTIN_CACHE.v && Date.now() - OPTIN_CACHE.t < 60e3) return OPTIN_CACHE.v;
  const r = await fetch(`https://api.github.com/repos/${DATA_REPO}/contents/${OPTIN_PATH}?ref=main`, {headers: ghHeaders(env)});
  let v = {data: {v: 1, members: {}}, sha: undefined};
  if (r.ok) {
    const j = await r.json();
    try { v = {data: JSON.parse(new TextDecoder().decode(unb64u(j.content.replace(/\n/g, "").replace(/\+/g, "-").replace(/\//g, "_")))), sha: j.sha}; }
    catch (e) { v = {data: {v: 1, members: {}}, sha: j.sha}; }
  } else if (r.status !== 404) throw new Error("couldn't read the opt-in list (" + r.status + ")");
  v.data.members = v.data.members || {};
  OPTIN_CACHE = {t: Date.now(), v};
  return v;
}
// change one member's entry (fn(entry) -> new entry or null = delete) - retried when the file changed meanwhile
// (fn may also be {whole: data => {...}} to change the file itself - LEADERBOARD OPT-OUT's lb_hidden list)
async function writeOptin(env, id, fn, msg) {
  for (let i = 0; i < 3; i++) {
    const {data, sha} = await readOptin(env, true);
    if (fn && fn.whole) fn.whole(data);
    else { const nv = fn(data.members[id] || null);
      if (nv) data.members[id] = nv; else delete data.members[id]; }
    const body = JSON.stringify(data, null, 1) + "\n";
    const r = await fetch(`https://api.github.com/repos/${DATA_REPO}/contents/${OPTIN_PATH}`, {method: "PUT", headers: ghHeaders(env),
      // (Nov 23 2026, user: "1. Yes") [bot] = the data repo's notify workflow doesn't rebuild the site for an opt-in
      // change; the next scheduled full run picks it up
      body: JSON.stringify({message: /\[bot\]/.test(msg) ? msg : msg + " [bot]", sha, branch: "main", content: btoa(unescape(encodeURIComponent(body)))})});
    if (r.ok) { OPTIN_CACHE = {t: 0, v: null}; return true; }
    if (r.status !== 409 && r.status !== 422) throw new Error("save failed (" + r.status + ")");
  }
  throw new Error("save failed - try again");
}
// Torn v1 user call with a member's key (the key goes in the URL for v1 - never logged)
async function tornUser(key, selections) {
  const r = await fetch(`https://api.torn.com/user/?selections=${selections}&key=${encodeURIComponent(key)}&comment=${encodeURIComponent(API_COMMENT)}`);
  return r.json();
}
const publicEntry = e => e ? {opted: true, key: !!e.k, tos: tosOk(e.tos, TOS_V), bs: e.bs, ws: e.ws, ready: !!e.ready, oc: !!e.oc, hub: !!e.hub, since: e.since, updated: e.updated} : {opted: false, key: false};   // (Dec 10 2026) no cw · (Dec 11) + hub · (Dec 14) + key / tos
// =====================================================================================================
// 🛰 KEEP THE HUB UP TO DATE (Dec 11 2026). User: "B, with C. Opt in keys should be on the sharing page and should inform
// users that it's used for keeping the HUB up to date with data." -> then: "Do not add sending a key through the Suite. The
// Hub Opt-In key should only be located on the HUB site and stored encrypted. You can link users to this page, but do not
// input the key on Suite and send to the HUB." So the switch lives on the Hub's My data & sharing page (optinRoute PUT
// {hub: true}) and uses the SAME stored key as the other opt-ins (data/optin.json, AES-256-GCM sealed, never logged or
// sent to a browser). The Suite only asks whether it's on (op "keypool" get) and links to that page.
// Used ONLY by the Hub's background reads (today: other factions' wars, owroom.js), at a small capped rate.
// =====================================================================================================
async function keypoolSx(env, who, b) {
  if (!env.GH_DISPATCH && !env.GH_SAVE) return {ok: false, error: "Saving isn't set up on the Hub."};
  try { const {data} = await readOptin(env, true); const e = data.members[String(Number(who.id))];
    return {ok: true, on: !!(e && e.hub), since: e && e.hub ? e.hub_since || null : null}; }
  catch (e) { return {ok: false, error: e.message || "Something went wrong"}; }
}
// (Suite 0.3.52) every 3 minutes: the opt-in keys (decrypted, memory only) to the other-wars room - see owroom.js "C"
const owStub = env => env.OWROOM.get(env.OWROOM.idFromName("ow"));
async function owKeysPush(env) {
  if (!env.OWROOM || (!env.GH_DISPATCH && !env.GH_SAVE)) return;
  try {
    const {data} = await readOptin(env, false), keys = [];
    for (const e of Object.values(data.members || {})) if (e && e.hub && e.k) { try { keys.push(await openKey(env, e.k)); } catch (x) { /* unreadable: skipped */ } }
    await owStub(env).fetch("https://do/keys", {method: "POST", body: JSON.stringify({keys})});
  } catch (e) { /* next run */ }
}
// CHAIN TIMER OPT-IN - REMOVED Dec 10 2026 (user: "Remove the hubs chain timer opt in. Shouldn't be necessary. We can make
// a global opt in option later for all opt in settings to alleviate the Hub API when needed."). Chain Watch now reads
// faction/chain with the Hub's own key at least every 10 s, always (chainroom.js CHAIN_FLOOR_MS), so members' stored
// keys are no longer used for the chain. cwOptinRetire clears the old flags: "cw" comes off every opt-in entry, and an
// entry whose ONLY setting was the chain timer is deleted with its stored key (nothing else used it). The Suite's own
// "cw" sharing setting (sx_share.cw) goes the same way. Runs every 15 minutes; does nothing once no flags are left.
async function cwOptinRetire(env) {
  try {
    const {data} = await readOptin(env, false);
    if (Object.values(data.members || {}).some(e => e && e.cw)) {
      await writeOptin(env, null, {whole: d => {
        Object.keys(d.members || {}).forEach(i => { const e = d.members[i]; if (!e || !e.cw) return;
          delete e.cw;
          if ((e.bs || "off") === "off" && (e.ws || "off") === "off" && !e.ready && !e.oc) delete d.members[i]; });
      }}, "Chain timer opt-in retired");
    }
  } catch (e) { /* next run */ }
  if (env.OC_DB) await env.OC_DB.prepare("UPDATE sx_share SET cw = 0 WHERE cw = 1").run().catch(() => {});
}
// (Dec 10 2026) every 3 minutes: make sure the Chain Watch room's always-on read loop is running (chainroom.js /wake)
async function cwWake(env) {
  try { if (env.CHAINROOM) await cwStub(env).fetch("https://do/wake", {method: "POST"}); } catch (e) { /* next run */ }
}
// OC PASS RATES WITH THE STORED KEY (Nov 2026, My data & sharing "🕵️ OC pass rates"): the member's opt-in key
// (the same encrypted key as their stats) reads THEIR checkpoint pass rates - v2 user/organizedcrimes: only the open
// roles of recruiting crimes carry the key owner's rate - into oc_cpr (prod), exactly like the OC Optimizer script's
// shares, so OC Management's Team Builder and the script's role suggestions use them.
//   WHEN (Nov 2026, the user's rule): only when the Hub's 3-minute crimes read finds a NEW crime (an id it hasn't
//   seen) - then every opted-in member is read once (at most OC_OPTIN_PER_RUN a run, the rest on the next runs).
//   Plus once straight away when a member turns it on (optinRoute). Turned off / deleted -> their row removed.
//   MERGE: rates read are written over the member's stored ones per crime|role; every other stored rate is kept
//   (so a rate only changes when a new one is found for that crime / role). Key deleted / not theirs -> row removed.
const OC_OPTIN_PER_RUN = 10;
const ocBaseRole = l => String(l || "").replace(/#\s*\d+/g, "").replace(/\s+/g, " ").trim();   // "Muscle #2" -> "Muscle"
const ocFb = x => String(x == null ? "" : x).replace(/[.$#\[\]/\x00-\x1f]/g, "_").trim();     // the script's fbKey
async function ocCprDrop(env, id) {
  if (!env.OC_DB) return;
  await env.OC_DB.prepare("DELETE FROM oc_cpr WHERE env = 'prod' AND faction_id = ? AND player_id = ?").bind(Number(env.FACTION_ID), Number(id)).run();
  await cprBump(env);                                          // (fix 4)
  await env.OC_DB.prepare("DELETE FROM oc_cpr_t WHERE env = 'prod' AND faction_id = ? AND player_id = ?").bind(Number(env.FACTION_ID), Number(id)).run().catch(() => {});
  await env.OC_DB.prepare("DELETE FROM share_src WHERE pid = ? AND kind = 'oc'").bind(Number(id)).run().catch(() => {});
}
// -> {roles: n} | {bad: true} (key gone) | {err}
async function ocPullMember(env, id, name, key) {
  // API: Heart Breakers Hub - a member's own OC pass rates with THEIR opt-in key (Torn V2 user/organizedcrimes)
  const r = await fetch(`https://api.torn.com/v2/user/organizedcrimes?comment=${encodeURIComponent(API_COMMENT)}`,
                        {headers: {Authorization: "ApiKey " + key, Accept: "application/json"}});
  const d = await r.json();
  if (d.error) { if (d.error.code === 2) { await ocCprDrop(env, id); return {bad: true}; } return {err: d.error.error || "Torn error"}; }
  const roles = {};
  for (const c of d.organizedcrimes || []) for (const sl of c.slots || []) {
    if (sl.user || typeof sl.checkpoint_pass_rate !== "number") continue;
    roles[ocFb(c.name) + "|" + ocFb(ocBaseRole((sl.position_info && sl.position_info.label) || sl.position))] = Math.round(sl.checkpoint_pass_rate);
  }
  return ocStoreRates(env, id, name, roles, "site");
}
// store a member's pass rates {"Crime|Role": rate} into oc_cpr (shared by the Hub-key read above and the Hub script's
// sharing - SCRIPT SHARING "OC pass rates")
// ONE-TIME SWITCH-ON (Nov 15 2026, user: "Switch all sharing an API key to 'On' for CPR rates."): every member who
// shares from the script (sx_share) and every member with a key stored on the Hub (the opt-in list) gets OC pass rates
// turned on, once - oc_config all/'sx_oc_all_on' marks it done, so a member who turns it off afterwards stays off.
// Counts only in the log; no names, no keys.
async function ocShareAllOn(env, now) {
  if (!env.OC_DB) return;
  const done = await env.OC_DB.prepare("SELECT ts FROM oc_config WHERE env = 'all' AND k = 'sx_oc_all_on'").first().catch(() => null);
  if (done) return;
  const r = await env.OC_DB.prepare("UPDATE sx_share SET oc = 1, updated = ? WHERE oc = 0").bind(now).run();
  let keys = 0;
  const {data} = await readOptin(env, true);
  if (Object.values(data.members || {}).some(e => e && e.k && !e.oc))
    await writeOptin(env, null, {whole: d => { Object.values(d.members || {}).forEach(e => { if (e && e.k && !e.oc) { e.oc = true; e.updated = now; keys++; } }); }}, "OC pass rates on for members with a stored key");
  CFG_MEMO.clear();   // (Nov 27 2026) settings memo
  await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('all', 'sx_oc_all_on', '1', ?, 'hub') ON CONFLICT (env, k) DO UPDATE SET ts = excluded.ts").bind(now).run();
  console.log("oc share all-on: script rows " + ((r.meta && r.meta.changes) || 0) + ", stored keys " + keys);
}
// D1 READS FIX 4 (Nov 19 2026, user: "Sure." - shared pass rates kept 15 s, cleared straight away on a new share):
//   CPR_PAGE  OC Management's rates list (GET .../rates.json) kept up to CPR_PAGE_MS per Worker instance; cleared the
//             moment this instance writes any shared rate or rate time (another instance's write shows within 15 s)
//   cpr:ver   hub row bumped whenever a member's shared rates really change (or a member's rates are deleted) - the
//             planner's "pass rates updated" trigger (ocTriggers) reads this ONE row instead of every member's rates
const CPR_PAGE = new Map(), CPR_PAGE_MS = 15000;
const RC_CNT = new Map(), POOL_CNT = new Map();   // (Nov 26 2026) recruit / pool count memos - see their uses
async function cprBump(env) {
  CPR_PAGE.clear();
  try { await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'cpr:ver', ?, '{}', 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of").bind(Date.now()).run(); } catch (e) { /* next change */ }
}
async function ocStoreRates(env, id, name, roles, src) {
  const n = Object.keys(roles).length;
  if (n && src) await shareSrcMark(env, id, "oc", src);
  if (n) {
    // merge over what's stored; only written (and ts moved on) when a rate is new or different
    const cur = await env.OC_DB.prepare("SELECT roles FROM oc_cpr WHERE env = 'prod' AND faction_id = ? AND player_id = ?")
      .bind(Number(env.FACTION_ID), Number(id)).first();
    let old = {}; try { old = cur ? JSON.parse(cur.roles) || {} : {}; } catch (e) {}
    const changed = Object.keys(roles).filter(k => old[k] !== roles[k]).length;
    if (changed) await env.OC_DB.prepare(
      "INSERT INTO oc_cpr (env, faction_id, player_id, name, roles, ts) VALUES ('prod', ?, ?, ?, json(?), ?) " +
      "ON CONFLICT (env, faction_id, player_id) DO UPDATE SET name = excluded.name, roles = excluded.roles, ts = excluded.ts")
      .bind(Number(env.FACTION_ID), Number(id), String(name || "").slice(0, 40), JSON.stringify(Object.assign(old, roles)), Date.now()).run();
    if (changed) await cprBump(env);                          // (fix 4) the planner's rates trigger + the page list
    await ocCprTimes(env, "prod", Number(id), Object.keys(roles));    // these roles were read just now
    return {roles: n, changed};
  }
  return {roles: 0, changed: 0};
}
// timer step: when the crimes read found a NEW crime id, queue every member with "OC pass rates" on; read up to
// OC_OPTIN_PER_RUN queued members a run. Also removes shared rows of anyone no longer in the faction (roster).
// State: oc_snap hub 'oc-optin' {seen: [crime ids], pending: [member ids]}
async function ocOptinPull(env, now, crimes) {
  const {data} = await readOptin(env, false);
  const ros = await ocSnapGet(env, "prod", "roster");
  const roster = (ros && ros.data) || null;
  // ONLY WHEN THE ROSTER CHANGED (Nov 26 2026, "reduce the overall load"): this cleanup scanned every shared rate (oc_cpr +
  // the per-role times oc_cpr_t) on EVERY run, and its cprBump told the planner "rates changed" every run too, so the
  // planner reloaded everyone's rates each time. Now: the roster's id list is hashed and kept (oc_snap hub 'cpr:roster');
  // the deletes run only when it differs, and the planner is only told when a row was actually removed.
  if (roster && Object.keys(roster).length > 10) {
    const ids = Object.keys(roster).map(Number).filter(Boolean).sort((a, b) => a - b), sig = ocHash(ids.join(","));
    const prev = await ocSnapGet(env, "hub", "cpr:roster").catch(() => null);
    if (!prev || !prev.data || prev.data.sig !== sig) {
      const del = await env.OC_DB.prepare(`DELETE FROM oc_cpr WHERE faction_id = ? AND player_id NOT IN (${ids.join(",")})`).bind(Number(env.FACTION_ID)).run();
      if (del && del.meta && del.meta.changes) await cprBump(env);   // (fix 4) only a real change
      await env.OC_DB.prepare(`DELETE FROM oc_cpr_t WHERE faction_id = ? AND player_id NOT IN (${ids.join(",")})`).bind(Number(env.FACTION_ID)).run().catch(() => {});
      await ocSnapPut(env, "hub", "cpr:roster", now, JSON.stringify({sig}), "hub").run().catch(() => {});
    }
  }
  const st0 = ((await ocSnapGet(env, "hub", "oc-optin")) || {data: {}}).data || {};
  const st = {seen: Array.isArray(st0.seen) ? st0.seen : [], pending: Array.isArray(st0.pending) ? st0.pending : [],
              open: st0.open && typeof st0.open === "object" ? st0.open : {}, opened: Number(st0.opened) || 0,
              seated: Array.isArray(st0.seated) ? st0.seated : []};
  let dirty = false;
  if (Array.isArray(crimes)) {                             // null when the crimes read failed - nothing to compare
    // SEAT OPENED (Nov 18 2026, user: "2 3" - "a member leaving or losing a seat in any crime prompts free members to
    // send their rates"): open seats per crime {id: n}; when a crime that was already known has MORE open seats than
    // last time (someone left / was removed), st.opened goes up. share_ping adds it to the oc_tag of FREE members only
    // (not seated in any crime - st.seated), so their Suites read their own pass rates once (Suite: tag changed ->
    // send). New crimes still reach everyone through the seen list below.
    const open = {}, seated = [];
    crimes.forEach(c => { if (!c) return; let n = 0; (c.slots || []).forEach(sl => { if (sl.user) seated.push(Number(sl.user.id)); else n++; }); open[String(c.id)] = n; });
    if (Object.keys(open).some(id => st.open[id] != null && open[id] > Number(st.open[id]))) { st.opened++; dirty = true; }
    if (JSON.stringify(open) !== JSON.stringify(st.open)) { st.open = open; dirty = true; }
    seated.sort((a, b) => a - b);
    if (seated.join(",") !== st.seated.join(",")) { st.seated = seated; dirty = true; }
    const seen = new Set(st.seen.map(String)), ids = crimes.map(c => String(c.id));
    const fresh = ids.filter(id => !seen.has(id));
    if (fresh.length) {                                    // a NEW crime -> everyone with OC rates on is read once
      const add = Object.keys(data.members).filter(i => data.members[i].oc && (!roster || roster[i] != null));
      st.pending = [...new Set(st.pending.concat(add))];
    }
    if (fresh.length || ids.length !== st.seen.length) { st.seen = ids; dirty = true; }
  }
  st.pending = st.pending.filter(i => data.members[i] && data.members[i].oc);
  const due = st.pending.slice(0, OC_OPTIN_PER_RUN);
  for (const i of due) {
    try { await ocPullMember(env, i, roster ? roster[i] : "", await openKey(env, data.members[i].k)); } catch (e) {}
  }
  if (due.length) { st.pending = st.pending.slice(due.length); dirty = true; }
  if (dirty) await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'oc-optin', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(st)).run();
}

// 📜 RANKED WAR RULES (Suite 0.3.15, Dec 2 2026, user picked "1. show the war's rules" from the new API war endpoints):
// Torn's war readings now carry a `template` {mode, rules} (e.g. "Tug of War", ["Day War", "Frying Pans"]). The NAMES
// come free with the Right now read; their DESCRIPTIONS come from torn/rankedwartemplates - read at most once a day,
// and only while we have a ranked war matched (oc_snap hub 'rw-templates' = {modes:[{name,description}], rules:[...]}).
let RW_TPL_MEMO = null;
async function rwTemplatesGet(env) {
  if (!RW_TPL_MEMO) { const o = await ocSnapGet(env, "hub", "rw-templates").catch(() => null); RW_TPL_MEMO = o ? {at: Number(o.as_of) || 0, data: o.data || null} : {at: 0, data: null}; }
  return RW_TPL_MEMO;
}
async function rwTemplatesRefresh(env, ranked, now, ops) {
  if (Array.isArray(ranked)) ranked = ranked[0];
  if (!ranked || !ranked.template) return;                              // no war matched - no call
  const T = await rwTemplatesGet(env);
  if (T.data && now - T.at < 24 * 3600e3) return;
  // API: Heart Breakers Hub - ranked war modes / rules descriptions (once a day at most, only while a war is matched)
  const d = await ocTorn(env, "torn/rankedwartemplates");
  const x = d && d.rankedwartemplates; if (!x) return;
  const pick = a => (Array.isArray(a) ? a : []).map(e => ({name: String(e.name || ""), description: e.description == null ? null : String(e.description)}));
  RW_TPL_MEMO = {at: now, data: {modes: pick(x.modes), rules: pick(x.rules)}};
  ops.push(env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'rw-templates', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(RW_TPL_MEMO.data)));
}
// the war's template with each mode / rule's description: {mode, rules, info: [{kind mode|rule, name, description}]}
async function rwTemplateFor(env, tpl) {
  if (!tpl || (!tpl.mode && !(tpl.rules || []).length)) return null;
  const T = (await rwTemplatesGet(env).catch(() => null)) || {}, D = T.data || {modes: [], rules: []};
  const desc = (list, n) => { const e = (list || []).find(x => x.name === n); return e ? e.description : null; };
  const info = [];
  if (tpl.mode) info.push({kind: "mode", name: String(tpl.mode), description: desc(D.modes, tpl.mode)});
  (tpl.rules || []).forEach(r => info.push({kind: "rule", name: String(r), description: desc(D.rules, r)}));
  return {mode: tpl.mode || null, rules: (tpl.rules || []).map(String), info};
}

// 🚨 HIGH PRIORITY TARGETS (HB Suite 0.3.20, Dec 3 2026, user: "1. 1, 2, 4, 5, 6." "2. B." "3. Yes, notes per target."
// "4. No." + "2. Clear on war end."). op "war_prio":
//   {do:"get"}             -> {wid, fid, hitters: [ids], chainers: [ids], hitting: {pid: last hit (s)}, notes: {pid: text}}
//   {do:"note", pid, note} -> leaders: set / clear (empty) a short note on one enemy; answers like get
// hitters / chainers come from the scout (no call). HITTING US = enemy-faction members who attacked us in the last
// 15 min: the Hub reads faction/attacks?filters=incoming with its own key ONLY while the war is on, at most once a
// minute however many members ask (a refused read is not tried again for 10 min). Online / Strong / the FF tags are
// worked out by each Suite from data it already has. Stored in oc_snap hub 'war:prio' {wid, notes, hitting, atkAt};
// a new war id starts it empty, so NOTES CLEAR WHEN THE WAR ENDS.
const PRIO_ATK_GAP_MS = 60e3, PRIO_HIT_WINDOW_S = 15 * 60;
let PRIO_ATK_BAD = 0;
async function warPrio(env, who, b) {
  if (!env.OC_DB) return {ok: false, error: "not set up"};
  const now = Date.now(), nowS = Math.floor(now / 1000);
  const snap = await ocSnapGet(env, "hub", "now").catch(() => null);
  let w = snap && snap.data && snap.data.wars && snap.data.wars.ranked; if (Array.isArray(w)) w = w[0];
  const wid = w ? Number(w.war_id || w.id) || 0 : 0;
  if (!wid || !w.factions || (w.end && w.end <= nowS)) return {ok: true, none: true};
  const F = Array.isArray(w.factions) ? w.factions : Object.entries(w.factions).map(([id, f]) => Object.assign({id}, f));
  const them = F.find(f => String(f.id) !== String(env.FACTION_ID || "51384")), fid = Number(them && them.id) || 0;
  const cur = await ocSnapGet(env, "hub", "war:prio").catch(() => null);
  const P = cur && cur.data && Number(cur.data.wid) === wid ? cur.data : {wid, notes: {}, hitting: {}, atkAt: 0};
  P.notes = P.notes || {}; P.hitting = P.hitting || {};
  const save = () => ocSnapPut(env, "hub", "war:prio", now, JSON.stringify(P), "hub").run();
  let dirty = false;
  if (b.do === "note") {
    if (!who.leader) return {ok: false, error: "Leaders only."};
    const pid = Number(b.pid) || 0; if (!(pid > 0)) return {ok: false, error: "Which target?"};
    const t = String(b.note == null ? "" : b.note).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    if (t) { if (!P.notes[pid] && Object.keys(P.notes).length >= 60) return {ok: false, error: "Too many notes - clear one first."};
      P.notes[pid] = {t, by: `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`, at: now}; }
    else delete P.notes[pid];
    dirty = true;
  }
  const on = Number(w.start) > 0 && Number(w.start) <= nowS;
  if (on && fid && env.HUB_TORN_KEY && now - Number(P.atkAt || 0) >= PRIO_ATK_GAP_MS && now - PRIO_ATK_BAD > 10 * 60e3) {
    P.atkAt = now; await save(); dirty = false;                       // claimed first: one read a minute, not one per member
    try {
      // API: Heart Breakers Hub - High priority targets: attacks on our faction in the last 15 min (1 call a minute, war only)
      const d = await ocTorn(env, `faction/attacks?filters=incoming&limit=100&sort=DESC&from=${nowS - PRIO_HIT_WINDOW_S}`);
      const hit = {};
      (d.attacks || []).forEach(a => { const at = a && a.attacker; if (!at || !at.faction || Number(at.faction.id) !== fid) return;
        const ts = Number(a.ended || a.started) || 0; if (ts >= nowS - PRIO_HIT_WINDOW_S && ts > (hit[at.id] || 0)) hit[at.id] = ts; });
      P.hitting = hit; dirty = true;
    } catch (e) { PRIO_ATK_BAD = now; }
  }
  if (dirty) await save();
  const hitting = {}; Object.entries(P.hitting).forEach(([id, ts]) => { if (Number(ts) >= nowS - PRIO_HIT_WINDOW_S) hitting[id] = Number(ts); });
  const sc = await ocSnapGet(env, "hub", "scout").catch(() => null), S = sc && sc.data && Number(sc.data.wid) === wid ? sc.data : null;
  const pr = (S && S.prio) || {}, notes = {};
  Object.entries(P.notes).forEach(([id, n]) => { if (n && n.t) notes[id] = String(n.t); });
  return {ok: true, wid, fid, on, hitters: pr.hit || [], chainers: pr.chain || [], hitting, notes};
}

// ↻ PER-TAB REFRESH (HB Suite 0.3.18, Dec 3 2026, user: "I want to add the ability for members to use their Suite to
// refresh hub data, per tab." -> "1. C" (one ↻ in the panel header refreshes the open tab) "2. Leaders only" (site
// rebuild) "3. These are fine"). op "refresh" {what}. Every limit is SHARED: a refresh inside it just answers fresh.
//   now           Home / Chain: chain + ranked war (+ war windows) - Hub key, 1 call, once a minute
//   crimes        OC (fallback when the member's own key can't read faction crimes) - Hub key, 1 call, once a minute
//   enemy         War Targets: the enemy member list - the war feed's 30 s rule (warFeedSx)
//   scout_sample  War Enemy Scout: an online sample now (before the war starts) - once every 10 min
//   scout_rebuild leaders: the scout's war history + chains again (~12 calls) - once every 6 h
//   armory        leaders: armoury stock + loaned utilities - once every 10 min
//   site          leaders: a full site run (Members, Stats, History, Payouts, Boards) - once every 15 min, ~4-6 min to land
const REFRESH_GAP = {now: 60e3, crimes: 60e3, scout_sample: 10 * 60e3, scout_rebuild: 6 * 3600e3, armory: 10 * 60e3, site: 15 * 60e3};
async function hubRefresh(env, ctx, who, b) {
  if (!env.OC_DB) return {ok: false, error: "not set up"};
  const what = String(b.what || ""), now = Date.now();
  const lead = ["scout_rebuild", "armory", "site"].includes(what);
  if (lead && !who.leader) return {ok: false, error: "Leaders only."};
  const fresh = at => ({ok: true, fresh: true, at, next: at + (REFRESH_GAP[what] || 0)});
  if (what === "now") {
    const n0 = await ocSnapGet(env, "hub", "now").catch(() => null);
    if (n0 && now - Number(n0.as_of) < REFRESH_GAP.now) return fresh(Number(n0.as_of));
    // API: Heart Breakers Hub - ↻ Refresh (Home / Chain): faction chain + wars (1 call, once a minute shared)
    const d = await ocTorn(env, "faction?selections=chain,wars");
    const ops = [ocSnapPut(env, "hub", "now", now, JSON.stringify({chain: d.chain || null, wars: d.wars || null}), "hub")];
    try { await warWinUpdate(env, d.wars && d.wars.ranked, now, ops); } catch (e) { /* next run */ }
    await env.OC_DB.batch(ops); delete LIVE_MEMO.now;
    return {ok: true, at: now};
  }
  if (what === "crimes") {
    const c0 = await ocSnapGet(env, "prod", "crimes").catch(() => null);
    if (c0 && now - Number(c0.as_of) < REFRESH_GAP.crimes) return fresh(Number(c0.as_of));
    // API: Heart Breakers Hub - ↻ Refresh (OC): faction crimes, recruiting + planning (1 call, once a minute shared)
    const d = await ocTorn(env, "faction/crimes?cat=available&limit=100&sort=ASC");
    const cl = (d.crimes || []).map(ocFeedCleanCrime);
    try { ocApplyMe(cl, await ocMeGet(env), now); } catch (e) { /* */ }
    const txt = JSON.stringify(cl);
    await env.OC_DB.batch([ocSnapPut(env, "prod", "crimes", now, txt, "hub"), ocSnapPut(env, "test", "crimes", now, txt, "hub")]);
    try { await busNote(env, ctx, "crimes", ocCrimeSig(cl)); } catch (e) { /* */ }
    return {ok: true, at: now};
  }
  const nowSnap = await ocSnapGet(env, "hub", "now").catch(() => null);
  let ranked = nowSnap && nowSnap.data && nowSnap.data.wars && nowSnap.data.wars.ranked; if (Array.isArray(ranked)) ranked = ranked[0];
  if (what === "enemy") {
    const F = ranked && ranked.factions ? (Array.isArray(ranked.factions) ? ranked.factions : Object.entries(ranked.factions).map(([id, f]) => Object.assign({id}, f))) : [];
    const them = F.find(f => String(f.id) !== String(env.FACTION_ID || "51384"));
    if (!them) return {ok: true, none: true};
    const r = await warFeedSx(env, who, {do: "get", fid: Number(them.id)});
    return Object.assign({ok: true}, r.at ? {at: r.at} : {}, r.read ? {read: true} : {});
  }
  if (what === "scout_sample" || what === "scout_rebuild") {
    const cur = await ocSnapGet(env, "hub", "scout").catch(() => null), S = cur && cur.data;
    if (!ranked || !S) return {ok: true, none: true};
    const ops = [];
    if (what === "scout_sample") {
      const last = Number(S.act && S.act.last) || 0;
      if (now - last < REFRESH_GAP.scout_sample) return fresh(last);
      if (Number(ranked.start) <= Math.floor(now / 1000)) return {ok: true, fresh: true, at: last, note: "Sampling stops when the war starts."};
      S.act.last = 0;                                              // makes scoutUpdate take a sample now
    } else {
      if (now - Number(S.built || 0) < REFRESH_GAP.scout_rebuild) return fresh(Number(S.built));
      S.built = 0; SCOUT_TRY = 0;                                  // makes scoutUpdate rebuild (activity samples are kept)
    }
    await env.OC_DB.prepare("UPDATE oc_snap SET data = ? WHERE env = 'hub' AND ds = 'scout'").bind(JSON.stringify(S)).run();
    await scoutUpdate(env, ranked, now, ops);
    if (ops.length) await env.OC_DB.batch(ops);
    return {ok: true, at: now};
  }
  if (what === "armory") {
    const a0 = await ocSnapGet(env, "hub", "armory").catch(() => null);
    if (a0 && now - Number(a0.as_of) < REFRESH_GAP.armory) return fresh(Number(a0.as_of));
    await armoryNow(env);
    return {ok: true, at: now};
  }
  if (what === "site") {
    const s0 = await ocSnapGet(env, "hub", "refresh:site").catch(() => null);
    if (s0 && now - Number(s0.as_of) < REFRESH_GAP.site) return fresh(Number(s0.as_of));
    await ocSnapPut(env, "hub", "refresh:site", now, JSON.stringify({by: `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`}), "hub").run();
    await dispatch(env, "banner.yml", {});                         // a full site run - no Torn call from the member
    return {ok: true, at: now, site: true};
  }
  return {ok: false, error: "Nothing to refresh here."};
}

// 🔎 ENEMY SCOUT (HB Suite 0.3.16, Dec 2 2026, user: "1, 3, 4, 5, 6, 7" + "This can be displayed under the War tab
// under a 'Enemy Scout' sub-tab." + "Past 5 wars." + "Yes sample their activity." + "Build and publish as required.")
// Built ONCE PER WAR by the Hub with its own key and shared with every member (oc_snap hub 'scout'):
//   on match (about 7 calls): faction/{fid}/rankedwars (their last 5 finished wars), faction/{war}/rankedwarreport x5
//   (scores, forfeits, rank before / after, per-member attacks + score), faction/{fid}/chains (last 30 days)
//   activity: from the match until the war starts, one sample every 30 min of how many of them are online - taken from
//   the shared enemy list (war:feed) when that's under 10 min old, else faction/{fid}/members (1 call)
// Roster strength comes from the site (db/war_targets.json, FFScouter) and is worked out by the Suite.
const SCOUT_SAMPLE_MS = 30 * 60e3;
let SCOUT_TRY = 0;
async function scoutUpdate(env, ranked, now, ops) {
  if (Array.isArray(ranked)) ranked = ranked[0];
  if (!ranked || !ranked.factions) return;
  const F = Array.isArray(ranked.factions) ? ranked.factions : Object.entries(ranked.factions).map(([id, f]) => Object.assign({id}, f));
  const them = F.find(f => String(f.id) !== String(env.FACTION_ID || "51384")); if (!them) return;
  const fid = Number(them.id), wid = Number(ranked.war_id || ranked.id) || 0, nowS = Math.floor(now / 1000), start = Number(ranked.start) || 0;
  if (!fid || (ranked.end && ranked.end <= nowS)) return;
  const cur = await ocSnapGet(env, "hub", "scout").catch(() => null);
  let S = cur && cur.data && Number(cur.data.wid) === wid && Number(cur.data.fid) === fid ? cur.data : null;
  let changed = false;
  if (!S || !S.built || S.v !== 5) {   // v5 (0.3.21): full lists with ids (Show more + FF tags) and our own depth                                // v2 (0.3.17): 10 wars with details; v3 (0.3.19): war chains; v4 (0.3.20): priority ids
    if (now - SCOUT_TRY < 10 * 60e3) return;                       // a failed build is retried every 10 min at most
    SCOUT_TRY = now;
    S = Object.assign({wid, fid, name: String(them.name || "?"), act: {h: Array(24).fill(0), n: Array(24).fill(0), samples: 0, last: 0, peak: 0}}, S || {});   // samples kept on a rebuild
    // API: Heart Breakers Hub - Enemy Scout: the enemy's ranked war history (1 call)
    // (0.3.17, user: "Use a summary of their last 10 wars." + "Clicking wars could give individual war details" -> A)
    const H = await ocTorn(env, `faction/${fid}/rankedwars?limit=12`);
    const past = (H.rankedwars || []).filter(w => w.end && w.end < nowS && Number(w.id) !== wid).sort((a, b) => b.end - a.end).slice(0, 10);
    const rec = [], hit = {}, names = {};
    for (let i = 0; i < past.length; i++) {
      const w = past[i];
      const P = (w.factions || []), me = P.find(f => Number(f.id) === fid) || {}, op = P.find(f => Number(f.id) !== fid) || {};
      const r = {id: Number(w.id), start: Number(w.start) || 0, end: w.end, vs: String(op.name || "?"), us: Number(me.score) || 0, them: Number(op.score) || 0,
                 win: Number(w.winner) === fid, forfeit: false, rank: null,
                 tpl: w.template ? {mode: w.template.mode || null, rules: (w.template.rules || []).map(String)} : null};
      try {
        // API: Heart Breakers Hub - Enemy Scout: one past war's report (10 calls, once per war)
        const R = (await ocTorn(env, `faction/${w.id}/rankedwarreport`)).rankedwarreport || {};
        r.forfeit = !!R.forfeit;
        const RF = (R.factions || []).find(f => Number(f.id) === fid);
        if (RF) {
          r.rank = RF.rank ? {before: RF.rank.before || "", after: RF.rank.after || ""} : null;
          if (!r.tpl && R.template) r.tpl = {mode: R.template.mode || null, rules: (R.template.rules || []).map(String)};
          r.attacks = Number(RF.attacks) || 0; r.respect = Number(RF.rewards && RF.rewards.respect) || 0;
          const M = Array.isArray(RF.members) ? RF.members : Object.entries(RF.members || {}).map(([id, m]) => Object.assign({id}, m));
          M.forEach(m => { if (m && m.id && m.name) names[String(m.id)] = String(m.name); });   // names for the chain reports
          let hitters = 0, any = 0;
          M.forEach(m => { const a = Number(m.attacks) || 0; if (a > 0) any++; if (a >= 10) hitters++; });
          r.active = hitters; r.anyHit = any;
          // this war's hitters (war details: 3 shown, Show more +5) - id, name, hits, score; up to 25 (0.3.21)
          r.top = M.filter(m => (Number(m.attacks) || 0) > 0).sort((a, b) => (Number(b.attacks) || 0) - (Number(a.attacks) || 0)).slice(0, 25)
            .map(m => ({id: Number(m.id) || 0, name: String(m.name || "#" + m.id), hits: Number(m.attacks) || 0, score: Math.round(Number(m.score) || 0)}));
          if (i < 3) {                                            // who carries them = their last 3 wars
            M.forEach(m => { const a = Number(m.attacks) || 0, sc = Number(m.score) || 0;
              const k = String(m.id); hit[k] = hit[k] || {id: Number(m.id), name: String(m.name || "#" + k), hits: 0, score: 0}; hit[k].hits += a; hit[k].score += sc; });
          }
        }
      } catch (e) { /* a missing report leaves that war without rank / hitters */ }
      rec.push(r);
    }
    const all = Object.values(hit).sort((a, b) => b.hits - a.hits), tot = all.reduce((a, x) => a + x.hits, 0);
    const withH = rec.slice(0, 3).filter(r => r.active != null);
    S.record = rec;
    // (0.3.21) the whole list (up to 50, with ids) - the Suite shows 5 and adds 5 per "Show more"
    S.hitters = {top: all.filter(x => x.hits > 0).slice(0, 50).map(x => ({id: x.id || 0, name: x.name, hits: x.hits, score: Math.round(x.score)})),
                 active: withH.length ? Math.round(withH.reduce((a, r) => a + r.active, 0) / withH.length) : null,
                 anyHit: withH.length ? Math.round(withH.reduce((a, r) => a + r.anyHit, 0) / withH.length) : null,
                 top5: tot ? Math.round(100 * all.slice(0, 5).reduce((a, x) => a + x.hits, 0) / tot) : null, wars: withH.length};
    // ⛓ CHAIN HABITS IN WARS (0.3.19, user picked "1-4" then "Remove section 1 and 3." -> pace + who chains for them):
    //   their chains that STARTED inside one of these 10 wars (faction/{fid}/chains from the oldest war's start, 1-2
    //   calls) -> pace = chain hits per hour while chaining, fastest war chain; OUR pace the same way from our own chains
    //   in our own wars (faction/chains + the war-win list, 1 call); their 4 biggest war chains' reports (4 calls) ->
    //   each member's share of the chain hits + who took the bonus hits.
    const wins = rec.filter(r => r.start && r.end).map(r => [r.start, r.end]);
    const inWar = (c, W) => W.some(([s0, e0]) => Number(c.start) >= s0 && Number(c.start) <= e0);
    const pace = L => { let hits = 0, secs = 0, fast = null;
      L.forEach(c => { const d = Number(c.end) - Number(c.start), n = Number(c.chain) || 0; if (!(d > 0) || n < 10) return; hits += n; secs += d;
        if (n >= 100 && (!fast || n / d > fast.n / fast.d)) fast = {n, d}; });
      return {perHour: secs ? Math.round(hits / (secs / 3600)) : null, fastest: fast ? {hits: fast.n, secs: fast.d} : null, chains: L.length}; };
    let theirs = [];
    if (wins.length) {
      const from = Math.min(...wins.map(w => w[0]));
      // API: Heart Breakers Hub - Enemy Scout: the enemy's chains since their oldest of these wars (1-2 calls)
      let C = await ocTorn(env, `faction/${fid}/chains?limit=100&from=${from}&sort=DESC`), L = C.chains || [];
      if (L.length >= 100) { const oldest = Math.min(...L.map(c => Number(c.start) || nowS));
        try { const C2 = await ocTorn(env, `faction/${fid}/chains?limit=100&from=${from}&to=${oldest - 1}&sort=DESC`); L = L.concat(C2.chains || []); } catch (e) { /* first page is enough */ } }
      theirs = L.filter(c => inWar(c, wins));
    }
    let ours = {perHour: null, fastest: null, chains: 0};
    try {
      const ww = await ocSnapGet(env, "hub", "war-win").catch(() => null);         // read only - never warWinUpdate here
      const myWins = ((ww && Array.isArray(ww.data)) ? ww.data : []).filter(w => w.start && w.end).map(w => [w.start, w.end]);
      if (myWins.length) {
        // API: Heart Breakers Hub - Enemy Scout: our own chains since our oldest stored war, for the pace comparison (1 call)
        const O = await ocTorn(env, `faction/chains?limit=100&from=${Math.min(...myWins.map(w => w[0]))}&sort=DESC`);
        ours = pace((O.chains || []).filter(c => inWar(c, myWins)));
      }
    } catch (e) { /* our pace stays empty */ }
    const share = {}, bonus = {}; let total = 0, used = 0;
    for (const c of theirs.slice().sort((x, y) => Number(y.chain) - Number(x.chain)).slice(0, 4)) {
      try {
        // API: Heart Breakers Hub - Enemy Scout: one of their biggest war chains' report (4 calls, once per war)
        const R = (await ocTorn(env, `faction/${c.id}/chainreport`)).chainreport || {};
        (R.attackers || []).forEach(a => { const n = Number(a.attacks && a.attacks.total) || 0; share[a.id] = (share[a.id] || 0) + n; total += n; });
        (R.bonuses || []).forEach(x => { bonus[x.attacker_id] = (bonus[x.attacker_id] || 0) + 1; });
        used++;
      } catch (e) { /* a missing report is skipped */ }
    }
    const nm = id => names[String(id)] || ("#" + id);
    S.chains = {pace: pace(theirs), ours, warChains: theirs.length, biggest: theirs.reduce((m, c) => Math.max(m, Number(c.chain) || 0), 0), reports: used,
      who: Object.entries(share).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]).slice(0, 50).map(([id, n]) => ({id: Number(id), name: nm(id), pct: total ? Math.round(100 * n / total) : 0, hits: n})),
      bonus: Object.entries(bonus).sort((x, y) => y[1] - x[1]).slice(0, 50).map(([id, n]) => ({id: Number(id), name: nm(id), n}))};
    // 🆚 OUR DEPTH (0.3.21, user picked comparisons "1-3": Active (10+ hits), Hit at all, Hits by top 5 - them vs us):
    // the same numbers from OUR last 3 finished ranked wars - faction/rankedwars (1 call) + 3 war reports (3 calls)
    try {
      const OW = await ocTorn(env, "faction/rankedwars?limit=6");
      const mine = (OW.rankedwars || []).filter(w => w.end && w.end < nowS && Number(w.id) !== wid).sort((a, b) => b.end - a.end).slice(0, 3);
      const ourFid = String(env.FACTION_ID || "51384"), per = [], tally = {};
      for (const w of mine) {
        try {
          // API: Heart Breakers Hub - Enemy Scout: one of OUR last 3 war reports, for the them-vs-us depth (3 calls, once per war)
          const R = (await ocTorn(env, `faction/${w.id}/rankedwarreport`)).rankedwarreport || {};
          const RF = (R.factions || []).find(f => String(f.id) === ourFid); if (!RF) continue;
          const M = Array.isArray(RF.members) ? RF.members : Object.entries(RF.members || {}).map(([id, m]) => Object.assign({id}, m));
          let act = 0, any = 0; M.forEach(m => { const a = Number(m.attacks) || 0; if (a > 0) any++; if (a >= 10) act++; tally[m.id] = (tally[m.id] || 0) + a; });
          per.push({act, any});
        } catch (e) { /* that war is left out */ }
      }
      const tl = Object.values(tally).sort((a, b) => b - a), tt = tl.reduce((a, v) => a + v, 0);
      S.us = per.length ? {active: Math.round(per.reduce((a, x) => a + x.act, 0) / per.length), anyHit: Math.round(per.reduce((a, x) => a + x.any, 0) / per.length),
                           top5: tt ? Math.round(100 * tl.slice(0, 5).reduce((a, v) => a + v, 0) / tt) : null, wars: per.length} : null;
    } catch (e) { S.us = null; }
    // 🚨 (0.3.20) ids for the High priority list: their top 8 war hitters (10+ hits over the last 3 wars) and top 8 chainers
    S.prio = {hit: all.filter(x => x.id && x.hits >= 10).slice(0, 8).map(x => x.id),
              chain: Object.entries(share).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([id]) => Number(id)).filter(Boolean)};
    S.built = now; S.v = 5; changed = true;
  }
  // activity sample: from the match until the war starts, every 30 min
  if (start > nowS && now - Number(S.act.last || 0) >= SCOUT_SAMPLE_MS) {
    let online = null, total = 0;
    const feed = await ocSnapGet(env, "hub", "war:feed").catch(() => null);
    if (feed && feed.data && Number(feed.data.fid) === fid && Array.isArray(feed.data.members) && now - Number(feed.as_of) < 10 * 60e3) {
      online = feed.data.members.filter(m => String(m.la) === "Online").length; total = feed.data.members.length;
    } else {
      // API: Heart Breakers Hub - Enemy Scout: who's online in the enemy faction (1 call every 30 min before the war)
      const d = await ocTorn(env, `faction/${fid}/members`);
      const M = Array.isArray(d.members) ? d.members : Object.values(d.members || {});
      online = M.filter(m => String((m.last_action || {}).status) === "Online").length; total = M.length;
    }
    const h = new Date(now).getUTCHours();
    S.act.h[h] += online; S.act.n[h] += 1; S.act.samples++; S.act.last = now; S.act.total = total;
    changed = true;
  }
  if (changed) ops.push(env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'scout', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(S)));
}
// op "scout" (members): the current war's scout + a one-line summary written from it. No Torn call.
async function scoutView(env) {
  const snap = await ocSnapGet(env, "hub", "now").catch(() => null);
  let w = snap && snap.data && snap.data.wars && snap.data.wars.ranked; if (Array.isArray(w)) w = w[0];
  const wid = w ? Number(w.war_id || w.id) || 0 : 0;
  const cur = await ocSnapGet(env, "hub", "scout").catch(() => null), S = cur && cur.data;
  if (!wid || !S || Number(S.wid) !== wid) return {ok: true, none: true, war: !!wid};
  const A = S.act || {}, avg = (A.h || []).map((v, i) => A.n[i] ? v / A.n[i] : null);
  const known = avg.map((v, i) => [i, v]).filter(x => x[1] != null);
  // quietest 6-hour stretch (wrapping midnight) among sampled hours, and the busiest hour
  let quiet = null;
  if (known.length >= 12) { let best = null;
    for (let s0 = 0; s0 < 24; s0++) { const win = [0, 1, 2, 3, 4, 5].map(k => avg[(s0 + k) % 24]); if (win.some(v => v == null)) continue;
      const sum = win.reduce((a, v) => a + v, 0); if (!best || sum < best[1]) best = [s0, sum]; }
    if (best) quiet = [best[0], (best[0] + 6) % 24]; }
  const peak = known.length ? known.reduce((a, x) => x[1] > a[1] ? x : a) : null;
  const R = S.record || [], wins = R.filter(r => r.win).length, H = S.hitters || {}, C = S.chains || {};
  const hh = h => String(h).padStart(2, "0") + ":00";
  const bits = [];
  // (Dec 3 2026) judged by their biggest chain IN WARS (0.3.19) - size only, many small chains is not "strong"
  if (C.warChains != null) bits.push(C.biggest >= 2500 ? "Strong war chainers" : C.biggest >= 1000 ? "Regular war chainers" : C.warChains ? "Light war chainers" : "No war chains");
  if (H.active != null) bits.push(`~${H.active} active hitters`);
  if (R.length) bits.push(`won ${wins} of their last ${R.length}`);
  if (quiet) bits.push(`quiet ${hh(quiet[0])}–${hh(quiet[1])} TCT`);
  const summary = bits.length ? bits.join(", ").replace(/^./, c => c.toUpperCase()) + "." : "";
  return {ok: true, as_of: Number(cur.as_of) || 0, name: S.name, fid: S.fid, record: R, hitters: H, us: S.us || null, prio: S.prio || null,
          chains: C.warChains != null ? C : null,
          act: {avg: avg.map(v => v == null ? null : Math.round(v * 10) / 10), samples: A.samples || 0, total: A.total || 0, quiet, peak: peak ? {h: peak[0], n: Math.round(peak[1])} : null},
          summary};
}

// ⚔ WAR WINDOWS - the faction's ranked wars, from the Right now read (no extra call): oc_snap hub 'war-win'
// [{id, start, end}] (end 0 = still going; a war that drops out of Torn's answer without an end gets the time it was
// last seen as its end). Window = start .. end + 24 h. Read by ocDelayCheck and sent to the site's crime check
// (GET /sx/export?oc=1 war_windows). Last 10 wars kept; written only when something changed.
const WAR_GRACE_S = 24 * 3600;
let WAR_WIN_MEMO = null;
const inWarWin = (wins, t) => (wins || []).some(w => w && w.start && t >= w.start && (!w.end || t <= w.end + WAR_GRACE_S));
async function warWinUpdate(env, ranked, now, ops) {
  if (!WAR_WIN_MEMO) { const o = await ocSnapGet(env, "hub", "war-win").catch(() => null); WAR_WIN_MEMO = (o && Array.isArray(o.data)) ? o.data : []; }
  const nowS = Math.floor(now / 1000), list = WAR_WIN_MEMO.map(w => Object.assign({}, w));
  let changed = false;
  const rid = ranked && (ranked.war_id || ranked.id), rst = ranked ? Number(ranked.start) || 0 : 0;
  if (rid && rst) {
    const e = list.find(w => String(w.id) === String(rid)), end = Number(ranked.end) || 0;
    if (!e) { list.push({id: rid, start: rst, end}); changed = true; }
    else if (e.start !== rst || e.end !== end) { e.start = rst; e.end = end; changed = true; }
  }
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i]; if (w.end || String(w.id) === String(rid)) continue;
    if (w.start > nowS) { list.splice(i, 1); changed = true; }      // an upcoming war that's gone (called off)
    else { w.end = nowS; changed = true; }                          // finished without an end in Torn's answer
  }
  if (changed) {
    list.sort((a, b) => a.start - b.start); while (list.length > 10) list.shift();
    WAR_WIN_MEMO = list;
    ops.push(env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'war-win', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(list)));
  }
  return WAR_WIN_MEMO;
}

// DELAYED CRIMES for the script's leader alerts (Nov 2026, crimes-tab addendum): a crime that is READY (ready_at
// passed, every slot filled) but held up by a member - the same rule as the Discord delay posts (generate.py
// crime_issues): not Okay (travelling / abroad / hospital / jail), missing the slot's item, or no longer in the
// faction. Member statuses (faction/members, 1 call) are read ONLY when some crime is ready - normally no call.
// Saved as oc_snap env 'hub' ds 'delays': [{crime, crime_id, members: [{pid, name, position, reason, overdue_hours}], since}]
// ⚔ WAR WINDOWS (Nov 29 2026, user: "OCs delayed during wars, or for 24 hours after should be ignored" + "Wars only"):
// no delay is shown while we're in a ranked war or the 24 h after it, and a crime that became ready in that time is
// never shown as delayed (same rule as the site's crime check, generate.py WAR_GRACE_S).
async function ocDelayCheck(env, crimes, now, ops, liveMembers, wins) {
  const nowS = Math.floor(now / 1000), warNow = inWarWin(wins, nowS);
  const ready = warNow ? [] : crimes.filter(c => c && c.ready_at && c.ready_at * 1000 <= now && (c.slots || []).length && (c.slots || []).every(sl => sl.user)
    && !inWarWin(wins, c.ready_at));
  let out = [];
  if (ready.length) {
    const m = liveMembers && liveMembers.length ? {members: liveMembers} : await ocTorn(env, "faction/members");
    const mem = new Map((Array.isArray(m.members) ? m.members : Object.values(m.members || {})).map(x => [Number(x.id), x]));
    for (const c of ready) {
      const who = [];
      for (const sl of c.slots || []) {
        const pid = Number(sl.user.id), x = mem.get(pid), pos = ocBaseRole((sl.position_info && sl.position_info.label) || sl.position);
        const st = x && x.status ? x.status : null;
        const reason = !x ? "no longer in the faction"
          : st && String(st.state || "Okay").toLowerCase() !== "okay" ? (st.description || st.state)
          : sl.item_requirement && sl.item_requirement.is_available === false ? "missing the required item" : null;
        if (reason) who.push({pid, name: x ? x.name : "#" + pid, position: pos, reason,
                              overdue_hours: Math.round((now / 1000 - c.ready_at) / 360) / 10});
      }
      if (who.length) out.push({crime: c.name, crime_id: c.id, members: who, since: c.ready_at * 1000});
    }
  }
  ops.push(env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'delays', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(out)));
}

// "View my shared data" (Nov 2026): GET /m/shared.json - ONLY the signed-in member's own data, exactly what others
// can see of it:
//   optin  {bs, ws, ready, since, updated} (never the key - only whether one is stored)
//   stats  {bs: [[day, str, def, spd, dex]...], ws: [[day, man, int, end]...]} from data/optin_stats.json
//   ready  what leaders last saw on War Readiness (no Torn call here - only read while a leader has the page open)
//   oc     {ts, roles: {"Crime|Role": rate}} their shared OC pass rates (D1 oc_cpr, live)
async function mySharedData(env, who) {
  const H = {headers: {"Cache-Control": "no-store"}};
  const id = String(Number(who.id)), out = {id: Number(id), name: who.name};
  try {
    const {data} = await readOptin(env, true);
    const e = data.members[id];
    out.optin = e ? {bs: e.bs, ws: e.ws, ready: !!e.ready, oc: !!e.oc, since: e.since, updated: e.updated, key_stored: !!e.k} : null;
    if (e && (e.bs !== "off" || e.ws !== "off")) {
      const r = await fetch(`https://api.github.com/repos/${DATA_REPO}/contents/data/optin_stats.json?ref=main`,
                            {headers: Object.assign(ghHeaders(env), {Accept: "application/vnd.github.raw"})});
      if (r.ok) { const st = await r.json(); out.stats = st[id] || {}; }
    }
    if (e && e.ready) {
      // (Nov 2026) no Torn call here: what leaders last saw on War Readiness (read only while a leader has it open)
      const c = await readinessCached(env).catch(() => ({v: null}));
      const row = c.v && (c.v.members || []).find(m => String(m.id) === id);
      out.ready = !row ? {err: "nothing read yet - War Readiness is only read while a leader has it open"}
        : row.err ? {err: row.err}
        : {energy: row.energy, nerve: row.nerve, happy: row.happy, life: row.life, cd: row.cd || {}, refill: row.refill,
           status: row.status ? row.status.desc : null, at: c.v.at};
    }
  } catch (x) { out.optin_err = "couldn't read your opt-in settings right now"; }
  if (env.OC_DB) out.script = await sxShareOwn(env, id).catch(() => null);     // shared from the Hub script (no key)
  // SHARING SOURCES: how each thing is shared (Hub site / Hub script / OC Optimizer script) + the widest "who sees it"
  {
    const e = out.optin, x = out.script, ocTs = (await shareSrcOcopt(env).catch(() => ({})))[id];
    const v = shareVia(e && {bs: e.bs, ws: e.ws, ready: e.ready, oc: e.oc}, x, ocTs);
    out.via = v.via; out.level = v.level; out.ocopt_at = ocTs || null;
    // stats shared only from the script: show the script's readings (same day from both = one row)
    if (x && x.stats) {
      out.stats = out.stats || {};
      for (const k of ["bs", "ws"]) {
        if (!(x.stats[k] || []).length) continue;
        const by = {}; (out.stats[k] || []).forEach(r => { by[r[0]] = r; }); x.stats[k].forEach(r => { by[r[0]] = r; });
        out.stats[k] = Object.keys(by).sort().map(d => by[d]);
      }
    }
    if (x && x.ready && x.rd && (!out.ready || out.ready.err || (out.ready.at || 0) < x.rd.at))
      out.ready = {energy: x.rd.energy, nerve: x.rd.nerve, happy: x.rd.happy, life: x.rd.life, cd: x.rd.cd || {}, refill: x.rd.refill,
                   status: x.rd.status ? x.rd.status.desc || x.rd.status.state : null, at: x.rd.at};
  }
  if (env.OC_DB) {
    const r = await env.OC_DB.prepare("SELECT roles, ts FROM oc_cpr WHERE env = 'prod' AND faction_id = ? AND player_id = ?")
      .bind(Number(env.FACTION_ID), Number(id)).first();
    let roles = {}; try { roles = r ? JSON.parse(r.roles) : {}; } catch (x) {}
    out.oc = r ? {ts: Number(r.ts), roles} : null;
  }
  return Response.json(out, H);
}

async function optinRoute(env, req, who) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (!env.GH_DISPATCH && !env.GH_SAVE) return new Response("Saving isn't set up", {status: 503});
  const id = String(Number(who.id));
  try {
    const lbOf = data => (data.lb_hidden || []).map(String).includes(id);
    if (req.method === "GET") {
      const {data} = await readOptin(env, true);
      return Response.json(Object.assign(publicEntry(data.members[id]), {lb_hidden: lbOf(data), tos_html: TOS_HTML, tos_css: TOS_CSS}), H);   // (Dec 14 2026) 📜 the page shows the same terms table
    }
    if (req.headers.get("X-HB-Save") !== "1") return new Response("Missing header", {status: 400});
    const tag = `(by ${who.name} [${who.id}])`;
    // LEADERBOARD OPT-OUT (Nov 12 2026, user): PATCH {lb_hidden: true|false} - no key needed; data/optin.json
    // "lb_hidden" [ids]. generate.py (LB_HIDDEN) leaves them off every leaderboard from the next site update; they're
    // still tracked for ratings and reports.
    if (req.method === "PATCH") {
      const j = await req.json().catch(() => null);
      if (!j || typeof j.lb_hidden !== "boolean") return new Response("Bad request", {status: 400});
      await writeOptin(env, id, {whole: data => {
        const set = new Set((data.lb_hidden || []).map(String));
        if (j.lb_hidden) set.add(id); else set.delete(id);
        data.lb_hidden = [...set].map(Number).sort((a, b) => a - b);
      }}, `Leaderboards ${j.lb_hidden ? "opt-out" : "opt-in"} ${tag}`);
      return Response.json({lb_hidden: j.lb_hidden}, H);
    }
    if (req.method === "DELETE") {
      await writeOptin(env, id, () => null, `Opt-in data deleted ${tag}`);
      await ocCprDrop(env, id);
      return Response.json({opted: false}, H);
    }
    if (req.method !== "PUT") return new Response("Method not allowed", {status: 405});
    const j = await req.json().catch(() => null);
    if (!j) return new Response("Bad request", {status: 400});
    // (Dec 10 2026) the chain timer option is gone - `cw` is no longer read or saved (cwOptinRetire)
    // (Dec 11 2026) + hub: 🛰 Keep the Hub up to date - the key lent to the Hub's background reads (owroom.js)
    // (Dec 14 2026, 📜 TORN API TERMS) NO KEY HERE ANY MORE: the key is the Limited key stored at sign-in (doLogin) - a key
    // sent to this route is ignored. All off = the settings are off; the key stays (Delete removes it).
    const bs = SHARE.includes(j.bs) ? j.bs : "off", ws = SHARE.includes(j.ws) ? j.ws : "off", ready = !!j.ready, oc = !!j.oc, hub = !!j.hub;
    const now = Math.floor(Date.now() / 1000);
    { const {data} = await readOptin(env, true); const c0 = data.members[id];
      if (!c0 || !c0.k) return new Response("No key stored yet - sign in again with a Limited API key (it's stored when you sign in).", {status: 400}); }
    let missing = false, sealedNow = null, base = null;
    await writeOptin(env, id, cur => {
      if (!cur || !cur.k) { missing = true; return cur; }
      sealedNow = cur.k; base = cur;
      const nv = Object.assign({}, cur, {bs, ws, ready, oc, updated: now});
      if (hub) nv.hub_since = cur.hub_since || now; else delete nv.hub_since;
      if (hub) nv.hub = true; else delete nv.hub;
      return nv;
    }, `Opt-in settings saved ${tag}`);
    if (missing) return new Response("No key stored yet - sign in again with a Limited API key (it's stored when you sign in).", {status: 400});
    // OC pass rates: read straight away when turned on (Nov 2026: on opting in), then whenever the Hub finds a NEW
    // crime (ocOptinPull); removed when off
    let ocNote = null;
    if (oc) ocNote = await ocPullMember(env, id, who.name, await openKey(env, sealedNow)).catch(() => null);
    else await ocCprDrop(env, id);
    return Response.json(Object.assign(publicEntry(Object.assign({}, base, {bs, ws, ready, oc, hub, updated: now})), {oc_now: ocNote}), H);
  } catch (e) {
    return new Response(e.message || "Something went wrong", {status: 502});
  }
}
// =====================================================================================================
// 📈 API USAGE CHECK (Dec 15 2026, user picked "4" of the Torn API changes ideas: "The new is_cached and parameters fields
// in the key log would let the Hub show calls per minute against Torn's limit of 100 per minute, how often reads come back
// from Torn's cache, and which tool made each call"). GET /l/apiusage.json?pages=1-10 (leaders; Site settings → 📈 API
// usage). Reads the HUB key's own request log (v2 key/log, 100 entries a page, newest first - each page is one call that
// shows up in the log too) and answers with totals only: per-minute counts, the busiest minute, the cached share, and
// counts by comment (which tool) and by request (section/selections, with one example of its parameters - no IPs, no
// keys). Torn's 100 / minute is per PLAYER across all their keys, so the Hub key's log is the Hub's part of it (the
// GitHub Actions key and the owner's own scripts show in their own key's log). Kept 60 s per page count.
// Torn doesn't document the log's field names here; the code reads the likely ones and sends back the first entry's field
// NAMES ("fields") so a mismatch shows on the page instead of silently counting nothing.
// =====================================================================================================
let APIU_CACHE = {};
async function apiUsage(env, url) {
  const J = (o, st) => Response.json(o, {status: st || 200, headers: {"Cache-Control": "no-store"}});
  if (!env.HUB_TORN_KEY) return J({error: "The Hub has no Torn key set (HUB_TORN_KEY)."});
  const pages = Math.max(1, Math.min(10, Number(url.searchParams.get("pages")) || 3)), now = Date.now();
  const c0 = APIU_CACHE[pages]; if (c0 && now - c0.at < 60e3) return J(c0.d);
  const rows = [];
  for (let i = 0; i < pages; i++) {
    let d;
    try {
      // API: Heart Breakers Hub - API usage check: the Hub key's own request log (v2 key/log, 100 entries)
      const r = await fetch(`https://api.torn.com/v2/key/log?limit=100&offset=${i * 100}&comment=${encodeURIComponent(API_COMMENT)}`,
        {headers: {Authorization: "ApiKey " + String(env.HUB_TORN_KEY).trim(), Accept: "application/json"}});
      d = await r.json();
    } catch (e) { if (!rows.length) return J({error: "Couldn't reach Torn just now - try again in a minute."}); break; }
    if (d && d.error) { if (!rows.length) return J({error: `Torn said: ${d.error.error || "error " + d.error.code}`}); break; }
    await rawKeep(env, "v2/key/log?offset=" + i * 100, d, "hub");     // 💾 kept as read (rawkeep.js)
    const lg = d && (d.log || d.logs || d.key_log);
    const list = Array.isArray(lg) ? lg : (lg && typeof lg === "object" ? Object.values(lg) : []);
    rows.push(...list);
    if (list.length < 100) break;
  }
  const ts = e => Number(e.timestamp || e.time || e.date) || 0;
  const cachedOf = e => e.is_cached === true || e.is_cached === 1 || e.cached === true;
  const sel = e => { const x = e.selections != null ? e.selections : e.selection; return Array.isArray(x) ? x.join(",") : String(x == null ? "" : x); };
  const req = e => `${String(e.type || e.section || "?")}${sel(e) ? " → " + sel(e) : ""}`;
  // (Dec 17 2026, user's screenshot: "0=[object Object]") Torn sends the parameters as a LIST of {name, value}-style pairs
  const params = e => { let p = e.parameters != null ? e.parameters : e.params;
    const kv = x => x && typeof x === "object" ? [x.name != null ? x.name : x.key != null ? x.key : x.parameter, x.value != null ? x.value : x.val] : [null, x];
    if (Array.isArray(p)) p = p.map(kv).filter(([k]) => k == null || !/key/i.test(String(k))).map(([k, v]) => k == null ? String(v) : `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`).join("&");
    else if (p && typeof p === "object") p = Object.entries(p).filter(([k]) => !/key/i.test(k)).map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`).join("&");
    return String(p || "").replace(/(^|&)key=[^&]*/gi, "").slice(0, 120); };
  const live = rows.filter(e => e && ts(e));
  const perMin = {}, byC = {}, byR = {};
  let cached = 0;
  for (const e of live) {
    const m = Math.floor(ts(e) / 60); perMin[m] = (perMin[m] || 0) + 1;
    const ch = cachedOf(e); if (ch) cached++;
    const c = String(e.comment || "(no comment)").slice(0, 60), q = req(e).slice(0, 80);
    const bc = byC[c] || (byC[c] = {n: 0, cached: 0}); bc.n++; if (ch) bc.cached++;
    const br = byR[q] || (byR[q] = {n: 0, cached: 0, p: params(e)}); br.n++; if (ch) br.cached++;
  }
  const mins = Object.keys(perMin).map(Number).sort((a, b) => a - b);
  const from = live.length ? Math.min(...live.map(ts)) : 0, to = live.length ? Math.max(...live.map(ts)) : 0;
  let peak = {min: 0, n: 0}; for (const m of mins) if (perMin[m] > peak.n) peak = {min: m * 60, n: perMin[m]};
  const span = Math.max(1, Math.round((to - from) / 60) + 1);
  // the last 60 minutes the log covers, oldest first (0 = no request that minute)
  const last = []; if (to) { const t0 = Math.floor(to / 60); for (let m = t0 - 59; m <= t0; m++) last.push(perMin[m] || 0); }
  const top = (o, k) => Object.entries(o).map(([name, v]) => Object.assign({name}, v)).sort((a, b) => b.n - a.n).slice(0, k);
  // (Dec 17 2026) + what went wrong in the Hub's last 3-minute run (oc_snap hub 'pull:errors' - step names + Torn's error
  // codes only), so a stalled reading (e.g. the loaned utilities) shows its cause here
  let errs = null, loans = null;
  // (Dec 17 2026) + the stored loaned-utilities reading: when its loans were read (at), when the row was last written
  // (as_of - the version the Suite compares) and how many loans - to tell a stale Hub reading from a Suite that ignores it
  try { const l = await ocSnapGet(env, "hub", "loans:util");
    if (l) loans = {at: Number((l.data || {}).at) || 0, as_of: Number(l.as_of) || 0, n: Array.isArray((l.data || {}).rows) ? l.data.rows.length : null}; } catch (x) { /* */ }
  try { const e = await ocSnapGet(env, "hub", "pull:errors"); errs = e ? {at: Number(e.as_of) || 0, list: Array.isArray(e.data) ? e.data.slice(0, 20) : []} : null; } catch (x) { /* */ }
  const d = {at: Math.floor(now / 1000), pages, n: live.length, from, to, span_min: span, avg: Math.round(live.length / span * 10) / 10, errs, loans,
             peak, cached, last60: last, last60_end: to ? Math.floor(to / 60) * 60 : 0,
             by_comment: top(byC, 15), by_request: top(byR, 25), fields: rows[0] ? Object.keys(rows[0]).slice(0, 20) : []};
  APIU_CACHE[pages] = {at: now, d};
  return J(d);
}
// =====================================================================================================
// 🧮 LEADERS' TORN READS WITH THEIR HUB KEY (Dec 14 2026, user: "Remove the API keys from Payout calculator and Message
// Builder, those should only use the APIs provided on the HUB site in your sharing tab"). The War payout calculator no
// longer takes a key: it asks GET /l/torn/<path>?<query> and the gatekeeper reads Torn with the signed-in leader's OWN
// stored key (the Limited key from sign-in - opened in memory only, never sent to the browser or logged). Only the
// selections the calculator needs (TORN_PROXY_OK) and their paging parameters; Torn's answer is passed back as is, and
// problems come back in Torn's own error shape so the page shows them the same way. The page keeps its own pace
// (700 ms between attack-log pages = under Torn's 100 calls / minute).
// =====================================================================================================
const TORN_PROXY_OK = /^faction\/(basic|rankedwars|attacks|\d{1,10}\/rankedwarreport)$/;
const TORN_PROXY_Q = new Set(["limit", "from", "to", "sort", "offset"]);
async function tornProxy(env, req, url, who, path) {
  const J = (o, st) => Response.json(o, {status: st || 200, headers: {"Cache-Control": "no-store"}});
  if (req.method !== "GET") return J({error: {code: 0, error: "GET only"}}, 405);
  if (!TORN_PROXY_OK.test(path)) return J({error: {code: 0, error: "Not available through the Hub"}}, 404);
  let e;
  try { const {data} = await readOptin(env, false); e = data.members[String(Number(who.id))]; }
  catch (x) { return J({error: {code: 0, error: "The Hub couldn't read your key just now - try again in a minute."}}); }
  if (!e || !e.k) return J({error: {code: 0, error: "No key stored on the Hub - sign in again with a Limited API key (it's stored when you sign in)."}});
  if (!tosOk(e.tos, TOS_V)) return J({error: {code: 0, error: "Agree to the key terms first - reload the Hub page."}});
  const q = new URLSearchParams();
  for (const [k, v] of url.searchParams) if (TORN_PROXY_Q.has(k)) q.set(k, String(v).slice(0, 20));
  q.set("comment", API_COMMENT);
  let key;
  try { key = await openKey(env, e.k); } catch (x) { return J({error: {code: 0, error: "Your stored key couldn't be opened - sign in again."}}); }
  try {
    // API: Heart Breakers Hub - War payout calculator: faction/<path> with the signed-in leader's own stored key
    const r = await fetch(`https://api.torn.com/v2/${path}?${q}`, {headers: {Authorization: "ApiKey " + key, Accept: "application/json"}});
    return new Response(await r.text(), {status: 200, headers: {"Content-Type": "application/json", "Cache-Control": "no-store"}});
  } catch (x) { return J({error: {code: 0, error: "Couldn't reach Torn just now - try again in a minute."}}); }
}
// live war readiness for leaders: every opted-in member with "ready" on, read with their own key
// (Nov 2026) members' keys are read AT MOST ONCE A MINUTE, and only because a leader has the War Readiness page open
// (it asks once a minute while visible). The last read is kept in D1 (oc_snap hub 'readiness') so every Worker
// instance shares that minute - nothing else reads readiness from Torn.
let READY_CACHE = {t: 0, v: null};
async function readinessCached(env) {
  if (READY_CACHE.v) return READY_CACHE;
  const s = env.OC_DB ? await ocSnapGet(env, "hub", "readiness").catch(() => null) : null;
  if (s && s.data) READY_CACHE = {t: Number(s.as_of) || 0, v: s.data};
  return READY_CACHE;
}
// War Readiness = the Hub-key readings (readinessHub) + readings members' scripts sent (SCRIPT SHARING) - per member
// the newest one is shown. Opening it also tells sharing scripts a leader is watching (sxReadyWatched).
async function readiness(env, ctx) {
  await sxReadyWatched(env);
  const base = await (await readinessHub(env, ctx)).json();
  const members = await currentMembers(env, ctx).catch(() => null);
  const sx = await sxReadyRows(env, members).catch(() => []);
  if (!sx.length) return Response.json(base, {headers: {"Cache-Control": "no-store"}});
  const at = Number(base.at) || Math.floor(Date.now() / 1000), rows = (base.members || []).slice();
  for (const r of sx) {
    // cooldowns are "seconds left" at the reading - move them to the page's reading time
    const shift = at - r.at;
    r.cd = Object.fromEntries(Object.entries(r.cd || {}).map(([k, v]) => [k, Math.max(0, v - shift)]));
    const i = rows.findIndex(x => String(x.id) === String(r.id));
    if (i < 0) rows.push(r);
    else if (rows[i].err || r.at >= at) rows[i] = r;           // the script's reading is newer (or the Hub's failed)
  }
  return Response.json(Object.assign({}, base, {members: rows}), {headers: {"Cache-Control": "no-store"}});
}
async function readinessHub(env, ctx) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (env.OC_DB) { const s = await ocSnapGet(env, "hub", "readiness").catch(() => null); if (s && s.data) READY_CACHE = {t: Number(s.as_of) || 0, v: s.data}; }
  if (READY_CACHE.v && Date.now() - READY_CACHE.t < 60e3) return Response.json(READY_CACHE.v, H);
  const {data} = await readOptin(env, false);
  const members = await currentMembers(env, ctx) || new Map();
  const ids = Object.keys(data.members).filter(i => data.members[i].ready && members.has(Number(i)));
  const rows = await Promise.all(ids.map(async i => {
    const m = members.get(Number(i)) || {};
    try {
      const d = await tornUser(await openKey(env, data.members[i].k), "bars,cooldowns,profile,refills");
      if (d.error) return {id: +i, name: m.name, err: d.error.error || "Torn error " + d.error.code};
      const bar = b => b ? {cur: b.current, max: b.maximum, full: b.fulltime || 0} : null;
      return {id: +i, name: m.name, position: m.position, energy: bar(d.energy), nerve: bar(d.nerve), happy: bar(d.happy), life: bar(d.life),
              cd: d.cooldowns || {}, refill: (d.refills || {}).energy_refill_used ?? null,
              status: d.status ? {state: d.status.state, desc: d.status.description, until: d.status.until} : null,
              last: (d.last_action || {}).timestamp || null};
    } catch (e) { return {id: +i, name: m.name, err: "couldn't read"}; }
  }));
  READY_CACHE = {t: Date.now(), v: {at: Math.floor(Date.now() / 1000), members: rows}};
  if (env.OC_DB) await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'readiness', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(READY_CACHE.t, JSON.stringify(READY_CACHE.v)).run().catch(() => {});
  return Response.json(READY_CACHE.v, H);
}


// =====================================================================================================
// OC OPTIMIZER - checkpoint pass-rate (CPR) sharing for the "OC Payout Optimizer" userscript (Nov 2026).
// Contract: project doc claude/oc-optimizer-worker-contract.md (the script already calls exactly this).
//   POST /oc/cpr          {key, env, name, roles}  -> upsert the CALLER's own row          -> {ok:true}
//   POST /oc/cpr/read     {key, env}               -> every member's row for that env, keyed by player_id
//   GET  /oc/cpr?env=&key=                         -> the same (OLD - key in the address; switched off with
//                                                     OC_GET_KEY_IN_URL once the script uses POST /oc/cpr/read)
//   POST /oc/cpr/delete   {key, env}               -> delete the CALLER's own row           -> {ok:true}
// Rules:
//   - auth = the member's own Torn key, checked with Torn (user/profile). player_id + faction come from Torn,
//     NEVER from the request body, so a member can only write / delete their own row. Heart Breakers only.
//   - the key is never stored: the key -> {player_id, faction_id, name} answer is cached for 10 minutes under
//     a SHA-256 of the key (KV "OC_KV" when bound, else the Cache API) so repeat calls don't re-ask Torn.
//   - env "test" | "prod" kept apart (part of the primary key). Writes: at most one per player per minute
//     (a faster repeat answers {ok:true, throttled:true} without writing - the script only needs non-error).
//   - key: in the request BODY (all POSTs - Nov 2026: reading moved to POST /oc/cpr/read so the key never sits in
//     a web address, where request logs could pick it up; PDA_httpPost sends bodies), or X-API-Key /
//     Authorization: Bearer headers. The GET's ?key= is only accepted while OC_GET_KEY_IN_URL is true.
//   - CORS for https://www.torn.com (fetch fallback / PDA WebView); OPTIONS -> 204.
//   Torn API calls carry comment=Heart Breakers Hub (API_COMMENT) like every other Hub call.
// Bindings (tools/deploy_site.sh creates them on the first deploy and applies gate/oc_schema.sql):
//   OC_DB  D1 database "hb-oc"     OC_KV  KV namespace "hb-oc-cache" (optional)
// =====================================================================================================
const OC_ENVS = new Set(["test", "prod"]);
// the old GET read with ?key= in the address: switched OFF (Nov 2026 - the script reads with POST /oc/cpr/read
// since v1.45.0); the GET now answers 410 "use POST /oc/cpr/read"
const OC_GET_KEY_IN_URL = false;
const OC_CACHE_SECS = 600;            // key -> identity cache (10 min)
const OC_WRITE_GAP_MS = 60 * 1000;    // one write per player per minute
const OC_MAX_ROLES = 500, OC_MAX_KEY_LEN = 120;
const OC_CORS = {"Access-Control-Allow-Origin": "https://www.torn.com", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                 "Access-Control-Allow-Headers": "Content-Type, X-API-Key, Authorization", "Access-Control-Max-Age": "86400",
                 "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow"};
const ocJson = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {...OC_CORS, "Content-Type": "application/json"}});
const ocErr = (status, error) => ocJson({ok: false, error}, status);

async function ocRoute(env, ctx, req, url, p) {
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: OC_CORS});
  if (!env.OC_DB) return ocErr(503, "OC sharing isn't set up yet");
  const del = p === "/oc/cpr/delete", read = p === "/oc/cpr/read";
  if (req.method === "GET" && p === "/oc/cpr") {
    if (!OC_GET_KEY_IN_URL) return ocErr(410, "use POST /oc/cpr/read");
    return ocRead(env, ctx, url.searchParams.get("env"), ocKey(req, url.searchParams.get("key")));
  }
  if (req.method !== "POST") return ocErr(405, "method not allowed");
  let body;
  try { body = await req.json(); } catch (e) { return ocErr(400, "body must be JSON"); }
  if (!body || typeof body !== "object") return ocErr(400, "body must be JSON");
  if (read) return ocRead(env, ctx, body.env, ocKey(req, body.key), body);
  return ocWrite(env, ctx, req, body, del);
}

// every member's shared rates for one env, keyed by player_id (both read routes)
async function ocRead(env, ctx, envName, key, body) {
    if (!OC_ENVS.has(envName)) return ocErr(400, "env must be test or prod");
    const id = await ocCaller(env, ctx, key, body);
    if (id.err) return ocErr(id.status, id.err);
    return ocJson(await ocRatesObj(env, envName));
}
// {player_id: {name, ts, roles}} for one env (POST /oc/cpr/read and /oc/bundle)
async function ocRatesObj(env, envName) {
    const {results} = await env.OC_DB.prepare("SELECT player_id, name, roles, ts FROM oc_cpr WHERE env = ? AND faction_id = ?")
      .bind(envName, Number(env.FACTION_ID)).all();
    const out = {};
    for (const r of results || []) {
      let roles = {};
      try { roles = JSON.parse(r.roles); } catch (e) {}
      out[String(r.player_id)] = {name: r.name, ts: r.ts, roles};
    }
    return out;
}

// publish (upsert) or delete the CALLER's own row
async function ocWrite(env, ctx, req, body, del) {
  if (!OC_ENVS.has(body.env)) return ocErr(400, "env must be test or prod");
  const id = await ocCaller(env, ctx, ocKey(req, body.key), body);
  if (id.err) return ocErr(id.status, id.err);
  const fid = Number(env.FACTION_ID);
  if (del) {
    await env.OC_DB.prepare("DELETE FROM oc_cpr WHERE env = ? AND faction_id = ? AND player_id = ?").bind(body.env, fid, id.player_id).run();
    await cprBump(env);                                        // (fix 4)
    await env.OC_DB.prepare("DELETE FROM oc_cpr_t WHERE env = ? AND faction_id = ? AND player_id = ?").bind(body.env, fid, id.player_id).run().catch(() => {});
    return ocJson({ok: true});
  }
  // roles: {"Crime|Role": integer 0-100}; anything else is refused (bad data never reaches the table)
  const roles = body.roles;
  if (!roles || typeof roles !== "object" || Array.isArray(roles)) return ocErr(400, "roles must be an object");
  const clean = {};
  const ks = Object.keys(roles);
  if (ks.length > OC_MAX_ROLES) return ocErr(400, "too many roles");
  for (const k of ks) {
    const v = roles[k];
    if (typeof k !== "string" || !k.includes("|") || k.length > OC_MAX_KEY_LEN) return ocErr(400, "bad role name");
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100) return ocErr(400, "pass rates must be 0-100");
    clean[k] = Math.round(v);
  }
  const now = Date.now();
  const last = await env.OC_DB.prepare("SELECT ts FROM oc_cpr WHERE env = ? AND faction_id = ? AND player_id = ?")
    .bind(body.env, fid, id.player_id).first();
  if (last && now - Number(last.ts) < OC_WRITE_GAP_MS) return ocJson({ok: true, throttled: true});
  // name: Torn's name for the key (the body's name is only a fallback) - nobody can label a row as someone else
  const name = String(id.name || body.name || "").slice(0, 40);
  // NEWEST PER ROLE (Nov 2026): merged over what's stored - the roles in this share replace their old values, roles
  // it doesn't include keep theirs (a share only covers the crimes the script could see) - and each shared role's
  // time is recorded (oc_cpr_t), so only the newest rate for each crime/role ever counts.
  const cur = await env.OC_DB.prepare("SELECT roles FROM oc_cpr WHERE env = ? AND faction_id = ? AND player_id = ?")
    .bind(body.env, fid, id.player_id).first();
  let old = {}; try { old = cur ? JSON.parse(cur.roles) || {} : {}; } catch (e) {}
  const cprCh = Object.keys(clean).some(k => old[k] !== clean[k]);   // (fix 4) a real change, worked out before the merge
  await env.OC_DB.prepare(
    "INSERT INTO oc_cpr (env, faction_id, player_id, name, roles, ts) VALUES (?, ?, ?, ?, json(?), ?) " +
    "ON CONFLICT (env, faction_id, player_id) DO UPDATE SET name = excluded.name, roles = excluded.roles, ts = excluded.ts")
    .bind(body.env, fid, id.player_id, name, JSON.stringify(Object.assign(old, clean)), now).run();
  if (cprCh) await cprBump(env); else CPR_PAGE.clear();       // (fix 4)
  await ocCprTimes(env, body.env, id.player_id, Object.keys(clean), now);
  if (body.env === "prod") await shareSrcMark(env, id.player_id, "oc", "ocopt").catch(() => {});   // shared from the OC Optimizer script
  return ocJson({ok: true});
}

// the key: X-API-Key / Authorization: Bearer header first, else the body / query value
function ocKey(req, fallback) {
  const h = req.headers.get("X-API-Key") || (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  return String(h || fallback || "").trim();
}

// key -> {player_id, faction_id, name}, cached 10 min under sha256(key) (the key itself is never stored)
// WHO IS CALLING (Nov 2026, claude/oc-optimizer-hub-identity-addendum.md - the user's decision): the script never
// sends its key. It resolves {pid, faction} from Torn itself and sends them; the Hub TRUSTS that identity, scoped to
// Heart Breakers. Extra (no Torn call): the pid must be on the faction's current roster (the feed's hourly copy) when
// the Hub has one - leader rights etc. always come from the Hub's own member list, never the client. A body without
// pid falls back to the old key check (transition only), and no key is ever logged or stored either way.
async function ocCaller(env, ctx, key, body) {
  if (body && body.pid != null) {
    const pid = Number(body.pid), fac = Number(body.faction);
    if (!Number.isInteger(pid) || pid <= 0) return {status: 400, err: "pid must be your Torn player id"};
    if (String(fac) !== String(env.FACTION_ID)) return {status: 403, err: "Heart Breakers members only"};
    let name = "";
    try {
      const ros = await ocSnapGet(env, "prod", "roster");
      const map = ros && ros.data;
      if (map && Object.keys(map).length) {
        if (map[String(pid)] == null) return {status: 403, err: "not on the Heart Breakers member list"};
        name = String(map[String(pid)] || "");
      }
    } catch (e) {}
    return {player_id: pid, faction_id: fac, name};
  }
  return ocIdentify(env, ctx, key);
}
async function ocIdentify(env, ctx, key) {
  if (!/^[A-Za-z0-9]{16}$/.test(key)) return {status: 401, err: "missing or invalid Torn API key"};
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode("hb-oc|" + key)))]
    .map(b => b.toString(16).padStart(2, "0")).join("");
  const cacheReq = new Request(`https://oc-id.cache/${hash}`);
  let who = null;
  try {
    if (env.OC_KV) who = await env.OC_KV.get(`id:${hash}`, "json");
    else { const c = await caches.default.match(cacheReq); if (c) who = await c.json(); }
  } catch (e) { who = null; }
  if (!who) {
    let d;
    try {
      const base = env.TORN_API_BASE || "https://api.torn.com";          // TORN_API_BASE: local tests only
      const r = await fetch(`${base}/user/?selections=profile&key=${encodeURIComponent(key)}&comment=${encodeURIComponent(API_COMMENT)}`);
      d = await r.json();
    } catch (e) { return {status: 502, err: "couldn't reach Torn"}; }
    if (d.error) {
      // 2 = incorrect key, 13/18 = key disabled / paused, 10 = owner in federal jail
      const bad = [2, 10, 13, 16, 18].includes(Number(d.error.code));
      return {status: bad ? 401 : 502, err: `Torn: ${d.error.error || "error " + d.error.code}`};
    }
    who = {player_id: Number(d.player_id), faction_id: Number((d.faction || {}).faction_id || 0), name: String(d.name || "")};
    const save = env.OC_KV ? env.OC_KV.put(`id:${hash}`, JSON.stringify(who), {expirationTtl: OC_CACHE_SECS})
      : caches.default.put(cacheReq, new Response(JSON.stringify(who), {headers: {"Cache-Control": `max-age=${OC_CACHE_SECS}`}}));
    ctx.waitUntil(save.catch(() => {}));
  }
  if (!who.player_id) return {status: 401, err: "Torn didn't return a player for that key"};
  if (String(who.faction_id) !== String(env.FACTION_ID)) return {status: 403, err: "Heart Breakers members only"};
  return who;
}


// =====================================================================================================
// OC MANAGEMENT (Nov 2026) - leaders turn crimes off for the OC Optimizer's suggestions and deploy Team Builder
// teams; the script asks POST /oc/plan for what applies to the CALLER.
//   D1 oc_config (env, k, v JSON, ts, by):  k = 'disabled' ["Crime", ...]   k = 'plan' {teams: [...], ...}
//   POST /oc/plan {key, env}   (script; key in the body, checked like /oc/cpr)
//        -> {ok:true, disabled:[...], assignment: null | {crime, position, team, rate, difficulty, deployed, key, by, ...}, plan_ts}
//        Only the caller's OWN assignment is returned - nobody else's.
//   Leaders (pass cookie, /l/oc/...):
//     GET  /l/oc/config.json?env=   -> {disabled, plan, disabled_ts, plan_ts, disabled_by, plan_by}
//     PUT  /l/oc/config  (X-HB-Save: 1) {env, k: "disabled"|"plan", v}   -> saved (by = the signed-in leader)
//     GET  /l/oc/rates.json?env=    -> the OC Optimizer's shared rates for that env (same shape as /oc/cpr/read)
//     POST /l/oc/refresh (X-HB-Save: 1)  -> starts a crime check now (crimes.yml, oc_refresh=1) so the active crimes are
//                                    current; ONE per minute for all leaders together (oc_config env 'all', k 'refresh')
//                                    -> {ok, next_at} or 429 {ok:false, retry_in (seconds)}
// =====================================================================================================
// 📣 CONTACT LOG (Nov 14 2026, user: "When a player is notified, leave a timestamp of when they were last contacted,
// their crime and role." + "it should show when a member has already been notified ... very visible on both the HUB
// script and webpage"): one entry {pid, crime, crime_id, role, how: chat|mail|sent} from OC Management's Notify tab
// (PUT oc/config k "contacted") or the Hub script's Notify card (op "oc_contacted") is merged into oc_config
// "contacted" = {pid: {at, crime, crime_id, role, how, by}} - the latest contact per member, shared by every leader.
// Entries older than 30 days are dropped; at most 500 members kept. ocSpawnAlerts hands it to the Hub script.
async function ocContactLog(env, envName, e, by) {
  const pid = Number(e.pid);
  const cur = (await ocConfig(env, envName)).contacted;
  const map = cur && typeof cur === "object" && !Array.isArray(cur) ? cur : {};
  const now = Date.now();
  map[String(pid)] = {at: now, crime: String(e.crime || "").slice(0, 80), crime_id: Number(e.crime_id) || null,
    role: String(e.role || "").slice(0, 40), how: ["chat", "mail", "sent"].includes(e.how) ? e.how : "sent", by: String(by || "").slice(0, 60)};
  for (const k of Object.keys(map)) if (!map[k] || !(now - Number(map[k].at) < 30 * 864e5)) delete map[k];
  const v = Object.fromEntries(Object.entries(map).sort((a, c) => c[1].at - a[1].at).slice(0, 500));
  CFG_MEMO.clear();   // (Nov 27 2026) settings memo
  await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by")
    .bind(envName, "contacted", JSON.stringify(v), now, String(by || "")).run();
  return map[String(pid)];
}
// SETTINGS MEMO (Nov 27 2026, user: "Do 1-3" - the settings read was the Hub's biggest database reader, ~64k rows a day):
// each Hub instance keeps an env's settings 15 s (CFG_MEMO) and hands out a deep copy (callers add fields / the planner
// edits plan.teams). Every oc_config write in this file clears it first, so a save is seen at once on that instance;
// other instances catch up within 15 s.
const CFG_MEMO = new Map();
async function ocConfig(env, envName) {
  const m = CFG_MEMO.get(envName);
  if (m && Date.now() - m.at < 15e3) return structuredClone(m.out);
  const out = await ocConfigRead(env, envName);
  CFG_MEMO.set(envName, {at: Date.now(), out: structuredClone(out)});
  return out;
}
async function ocConfigRead(env, envName) {
  const {results} = await env.OC_DB.prepare("SELECT k, v, ts, by FROM oc_config WHERE env = ?").bind(envName).all();
  const out = {disabled: [], plan: null};
  for (const r of results || []) {
    let v = null;
    try { v = JSON.parse(r.v); } catch (e) {}
    out[r.k] = v; out[r.k + "_ts"] = r.ts; out[r.k + "_by"] = r.by;
  }
  if (!Array.isArray(out.disabled)) out.disabled = [];
  out.rotate = [];   // ROTATION REMOVED (Nov 13 2026, user) - any saved rotated crimes are ignored
  return out;
}
// (ocLastRuns - who ran each rotated crime last - removed Nov 17 2026 with the rotation mix rule; user: "Users should
// be allowed to rejoin the same crimes always.")

async function ocPlanRoute(env, ctx, req) {
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: OC_CORS});
  if (!env.OC_DB) return ocErr(503, "OC sharing isn't set up yet");
  if (req.method !== "POST") return ocErr(405, "method not allowed");
  let body;
  try { body = await req.json(); } catch (e) { return ocErr(400, "body must be JSON"); }
  if (!body || !OC_ENVS.has(body.env)) return ocErr(400, "env must be test or prod");
  const id = await ocCaller(env, ctx, ocKey(req, body.key), body);
  if (id.err) return ocErr(id.status, id.err);
  return ocJson(await ocPlanObj(env, body.env, id));
}
// {ok, disabled, assignment, plan_ts} for the caller (POST /oc/plan and /oc/bundle)
async function ocPlanObj(env, envName, id) {
  // SCRIPT USERS (Nov 12 2026): the member asked for their assignment -> they'll see it. At most one row write an hour.
  if (id && Number(id.player_id)) await ocSeenTable(env).then(() => env.OC_DB.prepare("INSERT INTO oc_seen (env, pid, ts) VALUES (?, ?, ?) " +
    "ON CONFLICT (env, pid) DO UPDATE SET ts = excluded.ts WHERE oc_seen.ts < excluded.ts - 3600000")
    .bind(envName, Number(id.player_id), Date.now()).run()).catch(() => {});
  const cfg = await ocConfig(env, envName);
  const teamsCfg = (cfg.plan || {}).teams || [];
  // the feed's crimes (every 3 min + members' write-backs) - read once for every spawn / status check below
  const snap = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = ? AND ds = 'crimes'").bind(envName).first();
  let crimes = null;
  try { crimes = snap ? JSON.parse(snap.data) : null; } catch (e) { crimes = null; }
  // BIND TO LIVE INSTANCES (Nov 2026, claude/oc-optimizer-hub-liveteam-crimeid-addendum.md): a deployed team with no
  // crime_id whose crime already has live (Recruiting / Planning) instances is sent BOUND to one of them - 1:1, no two
  // teams share an instance - so the script can mark its seats on the right crime card. Teams left over (more teams
  // than instances) stay spawn with crime_id null. Done when the plan is sent (the stored plan isn't changed, so it
  // also works while Automatic is off). Best fit first: most of the team already seated in the instance, then most of
  // its roles open there, then the lowest instance id.
  const bound = new Map();                                 // team id -> {c: instance, slot: {pid: exact slot label}}
  if (crimes) {
    const live = crimes.filter(c => c && (c.status === "Recruiting" || c.status === "Planning"));
    const used = new Set(teamsCfg.filter(t => t.crime_id).map(t => String(t.crime_id)));
    const lab = sl => (sl.position_info && sl.position_info.label) || sl.position || "";
    const fit = (t, c) => {   // -> {seated, open, slot}
      const slot = {}, taken = new Set(); let seated = 0, open = 0;
      const ms = (t.roles || []).filter(r => r.pid != null);
      for (const r of ms) { const sl = (c.slots || []).find(x => x.user && Number(x.user.id) === Number(r.pid));
        if (sl) { slot[r.pid] = lab(sl); taken.add(lab(sl)); seated++; } }
      for (const r of ms) { if (slot[r.pid]) continue;
        const free = (c.slots || []).filter(x => !x.user && !taken.has(lab(x)) && ocBaseRole(lab(x)) === ocBaseRole(r.position));
        const sl = free.find(x => lab(x) === r.position) || free[0];
        if (sl) { slot[r.pid] = lab(sl); taken.add(lab(sl)); open++; } }
      return {seated, open, slot};
    };
    const byCrime = {};
    teamsCfg.filter(t => !t.crime_id && t.crime).forEach(t => (byCrime[t.crime] = byCrime[t.crime] || []).push(t));
    for (const [crime, ts] of Object.entries(byCrime)) {
      const pool = live.filter(c => c.name === crime && !used.has(String(c.id)));
      const pairs = [];
      ts.forEach(t => pool.forEach(c => { const f = fit(t, c); pairs.push({t, c, f}); }));
      pairs.sort((a, b) => (b.f.seated - a.f.seated) || (b.f.open - a.f.open) || (Number(a.c.id) - Number(b.c.id)));
      for (const p of pairs) {
        if (bound.has(p.t.id) || used.has(String(p.c.id))) continue;
        bound.set(p.t.id, {c: p.c, slot: p.f.slot}); used.add(String(p.c.id));
      }
    }
  }
  let assignment = null;
  const movedTo = await ocMovedTo(env, id && id.player_id);
  for (const t of teamsCfg) {
    for (const r of (t.roles || [])) {
      if (Number(r.pid) === Number(id.player_id)) {
        if (r.existing) continue;                           // already in that crime in Torn - nothing to do
        if (!ocSettled(t, r, Date.now(), movedTo)) continue;   // SETTLE: not announced until it has held for 30 minutes
        const b = bound.get(t.id);                          // a spawn team sent bound to a live instance (above)
        if (b && (b.c.slots || []).some(x => x.user && Number(x.user.id) === Number(r.pid))) continue;   // already seated there
        assignment = {crime: t.crime, position: (b && b.slot[r.pid]) || r.position, team: t.id, rate: r.rate ?? null,
                      difficulty: t.difficulty ?? null, deployed: cfg.plan_ts || null,
                      kind: b ? "live" : (t.kind || "spawn"), crime_id: b ? b.c.id : (t.crime_id || null),   // live: join THIS crime id + exact slot
                      queued: !!r.queued, free_at: r.queued ? r.free_at || null : null,
                      replaces: r.replaces || null,
                      // MOVING (Nov 13 2026): leave this crime first (planning not started there) - {crime_id, crime, position}
                      leave_first: r.leave || null};   // the slot is still held by this member until they leave   // QUEUE: join after the current crime pays out
      }
    }
  }
  // Spawn state (Nov 2026): teams are planned whether or not the crime is recruiting, so tell the member when
  // there's nothing to join yet. From the feed's crimes (every 3 min):
  //   recruiting   a Recruiting instance of the crime has at least one open slot
  //   role_open    a Recruiting instance has the member's role (base role, "#n" ignored) open
  //   spawn_needed !role_open -> the script warns "this crime needs to be spawned"
  // ASSIGNMENT NOTICES (Nov 10 2026, user: "Tell the user through the script. This can also happen when leadership
  // build teams."): `key` changes whenever the member's assignment changes (crime / exact slot / instance / queued),
  // whoever built it - so the script can show "New OC assignment" / "Your OC assignment changed" once per change.
  // `by` = who built the plan: "Automatic" (the Hub's planner) or the leader who deployed it on OC Management.
  if (assignment) {
    assignment.key = [assignment.crime, assignment.position, assignment.crime_id || "", assignment.queued ? "q" : ""].join("|");
    assignment.by = /^auto/i.test(String(cfg.plan_by || "")) ? "Automatic" : String(cfg.plan_by || "");
  }
  if (assignment) Object.assign(assignment, assignment.crime_id
    ? (() => { const c = (crimes || []).find(x => String(x.id) === String(assignment.crime_id));
        const open = !!(c && c.status === "Recruiting" && (c.slots || []).some(sl => !sl.user && ((sl.position_info && sl.position_info.label) || sl.position) === assignment.position));
        return {recruiting: !!(c && c.status === "Recruiting"), role_open: open, spawn_needed: false, crimes_as_of: snap ? Number(snap.as_of) : null}; })()
    : ocSpawnState(crimes, snap, assignment.crime, assignment.position));

  // ---- Crimes-tab addendum (Nov 2026, project doc claude/oc-optimizer-hub-crimestab-addendum.md) ----
  // is_leader: the key's player holds a leader position (the same LEADER_POSITIONS check as the Leaders Hub)
  const members = await currentMembers(env).catch(() => null);
  const me = members && members.get(Number(id.player_id));
  const is_leader = !!(me && isLeader(env, me.position));
  // teams: EVERY deployed team, visible to all members (the user approved showing the full roster). status per team:
  //   needs_spawn  no Recruiting / Planning instance of the crime
  //   recruiting   a Recruiting instance has at least one open slot
  //   spawned      instances exist but none has an open slot (full / planning)
  // pay per member per day + required items per role, from the planner's latest stats (every 3 min) - Nov 2026
  const ps = await ocSnapGet(env, "hub", "plan:stats").catch(() => null);
  const payDay = (ps && ps.data && ps.data.pay_day) || {}, payMin = (ps && ps.data && ps.data.pay_day_min) || {}, items = (ps && ps.data && ps.data.items) || {};
  const instMult = (ps && ps.data && ps.data.inst_mult) || {};
  const rotSet = new Set(cfg.rotate || []);
  const tpRow = await ocSnapGet(env, "hub", "tp:weights").catch(() => null), tpWts = (tpRow && tpRow.data) || null;
  const tpNames = tpWts ? tpWts.names : null, tpSucc = ((await ocSnapGet(env, "hub", "tp:success").catch(() => null)) || {}).data || null;
  const teams = teamsCfg.length ? teamsCfg.map(t0 => {
    const b = bound.get(t0.id);
    const t = b ? Object.assign({}, t0, {kind: "live", crime_id: b.c.id}) : t0;
    const inst = (crimes || []).filter(c => c && (t.crime_id ? String(c.id) === String(t.crime_id) : c.name === t.crime) && (c.status === "Recruiting" || c.status === "Planning"));
    const open = inst.some(c => c.status === "Recruiting" && (c.slots || []).some(sl => !sl.user));
    // TIME IN THE CRIME (Nov 12 2026): a live recruiting crime's pay per day is for whoever joins NOW (planning left
    // + 24 h per open slot) - the planner's stats.inst_mult scales the crime type's figure; spawn teams keep full days
    const mul = t.crime_id != null && instMult[String(t.crime_id)] ? instMult[String(t.crime_id)] : 1;
    // (Nov 15 2026 FIX, user: "Script is showing incorrect information" - Wessie shown "not joined" while seated in
    // #2460345): joined / slot were only read from the instance for teams the Hub BOUND this run; a team deployed with
    // its crime_id already set kept the plan's stale flags. Now any team with a live instance reads its real seats.
    const ci = b ? b.c : (t.crime_id != null ? (crimes || []).find(c => c && String(c.id) === String(t.crime_id)) : null);
    const seatOf = pid => ci ? (ci.slots || []).find(x => x.user && Number(x.user.id) === Number(pid)) : null;
    const labOf = sl => (sl.position_info && sl.position_info.label) || sl.position || "";
    const sc = v => v == null ? null : Math.round(v * mul);
    return {team: t.id, crime: t.crime, difficulty: t.difficulty ?? null, deployed: cfg.plan_ts || null,
            kind: t.kind || "spawn", crime_id: t.crime_id || null,
            pay_day: sc(payDay[t.crime]),                     // per member per day (the planner's figure = the best recorded)
            pay_day_min: sc(payMin[t.crime]),                 // ... the worst recorded - shown as a range "min-max"
            pay_day_max: sc(payDay[t.crime]),
            rotation: rotSet.has(t.crime),                    // a crime leaders rotate
            // ROLE WEIGHTS (Nov 2026): the team's weighted success (role-weighted average of its members' rates) and,
            // when the Hub has a tornprobability.com key, the calculated success chance (null = not available)
            success_weighted: tpWeighted(tpWts, t.crime, (t.roles || []).filter(r => r.pid != null && r.rate != null)),
            success: tpSucc ? tpSuccessOf(tpSucc, tpNames, t.crime, t.roles || []) : null,
            status: crimes == null ? null : !inst.length ? "needs_spawn" : open ? "recruiting" : "spawned",
            // UNFILLED ROLES (HB Suite 0.2.30, Nov 15 2026, user: "Show unfilled roles in the Deployed Crimes list."):
            // the plan's roles with nobody assigned - {position, weight, item, taken_by?}. taken_by = a member who sits
            // in that seat of the live crime without being on the plan's team (so it isn't really open).
            open: (t.roles || []).filter(r => r.pid == null).map(r => {
              const sl = ci ? (ci.slots || []).find(x => labOf(x) === r.position && x.user) : null;
              return {position: r.position, weight: (tpRoleShares(tpWts, t.crime, (t.roles || []).map(x => x.position)) || {})[r.position] ?? null,
                item: (items[t.crime] || {})[r.position] || null,
                taken_by: sl ? {pid: Number(sl.user.id), name: (members && members.get(Number(sl.user.id)) || {}).name || ("#" + sl.user.id)} : null}; }),
            members: (t.roles || []).filter(r => r.pid != null).map(r => ({position: ocBaseRole(r.position),
              weight: (tpRoleShares(tpWts, t.crime, (t.roles || []).map(x => x.position)) || {})[r.position] ?? null,   // (0.2.25) role weight %
              // bound team: the exact slot in ITS instance (the seat they're in, or the open seat for their role)
              slot: (seatOf(r.pid) && labOf(seatOf(r.pid))) || (b && b.slot[r.pid]) || r.position, pid: Number(r.pid),
              name: (members && members.get(Number(r.pid)) || {}).name || r.name || ("#" + r.pid), rate: r.rate ?? null,
              existing: ci ? !!seatOf(r.pid) : !!r.existing,
              joined: ci ? !!seatOf(r.pid) : !!r.joined,   // the live crime's seats win over the plan's flags
              queued: !!r.queued, free_at: r.queued ? r.free_at || null : null,
              replaces: r.replaces || null,
              item: (items[t.crime] || {})[r.position] || null}))};   // required item {id, name} for this role, or null   // replaces {pid, name}: a leader is swapping out the member in this slot
  }) : null;
  // delays: leaders only (gated here) - the timer's delay check (ocDelayCheck): ready crimes held up by a member
  let delays = [];
  if (is_leader) {
    const d = await ocSnapGet(env, "hub", "delays");
    delays = ((d && d.data) || []).map(x => {
      const t = teamsCfg.find(tm => tm.crime === x.crime && (tm.roles || []).some(r => x.members.some(m => Number(m.pid) === Number(r.pid))));
      return Object.assign({}, x, {team: t ? t.id : null});
    });
  }
  // sharing (Nov 2026): which CURRENT members share their CPR rates with the Hub (oc_cpr - the script's sync or the
  // opt-in key) and when they last did. Visible to every member (the user's choice). Rates themselves aren't sent.
  let sharing = null;
  if (members) {
    const {results} = await env.OC_DB.prepare("SELECT player_id, ts, LENGTH(roles) > 2 AS has FROM oc_cpr WHERE env = ? AND faction_id = ?")
      .bind(envName, Number(env.FACTION_ID)).all();
    const by = new Map((results || []).filter(r => r.has).map(r => [Number(r.player_id), Number(r.ts) || null]));
    // + who runs the script and has turned OC pass rates OFF (Nov 15 2026, user's fix 2: 'Show "script running,
    // sharing off"'): script = seen by the Hub in the last 3 days (oc_seen) or has script sharing settings (sx_share);
    // off = their saved choice is OC pass rates off
    const seen = await ocScriptSeen(env, envName).catch(() => ({}));
    const sx = new Map(((await env.OC_DB.prepare("SELECT pid, oc FROM sx_share").all().catch(() => ({results: []}))).results || []).map(r => [Number(r.pid), Number(r.oc)]));
    const vers = await sxVers(env);
    sharing = [...members.entries()].map(([pid, m]) => ({pid: Number(pid), name: (m && m.name) || ("#" + pid),
      sharing: by.has(Number(pid)), last: by.get(Number(pid)) || null, ver: (vers[String(pid)] || {}).ver || null, pda: !!(vers[String(pid)] || {}).pda,
      script: seen[String(pid)] != null || sx.has(Number(pid)), off: sx.get(Number(pid)) === 0}))
      .sort((a, b) => (a.sharing - b.sharing) || a.name.localeCompare(b.name));
  }
  // JOIN NOW (Nov 12 2026, user: 'a "Join Now" pay per day rate that can be given to members to encourage them to
  // join these roles'; project doc claude/oc-optimizer-hub-joinnow-addendum.md): for every RECRUITING crime with
  // at least one member in it and an open slot - the pay per member per day for whoever joins now (cut / days to
  // payout = planning left + 24 h per open slot + later chain crimes; the planner's stats.inst_days / inst_mult)
  // next to the crime's normal rate. join_now {crime_id: {crime, pay_day, pay_day_min, normal, normal_min, days, mult}}
  // and assignment.join_now (a live, not-queued assignment).
  const instDays = (ps && ps.data && ps.data.inst_days) || {};
  const join_now = {};
  for (const c of crimes || []) {
    if (!c || c.status !== "Recruiting" || !(c.slots || []).some(sl => sl.user) || !(c.slots || []).some(sl => !sl.user)) continue;
    const id = String(c.id), m = Number(instMult[id]) || 0, hi = payDay[c.name], lo = payMin[c.name];
    if (!m || !hi) continue;
    join_now[id] = {crime: c.name, pay_day: Math.round(hi * m), pay_day_min: lo != null ? Math.round(lo * m) : null,
                    normal: hi, normal_min: lo ?? null, days: Number(instDays[id]) || null, mult: Math.round(m * 100) / 100};
  }
  if (assignment && assignment.crime_id != null && !assignment.queued && join_now[String(assignment.crime_id)])
    assignment.join_now = join_now[String(assignment.crime_id)];
  // (Nov 15 2026, user: 'Hide "Sharing CPR Rates" section to only leaders.') the who-shares list goes to leaders only
  return {ok: true, disabled: cfg.disabled, assignment, plan_ts: cfg.plan_ts || null, is_leader, teams, delays, sharing: is_leader ? sharing : null, join_now,
          weights_at: tpRow ? Number(tpRow.as_of) || null : null};   // when the role weights were last fetched (null = none yet)
}
function ocSpawnState(crimes, snap, crime, position) {
  if (!crimes) return {recruiting: null, role_open: null, spawn_needed: null};
  const want = ocBaseRole(position);
  let recruiting = false, roleOpen = false;
  for (const c of crimes) {
    if (!c || c.name !== crime || c.status !== "Recruiting") continue;
    for (const sl of c.slots || []) {
      if (sl.user) continue;
      recruiting = true;
      if (ocBaseRole((sl.position_info && sl.position_info.label) || sl.position) === want) roleOpen = true;
    }
  }
  return {recruiting, role_open: roleOpen, spawn_needed: !roleOpen, crimes_as_of: Number(snap.as_of)};
}

// a plan's teams, checked + trimmed (leaders' Deploy and the automatic planner) - see gate/oc_planner.js for the shape
function ocCleanTeams(teams) {
  return (teams || []).slice(0, 100).map(t => ({id: String(t.id || "").slice(0, 40), crime: String(t.crime || "").slice(0, 80),
    difficulty: Number(t.difficulty) || null, kind: t.kind === "live" ? "live" : "spawn",
    crime_id: t.kind === "live" && t.crime_id != null ? Number(t.crime_id) || null : null, lock: !!t.lock,
    // SPAWN HOLD (spawn teams) {since, until} ms; NO-SHOWS {pid: ms} kept out of this crime instance (oc_planner.js)
    hold: t.kind !== "live" && t.hold && Number(t.hold.until) ? {since: Number(t.hold.since) || 0, until: Number(t.hold.until)} : null,
    // TEAM SUCCESS for display (planner, Nov 13 2026): % and whether it's tornprobability's calculated chance
    succ: t.succ != null && isFinite(Number(t.succ)) ? Number(t.succ) : null, succ_calc: !!t.succ_calc,
    noshow: t.noshow && typeof t.noshow === "object" ? Object.fromEntries(Object.entries(t.noshow).slice(0, 20).filter(([k, v]) => Number(k) && Number(v)).map(([k, v]) => [String(Number(k)), Number(v)])) : null,
    roles: (Array.isArray(t.roles) ? t.roles : []).slice(0, 10).map(r => ({position: String(r.position || "").slice(0, 40),
      pid: r.pid == null ? null : Number(r.pid) || null, name: String(r.name || "").slice(0, 40),
      rate: r.rate == null ? null : Math.round(Number(r.rate)) || 0, src: r.src ? String(r.src).slice(0, 20) : null,
      existing: !!r.existing, joined: !!r.joined,
      queued: !!r.queued, free_at: r.queued && Number(r.free_at) ? Number(r.free_at) : null,   // QUEUE: still in a Planning crime
      since: !r.existing && Number(r.since) ? Number(r.since) : null,                        // NO-SHOW clock (reservation made)
      replaces: r.replaces && Number(r.replaces.pid) ? {pid: Number(r.replaces.pid), name: String(r.replaces.name || "").slice(0, 40)} : null,
      // MOVING (Nov 13 2026): this member sits in another crime (planning not started) and leaves it to take this seat
      leave: r.leave && Number(r.leave.crime_id) ? {crime_id: Number(r.leave.crime_id), crime: String(r.leave.crime || "").slice(0, 80),
        position: String(r.leave.position || "").slice(0, 40)} : null}))}));
}

async function ocLeaderRoute(env, req, url, who, sub) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (!env.OC_DB) return Response.json({ok: false, error: "OC storage isn't set up yet"}, {status: 503});
  if (req.method === "GET" && (sub === "config.json" || sub === "rates.json")) {
    const envName = url.searchParams.get("env");
    if (!OC_ENVS.has(envName)) return Response.json({ok: false, error: "env must be test or prod"}, {status: 400});
    if (sub === "config.json") { const c = await ocConfig(env, envName);
      // (c.last_runs removed Nov 17 2026 - the rotation mix rule is gone: members may always rejoin the same crimes)
      c.delays = ((await ocSnapGet(env, "hub", "delay-stats").catch(() => null)) || {}).data || {};   // members' delay record
      c.reconfigured = ((await ocSnapGet(env, "hub", "plan:reconfigured").catch(() => null)) || {}).data || null;   // last reconfigure
      const pst = await ocSnapGet(env, "hub", "plan:stats").catch(() => null);
      c.auto_run = Number((pst || {}).as_of) || null;                                     // last automatic run (ms)
      c.auto_reason = ((pst && pst.data) || {}).reason || null;                            // TRIGGERS: why it ran
      // 📡 DATA SOURCES: how old each shared reading is and who supplied it (a member's Suite, or the Hub's own check)
      c.sources = ((await env.OC_DB.prepare("SELECT env, ds, as_of, by FROM oc_snap WHERE (env = 'prod' AND ds IN ('crimes','roster')) OR (env = 'hub' AND ds IN ('recent','now','war:feed'))")
        .all().catch(() => ({results: []}))).results || []).map(r => ({ds: r.ds, at: Number(r.as_of) || 0, by: r.by === "hub" ? "" : String(r.by || "").replace(/\s*\[\d+\].*$/, "")}));
      c.vers = await sxVers(env);                                    // Suite version per member (Sharing tab)
      c.suite_latest = SUITE_LATEST;
      { const ls = await ocSnapGet(env, "hub", "feed:lease").catch(() => null);          // 🛰 who feeds the crime list (ocFeedSx)
        c.feed = ls && ls.data ? {name: ls.data.name || "", at: ls.as_of || Number(ls.data.last) || null, live: Date.now() - ls.as_of < OC_FEED_LEASE_MS} : null; }
      c.auto_every = ((pst && pst.data) || {}).every || null;                              // scheduled interval (ms)
      const tpw = await ocSnapGet(env, "hub", "tp:weights").catch(() => null);
      c.weights = (tpw && tpw.data && tpw.data.weights) || null;                                                     // role weights
      c.tp_names = (tpw && tpw.data && tpw.data.names) || null;                                                      // role order
      c.success = ((await ocSnapGet(env, "hub", "tp:success").catch(() => null)) || {}).data || null;               // team success (CalculateSuccess)
      c.script_seen = await ocScriptSeen(env, envName);                                                              // {pid: ms} OC script users
      { let fc = []; try { const fs = await env.OC_DB.prepare("SELECT data FROM oc_snap WHERE env = 'prod' AND ds = 'crimes'").first();   // (Nov 22 2026) 📣 Notify top crimes
          const d = fs ? JSON.parse(fs.data) : []; fc = Array.isArray(d) ? d : (d.crimes || []); } catch (e) {}
        c.oc_top = envName === "prod" ? await ocNotifyTop(env, c, fc).catch(() => []) : [];
        c.notify_defaults = {top: NOTIFY_TOP_DEFAULT, invite: INVITE_DEFAULT_TPL}; }   // (Nov 23 2026) the built-in wording (editor boxes)
      c.hold_log = ((((await ocSnapGet(env, "hub", "plan:stats").catch(() => null)) || {}).data) || {}).hold_log || {};   // spawn hold cooldowns
      return Response.json(c, H); }
    // (fix 4, Nov 19 2026) kept CPR_PAGE_MS per Worker instance, cleared on any rate write here
    const hit = CPR_PAGE.get(envName);
    if (hit && Date.now() - hit.at < CPR_PAGE_MS) return Response.json(hit.out, H);
    const {results} = await env.OC_DB.prepare("SELECT c.player_id, c.name, c.roles, c.ts, t.t AS rt FROM oc_cpr c LEFT JOIN oc_cpr_t t " +
      "ON t.env = c.env AND t.faction_id = c.faction_id AND t.player_id = c.player_id WHERE c.env = ? AND c.faction_id = ?")
      .bind(envName, Number(env.FACTION_ID)).all();
    const out = {};
    for (const r of results || []) { let roles = {}, t = {}; try { roles = JSON.parse(r.roles); } catch (e) {} try { t = r.rt ? JSON.parse(r.rt) : {}; } catch (e) {}
      out[String(r.player_id)] = {name: r.name, ts: r.ts, t, roles}; }   // t: {"Crime|Role": ms} when each role was read
    CPR_PAGE.set(envName, {at: Date.now(), out});
    return Response.json(out, H);
  }
  // GET /l/oc/crimes.json?env= -> the feed's crimes {as_of, crimes} (recruiting + planning, every 3 min) - the
  // OC Management page's "needs to be spawned" warnings
  if (req.method === "GET" && sub === "crimes.json") {
    const envName = url.searchParams.get("env");
    if (!OC_ENVS.has(envName)) return Response.json({ok: false, error: "env must be test or prod"}, {status: 400});
    const r = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = ? AND ds = 'crimes'").bind(envName).first();
    return new Response(`{"as_of":${r ? Number(r.as_of) : 0},"crimes":${r ? r.data : "[]"}}`,
                        {headers: {"Content-Type": "application/json", "Cache-Control": "no-store"}});
  }
  // GET /l/oc/summaries.json?env= -> {summaries, prices} - the same payout data the OC Optimizer script uses, so the
  // OC Management page shows the SAME pay per day (max payout recorded, Nov 2026)
  // GET /l/oc/shadow.json -> the latest 🔬 Shadow comparison (leaders' folder; see ocShadowReport)
  if (req.method === "GET" && sub === "shadow.json") {
    const sh = await ocSnapGet(env, "hub", "plan:shadow").catch(() => null);
    return Response.json({ok: true, shadow: (sh && sh.data) || null}, H);
  }
  if (req.method === "GET" && sub === "summaries.json") {
    const envName = url.searchParams.get("env");
    if (!OC_ENVS.has(envName)) return Response.json({ok: false, error: "env must be test or prod"}, {status: 400});
    // + roster (Nov 17 2026, user: "share the database with the hubs roster"): OC Management takes its member list
    // from the Hub's roster (every 3 minutes) and its history pass rates from summaries.memberRates, instead of the
    // copy built into the page every 3 hours / the Refresh button's GitHub run
    const {results} = await env.OC_DB.prepare("SELECT ds, data, as_of FROM oc_snap WHERE env = ? AND ds IN ('summaries', 'prices', 'roster')").bind(envName).all();
    const by = {}, at = {};
    (results || []).forEach(r => { by[r.ds] = r.data; at[r.ds] = Number(r.as_of) || 0; });
    // Recruits are left out of the page's member list (ocRecruitIds)
    if (by.roster) try { const rec = await ocRecruitIds(env); if (rec.size) by.roster = JSON.stringify(ocNoRecruits(JSON.parse(by.roster), rec)); } catch (e) { /* the full roster */ }
    return new Response(`{"summaries":${by.summaries || "null"},"prices":${by.prices || "null"},"roster":${by.roster || "null"},"roster_at":${at.roster || 0}}`,
                        {headers: {"Content-Type": "application/json", "Cache-Control": "no-store"}});
  }
  // 📨 FILL HANDOFF (Nov 23 2026) - OC Management saves the message its button is about to open in Torn (ocFillPut)
  if (req.method === "POST" && sub === "fill") {
    if (req.headers.get("X-HB-Save") !== "1") return new Response("Missing header", {status: 400});
    return Response.json(await ocFillPut(env, who, await req.json().catch(() => null)), H);
  }
  if (req.method === "POST" && sub === "refresh") {
    if (req.headers.get("X-HB-Save") !== "1") return new Response("Missing header", {status: 400});
    const now = Date.now(), GAP = 60 * 1000;
    const last = await env.OC_DB.prepare("SELECT ts FROM oc_config WHERE env = 'all' AND k = 'refresh'").first();
    if (last && now - Number(last.ts) < GAP)
      return Response.json({ok: false, retry_in: Math.ceil((GAP - (now - Number(last.ts))) / 1000)}, {status: 429, headers: H.headers});
    CFG_MEMO.clear();   // (Nov 27 2026) settings memo
    await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('all', 'refresh', '{}', ?, ?) " +
      "ON CONFLICT (env, k) DO UPDATE SET ts = excluded.ts, by = excluded.by").bind(now, `${who.name} [${who.id}]`).run();
    if (!env.GH_DISPATCH) return Response.json({ok: false, error: "can't start a crime check (no dispatch token)"}, {status: 503});
    const r = await fetch(`https://api.github.com/repos/${CODE_REPO}/actions/workflows/crimes.yml/dispatches`, {
      method: "POST", body: JSON.stringify({ref: "main", inputs: {oc_refresh: "1"}}),
      headers: {Authorization: "Bearer " + env.GH_DISPATCH, Accept: "application/vnd.github+json", "User-Agent": "hb-gate",
                "Content-Type": "application/json"}});
    if (!r.ok) return Response.json({ok: false, error: "couldn't start a crime check (" + r.status + ")"}, {status: 502});
    return Response.json({ok: true, next_at: now + GAP}, H);
  }
  // UPDATE NOW (Nov 12 2026, user: 'a "Update" button for leadership to trigger a manual update'): reads the
  // crimes from Torn (1 call, the same read as the 3-minute beat) and rebuilds the plan at once. Once a minute.
  if (req.method === "POST" && sub === "update") {
    if (req.headers.get("X-HB-Save") !== "1") return new Response("Missing header", {status: 400});
    const now = Date.now(), last = await ocSnapGet(env, "hub", "plan:update").catch(() => null);
    if (last && now - Number(last.as_of) < 60000) return Response.json({ok: false, error: "Updated less than a minute ago - try again shortly."}, {status: 429});
    await ocSnapPut(env, "hub", "plan:update", now, "{}", who.name || "leader").run();
    const cfg0 = await ocConfig(env, "prod");
    if (Object.assign({}, OC_OPTS_DEFAULT, cfg0.opts || {}).auto === false)
      return Response.json({ok: false, error: "Automatic assignment is off - turn it on in the Team Builder ⚙️ Settings, or Deploy a plan."}, {status: 409});
    let crimes;
    try {
      // API: Heart Breakers Hub - OC Management "Update now" (faction crimes, 1 call)
      const d = await ocTorn(env, "faction/crimes?cat=available&limit=100&sort=ASC");
      crimes = (d.crimes || []).map(ocFeedCleanCrime);
      await env.OC_DB.batch(["prod", "test"].map(e => ocSnapPut(env, e, "crimes", now, JSON.stringify(crimes), "hub")));
    } catch (e) {
      const snap = await ocSnapGet(env, "prod", "crimes").catch(() => null); crimes = (snap && snap.data) || null;   // Torn down: last read
    }
    if (!crimes) return Response.json({ok: false, error: "Couldn't read the crimes right now."}, {status: 502});
    await ocAutoPlan(env, crimes, now, {force: true, by: who.name || ""});
    return Response.json({ok: true, at: now}, H);
  }
  if (req.method === "PUT" && sub === "config") {
    if (req.headers.get("X-HB-Save") !== "1") return new Response("Missing header", {status: 400});
    let b;
    try { b = await req.json(); } catch (e) { return Response.json({ok: false, error: "body must be JSON"}, {status: 400}); }
    if (!b || !OC_ENVS.has(b.env) || !["disabled", "plan", "opts", "rotate", "notify", "notify_top", "invite", "contacted", "loan_ignore"].includes(b.k)) return Response.json({ok: false, error: "bad request"}, {status: 400});
    let v = b.v;
    if (b.k === "loan_ignore") {                               // (Dec 7 2026) 🚫 faction loan ignore list - the whole list
      if (!Array.isArray(v)) return Response.json({ok: false, error: "loan_ignore must be a list"}, {status: 400});
      return Response.json({ok: true, loan_ignore: await loanIgnSave(env, v, `${who.name} [${who.id}]`)}, H);
    }
    if (b.k === "contacted") {
      // 📣 CONTACT LOG (Nov 14 2026) - see ocContactLog; the page sends ONE entry {pid, crime, crime_id, role, how}
      const e = v && typeof v === "object" ? v : {};
      if (!(Number(e.pid) > 0)) return Response.json({ok: false, error: "pid required"}, {status: 400});
      await ocContactLog(env, b.env, e, `${who.name} [${who.id}]`);
      return Response.json({ok: true}, H);
    }
    if (b.k === "rotate") v = [];   // ROTATION REMOVED (Nov 13 2026, user) - nothing is rotated any more
    if (b.k === "disabled" || b.k === "rotate") {
      // disabled: crimes switched off; rotate (Nov 2026): crimes leaders ROTATE (the page adds their prerequisites)
      if (!Array.isArray(v)) return Response.json({ok: false, error: b.k + " must be a list"}, {status: 400});
      v = [...new Set(v.map(x => String(x).slice(0, 80)))].slice(0, 200);
    } else if (b.k === "notify" || b.k === "notify_top") {
      // (Nov 22 2026) notify_top = the TOP CRIMES wording ({name} {crimes} {count} {link} {scripts} {hub}); the old
      // "notify" (one assigned seat) is no longer used - kept so an old page can't error
      // 📣 NOTIFY MESSAGES (Nov 13 2026, user: leaders edit the default chat / mail wording) - {chat, subject, mail}
      // plain text with fill-ins ({name} {crime} {role} {crime_id} {link} {scripts} {hub}); blank = the built-in wording.
      // OC Management's Notify tab and the Hub script (live "spawn" notify_tpl) both use it.
      v = v && typeof v === "object" ? v : {};
      const t = (x, max) => typeof x === "string" ? x.replace(/\r/g, "").slice(0, max) : "";
      v = {chat: t(v.chat, 600), subject: t(v.subject, 120), mail: t(v.mail, 3000)};
    } else if (b.k === "invite") {
      // ✉ SCRIPT INVITE (Nov 15 2026, user: "Add an editor for the text to the hub. This should be linked under the
      // management page."): the mail leaders send to members with no script from the Suite's Sharing CPR rates list
      // (✉ Notify) - {subject, mail}, fill-ins {name} {scripts} {hub}; blank = the built-in wording. Edited on OC
      // Management's Notify tab; the Suite gets it with live "deployed" (invite_tpl).
      v = v && typeof v === "object" ? v : {};
      const t = (x, max) => typeof x === "string" ? x.replace(/\r/g, "").slice(0, max) : "";
      v = {subject: t(v.subject, 120), mail: t(v.mail, 3000)};
    } else if (b.k === "opts") {
      // Team Builder settings - the gatekeeper's automatic planner uses the same ones (ocAutoPlan)
      const n = (x, lo, hi, d) => { x = Number(x); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
      v = v && typeof v === "object" ? v : {};
      v = {target: n(v.target, 0, 100, 75), minRole: n(v.minRole, 0, 100, 65),
           // WEIGHT-SCALED MINIMUM (Nov 12 2026): lowest rate for a 0%-weight role, null = off (oc_planner.js floorOf)
           // removed Nov 17 2026 (user), BACK (Dec 7 2026, user: "Could we readd the weight pass allowance for the OC Planner? Allowing lower pass rates for low weight crimes."): empty = off, never at / above minRole
           minZero: v.minZero == null || v.minZero === "" || !(Number(v.minZero) < n(v.minRole, 0, 100, 65)) ? null : n(v.minZero, 0, 100, null),
           cap: n(v.cap, 50, 100, 85), includeBusy: !!v.includeBusy,   // "chains" option removed Nov 12 2026
           // members' share of the payout: null = each crime's recorded payout % (default), or a fixed % for every crime
           share: v.share == null || v.share === "" ? null : n(v.share, 0, 100, null),
           queueHours: 0,    // QUEUE REMOVED (Nov 13 2026, user: "Remove the queue options") - always 0
           // SPAWN HOLDS (Nov 12 2026): hold qualifying members for a better-paying crime that needs spawning this many
           // hours (0 = off); NO-SHOWS: a reservation not joined after this many hours is released (0 = off). oc_planner.js
           holdHours: 0, noShowHours:   /* SPAWN HOLDS REMOVED Nov 13 2026 (user) - always 0 */ n(v.noShowHours, 0, 72, 6),
           // AUTOMATIC (Nov 2026): the Hub keeps the live plan up to date every 3 minutes (default on); off = the plan
           // only changes when a leader deploys one
           auto: v.auto !== false,
           // AUTOMATIC TIMER (Nov 2026): how often the Hub re-plans, in minutes - 3 (the Worker timer's own beat) to 60
           // (Nov 17 2026, user: "Remove the options under 10 minutes.") the scheduled re-plan is 10-60 minutes; changes
           // (crimes, members, settings, rates) still rebuild the plan at once (ocTriggers)
           autoMinutes: Math.round(n(v.autoMinutes, OC_AUTO_MIN, 60, OC_AUTO_MIN)),
           // 🛡 SAFEGUARDS on moves (Nov 16 2026): on/off, % more pay per day a move must give, hours between moves for
           // one member, hours before they may be sent back to the crime they left, never out of a crime that needs them
           safeOn: v.safeOn !== false, safeGain: Math.round(n(v.safeGain, 0, 100, 10)), safeCooldown: Math.round(n(v.safeCooldown, 0, 168, 24)),
           safeBack: Math.round(n(v.safeBack, 0, 336, 72)), safeProtect: v.safeProtect !== false,
           // 🔬 SHADOW SETTINGS (Nov 16 2026): only the Shadow plan reads these (see ocAutoPlan) - underperforming alert %,
           // lowest allowed % of a member's best pay (0 = off), hours ahead a crime counts as "pausing soon"
           shAlert: Math.round(n(v.shAlert, 0, 100, 75)), shMin: Math.round(n(v.shMin, 0, 100, 50)), shPause: Math.round(n(v.shPause, 1, 72, 12)),
           // LINE-UP (Nov 16 2026, user: no more all-or-nothing; fill "as planning opens up for each role"): how many
           // members a crime may have lined up (still to plan + reserved) before it stops taking more. 0 = no limit.
           lineUp: Math.round(n(v.lineUp, 0, 10, 2))};
    } else if (b.k === "contacted") {
      // (built above - the merged contact log)
    } else {
      if (!v || typeof v !== "object" || !Array.isArray(v.teams)) return Response.json({ok: false, error: "plan must have teams"}, {status: 400});
      v = {teams: ocCleanTeams(v.teams)};
    }
    const text = JSON.stringify(v);
    if (text.length > 200000) return Response.json({ok: false, error: "too large"}, {status: 413});
    const prevShare = b.k === "opts" ? (((await ocConfig(env, b.env)).opts || {}).share ?? null) : null;
    CFG_MEMO.clear();   // (Nov 27 2026) settings memo
    await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by")
      .bind(b.env, b.k, text, Date.now(), `${who.name} [${who.id}]`).run();
    // the members' share changed -> the summaries' net values (valueMin/Avg/Max) are worked out again now
    if (b.k === "opts" && prevShare !== (v.share ?? null)) await ocSummariesSave(env, b.env).catch(() => {});
    if (b.k === "plan" && b.env === "prod") await busNote(env, null, "plan", Date.now());   // 📡 HUB PUSH: a leader changed the plan
    return Response.json({ok: true}, H);
  }
  return new Response("Not found", {status: 404});
}


// =====================================================================================================
// OC DATA FEED (Nov 2026) - project doc claude/oc-optimizer-hub-datafeed-contract.md
// The Hub is the single source of faction-wide OC data for the OC Optimizer script: it pulls from Torn ITSELF
// (this Worker's timer, every 3 minutes, with the faction key HUB_TORN_KEY - a Worker secret copied from the
// site's GitHub secret by tools/deploy_site.sh) and serves it to members; members' own Torn pulls are written
// back so the shared copy is as fresh as the latest member who looked.
//   Datasets (per env; the Hub's pulls go to BOTH test and prod):
//     crimes   faction/crimes?cat=available (recruiting + planning) - every 3 min          -> oc_snap
//     history  faction/crimes?cat=successful, newest first until a known id - every 30 min -> oc_hist (row per crime)
//     roster   faction/members -> {id: name} - hourly                                     -> oc_snap
//     catalog  torn/organizedcrimes, as Torn returns it - weekly                          -> oc_snap
//     prices   torn/items for every reward item id in history -> {id: {name, price = market × 0.95}} - daily after
//              00:10 TCT, plus any newly seen id on the next run                                     -> oc_snap
//   OPEN-SLOT checkpoint_pass_rate and item_requirement.is_available are the PULLING key's own view, so they're
//   blanked (null) on every stored crime - the script fills the member's own rates from /oc/cpr/read.
//   POST /oc/snapshot/read  {key, env, have: {crimes, history, roster, catalog, prices}}  (as_of ms the client has)
//        -> {ok, <dataset>: {as_of, data}, ...} only datasets newer than have (crimes, roster, catalog, prices,
//           summaries). The history row-delta was retired (Nov 2026) - raw history is POST /oc/history on demand.
//   POST /oc/snapshot/write {key, env, as_of, crimes?, history?, roster?, catalog?, prices?}
//        -> each dataset stored only if as_of > the stored as_of (latest wins; as_of in the future = now);
//           history rows are added by id. One write per member per minute ({ok, throttled:true} otherwise).
//           Checks (bad data is dropped, not stored): crime names must be in the catalog, slot members in the
//           roster, sizes capped. -> {ok, stored: [...], dropped: [...]}
//   POST /oc/bundle {key, env, have} -> {ok, snapshot: <as read>, rates: <as /oc/cpr/read>, plan: <as /oc/plan>}
// API: Hub pull ~25 calls/hour on HUB_TORN_KEY (comment=Heart Breakers Hub, key in the Authorization header),
//      + 20/hour for the homepage's Right now (faction?selections=chain,wars, every run - Nov 12 2026).
// =====================================================================================================
const FEED_SETS = ["crimes", "roster", "catalog", "prices"];
const FEED_EVERY = {crimes: 0, history: 6 * 3600e3, roster: 60 * 60e3, catalog: 7 * 24 * 3600e3, prices: 24 * 3600e3};
const FEED_HIST_MAX = 500;                    // most history rows in one read
const FEED_MAX_BODY = 1500000;                // write-back body limit (bytes)

async function ocFeedRoute(env, ctx, req, p) {
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: OC_CORS});
  if (!env.OC_DB) return ocErr(503, "OC sharing isn't set up yet");
  if (req.method !== "POST") return ocErr(405, "method not allowed");
  const raw = await req.text();
  if (raw.length > FEED_MAX_BODY) return ocErr(413, "too much data");
  let body;
  try { body = JSON.parse(raw); } catch (e) { return ocErr(400, "body must be JSON"); }
  if (!body || typeof body !== "object" || !OC_ENVS.has(body.env)) return ocErr(400, "env must be test or prod");
  const id = await ocCaller(env, ctx, ocKey(req, body.key), body);
  if (id.err) return ocErr(id.status, id.err);
  if (p === "/oc/snapshot/write") return ocFeedWrite(env, body, id);
  if (p === "/oc/history") return ocHistoryPage(env, body);
  const snap = await ocFeedRead(env, body.env, body.have || {});
  if (p === "/oc/snapshot/read") return new Response(snap, {headers: {...OC_CORS, "Content-Type": "application/json"}});
  // bundle: the snapshot (already JSON text - not re-parsed) + rates + plan
  const [rates, plan] = await Promise.all([ocRatesObj(env, body.env), ocPlanObj(env, body.env, id)]);
  return new Response(`{"ok":true,"snapshot":${snap},"rates":${JSON.stringify(rates)},"plan":${JSON.stringify(plan)}}`,
                      {headers: {...OC_CORS, "Content-Type": "application/json"}});
}

// the read answer as JSON TEXT, built from the stored text (big blobs are never parsed here - CPU)
async function ocFeedRead(env, envName, have) {
  const h = k => Number(have[k]) || 0;
  const parts = ['"ok":true'];
  const {results} = await env.OC_DB.prepare("SELECT ds, as_of FROM oc_snap WHERE env = ? AND ds IN ('crimes','roster','catalog','prices','summaries')")
    .bind(envName).all();
  const want = (results || []).filter(r => Number(r.as_of) > h(r.ds)).map(r => r.ds);
  if (want.length) {
    const rows = await env.OC_DB.prepare(`SELECT ds, as_of, data FROM oc_snap WHERE env = ? AND ds IN (${want.map(() => "?").join(",")})`)
      .bind(envName, ...want).all();
    for (const r of rows.results || []) parts.push(`"${r.ds}":{"as_of":${Number(r.as_of)},"data":${r.data}}`);
  }
  // the old `history` row-delta is NO LONGER SENT (Nov 2026, summaries contract rollout: the script reads
  // `summaries` + on-demand POST /oc/history instead). Members can still write history back.
  return "{" + parts.join(",") + "}";
}

// blank what's the PULLING key's own view on open slots (rates + "has the item") - true for nobody else
function ocFeedCleanCrime(c) {
  for (const s of Array.isArray(c.slots) ? c.slots : []) {
    if (s && !s.user) {
      if ("checkpoint_pass_rate" in s) s.checkpoint_pass_rate = null;
      if (s.item_requirement && typeof s.item_requirement === "object") s.item_requirement.is_available = null;
    }
  }
  return c;
}

async function ocSnapGet(env, envName, ds) {
  const r = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = ? AND ds = ?").bind(envName, ds).first();
  if (!r) return null;
  try { return {as_of: Number(r.as_of), data: JSON.parse(r.data)}; } catch (e) { return null; }
}
// store a dataset only if newer than what's there (latest as_of wins)
function ocSnapPut(env, envName, ds, asOf, data, by) {
  return env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by WHERE excluded.as_of > oc_snap.as_of")
    .bind(envName, ds, asOf, typeof data === "string" ? data : JSON.stringify(data), by);
}
// history rows, 150 crimes per statement through json_each (D1 allows few queries per run - one statement, not one
// per crime); a crime already stored is left alone (completed crimes never change)
// D1 READS FIX 2 (Nov 19 2026, user: "Sure." to the 5 read fixes): which of these crime ids are already stored - looks
// up just these ids by the (env, id) key (a few rows) instead of reading the newest 200-300 stored ids every time
// (Nov 19 2026, live check: looking up every id of a 100-crime page cost ~270 rows a call) - pass the crimes themselves:
// only those executed within a day of the newest stored completion are looked up (1 indexed row for the newest + a
// handful); older ones are treated as already stored (Torn lists newest first - they were stored long ago; storing one
// again is an upsert, so a wrong guess costs nothing).
async function histKnown(env, crimes) {
  const top = await env.OC_DB.prepare("SELECT MAX(executed_at) AS t FROM oc_hist WHERE env = 'prod'").first().catch(() => null);
  const cut = (Number(top && top.t) || 0) - 86400, out = new Set();
  (crimes || []).forEach(c => { if (c && Number(c.id) > 0 && Number(c.executed_at) > 0 && Number(c.executed_at) < cut) out.add(Number(c.id)); });
  const list = [...new Set((crimes || []).filter(c => c && Number(c.id) > 0 && !out.has(Number(c.id))).map(c => Number(c.id)))];
  for (let i = 0; i < list.length; i += 100) {
    const {results} = await env.OC_DB.prepare("SELECT id FROM oc_hist WHERE env = 'prod' AND id IN (SELECT value FROM json_each(?))")
      .bind(JSON.stringify(list.slice(i, i + 100))).all();
    (results || []).forEach(r => out.add(Number(r.id)));
  }
  return out;
}
function ocHistPut(env, envName, crimes, asOf) {
  const out = [];
  for (let i = 0; i < crimes.length; i += 150)
    out.push(env.OC_DB.prepare("INSERT INTO oc_hist (env, id, executed_at, as_of, data) " +
      "SELECT ?, json_extract(value, '$.id'), json_extract(value, '$.executed_at'), ?, value FROM json_each(?) WHERE true " +
      "ON CONFLICT (env, id) DO NOTHING").bind(envName, asOf, JSON.stringify(crimes.slice(i, i + 150))));
  return out;
}

// ---- member write-back ----
async function ocFeedWrite(env, body, id) {
  const now = Date.now(), envName = body.env, fid = Number(env.FACTION_ID);
  const last = await env.OC_DB.prepare("SELECT ts FROM oc_wb WHERE env = ? AND player_id = ?").bind(envName, id.player_id).first();
  if (last && now - Number(last.ts) < OC_WRITE_GAP_MS) return ocJson({ok: true, throttled: true, stored: []});
  let asOf = Number(body.as_of);
  if (!Number.isFinite(asOf) || asOf <= 0) return ocErr(400, "as_of (epoch ms) is required");
  asOf = Math.min(Math.round(asOf), now);                     // a fast clock can't freeze the feed
  const by = `${String(id.name || "").slice(0, 40)} [${id.player_id}]`;
  const [cat, ros] = await Promise.all([ocSnapGet(env, envName, "catalog"), ocSnapGet(env, envName, "roster")]);
  const names = new Set(((cat && cat.data && cat.data.organizedcrimes) || []).map(c => c && c.name).filter(Boolean));
  const members = ros && ros.data && typeof ros.data === "object" ? ros.data : null;
  const okName = n => typeof n === "string" && n.length <= 60 && (!names.size || names.has(n));
  const okUser = s => !s.user || (s.user && Number(s.user.id) > 0 && (!members || members[String(s.user.id)] != null));
  const okCrime = c => c && typeof c === "object" && Number(c.id) > 0 && okName(c.name) && Array.isArray(c.slots) && c.slots.length <= 10
    && c.slots.every(s => s && typeof s === "object" && okUser(s));
  const stored = [], dropped = [], ops = [];

  if (body.crimes !== undefined) {
    if (Array.isArray(body.crimes) && body.crimes.length <= 200 && body.crimes.every(okCrime))
      { ops.push(ocSnapPut(env, envName, "crimes", asOf, body.crimes.map(ocFeedCleanCrime), by)); stored.push("crimes"); }
    else dropped.push("crimes");
  }
  if (body.history !== undefined) {
    const ok = Array.isArray(body.history) && body.history.length <= FEED_HIST_MAX
      && body.history.every(c => okCrime(c) && Number(c.executed_at) > 0 && c.status === "Successful");
    if (ok) { ops.push(...ocHistPut(env, envName, body.history, asOf)); stored.push("history"); }
    else dropped.push("history");
  }
  if (body.roster !== undefined) {
    const r = body.roster, ks = r && typeof r === "object" && !Array.isArray(r) ? Object.keys(r) : null;
    if (ks && ks.length && ks.length <= 100 && ks.every(k => /^\d+$/.test(k) && typeof r[k] === "string" && r[k].length <= 40))
      { ops.push(ocSnapPut(env, envName, "roster", asOf, r, by)); stored.push("roster"); }
    else dropped.push("roster");
  }
  if (body.catalog !== undefined) {
    const list = body.catalog && body.catalog.organizedcrimes;
    if (Array.isArray(list) && list.length && list.length <= 200 && list.every(c => c && typeof c.name === "string"))
      { ops.push(ocSnapPut(env, envName, "catalog", asOf, body.catalog, by)); stored.push("catalog"); }
    else dropped.push("catalog");
  }
  if (body.prices !== undefined) {
    const r = body.prices, ks = r && typeof r === "object" && !Array.isArray(r) ? Object.keys(r) : null;
    if (ks && ks.length <= 500 && ks.every(k => /^\d+$/.test(k) && r[k] && Number.isFinite(Number(r[k].price)) && Number(r[k].price) >= 0))
      { ops.push(ocSnapPut(env, envName, "prices", asOf, r, by)); stored.push("prices"); }
    else dropped.push("prices");
  }
  ops.push(env.OC_DB.prepare("INSERT INTO oc_wb (env, player_id, ts) VALUES (?, ?, ?) ON CONFLICT (env, player_id) DO UPDATE SET ts = excluded.ts")
    .bind(envName, id.player_id, now));
  await env.OC_DB.batch(ops);
  if (stored.includes("history")) await ocSummariesSave(env, envName).catch(() => {});
  return ocJson({ok: true, stored, dropped});
}

// =====================================================================================================
// 🛰 SCRIPT-FIRST CRIME FEED (Nov 16 2026, user: "The HUB updates could be a backup, while the scripts could be used as
// the primary source of most information." Answers: 60 seconds is fine; all with faction API access; rerun the planner
// on changes; the Hub's own check remains at 3 minutes).
// ONE Suite at a time is the FEEDER: it reads faction/crimes?cat=available with its member's OWN key once a minute (the
// key stays on the device - only the crime list comes here, through the Hub session, sx op "oc_feed") and the Hub
// stores it as the shared crimes snapshot (same checks + blanking as the old write-back: names in the catalog, slot
// members in the roster, the puller's own open-slot rates / item flags blanked).
//   LEASE  oc_snap hub 'feed:lease' as_of = the feeder's last answer, data {pid, name, sig}. Good for
//          OC_FEED_LEASE_MS; another script may take over when it lapsed (share_ping tells scripts `feed_free`).
//   {do:"ask"}            -> {ok, feed: true|false, every}      (take the lease if it's free or already mine)
//   {do:"put", crimes}    -> {ok, feed, changed, every}         (only the lease holder; feed:false = someone else has it)
//   {do:"stop"}           -> {ok}                               (my key can't read the faction's crimes - give it up)
// PLANNER: re-run when the crime list actually changed (members in / out, new / gone crimes, status, a role finishing
// planning - the same signature as the planner's own trigger), or on every upload when leaders set the automatic timer
// under 3 minutes (the Hub's own timer only beats every 3). ocAutoPlan decides (triggers / timer) and is guarded by
// 'plan:lock' so the feeder and the Hub's timer never plan at the same moment.
// BACKUP: ocFeedPull (the Hub's own key, every 3 minutes) is unchanged - with no feeder online nothing is lost, and
// every 3 minutes the Hub's own reading replaces whatever a script sent (cross-check).
// Counts only in logs. Nothing here ever sees a Torn key.
// ⚡ INSTANT JOIN / LEAVE REPORTS (Nov 16 2026, user: "Build the instant join/leave reports and send them to the hub for
// members with the Suite."): {do:"me", crime} - a member's Suite saw them press a button on Torn's crimes page and read
// THEIR OWN crime (v2 user/organizedcrime, own key, on the device). crime = the crime they're in now (must hold their
// id in a slot; same checks as an upload) or null (in no crime). The Hub patches the shared crime list at once: the
// member is taken out of every other slot, their crime is replaced by the reported one - then plans + pings like an
// upload. Kept for OC_ME_KEEP_MS in oc_snap hub 'feed:me' {pid: {at, crime}} and re-applied (ocApplyMe) to feeder
// uploads and the Hub's own pull, because Torn answers those from a cache that can be up to ~30 s behind and would
// otherwise undo the report for a minute. One report per member per OC_ME_GAP_MS. Any member - no faction access needed.
const OC_ME_KEEP_MS = 90 * 1000, OC_ME_GAP_MS = 8 * 1000;
function ocApplyMe(crimes, me, now) {
  let n = 0;
  for (const [pid, r] of Object.entries(me || {})) {
    if (!r || now - Number(r.at) > OC_ME_KEEP_MS) continue;
    const cid = r.crime ? Number(r.crime.id) : 0;
    for (const c of crimes) if (Number(c.id) !== cid) for (const sl of c.slots || [])
      if (sl.user && Number(sl.user.id) === Number(pid)) { sl.user = null; n++; }
    if (r.crime) { const i = crimes.findIndex(c => Number(c.id) === cid);
      // the list's own copy wins once it shows the member in that crime (it then carries everyone's newest progress)
      if (i < 0) { crimes.push(r.crime); n++; }
      else if (!(crimes[i].slots || []).some(sl => sl.user && Number(sl.user.id) === Number(pid))) { crimes[i] = r.crime; n++; } }
  }
  return n;
}
const ocMeGet = async env => (((await ocSnapGet(env, "hub", "feed:me").catch(() => null)) || {}).data) || {};
const OC_FEED_EVERY_S = 60;                   // how often the feeder reads Torn
const OC_FEED_LEASE_MS = 150 * 1000;          // a feeder that hasn't answered for this long has lost the job
const ocCrimeSig = crimes => ocHash(JSON.stringify((crimes || []).filter(c => c && (c.status === "Recruiting" || c.status === "Planning"))
  .map(c => [c.id, c.status, (c.slots || []).map(sl => sl.user ? [sl.user.id, Math.floor((Number(sl.user.progress) || 0) / 100)] : 0)])
  .sort((a, b) => a[0] - b[0])));
async function ocFeedSx(env, ctx, who, b) {
  if (!env.OC_DB) return {ok: false, error: "OC sharing isn't set up yet"};
  const now = Date.now(), pid = Number(who.id), what = String(b.do || "ask");
  const ls = await ocSnapGet(env, "hub", "feed:lease").catch(() => null);
  const held = ls && now - ls.as_of < OC_FEED_LEASE_MS ? Number(ls.data && ls.data.pid) : 0;
  const lease = (sig, at) => env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'feed:lease', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data")
    .bind(at, JSON.stringify({pid, name: String(who.name || "").slice(0, 40), sig: sig || null}));
  if (what === "me") return ocFeedMe(env, ctx, who, b, now);
  if (what === "stop") { if (held === pid) await lease(ls.data.sig, 0).run(); return {ok: true, feed: false}; }
  // ↻ (Suite 0.3.18) a member's own-key crime read from the OC tab's Refresh is taken like a feeder's upload, without the
  // lease (the feeder keeps its job) - only when the stored list is over a minute old
  const viaRefresh = what === "put" && b.refresh === true && held !== pid;
  if (viaRefresh) { const c0 = await ocSnapGet(env, "prod", "crimes").catch(() => null);
    if (c0 && now - Number(c0.as_of) < 60e3) return {ok: true, fresh: true, at: Number(c0.as_of)}; }
  if (held && held !== pid && !viaRefresh) return {ok: true, feed: false, every: OC_FEED_EVERY_S};
  // FEEDER BACKUP (Nov 19 2026, user picked "5. Yes" - "the feeder skips its crime read when the Hub's own read is under
  // a minute old"): every answer to the feeder carries hub_at = when the Hub's OWN key last wrote each reading the
  // feeder supplies {crimes, now, recent} (ms epoch; 0 = the latest one came from a Suite). Suite 0.2.89+ skips a read
  // whose Hub copy is under a minute old (completed crimes: under 3 minutes) and just keeps its lease with do "beat".
  const hubAt = async () => { const o = {crimes: 0, now: 0, recent: 0};
    try { const {results} = await env.OC_DB.prepare("SELECT env, ds, as_of, by FROM oc_snap WHERE (env = 'prod' AND ds = 'crimes') OR (env = 'hub' AND ds IN ('now', 'recent'))").all();
      (results || []).forEach(r => { if (r.by === "hub" && o[r.ds] != null) o[r.ds] = Number(r.as_of) || 0; }); } catch (e) { /* no hint */ }
    return o; };
  if (what !== "put") { await lease(ls && ls.data && Number(ls.data.pid) === pid ? ls.data.sig : null, now).run(); return {ok: true, feed: true, every: OC_FEED_EVERY_S, hub_at: await hubAt()}; }
  // ---- an upload: the same checks as the member write-back (bad data is dropped, never stored) ----
  const [cat, ros] = await Promise.all([ocSnapGet(env, "prod", "catalog"), ocSnapGet(env, "prod", "roster")]);
  const names = new Set(((cat && cat.data && cat.data.organizedcrimes) || []).map(c => c && c.name).filter(Boolean));
  const members = ros && ros.data && typeof ros.data === "object" ? ros.data : null;
  const okName = n => typeof n === "string" && n.length <= 60 && (!names.size || names.has(n));
  const okUser = s => !s.user || (Number(s.user.id) > 0 && (!members || members[String(s.user.id)] != null));
  const okCrime = c => c && typeof c === "object" && Number(c.id) > 0 && okName(c.name) && Array.isArray(c.slots) && c.slots.length <= 10
    && c.slots.every(s => s && typeof s === "object" && okUser(s));
  const crimes = b.crimes;
  if (!Array.isArray(crimes) || crimes.length > 200 || JSON.stringify(crimes).length > FEED_MAX_BODY || !crimes.every(okCrime)) {
    await lease(ls && ls.data ? ls.data.sig : null, now).run();
    return {ok: true, feed: true, dropped: true, every: OC_FEED_EVERY_S};
  }
  const cl = crimes.map(ocFeedCleanCrime);
  ocApplyMe(cl, await ocMeGet(env), now);                    // ⚡ members' own reports from the last 90 s stay in
  const sig = ocCrimeSig(cl), txt = JSON.stringify(cl);
  const by = `${String(who.name || "").slice(0, 40)} [${pid}]`;
  const changed = !(ls && ls.data && ls.data.sig === sig);
  const fops = [ocSnapPut(env, "prod", "crimes", now, txt, by), ocSnapPut(env, "test", "crimes", now, txt, by)];
  if (!viaRefresh) fops.push(lease(sig, now));
  // FEEDER EXTRAS (Nov 16 2026, user: "Players should serve as the main feeders of information, while the hub updates
  // at regular intervals in the background"): the feeder may add
  //   completed  the newest completed crimes -> the Recently completed list (payout state) between the Hub's own reads
  //   now        {chain, wars} -> Right now (home tile, War tab header) between the Hub's own reads
  // Both are SHORT-LIVED views the Hub's own 3-minute read replaces. The permanent history and the roster are only
  // ever written from the Hub's own key - a script can't add to them.
  const extra = [];
  if (Array.isArray(b.completed) && b.completed.length <= 100 && b.completed.every(c => c && typeof c === "object" && Number(c.id) > 0 && okName(c.name))) {
    fops.push(ocSnapPut(env, "hub", "recent", now, JSON.stringify({rows: ocRecentRows(b.completed)}), by)); extra.push("completed");
  }
  if (b.now && typeof b.now === "object" && (b.now.chain == null || typeof b.now.chain === "object") && (b.now.wars == null || typeof b.now.wars === "object")
      && JSON.stringify(b.now).length < 20000) {
    fops.push(ocSnapPut(env, "hub", "now", now, JSON.stringify({chain: b.now.chain || null, wars: b.now.wars || null}), by)); extra.push("now");
  }
  await env.OC_DB.batch(fops);
  if (changed) busNote(env, ctx, "crimes", sig);             // 📡 HUB PUSH
  // the planner (+ the Discord seat pings that follow a plan) - after the answer, never holding the script up
  const cfg = await ocConfig(env, "prod").catch(() => ({}));
  const fast = false;   // (Nov 17 2026) the 1-2 minute timers are gone (OC_AUTO_MIN) - only a change runs the planner here
  if (changed || fast) ctx.waitUntil((async () => {
    try { await ocAutoPlan(env, cl, now); } catch (e) { console.log("oc feed: plan failed"); }
    if (changed) try { await ocAssignPings(env, cl); } catch (e) { console.log("oc feed: pings failed"); }
    // 🧰 an item seat vacated -> the loaned utilities are read again at once (armoryPull, option 4)
    if (changed) try { const o = []; await armoryPull(env, Date.now(), o, cl); if (o.length) await env.OC_DB.batch(o); } catch (e) { console.log("oc feed: loans check failed"); }
  })());
  return {ok: true, feed: true, changed, extra, every: OC_FEED_EVERY_S};
}
async function ocFeedMe(env, ctx, who, b, now) {
  const pid = Number(who.id), all = await ocMeGet(env);
  if (all[pid] && now - Number(all[pid].at) < OC_ME_GAP_MS) return {ok: true, throttled: true};
  let crime = b.crime == null ? null : b.crime;
  if (crime) {
    const cat = await ocSnapGet(env, "prod", "catalog");
    const names = new Set(((cat && cat.data && cat.data.organizedcrimes) || []).map(c => c && c.name).filter(Boolean));
    const ok = typeof crime === "object" && Number(crime.id) > 0 && typeof crime.name === "string" && crime.name.length <= 60 && (!names.size || names.has(crime.name))
      && Array.isArray(crime.slots) && crime.slots.length <= 10 && crime.slots.every(s => s && typeof s === "object" && (!s.user || Number(s.user.id) > 0))
      && crime.slots.some(s => s.user && Number(s.user.id) === pid) && JSON.stringify(crime).length < 20000;
    if (!ok) return {ok: true, dropped: true};
    if (crime.status !== "Recruiting" && crime.status !== "Planning") crime = null;      // finished: simply not in an open crime
    else crime = ocFeedCleanCrime(crime);
  }
  const cur = await ocSnapGet(env, "prod", "crimes");
  const cl = cur && Array.isArray(cur.data) ? cur.data : null;
  for (const k of Object.keys(all)) if (now - Number(all[k].at) > OC_ME_KEEP_MS) delete all[k];
  all[pid] = {at: now, crime};
  const ops = [env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'feed:me', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(all))];
  let changed = false;
  if (cl) {
    const before = ocCrimeSig(cl);
    ocApplyMe(cl, {[pid]: all[pid]}, now);
    changed = ocCrimeSig(cl) !== before;
    if (changed) { const txt = JSON.stringify(cl), by = `${String(who.name || "").slice(0, 40)} [${pid}] (own crime)`;
      ops.push(ocSnapPut(env, "prod", "crimes", now, txt, by), ocSnapPut(env, "test", "crimes", now, txt, by)); }
  }
  await env.OC_DB.batch(ops);
  if (changed) ctx.waitUntil((async () => {
    try { await ocAutoPlan(env, cl, now); } catch (e) { console.log("oc me: plan failed"); }
    try { await ocAssignPings(env, cl); } catch (e) { console.log("oc me: pings failed"); }
  })());
  return {ok: true, changed};
}

// ---- the Hub's own pull (timer, every 3 min) ----
async function ocTorn(env, path) {
  // API: Heart Breakers Hub - OC data feed (Torn V2). Key in the Authorization header, never in the address.
  const base = env.TORN_API_BASE || "https://api.torn.com";          // TORN_API_BASE: local tests only
  const sep = path.includes("?") ? "&" : "?";
  usage(env, null, "hubtorn:" + path.split("?")[0].replace(/\d+/g, "#").slice(0, 30));   // USAGE REPORT (the Hub's own key)
  const r = await fetch(`${base}/v2/${path}${sep}comment=${encodeURIComponent(API_COMMENT)}`,
                        {headers: {Authorization: "ApiKey " + String(env.HUB_TORN_KEY).trim(), Accept: "application/json"}});
  const d = await r.json();
  if (d && d.error) throw new Error("torn " + d.error.code);
  await rawKeep(env, "v2/" + path, d, "hub");                         // 💾 kept as read, used or not (rawkeep.js)
  return d;
}
// ⚔ WAR ENEMY FEED (Nov 16 2026, API usage review): every Suite with the War tab open used to read the enemy faction
// itself once a minute. Now they share ONE reading: {do:"get", fid} answers the stored list when it's younger than
// WAR_FEED_FRESH_MS; otherwise the FIRST script to ask is told to read Torn itself (`read: true`, own key, on the
// device) and upload it ({do:"put", fid, members}) - the others get the last list meanwhile and the new one on their
// next ask. fid must be the enemy of the war the Hub itself sees (oc_snap hub 'now'), so nothing else can be stored.
// oc_snap hub 'war:feed' {fid, members: [{pid, name, level, state, until, la}], claim}. No Hub key call at all.
const WAR_FEED_FRESH_MS = 30 * 1000, WAR_FEED_CLAIM_MS = 15 * 1000;
async function warFeedSx(env, who, b) {
  if (!env.OC_DB) return {ok: false, error: "not set up"};
  const now = Date.now(), fid = Number(b.fid) || 0;
  const snap = await ocSnapGet(env, "hub", "now").catch(() => null);
  let w = snap && snap.data && snap.data.wars && snap.data.wars.ranked; if (Array.isArray(w)) w = w[0];
  const F = w && w.factions ? (Array.isArray(w.factions) ? w.factions : Object.entries(w.factions).map(([id, f]) => Object.assign({id}, f))) : [];
  const them = F.find(f => String(f.id) !== String(env.FACTION_ID));
  if (!them || Number(them.id) !== fid) return {ok: true, none: true};
  const cur = await ocSnapGet(env, "hub", "war:feed").catch(() => null);
  const D = cur && cur.data && Number(cur.data.fid) === fid ? cur.data : {fid, members: null, claim: 0};
  const save = (at, data) => env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'war:feed', ?, ?, ?) " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
    .bind(at, JSON.stringify(data), `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`).run();
  const at = D.members ? Number(cur.as_of) : 0;
  // (Suite 0.3.47) the previous feed, by member - flight starts (travelDep / feedRow) carry on from it
  const PM = Object.fromEntries((D.members || []).map(x => [x.pid, x]));
  const ours = await warFeedOurs(env);
  if (b.do === "put") {
    const L = b.members;
    if (!Array.isArray(L) || !L.length || L.length > 150 || !L.every(m => m && Number(m.pid) > 0)) return {ok: true, dropped: true};
    const members = L.map(m => { const st = String(m.state || "").slice(0, 20), desc = String(m.desc || "").slice(0, 60);
      return {pid: Number(m.pid), name: String(m.name || "").slice(0, 40), level: Math.max(0, Math.min(100, Number(m.level) || 0)),
      state: st, until: Number(m.until) || 0, la: String(m.la || "").slice(0, 12), lt: Number(m.lt) || 0,
      desc, dep: travelDep(st, desc, PM[Number(m.pid)], at, now), pt: ""}; });
    await save(now, {fid, members, claim: 0});
    return {ok: true, at: now};
  }
  if (at && now - at < WAR_FEED_FRESH_MS) return {ok: true, at, members: D.members, ours};
  const read = !(now - Number(D.claim || 0) < WAR_FEED_CLAIM_MS);            // nobody is already reading it
  if (read) await save(at || 0, Object.assign({}, D, {claim: now}));
  // HUB READS IT ITSELF (Nov 19 2026, user picked "3. Yes" - "the Hub already keeps the enemy list and could hand it to
  // both"): the stale list is read with the Hub's own key (v2 faction/{fid}/members, 1 call, at most once per
  // WAR_FEED_FRESH_MS thanks to the claim) instead of asking this member's Suite to spend its key. Only when the Hub's
  // read fails does the Suite get `read: true` and read Torn as before (0.2.71).
  if (read && env.HUB_TORN_KEY) {
    try {
      // API: Heart Breakers Hub - War tab / war target: the enemy faction's members + status (Hub key)
      const r = await ocTorn(env, `faction/${fid}/members`);
      const list = Array.isArray(r.members) ? r.members : Object.entries(r.members || {}).map(([id, m]) => Object.assign({id}, m));
      // (Dec 10 2026) the same flight / state keeps what the call room's live feed had (business class, start, revive)
      const members = list.filter(m => m && Number(m.id) > 0).slice(0, 150).map(m => { const x = feedRow(m, PM[Number(m.id)], at, now), p = PM[Number(m.id)];
        if (p && p.state === x.state && (p.desc || "") === (x.desc || "")) { if (p.sp) x.sp = p.sp; if (p.t) x.t = p.t; if (p.rv && !x.rv) x.rv = p.rv; }
        return x; });   // (Suite 0.3.47) + desc / dep / pt
      if (members.length) {
        await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'war:feed', ?, ?, 'hub') " +
          "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(now, JSON.stringify({fid, members, claim: 0})).run();
        return {ok: true, at: now, members, ours};
      }
    } catch (e) { /* fall back to the Suite reading it */ }
  }
  return {ok: true, at: at || null, members: D.members || null, read, ours};
}
// (Suite 0.3.47, user: "Both lists, ours and enemy.") our members' statuses for the war list's Status column, from the
// call room's 30 s 'members:30s' snapshot (no Torn call) - only while it's under 2 min old; null = the Suite shows
// Torn's own status text
async function warFeedOurs(env) {
  const r = await ocSnapGet(env, "hub", "members:30s").catch(() => null);
  if (!r || !Array.isArray(r.data) || Date.now() - Number(r.as_of) > 120e3) return null;
  return {at: Number(r.as_of), members: r.data.filter(m => m && Number(m.id) > 0).slice(0, 150).map(m => { const s = m.status || {}, st = String(s.state || "").slice(0, 20);
    // (Dec 10 2026) + the call room's live-table extras (hb_live: newest state, business class sp, t, revive setting)
    return liveRow({pid: Number(m.id), state: st, until: Number(s.until) || 0, desc: String(s.description || "").slice(0, 60), dep: Number(m.hb_dep) || 0,
      pt: st === "Traveling" ? String(s.plane_image_type || "").slice(0, 20) : ""}, m.hb_live); })};
}
// (Dec 11 2026) OUR MEMBERS' ONLINE STATUS AS THE HUB HAS IT - one place for every status icon the Suite shows: the call
// room's 30 s reading during a war ('members:30s', while under 2 min old), else the Hub's 3-minute reading
// ('members:live', ocFeedPull). No Torn call. -> {at (ms), m: {pid: {s: "Online"|"Idle"|"Offline", lt (unix s)}}}
async function hubMemberStatus(env) {
  const pick = async ds => { const r = await ocSnapGet(env, "hub", ds).catch(() => null); return r && Array.isArray(r.data) ? r : null; };
  let r = await pick("members:30s"); if (!r || Date.now() - Number(r.as_of) > 120e3) r = await pick("members:live");
  const m = {}; if (r) for (const x of r.data) { const id = Number(x && x.id); if (!id) continue; const la = x.last_action || {};
    m[String(id)] = {s: String(la.status || ""), lt: Number(la.timestamp) || 0}; }
  return {at: r ? Number(r.as_of) || 0 : 0, m};
}
// a completed-crimes list -> the compact rows of oc_snap hub 'recent' (the Hub's pull and the feeder's upload)
// (Dec 15 2026, Torn API changes) items: 0-quantity reward items aren't counted · paid: Torn's new payout 'amount' (money-only
// crimes) also marks it paid, and rides along as amt (what Torn says it paid out)
const ocRecentRows = list => (Array.isArray(list) ? list : []).filter(c => c && c.id && c.executed_at).map(c => {
  const rw = (c.rewards && typeof c.rewards === "object") ? c.rewards : {}, po = (rw.payout && typeof rw.payout === "object") ? rw.payout : null;
  const amt = po && typeof po.amount === "number" && po.amount >= 0 ? po.amount : null;
  return {id: Number(c.id), name: String(c.name || "").slice(0, 60), ok: /^success/i.test(String(c.status || "")), at: Number(c.executed_at) || 0, money: Number(rw.money) || 0,
          items: Array.isArray(rw.items) ? rw.items.filter(it => !(it && it.quantity === 0)).length : 0,
          paid: !!(po && (po.paid_at || po.percentage != null || po.type || amt != null)), paid_at: po ? Number(po.paid_at) || null : null,
          pct: po && po.percentage != null ? Number(po.percentage) : null, amt}; }).sort((a, b) => b.at - a.at).slice(0, 100);
// =====================================================================================================
// 🧰 ARMORY TRACKER (Nov 17 2026, user: "Armory Tab. I want to create a current armory tracker, with alerts when certain
// items are understocked ... With an estimated 'Restock' cost for each pulled from the item market." Answers:
// 1. leadership only · 2. Torn's market value · 3. every 15 minutes · 4. a Home line too, Suite only (no Discord) ·
// 5. thresholds editable by leadership · 6. compact layout).
//   ITEMS     ARMORY_ITEMS - key, Torn item name, default minimum, fallback item id (used for the price while the item
//             isn't in the armory at all). The eight filled blood bag types are separate items (group "blood").
//   STOCK     the Hub's own key, ARMORY_EVERY_MS (every run) + on request (armory_now): faction medical + drugs + boosters in ONE call -> each tracked
//             item's quantity (matched by name) and its Torn item id -> oc_snap hub 'armory' {stock: {key: qty},
//             ids: {key: id}, prices: {key: market value}, prices_at}
//   PRICES    Torn's market value (torn/items?ids=, the tracked ids in one call) once a day, kept in the same row
//   MINIMUMS  oc_snap hub 'armory:cfg' {min: {key: n}} - leaders change them from the Suite (sx op "armory_cfg")
//   READ      sx op live "armory" (leaders): rows {key, name, group, qty, min, price, short, cost} + totals;
//             a short summary rides the leaders' live "now" answer (`armory` {low, cost, names}) for the Home line
// Nothing is posted to Discord. Members who aren't leaders never get any of it.
// (Nov 17 2026, user: "Armory Stock is not refreshing as often as it should ... When I restock it, I want it to show
// near-immediately if possible." -> chose 1 2 3): 3. the background read is every Hub run (3 minutes, was 15);
// 1 + 2. sx op "armory_now" (leaders - the Suite's Stock section on opening, and its "Check now" button) reads at
// once when the stored reading is older than ARMORY_NOW_GAP_MS (Torn's own answer can be ~30 s old anyway).
const ARMORY_NOW_GAP_MS = 30 * 1000;
const ARMORY_EVERY_MS = 3 * 60 * 1000, ARMORY_PRICE_MS = 24 * 3600 * 1000;
const ARMORY_ITEMS = [
  {key: "xanax", name: "Xanax", min: 50, id: 206},
  {key: "fak", name: "First Aid Kit", min: 1000, id: 68},
  {key: "sfak", name: "Small First Aid Kit", min: 1000, id: 67},
  {key: "morphine", name: "Morphine", min: 500, id: 66},
  {key: "ipecac", name: "Ipecac Syrup", min: 250, id: 0},
  {key: "ebb", name: "Empty Blood Bag", min: 250, id: 731},
  ...["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((t, i) => ({key: "bb" + t, name: "Blood Bag : " + t, short: t, min: 250, id: 732 + i, group: "blood"})),
  {key: "beer", name: "Bottle of Beer", min: 500, id: 180},
];
// ➕ ADD / REMOVE ITEMS (Nov 30 2026, HB Suite 0.3.7 - user: "Include an 'Add Item' option on the Armory Minimum Stock
// page. Add a dropdown ... to select the item type/category" + 1. B (every Torn item of that category) · 2. no limit,
// "add categories for each item type that is being stored" · "All entries should have a 'remove' option, including the
// built in defaults" · extras 1 search, 2 market value, 4 apply on Save, 5 blood bags as one entry, 6 duplicates greyed):
//   armory:cfg {min: {key: n}, removed: [built-in key | "blood" (all 8 bag types)], custom: [{id, name, cat}]}
//   custom item key = "i<item id>"; category = the armoury tab it lives on (ARM_CATS); stock matched by item id, then name
//   CATALOG  sx op "armory_catalog" (leaders, when the Add form opens): every Torn item of the armoury categories
//            [[id, name, cat, market value]] from torn/items - read at most once a day (hub 'arm:catalog')
//   STOCK    the same ONE armory call, now also asking temporary / weapons / armor when an item there is tracked
const ARM_CATS = ["drugs", "medical", "boosters", "temporary", "weapons", "armor", "utilities"];
const ARM_BUILTIN_CAT = {xanax: "drugs", beer: "boosters"};                 // every other built-in item is medical
const ARM_TYPE_CAT = {medical: "medical", drug: "drugs", booster: "boosters", alcohol: "boosters", candy: "boosters", "energy drink": "boosters",
  temporary: "temporary", primary: "weapons", secondary: "weapons", melee: "weapons", defensive: "armor", tool: "utilities", "supply pack": "utilities"};
const ARM_CATALOG_MS = 24 * 3600 * 1000;
async function armoryCfg(env) {
  const c = await ocSnapGet(env, "hub", "armory:cfg").catch(() => null), d = (c && c.data) || {};
  return {min: d.min || {}, removed: Array.isArray(d.removed) ? d.removed.map(String) : [],
          custom: (Array.isArray(d.custom) ? d.custom : []).filter(x => x && Number(x.id) > 0 && x.name).map(x => ({id: Number(x.id), name: String(x.name).slice(0, 60), cat: ARM_CATS.includes(x.cat) ? x.cat : "utilities"}))};
}
// the items being tracked now: built-ins not removed + added ones (an added item that is also a built-in is skipped)
function armoryItems(cfg) {
  const rm = new Set(cfg.removed);
  const base = ARMORY_ITEMS.filter(it => !rm.has(it.group === "blood" ? "blood" : it.key)).map(it => Object.assign({cat: ARM_BUILTIN_CAT[it.key] || "medical"}, it));
  const builtIds = new Set(ARMORY_ITEMS.map(it => it.id).filter(Boolean));
  return base.concat(cfg.custom.filter(c => !builtIds.has(c.id)).map(c => ({key: "i" + c.id, name: c.name, min: 0, id: c.id, cat: c.cat, custom: true})));
}
async function armoryCatalog(env) {
  const cur = await ocSnapGet(env, "hub", "arm:catalog").catch(() => null);
  if (cur && cur.data && Array.isArray(cur.data.items) && Date.now() - Number(cur.as_of) < ARM_CATALOG_MS) return {items: cur.data.items, at: Number(cur.as_of)};
  try {
    // API: Heart Breakers Hub - item catalog for the armory's Add item list (torn/items, every item, at most once a day,
    // only when a leader opens Add item)
    const t = await ocTorn(env, "torn/items");
    const items = (Array.isArray(t.items) ? t.items : Object.values(t.items || {})).map(x => {
      const cat = ARM_TYPE_CAT[String((x && x.type) || "").toLowerCase()];
      return cat && x.id && x.name ? [Number(x.id), String(x.name).slice(0, 60), cat, Math.round(Number((x.value || {}).market_price) || 0)] : null; }).filter(Boolean)
      .sort((a, b) => a[1].localeCompare(b[1]));
    if (items.length) { await ocSnapPut(env, "hub", "arm:catalog", Date.now(), JSON.stringify({items}), "hub").run(); return {items, at: Date.now()}; }
  } catch (e) { /* fall back to the last list */ }
  return {items: (cur && cur.data && cur.data.items) || [], at: cur ? Number(cur.as_of) : null, stale: true};
}
const armNorm = t => String(t || "").toLowerCase().replace(/\s+/g, " ").replace(/\s*:\s*/g, " : ").trim();
let ARMORY_V2_BAD = 0;
// Torn V1 (the armory selections live there) with the key in the Authorization header - never in the address
async function tornV1(env, path) {
  // API: Heart Breakers Hub - armory stock (Torn V1 fallback)
  const base = env.TORN_API_BASE || "https://api.torn.com", sep = path.includes("?") ? "&" : "?";
  usage(env, null, "hubtorn:v1:" + path.split("?")[0].replace(/\d+/g, "#").slice(0, 30));   // USAGE REPORT (the Hub's own key)
  const r = await fetch(`${base}/${path}${sep}comment=${encodeURIComponent(API_COMMENT)}`, {headers: {Authorization: "ApiKey " + String(env.HUB_TORN_KEY).trim(), Accept: "application/json"}});
  const d = await r.json();
  if (d && d.error) throw new Error("torn " + d.error.code);
  await rawKeep(env, "v1/" + path, d, "hub");                         // 💾 kept as read, used or not (rawkeep.js)
  return d;
}
// 🧰 LOANED UTILITIES (Nov 17 2026, HB Suite 0.2.79 - user: "OC Loans arent refreshing as often as I'd like" ->
// chosen: 1. the Hub reads utilities every 15 minutes · 3. update from the Armoury page · 4. refresh on crime changes).
//   oc_snap hub 'loans:util' = {rows: [{pid, iid, item}], at, seats: ["crimeId:pid"], kick}
//   1. `utilities` rides the armory stock call (same ONE call, no extra) -> rows = every utility out on loan to a
//      current member. Served to loan staff in live "loans" / "spawn" as `loaned` + `loaned_at`.
//   4. seats = every filled seat that needs an item (Recruiting / Planning crimes). When one disappears (the member
//      left, or the crime finished) a loan may just have become unused -> `kick`: the next armoryPull reads at once
//      (LOANS_KICK_GAP_MS apart at most) instead of waiting for the 15 minutes. Called with the crime list from the
//      members' feed (every minute) and from the Hub's own pull.
//   3. sx op "loans_seen" (loansSeen): loan staff on Armoury -> Utilities report what the page shows - see there.
const LOANS_KICK_GAP_MS = 2 * 60 * 1000;
const loanSeats = crimes => { const out = [];
  for (const c of crimes || []) { if (!c || !["Recruiting", "Planning"].includes(c.status)) continue;
    for (const sl of c.slots || []) if (sl && sl.user && sl.item_requirement && sl.item_requirement.id != null) out.push(c.id + ":" + Number(sl.user.id)); }
  return out.sort(); };
// (Dec 18 2026, user: "Blowguns and CattleProds are listed in the weapons section of the armory ... How can we include it
// into the loaning system?" -> option 3) + the WEAPONS and ARMOUR lists from the same answer: their loans count only for
// items an organized crime needs (ocIds = every required item in Torn's OC catalog, ocLoanIids) - war weapons / armour
// out on loan are not OC loans. Every row now says which armoury tab it came from (tab: utilities / weapons / armour).
// weapons / armour missing from the answer -> armWA = false, and the caller keeps the stored rows of those tabs.
const armList = (d, k) => { const v = d && (d[k] || (k === "armor" ? d.armour : null)); return Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : null; };
function loanRowsOf(d, members, ocIds) {
  const arr = armList(d, "utilities");
  if (!arr) return null;
  const out = [];
  // (Dec 23 2026, user: "Loans for items should always use the corresponding tabs for that item type. This should work
  // universally, not just for specific categories or specific items. Medical Items for example are currently not included")
  // EVERY armoury list in the answer counts now (Medical, Drugs, Boosters, Temporary too - Torn's Medical tab has Loan /
  // Retrieve, checked live Dec 23 2026); outside Utilities only items an organized crime needs, as for Weapons / Armour
  const lists = [["utilities", arr]].concat(ocIds ? ARM_LOAN_LISTS.map(([k, tab]) => [tab, armList(d, k)]).filter(x => x[1]) : []);
  for (const [tab, list] of lists) for (const it of list) { if (!it || it.loaned_to == null || it.loaned_to === 0 || it.loaned_to === "0" || it.loaned_to === "") continue;
    const iid = Number(it.ID != null ? it.ID : it.id != null ? it.id : it.item_id) || 0; if (!iid) continue;
    if (tab !== "utilities" && !ocIds.has(iid)) continue;                    // a war weapon / armour loan - not an OC loan
    // (Dec 17 2026, user: "The hub is failing to pick up the loaned items? Latest read was 2 days ago") loaned_to can come
    // as "1,2", a number, or a LIST - of ids or of {id, ...} (generate.py's armory_loans has read all three since Nov 19)
    const lt = it.loaned_to, toks = Array.isArray(lt) ? lt.map(x => x && typeof x === "object" ? (x.id != null ? x.id : x.user_id) : x) : String(lt).split(",");
    for (const tok of toks) { const pid = parseInt(String(tok == null ? "" : tok).trim(), 10);
      if (!pid || (members && !members.has(pid))) continue;                 // ex-members ignored
      out.push({pid, iid, item: String(it.name || "#" + iid).slice(0, 60), tab}); } }
  out.armWA = !!(ocIds && ARM_LOAN_LISTS.every(([k]) => armList(d, k)));
  return out;
}
// Torn's armoury lists besides Utilities -> the tab they're on (sub=...)
const ARM_LOAN_LISTS = [["weapons", "weapons"], ["armor", "armour"], ["temporary", "temporary"], ["medical", "medical"], ["drugs", "drugs"], ["boosters", "boosters"]];
const ARM_TABS_OK = new Set(["utilities", "weapons", "armour", "temporary", "medical", "drugs", "boosters"]);
// a read without the other lists keeps the stored loans of those tabs (rows from before Dec 18 have no tab = utilities)
const loanKeepWA = (rows, prev) => rows && !rows.armWA ? rows.concat((prev || []).filter(x => x && x.tab && x.tab !== "utilities")) : rows;
// every item id an organized crime can require (Torn's OC catalog, oc_snap prod 'catalog', read weekly) - 10 min memo
let OC_IIDS = {at: 0, set: null};
async function ocLoanIids(env) {
  if (OC_IIDS.set && Date.now() - OC_IIDS.at < 600e3) return OC_IIDS.set;
  const cat = await ocSnapGet(env, "prod", "catalog").catch(() => null), set = new Set();
  for (const c of ((cat && cat.data && cat.data.organizedcrimes) || [])) for (const sl of c.slots || [])
    if (sl && sl.required_item && Number(sl.required_item.id) > 0) set.add(Number(sl.required_item.id));
  if (set.size) OC_IIDS = {at: Date.now(), set};
  return set.size ? set : null;
}
// 📄 ARMOURY PAGES (Dec 18 2026, option 3 - checked live on the Weapons tab the same day): Torn lists a tab 50 rows a
// page, ONE row per copy, items alphabetical ignoring capitals ("Bone Saw" before "BT MP9"), every copy of an item
// together (loaned and free copies mixed inside it). So an item's rows - and pages - follow from the copy counts of the
// items before it. Kept from every armory read: oc_snap hub 'arm:order' {weapons: [[iid, copies, name]], armour: [...],
// at} in Torn's order; served to loan staff as arm_order (the Suite works out the page; its own read wins when newer).
const armCmp = (a, b) => { const x = String(a).toLowerCase(), y = String(b).toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; };
function armOrderOf(list) {
  if (!list) return null;
  return list.filter(it => it && it.name).map(it => [Number(it.ID != null ? it.ID : it.id) || 0, Math.max(0, Number(it.quantity != null ? it.quantity : 0) || 0,
    Number(it.available || 0) + Number(it.loaned || 0)), String(it.name).slice(0, 60)]).filter(x => x[0] > 0 && x[1] > 0).sort((a, b) => armCmp(a[2], b[2]));
}
async function armoryPull(env, now, ops, crimes, minAge) {
  const [cur, lr] = await Promise.all([ocSnapGet(env, "hub", "armory").catch(() => null), ocSnapGet(env, "hub", "loans:util").catch(() => null)]);
  const L = (lr && lr.data) || {};
  const seats = Array.isArray(crimes) ? loanSeats(crimes) : (L.seats || []), have = new Set(seats);
  const dropped = Array.isArray(crimes) && Array.isArray(L.seats) && L.seats.some(x => !have.has(x));
  const kick = !!(L.kick || dropped), age = cur ? now - cur.as_of : Infinity;
  // (Dec 17 2026) a stored row dated AHEAD of now would make every write here a silent no-op (ocSnapPut keeps the newest
  // as_of) - the loans would freeze with "no problems" on 📈 API usage. Such a row is overwritten outright, once, and
  // reported.
  const lrAhead = !!(lr && Number(lr.as_of) > now + 60000);
  const putLoans = o => ops.push(lrAhead
    ? env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'loans:util', ?, ?, 'hub') ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(now, JSON.stringify(o))
    : ocSnapPut(env, "hub", "loans:util", now, JSON.stringify(o), "hub"));
  if (age < (minAge != null ? minAge : ARMORY_EVERY_MS - 60000) && !(kick && age >= LOANS_KICK_GAP_MS)) {
    if (kick !== !!L.kick || JSON.stringify(seats) !== JSON.stringify(L.seats || [])) putLoans({rows: L.rows || [], at: L.at || null, seats, kick});
    return;
  }
  const D = (cur && cur.data) || {};
  const ITEMS = armoryItems(await armoryCfg(env));                   // (Nov 30 2026) built-ins not removed + added items
  // the armoury lists to read: always medical, drugs, boosters (+ utilities for the loans); temporary / weapons / armor only
  // when an item there is tracked - still ONE call
  // (Dec 18 2026) weapons + armor are ALWAYS in it now (OC items like Blowgun / Cattle Prod are weapons - their loans and
  // the tabs' page order come from here); temporary only when an item there is tracked - still ONE call
  // (Dec 23 2026) + temporary always: every armoury list feeds the loans (loanRowsOf) - still ONE call
  const extra = ["temporary", "weapons", "armor"];
  const SEL = ["medical", "drugs", "boosters", "utilities"].concat(extra).join(",");
  const ocIds = await ocLoanIids(env);
  // API: Heart Breakers Hub - armory stock + loaned utilities (faction medical + drugs + boosters + utilities [+ the
  // categories of added items], ONE call every Hub run (3 minutes) or on request; sooner when an item seat was vacated)
  // (Dec 9 2026, user: "Some of these calls are replicated." - Torn's API log showed this read twice in the same second
  // every run) Torn's v2 faction endpoint has no medical / drugs / boosters / utilities lists, so the v2 try failed every
  // time and the v1 read followed it; the "v2 doesn't work" memory (ARMORY_V2_BAD) lived in the Worker instance and was
  // lost on every restart. Now straight to v1: ONE call per read.
  // (Dec 17 2026, user: "The hub is failing to pick up the loaned items? Latest read was 2 days ago") when the combined
  // read fails, the loans are still read on their own - utilities alone, the same read the site update makes every run
  // (generate.py armory_loans) - so a problem with the stock lists can't freeze the loans; the stock error is still
  // recorded (pull:errors, shown on 📈 API usage)
  let d, loanMiss = "";
  try { d = await tornV1(env, "faction/?selections=" + SEL); }
  catch (e) {
    try {
      const u = await tornV1(env, "faction/?selections=utilities");   // API: Heart Breakers Hub - loaned utilities (fallback, ONE call)
      const mem = await currentMembers(env).catch(() => null), rows = loanKeepWA(loanRowsOf(u, mem && mem.size >= 5 ? mem : null), L.rows);
      if (rows) { putLoans({rows, at: now, seats, kick: false}); delete LIVE_MEMO["loans:util"];
        await busNote(env, null, "loans", ocHash(JSON.stringify(rows.map(x => [x.pid, x.iid]).sort()))); }
    } catch (e2) { throw new Error(String(e.message || e) + " · utilities: " + String(e2.message || e2)); }
    throw new Error(String(e.message || e) + " (stock) · loans read on their own");
  }
  { const mem = await currentMembers(env).catch(() => null), rows = loanKeepWA(loanRowsOf(d, mem && mem.size >= 5 ? mem : null, ocIds), L.rows);
    let got = rows;
    // (Dec 17 2026, user's 📈 API usage screenshot: last run "No problems", yet "Loans checked 2d 19h ago") the combined
    // read came back WITHOUT a utilities list - silently, so the loans kept their old time. Now the utilities are read on
    // their own when that happens (the call the site update makes every run, which does return them), and a miss there
    // too is reported as a problem (loanMiss, thrown after the stock is saved).
    if (!got) {
      // API: Heart Breakers Hub - loaned utilities on their own (the combined answer had none; ONE call)
      const u = await tornV1(env, "faction/?selections=utilities").catch(() => null);
      got = u ? loanKeepWA(loanRowsOf(u, mem && mem.size >= 5 ? mem : null), L.rows) : null;
      if (!got) loanMiss = u ? "no utilities in Torn's answer (keys: " + Object.keys(u).slice(0, 6).join(",") + ")" : "utilities read failed";
    }
    if (got) { putLoans({rows: got, at: now, seats, kick: false}); delete LIVE_MEMO["loans:util"];
      await busNote(env, null, "loans", ocHash(JSON.stringify(got.map(x => [x.pid, x.iid]).sort()))); }   // 📡 HUB PUSH (only when the list changed)
    else putLoans({rows: L.rows || [], at: L.at || null, seats, kick}); }    // no utilities at all: keep the list, try again
  // (Nov 20 2026, checked once) Torn's faction medical / drugs / boosters lists carry only ID, name, type, quantity - NO
  // loaned / loaned_to - so loans can only be read from utilities here; medical items loaned for OCs aren't visible in the API
  const rows = [].concat(...["medical", "drugs", "boosters", "utilities"].concat(extra).map(k => { const v = d[k] || (k === "armor" ? d.armour : null);
    return Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []; }));
  if (!d.medical && !d.drugs && !d.boosters) throw new Error("no armory in the answer");
  const byName = new Map(rows.filter(x => x && x.name).map(x => [armNorm(x.name), x]));
  const byId = new Map(); rows.forEach(x => { const i = Number(x && (x.ID != null ? x.ID : x.id)); if (i > 0) byId.set(i, (byId.get(i) || 0) + (Number(x.quantity != null ? x.quantity : x.available) || 0)); });
  const stock = {}, ids = Object.assign({}, D.ids || {});
  ITEMS.forEach(it => { if (it.custom) { stock[it.key] = byId.get(it.id) || 0; ids[it.key] = it.id; return; }     // added items: by id (weapons / armor can be many rows)
    const x = byName.get(armNorm(it.name));
    stock[it.key] = x ? Math.max(0, Number(x.quantity != null ? x.quantity : x.available) || 0) : 0;
    const id = x ? Number(x.ID != null ? x.ID : x.id) || 0 : 0; if (id) ids[it.key] = id; else if (!ids[it.key] && it.id) ids[it.key] = it.id; });
  // market values - once a day, or at once for an item that has no price yet
  let prices = Object.assign({}, D.prices || {}), pat = Number(D.prices_at) || 0;
  const want = ITEMS.filter(it => ids[it.key] && (now - pat > ARMORY_PRICE_MS || prices[it.key] == null));
  if (want.length) try {
    // API: Heart Breakers Hub - armory restock prices (torn/items market value, the tracked items in one call, daily)
    const t = await ocTorn(env, "torn/items?ids=" + [...new Set(want.map(it => ids[it.key]))].join(","));
    const got = {}; (Array.isArray(t.items) ? t.items : Object.values(t.items || {})).forEach(x => { if (x && x.id) got[String(x.id)] = x; });
    want.forEach(it => { const x = got[String(ids[it.key])]; if (x) prices[it.key] = Math.round(Number((x.value || {}).market_price) || 0); });
    if (now - pat > ARMORY_PRICE_MS) pat = now;
  } catch (e) { /* stock is still stored; prices next run */ }
  ops.push(ocSnapPut(env, "hub", "armory", now, JSON.stringify({stock, ids, prices, prices_at: pat}), "hub"));
  { const ow = armOrderOf(armList(d, "weapons")), oa = armOrderOf(armList(d, "armor"));   // 📄 the tabs' page order (see armOrderOf)
    if (ow || oa) ops.push(ocSnapPut(env, "hub", "arm:order", now, JSON.stringify({weapons: ow || [], armour: oa || [], at: now}), "hub")); }
  await busNote(env, null, "armory", ocHash(JSON.stringify(stock)), "leaders");   // 📡 HUB PUSH (only when the stock changed)
  if (lrAhead) loanMiss = (loanMiss ? loanMiss + " · " : "") + "stored list was dated " + Math.round((Number(lr.as_of) - now) / 60000) + " min ahead - replaced";
  if (loanMiss) throw new Error("loans: " + loanMiss);                            // (Dec 17 2026) shown on 📈 API usage
}
// 🚫 FACTION LOAN IGNORE LIST (Dec 7 2026, user: "Is there a way leaders can add certain items to a universal \"ignore\" list for loaning/retrieving OC items? Large Suitcases aren't OC items ... These items would forever be ignored by all members who use the script in our faction." -> "1. Only Leaders. 2. Yes, on both suite and hub.")
// oc_config (env "prod", k "loan_ignore") = [{iid|null, name, by, at}] - leaders only (the Suite's op "loan_ignore" and
// OC Management's Team Builder ⚙️ Settings, PUT oc/config). An item on it is NEVER listed to loan (missing) or to
// retrieve (loaned) for anyone: filtered here, at the source (ocSpawnAlerts.missing, loansUtil, loansSeen), so every
// Suite version and the OC Optimizer's To Loan list follow it at once. Matched by item id, or by name when added by
// name only. Armory stock (the Armory tab) is not touched.
const LOAN_IGN_MAX = 100;
const loanIgnKey = n => String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
function loanIgnMatcher(list) {
  const ids = new Set(), names = new Set();
  (Array.isArray(list) ? list : []).forEach(x => { if (!x) return; if (Number(x.iid) > 0) ids.add(Number(x.iid)); if (x.name) names.add(loanIgnKey(x.name)); });
  return (iid, name) => ids.has(Number(iid)) || (!!name && names.has(loanIgnKey(name)));
}
function loanIgnClean(list, prev, by) {
  const old = new Map((Array.isArray(prev) ? prev : []).map(x => [loanIgnKey(x && x.name), x]));
  const out = [], seen = new Set();
  for (const x of Array.isArray(list) ? list : []) {
    const name = String((x && x.name) || "").trim().slice(0, 60), k = loanIgnKey(name);
    if (!k || seen.has(k)) continue; seen.add(k);
    const o = old.get(k);
    out.push({iid: Number(x.iid) > 0 ? Number(x.iid) : (o && Number(o.iid) > 0 ? Number(o.iid) : null), name,
              by: o ? o.by : by, at: o ? o.at : Date.now()});
  }
  return out.slice(0, LOAN_IGN_MAX);
}
async function loanIgnSave(env, list, by) {
  const prev = (await ocConfig(env, "prod")).loan_ignore;
  const v = loanIgnClean(list, prev, by);
  CFG_MEMO.clear();
  await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('prod', 'loan_ignore', ?, ?, ?) " +
    "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by").bind(JSON.stringify(v), Date.now(), by).run();
  delete LIVE_MEMO["loans:util"];
  await busNote(env, null, "loans", ocHash(JSON.stringify(v.map(x => x.name).sort())));   // 📡 HUB PUSH: lists change
  return v;
}
// what loan staff get: {loaned: [{pid, iid, item}], loaned_at}
// (Suite 0.3.12, user: "These items were loaned but have not disappeared yet") To loan leaves out a member who already
// has that item loaned to them in the newest loaned-utilities reading - the crimes data can lag a few minutes behind
function missingNotLoaned(missing, U) {
  const held = new Set(((U && U.loaned) || []).map(x => Number(x.pid) + ":" + Number(x.iid)));
  return (missing || []).filter(m => !held.has(Number(m.pid) + ":" + Number(m.item_id)));
}
async function loansUtil(env) {
  const [r, t, o, oc] = await Promise.all([ocSnapGet(env, "hub", "loans:util").catch(() => null), ocSnapGet(env, "hub", "arm:tabs").catch(() => null),
    ocSnapGet(env, "hub", "arm:order").catch(() => null), ocLoanIids(env).catch(() => null)]);
  const L = (r && r.data) || {}, tabs = (t && t.data && t.data.map) || null;
  const ign = (await ocConfig(env, "prod")).loan_ignore || [], isIgn = loanIgnMatcher(ign);   // (Dec 7 2026) 🚫 faction ignore list
  return Object.assign(L.at ? {loaned: (L.rows || []).filter(x => !isIgn(x.iid, x.item)), loaned_at: Number(L.at), loaned_v: Number(r.as_of) || 0} : {},   // loaned_v: changes with every write
                       tabs ? {arm_tabs: tabs} : {}, {loan_ignore: ign},                                            // (Nov 20 2026) see armTabsPull
                       o && o.data ? {arm_order: o.data} : {}, oc ? {loan_oc: [...oc]} : {});                      // (Dec 18 2026) 📄 pages + OC item ids
}
// 🧰 WHICH ARMOURY TAB HOLDS EACH ITEM (Nov 20 2026, user: "Sometimes loans are different categories of items, not only
// utilities. For example, medical tab, irradiated blood bag is an item for an OC. So the script needs to determine the
// item type and select the correct page for it when loaning or retrieving." + the HTML of every armoury tab): once a day
// the Hub reads the faction's armoury lists with its own key and records item id -> the tab's address name (sub=...):
// weapons, armour, temporary, medical, drugs, boosters, utilities (Torn's API has no "consumables" list - items there
// fall back to utilities in the Suite). Kept in hub 'arm:tabs' {map: {iid: sub}}; served with the loan lists (arm_tabs).
const ARM_TAB_SEL = {weapons: "weapons", armor: "armour", temporary: "temporary", medical: "medical", drugs: "drugs", boosters: "boosters", utilities: "utilities"};
async function armTabsPull(env) {
  const map = {}, add = (sel, d) => { const v = d && d[sel], arr = Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : [];
    arr.forEach(it => { const iid = Number(it && (it.ID != null ? it.ID : it.id)); if (iid > 0 && !map[iid]) map[iid] = ARM_TAB_SEL[sel]; }); };
  // API: Heart Breakers Hub - which armoury tab holds each item (faction armoury lists, Hub key, once a day; one call, or
  // one per list if Torn refuses the combined one)
  try { const d = await tornV1(env, "faction/?selections=" + Object.keys(ARM_TAB_SEL).join(",")); Object.keys(ARM_TAB_SEL).forEach(k => add(k, d)); }
  catch (e) { for (const k of Object.keys(ARM_TAB_SEL)) { try { add(k, await tornV1(env, "faction/?selections=" + k)); } catch (x) { /* that list isn't readable */ } } }
  // (Dec 23 2026, user: "Loans for items should always use the corresponding tabs for that item type. This should work
  // universally") every other Torn item gets its tab from its TYPE (Torn's item catalogue, torn/items - read at most once
  // a day, armoryCatalog; ARM_TYPE_CAT: Medical -> medical, Drug -> drugs, Tool -> utilities ...) - an item the faction
  // has none of right now still opens the right tab. What the armoury lists show always wins.
  try { const cat = await armoryCatalog(env); for (const [iid, , c] of (cat.items || [])) { const t = c === "armor" ? "armour" : c; if (iid > 0 && !map[iid] && ARM_TABS_OK.has(t)) map[iid] = t; } }
  catch (e) { /* the armoury lists alone */ }
  if (Object.keys(map).length) await ocSnapPut(env, "hub", "arm:tabs", Date.now(), JSON.stringify({map}), "hub").run();
  return Object.keys(map).length;
}
// 3. FROM THE ARMOURY PAGE (sx op "loans_seen", loan staff): the Suite, while the member has Armoury -> Utilities open
// and focused, reports {seen: [{iid, pid}], gone: [{iid, pid}]} - rows the page shows on loan, and rows it showed on
// loan a moment ago that are now back (a Retrieve). Applied to the stored list at once so every loan staff member
// sees a Loan / Retrieve within seconds; the Hub's own 15-minute read stays the full truth and replaces it.
// Only current members, whole-number ids, at most 200 rows. Item names come from the stored list / the OC catalog.
// leaders' alert list signature for the sync answer: hash of ocSpawnAlerts, kept 60 s per worker instance
let ALERTS_SIG = {at: 0, v: ""};
async function alertsSig(env) {
  if (Date.now() - ALERTS_SIG.at < 60000) return ALERTS_SIG.v;
  const a = await ocSpawnAlerts(env), txt = JSON.stringify(a || {});
  let h = 0; for (let i = 0; i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) | 0;
  ALERTS_SIG = {at: Date.now(), v: (h >>> 0).toString(36) + "." + txt.length};
  return ALERTS_SIG.v;
}
// BOOSTER CAP BACKUP (Nov 19 2026, user: "#1 with #2 as a backup" - see chainroom.js BOOSTER_CD_MAX): once an hour the
// Hub reads the faction's upgrades with its own key and finds the booster-cooldown upgrade ("... booster cooldown ...
// N hours"); cap = 24 h + N h, kept in hub 'boost:max' {sec, txt} and sent to the Chain Watch room. Any member whose
// Suite reports their own cap uses theirs instead. Nothing found = the room keeps 24 h.
async function boostMaxPull(env) {
  let d = null;
  // API: Heart Breakers Hub - Chain Watch booster cap: the faction's upgrades (Hub key, once a day)
  try { d = await ocTorn(env, "faction/upgrades"); } catch (e) { d = await tornV1(env, "faction/?selections=upgrades"); }
  const txts = [];
  const objs = [];
  const paths = [];
  (function walk(o, depth, parent, path) { if (!o || depth > 7) return;
    if (typeof o === "string") { if (/booster/i.test(o) && /cooldown/i.test(o)) { txts.push(o.slice(0, 120)); if (parent && !objs.includes(parent)) { objs.push(parent); paths.push(path); } } return; }
    if (typeof o === "object") Object.entries(o).forEach(([k, v]) => walk(v, depth + 1, o, typeof v === "object" ? path + "/" + k : path)); })(d, 0, null, "");
  // PEACE / WAR (Nov 19 2026, live check): Torn lists the faction's upgrades per state - upgrades.core (always),
  // upgrades.peace and upgrades.war - and each state has its own booster-cooldown level (ours: peace V = +5 h -> 29 h,
  // war XXIV = +24 h -> 48 h). Only core + the CURRENT state (d.state) count; read every hour so a war starting or
  // ending changes the cap within the hour.
  const state = String((d && d.state) || "").toLowerCase();
  let hrs = 0;
  objs.forEach((o, i) => { const p = String(paths[i] || "").toLowerCase();
    if (!(p.startsWith("/upgrades/core") || (state && p.startsWith("/upgrades/" + state)))) return;
    const t = String(o.ability || o.name || ""); if (/%/.test(t)) return;
    const m = t.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/i); if (m) hrs = Math.max(hrs, Number(m[1])); });
  const sec = hrs > 0 && hrs <= 24 ? Math.round((24 + hrs) * 3600) : 0;
  // (Nov 19 2026, checked once) a member's own perks list shows only the ACTIVE state's upgrade
  // ("faction: + 5 hours maximum booster cooldown" in peace) - the Suite's hourly perks reading relies on that
  await ocSnapPut(env, "hub", "boost:max", Date.now(), JSON.stringify({sec: sec || null, state, txt: objs.map((o, i) => (paths[i] || "").split("/")[2] + ": " + (o.name || "") + " - " + (o.ability || "")).slice(0, 6)}), "hub").run();
  if (sec && env.CHAINROOM) await cwStub(env).fetch("https://do/boostmax", {method: "POST", body: JSON.stringify({sec})}).catch(() => {});
  return sec;
}
async function loansPut(env, who, b) {
  const rows = Array.isArray(b.rows) ? b.rows : null, now = Date.now();
  if (!rows || rows.length > 400 || !rows.every(x => x && Number.isInteger(Number(x.pid)) && Number(x.pid) > 0 && Number.isInteger(Number(x.iid)) && Number(x.iid) > 0))
    return {ok: false, error: "bad rows"};
  const [r, mem] = await Promise.all([ocSnapGet(env, "hub", "loans:util").catch(() => null), currentMembers(env).catch(() => null)]);
  const L = (r && r.data) || {};
  const out = rows.filter(x => !(mem && mem.size >= 5) || mem.has(Number(x.pid)))
    .map(x => ({pid: Number(x.pid), iid: Number(x.iid), item: String(x.item || "#" + Number(x.iid)).slice(0, 60),
                tab: ARM_TABS_OK.has(x.tab) ? x.tab : "utilities"}));   // (Dec 18 2026) which armoury tab; (Dec 23) any of them
  // (Suite 0.3.12, user: "Make the refresh button work for both loans and retrieved items lists") a leader's ↻ Refresh
  // is a fresh Torn read, so it's always kept - unless the Hub read the very same loans in the last minute (no write)
  const sig = a => JSON.stringify(a.map(x => [x.pid, x.iid]).sort());
  if (L.at && now - Number(L.at) < 60000 && sig(L.rows || []) === sig(out)) return {ok: true, kept: true};
  await ocSnapPut(env, "hub", "loans:util", now, JSON.stringify(Object.assign({}, L, {rows: out, at: now, kick: false})), `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`).run();
  delete LIVE_MEMO["loans:util"];
  await busNote(env, null, "loans", ocHash(JSON.stringify(out.map(x => [x.pid, x.iid]).sort())));   // 📡 HUB PUSH
  return {ok: true, at: now};
}
async function loansSeen(env, who, b) {
  const pair = x => x && Number.isInteger(Number(x.iid)) && Number(x.iid) > 0 && Number.isInteger(Number(x.pid)) && Number(x.pid) > 0;
  const seen = Array.isArray(b.seen) ? b.seen : [], gone = Array.isArray(b.gone) ? b.gone : [];
  if (seen.length > 200 || gone.length > 200 || !seen.every(pair) || !gone.every(pair)) return {ok: false, error: "bad rows"};
  const [r, mem, cat, tabsR, ocIds] = await Promise.all([ocSnapGet(env, "hub", "loans:util").catch(() => null), currentMembers(env).catch(() => null), ocSnapGet(env, "prod", "catalog").catch(() => null),
    ocSnapGet(env, "hub", "arm:tabs").catch(() => null), ocLoanIids(env).catch(() => null)]);
  // (Dec 18 2026, Suite: "LOAN / RETRIEVE DONE" - user: "Is there a better way to detect when loans are completed?") a
  // Suite now reports the pair it just loaned / retrieved from ANY armoury tab: a Weapons / Armour item counts only when
  // an organized crime needs it (as in loanRowsOf) and the row keeps its tab
  const tabOf = iid => { const t = ((tabsR && tabsR.data && tabsR.data.map) || {})[iid]; return ARM_TABS_OK.has(t) ? t : "utilities"; };   // (Dec 23) any tab
  const L = (r && r.data) || {};
  if (!L.at) return {ok: true};                              // the Hub hasn't read the armory yet - nothing to lay this over
  const rows = (L.rows || []).slice(), key = x => Number(x.pid) + ":" + Number(x.iid), names = {};
  rows.forEach(x => { names[x.iid] = x.item; });
  for (const c of ((cat && cat.data && cat.data.organizedcrimes) || [])) for (const sl of c.slots || [])
    if (sl.required_item && sl.required_item.id && !names[sl.required_item.id]) names[sl.required_item.id] = String(sl.required_item.name || "").slice(0, 60);
  let n = 0;
  const drop = new Set(gone.map(key)), out = rows.filter(x => { if (drop.has(key(x))) { n++; return false; } return true; }), haveK = new Set(out.map(key));
  for (const x of seen) { const k = key(x); if (haveK.has(k) || drop.has(k) || (mem && mem.size >= 5 && !mem.has(Number(x.pid)))) continue;
    const tab = tabOf(Number(x.iid)); if (tab !== "utilities" && !(ocIds && ocIds.has(Number(x.iid)))) continue;   // a war weapon / armour - not an OC loan
    haveK.add(k); out.push({pid: Number(x.pid), iid: Number(x.iid), item: names[Number(x.iid)] || "#" + Number(x.iid), tab}); n++; }
  let v = Number(r.as_of) || 0;
  if (n) { v = Date.now(); await ocSnapPut(env, "hub", "loans:util", v, JSON.stringify(Object.assign({}, L, {rows: out})), `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`).run();
    await busNote(env, null, "loans", ocHash(JSON.stringify(out.map(x => [x.pid, x.iid]).sort())));   // 📡 HUB PUSH
           delete LIVE_MEMO["loans:util"]; }
  const isIgn = loanIgnMatcher((await ocConfig(env, "prod")).loan_ignore);   // (Dec 7 2026) 🚫 faction ignore list
  return {ok: true, changed: n, loaned: out.filter(x => !isIgn(x.iid, x.item)), loaned_at: Number(L.at), loaned_v: v};
}
// "armory_now": one read at a time per Worker instance; a failed read still answers with the stored reading
let ARMORY_NOW_P = null;
let PRICE_SCAN_AT = 0;                  // (unused since Nov 19 2026 - the prices step keeps its time in D1, see there)
async function armoryNow(env) {
  if (!ARMORY_NOW_P) ARMORY_NOW_P = (async () => { const ops = []; await armoryPull(env, Date.now(), ops, null, ARMORY_NOW_GAP_MS);
    if (ops.length) { await env.OC_DB.batch(ops); delete LIVE_MEMO.armory; delete LIVE_MEMO["armory:brief"]; } })().finally(() => { ARMORY_NOW_P = null; });
  let failed = false; try { await ARMORY_NOW_P; } catch (e) { failed = true; }
  return Object.assign(await armoryView(env), failed ? {stale: true} : {});
}
// every built-in item (removed or not) for the Suite's editor: names, categories, ids - so a removed one can be put back
const ARM_BUILTINS = ARMORY_ITEMS.map(it => ({key: it.key, name: it.name, group: it.group || null, label: it.short || null, cat: ARM_BUILTIN_CAT[it.key] || "medical", id: it.id || null, def: it.min}));
const armoryMinsOf = (cfg, items) => { const m = cfg.min || {};
  const out = {}; items.forEach(it => { const v = Number(m[it.key]); out[it.key] = Number.isFinite(v) && m[it.key] != null ? Math.max(0, Math.round(v)) : it.min; }); return out; };
async function armoryView(env) {
  const [cur, cfg] = await Promise.all([ocSnapGet(env, "hub", "armory").catch(() => null), armoryCfg(env)]);
  const items = armoryItems(cfg), min = armoryMinsOf(cfg, items);
  if (!cur || !cur.data || !cur.data.stock) return {ok: true, at: null, rows: [], low: 0, cost: 0, removed: cfg.removed, cats: ARM_CATS, builtins: ARM_BUILTINS, mins: min};
  const D = cur.data;
  // an item added since the last reading has no stock yet (null) until the next read - shown as "-", never as low
  const rows = items.map(it => { const has = D.stock[it.key] != null, qty = Number(D.stock[it.key]) || 0, price = D.prices && D.prices[it.key] != null ? Number(D.prices[it.key]) : null,
    short = has ? Math.max(0, min[it.key] - qty) : 0;
    return {key: it.key, name: it.name, label: it.short || null, group: it.group || null, cat: it.cat, custom: !!it.custom, id: it.id || null, pending: !has,
            qty, min: min[it.key], def: it.min, price, short, cost: price != null ? short * price : null}; });
  const lowRows = rows.filter(r => r.short > 0);
  return {ok: true, at: Number(cur.as_of) || null, rows, low: lowRows.length, cost: lowRows.reduce((a, r) => a + (r.cost || 0), 0), unpriced: lowRows.filter(r => r.cost == null).length,
          prices_at: Number(D.prices_at) || null, every: ARMORY_EVERY_MS, removed: cfg.removed, cats: ARM_CATS, builtins: ARM_BUILTINS,
          mins: armoryMinsOf(cfg, ARMORY_ITEMS.map(it => Object.assign({}, it)))};
}
// the leaders' Home line: {low, cost, names} - blood bags count as one name
async function armoryBrief(env) {
  const v = await armoryView(env); if (!v.at) return null;
  const low = v.rows.filter(r => r.short > 0), names = [];
  low.forEach(r => { const n = r.group === "blood" ? "Blood bags" : r.name; if (!names.includes(n)) names.push(n); });
  return {low: names.length, cost: v.cost, names, at: v.at};
}
let NOW_MEMBERS_BAD = 0;
async function ocFeedPull(env) {
  if (!env.OC_DB || !env.HUB_TORN_KEY) return;
  const now = Date.now(), ENVS = ["prod", "test"];
  // when the Hub last pulled each dataset (pull:<ds> rows, env 'hub')
  // D1 READS FIX 5 (Nov 19 2026): only the pull:<ds> timer rows (a key range on (env, ds)), not every hub row
  const {results} = await env.OC_DB.prepare("SELECT ds, as_of FROM oc_snap WHERE env = 'hub' AND ds >= 'pull:' AND ds < 'pull;'").all();
  const lastPull = {};
  (results || []).forEach(r => { lastPull[r.ds.replace(/^pull:/, "")] = Number(r.as_of); });
  const due = ds => now - (lastPull[ds] || 0) >= FEED_EVERY[ds] - 30e3;
  const ops = [], mark = ds => ops.push(env.OC_DB.prepare(
    "INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', ?, ?, '{}', 'hub') ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of")
    .bind("pull:" + ds, now));
  // what went wrong, for the OC check workflow (step + Torn error code / error type - nothing else)
  const errs = [];
  const fail = (step, e) => errs.push(step + ": " + String((e && e.message) || e).slice(0, 60));
  const put = (ds, data) => { const txt = JSON.stringify(data); ENVS.forEach(e => ops.push(ocSnapPut(env, e, ds, now, txt, "hub"))); mark(ds); };

  let newHist = false, crimesNow = null, newPrices = false, rosterNow = false, rosterSeen = false, liveMembers = null, warWins = null, wakeCalls = false;   // warWins: ⚔ war windows (Nov 29 2026); wakeCalls: Dec 10 2026
  // PRICE SCAN (Nov 19 2026, user: "Correct this."): reward item ids of the crimes stored THIS run - the prices step
  // prices just these instead of re-reading the whole history; histFull = history came in another way (backfill)
  const newItemIds = new Set(); let histFull = false;
  const noteItems = list => (list || []).forEach(c => (((c && c.rewards) || {}).items || []).forEach(it => { const i = Number(it && it.id); if (i > 0) newItemIds.add(i); }));
  // crimes - every run (1 call)
  try {
    const d = await ocTorn(env, "faction/crimes?cat=available&limit=100&sort=ASC");
    const cl = (d.crimes || []).map(ocFeedCleanCrime);
    try { ocApplyMe(cl, await ocMeGet(env), now); } catch (e) { fail("me", e); }   // ⚡ members' own join / leave reports (last 90 s)
    put("crimes", cl);
    try { await busNote(env, null, "crimes", ocCrimeSig(cl)); } catch (e) { /* 📡 HUB PUSH - the room ignores an unchanged list */ }
    crimesNow = cl;                                          // (the delay check runs after Right now - it reuses that call's members)
  } catch (e) { fail("crimes", e); }
  // RECENTLY COMPLETED (Nov 16 2026, HB Suite 0.2.68 - user: "'Recently Completed' tile. Show the last 5 completed
  // OCs, alert for any that have not been paid out yet." + "How often does the hub refresh crime info? Make this a
  // regular check."): the stored history (oc_hist) keeps a crime as it was when first seen and is only read every
  // 30 min, so it can't tell when a crime gets PAID. This reads the newest 100 completed crimes EVERY run (1 call,
  // every 3 minutes) and keeps a compact list in oc_snap hub 'recent' = {rows: [{id, name, ok, at (s), money, items,
  // paid, paid_at, pct}], newest first}. Served by op live "recent" (ocRecentFor).
  // HISTORY FROM THE SAME CALL (Nov 16 2026, API usage review): this list already holds every newly successful crime,
  // so the stored history is filled from it every run (new ids only) - the separate history call is now only a
  // 6-hourly safety net (FEED_EVERY.history) for anything that scrolled past 100 completed crimes.
  try {
    const d = await ocTorn(env, "faction/crimes?cat=completed&limit=100&sort=DESC");
    ops.push(ocSnapPut(env, "hub", "recent", now, JSON.stringify({rows: ocRecentRows(d.crimes)}), "hub"));
    // the same list, whole, for the SITE's crime history (GET /sx/export?oc=completed) - it then needs no Torn call
    // of its own every 3 hours (Nov 17 2026, one history source)
    ops.push(ocSnapPut(env, "hub", "completed:raw", now, JSON.stringify(d.crimes || []), "hub"));
    const done = (d.crimes || []).filter(c => c && c.id && c.executed_at && c.status === "Successful");
    if (done.length) {
      const known = await histKnown(env, done);                   // (fix 2, Nov 19 2026)
      const fresh = done.filter(c => !known.has(Number(c.id)));
      if (fresh.length) { const hops = []; ENVS.forEach(e => hops.push(...ocHistPut(env, e, fresh, now))); await env.OC_DB.batch(hops); newHist = true; noteItems(fresh); }
    }
  } catch (e) { fail("recent", e); }
  // RIGHT NOW (Nov 12 2026, user: the homepage's live war + chain without asking members for a key): the faction's
  // ranked war and chain, one call every run -> oc_snap 'hub' 'now' (served by /m/now.json)
  try {
    // API: Heart Breakers Hub - Right now (faction chain + wars, one call)
    // ROSTER WITH THE SAME CALL (Nov 16 2026, user: "Roster refresh can happen more regularly with other calls where
    // possible."): `members` is asked for in the same request, so the roster is as fresh as Right now (every run)
    // at no extra call. If Torn refuses the combined request the old two-call way is used and the combined one is
    // not tried again for 6 hours (NOW_MEMBERS_BAD, per Worker instance).
    let d = null;
    if (now - NOW_MEMBERS_BAD > 6 * 3600e3) {
      try { d = await ocTorn(env, "faction?selections=chain,wars,members"); if (!d.members) throw new Error("no members in the answer"); }
      catch (e) { NOW_MEMBERS_BAD = now; d = null; fail("now+members", e); }
    }
    if (!d) d = await ocTorn(env, "faction?selections=chain,wars");
    ops.push(ocSnapPut(env, "hub", "now", now, JSON.stringify({chain: d.chain || null, wars: d.wars || null}), "hub"));
    // (Dec 10 2026) a ranked war announced or running -> wake the war room once this run's writes are saved, so its reads
    // (15 s before the start, 10 s during) begin at the announcement, with or without anyone connected (callsWake)
    { let rw = d.wars && d.wars.ranked; if (Array.isArray(rw)) rw = rw[0];
      if (rw && (rw.war_id || rw.id) && !(rw.end && rw.end <= Math.floor(now / 1000))) wakeCalls = true; }
    try { warWins = await warWinUpdate(env, d.wars && d.wars.ranked, now, ops); } catch (e) { fail("war-win", e); }   // ⚔
    try { await rwTemplatesRefresh(env, d.wars && d.wars.ranked, now, ops); } catch (e) { fail("rw-templates", e); }   // 📜
    try { await scoutUpdate(env, d.wars && d.wars.ranked, now, ops); } catch (e) { fail("scout", e); }                  // 🔎
    try { await warTgtUpdate(env, d.wars && d.wars.ranked, now, ops); } catch (e) { fail("war-tgt", e); }              // 🎯 original required lead
    try { await ourRankUpdate(env, now, ops); } catch (e) { fail("our-rank", e); }                                     // 🏅 our tier (every 6 h)
    if (d.members) {
      const out = {};
      (Array.isArray(d.members) ? d.members : Object.values(d.members)).forEach(m => { if (m && m.id) out[String(m.id)] = String(m.name || ""); });
      liveMembers = Array.isArray(d.members) ? d.members : Object.entries(d.members).map(([id, m]) => Object.assign({id: Number(id)}, m));
      // members as they are NOW (status, last action) for the site's crime check - 0 calls there (GET /sx/export?oc=1)
      ops.push(ocSnapPut(env, "hub", "members:live", now, JSON.stringify(liveMembers.map(m => ({id: Number(m.id), name: m.name, status: m.status || null,
        last_action: m.last_action || null, position: m.position || null}))), "hub"));
      if (Object.keys(out).length >= 5) {
        // stored only when it CHANGED (a join, a leave, a new name) - an unchanged roster keeps its date, so scripts
        // don't download it again and the summaries aren't rebuilt every run; the hourly call is skipped either way
        const old = await ocSnapGet(env, "prod", "roster").catch(() => null);
        const same = old && old.data && JSON.stringify(Object.entries(old.data).sort()) === JSON.stringify(Object.entries(out).sort());
        if (same) { mark("roster"); rosterSeen = true; } else { put("roster", out); rosterNow = true; }
      }
    }
  } catch (e) { fail("now", e); }
  // DELAY CHECK - with the members just read above (no call of its own; it reads them itself only if that failed)
  if (crimesNow) try {
    if (!warWins) warWins = WAR_WIN_MEMO || (((await ocSnapGet(env, "hub", "war-win").catch(() => null)) || {}).data || []);
    await ocDelayCheck(env, crimesNow, now, ops, liveMembers, warWins); } catch (e) { fail("delays", e); }
  // 🧰 ARMORY STOCK - every run (3 minutes) (armoryPull)
  try { await armoryPull(env, now, ops, crimesNow); } catch (e) { fail("armory", e); }
  // OC pass rates of members who opted in with their stored key - only when a NEW crime was found (Nov 2026)
  try { await ocOptinPull(env, now, crimesNow); } catch (e) { fail("oc-optin", e); }
  try { await ocShareAllOn(env, now); } catch (e) { fail("oc-share-all-on", e); }
  // roster - hourly (1 call)
  let newRoster = rosterNow;
  if (!rosterNow && !rosterSeen && due("roster")) try {
    const d = await ocTorn(env, "faction/members");
    const out = {};
    (Array.isArray(d.members) ? d.members : Object.values(d.members || {})).forEach(m => { if (m && m.id) out[String(m.id)] = String(m.name || ""); });
    if (Object.keys(out).length) { put("roster", out); newRoster = true; }
  } catch (e) { fail("roster", e); }
  // catalog - weekly (1 call)
  if (due("catalog")) try {
    const d = await ocTorn(env, "torn/organizedcrimes");
    if ((d.organizedcrimes || []).length) put("catalog", d);
  } catch (e) { fail("catalog", e); }
  // history - every 30 min: newest first until a crime we already have (normally 1 call; first time up to 6)
  if (due("history")) try {
    const fresh = [];
    for (let page = 0; page < 6; page++) {
      const d = await ocTorn(env, `faction/crimes?cat=successful&limit=100&offset=${page * 100}&sort=DESC`);
      const list = d.crimes || [];
      const known = await histKnown(env, list);                       // (fix 2, Nov 19 2026) just this page's newest crimes
      let hit = false;
      for (const c of list) { if (known.has(Number(c.id))) { hit = true; continue; } if (c && c.id && c.executed_at) fresh.push(c); }
      if (hit || list.length < 100) break;
    }
    // stored now (not with the rest at the end) so the prices step below already sees new reward items
    const hops = [];
    if (fresh.length) ENVS.forEach(e => hops.push(...ocHistPut(env, e, fresh, now)));
    if (hops.length) { await env.OC_DB.batch(hops); newHist = true; noteItems(fresh); }
    mark("history");
  } catch (e) { fail("history", e); }
  // history BACKFILL (summaries contract §3, one-time): page back until Torn returns an empty page, a few pages a
  // run, then record the probe (earliest completion + count). Stops for the day on any Torn error (code 14 incl.).
  try { if (await ocBackfill(env, now, ENVS)) { newHist = true; histFull = true; } } catch (e) { fail("backfill", e); }
  // (Nov 19 2026) the faction's booster cap for Chain Watch, once an hour (boostMaxPull - follows peace / war)
  // (Dec 23 2026) "armtabs2": a new name so the map is rebuilt once right after this deploy (+ every item's tab by its type)
  if (now - (lastPull.armtabs2 || 0) > 864e5) { mark("armtabs2"); try { await armTabsPull(env); } catch (e) { fail("armtabs2", e); } }   // (Nov 20 2026)
  if (now - (lastPull.boostmax5 || 0) > 3600e3) { mark("boostmax5"); try { await boostMaxPull(env); } catch (e) { fail("boostmax", e); } }
  // ONE-TIME CLEANUP (Nov 18 2026, keyless sign-in removed - user: "Yes" to deleting page-read rates): pass rates that
  // only ever came from the crimes page (share_src kind 'oc' src 'page', no other source) and the keyless list go.
  try {
    if (!(await env.OC_DB.prepare("SELECT 1 FROM oc_snap WHERE env = 'hub' AND ds = 'cleanup:keyless'").first())) {
      await shareSrcTable(env);
      await env.OC_DB.batch([
        env.OC_DB.prepare("DELETE FROM oc_cpr WHERE env = 'prod' AND player_id IN (SELECT pid FROM share_src WHERE kind = 'oc' AND src = 'page' " +
          "AND pid NOT IN (SELECT pid FROM share_src WHERE kind = 'oc' AND src <> 'page'))"),
        env.OC_DB.prepare("DELETE FROM share_src WHERE kind = 'oc' AND src = 'page'"),
        env.OC_DB.prepare("DELETE FROM oc_snap WHERE env = 'hub' AND ds = 'sx:keyless'"),
        env.OC_DB.prepare("INSERT OR REPLACE INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'cleanup:keyless', ?, '1', 'hub')").bind(now)]);
    }
  } catch (e) { console.log("keyless cleanup: " + String(e.message || e).slice(0, 80)); }
  // prices (item-reward pricing addendum, Nov 2026): EVERY reward item id in the FULL stored history (all types -
  // armor, weapons, medical, drugs, temporaries), priced at value.market_price × 0.95 (Torn's 5% market fee - the
  // value a member can actually realise), saved as {"<id>": {name, price}}. Item without a market price -> 0.
  //   * the full re-price runs once a day, the first timer run after 00:10 TCT (= UTC), so it's the new market day
  //   * any id that turns up in history and isn't priced yet is priced on the next run (no waiting for tomorrow)
  // 1 call per 100 ids (normally one call).
  try {
    // the ids come out of the stored JSON inside D1 (no parsing of every crime here - Worker CPU)
    const cur = await ocSnapGet(env, "prod", "prices");
    const have = (cur && cur.data && typeof cur.data === "object") ? cur.data : {};
    const dayStart = now - now % 86400e3, slot = dayStart + 10 * 60e3;          // 00:10 TCT today
    // one forced full re-price when the 5% net pricing went live (hub row 'prices-net' marks it done)
    const netDone = await env.OC_DB.prepare("SELECT 1 FROM oc_snap WHERE env = 'hub' AND ds = 'prices-net'").first();
    const daily = !netDone || (now >= slot && (lastPull.prices || 0) < slot);
    // (D1 ROW READS, Nov 17 2026 -> Nov 19 2026, user: "Correct this.") The WHOLE-history id scan (~1,700 crimes, it ran
    // ~530 times a day = ~916k rows) now runs only for the daily re-price, when no prices are stored yet, or after a
    // backfill. New crimes stored this run add just their own reward ids (newItemIds - no history read). The
    // tornprobability payout ids (a few dozen hub 'tpp:' rows) are checked at most once an hour - the time is kept in
    // D1 (hub 'pull:pricetp', lastPull.pricetp) so it survives new Worker instances (the old in-memory PRICE_SCAN_AT
    // reset whenever Cloudflare started a fresh copy).
    const full = daily || !cur || histFull;
    const rows = !full ? [...newItemIds].map(i => ({i})) : (await env.OC_DB.prepare("SELECT DISTINCT json_extract(j.value, '$.id') AS i FROM oc_hist, " +
      "json_each(oc_hist.data, '$.rewards.items') AS j WHERE oc_hist.env = 'prod'").all()).results || [];
    // + every reward item in the tornprobability payouts (oc_snap hub 'tpp:<crime>' ids, Nov 2026)
    const tpScan = full || now - (lastPull.pricetp || 0) > 3600e3;
    if (tpScan) mark("pricetp");
    const tpIds = !tpScan ? [] : (await env.OC_DB.prepare("SELECT DISTINCT j.value AS i FROM oc_snap, json_each(oc_snap.data, '$.ids') AS j " +
      "WHERE oc_snap.env = 'hub' AND oc_snap.ds >= 'tpp:' AND ds < 'tpp;'").all().catch(() => ({}))).results || [];
    const all = [...new Set(rows.concat(tpIds).map(r => Number(r.i)).filter(i => i > 0))];
    const list = daily ? all : all.filter(i => !have[String(i)]);
    if (list.length) {
      const out = daily ? {} : Object.assign({}, have);
      for (let i = 0; i < list.length; i += 100) {
        const chunk = list.slice(i, i + 100);
        const d = await ocTorn(env, "torn/items?ids=" + chunk.join(","));
        const got = {};
        (Array.isArray(d.items) ? d.items : Object.values(d.items || {})).forEach(it => { if (it && it.id) got[String(it.id)] = it; });
        chunk.forEach(id => {
          const it = got[String(id)];
          out[String(id)] = {name: String((it && it.name) || (have[String(id)] || {}).name || ""),
                             price: Math.round((Number(((it || {}).value || {}).market_price) || 0) * 0.95)};
        });
      }
      if (daily) all.forEach(id => { if (!out[String(id)]) out[String(id)] = {name: "", price: 0}; });
      put("prices", out);                                   // marks pull:prices only on success
      newPrices = true;                                     // item values in the summaries change with prices
      if (daily && !netDone) ops.push(env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'prices-net', ?, '{}', 'hub') " +
        "ON CONFLICT (env, ds) DO NOTHING").bind(now));
    }
  } catch (e) { fail("prices", e); }
  await env.OC_DB.batch(ops);
  if (wakeCalls) await callsWake(env);                   // (Dec 10 2026) the war room's reads run from the announcement
  // summaries (payout stats + member rates) - AFTER the writes above (they use the new roster + history): whenever
  // history or the roster changed, or none are stored yet
  try {
    // stored summaries from before the net values (Nov 2026) count as missing, so they're worked out once now
    const have = await env.OC_DB.prepare("SELECT 1 FROM oc_snap WHERE env = 'prod' AND ds = 'summaries' AND instr(data, '\"valueMax\"') > 0").first();
    // + new tornprobability payouts (the daily tp_payouts.yml run) since the summaries were last worked out
    const tpNew = await env.OC_DB.prepare("SELECT 1 FROM oc_snap WHERE env = 'hub' AND ds >= 'tpp:' AND ds < 'tpp;' AND as_of > " +
      "COALESCE((SELECT as_of FROM oc_snap WHERE env = 'prod' AND ds = 'summaries'), 0) LIMIT 1").first();
    if (newHist || newRoster || newPrices || !have || tpNew) for (const e of ENVS) await ocSummariesSave(env, e);
  } catch (e) { fail("summaries", e); }
  // the automatic team plan (live crimes) - after everything above is saved (it reads the new roster / summaries)
  if (crimesNow) try { await ocAutoPlan(env, crimesNow, now); } catch (e) { fail("plan", e); }
  // Discord: ping members whose assigned seat just became joinable; delete pings once they've joined (Nov 13 2026)
  if (crimesNow) try { await ocAssignPings(env, crimesNow); } catch (e) { fail("pings", e); }
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'pull:errors', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(errs)).run();
}


// =====================================================================================================
// OC ASSIGNMENT PINGS (Nov 13 2026, user: "Ping them on discord when they are assigned, if their discord ID is
// available, with a link to their crimeID and the assigned role and success rate." Decisions: everyone gets pinged
// unless they're already in their role; only once the seat becomes JOINABLE; joined = delete; every new mention is a
// NEW message so the member gets notified).
// Runs after the planner on the 3-minute pull. Joinable = a live team's reserved seat (not joined, not queued behind
// the member's current crime) in a crime that's Recruiting in Torn with that role still open. One message per seat
// (crime id + role + member), posted with the crimes channel webhook (Worker secret OC_DISCORD_WEBHOOK, copied from
// the DISCORD_WEBHOOK_CRIMES GitHub secret; never logged). Members without a linked Discord account (Torn
// /v2/user/{id}/discord, Hub key - cached a day per member) aren't pinged (the 📣 Notify list covers them).
// A ping is deleted when its seat is no longer a joinable assignment: the member joined (the user's rule), or the
// plan moved them / the crime filled or went. D1 oc_ping {k, msg_id, pid, crime_id, created}. At most 8 posts and
// 8 deletes per run (Worker sub-request budget). Counts only in logs - nothing else.
const OC_CRIME_URL = id => `https://www.torn.com/factions.php?step=your&type=1#/tab=crimes&crimeId=${id}`;
async function ocDiscordIds(env, pids) {
  const cur = ((await ocSnapGet(env, "hub", "discord:ids").catch(() => null)) || {}).data || {};
  const now = Date.now(); let changed = false, calls = 0;
  for (const pid of pids) {
    const c = cur[String(pid)];
    if (c && now - c.at < 864e5) continue;
    if (calls >= 8) break;                                   // the rest next run
    let did = null; calls++;
    try {
      // API: Heart Breakers Hub - OC assignment pings (Discord link, Torn V2, key in the header)
      const d = await ocTorn(env, `user/${Number(pid)}/discord`);
      const x = d && (d.discord || d);
      did = x && (x.discord_id || x.discordId || x.discordID);
      did = did && /^\d+$/.test(String(did)) ? String(did) : null;
    } catch (e) { continue; }
    cur[String(pid)] = {id: did, at: now}; changed = true;
  }
  if (changed) await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'discord:ids', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(cur)).run().catch(() => {});
  return cur;
}
// DISCORD MESSAGE LAYOUTS (Nov 14 2026, user: "Create the discord message editor to the hub webpage"): leaders edit
// how each channel's messages look on the leaders' page discord.html (config.json "discord_layout"); the site build
// writes the same settings to the leaders' db/discord_layout.json, read here (cached 5 min per isolate) so the Hub's
// OWN posts match the rest of the channel: OC assignment pings ("crimes") and chain watch shift pings ("chains").
// Same rules as generate.py _dc_style: name / picture on new posts only; the header line only where the message sends
// text; one colour / footer / time on cards. No webhook address is ever in the file.
let DC_LAYOUT = null, DC_LAYOUT_AT = 0;
async function dcLayout(env) {
  if (DC_LAYOUT && Date.now() - DC_LAYOUT_AT < 300000) return DC_LAYOUT;
  try {
    const r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(env.LEADER_DIR)}/db/discord_layout.json`));
    DC_LAYOUT = r.ok ? await r.json().catch(() => ({})) : {};
  } catch (e) { DC_LAYOUT = DC_LAYOUT || {}; }
  DC_LAYOUT_AT = Date.now();
  return DC_LAYOUT;
}
async function dcStyle(env, ch, method, body) {
  const L = ((await dcLayout(env)) || {})[ch];
  if (!L || !body) return body;
  const p = JSON.parse(JSON.stringify(body)), name = String(L.name || "").trim().slice(0, 80), av = String(L.avatar || "").trim();
  if (method === "POST") { if (name && !/discord|clyde/i.test(name)) p.username = name; if (/^https:\/\//.test(av)) p.avatar_url = av; }
  const head = String(L.header || "").trim();
  if (head && (method === "POST" || "content" in p)) p.content = (head + (p.content ? "\n" + p.content : "")).slice(0, 2000);
  const col = L.one_color && /^#?[0-9a-f]{6}$/i.test(String(L.color || "")) ? parseInt(String(L.color).replace("#", ""), 16) : null;
  const foot = String(L.footer || "").trim();
  for (const e of p.embeds || []) {
    if (!e || typeof e !== "object") continue;
    if (col != null) e.color = col;
    if (foot) { const old = String((e.footer || {}).text || "").trim(); e.footer = Object.assign({}, e.footer || {}, {text: (L.footer_mode === "replace" || !old ? foot : `${old} · ${foot}`).slice(0, 2048)}); }
    if (L.timestamp && !e.timestamp) e.timestamp = new Date().toISOString();
  }
  return p;
}
function ocHookUrl(env, suffix) {
  const u = new URL(String(env.OC_DISCORD_WEBHOOK).trim()), extra = suffix || "";
  if (extra.startsWith("?")) { new URLSearchParams(extra.slice(1)).forEach((v, k) => u.searchParams.set(k, v)); return u.toString(); }
  u.pathname = u.pathname.replace(/\/$/, "") + extra; return u.toString();
}
// pings created before this were posted without the name + ID - edited once (see 1b)
const OC_PING_NAMES_AT = Date.UTC(2026, 10, 14, 1, 0);
// (rows written from now on store created >= OC_PING_NAMES_AT, so the backfill never edits a new-wording ping again)
// the ping's text. Name + ID always next to the mention (Nov 13 2026, user): a member whose Discord account isn't in
// the server - or one Discord hasn't loaded yet (phones) - shows as "@unknown-user", so the name + ID says who it is
// MESSAGE CONFIG (Nov 14 2026, Discord message editor -> config "discord_messages".oc_ping, via the leaders'
// db/discord_layout.json "_msg"): three templates - main / leave (only when they must leave another crime first) /
// stats (only when there's a pass rate or team success). Blank = the built-in wording below. Placeholders:
// {mention} {name} {pid} {crime} {crime_id} {link} {role} | leave: {leave_crime} {leave_id} {leave_link} {leave_role}
// | stats: {stats} (pass rate · team success). Pings already posted are edited to a changed template (step 1c).
const OC_PING_DEF = {
  main: "🕵️ {mention} (**{name}** [{pid}]) you're assigned to **[{crime} #{crime_id}](<{link}>)** as **{role}**",
  leave: "↪ Leave **[{leave_crime} #{leave_id}](<{leave_link}>)** ({leave_role}) first - you haven't started planning there and this one pays more",
  stats: "-# {stats} · join it now - this message goes away once you're in"};
const dcFill = (t, v) => String(t).replace(/\{([a-z_]+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
const ocPingTpl = T => ({main: (T && T.main) || OC_PING_DEF.main, leave: (T && T.leave) || OC_PING_DEF.leave, stats: (T && T.stats) || OC_PING_DEF.stats});
function ocPingText(did, x, T) {
  const P = ocPingTpl(T);
  const rate = x.rate != null ? `your pass rate **${Math.round(x.rate)}%**` : "";
  const succ = x.succ != null ? `${x.calc ? "🎲 " : ""}team success **${Math.round(x.succ)}%**` : "";
  const v = {mention: `<@${did}>`, name: x.name || "?", pid: x.pid, crime: x.crime, crime_id: x.crime_id, link: OC_CRIME_URL(x.crime_id), role: x.position,
             stats: [rate, succ].filter(Boolean).join(" · ")};
  if (x.leave) Object.assign(v, {leave_crime: x.leave.crime, leave_id: x.leave.crime_id, leave_link: OC_CRIME_URL(x.leave.crime_id), leave_role: x.leave.position});
  return (dcFill(P.main, v)
    // MOVING (Nov 13 2026): a better-paying seat while they wait in another crime (their planning hasn't started)
    + (x.leave ? "\n" + dcFill(P.leave, v) : "")
    + (rate || succ ? "\n" + dcFill(P.stats, v) : "")).slice(0, 1900);
}
// ======================================================================================================
// 📢 SUITE ANNOUNCEMENTS (Nov 16 2026, HB Suite 0.2.66). User: "Can we get an ability for Leaders to send out an Alert
// Tile to the Suite. Kind of like the Update one, but customizable for leadership to send messages to Suite users. This
// can be an option in both the HUB and on the Suite for leadership under an 'Announcement' tab."  User's choices:
//   1. ONE at a time (a new one replaces the current one).
//   2/3/4. Two kinds: "announce" (yellow - a member can dismiss it; optional expiry) and "urgent" (red - can't be
//      dismissed by members, only deleted by leaders, and MUST expire within 24 h: the leader picks 1-24 hours).
//   5. no link button.  6. no sound / phone alert.
//   7. AUDIENCE, multi-select (a member sees it when ANY selected group fits): all · queue (in the chain queue right
//      now - the ChainRoom's board) · leaders · roles (faction positions).
//   8. HISTORY of past announcements (who sent, when, how it ended) - no "seen by" counts.
//   9. Discord post: optional later, via a webhook - NOT built ("Disabled for now").
// Stored in oc_snap hub 'announce' = {cur: {id, text, type, aud: {all, queue, leaders, roles: []}, by, at, until|null}
// | null, log: [newest first, 50 at most: cur's fields + ended: replaced|deleted|expired, ended_at, ended_by]}.
// Leaders: annDo (the Suite's op "announce" and the site's /l/ann/*). Members: annFor, sent with op live "now".
// Plain text only, 200 characters at most.
// ======================================================================================================
// (Dec 7 2026, HB Suite 0.3.35, user: "Leader Announcements can only be sent one at a time. Multiple announcements should
// be visible if they're active, up to 3." -> "End the oldest of that type. There should only ever be 1 urgent notification
// and 2 possible normal notifications.") Stored now as {list: [active, newest first], log}; an old {cur} is read as a
// one-item list. Sending ends the OLDEST active one of the same type once that type is full (urgent 1 · announce 2).
// Delete takes {id}; with no id (an older Suite) it ends the newest. `cur` is still returned (= the newest) for older Suites.
const ANN_MAX = 200, ANN_LIMIT = {urgent: 1, announce: 2};
async function annState(env) { const s = await ocSnapGet(env, "hub", "announce").catch(() => null); const d = (s && s.data) || {};
  const list = Array.isArray(d.list) ? d.list : d.cur ? [d.cur] : [];
  return {list, log: Array.isArray(d.log) ? d.log : []}; }
async function annSave(env, st) {
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'announce', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(Date.now(), JSON.stringify(st)).run();
  delete LIVE_MEMO.ann;                                    // members see the change on their next "now" (this instance at once)
  // (Dec 7 2026, user: "I want them to be immediate if possible") 📡 push note "ann" -> every connected Suite re-reads
  // op live "now" straight away (socket AND long-poll devices - chainroom.js /bus), so the strips / tile show at once
  await busNote(env, null, "ann", Date.now());
}
// an expired current announcement moves to the log (done lazily, whenever a leader looks or sends)
function annRetire(st, a, how, by) { if (!a) return;
  st.log.unshift(Object.assign({}, a, {ended: how, ended_at: how === "expired" ? a.until : Date.now(), ended_by: by || null}));
  st.log = st.log.slice(0, 50); st.list = st.list.filter(x => x.id !== a.id); }
async function annDo(env, ctx, who, b) {
  if (!env.OC_DB) return {ok: false, error: "Hub storage isn't set up yet"};
  const st = await annState(env), now = Date.now(), by = `${who.name} [${who.id}]`;
  let dirty = false;
  for (const a of st.list.slice()) if (a.until && a.until <= now) { annRetire(st, a, "expired"); dirty = true; }
  if (b.do === "send") {
    const text = String(b.text || "").replace(/\s+/g, " ").trim();
    if (!text) return {ok: false, error: "Write a message first."};
    if (text.length > ANN_MAX) return {ok: false, error: `Keep it to ${ANN_MAX} characters (this is ${text.length}).`};
    const type = b.type === "urgent" ? "urgent" : "announce", hours = Math.round(Number(b.hours) || 0);
    if (type === "urgent" && !(hours >= 1 && hours <= 24)) return {ok: false, error: "An urgent announcement must expire in 1 to 24 hours."};
    if (type === "announce" && !(hours >= 0 && hours <= 168)) return {ok: false, error: "Expiry must be 0 (none) to 168 hours."};
    const a = b.aud && typeof b.aud === "object" ? b.aud : {};
    const aud = {all: !!a.all, queue: !!a.queue, leaders: !!a.leaders, roles: (Array.isArray(a.roles) ? a.roles : []).map(x => String(x).slice(0, 40)).filter(Boolean).slice(0, 20)};
    if (!aud.all && !aud.queue && !aud.leaders && !aud.roles.length) return {ok: false, error: "Pick who should see it."};
    if (aud.all) { aud.queue = false; aud.leaders = false; aud.roles = []; }
    // that type full -> the oldest of that type ends ("replaced")
    const same = st.list.filter(x => x.type === type).sort((x, y) => x.at - y.at);
    while (same.length >= ANN_LIMIT[type]) annRetire(st, same.shift(), "replaced", by);
    st.list.unshift({id: now.toString(36), text, type, aud, by, at: now, until: hours ? now + hours * 3600e3 : null});
    dirty = true;
  } else if (b.do === "delete") {
    const a = b.id ? st.list.find(x => x.id === String(b.id)) : st.list[0];
    if (a) { annRetire(st, a, "deleted", by); dirty = true; }
  }
  st.list.sort((x, y) => y.at - x.at);
  if (dirty) await annSave(env, st);
  // the positions leaders can pick from: the current roster's
  let positions = [];
  try { const ms = await currentMembers(env, ctx); positions = [...new Set([...(ms ? ms.values() : [])].map(m => m.position || "").filter(Boolean))].sort((x, y) => x.localeCompare(y)); } catch (e) {}
  return {ok: true, list: st.list, cur: st.list[0] || null, limit: ANN_LIMIT, log: st.log.slice(0, 30), positions, max: ANN_MAX};
}
// one member's view of the active announcements: [{id, text, type, by, at, until}] - urgent first, then newest (expired /
// not for them left out). (0.3.35: a list; op live "now" sends it as `announces` + the first as `announce` for older Suites)
async function annFor(env, who) {
  if (!env.OC_DB || !who) return [];
  const st = await liveMemo("ann", () => annState(env)), now = Date.now(), pos = String(who.position || "").trim().toLowerCase();
  let board = null;
  const out = [];
  for (const c of (st && st.list) || []) {
    if (c.until && c.until <= now) continue;
    const a = c.aud || {};
    let ok = !!a.all || (a.leaders && !!who.leader) || (a.roles || []).some(r => String(r).trim().toLowerCase() === pos);
    if (!ok && a.queue && env.CHAINROOM) {
      try { if (!board) board = await liveMemo("board", async () => (await cwStub(env).fetch("https://do/board")).json());
        ok = ((board && board.queue) || []).some(x => Number(x.pid) === Number(who.id)); } catch (e) {}
    }
    if (ok) out.push({id: c.id, text: c.text, type: c.type, by: c.by, at: c.at, until: c.until || null});
  }
  return out.sort((x, y) => (x.type === "urgent" ? 0 : 1) - (y.type === "urgent" ? 0 : 1) || y.at - x.at);
}
// ✅ RECENTLY COMPLETED for one member (op live "recent"). User's choices (Nov 16 2026): "1. Everyone" sees it ·
// the last 5 completed crimes · "6. Yes keep them if they're unpaid" (an unpaid crime older than the last 5 stays
// listed) · "5. Total crime payout" · "3. 1 hour" before unpaid counts as late · "2. Heart Stopper+" are the ones
// shown it as late · "4. Red tag only. No need for any actual alerts."  UNPAID = a successful crime with money that
// has no payout recorded. late: true is only sent to Heart Stopper / HR / leaders (who.loans - the same staff group
// as the item loans) once the crime finished over an hour ago; everyone else just sees it as waiting.
const OC_UNPAID_LATE_MS = 3600e3;
async function ocRecentFor(env, who) {
  if (!env.OC_DB) return {ok: true, rows: [], as_of: null};
  const s = await liveMemo("recent", () => ocSnapGet(env, "hub", "recent").catch(() => null));
  const all = (s && s.data && Array.isArray(s.data.rows)) ? s.data.rows : [], now = Date.now(), staff = !!(who && (who.leader || who.loans));
  const unpaid = r => r.ok && r.money > 0 && !r.paid;
  const pick = all.slice(0, 5).concat(all.slice(5).filter(unpaid));
  return {ok: true, as_of: s ? s.as_of : null, staff,
    rows: pick.map(r => ({id: r.id, name: r.name, ok: r.ok, at: r.at, money: r.money, items: r.items, paid: r.paid, paid_at: r.paid_at,
                          unpaid: unpaid(r), late: staff && unpaid(r) && now - r.at * 1000 > OC_UNPAID_LATE_MS}))};
}
// SETTLE TIME (Nov 16 2026, user: "Settle for at least 30 minutes before a notification for members with the Suite."):
// a reservation (role.since = when the plan made it) is only ANNOUNCED - the member's assignment in the Suite, the
// first Discord ping, the leaders' Notify list - once it has stayed the same for OC_SETTLE_MS. Exceptions: a leader's
// LOCKED team (placed by hand - shown at once), a member already told by a leader (told), and a member the planner MOVED
// here (movedTo: the live move log's entry for them points at this crime) - that is a QUIET UPDATE of something they
// already saw, shown straight away with a "changed from" note instead of disappearing for half an hour.
const OC_SETTLE_MS = 30 * 60e3;
const ocSettled = (t, r, now, movedTo) => !!(t && t.lock) || !!r.told || !r.since || now - Number(r.since) >= OC_SETTLE_MS
  || !!(movedTo && t && t.crime_id != null && String(movedTo.to) === String(t.crime_id));
// the live move log's entry for one member ({at, to, from} crime ids) when it is under a day old, else null
async function ocMovedTo(env, pid) {
  if (!pid) return null;
  const ml = ((await ocSnapGet(env, "hub", "plan:moves").catch(() => null)) || {}).data || {}, m = ml[String(pid)];
  return m && Date.now() - Number(m.at) < 864e5 ? m : null;
}
async function ocAssignPings(env, crimes) {
  if (!env.OC_DB || !env.OC_DISCORD_WEBHOOK) return;
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS oc_ping (k TEXT PRIMARY KEY, msg_id TEXT, pid INTEGER, crime_id INTEGER, created INTEGER)").run();
  const cfg = await ocConfig(env, "prod"), plan = cfg.plan || {};
  const byId = new Map((crimes || []).map(c => [String(c.id), c]));
  const label = sl => (sl.position_info && sl.position_info.label) || sl.position || "";
  // ANY CRIME (Nov 13 2026, user: "It should remove them regardless of what crime they join"): a member sitting in
  // ANY crime slot in Torn right now (any crime, any role) has no joinable assignment - their ping is deleted (and none
  // is posted) straight from the crimes feed, without waiting for the planner to drop their reservation
  const inCrime = new Map();                                 // pid -> the crime id they sit in
  for (const c of crimes || []) for (const sl of c.slots || []) if (sl.user && sl.user.id) inCrime.set(Number(sl.user.id), String(c.id));
  const pinged = new Set((((await env.OC_DB.prepare("SELECT pid FROM oc_ping").all().catch(() => null)) || {}).results || []).map(x => Number(x.pid)));
  const want = new Map();                                    // k -> {pid, name, crime, crime_id, position, rate, succ}
  for (const t of plan.teams || []) {
    if (t.kind !== "live" || t.crime_id == null) continue;
    const c = byId.get(String(t.crime_id));
    if (!c || c.status !== "Recruiting") continue;
    const open = new Set((c.slots || []).filter(sl => !sl.user).map(label));
    for (const r of t.roles || []) {
      // MOVING (Nov 13 2026): a member still sitting in the crime they're planned to LEAVE (r.leave) is pinged, with a
      // "leave it first" line; sitting in any other crime -> no ping (as before)
      const sit = inCrime.get(Number(r.pid)), moving = !!(r.leave && sit != null && sit === String(r.leave.crime_id));
      if (r.pid == null || r.existing || r.queued || !open.has(r.position) || (sit != null && !moving)) continue;
      if (!ocSettled(t, r, Date.now(), null) && !pinged.has(Number(r.pid))) continue;   // SETTLE: no first ping until it has held 30 min (a member with a ping already gets it EDITED - quiet)
      want.set(`${t.crime_id}|${r.position}|${r.pid}`, {pid: Number(r.pid), name: r.name || "", crime: t.crime, crime_id: t.crime_id,
        position: r.position, rate: r.rate, succ: t.succ, calc: !!t.succ_calc, leave: moving ? r.leave : null});
    }
  }
  const have = new Map((((await env.OC_DB.prepare("SELECT k, msg_id FROM oc_ping").all()).results) || []).map(x => [x.k, x.msg_id]));
  const TPL = (((await dcLayout(env)) || {})._msg || {}).oc_ping || null;      // the leaders' template (or built-in)
  const TSIG = JSON.stringify([ocPingTpl(TPL), ((await dcLayout(env)) || {}).crimes || null]);                     // template + channel look
  await env.OC_DB.prepare("ALTER TABLE oc_ping ADD COLUMN tpl TEXT").run().catch(() => {});                       // (once - "duplicate column" is fine)
  // 0. POSITION CHANGED -> EDIT, NOT A NEW POST (Nov 13 2026, user: "Members whose positions change, update their
  // discord post. Dont create a new one."): a member whose old ping no longer matches (different crime or role) but who
  // has a NEW joinable assignment gets their existing message EDITED to the new crime / role (the row is re-keyed), so
  // no second message is posted. An edit doesn't notify Discord again. Old message gone (404) -> the row is dropped and
  // step 2 posts a fresh one. A member with no linked Discord (no message) just has the row re-keyed.
  const pidOfKey = k => Number(String(k).split("|")[2]);
  const freshByPid = new Map();
  for (const [k, x] of want) if (!have.has(k) && !freshByPid.has(x.pid)) freshByPid.set(x.pid, k);
  let edits = 0;
  for (const [k, mid] of [...have]) {
    if (want.has(k)) continue;
    const nk = freshByPid.get(pidOfKey(k));
    if (!nk) continue;                                       // no new assignment for them - step 1 deletes it
    const x = want.get(nk);
    if (mid) {
      if (edits >= 8) break;
      edits++;
      const ids1 = await ocDiscordIds(env, [x.pid]), d = ids1[String(x.pid)];
      if (!d || !d.id) continue;                             // not looked up - next run
      let st = 0;
      try { const res = await fetch(ocHookUrl(env, `/messages/${encodeURIComponent(mid)}`), {method: "PATCH", headers: {"Content-Type": "application/json"},
          body: JSON.stringify(await dcStyle(env, "crimes", "PATCH", {content: ocPingText(d.id, x, TPL), allowed_mentions: {users: [d.id]}}))}); st = res.status; } catch (e) { continue; }
      if (st === 404) { await env.OC_DB.prepare("DELETE FROM oc_ping WHERE k = ?").bind(k).run().catch(() => {}); have.delete(k); continue; }
      if (st < 200 || st >= 300) continue;                   // try again next run
    }
    await env.OC_DB.prepare("UPDATE oc_ping SET k = ?, crime_id = ?, created = ?, tpl = ? WHERE k = ?").bind(nk, x.crime_id, Math.max(Date.now(), OC_PING_NAMES_AT), mid ? TSIG : null, k).run().catch(() => {});
    have.delete(k); have.set(nk, mid); freshByPid.delete(x.pid);
  }
  // 1. delete pings whose seat isn't a joinable assignment any more (joined, moved, filled, gone)
  let dels = 0;
  for (const [k, mid] of have) {
    if (want.has(k)) continue;
    if (dels >= 8) break;
    let done = true;
    if (mid) { dels++; try { const res = await fetch(ocHookUrl(env, `/messages/${encodeURIComponent(mid)}`), {method: "DELETE"}); done = res.ok || res.status === 404; } catch (e) { done = false; } }
    if (done) await env.OC_DB.prepare("DELETE FROM oc_ping WHERE k = ?").bind(k).run().catch(() => {});
  }
  // 1b. NAME + ID BACKFILL (Nov 13 2026): pings posted before the name + ID were added (created before
  // OC_PING_NAMES_AT) are EDITED in place to the new wording - an edit doesn't notify anyone again
  const old = (((await env.OC_DB.prepare("SELECT k, msg_id FROM oc_ping WHERE msg_id IS NOT NULL AND created < ?").bind(OC_PING_NAMES_AT).all()).results) || [])
    .filter(x => want.has(x.k)).slice(0, 8);
  if (old.length) {
    const ids0 = await ocDiscordIds(env, [...new Set(old.map(x => want.get(x.k).pid))]);
    for (const o of old) {
      const x = want.get(o.k), d = ids0[String(x.pid)];
      if (!d || !d.id) continue;
      try {
        const res = await fetch(ocHookUrl(env, `/messages/${encodeURIComponent(o.msg_id)}`), {method: "PATCH", headers: {"Content-Type": "application/json"},
          body: JSON.stringify(await dcStyle(env, "crimes", "PATCH", {content: ocPingText(d.id, x, TPL), allowed_mentions: {users: [d.id]}}))});
        if (res.ok || res.status === 404) await env.OC_DB.prepare("UPDATE oc_ping SET created = ? WHERE k = ?").bind(Math.max(Date.now(), OC_PING_NAMES_AT), o.k).run().catch(() => {});
      } catch (e) { /* next run */ }
    }
  }
  // 1c. MESSAGE CONFIG CHANGED (Nov 14 2026, user: "Old messages can be edited to match the format too"): pings
  // posted with an older template / channel look are edited in place (up to 8 per run; an edit doesn't notify)
  const stale = (((await env.OC_DB.prepare("SELECT k, msg_id FROM oc_ping WHERE msg_id IS NOT NULL AND COALESCE(tpl, '') != ?").bind(TSIG).all()).results) || [])
    .filter(x => want.has(x.k)).slice(0, 8);
  if (stale.length) {
    const idsT = await ocDiscordIds(env, [...new Set(stale.map(x => want.get(x.k).pid))]);
    for (const o of stale) {
      const x = want.get(o.k), d = idsT[String(x.pid)];
      if (!d || !d.id) continue;
      try {
        const res = await fetch(ocHookUrl(env, `/messages/${encodeURIComponent(o.msg_id)}`), {method: "PATCH", headers: {"Content-Type": "application/json"},
          body: JSON.stringify(await dcStyle(env, "crimes", "PATCH", {content: ocPingText(d.id, x, TPL), allowed_mentions: {users: [d.id]}}))});
        if (res.ok || res.status === 404) await env.OC_DB.prepare("UPDATE oc_ping SET tpl = ? WHERE k = ?").bind(TSIG, o.k).run().catch(() => {});
      } catch (e) { /* next run */ }
    }
  }
  // 2. ping the new ones (once per seat; no linked Discord = recorded without a message, not pinged)
  const fresh = [...want].filter(([k]) => !have.has(k));
  if (!fresh.length) return;
  const ids = await ocDiscordIds(env, [...new Set(fresh.map(([, x]) => x.pid))]);
  let posts = 0;
  for (const [k, x] of fresh) {
    const d = ids[String(x.pid)];
    if (!d) continue;                                        // not looked up yet - next run
    if (!d.id) { await env.OC_DB.prepare("INSERT OR IGNORE INTO oc_ping (k, msg_id, pid, crime_id, created) VALUES (?, NULL, ?, ?, ?)").bind(k, x.pid, x.crime_id, Math.max(Date.now(), OC_PING_NAMES_AT)).run().catch(() => {}); continue; }
    if (posts >= 8) break;
    posts++;
    const body = {content: ocPingText(d.id, x, TPL),
                  allowed_mentions: {users: [d.id]}};
    try {
      const res = await fetch(ocHookUrl(env, "?wait=true"), {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(await dcStyle(env, "crimes", "POST", body))});
      if (!res.ok) continue;                                 // try again next run
      let mid = null; try { const m = await res.json(); mid = m && /^\d+$/.test(String(m.id)) ? String(m.id) : null; } catch (e) { mid = null; }
      await env.OC_DB.prepare("INSERT OR REPLACE INTO oc_ping (k, msg_id, pid, crime_id, created, tpl) VALUES (?, ?, ?, ?, ?, ?)").bind(k, mid, x.pid, x.crime_id, Math.max(Date.now(), OC_PING_NAMES_AT), TSIG).run();
    } catch (e) { continue; }
  }
}

// =====================================================================================================
// OC SUMMARIES FEED (Nov 2026) - project doc claude/oc-optimizer-hub-summaries-contract.md ("Option B")
// The script stops keeping crime history: /oc/bundle (and /oc/snapshot/read) carry `summaries`, worked out HERE from
// the Hub's full history (oc_hist) in SQL - D1 does the JSON work, so the Worker's CPU stays tiny:
//   summaries = {as_of: newest completion (ms), window: 100,
//     payouts: {crime: {samples, moneyAvg, moneyMin, moneyMax, respAvg, respMin, respMax, items: {id: avg count},
//                       itemBased}}           <- the latest `window` completions of each crime (cash PRE-split)
//     memberRates: {crime: {baseRole: [{pid, name, rate}]}}   <- each CURRENT member's latest rate, ALL history
//   POST /oc/history {key, env, crime?, limit? (50, max 200), before? (ms)} -> {ok, rows: [crimes as Torn gave them],
//        next: ms cursor | null} - on-demand raw history (the script doesn't store it)
//   GET  /oc/history/stats -> {ok, count, earliest (ms), done} - the backfill probe (how far back Torn's data goes)
// =====================================================================================================
const SUM_WINDOW = 100;
const SUM_BASE_ROLE = "trim(CASE WHEN instr(label, '#') > 0 THEN substr(label, 1, instr(label, '#') - 1) ELSE label END)";

// D1 READS FIXES 1 + 3 (Nov 19 2026, user: "Sure." - "1. pass rates from history: rebuild only when new completed crimes
// arrive ... 3. crime summaries: only redo the crime types that just changed", each with a daily full rebuild as the
// safety net). The history-derived parts are kept in oc_snap (env, 'sum:cache'):
//   types  {crime: {samples, mavg, mmin, mmax, ravg, rmin, rmax, ppavg, items: {id: qty}, rows: [[cash, [[id, qty]..]]..]}}
//          - each crime type's latest SUM_WINDOW completions, worked out in JS from ONE query (was 4 SQL scans)
//   rates  {"crime|role|pid": [rate, t]} - each member's newest pass rate per crime / base role over ALL history
//   at     history rows stored after this time (oc_hist.as_of, indexed) are the "new" ones next time (2 min margin -
//          re-reading a row twice is harmless: types are recomputed whole, rates keep the newest)
//   day    UTC day of the last FULL rebuild - a new day = full rebuild (also: no cache yet)
// Incremental run: read only the rows stored since `at` (as_of index), recompute just their crime types (by the
// json name expression index idx_oc_hist_name - a few hundred rows) and merge their slots into rates. A run with no
// new rows (roster / prices / settings / tornprobability changes) reads no history at all. Same results as before.
const SUM_CACHE_MARGIN_MS = 120e3;
let SUM_INDEX_OK = false;
const sumBaseRole = label => { const t = String(label); const i = t.indexOf("#"); return (i > 0 ? t.slice(0, i) : t).trim(); };
// one crime type's latest-window figures from its rows [{n, rw}] (rw = the rewards object) - same maths as the old SQL
function sumType(rows) {
  const o = {samples: rows.length, mavg: 0, mmin: 0, mmax: 0, ravg: null, rmin: null, rmax: null, ppavg: null, items: {}, rows: []};
  const cash = [], resp = [], pp = [];
  for (const r of rows) {
    const rw = r.rw || {}, m = Number(rw.money) || 0; cash.push(m);
    if (rw.respect != null && isFinite(Number(rw.respect))) resp.push(Number(rw.respect));
    const pc = rw.payout && rw.payout.percentage; if (pc != null && isFinite(Number(pc))) pp.push(Number(pc));
    const its = Array.isArray(rw.items) ? rw.items : Object.values(rw.items || {}), list = [];
    for (const it of its) { if (!it || typeof it !== "object") continue;
      const id = it.id ?? it.item_id, q = Number(it.quantity ?? it.amount ?? 1) || 0;
      if (id != null) { o.items[String(id)] = (o.items[String(id)] || 0) + q; list.push([String(id), q]); } }
    o.rows.push([m, list]);
  }
  if (cash.length) { o.mavg = cash.reduce((a, b) => a + b, 0) / cash.length; o.mmin = Math.min(...cash); o.mmax = Math.max(...cash); }
  if (resp.length) { o.ravg = resp.reduce((a, b) => a + b, 0) / resp.length; o.rmin = Math.min(...resp); o.rmax = Math.max(...resp); }
  if (pp.length) o.ppavg = pp.reduce((a, b) => a + b, 0) / pp.length;
  return o;
}
// latest SUM_WINDOW completions per crime type -> {crime: sumType}; names = only these types (null = all)
async function sumTypes(db, envName, names) {
  const filt = names ? " AND json_extract(data, '$.name') IN (SELECT value FROM json_each(?))" : "";
  const q = db.prepare(`WITH c AS (SELECT json_extract(data, '$.name') AS crime, json_extract(data, '$.rewards') AS rw,
                                          ROW_NUMBER() OVER (PARTITION BY json_extract(data, '$.name') ORDER BY executed_at DESC) AS n
                                   FROM oc_hist WHERE env = ?${filt})
                        SELECT crime, n, rw FROM c WHERE n <= ? AND crime IS NOT NULL`);
  const {results} = await (names ? q.bind(envName, JSON.stringify(names), SUM_WINDOW) : q.bind(envName, SUM_WINDOW)).all();
  const by = {};
  for (const r of results || []) { let rw = null; try { rw = r.rw ? JSON.parse(r.rw) : null; } catch (e) {} (by[r.crime] || (by[r.crime] = [])).push({n: r.n, rw}); }
  const out = {}; for (const [c, rows] of Object.entries(by)) out[c] = sumType(rows.sort((a, b) => a.n - b.n));
  return out;
}
// merge history rows' slots into rates {"crime|role|pid": [rate, t]} - the newest t wins
function sumRatesMerge(rates, crime, t, slots) {
  for (const sl of (Array.isArray(slots) ? slots : Object.values(slots || {}))) {
    if (!sl || typeof sl !== "object") continue;
    const pid = sl.user && sl.user.id, rate = sl.checkpoint_pass_rate;
    if (pid == null || rate == null) continue;
    const label = (sl.position_info && sl.position_info.label) ?? sl.position; if (label == null) continue;
    const k = crime + "|" + sumBaseRole(label) + "|" + pid, cur = rates[k];
    if (!cur || Number(t) > cur[1]) rates[k] = [Number(rate), Number(t)];
  }
}
async function ocSummaries(env, envName) {
  const db = env.OC_DB, start = Date.now(), today = new Date(start).toISOString().slice(0, 10);
  if (!SUM_INDEX_OK) { await db.prepare("CREATE INDEX IF NOT EXISTS idx_oc_hist_name ON oc_hist (env, json_extract(data, '$.name'), executed_at)").run().catch(() => {}); SUM_INDEX_OK = true; }
  const top = await db.prepare("SELECT MAX(executed_at) AS t FROM oc_hist WHERE env = ?").bind(envName).first();
  const cRow = await ocSnapGet(env, envName, "sum:cache").catch(() => null);
  let C = cRow && cRow.data && cRow.data.day === today && cRow.data.types && cRow.data.rates ? cRow.data : null;
  if (C) {
    // INCREMENTAL: only the history rows stored since the cache
    const {results} = await db.prepare("SELECT executed_at, data FROM oc_hist WHERE env = ? AND as_of > ?").bind(envName, Number(C.at) || 0).all();
    const fresh = (results || []).map(r => { try { return {t: r.executed_at, d: JSON.parse(r.data)}; } catch (e) { return null; } }).filter(Boolean);
    if (fresh.length) {
      const names = [...new Set(fresh.map(x => x.d && x.d.name).filter(Boolean))];
      if (names.length) Object.assign(C.types, await sumTypes(db, envName, names));
      fresh.forEach(x => { if (x.d && x.d.name) sumRatesMerge(C.rates, x.d.name, x.t, x.d.slots); });
      C.at = start - SUM_CACHE_MARGIN_MS;
      await ocSnapPut(env, envName, "sum:cache", Date.now(), JSON.stringify(C), "hub").run().catch(() => {});
    }
  } else {
    // FULL rebuild (first run / a new UTC day): every type + every member's rates from the whole history
    const types = await sumTypes(db, envName, null);
    const rq = await db.prepare(
      `WITH s AS (SELECT json_extract(h.data, '$.name') AS crime, h.executed_at AS t,
                         json_extract(j.value, '$.user.id') AS pid, json_extract(j.value, '$.checkpoint_pass_rate') AS rate,
                         COALESCE(json_extract(j.value, '$.position_info.label'), json_extract(j.value, '$.position')) AS label
                  FROM oc_hist AS h, json_each(h.data, '$.slots') AS j WHERE h.env = ?),
            b AS (SELECT crime, t, pid, rate, ${SUM_BASE_ROLE} AS role FROM s WHERE pid IS NOT NULL AND rate IS NOT NULL),
            r AS (SELECT crime, role, pid, rate, t, ROW_NUMBER() OVER (PARTITION BY crime, role, pid ORDER BY t DESC) AS n FROM b)
       SELECT crime, role, pid, rate, t FROM r WHERE n = 1`).bind(envName).all();
    const rates = {}; for (const r of rq.results || []) rates[r.crime + "|" + r.role + "|" + r.pid] = [Number(r.rate), Number(r.t)];
    C = {day: today, at: start - SUM_CACHE_MARGIN_MS, types, rates};
    await ocSnapPut(env, envName, "sum:cache", Date.now(), JSON.stringify(C), "hub").run().catch(() => {});
  }
  // NET VALUE per completion (Nov 2026, project doc claude/oc-optimizer-hub-netpayout-addendum.md): each of the
  // latest `window` completions' cash + reward items at today's prices (net of the 5% fee), x the members' share
  // (the leaders' fixed % if set, else that crime's average recorded payout %, else 80%) -> valueMin / Avg / Max.
  // Every crime with >= 1 successful completion is included (no minimum).
  const priS = (await ocSnapGet(env, envName, "prices")) || (await ocSnapGet(env, "prod", "prices"));
  const prices = (priS && priS.data) || {};
  const cfgO = await ocConfig(env, envName).catch(() => ({}));
  const fixedShare = cfgO.opts && cfgO.opts.share != null ? Number(cfgO.opts.share) : null;
  const ros = await ocSnapGet(env, envName, "roster");
  const roster = (ros && ros.data) || null;
  const payouts = {};
  for (const [crime, T] of Object.entries(C.types)) {
    payouts[crime] = {samples: T.samples, moneyAvg: Math.round(T.mavg || 0), moneyMin: T.mmin || 0, moneyMax: T.mmax || 0,
                      respAvg: T.ravg == null ? null : Math.round(T.ravg), respMin: T.rmin ?? null, respMax: T.rmax ?? null,
                      items: {}, itemBased: false,
                      ppAvg: T.ppavg == null ? null : Math.round(T.ppavg)};   // average payout % to members (Nov 2026)
    const p = payouts[crime];
    for (const [id, q] of Object.entries(T.items || {})) p.items[id] = Math.round(100 * (q || 0) / p.samples) / 100;
    p.itemBased = p.moneyMax === 0 && Object.keys(p.items).length > 0;
    const vals = (T.rows || []).map(([m, its]) => (Number(m) || 0) + (its || []).reduce((a, [id, q]) => a + (Number(q) || 0) * (Number((prices[String(id)] || {}).price) || 0), 0));
    if (vals.length) {
      const share = (fixedShare != null ? fixedShare : (p.ppAvg ?? 80)) / 100;
      p.valueMin = Math.round(Math.min(...vals) * share);
      p.valueAvg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * share);
      p.valueMax = Math.round(Math.max(...vals) * share);
      p.share = Math.round(share * 100);                   // the members' share used (%)
    }
  }
  // TORNPROBABILITY PAYOUTS (Nov 2026, the user): tornprobability.com's recorded outcomes (many factions) are the
  // AUTHORITATIVE payout data - stored daily by tools/tp_payouts.py as oc_snap hub 'tpp:<crime>'. Per crime:
  //   valueMax = the best recorded successful run (cash + its items at their recorded quantity, today's net prices,
  //              x the members' share) - UNLESS our own best (above) is higher: then ours stays (maxSrc "hub")
  //   valueAvg = their average successful run (cash avg + average item counts) - shown as "average pay per day"
  //   valueMin = their worst successful run;  respect min / avg / max, average items, cash min / avg / max = theirs
  //   src "tp", tpRuns (successful runs recorded), tpAt (ms). A crime with no tornprobability data keeps ours.
  try {
    const tpRows = ((await db.prepare("SELECT ds, as_of, data FROM oc_snap WHERE env = 'hub' AND ds >= 'tpp:' AND ds < 'tpp;'").all()).results) || [];
    for (const row of tpRows) {
      let t; try { t = JSON.parse(row.data); } catch (e) { continue; }
      if (!t || !(t.runs > 0)) continue;
      const crime = row.ds.slice(4);
      const p = payouts[crime] || (payouts[crime] = {samples: 0, items: {}, itemBased: false, ppAvg: null});
      const share = (fixedShare != null ? fixedShare : (p.ppAvg ?? 80)) / 100;
      const iv = its => Object.entries(its || {}).reduce((a, [i, q]) => a + (Number(q) || 0) * (Number((prices[i] || {}).price) || 0), 0);
      const vals = (t.outs || []).map(o => (Number(o[0]) || 0) + iv(o[1]));
      if (!vals.length) continue;
      const tpMax = Math.round(Math.max(...vals) * share);
      const ourMax = p.valueMax;
      p.valueMax = ourMax != null && ourMax > tpMax ? ourMax : tpMax;
      p.maxSrc = ourMax != null && ourMax > tpMax ? "hub" : "tp";
      p.valueAvg = Math.round(((Number(t.cashAvg) || 0) + iv(t.items)) * share);
      p.valueMin = Math.round(Math.min(...vals) * share);
      p.share = Math.round(share * 100);
      p.moneyAvg = t.cashAvg; p.moneyMin = t.cashMin; p.moneyMax = Math.max(t.cashMax || 0, p.maxSrc === "hub" ? (p.moneyMax || 0) : 0);
      if (t.respMax != null) { p.respAvg = t.respAvg; p.respMin = t.respMin; p.respMax = t.respMax; }
      p.items = Object.assign({}, t.items || {});
      p.itemBased = !(t.cashMax > 0) && Object.keys(p.items).length > 0;
      if (!(p.samples > 0)) p.samples = t.runs;          // a crime we've never run: its tornprobability runs
      p.src = "tp"; p.tpRuns = t.runs; p.tpAt = Number(row.as_of) || 0;
    }
  } catch (e) { /* no tornprobability data yet - our own figures stand */ }
  const memberRates = {};
  const rateRows = Object.entries(C.rates).map(([k, v]) => { const [crime, role, pid] = k.split("|"); return {crime, role, pid, rate: v[0], t: v[1]}; });
  for (const r of rateRows) {
    if (roster && roster[String(r.pid)] == null) continue;                 // members who left aren't suggested
    const byRole = memberRates[r.crime] || (memberRates[r.crime] = {});
    (byRole[r.role] || (byRole[r.role] = [])).push({pid: Number(r.pid), name: roster ? roster[String(r.pid)] : "#" + r.pid,
                                                     rate: Math.round(r.rate), t: (Number(r.t) || 0) * 1000});   // t: when (ms) - newest rate wins
  }
  for (const byRole of Object.values(memberRates)) for (const l of Object.values(byRole)) l.sort((a, b) => b.rate - a.rate);
  return {as_of: (Number(top && top.t) || 0) * 1000, window: SUM_WINDOW, payouts, memberRates};
}
async function ocSummariesSave(env, envName) {
  const s = await ocSummaries(env, envName);
  // stored with its own write time as the version, so a recompute (e.g. a member renamed) still reaches clients;
  // the "newest completion" stays in the data as as_of
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES (?, 'summaries', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
    .bind(envName, Date.now(), JSON.stringify(s)).run();
}

// on-demand raw history (newest first)
async function ocHistoryPage(env, body) {
  const limit = Math.max(1, Math.min(200, Number(body.limit) || 50));
  const before = Number(body.before) > 0 ? Math.floor(Number(body.before) / 1000) : 4e9;      // ms cursor -> s
  const crime = typeof body.crime === "string" && body.crime ? body.crime.slice(0, 60) : null;
  const q = crime
    ? env.OC_DB.prepare("SELECT executed_at, data FROM oc_hist WHERE env = ? AND executed_at < ? AND json_extract(data, '$.name') = ? ORDER BY executed_at DESC LIMIT ?")
        .bind(body.env, before, crime, limit)
    : env.OC_DB.prepare("SELECT executed_at, data FROM oc_hist WHERE env = ? AND executed_at < ? ORDER BY executed_at DESC LIMIT ?")
        .bind(body.env, before, limit);
  const rows = (await q.all()).results || [];
  const next = rows.length === limit ? Number(rows[rows.length - 1].executed_at) * 1000 : null;
  return new Response(`{"ok":true,"rows":[${rows.map(r => r.data).join(",")}],"next":${next}}`,
                      {headers: {...OC_CORS, "Content-Type": "application/json"}});
}

// the backfill probe - counts + a date only (no key needed: nothing personal)
async function ocHistStats(env) {
  if (!env.OC_DB) return ocErr(503, "OC sharing isn't set up yet");
  const r = await env.OC_DB.prepare("SELECT COUNT(*) AS n, MIN(executed_at) AS e FROM oc_hist WHERE env = 'prod'").first();
  const b = await ocSnapGet(env, "hub", "backfill");
  return ocJson({ok: true, count: r ? r.n : 0, earliest: r && r.e ? r.e * 1000 : null, done: !!(b && b.data && b.data.done)});
}

// one-time backfill: BACKFILL_PAGES pages per timer run (offset kept in oc_snap env 'hub' ds 'backfill'), until an
// empty page. Returns true if it stored anything.
const BACKFILL_PAGES = 5;
async function ocBackfill(env, now, ENVS) {
  const st = (await ocSnapGet(env, "hub", "backfill")) || {data: {}};
  const b = st.data || {};
  if (b.done) return false;
  if (b.paused_day && b.paused_day === Math.floor(now / 86400e3)) return false;     // Torn said stop: tomorrow
  let off = Number(b.offset) || 0, got = [], done = false, err = null;
  for (let i = 0; i < BACKFILL_PAGES; i++) {
    let d;
    try { d = await ocTorn(env, `faction/crimes?cat=successful&limit=100&offset=${off}&sort=DESC`); }
    catch (e) { err = e; break; }
    const list = (d.crimes || []).filter(c => c && c.id && c.executed_at);
    if (!(d.crimes || []).length) { done = true; break; }
    got = got.concat(list);
    off += (d.crimes || []).length;
  }
  if (got.length) { const ops = []; ENVS.forEach(e => ops.push(...ocHistPut(env, e, got, now))); await env.OC_DB.batch(ops); }
  const out = {offset: off, done, pages_total: (b.pages_total || 0) + Math.ceil(got.length / 100)};
  if (err) out.paused_day = Math.floor(now / 86400e3);
  if (done) {
    const r = await env.OC_DB.prepare("SELECT COUNT(*) AS n, MIN(executed_at) AS e FROM oc_hist WHERE env = 'prod'").first();
    Object.assign(out, {count: r.n, earliest: r.e * 1000, finished: now});
  }
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'backfill', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(out)).run();
  if (err) throw err;
  return got.length > 0;
}


// =====================================================================================================
// AUTOMATIC TEAM PLAN (Nov 2026): every timer run (3 min) the deployed plan (prod) is maintained from the crimes
// that exist in Torn right now - gate/oc_planner.js (the same planner as the OC Management page's Auto-build):
// open slots of recruiting crimes are filled (skipped when the crime can't reach the target), leftovers get
// "needs spawn" teams, nothing valid is reshuffled, locked teams are kept. Saved only when something changed
// (by "auto (Hub)"). Inputs, all from D1: feed crimes / roster / catalog / summaries / prices, shared rates
// (oc_cpr), the leaders' settings (oc_config: opts, disabled) - no Torn calls.
// =====================================================================================================
const OC_AUTO_MIN = 10;   // shortest scheduled re-plan, minutes (Nov 17 2026, user: "Remove the options under 10 minutes.")
const OC_OPTS_DEFAULT = {target: 75, minRole: 65, minZero: null, cap: 85, holdHours: 0, noShowHours: 6, includeBusy: false, share: null, queueHours: 0, auto: true, autoMinutes: OC_AUTO_MIN,
  // 🛡 SAFEGUARDS (Nov 16 2026, user: "Enable safeguards for the primary team builder. Add settings to the Team Builder
  // page under their own category"): on by default - see gate/oc_planner.js SAFEGUARDS ON THE LIVE PLAN TOO
  safeOn: true, safeGain: 10, safeCooldown: 24, safeBack: 72, safeProtect: true,
  shAlert: 75, shMin: 50, shPause: 12,                      // 🔬 Shadow settings (Shadow plan only)
  lineUp: 2};                                               // LINE-UP (Nov 16 2026): members lined up per crime - gate/oc_planner.js
// DELAY RECORD for placement (Nov 2026): each member's crime delays in the last 30 days (data/crime_delays.json - the
// same log behind the Discord delay posts and the reliability score's "Crimes" part) and how many crimes they took
// part in (oc_hist), refreshed HOURLY into oc_snap hub 'delay-stats':
//   {pid: {n: crimes delayed, long: delayed 2 h+, hrs: total hours they held crimes up, runs: crimes completed}}
// The planner turns that into the hours of delay they're likely to cause per crime (hrs / runs) and charges it
// against the crime's pay (a crime held up h hours pays everyone in it h hours later).
const DELAY_DAYS = 30;
async function ocDelayStats(env, now) {
  const cur = await ocSnapGet(env, "hub", "delay-stats").catch(() => null);
  if (cur && now - Number(cur.as_of) < 3600e3) return cur.data || {};
  const out = {};
  try {
    const r = await fetch(`https://api.github.com/repos/${DATA_REPO}/contents/data/crime_delays.json?ref=main`,
                          {headers: Object.assign(ghHeaders(env), {Accept: "application/vnd.github.raw"})});
    if (!r.ok) return (cur && cur.data) || {};
    const log = await r.json(), t0 = now / 1000 - DELAY_DAYS * 86400, seen = {};
    for (const e of log.delays || []) {
      if (!e || Number(e.start) < t0) continue;
      const pid = String(e.member), mins = e.minutes != null ? Number(e.minutes) : Math.max(0, (now / 1000 - Number(e.start)) / 60);
      const o = out[pid] || (out[pid] = {n: 0, long: 0, hrs: 0, runs: 0});
      const k = pid + "|" + e.crime;                       // one crime counts once, however many reasons
      if (!seen[k]) { seen[k] = mins; o.n++; o.hrs += mins / 60; if (mins >= 120) o.long++; }
      else if (mins > seen[k]) { o.hrs += (mins - seen[k]) / 60; if (seen[k] < 120 && mins >= 120) o.long++; seen[k] = mins; }
    }
    const {results} = await env.OC_DB.prepare(
      `SELECT json_extract(j.value, '$.user.id') AS pid, COUNT(*) AS runs FROM oc_hist AS h, json_each(h.data, '$.slots') AS j
       WHERE h.env = 'prod' AND h.executed_at >= ? AND json_extract(j.value, '$.user.id') IS NOT NULL GROUP BY pid`)
      .bind(Math.floor(now / 1000 - DELAY_DAYS * 86400)).all();
    for (const x of results || []) { const pid = String(x.pid); if (out[pid]) out[pid].runs = Number(x.runs) || 0; }
    for (const o of Object.values(out)) o.hrs = Math.round(o.hrs * 10) / 10;
  } catch (e) { return (cur && cur.data) || {}; }
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'delay-stats', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(out)).run();
  return out;
}

// (Nov 13 2026, user: "The only time a spawn alert should appear is if members pass rate is too high for any of the
// available crimes") - the planner now makes spawn teams only for those members, so every alert below is one of them.
// SPAWN ALERTS (Nov 12 2026, the user: "Give alerts to spawn higher paying jobs when members who qualify are available
// or becoming available"): every spawn team in the live plan whose crime has no recruiting instance with an open slot
// of its roles = "spawn this". Best pay per member per day first. For the Hub script (op live "spawn", leaders) - the
// OC Management page works the same out from the plan itself. No Torn call (the plan + the crimes feed snapshot).
//   -> {ok, as_of, alerts: [{crime, difficulty, seats, pay_day (per member, best recorded), ready (members free now),
//        queued (still in a crime), next_free (ms, soonest queued member), held_until (ms) | null, names: [...]}]}
// MY OC (Nov 14 2026, user: Hub script Home - "A new tile should show your Organized Crime information"): the member's
// own crime right now from the OC data feed (the Hub's 3-minute Torn copy - no Torn call here) and their seat in the
// live plan. {ok, as_of, current: {crime, crime_id, status, position, progress, ready_at, filled, seats} | null,
//  assignment: {crime, crime_id, position, rate, joined, queued, leave, kind} | null, succ}
async function ocMine(env, pid) {
  pid = Number(pid);
  const cfg = await ocConfig(env, "prod"), plan = cfg.plan || {};
  const snap = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'prod' AND ds = 'crimes'").first().catch(() => null);
  let crimes = []; try { const d = snap ? JSON.parse(snap.data) : []; crimes = Array.isArray(d) ? d : (d.crimes || []); } catch (e) {}
  // HB SUITE 0.2.3 (Nov 14 2026, user: "OC Page should show more crime details about the crime you're in. 'Join Now' Pay
  // per day is the most important"): the crime's detail (difficulty, every slot: role, member, planning %, pass rate)
  // and its PAY PER MEMBER PER DAY - the Join Now figure when it's a recruiting crime with an open seat (the same
  // planner stats as /oc/plan join_now: pay_day x inst_mult), else the crime type's normal figure. Same for the seat
  // you're assigned to.
  const ps = await ocSnapGet(env, "hub", "plan:stats").catch(() => null), P = (ps && ps.data) || {};
  // (0.2.5) planning crimes' join-now figures too (plan_mult / plan_days) - the Suite shows the maximum, "(est)"
  const pd = P.pay_day || {}, pmin = P.pay_day_min || {}, mult = Object.assign({}, P.plan_mult || {}, P.inst_mult || {}),
        days = Object.assign({}, P.plan_days || {}, P.inst_days || {});
  const members = await currentMembers(env).catch(() => null);
  const nameOf = id => ((members && members.get(Number(id))) || {}).name || null;
  const payOf = (c, crimeName) => {
    const name = c ? c.name : crimeName, hi = pd[name], lo = pmin[name];
    if (!hi) return null;
    const id = c ? String(c.id) : null, m = id ? Number(mult[id]) || 0 : 0;
    // join-now pay (0.2.5): any recruiting or planning crime the planner has a multiplier for; join_now flags the
    // recruiting ones with an open seat (the "⚡ Join now" label)
    const open = !!(c && c.status === "Recruiting" && (c.slots || []).some(sl => !sl.user) && (c.slots || []).some(sl => sl.user));
    const jn = m > 0 && !!c && (c.status === "Recruiting" || c.status === "Planning");
    return {pay_day: Math.round(hi * (jn ? m : 1)), pay_day_min: lo != null ? Math.round(lo * (jn ? m : 1)) : null, normal: Math.round(hi),
            join_now: jn && open, est: jn, days: id && days[id] != null ? Number(days[id]) : null};
  };
  // YOUR PAY PER DAY, FIXED AT WHEN YOU JOINED (Nov 15 2026, user: "The Suite should show YOUR 'Join Now' pay per day
  // when you joined the crime."): for the crime you're IN, the join-now figure is worked out from the moment you took
  // your seat (slot user.joined_at) instead of from now - so it no longer climbs as the payout gets closer, and it's
  // comparable with the join-now pay of a crime you're assigned to. Same arithmetic as the planner's instDays:
  //   crime type's days = mult x days (plan:stats); downtime = type days - seats;
  //   your days = max(1, time from joining to ready + downtime);  pay = type's pay per day x type days / your days.
  // Falls back to the from-now figure when the join time or the planner's figures aren't known.
  // YOUR "JOINED" PAY PER DAY (Nov 17 2026, user: "Each individual person would have their own 'Joined' pay per day
  // that's based on the time they joined." - after "A delayed crime should not lower its pay per day ... never drop
  // below its starting amount."): the crime's join-now multiplier stored the first time the Hub saw you in the seat
  // ('pay:joined', ocAutoPlan) x the crime type's pay - fixed, so delays can't lower it. Not stored yet (just joined,
  // before the next plan run) -> the crime's current figure, which is the same number.
  const PJ = ((await ocSnapGet(env, "hub", "pay:joined").catch(() => null)) || {}).data || {};
  const payMine = (c, sl) => {
    const base = payOf(c); if (!base) return base;
    const id = String(c.id), pidS = String((sl && sl.user && sl.user.id) || ""), k = Number((PJ[id] || {})[pidS]) || 0, cur = Number(mult[id]) || 0;
    if (!(k > 0)) return Object.assign({}, base, {join_now: false, yours: true, your_days: base.days != null ? Math.round(base.days * 10) / 10 : null});
    const yd = base.days != null && cur > 0 ? base.days * cur / k : null;
    return {pay_day: Math.round(base.normal * k), pay_day_min: pmin[c.name] != null ? Math.round(pmin[c.name] * k) : null, normal: base.normal,
            join_now: false, est: true, yours: true, days: base.days, your_days: yd != null ? Math.round(yd * 10) / 10 : null};
  };
  const teamOf = c => (plan.teams || []).find(t => t.crime_id != null && String(t.crime_id) === String(c.id));
  // TEAM SUCCESS (HB Suite 0.2.24, Nov 15 2026, user: "Team success is empty. This should be the weighted success rate
  // based on the tornprobability info."): tornprobability.com's exact chance when the Hub has it for this crime + these
  // rates (full team, tp:success), else the ROLE-WEIGHTED average of the seated members' pass rates (tp:weights - the
  // same tpWeighted the planner and OC Management use), else the plan's own figure. success_kind says which.
  const tpW = ((await ocSnapGet(env, "hub", "tp:weights").catch(() => null)) || {}).data || null;
  const tpS = ((await ocSnapGet(env, "hub", "tp:success").catch(() => null)) || {}).data || null;
  const succOf = (crimeName, roles, planSucc) => {
    const ex = tpS && tpW && tpW.names ? tpSuccessOf(tpS, tpW.names, crimeName, roles) : null;
    if (ex && ex.chance != null) return {success: ex.chance, success_kind: "exact"};
    const filled = roles.filter(r => r.pid != null && r.rate != null);
    const w = filled.length ? tpWeighted(tpW, crimeName, filled) : null;
    if (w != null) return {success: w, success_kind: "weighted"};
    return {success: planSucc ?? null, success_kind: planSucc != null ? "plan" : null};
  };
  const slotRoles = c => (c.slots || []).map(sl => ({position: (sl.position_info && sl.position_info.label) || sl.position || "",
    pid: sl.user ? Number(sl.user.id) : null, rate: typeof sl.checkpoint_pass_rate === "number" ? sl.checkpoint_pass_rate : null}));
  const sharesOf = c => tpRoleShares(tpW, c.name, (c.slots || []).map(sl => (sl.position_info && sl.position_info.label) || sl.position || "")) || {};
  const detail = c => Object.assign({difficulty: c.difficulty ?? null, created_at: c.created_at || null, planning_at: c.planning_at || null, ready_at: c.ready_at || null,
    expired_at: c.expired_at || null, pay: payOf(c),
    slots: (c.slots || []).map(sl => ({position: (sl.position_info && sl.position_info.label) || sl.position || "", pid: sl.user ? Number(sl.user.id) : null,
      name: sl.user ? nameOf(sl.user.id) : null, progress: sl.user ? Number(sl.user.progress) || 0 : null,
      rate: typeof sl.checkpoint_pass_rate === "number" ? Math.round(sl.checkpoint_pass_rate) : null, you: !!(sl.user && Number(sl.user.id) === pid),
      weight: sharesOf(c)[(sl.position_info && sl.position_info.label) || sl.position || ""] ?? null}))},   // (0.2.25) role weight, % of the crime
    succOf(c.name, slotRoles(c), (teamOf(c) || {}).succ));
  let current = null;
  for (const c of crimes) for (const sl of c.slots || []) if (sl.user && Number(sl.user.id) === pid)
    current = Object.assign({crime: c.name, crime_id: c.id, status: c.status, position: (sl.position_info && sl.position_info.label) || sl.position || "",
               progress: Number(sl.user.progress) || 0, ready_at: c.ready_at || null, filled: (c.slots || []).filter(x => x.user).length,
               seats: (c.slots || []).length, rate: typeof sl.checkpoint_pass_rate === "number" ? Math.round(sl.checkpoint_pass_rate) : null,
               joined_at: Number(sl.user.joined_at) || null}, detail(c),   // (Suite 0.3.37) Home's crime card: "Joined <when>"
               {pay: payMine(c, sl)});   // (Nov 15 2026) your pay per day from when you joined
  let assignment = null;
  const movedTo = await ocMovedTo(env, pid);
  for (const t of plan.teams || []) for (const r of t.roles || []) if (Number(r.pid) === pid && !assignment) {
    if (!(r.existing || r.joined) && !ocSettled(t, r, Date.now(), movedTo)) continue;   // SETTLE (see ocSettled)
    const c = t.crime_id != null ? crimes.find(x => String(x.id) === String(t.crime_id)) : null;
    assignment = {crime: t.crime, crime_id: t.crime_id || null, kind: t.kind || "spawn", position: r.position, rate: r.rate ?? null,
                  weight: (tpRoleShares(tpW, t.crime, (t.roles || []).map(x => x.position)) || {})[r.position] ?? null,   // (0.2.25)
                  joined: !!(r.existing || r.joined), queued: !!r.queued, leave: r.leave || null,
                  // QUIET UPDATE (Nov 16 2026, user: "Quiet Updates is a must"): the planner moved them here from another
                  // crime in the last day -> {from: crime name, at} so the Suite can say "changed from ..." without a new alert
                  changed: movedTo && t.crime_id != null && String(movedTo.to) === String(t.crime_id) && !(r.existing || r.joined)
                    ? {from: (crimes.find(x => String(x.id) === String(movedTo.from)) || {}).name || null, at: Number(movedTo.at) || null} : null,
                  // (0.2.24) the planned team's success: exact (tornprobability) or role-weighted from the team's rates
                  succ: (() => { const o = succOf(t.crime, (t.roles || []).map(x => ({position: x.position, pid: x.pid, rate: x.rate})), t.succ); return o.success; })(),
                  difficulty: t.difficulty ?? null, pay: payOf(c, t.crime), detail: c ? detail(c) : null};
  }
  // disabled (HB Suite 0.2.74): the crime NAMES leaders switched off in OC Management - the Suite blocks their Join
  // buttons on Torn's crimes page
  // PAY ON TORN'S CRIMES PAGE (HB Suite 0.2.96, Nov 23 2026, user: "On the torn crimes pages, show the current 'Join
  // Now' pay per day for all crimes in the recruiting tab. Show the normal 'pay per day' for the Planning tab (full
  // crimes). For your crime, show YOUR Join Now pay per day when you joined the crime."): {crime id: {s, jn, n}} for every
  // Recruiting / Planning crime - s "r" / "p", jn = pay per member per day for joining now (payOf: pay_day x the
  // crime's multiplier; an empty crime = the normal figure), n = the crime type's normal pay per day. Your own crime's
  // figure is current.pay (payMine - fixed at when you joined).
  const crime_pay = {};
  for (const c of crimes) { if (!c || (c.status !== "Recruiting" && c.status !== "Planning")) continue;
    const p = payOf(c); if (!p) continue;
    crime_pay[String(c.id)] = {s: c.status === "Recruiting" ? "r" : "p", jn: p.pay_day || null, n: p.normal || null}; }
  // YOUR TOP PICKS (Dec 8 2026, HB Suite 0.3.38, user: "it should show your top 3 crimes, your assigned crime being
  // the best one"): not in a crime -> the planner's best open crimes for you (plan:stats notify_top - recruiting, a seat
  // you qualify for, ranked by join-now pay per day), re-checked against the live crimes (seat still open), each with
  // its success if you take that seat (succOf - tornprobability or role-weighted, like the rest). The Suite puts your
  // assignment first and fills to 3.
  let picks = null;
  if (!current) try {
    const NT = (P.notify_top || {})[String(pid)], lab = sl => (sl.position_info && sl.position_info.label) || sl.position || "";
    picks = [];
    for (const x of (NT && NT.crimes) || []) {
      const c = crimes.find(y => String(y.id) === String(x.crime_id)); if (!c || c.status !== "Recruiting") continue;
      const role = (x.roles || []).find(rr => (c.slots || []).some(sl => !sl.user && lab(sl) === rr.position)); if (!role) continue;
      let put = false;
      const roles = slotRoles(c).map(r => (!put && r.pid == null && r.position === role.position) ? (put = true, {position: r.position, pid, rate: role.rate}) : r);
      const sc = succOf(c.name, roles, null);
      picks.push({crime: c.name, crime_id: c.id, position: role.position, rate: role.rate, pay_day: x.pay_day || null, success: sc.success ?? null,
                  filled: (c.slots || []).filter(sl => sl.user).length, seats: (c.slots || []).length, difficulty: c.difficulty ?? null});
      if (picks.length >= 3) break;
    }
  } catch (e) { picks = null; }
  return {ok: true, as_of: snap ? Number(snap.as_of) : null, current, assignment, picks, disabled: Array.isArray(cfg.disabled) ? cfg.disabled : [], crime_pay};
}
async function ocSpawnAlerts(env) {
  const cfg = await ocConfig(env, "prod"), plan = cfg.plan || {};
  const isIgnLoan = loanIgnMatcher(cfg.loan_ignore);       // (Dec 7 2026) 🚫 items leaders never want listed to loan
  const snap = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'prod' AND ds = 'crimes'").first().catch(() => null);
  let crimes = []; try { const d = snap ? JSON.parse(snap.data) : []; crimes = Array.isArray(d) ? d : (d.crimes || []); } catch (e) {}
  const payDay = (plan.auto && plan.auto.pay_day) || {}, now = Date.now();
  const alerts = [];
  for (const t of plan.teams || []) {
    if (t.kind === "live" || !t.roles || !t.roles.length || t.roles.some(r => r.pid == null)) continue;
    if (snap && ocSpawnState(crimes, snap, t.crime, "").recruiting) continue;   // open slots in Torn: the plan moves in next run
    const q = t.roles.filter(r => r.queued);
    alerts.push({crime: t.crime, difficulty: t.difficulty ?? null, seats: t.roles.length, pay_day: Number(payDay[t.crime]) || null,
                 ready: t.roles.length - q.length, queued: q.length, next_free: q.length ? Math.min(...q.map(r => Number(r.free_at) || now)) : null,
                 held_until: t.hold && Number(t.hold.until) > now ? Number(t.hold.until) : null, names: t.roles.map(r => r.name || "")});
  }
  alerts.sort((a, b) => (b.pay_day || 0) - (a.pay_day || 0));
  const oc_alerts = await ocOcAlerts(env, cfg, crimes).catch(() => null);
  // NOTIFY (Nov 13 2026, user: "I want to be able to alert non-script users to which crimes they should join ...
  // through either chat or mails"): members WITHOUT the OC script (not seen in OC_SCRIPT_DAYS) who hold a reserved,
  // joinable seat in a RECRUITING crime (not joined yet, not queued behind their current crime). Torn's API can't send
  // chats or mails, so a leader sends each one (Hub script / OC Management prepare the text). Spawn teams aren't
  // listed - that crime doesn't exist yet, so there's nothing to join.
  // (Nov 22 2026) the old single-seat list is gone - oc_notify stays empty for older Suites; oc_top is the new list
  const oc_top = await ocNotifyTop(env, cfg, crimes).catch(() => []);
  let oc_notify = [];
  if (false) try {
    const seen = await ocScriptSeen(env, "prod");
    if (Object.keys(seen).length)                        // nobody tracked yet = can't tell who lacks the script
      for (const t of plan.teams || []) {
        if (t.kind !== "live" || t.crime_id == null) continue;
        for (const r of t.roles || []) {
          if (r.pid == null || r.existing || r.queued || seen[String(r.pid)]) continue;
          // SETTLE (Nov 16 2026, user: "Leadership Sent message/alerts for new crimes are the bigger issue, these are
          // occurring too frequently for the same users."): listed only once the reservation has held for 30 minutes,
          // so leaders aren't asked to message someone the planner is still shuffling. Once messaged it is locked in.
          if (!ocSettled(t, r, Date.now(), null)) continue;
          oc_notify.push({pid: Number(r.pid), name: r.name || "", crime: t.crime, crime_id: t.crime_id, position: r.position, since: Number(r.since) || null,
                          // last contact (Nov 14 2026) - {at, crime, crime_id, role, how, by} or null
                          contacted: (cfg.contacted && cfg.contacted[String(r.pid)]) || null});
        }
      }
  } catch (e) { oc_notify = []; }
  // HB SUITE 0.2.4 (Nov 14 2026, user: "OC Page: For Leaders ... Any delayed OCs, paused planning, or missing items should
  // be displayed here as well. Import the "Loan" system from the OC Optimizer script."):
  //   delays  the timer's delay check (ocDelayCheck, oc_snap hub/delays): ready crimes held up by a member
  //   paused  recruiting crimes whose members have ALL finished planning but that still have an open seat (the
  //           planner's "paused" rule, oc_planner.js) - stuck until someone joins
  //   missing every member in a crime whose seat's required item isn't there (item_requirement.is_available === false,
  //           the Hub key's view of filled slots) - the OC Optimizer's "To Loan" list, from the Hub (no member call)
  //   needs   "pid:itemId" for every filled seat that needs an item - the script's "Unused loans" check skips these
  let delays = [], paused = [], missing = [], needs = [];
  try {
    const d = await ocSnapGet(env, "hub", "delays").catch(() => null); delays = (d && d.data) || [];
    const cat = await ocSnapGet(env, "prod", "catalog").catch(() => null), itemName = {};
    for (const c of ((cat && cat.data && cat.data.organizedcrimes) || [])) for (const sl of c.slots || [])
      if (sl.required_item && sl.required_item.id) itemName[String(sl.required_item.id)] = sl.required_item.name || null;
    // (Suite 0.2.15, user: "Verify unused loans section. Some entries were showing up that were actively used by crimes")
    // needs also covers PLANNED seats: a member the planner placed in a crime (not joined yet) needs that role's item,
    // so a tool already loaned to them isn't listed as unused. Role -> item from the catalog (base role names).
    const itemOf = {};
    for (const c of ((cat && cat.data && cat.data.organizedcrimes) || [])) (c.slots || []).forEach((sl, i) => {
      if (!sl.required_item || !sl.required_item.id) return;
      (itemOf[c.name] = itemOf[c.name] || {})[ocBaseRole((sl.position_info && sl.position_info.label) || sl.position || ("Role " + (i + 1)))] = Number(sl.required_item.id); });
    for (const t of plan.teams || []) for (const r of t.roles || []) {
      const iid = r.pid != null && (itemOf[t.crime] || {})[ocBaseRole(r.position || "")];
      if (iid) needs.push(Number(r.pid) + ":" + iid);
    }
    const members = await currentMembers(env).catch(() => null);
    const nm = id => ((members && members.get(Number(id))) || {}).name || ("#" + id);
    for (const c of crimes) {
      if (!c || !["Recruiting", "Planning"].includes(c.status)) continue;
      const slots = c.slots || [], filled = slots.filter(sl => sl.user);
      if (c.status === "Recruiting" && filled.length && filled.length < slots.length && filled.every(sl => (Number(sl.user.progress) || 0) >= 100))
        paused.push({crime: c.name, crime_id: c.id, filled: filled.length, seats: slots.length,
                     open: slots.filter(sl => !sl.user).map(sl => (sl.position_info && sl.position_info.label) || sl.position || ""),
                     expired_at: c.expired_at || null, members: filled.map(sl => ({pid: Number(sl.user.id), name: nm(sl.user.id)}))});
      for (const sl of filled) {
        const ri = sl.item_requirement; if (!ri || ri.id == null) continue;
        needs.push(Number(sl.user.id) + ":" + Number(ri.id));
        if (ri.is_available === false && !isIgnLoan(ri.id, itemName[String(ri.id)]))   // (Dec 7 2026) 🚫 faction ignore list
          missing.push({pid: Number(sl.user.id), name: nm(sl.user.id), item_id: Number(ri.id), item: itemName[String(ri.id)] || null,
                        crime: c.name, crime_id: c.id, position: (sl.position_info && sl.position_info.label) || sl.position || "", status: c.status});
      }
    }
  } catch (e) { /* the rest still goes out */ }
  return {ok: true, as_of: snap ? Number(snap.as_of) : null, plan_ts: cfg.plan_ts || null, alerts, oc_alerts, oc_notify, oc_top,
          notify_tpl: cfg.notify_top || null,   // leaders' edited Notify wording (null = built-in) - (Nov 22 2026) the top-crimes wording
          delays, paused, missing, needs};
}
// LEADERSHIP ALERTS (Nov 12 2026, user: "Alerts for leadership for anyone who joins roles outside of the set min-max
// parameters. Alert leadership when crimes fall below the minimum pass rate") - the same rules as OC Management
// (tools/oc_management.html ocAlerts), for the Hub script's leaders' Home:
//   roles  [{crime, crime_id, name, position, rate, why}]  a member in a recruiting / planning crime below that role's
//          minimum (opts.minRole, weight-scaled by opts.minZero) - the above-cap alert was removed (Nov 12 2026, user)
//   crimes [{crime, crime_id, success, target, status}]     every slot filled, weighted team success below opts.target
// role weight / the crime's mean weight (1 = no weights) - as the page's roleW and oc_planner.js wOf (W = tp:weights data)
function ocWeightFn(W) {
  const K = v => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return (crime, label) => {
    if (!W) return 1; const e = Object.entries(W).find(([k]) => K(k) === K(crime)); if (!e) return 1;
    const m = {}; Object.entries(e[1] || {}).forEach(([r, v]) => { m[K(r)] = Math.max(0, Number(v) || 0); });
    const vals = Object.values(m), mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0; if (!mean) return 1;
    const k = K(label), v = m[k] ?? (/\d+$/.test(k) ? m[k.replace(/\d+$/, "")] : undefined);
    return v == null ? 1 : v / mean; };
}
// WEIGHT-SCALED MINIMUM - removed Nov 17 2026, BACK (Dec 7 2026, user: "Could we readd the weight pass allowance for the OC Planner? Allowing lower pass rates for low weight crimes.") - the same rule as
// oc_planner.js floorOf: opts.minZero (null = off) lets a role lighter than the crime's average weight go lower, down to
// minZero for a 0%-weight role; roles at / above the average keep opts.minRole.
function ocFloorFn(O, wOf) {
  const z = O.minZero == null || O.minZero === "" ? null : Number(O.minZero);
  return (crime, label) => z == null || !(z < O.minRole) ? O.minRole : z + (O.minRole - z) * Math.min(1, wOf(crime, label));
}
async function ocOcAlerts(env, cfg, crimes) {
  const O = Object.assign({}, OC_OPTS_DEFAULT, cfg.opts || {});
  const [tpw, ros] = await Promise.all([ocSnapGet(env, "hub", "tp:weights").catch(() => null), ocSnapGet(env, "prod", "roster").catch(() => null)]);
  const W = (tpw && tpw.data && tpw.data.weights) || null, names = (ros && ros.data) || {};
  const wOf = ocWeightFn(W);
  const floorOf = ocFloorFn(O, wOf);   // (Dec 7 2026) weight-scaled again when "Lowest rate for 0%-weight roles" is set
  const roles = [], crimesOut = [];
  const tpSucc = ((await ocSnapGet(env, "hub", "tp:success").catch(() => null)) || {}).data || null, tpNames = (tpw && tpw.data && tpw.data.names) || null;
  for (const c of crimes || []) {
    if (!c || (c.status !== "Recruiting" && c.status !== "Planning")) continue;
    let a = 0, w = 0;
    for (const sl of c.slots || []) {
      if (!sl.user || typeof sl.checkpoint_pass_rate !== "number") continue;
      const pos = (sl.position_info && sl.position_info.label) || sl.position, rate = Math.round(sl.checkpoint_pass_rate);
      const min = Math.ceil(floorOf(c.name, pos) - 1e-9), k = wOf(c.name, pos); a += sl.checkpoint_pass_rate * k; w += k;
      const base = {crime: c.name, crime_id: c.id, name: names[String(sl.user.id)] || "[" + sl.user.id + "]", position: pos, rate};
      if (rate < min) roles.push(Object.assign(base, {why: `below the ${min}% minimum`}));   // (above-cap alert removed Nov 12 2026)
    }
    // CALCULATED SUCCESS (Nov 12 2026): the target applies to tornprobability's chance when it's known, else the weighted average
    const calc = (c.slots || []).length && (c.slots || []).every(sl => sl.user) && tpSucc && tpNames
      ? tpSuccessOf(tpSucc, tpNames, c.name, c.slots.map(sl => ({position: (sl.position_info && sl.position_info.label) || sl.position, pid: Number(sl.user.id), rate: sl.checkpoint_pass_rate}))) : null;
    const sc = calc ? calc.chance : (w ? a / w : null);
    if ((c.slots || []).length && (c.slots || []).every(sl => sl.user) && sc != null && sc < O.target)
      crimesOut.push({crime: c.name, crime_id: c.id, success: Math.round(sc), calc: !!calc, target: O.target, status: c.status});
  }
  return {roles, crimes: crimesOut};
}
// SCRIPT USERS (Nov 12 2026): {pid: ms} members who asked the Hub for their OC assignment (POST /oc/plan, /oc/bundle -
// the OC Optimizer script) in the last OC_SCRIPT_DAYS days. Members not in it don't see assignments.
const OC_SCRIPT_DAYS = 3;
let OC_SEEN_READY = false;
async function ocSeenTable(env) {
  if (OC_SEEN_READY || !env.OC_DB) return;
  await env.OC_DB.prepare("CREATE TABLE IF NOT EXISTS oc_seen (env TEXT NOT NULL, pid INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (env, pid))").run();
  OC_SEEN_READY = true;
}
// 📣 TOP CRIMES LIST, LIVE (Nov 22 2026) - the planner's notify_top (plan:stats, see ocAutoPlan) re-checked against the
// crimes right now: members who joined a crime or started using the Suite drop off, roles whose seat was taken drop
// off, crimes with no qualifying open seat left drop off, then the first 3. Each row:
//   {pid, name, crimes: [{crime, crime_id, pay_day, filled, seats, roles: [{position, rate}]}], why, contacted}
// why: null | "norates" (no known pass rate for any open seat) | "none" (none high enough) - shown without a top list.
// contacted = the shared contact log entry (crime / crime_id = the top crime they were told about, role "Top 3").
// ✉ NOTIFY MESSAGES BUILT ON THE HUB (Nov 23 2026, user: "The messages also don't match whats provided on the Suite
// notifications. These should always be the same and the details should be pulled from the Hub OC Management
// notification settings."): every oc_top row carries msg {chat, subject, mail (plain), html (the mail with links)}
// made HERE from the leaders' saved wording - notify_top for a member with a top list, invite (the script invite) for
// one with no known rates - so OC Management and the Suite send exactly the same text. Both only use msg as it is.
// The built-in wording lives here (NOTIFY_TOP_DEFAULT / INVITE_DEFAULT_TPL, sent to the page as notify_defaults).
let HUB_ORIGIN = "";
const SUITE_GF_URL = "https://greasyfork.org/en/scripts/605562-heart-breakers-suite";
const OC_CRIMES_TAB = "https://www.torn.com/factions.php?step=your&type=1#/tab=crimes";
const NOTIFY_TOP_DEFAULT = {
  chat: "Hi {name}! Your best open OCs right now: {crimes}. Join one here: {link} 💗",
  subject: "OC: {count} you can join right now",
  mail: "Hi {name},\n\nThese are the best Organized Crimes open for you right now:\n\n{crimes}\n\nSeats fill fast, so join whichever is still open.\n\n"
    + "Tip: the Heart Breakers Suite shows your best crimes automatically - [install the Heart Breakers Suite]({scripts}).\n\nThanks!"};
const INVITE_DEFAULT_TPL = {
  subject: "Please install the Heart Breakers Suite",
  mail: "Hi {name},\n\nHeart Breakers now runs on one script: the **Heart Breakers Suite**. It shows your Organized Crime assignment, Chain Watch and more, and shares your OC pass rates with the Hub so leaders can seat you in the roles you pass best.\n\n"
    + "Please install it here: [Heart Breakers Suite]({scripts})\n\nThanks! 💗"};
const mdEsc = t => String(t).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
const mdPlainS = t => String(t).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, "$1: $2").replace(/\*\*([^*]+)\*\*/g, "$1");
function mdHtmlS(t) {
  const link = (u, txt) => `<a href="${mdEsc(u)}">${txt}</a>`;
  return String(t).split(/\n\s*\n/).map(par => {
    const parts = [], re = /\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<]*[^\s<.,!?;:)])/g; let last = 0, m;
    while ((m = re.exec(par))) { parts.push(mdEsc(par.slice(last, m.index))); parts.push(m[1] ? link(m[2], mdEsc(m[1])) : link(m[3], mdEsc(m[3]))); last = re.lastIndex; }
    parts.push(mdEsc(par.slice(last)));
    return "<p>" + parts.join("").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + "</p>";
  }).join("");
}
function ocNotifyMsgs(cfg, x) {
  const L = x.crimes || [], link = id => `https://www.torn.com/factions.php?step=your&type=1#/tab=crimes&crimeId=${id}`;
  const v = {name: x.name || "", count: L.length === 1 ? "1 crime" : L.length + " crimes", link: OC_CRIMES_TAB, scripts: SUITE_GF_URL, hub: (HUB_ORIGIN || "") + "/m/"};
  // (Nov 28 2026, user: "For the notify messages that are sent to members about crimes, show the Join Now pay per day for
  // each crime listed. This should be how crimes are picked as well."): each crime carries its Join Now pay per member
  // per day (c.pay_day - the figure the top 3 are ranked by, ocAutoPlan notify_top) - "$1.4m/day" in chat and mail
  const money = n => { n = Number(n) || 0; return n >= 1e9 ? "$" + (n / 1e9).toFixed(2).replace(/\.?0+$/, "") + "b" : n >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "m" : n >= 1e3 ? "$" + Math.round(n / 1e3) + "k" : "$" + Math.round(n); };
  const pd = c => c.pay_day ? ` (${money(c.pay_day)}/day)` : "";
  const fill = (tpl, kind) => String(tpl).replace(/\{(name|crimes|count|link|scripts|hub)\}/g, (m, k) => k !== "crimes" ? String(v[k] == null ? "" : v[k])
    : kind === "mail" ? L.map((c, i) => `${i + 1}. **[${c.crime} #${c.crime_id}](${link(c.crime_id)})**${c.pay_day ? ` - **${money(c.pay_day)}/day** join now` : ""} - ${(c.roles || []).map(r => `${r.position} (${r.rate}%)`).join(", ")}`).join("\n")
    : L.map((c, i) => `${i + 1}) ${c.crime}${pd(c)} - ${(c.roles || []).map(r => r.position).join(" or ")}`).join(" "));
  if (L.length) { const t = cfg.notify_top || {}, mail = fill(t.mail || NOTIFY_TOP_DEFAULT.mail, "mail");
    return {chat: mdPlainS(fill(t.chat || NOTIFY_TOP_DEFAULT.chat, "chat")), subject: mdPlainS(fill(t.subject || NOTIFY_TOP_DEFAULT.subject, "chat")), mail: mdPlainS(mail), html: mdHtmlS(mail)}; }
  const t = cfg.invite || {}, mail = fill(t.mail || INVITE_DEFAULT_TPL.mail, "mail");
  return {chat: mdPlainS(mail), subject: mdPlainS(fill(t.subject || INVITE_DEFAULT_TPL.subject, "chat")), mail: mdPlainS(mail), html: mdHtmlS(mail)};
}
// 📨 FILL HANDOFF (Nov 23 2026, user: "When sending messages from the OC Management tab its not posting the
// subject/content of the mail messages. Can we fix that? Even using the script you created for this before?"):
// OC Management (a different site from torn.com) can't reach the Suite's storage, so the button saves the message on
// the Hub for THIS leader + that member (oc_snap env "fill", ds "<leader id>:<member id>", 10 minutes), then opens
// Torn with ?hbfill=1. The leader's Suite sees hbfill=1 on the compose page / profile, takes it (Suite op
// "notify_fill" - read once, then deleted) and types it into Torn's own fields like its own buttons do. Nothing is
// ever sent for anyone - the leader presses Send.
async function ocFillPut(env, who, b) {
  const pid = Number(b && b.pid); if (!pid) return {ok: false, error: "bad member"};
  const t = (x, n) => typeof x === "string" ? x.slice(0, n) : "";
  const d = {pid, kind: b.kind === "chat" ? "chat" : "mail", chat: t(b.chat, 1200), subject: t(b.subject, 200), mail: t(b.mail, 6000), html: t(b.html, 12000)};
  await ocSnapPut(env, "fill", who.id + ":" + pid, Date.now(), JSON.stringify(d), String(who.name || "")).run();
  return {ok: true};
}
async function ocFillTake(env, who, pid) {
  pid = Number(pid); if (!pid) return null;
  const k = who.id + ":" + pid;
  const r = await env.OC_DB.prepare("SELECT as_of, data FROM oc_snap WHERE env = 'fill' AND ds = ?").bind(k).first().catch(() => null);
  await env.OC_DB.prepare("DELETE FROM oc_snap WHERE env = 'fill' AND (ds = ? OR as_of < ?)").bind(k, Date.now() - 6e5).run().catch(() => {});
  if (!r || Date.now() - Number(r.as_of) > 6e5) return null;
  try { return JSON.parse(r.data); } catch (e) { return null; }
}
async function ocNotifyTop(env, cfg, crimes) {
  const st = await ocSnapGet(env, "hub", "plan:stats").catch(() => null), T = (st && st.data && st.data.notify_top) || null;
  if (!T) return [];
  const seen = await ocScriptSeen(env, "prod").catch(() => ({}));
  if (!Object.keys(seen).length) return [];
  const lab = sl => (sl.position_info && sl.position_info.label) || sl.position || "";
  const busy = new Set(), info = new Map();
  for (const c of crimes || []) { if (!c || (c.status !== "Recruiting" && c.status !== "Planning")) continue;
    const open = new Set(); for (const sl of c.slots || []) { if (sl.user) busy.add(Number(sl.user.id)); else if (c.status === "Recruiting") open.add(lab(sl)); }
    info.set(String(c.id), {open, filled: (c.slots || []).filter(sl => sl.user).length, seats: (c.slots || []).length}); }
  const log = cfg.contacted || {}, out = [];
  for (const [pid, x] of Object.entries(T)) {
    if (seen[pid] || busy.has(Number(pid))) continue;
    const L = [];
    for (const c of (x && x.crimes) || []) { const I = info.get(String(c.crime_id)); if (!I) continue;
      const roles = (c.roles || []).filter(rr => I.open.has(rr.position)); if (!roles.length) continue;
      if (!I.filled && L.some(y => !y.filled && y.crime === c.crime)) continue;   // ONE EMPTY COPY PER CRIME (Nov 22 2026, see ocAutoPlan)
      L.push({crime: c.crime, crime_id: c.crime_id, pay_day: c.pay_day || null, filled: I.filled, seats: I.seats, roles}); if (L.length >= 3) break; }
    const row = {pid: Number(pid), name: (x && x.name) || "", crimes: L, why: L.length ? null : ((x && x.why) || "none"), contacted: log[pid] || null};
    if (row.crimes.length || row.why === "norates") row.msg = ocNotifyMsgs(cfg, row);   // (Nov 23 2026) the exact text to send
    out.push(row);
  }
  return out.sort((a, b) => (b.crimes.length ? 1 : 0) - (a.crimes.length ? 1 : 0) || ((b.crimes[0] || {}).pay_day || 0) - ((a.crimes[0] || {}).pay_day || 0) || a.name.localeCompare(b.name));
}
// MEMO (Nov 26 2026, user: "might as well reduce the overall load"): the answer is worked out at most once a minute per
// Hub instance (SEEN_MEMO) - Notify, the planner, leader alerts and OC Management all ask, and each ask used to rescan
// oc_seen + sx_ver. A Suite that starts up shows as a user within a minute.
const SEEN_MEMO = new Map();
async function ocScriptSeen(env, envName) {
  const m = SEEN_MEMO.get(envName);
  if (m && Date.now() - m.at < 60e3) return Object.assign({}, m.out);
  const out = await ocScriptSeenRead(env, envName);
  SEEN_MEMO.set(envName, {at: Date.now(), out});
  return Object.assign({}, out);
}
async function ocScriptSeenRead(env, envName) {
  await ocSeenTable(env).catch(() => {});
  const {results} = await env.OC_DB.prepare("SELECT pid, ts FROM oc_seen WHERE env = ? AND ts > ?")
    .bind(envName, Date.now() - OC_SCRIPT_DAYS * 864e5).all().catch(() => ({results: []}));
  const out = {}; (results || []).forEach(r => { out[String(r.pid)] = Number(r.ts); });
  // + SUITE PINGS (Nov 18 2026, user: "This is only showing one of the many members who will be available within 24h."):
  // oc_seen is only written when a member's Suite asks for its OC assignment, so it missed most Suite users (live check:
  // 12 by oc_seen vs 29 with either). Every running Suite pings the Hub (share_ping -> sx_ver.at, refreshed at least
  // once a day), so a ping in the last OC_SCRIPT_DAYS also counts as a script user. Used by OC Management (script_seen:
  // "Available in under 24h", no-script tags, Notify) AND the planner (scriptUsers - non-script members aren't placed
  // automatically), so those members are now treated as Suite users everywhere.
  try { await sxShareTable(env);
    const v = await env.OC_DB.prepare("SELECT pid, at FROM sx_ver WHERE at > ?").bind(Date.now() - OC_SCRIPT_DAYS * 864e5).all();
    ((v && v.results) || []).forEach(r => { const k = String(r.pid), t = Number(r.at) || 0; if (!(out[k] >= t)) out[k] = t; });
  } catch (e) { /* oc_seen alone */ }
  return out;
}
// TRIGGERS (Nov 12 2026, user: "The planner should update on certain triggers. New crimes detected, crimes
// completing, crimes gaining/losing members and anything else that would effect member placement"): on every 3-minute
// beat the plan is rebuilt straight away when any of these changed since the last run, else when opts.autoMinutes have
// passed (scheduled). force = a leader's "Update now" (POST /l/oc/update).
//   crimes   the recruiting / planning crimes (new, completed or expired, members joining / leaving, planning progress
//            past a whole role, status)
//   members  the faction roster (joins / leaves)
//   settings the Team Builder settings, switched-off and rotated crimes
//   rates    members' shared pass rates (new or updated) and the payout / history-rate summaries
// stats.trig {crimes, members, settings, rates} (short hashes), stats.reason, stats.every (ms) - OC Management shows
// the next scheduled run + why the last one ran.
const ocHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
async function ocTriggers(env, cfg, crimes) {
  const cr = (crimes || []).filter(c => c && (c.status === "Recruiting" || c.status === "Planning"))
    .map(c => [c.id, c.status, (c.slots || []).map(sl => sl.user ? [sl.user.id, Math.floor((Number(sl.user.progress) || 0) / 100)] : 0)])
    .sort((a, b) => a[0] - b[0]);
  const [ros, sum, rt, sc] = await Promise.all([ocSnapGet(env, "prod", "roster").catch(() => null), ocSnapGet(env, "prod", "summaries").catch(() => null),
    // rates: (fix 4, Nov 19 2026) the cpr:ver row, bumped only when a member's shared rates really change (cprBump) -
    // one row instead of every member's rates (a script re-sharing the same rates still doesn't count as a change)
    env.OC_DB.prepare("SELECT as_of FROM oc_snap WHERE env = 'hub' AND ds = 'cpr:ver'").first().catch(() => null),
    // CALCULATED SUCCESS: new chances checked (the planned teams' - a team found below the target is re-planned)
    env.OC_DB.prepare("SELECT as_of FROM oc_snap WHERE env = 'hub' AND ds = 'tp:success'").first().catch(() => null)]);
  return {crimes: ocHash(JSON.stringify(cr)), members: ocHash(JSON.stringify(Object.keys((ros && ros.data) || {}).sort())),
          settings: ocHash(JSON.stringify([cfg.opts || {}, cfg.disabled || [], cfg.rotate || []])),
          rates: ocHash(JSON.stringify([(rt && rt.as_of) || 0, sum && sum.as_of])),
          success: ocHash(String((sc && sc.as_of) || 0))};
}
const OC_TRIG_LABEL = {crimes: "crimes changed", members: "members joined or left", settings: "settings changed", rates: "pass rates updated", success: "success chances checked"};
// 🔬 SHADOW: the V2 rule settings (user's answers, Nov 15 2026) and the side-by-side report
// + SAFEGUARDS (Nov 16 2026, user: "Enable safeguards so users don't get switched around too much."): a move must pay
// the member at least 10 % more per day; a member is asked to move at most once in 24 h and never back, within 72 h,
// to the crime they left; never out of a paused / about-to-pause / fuller crime (gate/oc_planner.js V2 SAFEGUARDS).
const OC_V2 = {pauseHours: 12, slack: 5, moveHours: 12, minGain: 10, cooldownHours: 24, backHours: 0};   // backHours: "Never back to the crime they left for" removed Nov 18 2026
// V3 LADDER RULES for the shadow plan (user's answers, Nov 16 2026): never placed under 75% of their best crime's pay
// per day; 24 h of waiting for a spawn drops them one rung; paused / pausing-within-12-h crimes are filled first.
// minFloor (user: "Cap how low someone can drop to 50%"): never under 50% of their best crime's pay, however long they wait.
// (later Nov 16: "Measure against whats open" - the 75% floor is gone; alert = the underperforming warning's %)
const OC_V3 = {floor: 0, alert: 75, minFloor: 50, waitHours: 24, pauseHours: 12};
const OC_SHADOW_RUN = false;   // the shadow comparison (see ocAutoPlan) - off since the Shadow tab became Team Builder v2
function ocShadowReport(A, B, crimes, members, now) {
  const byId = new Map((crimes || []).map(c => [String(c.id), c]));
  const nm = pid => members[String(pid)] || ("#" + pid);
  // one plan -> {crimes: {crime_id: {...}}, who: {pid: "crime_id|role"}}
  const view = R => {
    const out = {crimes: {}, who: {}, n: {staffed: 0, paused_staffed: 0, open_left: 0, placed: 0, moves: 0, slack: 0, spawn: 0}};
    (R.teams || []).forEach(t => {
      if (t.kind !== "live") { out.n.spawn++; return; }
      const c = byId.get(String(t.crime_id)); if (!c) return;
      const openNow = (c.slots || []).filter(sl => !sl.user).length;
      const added = (t.roles || []).filter(r => r.pid != null && !r.existing);
      const left = (t.roles || []).filter(r => r.pid == null).length;
      if (!added.length) return;                           // a team the plan adds nobody to = not planned
      const pausedNow = (c.slots || []).some(sl => sl.user) && openNow > 0 && (c.slots || []).every(sl => !sl.user || (Number(sl.user.progress) || 0) >= 100);
      const soon = !pausedNow && openNow > 0 && (c.slots || []).some(sl => sl.user) && c.ready_at && c.ready_at * 1000 - now <= OC_V2.pauseHours * 3600e3;
      // earliest the whole crime can be ready if everyone planned joins now: Torn's ready time for the members in it
      // (or now) + 24 h per seat that was open; null when seats stay empty
      const ready = left ? null : Math.max(now, (c.ready_at || 0) * 1000) + openNow * 864e5;
      out.crimes[String(c.id)] = {crime: c.name, id: c.id, seats: (c.slots || []).length, in_now: (c.slots || []).length - openNow, open_now: openNow, left,
        state: pausedNow ? "paused" : soon ? "pausing" : "", slack: t.slack || 0, lock: !!t.lock, ready,
        add: added.map(r => ({pid: Number(r.pid), name: nm(r.pid), role: r.position, rate: r.rate ?? null, leave: r.leave ? {crime: r.leave.crime, id: r.leave.crime_id} : null}))};
      if (openNow && !left) { out.n.staffed++; if (pausedNow) out.n.paused_staffed++; }
      out.n.open_left += left; out.n.placed += added.length; out.n.moves += added.filter(r => r.leave).length; if (t.slack) out.n.slack++;
      added.forEach(r => { out.who[String(r.pid)] = String(c.id) + "|" + r.position; });
    });
    return out;
  };
  const a = view(A), b = view(B), ids = [...new Set(Object.keys(a.crimes).concat(Object.keys(b.crimes)))];
  // recruiting crimes with open seats that neither plan touches still belong in the picture
  (crimes || []).forEach(c => { if (c && c.status === "Recruiting" && (c.slots || []).some(sl => !sl.user) && !ids.includes(String(c.id))) ids.push(String(c.id)); });
  const rows = ids.map(id => {
    const c = byId.get(id), x = a.crimes[id] || null, y = b.crimes[id] || null, openNow = c ? (c.slots || []).filter(sl => !sl.user).length : 0;
    const key = v => v ? v.add.map(r => r.pid + ":" + r.role).sort().join(",") + "|" + v.left : "-";
    return {id: c ? c.id : id, crime: c ? c.name : (x || y).crime, seats: c ? (c.slots || []).length : (x || y).seats, open_now: openNow,
            state: (y && y.state) || (x && x.state) || "", cur: x, v2: y, same: key(x) === key(y)};
  }).filter(r => r.open_now > 0 || r.cur || r.v2)
    .sort((p, q) => (p.same - q.same) || ({paused: 0, pausing: 1, "": 2}[p.state] - {paused: 0, pausing: 1, "": 2}[q.state]) || q.seats - q.open_now - (p.seats - p.open_now));
  const changed = [...new Set(Object.keys(a.who).concat(Object.keys(b.who)))].filter(pid => a.who[pid] !== b.who[pid]).length;
  // V3: who waits for a spawn (by tier), who has no recorded rates, how many the pay floor kept out of a lower crime.
  // (the "v2" keys keep their names - they are "the new rules" columns on the 🔬 Shadow tab)
  const v3 = (B.stats && B.stats.v3) || null;
  return {at: now, rules: OC_V2, cur: a.n, v2: b.n, changed_members: changed, rows, blocked: (B.stats && B.stats.v2_blocked) || null,
          v3: v3 ? {floor: v3.floor, minFloor: v3.minFloor, alert: v3.alert, under: v3.under, pauseHours: v3.pauseHours, waitHours: v3.waitHours, waiting: v3.waiting, requests: v3.requests.map(r => Object.assign({}, r, {names: r.members.map(nm)})),
                    norates: v3.norates, floor_blocked: v3.floor_blocked} : null};
}
async function ocAutoPlan(env, crimes, now, run = {}) {
  const cfg = await ocConfig(env, "prod");
  const opts = Object.assign({}, OC_OPTS_DEFAULT, cfg.opts || {});
  // RESERVATIONS RULE (Nov 2026, the user): the live plan only reserves slots for members who haven't joined a crime,
  // or who meet the QUEUE criteria (their Planning crime is ready within opts.queueHours, or a rotated crime's
  // join-order deadline). "Include members already in a crime" is for leaders' drafts on the page only - never here.
  // Members already in a crime are never moved by a reconfigure either (they're `existing` in their crime).
  opts.includeBusy = false;
  // AUTOMATIC off (OC Management setting): the Hub leaves the deployed plan exactly as leaders deployed it
  // (the last stats - pay per day, items - stay as they were, so the script keeps showing them)
  if (opts.auto === false) return;
  // AUTOMATIC TIMER + TRIGGERS: the Worker's timer beats every 3 minutes (the crimes feed is read every beat); the plan
  // is rebuilt when something that affects placement changed (TRIGGERS above), a leader pressed Update now, or
  // opts.autoMinutes have passed since the last run (plan:stats is written every run)
  // (Nov 16 2026: the timer may be 1 or 2 minutes - those only beat while a script is feeding the crimes, see ocFeedSx;
  // with no feeder online the Hub's own 3-minute timer is the fastest there is)
  const every = Math.max(OC_AUTO_MIN, Math.min(60, Number(opts.autoMinutes) || OC_AUTO_MIN)) * 60000;   // a stored 1-5 counts as 10
  const trig = await ocTriggers(env, cfg, crimes).catch(() => null);
  const last = await ocSnapGet(env, "hub", "plan:stats").catch(() => null);
  const lastTrig = (last && last.data && last.data.trig) || null;
  const changed = trig && lastTrig ? Object.keys(trig).filter(k => trig[k] !== lastTrig[k]) : [];
  const due = !last || now - Number(last.as_of) >= every - 30000;
  if (!run.force && !due && !changed.length) return;
  // ONE PLANNER AT A TIME (Nov 16 2026): the script feed and the Hub's timer can both arrive here within seconds - the
  // first one takes 'plan:lock' for 20 s, the other leaves (a leader's Update now always runs)
  const lk = await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:lock', ?, '{}', 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of WHERE oc_snap.as_of < ?").bind(now, now - 20000).run().catch(() => null);
  if (!run.force && lk && lk.meta && !lk.meta.changes) return;
  const reason = run.force ? "update now" + (run.by ? " by " + run.by : "") : changed.length && last ? changed.map(k => OC_TRIG_LABEL[k]).join(", ") : "scheduled";
  const [ros, catS, sumS, priS] = await Promise.all([ocSnapGet(env, "prod", "roster"), ocSnapGet(env, "prod", "catalog"),
                                                     ocSnapGet(env, "prod", "summaries"), ocSnapGet(env, "prod", "prices")]);
  const members = ocNoRecruits((ros && ros.data) || null, await ocRecruitIds(env));   // Recruits are never placed or counted
  if (!members || !catS) return;
  const catalog = {};
  for (const c of (catS.data.organizedcrimes || [])) if (c && c.name)
    catalog[c.name] = {difficulty: c.difficulty ?? null, roles: (c.slots || []).map((sl, i) => (sl.position_info && sl.position_info.label) || sl.position || ("Role " + (i + 1))),
                       prereq: c.prerequisite || null};
  // rates (Nov 2026): the member's rate in a crime they're in NOW, else the NEWEST of their shared rates (oc_cpr, any
  // age - ts) and their history rate (summaries, the completion time t). No age limit.
  const {results} = await env.OC_DB.prepare("SELECT c.player_id, c.roles, c.ts, t.t AS rt FROM oc_cpr c LEFT JOIN oc_cpr_t t " +
    "ON t.env = c.env AND t.faction_id = c.faction_id AND t.player_id = c.player_id WHERE c.env = 'prod' AND c.faction_id = ?").bind(Number(env.FACTION_ID)).all();
  const live = new Map();
  for (const r of results || []) { try { let rt = {}; try { rt = r.rt ? JSON.parse(r.rt) : {}; } catch (e) {}
    live.set(String(r.player_id), {ts: Number(r.ts) || 0, t: rt, roles: JSON.parse(r.roles)}); } catch (e) {} }
  const inCrime = new Map();
  for (const c of crimes) for (const sl of c.slots || []) if (sl.user && typeof sl.checkpoint_pass_rate === "number")
    inCrime.set(`${sl.user.id}|${c.name}|${ocBaseRole((sl.position_info && sl.position_info.label) || sl.position)}`, Math.round(sl.checkpoint_pass_rate));
  const hist = new Map(), S = (sumS && sumS.data) || {};
  for (const [crime, byRole] of Object.entries(S.memberRates || {})) for (const [role, list] of Object.entries(byRole)) for (const m of list)
    hist.set(`${m.pid}|${crime}|${role}`, m);
  const rateOf = (pid, crime, label) => {
    const b = ocBaseRole(label), lr = live.get(String(pid)), k = ocFb(crime) + "|" + ocFb(b);
    const ic = inCrime.get(`${pid}|${crime}|${b}`); if (ic != null) return {rate: ic, src: "live"};
    // the time THIS role's rate was read (oc_cpr_t), else the member's last share (older rows)
    const sh = lr && lr.roles && lr.roles[k] != null ? {rate: lr.roles[k], src: "live", t: (lr.t && lr.t[k]) || lr.ts} : null;
    const hm = hist.get(`${pid}|${crime}|${b}`), h = hm ? {rate: hm.rate, src: "history", t: hm.t || 0} : null;
    if (sh && h) return sh.t >= h.t ? sh : h;                 // the newest wins
    return sh || h;
  };
  // pay per member per day (Nov 2026, the user's formula): max payout recorded (summaries, items at prices) x the
  // members' share (opts.share if a leader set one, else that crime's recorded payout %, else 80%), ÷ every participant in the chain (prerequisite seats too), ÷ days to payout
  // (a prerequisite: both crimes' days; the final crime: its own days - same as the OC Optimizer script, Nov 12 2026).
  // pot here = this crime's seats' share, so pot ÷ days ÷ seats = per member per day - the same figure the page and script show
  const prices = (priS && priS.data) || {};
  const gross = (n, low) => { const p = (S.payouts || {})[n]; if (!p || !(p.samples > 0)) return 0;
    if (p.valueMax != null) return low ? (p.valueMin ?? p.valueMax) : p.valueMax;   // net + items (summaries, Nov 2026); low = the worst result
    let iv = 0; Object.keys(p.items || {}).forEach(id => { iv += (p.items[id] || 0) * (Number((prices[id] || {}).price) || 0); });
    return ((p.moneyMax || 0) + iv) * (opts.share != null ? opts.share : (p.ppAvg ?? 80)) / 100; };
  const seats = n => (catalog[n] || {roles: []}).roles.length || 1;
  // CHAINS (Nov 12 2026, user): the FINAL crime's payout, after the faction's cut, is split evenly over every member of
  // every crime in the chain (No Reserve 3 + Bidding War 6 = 9); days = from joining this crime to the payout = its own
  // planning + every later crime's (No Reserve 9, Bidding War 6). Any length. Same as the page (valueOf) and the script.
  const chainOf = n => { const seen = new Set([n]), out = [n]; let c = n, g = 0;
    while ((catalog[c] || {}).prereq && !seen.has(catalog[c].prereq) && g++ < 8) { c = catalog[c].prereq; seen.add(c); out.unshift(c); }
    c = n; g = 0;
    for (let nx = Object.keys(catalog).find(x => (catalog[x] || {}).prereq === c); nx && !seen.has(nx) && g++ < 8;
         nx = Object.keys(catalog).find(x => (catalog[x] || {}).prereq === c)) { seen.add(nx); out.push(nx); c = nx; }
    return out; };
  const payOf = (n, low) => {
    const s = seats(n), ch = chainOf(n);
    if (ch.length < 2) return {pot: gross(n, low), days: s};
    const all = ch.reduce((a, x) => a + seats(x), 0), days = ch.slice(ch.indexOf(n)).reduce((a, x) => a + seats(x), 0);
    return {pot: gross(ch[ch.length - 1], low) * s / all, days};
  };
  const delays = await ocDelayStats(env, now).catch(() => ({}));
  const lastRuns = {};   // ROTATION MIX RULE REMOVED (Nov 17 2026, user: "Users should be allowed to rejoin the same crimes always.")
  // RECONFIGURE (Nov 2026, the user's rule): a slot reserved for one member was taken by SOMEONE ELSE -> every
  // reservation is planned again (ocPlan reshuffle), so the bumped member gets a new spot and everyone queued is in
  // the most efficient place. (A leader's replacement - the old member still sitting in the slot - doesn't count.)
  const prevTeams = ((cfg.plan || {}).teams) || [];
  const byId = new Map(crimes.map(c => [String(c.id), c]));
  const moves = [];
  for (const t of prevTeams) {
    if (!t || !t.crime_id) continue;
    const c = byId.get(String(t.crime_id)); if (!c) continue;
    const slotUser = new Map((c.slots || []).map(sl => [(sl.position_info && sl.position_info.label) || sl.position || "", sl.user ? Number(sl.user.id) : null]));
    for (const r0 of t.roles || []) {
      if (r0.pid == null || r0.existing) continue;                              // only RESERVATIONS (not yet joined)
      const took = slotUser.get(r0.position);
      if (took == null || took === Number(r0.pid)) continue;                   // still open, or the right member joined
      if (r0.replaces && Number(r0.replaces.pid) === took) continue;           // the member a leader is replacing
      moves.push({crime: c.name, crime_id: c.id, position: r0.position, planned: {pid: Number(r0.pid), name: r0.name || members[String(r0.pid)] || ""},
                  took: {pid: took, name: members[String(took)] || ""}});
    }
  }
  let tpW = await ocSnapGet(env, "hub", "tp:weights").catch(() => null);   // role weights (tornprobability.com)
  if (!tpW) { await tpWeightsRefresh(env, true).catch(() => {}); tpW = await ocSnapGet(env, "hub", "tp:weights").catch(() => null); }   // first run
  // TOLD = LOCKED IN (Nov 16 2026, user: "Once a member without the script is notified, their role should be locked in.
  // This will prevent them from swapping constantly and requiring multiple notifications to go out."): a reservation
  // whose member doesn't use the script and whom a leader has sent the Notify message for exactly this crime + role
  // (the contact log, oc_config "contacted") is marked told - the planner then leaves it where it is (gate/
  // oc_planner.js TOLD). The no-show clock runs from when they were told, so they get the full time to act on it.
  // TOLD REMOVED (Nov 22 2026, user: "Remove the old notifications, these won't be used anymore. Only notify about top 3
  // crimes and the roles in them that qualify."): members without the script are told their best crimes instead
  // (notify_top below), so no reservation is "told" / locked any more - any old flag is cleared.
  for (const t of prevTeams) for (const r0 of (t && t.roles) || []) if (r0) delete r0.told;
  const lastStats = await ocSnapGet(env, "hub", "plan:stats").catch(() => null);   // SPAWN HOLD cooldowns (hold_log)
  const seen = await ocScriptSeen(env, "prod");
  // CALCULATED SUCCESS (Nov 12 2026, the user: "Target + pay"): tornprobability.com's success chance for a full team,
  // from the cache (oc_snap hub 'tp:success', filled by tpSuccessForTeams after each run) - null when not checked yet
  const tpSucc = ((await ocSnapGet(env, "hub", "tp:success").catch(() => null)) || {}).data || null;
  const tpNames = (tpW && tpW.data && tpW.data.names) || null;
  const succOf = (crime, roles) => { if (!tpSucc || !tpNames) return null; const h = tpSuccessOf(tpSucc, tpNames, crime, roles); return h ? h.chance : null; };
  // 🛡 SAFEGUARDS: the live MOVE LOG (oc_snap hub 'plan:moves' {pid: {at, to, from}}) - the last time each member was
  // moved by the plan (asked to leave a crime, or their reserved crime switched). Passing it turns the safeguards on.
  const moveLog = ((await ocSnapGet(env, "hub", "plan:moves").catch(() => null)) || {}).data || {};
  const r = ocPlan({moveLog, succOf, crimes, prev: prevTeams, catalog, members, opts, disabled: new Set(cfg.disabled || []), weights: (tpW && tpW.data && tpW.data.weights) || null,
                    rotate: new Set(cfg.rotate || []), lastRuns, delays, rateOf, payOf: n => payOf(n), budgetMs: 0, now,
                    reshuffle: moves.length > 0, holdLog: ((lastStats && lastStats.data) || {}).hold_log || {},
                    // SCRIPT USERS: null until anyone has been seen (the table is new) - no preference until then
                    scriptUsers: Object.keys(seen).length ? new Set(Object.keys(seen).map(Number)) : null});
  try {                                                    // record this run's moves for the next runs' once-a-day check
    const was = new Map();                                 // pid -> the live crime they were reserved in before
    (prevTeams || []).forEach(t => { if (t.kind === "live" && t.crime_id != null) (t.roles || []).forEach(x => { if (x.pid != null && !x.existing) was.set(Number(x.pid), String(t.crime_id)); }); });
    const ml = {}; let dirty = false;
    Object.keys(moveLog).forEach(k => { if (now - Number((moveLog[k] || {}).at) < 14 * 864e5) ml[k] = moveLog[k]; else dirty = true; });
    (r.teams || []).forEach(t => { if (t.kind !== "live" || t.crime_id == null) return; (t.roles || []).forEach(x => {
      if (x.pid == null || x.existing) return;
      const pid = String(x.pid), to = String(t.crime_id), from = x.leave ? String(x.leave.crime_id) : (was.has(Number(pid)) && was.get(Number(pid)) !== to ? was.get(Number(pid)) : null);
      if (from == null || (ml[pid] && String(ml[pid].to) === to)) return;      // not a move, or the same move still pending
      ml[pid] = {at: now, to: t.crime_id, from}; dirty = true; }); });
    if (dirty) await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:moves', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(now, JSON.stringify(ml)).run();
  } catch (e) { console.log("oc move log: failed (" + String((e && e.message) || e).slice(0, 80) + ")"); }
  // 🔬 SHADOW MODE (Nov 15 2026, user: "Enable this in Shadow Mode. I want to see how things would work with the new
  // system compared to our current system."): the same crimes, members and rates are planned twice more FROM SCRATCH
  // (locked teams kept, members already in a crime stay) - once by today's rules, once by the V2 rules (paused /
  // about-to-pause / fullest first; -5 under the floor for those; moves under 12 h of planning - gate/oc_planner.js
  // V2). Nothing here is deployed or shown to members: the result goes to oc_snap hub 'plan:shadow' for OC
  // Management's 🔬 Shadow tab. Any failure is swallowed - the live plan above never depends on it.
  // SHADOW RUN OFF (Nov 16 2026, user: "Replace the Shadow tab with this new Team Builder v2."): nothing shows the
  // comparison any more, so the two extra plans + three D1 writes per run are skipped. OC_SHADOW_RUN = true brings it back.
  if (OC_SHADOW_RUN) try {
    const base = {succOf, crimes, prev: prevTeams, catalog, members, opts, disabled: new Set(cfg.disabled || []), weights: (tpW && tpW.data && tpW.data.weights) || null,
                  rotate: new Set(cfg.rotate || []), lastRuns, delays, rateOf, payOf: n => payOf(n), budgetMs: 0, now, fresh: true,
                  holdLog: {}, scriptUsers: Object.keys(seen).length ? new Set(Object.keys(seen).map(Number)) : null};
    // the shadow's own MOVE LOG (oc_snap hub 'plan:shadow-moves' {pid: {at, to, from}}): the last move the new rules
    // proposed for each member - what the once-a-day safeguard checks. A move still proposed keeps its first time.
    const ml0 = ((await ocSnapGet(env, "hub", "plan:shadow-moves").catch(() => null)) || {}).data || {};
    const v2 = Object.assign({}, OC_V2, opts.safeOn === false ? {minGain: 0, cooldownHours: 0, backHours: 0}
      : {minGain: Number(opts.safeGain ?? 10), cooldownHours: Number(opts.safeCooldown ?? 24), backHours: 0},   // backHours: rule removed Nov 18 2026   // the Team Builder's 🛡 Safeguards numbers
      {v3: true, floor: OC_V3.floor, waitHours: OC_V3.waitHours, pauseHours: OC_V3.pauseHours, slack: 0, moveHours: 0});
    // V3 LADDER RULES (Nov 16 2026, user: "I want to completely rework the way OCs are assigned" -> "7. Shadow Mode",
    // "3. Replace them."): the shadow plan B now runs gate/oc_planner.js V3 instead of V2. Its WAIT CLOCK (oc_snap hub
    // 'plan:shadow-wait' {pid: ms}) = since when each member has been free with no seat above their pay floor; a member
    // who is placed or in a crime drops out of it (the planner returns the next clock in stats.v3.wait_log).
    const wl0 = ((await ocSnapGet(env, "hub", "plan:shadow-wait").catch(() => null)) || {}).data || {};
    const A = ocPlan(Object.assign({}, base, {moveLog})), B = ocPlan(Object.assign({}, base, {waitLog: wl0, moveLog: ml0,
      // 🔬 SHADOW SETTINGS (Nov 16 2026, user: "Add a 'Shadow' setting for the rules in Team Builder. These modify the Shadow
      // version."): opts.shAlert = warn when a placement pays under this % of the member's best crime; opts.shMin = never
      // place below this % (0 = off); opts.shPause = "pausing soon" window in hours. floor 0 = measure against what's open.
      v3: {floor: 0, alert: Number(opts.shAlert ?? OC_V3.alert), minFloor: Number(opts.shMin ?? OC_V3.minFloor), pauseHours: Number(opts.shPause ?? OC_V3.pauseHours), waitHours: OC_V3.waitHours}}));
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:shadow-wait', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(now, JSON.stringify((B.stats.v3 && B.stats.v3.wait_log) || {})).run();
    const ml = {};
    Object.keys(ml0).forEach(k => { if (now - Number((ml0[k] || {}).at) < 7 * 864e5) ml[k] = ml0[k]; });
    (B.teams || []).forEach(t => (t.roles || []).forEach(r => { if (r.pid != null && r.leave && t.crime_id != null) {
      const old = ml[String(r.pid)];
      if (!(old && String(old.to) === String(t.crime_id))) ml[String(r.pid)] = {at: now, to: t.crime_id, from: r.leave.crime_id}; } }));
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:shadow-moves', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(now, JSON.stringify(ml)).run();
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:shadow', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
      .bind(now, JSON.stringify(Object.assign(ocShadowReport(A, B, crimes, members, now), {rules: v2}))).run();
  } catch (e) { console.log("oc shadow: failed (" + String((e && e.message) || e).slice(0, 80) + ")"); }
  if (moves.length) {
    r.stats.reconfigured = {at: now, moves};
    // kept for OC Management's Deployed tab ("Reconfigured ... - X took Y's spot") until the next one
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:reconfigured', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
      .bind(now, JSON.stringify({at: now, moves})).run().catch(() => {});
  }
  // for the script (Nov 2026): pay per member per day of every planned crime + each catalog role's required item
  r.stats.pay_day = {}; r.stats.pay_day_min = {}; r.stats.items = {};
  // (JOIN NOW, Nov 12 2026: every recruiting crime's type too, not only planned ones - the script's join-now badges)
  // (Nov 27 2026, user: "Some crimes aren't showing their payouts." - a full Bidding War on Torn's Planning tab had no tag):
  // pay figures were only worked out for crime types that were recruiting or planned, so a type with only FULL crimes
  // in Planning had none - Planning crimes' types are included now (the Suite's crimes-page tags, myoc crime_pay)
  const payNames = new Set(r.teams.map(t => t.crime).concat((crimes || []).filter(c => c && (c.status === "Recruiting" || c.status === "Planning") && catalog[c.name]).map(c => c.name)));
  for (const n of payNames) { const p = payOf(n), q = payOf(n, true);
    r.stats.pay_day[n] = p.days ? Math.round(p.pot / p.days / seats(n)) : 0;            // best recorded
    r.stats.pay_day_min[n] = q.days ? Math.round(q.pot / q.days / seats(n)) : 0; }      // worst recorded
  for (const c of (catS.data.organizedcrimes || [])) if (c && c.name && r.teams.some(t => t.crime === c.name)) {
    const m = {}; (c.slots || []).forEach((sl, i) => { const it = sl.required_item; if (it && it.id)
      m[(sl.position_info && sl.position_info.label) || sl.position || ("Role " + (i + 1))] = {id: it.id, name: it.name || null}; });
    r.stats.items[c.name] = m; }
  // TRIGGERS: what this run saw (the next beat compares against it), why it ran, the scheduled interval
  // PAY PER DAY NEVER DROPS (Nov 17 2026, user: "A delayed crime should not lower its pay per day. It should only ever
  // go higher based on the amount of planning completed. It should never drop below its starting amount."): every
  // crime's join-now multiplier (inst_mult / plan_mult - pay per day = the type's figure x it) is kept at no less than
  // the first one the Hub recorded for that crime (oc_snap hub 'pay:start' {crime_id: mult}); planning completed still
  // raises it as before. Its days (inst_days / plan_days) follow, so pay = type pay x type days / days stays true.
  try {
    const st = await ocSnapGet(env, "hub", "pay:start").catch(() => null), start = (st && st.data) || {}, keep = {};
    for (const [mk, dk] of [["inst_mult", "inst_days"], ["plan_mult", "plan_days"]]) {
      const M = r.stats[mk] || {}, D = r.stats[dk] || {};
      for (const id of Object.keys(M)) {
        const cur = Number(M[id]) || 0, s0 = Number(start[id]) || 0;
        keep[id] = s0 || cur;
        if (s0 > cur && cur > 0) { if (D[id] != null) D[id] = +(Number(D[id]) * cur / s0).toFixed(3); M[id] = s0; }
      }
    }
    if (JSON.stringify(keep) !== JSON.stringify(start))
      await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'pay:start', ?, ?, 'hub') " +
        "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(keep)).run().catch(() => {});
  } catch (e) { console.log("oc plan: pay floor skipped"); }
  // YOUR "JOINED" PAY PER DAY (Nov 17 2026, user: "Each individual person would have their own 'Joined' pay per day
  // that's based on the time they joined."): the first time the Hub sees a member in a crime's seat it stores that
  // crime's join-now multiplier at that moment (oc_snap hub 'pay:joined' {crime_id: {pid: mult}}) - joining doesn't
  // change it (their seat's 24 h moves from "open" to "planning left"). Their Joined pay = the type's pay x that,
  // fixed: a day-2 joiner keeps their lower figure, a final-day joiner their higher one, and delays never lower it.
  // Members already in a crime when this started get today's figure. Crimes no longer recruiting/planning are dropped.
  try {
    const jr = await ocSnapGet(env, "hub", "pay:joined").catch(() => null), J = (jr && jr.data) || {}, out = {};
    const M = Object.assign({}, r.stats.plan_mult || {}, r.stats.inst_mult || {});
    let changed = false;
    for (const c of crimes || []) {
      if (!c || !["Recruiting", "Planning"].includes(c.status)) continue;
      const id = String(c.id), m = Number(M[id]) || 0, old = J[id] || {}, row = {};
      for (const sl of c.slots || []) { const pid = sl && sl.user && sl.user.id; if (!pid) continue;
        if (old[String(pid)] != null) row[String(pid)] = old[String(pid)];
        else if (m > 0) { row[String(pid)] = m; changed = true; } }
      if (Object.keys(row).length) out[id] = row;
      if (Object.keys(old).length !== Object.keys(row).length) changed = true;
    }
    if (changed || Object.keys(J).length !== Object.keys(out).length)
      await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'pay:joined', ?, ?, 'hub') " +
        "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data").bind(now, JSON.stringify(out)).run().catch(() => {});
  } catch (e) { console.log("oc plan: joined pay skipped"); }
  // 📣 TOP CRIMES FOR MEMBERS WITHOUT THE SUITE (Nov 22 2026, user: "Members who don't have a script should be able to be
  // notified using the old methods of their best crimes available to them (based on available information.) Instead of
  // assigning them, we just let them know their top 3 best crimes and which roles they qualify for in them." + "Only
  // available, non-script users" + "If they miss out, that's on them" + "Remove the old notifications"):
  //   who     roster members (Recruits already left out) with no Suite / OC script seen in OC_SCRIPT_DAYS who are in no
  //           Recruiting / Planning crime
  //   crimes  RECRUITING crimes with an open seat, not switched off by leaders (cfg.disabled), known to the catalog
  //   roles   each OPEN seat whose rate for them (rateOf: in a crime now > newest of shared CPR / history) is at least
  //           opts.minRole (the "Min role %" setting); the role cap is NOT applied - this only says what they CAN join
  //   order   pay per member per day for joining now (the planner's pay_day x inst_mult, else the type's normal)
  // Up to 5 kept per member (ocNotifyTop re-checks the seats live and shows the first 3 still open). why = "norates"
  // (no known rate for any open seat) or "none" (rates known, none high enough). Several members may be told about the
  // same seat - first to join gets it. Nobody is reserved for these (non-script members aren't placed automatically).
  try {
    const busyP = new Set(), off = new Set(cfg.disabled || []), IM = Object.assign({}, r.stats.plan_mult || {}, r.stats.inst_mult || {}), minR = Number(opts.minRole) || 0;   // (Nov 28 2026) same Join Now multiplier as Recruiting / the Suite (myoc payOf)
    // (Dec 7 2026) the same weight-scaled role minimum as the planner (lighter roles may be lower when minZero is set)
    const joinFloor = ocFloorFn(Object.assign({}, opts, {minRole: minR}), ocWeightFn((tpW && tpW.data && tpW.data.weights) || null));
    for (const c of crimes || []) if (c && (c.status === "Recruiting" || c.status === "Planning")) for (const sl of c.slots || []) if (sl.user) busyP.add(Number(sl.user.id));
    const lab = sl => (sl.position_info && sl.position_info.label) || sl.position || "";
    const openC = (crimes || []).filter(c => c && c.status === "Recruiting" && catalog[c.name] && !off.has(c.name) && (c.slots || []).some(sl => !sl.user));
    const top = {};
    // (Dec 8 2026, HB Suite 0.3.38 OC tab: "it should show your top 3 crimes, your assigned crime being the best one")
    // worked out for EVERY free member now, Suite users too - ocNotifyTop still lists only members without the script
    if (Object.keys(seen).length) for (const [pid, mv] of Object.entries(members || {})) {
      if (busyP.has(Number(pid))) continue;
      let known = false; const L = [];
      for (const c of openC) {
        const roles = [];
        for (const sl of c.slots || []) { if (sl.user) continue;
          const h = rateOf(pid, c.name, lab(sl)); if (!h || h.rate == null) continue;
          known = true; if (h.rate >= joinFloor(c.name, lab(sl))) roles.push({position: lab(sl), rate: Math.round(h.rate)}); }
        if (!roles.length) continue;
        const pd = Number(r.stats.pay_day[c.name]) || 0, m = Number(IM[String(c.id)]) || 1;
        L.push({crime: c.name, crime_id: c.id, pay_day: Math.round(pd * m), roles: roles.sort((a, b) => b.rate - a.rate),
                empty: !(c.slots || []).some(sl => sl.user)});
      }
      L.sort((a, b) => b.pay_day - a.pay_day);
      // ONE EMPTY COPY PER CRIME (Nov 22 2026, user: "aedw has 3 of the same crime names, this shouldn't happen if they're
      // empty. If they're empty, only show one listing of that name."): empty copies of the same crime are all the same
      // to join, so only the best-paying empty one of each name is kept; crimes with members in them stay separate.
      { const emp = new Set(); for (let i = 0; i < L.length; i++) { if (!L[i].empty) continue; if (emp.has(L[i].crime)) L.splice(i--, 1); else emp.add(L[i].crime); } }
      L.forEach(x => { delete x.empty; });
      const name = typeof mv === "string" ? mv : ((mv && mv.name) || "");
      top[String(pid)] = L.length ? {name, crimes: L.slice(0, 5)} : {name, crimes: [], why: known ? "none" : "norates"};
    }
    r.stats.notify_top = top;
  } catch (e) { console.log("oc plan: notify top skipped"); }
  r.stats.trig = trig; r.stats.reason = reason; r.stats.every = every;
  // the planner's stats every run (incl. why recruiting crimes were left open) - read by the oc_check workflow
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'plan:stats', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
    .bind(now, JSON.stringify(r.stats)).run().catch(() => {});
  // exact success chance for every full team (cached per combination) - the plan's teams first, then crimes already
  // full in Torn (the leadership "below the target" alert uses it)
  const fullInTorn = (crimes || []).filter(c => c && (c.status === "Recruiting" || c.status === "Planning") && (c.slots || []).length && c.slots.every(sl => sl.user && typeof sl.checkpoint_pass_rate === "number"))
    .map(c => ({crime: c.name, roles: c.slots.map(sl => ({position: (sl.position_info && sl.position_info.label) || sl.position, pid: Number(sl.user.id), rate: sl.checkpoint_pass_rate}))}));
  await tpSuccessForTeams(env, r.teams.concat(fullInTorn)).catch(() => {});
  if (!r.changed) return;
  CFG_MEMO.clear();   // (Nov 27 2026) settings memo
  await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('prod', 'plan', ?, ?, 'auto (Hub)') " +
    "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by")
    .bind(JSON.stringify({teams: ocCleanTeams(r.teams), auto: r.stats}), now).run();
  await busNote(env, null, "plan", now);                    // 📡 HUB PUSH
}

// ======================================================================================================
// FACTION CHAIN WATCH - Leaders Hub settings (Nov 2026, project doc claude/chainwatch-hub-contract.md §7)
//   GET  /l/cw/config.json -> {config, status}   status = counts from the ChainRoom (connected, queued, mode...) +
//                             status.queue: the queue in order with each member's reported energy / cooldowns / refill
//   POST /l/cw/config      {topAlertSeconds, restAlertSeconds, thirdAlertSeconds, firstAlertPrimaryOnly, minChain,
//                           bonusWarnHits}
//        -> saved to D1 oc_config (env 'prod', k 'chainwatch', by = the signed-in leader) and pushed to every script
// The script shows these view-only; leaders change them here. No Torn call.
// ======================================================================================================
async function cwLeaderRoute(env, req, who, sub) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (!env.OC_DB) return Response.json({ok: false, error: "Hub storage isn't set up yet"}, {status: 503});
  const room = env.CHAINROOM ? cwStub(env) : null;
  if (req.method === "GET" && sub === "config.json") {
    const row = await env.OC_DB.prepare("SELECT v, by, ts FROM oc_config WHERE env = 'prod' AND k = 'chainwatch'").first();
    let v = {}; try { v = row ? JSON.parse(row.v) : {}; } catch (e) {}
    const config = Object.assign({}, CW_DEFAULT_CONFIG, v, row ? {set_by: row.by || "", set_at: Number(row.ts) || 0} : {});
    let status = null;
    try { if (room) status = await (await room.fetch("https://do/status?detail=1")).json(); } catch (e) {}
    return Response.json({ok: true, config, defaults: CW_DEFAULT_CONFIG, status}, H);
  }
  if (req.method === "POST" && sub === "config") {
    let b; try { b = await req.json(); } catch (e) { return Response.json({ok: false, error: "bad request"}, {status: 400}); }
    const sec = (x, lo, hi) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
    const v = {topAlertSeconds: sec(b.topAlertSeconds, 10, 300), restAlertSeconds: sec(b.restAlertSeconds, 5, 300),
               thirdAlertSeconds: sec(b.thirdAlertSeconds, 5, 300), minChain: sec(b.minChain, 0, 100000),
               firstAlertPrimaryOnly: !!b.firstAlertPrimaryOnly,
               // Nov 2026: backup alert (#2 if #1 hasn't hit within N s of being up) + bonus heads-up (N hits before)
               bonusWarnHits: sec(b.bonusWarnHits, 0, 50)};   // (backup alert / handoffSeconds removed Nov 10 2026)
    // DUMPING HITS (Nov 15 2026, HB Suite 0.2.48): dumpOn / dumpBuffer (protected hits before a bonus, 1-100) /
    // dumpCover (cover the attack button for dumpers inside the buffer). A save that doesn't carry them (the Hub
    // settings page, an older Suite) keeps what is saved.
    {
      let old = {}; try { const r0 = await env.OC_DB.prepare("SELECT v FROM oc_config WHERE env = 'prod' AND k = 'chainwatch'").first(); old = r0 ? JSON.parse(r0.v) : {}; } catch (e) {}
      const pick = k => b[k] !== undefined ? b[k] : (old[k] !== undefined ? old[k] : CW_DEFAULT_CONFIG[k]);
      v.dumpOn = !!pick("dumpOn"); v.dumpCover = !!pick("dumpCover"); v.dumpBuffer = sec(pick("dumpBuffer"), 1, 100);
      if (v.dumpBuffer == null) return Response.json({ok: false, error: "protected hits before a bonus must be 1-100"}, {status: 400});
    }
    if (v.bonusWarnHits == null) return Response.json({ok: false, error: "bonus heads-up must be 0-50 hits before"}, {status: 400});
    if (v.topAlertSeconds == null || v.restAlertSeconds == null || v.thirdAlertSeconds == null)
      return Response.json({ok: false, error: "alert times must be 5-300 seconds (1st alert at least 10)"}, {status: 400});
    if (!(v.topAlertSeconds > v.restAlertSeconds && v.restAlertSeconds > v.thirdAlertSeconds))
      return Response.json({ok: false, error: "alerts must go down: 1st > 2nd > 3rd"}, {status: 400});
    if (v.minChain == null) return Response.json({ok: false, error: "minimum chain must be 0-100000"}, {status: 400});
    const by = `${who.name} [${who.id}]`, ts = Date.now();
    CFG_MEMO.clear();   // (Nov 27 2026) settings memo
    await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('prod', 'chainwatch', ?, ?, ?) " +
      "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by").bind(JSON.stringify(v), ts, by).run();
    let pushed = false;
    try { if (room) pushed = (await (await room.fetch("https://do/config", {method: "POST"})).json()).ok === true; } catch (e) {}
    return Response.json({ok: true, config: Object.assign({}, v, {set_by: by, set_at: ts}), pushed}, H);
  }
  return Response.json({ok: false, error: "not found"}, {status: 404});
}

// ======================================================================================================
// 📞 CALLS - leaders' caller timers (Suite 0.3.41, user: "These timers should be adjustable by leadership in the suite
// and hub."). GET /l/calls/config.json -> {config, defaults}; POST /l/calls/config {offMin, idleMin, answerSec}
//   idleMin   - AWAY: a caller offline or idle this many minutes is asked "still on it?" (1-120, default 10)
//               (0.3.41, user: "Offline and Idle should be considered the same time") - no separate offline timer
//   hospMin   - a caller in hospital this many minutes is asked "still on it?" (1-60, default 5; hospital keeps the call)
//   answerSec - no answer to "still on it?" within this many seconds -> call released (15-600, default 60)
// Saved to D1 oc_config (env 'prod', k 'calls', by = the leader) and pushed to the CallRoom at once. No Torn call.
// ======================================================================================================
async function callsLeaderRoute(env, req, who, sub) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (!env.OC_DB) return Response.json({ok: false, error: "Hub storage isn't set up yet"}, {status: 503});
  if (req.method === "GET" && sub === "config.json") {
    const row = await env.OC_DB.prepare("SELECT v, by, ts FROM oc_config WHERE env = 'prod' AND k = 'calls'").first();
    let v = {}; try { v = row ? JSON.parse(row.v) : {}; } catch (e) {}
    return Response.json({ok: true, config: Object.assign({}, CALLS_DEFAULT_CONFIG, v, row ? {set_by: row.by || "", set_at: Number(row.ts) || 0} : {}), defaults: CALLS_DEFAULT_CONFIG,
      gate: await callsGate(env, true)}, H);                               // 🔌 (Dec 27 2026) the war calling switch + testers
  }
  // 🔌 WAR CALLING ON / OFF + TESTERS (Dec 27 2026 - see callroom.js callsGate). POST /l/calls/gate {on, testers:
  // ["name" | id, ...]} - leaders only (this route). Each tester must be a current member (matched by id, else by name,
  // capitals ignored); kept with who added them and when. Saved to D1 oc_config 'calls_on' and pushed to the CallRoom at
  // once (it closes connections / clears calls of members no longer allowed). No Torn call.
  if (req.method === "POST" && sub === "gate") {
    let b; try { b = await req.json(); } catch (e) { return Response.json({ok: false, error: "bad request"}, {status: 400}); }
    const mem = await currentMembers(env).catch(() => null);
    if (!mem || !mem.size) return Response.json({ok: false, error: "the member list isn't available right now - try again"}, {status: 503});
    const old = await callsGate(env, true), oldBy = new Map((old.testers || []).map(t => [Number(t.pid), t]));
    const by = `${who.name} [${who.id}]`, ts = Date.now(), testers = [], seen = new Set();
    for (const x of (Array.isArray(b.testers) ? b.testers : []).slice(0, 50)) {
      const raw = String(x == null ? "" : x).trim().replace(/\s*\[(\d+)\]\s*$/, " $1").trim(); if (!raw) continue;
      const idm = raw.match(/(\d{3,})$/), id = idm ? Number(idm[1]) : 0;
      const m = id && mem.get(id) ? mem.get(id) : [...mem.values()].find(v => String(v.name || "").toLowerCase() === raw.toLowerCase());
      if (!m) return Response.json({ok: false, error: `"${raw.slice(0, 40)}" isn't a current member`}, {status: 400});
      const pid = Number(m.id); if (seen.has(pid)) continue; seen.add(pid);
      const was = oldBy.get(pid);
      testers.push({pid, name: String(m.name || "#" + pid).slice(0, 40), by: was ? was.by : by, at: was ? Number(was.at) || ts : ts});
    }
    const v = {on: b.on === true, testers};
    await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('prod', 'calls_on', ?, ?, ?) " +
      "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by").bind(JSON.stringify(v), ts, by).run();
    const g = await callsGate(env, true);
    const pushed = env.CALLROOM ? await callsConfigPushed(env) : false;
    return Response.json({ok: true, gate: g, pushed}, H);
  }
  // (Dec 11 2026) ✈ CAT ACCURACY TEST - the summary of gate/callroom.js ttLand's rows (D1 travel_test, last 30 days):
  // per source - CAT's first / latest prediction, ours (what the Suite shows), the shadow Last Action model - how far
  // off the predicted landing was (seconds, + = predicted too late), how often within 1 / 3 min, and for ours how often
  // inside the +-3% window. ?wid=<war id> for one war. No names or ids are stored.
  if (req.method === "GET" && sub === "travtest.json") {
    let rows = [];
    try { const wid = Number(new URL(req.url).searchParams.get("wid")) || 0;
      const q = await env.OC_DB.prepare(`SELECT * FROM travel_test WHERE at > ?${wid ? " AND wid = ?" : ""} ORDER BY at DESC LIMIT 2000`).bind(...(wid ? [Date.now() - 30 * 864e5, wid] : [Date.now() - 30 * 864e5])).all();
      rows = q.results || []; } catch (e) { rows = []; }                   // no table yet = no landings yet
    const stat = (pick, win) => { const E = [], W = []; for (const r of rows) { const p = pick(r); if (!p) continue; E.push(p - r.actual); if (win) W.push(Math.abs(p - r.actual) <= Math.max(60, r.fl * 0.03)); }
      if (!E.length) return {n: 0};
      const A = E.map(Math.abs).sort((x, y) => x - y), med = A[Math.floor(A.length / 2)];
      return {n: E.length, mean_abs: Math.round(A.reduce((x, y) => x + y, 0) / A.length), median_abs: med, bias: Math.round(E.reduce((x, y) => x + y, 0) / E.length),
        within60: Math.round(100 * A.filter(x => x <= 60).length / A.length), within180: Math.round(100 * A.filter(x => x <= 180).length / A.length),
        in_window: win ? Math.round(100 * W.filter(Boolean).length / W.length) : null}; };
    const both = rows.filter(r => r.cat2 && r.ours);                      // the same flights, head to head
    const head = {n: both.length, ours_closer: both.filter(r => Math.abs(r.ours - r.actual) < Math.abs(r.cat2 - r.actual)).length,
      cat_closer: both.filter(r => Math.abs(r.cat2 - r.actual) < Math.abs(r.ours - r.actual)).length};
    const by = k => { const o = {}; rows.forEach(r => { const v = String(r[k] || "?"); o[v] = (o[v] || 0) + 1; }); return o; };
    return Response.json({ok: true, landings: rows.length, since: rows.length ? rows[rows.length - 1].at : null,
      sources: {cat_first: stat(r => r.cat1), cat_latest: stat(r => r.cat2), ours: stat(r => r.ours, true), ours_seen: stat(r => r.ours_src === "rep" ? r.ours : 0, true),
        ours_between: stat(r => r.ours_src === "hub" ? r.ours : 0, true), last_action: stat(r => r.la_kind === "la" ? r.la : 0, true)},
      head, actual_src: by("actual_src"), la_kind: by("la_kind"), plane: by("plane"),
      recent: rows.slice(0, 40).map(r => ({at: r.at, side: r.side, home: !!r.home, place: r.place, plane: r.plane, actual: r.actual, actual_src: r.actual_src,
        ours: r.ours ? r.ours - r.actual : null, ours_src: r.ours_src, la: r.la ? r.la - r.actual : null, la_kind: r.la_kind, cat1: r.cat1 ? r.cat1 - r.actual : null, cat1_before: r.cat1 ? r.actual - r.cat1_at : null, cat2: r.cat2 ? r.cat2 - r.actual : null}))}, H);
  }
  if (req.method === "POST" && sub === "config") {
    let b; try { b = await req.json(); } catch (e) { return Response.json({ok: false, error: "bad request"}, {status: 400}); }
    const n = (x, lo, hi) => { const v = Math.round(Number(x)); return Number.isFinite(v) && v >= lo && v <= hi ? v : null; };
    const v = {idleMin: n(b.idleMin, 1, 120), hospMin: n(b.hospMin != null ? b.hospMin : 5, 1, 60), answerSec: n(b.answerSec, 15, 600)};
    if (v.idleMin == null) return Response.json({ok: false, error: "away time must be 1-120 minutes"}, {status: 400});
    if (v.hospMin == null) return Response.json({ok: false, error: "hospital time must be 1-60 minutes"}, {status: 400});
    if (v.answerSec == null) return Response.json({ok: false, error: "answer time must be 15-600 seconds"}, {status: 400});
    const by = `${who.name} [${who.id}]`, ts = Date.now();
    await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('prod', 'calls', ?, ?, ?) " +
      "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by").bind(JSON.stringify(v), ts, by).run();
    const pushed = env.CALLROOM ? await callsConfigPushed(env) : false;
    return Response.json({ok: true, config: Object.assign({}, v, {set_by: by, set_at: ts}), pushed}, H);
  }
  return Response.json({ok: false, error: "not found"}, {status: 404});
}

// POST /m/cw/reading {current, max, end, timeout, cooldown, modifier} - signed-in members only (pid from the sign-in).
// Torn V2 faction/chain as the homepage read it; numbers only. No Torn call here.
async function cwReading(env, req, who) {
  if (req.method !== "POST") return Response.json({ok: false, error: "POST only"}, {status: 405});
  if (!env.CHAINROOM) return Response.json({ok: false, error: "chain watch isn't set up"}, {status: 503});
  let b; try { b = await req.json(); } catch (e) { return Response.json({ok: false, error: "bad request"}, {status: 400}); }
  const n = x => (Number.isFinite(Number(x)) ? Number(x) : 0);
  // `end` = Torn's absolute expiry (epoch s) - exact even from Torn's cache; `timeout` is the fallback (Nov 10 2026)
  const reading = {pid: Number(who.id), current: n(b.current), max: n(b.max), timeout: n(b.timeout), end: n(b.end), cooldown: n(b.cooldown),
                   modifier: b.modifier == null ? null : n(b.modifier)};
  if (!(reading.current > 0 && ((reading.timeout > 0 && reading.timeout <= 300) || (reading.end > 1e9 && reading.end * 1000 <= Date.now() + 303000)))) return Response.json({ok: true, used: false});
  const r = await cwStub(env).fetch("https://do/reading", {method: "POST", body: JSON.stringify(reading)});
  return Response.json(await r.json(), {headers: {"Cache-Control": "no-store"}});
}

// ======================================================================================================
// SCRIPTS DIRECTORY (Nov 10 2026, user: "a section in the hub for users to navigate through to find the scripts.
// Leaders should be able to add/remove scripts and create listings/descriptions for them.")
//   GET    /m/scripts.json  -> {scripts: [...] (A-Z), me: {leader}}            every signed-in member
//   POST   /m/scripts {id?, name, summary, description, install_url, version}  leaders: add (no id) / edit (id)
//   DELETE /m/scripts?id=                                                       leaders: remove
// D1 hub_script. Listing text + links only (no code hosted). Links must be https://. No Torn call.
const SCRIPT_LIMITS = {name: 80, summary: 200, description: 6000, install_url: 500, version: 30, count: 200};
// Greasy Fork script info from an install link (greasyfork.org/scripts/<id>-... or update.greasyfork.org/scripts/<id>/...)
// -> {id, name, version, description, updated (ms), code_url, url, installs, daily} or null.
// Greasy Fork answers Cloudflare Workers with 403, so the SITE BUILD reads it (generate.py write_greasyfork, every
// deploying run) into the members' db/greasyfork.json {id: {...}}; this reads that copy (kept in memory 10 min).
let GF_CACHE = {t: 0, v: null};
async function gfInfo(env, u) {
  const m = /^https:\/\/(?:update\.)?(?:greasyfork|sleazyfork)\.org\/(?:[a-z-]+\/)?scripts\/(\d+)/i.exec(String(u || ""));
  if (!m) return null;
  if (!GF_CACHE.v || Date.now() - GF_CACHE.t > 600000) {
    try {
      const r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(env.MEMBER_DIR)}/db/greasyfork.json`));
      GF_CACHE = {t: Date.now(), v: r.ok ? (await r.json()).scripts || {} : {}};
    } catch (e) { GF_CACHE = {t: Date.now(), v: {}}; }
  }
  const g = GF_CACHE.v[m[1]];
  return g ? Object.assign({id: Number(m[1])}, g) : {err: "not read yet (next site update)"};
}
async function scriptsRoute(env, req, url, who) {
  const H = {headers: {"Cache-Control": "no-store"}};
  const bad = (error, status) => Response.json({ok: false, error}, {status: status || 400});
  if (!env.OC_DB) return bad("Hub storage isn't set up yet", 503);
  if (req.method === "GET") {
    let rows = [];
    try {
      rows = (await env.OC_DB.prepare("SELECT id, name, summary, description, install_url, version, updated, updated_by FROM hub_script " +
        "ORDER BY name COLLATE NOCASE").all()).results || [];
    } catch (e) { rows = []; }                                // table not there yet (first deploy)
    // LEADERS' ORDER (Nov 15 2026, user: "Scripts should be sortable on the hub webpage, not the script. The order on
    // the script should be that of the webpage."): D1 oc_config env 'all' k 'scripts_order' = [id, ...] as leaders
    // arranged them on scripts.html (POST {order}). Listed ids first in that order; anything not in it (a new listing)
    // follows A-Z. The Hub page and the Suite both show this order.
    let order = [];
    try { const o = await env.OC_DB.prepare("SELECT v FROM oc_config WHERE env = 'all' AND k = 'scripts_order'").first(); order = o && o.v ? JSON.parse(o.v) : []; } catch (e) { order = []; }
    if (Array.isArray(order) && order.length) {
      const pos = new Map(order.map((id, i) => [Number(id), i]));
      rows.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e9) - (pos.has(b.id) ? pos.get(b.id) : 1e9));   // stable: the rest stay A-Z
    }
    // GREASY FORK (Nov 11 2026, user: "Scripts should pull the greasyfork information for their name, version numbers,
    // etc. These should stay updated even when an update is made."): a listing whose install link is on Greasy Fork
    // shows Greasy Fork's current name / version / description / last update / install link (read through
    // Cloudflare's cache, at most once an hour per script). The leader's own summary is kept when there is one.
    rows = await Promise.all(rows.map(async r => {
      const g = await gfInfo(env, r.install_url);
      if (!g) return r;
      if (g.err) return Object.assign({}, r, {gf_err: g.err});      // shown to nobody - lets the Hub's check see why
      return Object.assign({}, r, {name: g.name || r.name, version: g.version || r.version, summary: r.summary || g.description,
        install_url: g.code_url || r.install_url, updated: g.updated || r.updated, updated_by: g.updated ? "Greasy Fork" : r.updated_by,
        gf: {id: g.id, url: g.url, installs: g.installs, daily: g.daily}});
    }));
    return Response.json({ok: true, scripts: rows, custom_order: Array.isArray(order) && order.length > 0, me: {leader: !!who.leader}}, H);
  }
  if (!who.leader) return bad("Only leaders can change the scripts list.", 403);
  if (req.method === "DELETE") {
    const id = Number(url.searchParams.get("id"));
    if (!(id > 0)) return bad("Which script?");
    const r = await env.OC_DB.prepare("DELETE FROM hub_script WHERE id = ?").bind(id).run();
    if (!(r && r.meta && r.meta.changes)) return bad("That script isn't listed any more.", 404);
    return Response.json({ok: true}, H);
  }
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return bad("bad request"); }
    if (Array.isArray(b.order)) {                             // leaders: save the order ([] = back to A-Z)
      const ids = [...new Set(b.order.map(Number).filter(x => x > 0))].slice(0, SCRIPT_LIMITS.count);
      CFG_MEMO.clear();   // (Nov 27 2026) settings memo
      await env.OC_DB.prepare("INSERT INTO oc_config (env, k, v, ts, by) VALUES ('all', 'scripts_order', ?, ?, ?) " +
        "ON CONFLICT (env, k) DO UPDATE SET v = excluded.v, ts = excluded.ts, by = excluded.by")
        .bind(JSON.stringify(ids), Date.now(), String(who.name || "")).run();
      return Response.json({ok: true, order: ids}, H);
    }
    const txt = (k) => String(b[k] == null ? "" : b[k]).replace(/\r\n?/g, "\n").trim();
    const v = {name: txt("name"), summary: txt("summary").replace(/\s*\n\s*/g, " "), description: txt("description"),
               install_url: txt("install_url"), version: txt("version")};
    if (!v.name) return bad("Give the script a name.");
    for (const k of Object.keys(v)) if (v[k].length > SCRIPT_LIMITS[k]) return bad(`${k.replace("_", " ")} is too long (max ${SCRIPT_LIMITS[k]} characters).`);
    if (v.install_url) {
      let u = null; try { u = new URL(v.install_url); } catch (e) { u = null; }
      if (!u || u.protocol !== "https:") return bad("The install link must be a full https:// address.");
      v.install_url = u.toString();
    }
    const now = Date.now(), id = Number(b.id) || 0;
    if (id) {
      const r = await env.OC_DB.prepare("UPDATE hub_script SET name = ?, summary = ?, description = ?, install_url = ?, version = ?, updated = ?, updated_by = ? WHERE id = ?")
        .bind(v.name, v.summary, v.description, v.install_url, v.version, now, String(who.name || ""), id).run();
      if (!(r && r.meta && r.meta.changes)) return bad("That script isn't listed any more.", 404);
      return Response.json({ok: true, id}, H);
    }
    const n = await env.OC_DB.prepare("SELECT COUNT(*) AS n FROM hub_script").first();
    if (n && Number(n.n) >= SCRIPT_LIMITS.count) return bad(`The list is full (${SCRIPT_LIMITS.count} scripts).`);
    const r = await env.OC_DB.prepare("INSERT INTO hub_script (name, summary, description, install_url, version, created, updated, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(v.name, v.summary, v.description, v.install_url, v.version, now, now, String(who.name || "")).run();
    return Response.json({ok: true, id: r && r.meta ? r.meta.last_row_id : null}, H);
  }
  return bad("not allowed", 405);
}

// ======================================================================================================
// RECRUITMENT (Nov 11 2026, user; project doc claude/recruitment-hub-contract.md). The Torn Recruit Scout userscript
// scouts players on torn.com with the leader's OWN key (never sent here) and shares promising recruits with the Leaders
// Hub's Recruitment page (recruitment.html), where every leader sees them and can claim, set a status, keep a shared
// note, or remove them.
//   Script (runs on torn.com; identity is client-reported like /oc/* and /cw/* - the Hub trusts {pid, faction}):
//     POST /rc/push {pid, faction, recruits: [{pid, name, data, manual}]}   at most RC_MAX_PUSH per call
//       - LEADERS ONLY (the user's rule): pid must be a current member whose position (the Hub's own db/members.json,
//         never the client) is a leader position. Else 403.
//       - Upsert per recruit: the scouting snapshot (data, cleaned by rcClean) + who sent it. A push never touches the
//         claim / status / note leaders set on the Hub.
//       - A recruit a leader REMOVED stays removed when the script auto-sends (manual: false); a MANUAL send from the
//         script ("Send to Hub" on the card) brings it back as 'new'.
//       -> {ok, added, updated, removed: [pids skipped because a leader removed them], full: n skipped (list full)}
//   Leaders (pass cookie, /l/rc/...):
//     GET  /l/rc/list.json  -> {ok, recruits: [...], me: {id, name}}   (removed ones left out)
//     POST /l/rc/update (X-HB-Save: 1) {pid, action, status?, note?}
//          action: claim (take it - also takes it over from another leader) | unclaim | status (new|contacted|joined|declined)
//                  | note (shared, max RC_NOTE_MAX characters) | remove
// No Torn call anywhere here. Storage: D1 rc_recruit (gate/oc_schema.sql).
// ======================================================================================================
const RC_STATUS = ["new", "contacted", "joined", "declined"];
const RC_MAX_PUSH = 100, RC_MAX_ROWS = 10000, RC_NOTE_MAX = 500;   // (0.2.9: 2,000 -> 10,000 rows)
const RC_FULL_MAX = 3000;              // rows that keep their full scouting snapshot; older ones keep only level (+ name, status, note)
const RC_POOL_MAX = 500000;             // 🗃 recruit pool rows (Suite 0.2.8; 0.2.9: 500k) - a bare row (id, level...) is ~60 bytes
let rcPoolReady = false;               // rc_pool created / altered in this Worker instance
// 🗃 rc_pool table + its 0.2.9 / 0.2.10 columns, once per Worker instance (moved out of op "rcpool" Dec 28 2026 so the
// Hub's own recruit checks - rcLeaderRoute check - can use it too)
async function rcPoolEnsure(DB) {
  if (rcPoolReady) return;
  await DB.prepare("CREATE TABLE IF NOT EXISTS rc_pool (pid INTEGER PRIMARY KEY, name TEXT, level INTEGER, fac INTEGER, la INTEGER, " +
    "state TEXT, bs INTEGER, pct REAL, verdict TEXT, checked INTEGER, by INTEGER, added INTEGER NOT NULL)").run();
  await DB.prepare("CREATE INDEX IF NOT EXISTS rc_pool_lvl ON rc_pool (level)").run();
  // 0.2.9 columns (user, Nov 14 2026: "Hub list should store more detailed information when its supplied ... keeping
  // at minimum the user ID and level"; "Save a timestamp [of contact] and share this with all Suite users"):
  //   data          the full scouting snapshot (rcClean - the same fields as the Recruitment list) when a leader's
  //                 Suite sends one; dropped again for the oldest non-fitting rows past RC_POOL_DATA_MAX (the row,
  //                 its id and level stay)
  //   contacted, contacted_by   when a leader last messaged the player (any leader's Suite, or "contacted" on the list)
  // 0.2.10: dnc = "don't contact" - the player was declined, joined or removed on the leaders' Recruitment list
  // (user: "Shared don't-contact list: anyone marked declined or removed on the Hub list is hidden from every
  // leader's pool"). Set / cleared by rcLeaderRoute + a manual re-send (rcScriptRoute).
  // (Dec 28 2026) dnc_by / dnc_at: who put the player on (or took them off) the don't-contact list and when - shown in
  // Recruitment → Player list → 🙈 Hidden (null on rows marked before this: declined / joined / removed on the list)
  for (const c of ["data TEXT", "contacted INTEGER", "contacted_by TEXT", "dnc INTEGER", "dnc_by TEXT", "dnc_at INTEGER"])
    await DB.prepare(`ALTER TABLE rc_pool ADD COLUMN ${c}`).run().catch(() => {});      // already there
  await DB.prepare("CREATE INDEX IF NOT EXISTS rc_pool_cont ON rc_pool (contacted)").run().catch(() => {});
  // (Nov 17 2026, D1 ROW READS - see RC_COUNT_MS) the don't-contact list is read through its own small index
  // instead of scanning the whole pool
  await DB.prepare("CREATE INDEX IF NOT EXISTS rc_pool_dnc ON rc_pool (dnc) WHERE dnc = 1").run().catch(() => {});
  rcPoolReady = true;
}
const RC_POOL_DATA_MAX = 40000;        // rows that also keep the full scouting snapshot (~1 KB each) - oldest non-fits drop it first
// a pool row for the Suite: data parsed (null when the row was compacted / never had one)
// 🔎 (Dec 28 2026) Recruitment → Player list checks: 7 days fresh (user: "Checks stay fresh for 7 days"); the Suite's
// "reuse another leader's check" window (RS_SHARED_FRESH) is the same 7 days
const RC_CHECK_FRESH_MS = 7 * 864e5;
// what the Player list shows of a pool row: score, verdict, battle stats, the check list and who / when
function rcCheckView(r, names) {
  let d = null; if (r.data) { try { d = JSON.parse(r.data); } catch (e) {} }
  const by = Number(r.by) || null, at = Number(r.checked) || null;
  return {at, by, by_name: by ? (names.get(by) || "#" + by) : null, fresh: !!at && Date.now() - at < RC_CHECK_FRESH_MS,
    pct: r.pct == null ? null : Number(r.pct), verdict: r.verdict || "", state: r.state || "", la: r.la == null ? null : Number(r.la),
    fac: r.fac == null ? null : Number(r.fac), bs: r.bs == null ? null : Number(r.bs), contacted: r.contacted ? Number(r.contacted) : null,
    contacted_by: r.contacted_by || null, data: d ? {bsHuman: d.bsHuman || "", ff: d.ff, rwHits: d.rwHits, xpd: d.xpd, streak: d.streak, respect: d.respect,
      attacksWon: d.attacksWon, refills: d.refills, lifeAvgSec: d.lifeAvgSec, age: d.age, factionName: d.factionName || "", enemies: d.enemies,
      fit: d.fit || null, ver: d.ver || ""} : null};
}
// leader / member id -> name (for "checked by"), from the member list - empty when it can't be read
async function rcNames(env) {
  try { const m = await currentMembers(env, null); return new Map([...(m || new Map()).values()].map(x => [Number(x.id), String(x.name || "")])); }
  catch (e) { return new Map(); }
}
function rcPoolRow(r) { let d = null; if (r.data) { try { d = JSON.parse(r.data); } catch (e) {} } return Object.assign({}, r, {data: d}); }
// 🗃 MERGE check results into rc_pool (op rcpool "merge" from a leader's Suite, and since Dec 28 2026 the Hub's own
// recruit checks): upsert keeping whichever side was checked LAST; contacted keeps the latest; data kept when the newer
// side has none. list = [{pid, name, level, fac, la, state, bs, pct, verdict, checked (ms), contacted (ms), data?}]
async function rcPoolMerge(env, DB, list, who, now) {
  const n = v => (v == null || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);
  const VERD = ["fit", "near", "fail", "excl", ""];
  await rcPoolRoom(DB, list.length, env);
  const NEW = "COALESCE(excluded.checked, 0) > COALESCE(rc_pool.checked, 0)";
  const pick = c => `${c} = CASE WHEN ${NEW} THEN excluded.${c} ELSE rc_pool.${c} END`;
  const sql = "INSERT INTO rc_pool (pid, name, level, fac, la, state, bs, pct, verdict, checked, by, added, data, contacted, contacted_by) " +
    "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (pid) DO UPDATE SET " +
    "name = CASE WHEN excluded.name <> '' THEN excluded.name ELSE rc_pool.name END, " +
    `level = CASE WHEN ${NEW} THEN COALESCE(excluded.level, rc_pool.level) ELSE COALESCE(rc_pool.level, excluded.level) END, ` +
    ["fac", "la", "state", "pct", "verdict", "by"].map(pick).join(", ") + ", " +
    `bs = CASE WHEN ${NEW} THEN COALESCE(excluded.bs, rc_pool.bs) ELSE COALESCE(rc_pool.bs, excluded.bs) END, ` +
    `data = CASE WHEN ${NEW} THEN COALESCE(excluded.data, rc_pool.data) ELSE COALESCE(rc_pool.data, excluded.data) END, ` +
    "checked = NULLIF(MAX(COALESCE(excluded.checked, 0), COALESCE(rc_pool.checked, 0)), 0), " +
    "contacted_by = CASE WHEN COALESCE(excluded.contacted, 0) > COALESCE(rc_pool.contacted, 0) THEN excluded.contacted_by ELSE rc_pool.contacted_by END, " +
    "contacted = NULLIF(MAX(COALESCE(excluded.contacted, 0), COALESCE(rc_pool.contacted, 0)), 0)";
  const ops = list.map(x => {
    const chk = n(x.checked) ? Math.min(now, n(x.checked)) : null, ct = n(x.contacted) ? Math.min(now, n(x.contacted)) : null;
    const data = x.data && typeof x.data === "object" ? JSON.stringify(rcClean(x.data)) : null;
    return DB.prepare(sql).bind(Number(x.pid), String(x.name || "").slice(0, 40), n(x.level), chk ? n(x.fac) : null, chk ? n(x.la) : null,
      chk ? String(x.state || "").slice(0, 20) : null, n(x.bs), chk ? n(x.pct) : null, chk && VERD.includes(x.verdict) ? x.verdict : "",
      chk, who.id, now, data, ct, ct ? String(who.name || "").slice(0, 40) : null);
  });
  for (let i = 0; i < ops.length; i += 100) await DB.batch(ops.slice(i, i + 100));
  await rcPoolTrimData(DB, env);
  await DB.prepare("DELETE FROM oc_snap WHERE env = 'hub' AND ds = 'rc:stats'").run().catch(() => {});   // the totals changed
  return ops.length;
}
// make room for n new rows: never-checked rows with no level go first, then the oldest never-checked; checked rows,
// contacted rows and their id + level are only removed when nothing else is left (they never are in practice at 500k)
// D1 ROW READS (Nov 17 2026 - the free plan's daily allowance ran out and every Hub page answered 500; the day's top
// readers were these pool counts, run on every merge from a leader's Suite: COUNT(*) reads every row of the pool):
// the two counts are now taken ONCE per RC_COUNT_MS (one scan, kept in oc_snap hub 'rc:count' = {total, detailed}) and
// the room / trim work only runs when the pool is within RC_NEAR of a cap - it's nowhere near in practice.
const RC_COUNT_MS = 6 * 3600e3, RC_STATS_MS = 10 * 60e3, RC_NEAR = 0.8;
async function rcPoolCounts(DB, env, fresh) {
  const now = Date.now(), m = env && !fresh ? await ocSnapGet(env, "hub", "rc:count").catch(() => null) : null;
  if (m && m.data && now - m.as_of < RC_COUNT_MS) return m.data;
  const r = await DB.prepare("SELECT COUNT(*) AS total, SUM(data IS NOT NULL) AS detailed FROM rc_pool").first();
  const c = {total: Number((r && r.total) || 0), detailed: Number((r && r.detailed) || 0)};
  if (env) await ocSnapPut(env, "hub", "rc:count", now, JSON.stringify(c), "hub").run().catch(() => {});
  return c;
}
async function rcPoolRoom(DB, n, env) {
  let c = await rcPoolCounts(DB, env);
  if (c.total + n < RC_POOL_MAX * RC_NEAR) return;                 // plenty of room - no exact count needed
  c = await rcPoolCounts(DB, env, true);
  let over = c.total + n - RC_POOL_MAX;
  if (over <= 0) return;
  // (Dec 28 2026) rows on the don't-contact list are never deleted to make room - user: hidden players must stay hidden
  // "even after later updates to the list"
  for (const w of ["checked IS NULL AND contacted IS NULL AND level IS NULL AND (dnc IS NULL OR dnc = 0)",
                   "checked IS NULL AND contacted IS NULL AND (dnc IS NULL OR dnc = 0)"]) {
    const r = await DB.prepare(`DELETE FROM rc_pool WHERE pid IN (SELECT pid FROM rc_pool WHERE ${w} ORDER BY added LIMIT ?)`).bind(over).run();
    over -= Number((r && r.meta && r.meta.changes) || 0); if (over <= 0) return;
  }
}
// keep at most RC_POOL_DATA_MAX full snapshots: the oldest-checked non-fits lose theirs first (the row stays)
async function rcPoolTrimData(DB, env) {
  let c = await rcPoolCounts(DB, env);
  if (c.detailed + 500 < RC_POOL_DATA_MAX * RC_NEAR) return;       // (+500: the merge that just ran)
  c = await rcPoolCounts(DB, env, true);
  const over = c.detailed - RC_POOL_DATA_MAX;
  if (over > 0) await DB.prepare("UPDATE rc_pool SET data = NULL WHERE pid IN (SELECT pid FROM rc_pool WHERE data IS NOT NULL " +
    "ORDER BY (verdict IN ('fit', 'near')), checked LIMIT ?)").bind(over).run();
}
const RC_PURGE_MS = 180 * 864e5;         // removed recruits are deleted for good after 180 days

// Only the fields the Recruitment page shows, with sane types and lengths - nothing else from the client is stored.
function rcClean(d) {
  d = d && typeof d === "object" ? d : {};
  const n = v => (v == null || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);
  const s = (v, max) => v == null ? "" : String(v).slice(0, max);
  const arr = (a, len) => Array.isArray(a) ? a.slice(0, len).map(n) : [];
  const a = d.activity && typeof d.activity === "object" ? d.activity : null;
  const f = d.fit && typeof d.fit === "object" ? d.fit : {};
  const STATES = ["pass", "near", "fail", "unknown"];
  return {
    level: n(d.level), age: n(d.age), factionId: n(d.factionId), factionName: s(d.factionName, 60),
    lastActionTs: n(d.lastActionTs), rwHits: n(d.rwHits), xan: n(d.xan), refills: n(d.refills), attacksWon: n(d.attacksWon),
    streak: n(d.streak), bestStreak: n(d.bestStreak), lifeAvgSec: n(d.lifeAvgSec),
    // (Suite 0.2.9: the detail shown on the Hub list / pool) respect for factions, friends / enemies, Xanax per day
    respect: n(d.respect), friends: n(d.friends), enemies: n(d.enemies), xpd: n(d.xpd),
    bs: n(d.bs), bsHuman: s(d.bsHuman, 20), ff: n(d.ff),
    activity: a ? {daily: arr(a.daily, 7), weekly: arr(a.weekly, 4), activeDays: n(a.activeDays), sampled: n(a.sampled),
                   avgSec: n(a.avgSec), longestIdle: n(a.longestIdle), weakWeeks: n(a.weakWeeks), at: n(a.at)} : null,
    fit: {pass: n(f.pass), total: n(f.total), pct: n(f.pct),
          checks: (Array.isArray(f.checks) ? f.checks : []).slice(0, 12).map(c => ({
            key: s(c && c.key, 12), label: s(c && c.label, 20), value: s(c && c.value, 40),
            state: STATES.includes(c && c.state) ? c.state : "unknown"}))},
    checkedAt: n(d.checkedAt), ver: s(d.ver, 12),
  };
}

async function rcScriptRoute(env, req, p) {
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: OC_CORS});
  if (p !== "/rc/push") return ocErr(404, "not found");
  if (req.method !== "POST") return ocErr(405, "method not allowed");
  if (!env.OC_DB) return ocErr(503, "Hub storage isn't set up yet");
  let b; try { b = await req.json(); } catch (e) { return ocErr(400, "body must be JSON"); }
  if (!b || typeof b !== "object") return ocErr(400, "body must be JSON");
  const pid = Number(b.pid);
  if (!Number.isInteger(pid) || pid <= 0) return ocErr(400, "pid must be your Torn player id");
  if (String(b.faction) !== String(env.FACTION_ID)) return ocErr(403, "Heart Breakers members only");
  // leader rights from the Hub's own member list - never from the client
  const members = await currentMembers(env).catch(() => null);
  if (!members) return ocErr(503, "the member list isn't available right now - try again shortly");
  const me = members.get(pid) || members.get(String(pid));
  if (!me) return ocErr(403, "not on the Heart Breakers member list");
  if (!isLeader(env, me.position)) return ocErr(403, "only leaders can send recruits to the Hub");
  const list = Array.isArray(b.recruits) ? b.recruits : [];
  if (list.length > RC_MAX_PUSH) return ocErr(400, `send at most ${RC_MAX_PUSH} recruits at a time`);
  const now = Date.now(), by = `${me.name} [${pid}]`;
  await env.OC_DB.prepare("DELETE FROM rc_recruit WHERE removed_at IS NOT NULL AND removed_at < ?").bind(now - RC_PURGE_MS).run().catch(() => {});
  const items = [];
  const seen = new Set();
  for (const r of list) {
    const rid = Number(r && r.pid);
    if (!Number.isInteger(rid) || rid <= 0 || seen.has(rid)) continue;
    seen.add(rid);
    items.push({pid: rid, name: String((r && r.name) || "").slice(0, 40), data: JSON.stringify(rcClean(r && r.data)), manual: !!(r && r.manual)});
  }
  if (!items.length) return ocJson({ok: true, added: 0, updated: 0, removed: [], full: 0});
  const {results} = await env.OC_DB.prepare(`SELECT pid, removed_at FROM rc_recruit WHERE pid IN (${items.map(() => "?").join(",")})`)
    .bind(...items.map(x => x.pid)).all();
  const have = new Map((results || []).map(r => [Number(r.pid), r]));
  const cnt = await env.OC_DB.prepare("SELECT COUNT(*) AS n FROM rc_recruit").first();
  let room = RC_MAX_ROWS - Number((cnt && cnt.n) || 0);
  const ops = [], removed = [], undnc = [];
  let added = 0, updated = 0, full = 0;
  for (const x of items) {
    const cur = have.get(x.pid);
    if (cur && cur.removed_at != null && !x.manual) { removed.push(x.pid); continue; }   // a leader removed it
    if (!cur) {
      if (room <= 0) { full++; continue; }
      room--; added++;
      ops.push(env.OC_DB.prepare("INSERT INTO rc_recruit (pid, name, data, sent_by, first_sent, updated, status) VALUES (?, ?, json(?), ?, ?, ?, 'new')")
        .bind(x.pid, x.name, x.data, by, now, now));
    } else if (cur.removed_at != null) {                    // manual re-send of a removed recruit: back as new
      updated++;
      undnc.push(x.pid);                                    // (0.2.10) off the don't-contact list (after the batch)
      ops.push(env.OC_DB.prepare("UPDATE rc_recruit SET name = ?, data = json(?), sent_by = ?, updated = ?, removed_at = NULL, removed_by = NULL, " +
        "status = 'new', status_by = ?, status_at = ?, claim_pid = NULL, claim_name = NULL, claim_at = NULL WHERE pid = ?")
        .bind(x.name, x.data, by, now, by, now, x.pid));
    } else {                                                // scouting data only - claim / status / note untouched
      updated++;
      ops.push(env.OC_DB.prepare("UPDATE rc_recruit SET name = ?, data = json(?), sent_by = ?, updated = ? WHERE pid = ?")
        .bind(x.name, x.data, by, now, x.pid));
    }
  }
  if (ops.length) await env.OC_DB.batch(ops);
  for (const p of undnc) await env.OC_DB.prepare("UPDATE rc_pool SET dnc = 0 WHERE pid = ?").bind(p).run().catch(() => {});   // pool may not exist yet
  // SPACE (0.2.9, user: "If it needs to dump information to save more entries and preserve space, do so while keeping at
  // minimum the user ID and level"): past RC_FULL_MAX full snapshots, the oldest rows (removed / joined / declined first,
  // then by last update; claimed ones last) are cut down to {level, compact: true}. Name, status, claim and notes stay.
  try {
    const c = await env.OC_DB.prepare("SELECT COUNT(*) AS c FROM rc_recruit WHERE json_extract(data, '$.compact') IS NULL").first();
    const over = Number((c && c.c) || 0) - RC_FULL_MAX;
    if (over > 0) await env.OC_DB.prepare("UPDATE rc_recruit SET data = json_object('level', json_extract(data, '$.level'), 'compact', 1) " +
      "WHERE pid IN (SELECT pid FROM rc_recruit WHERE json_extract(data, '$.compact') IS NULL ORDER BY (removed_at IS NULL), " +
      "(status IN ('new', 'contacted')), (claim_pid IS NOT NULL), updated LIMIT ?)").bind(over).run();
  } catch (e) { /* compaction is best effort */ }
  return ocJson({ok: true, added, updated, removed, full});
}

async function rcLeaderRoute(env, req, who, sub) {
  const H = {headers: {"Cache-Control": "no-store"}};
  const bad = (error, status) => Response.json({ok: false, error}, {status: status || 400});
  if (!env.OC_DB) return bad("Hub storage isn't set up yet", 503);
  if (req.method === "GET" && sub === "list.json") {
    let rows = [];
    try {
      rows = (await env.OC_DB.prepare("SELECT pid, name, data, sent_by, first_sent, updated, status, status_by, status_at, " +
        "claim_pid, claim_name, claim_at, note, note_by, note_at FROM rc_recruit WHERE removed_at IS NULL ORDER BY updated DESC LIMIT ?")
        .bind(RC_MAX_ROWS).all()).results || [];
    } catch (e) { rows = []; }                                // table not there yet (first deploy)
    const recruits = rows.map(r => { let d = {}; try { d = JSON.parse(r.data); } catch (e) {} return Object.assign({}, r, {data: d}); });
    return Response.json({ok: true, recruits, me: {id: who.id, name: who.name}}, H);
  }
  // 🗂 PLAYER LIST (Dec 28 2026). User: "Can I use the same user/snapshot data from the Company Console Script HUB as the
  // recruitment tool database? I don't want to re-pull this data if I can use the already-saved data. This only needs
  // to be available on the HUB." Chose the private link between the two Hubs; filters: no faction, level range,
  // account age range, donator ("we can add more later"); no extra snapshot columns kept.
  // The Company Director Hub (tcd-hub, same Cloudflare account) already pulls Torn's daily v2 user/snapshot (every
  // active player) and keeps it in its own database (recruit_pool). This Worker reads it over the service binding TCD
  // (wrangler.toml [[services]], entrypoint FactionRecruits) - a Worker-to-Worker call with no public address, so the
  // Company Hub's other data (its users' keys included) is never reachable from here. NO Torn call is made by either Hub
  // for this page - it's the file the Company Hub saved anyway.
  // GET rc/players.json?nf=1&lmin=&lmax=&amin=&amax=&don=1&sort=level|age|name&dir=asc|desc&offset=
  //   -> {ok, day, pool, total, rows: [{id, name, level, signed_up, faction, donator, company, spouse}], offset}
  // Our own members are always left out, and so is the shared don't-contact list (rc_pool.dnc - user, Suite 0.2.10:
  // "anyone marked declined or removed on the Hub list is hidden from every leader's pool").
  if (req.method === "GET" && sub === "players.json") {
    if (!env.TCD) return bad("The link to the Company Director Hub isn't set up yet.", 503);
    const q = new URL(req.url).searchParams, num = (k, lo, hi) => { const v = q.get(k); if (v == null || v === "") return null;
      const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null; };
    let skip = [];
    try {
      // (Dec 28 2026) up to 20000 hidden / don't-contact players (FactionRecruits.players takes as many) - raised from 5000
      // so hidden players stay hidden as the list grows
      skip = ((await env.OC_DB.prepare("SELECT pid FROM rc_pool WHERE dnc = 1 LIMIT 20000").all()).results || []).map(r => Number(r.pid));
    } catch (e) { skip = []; }                                // no shared pool table yet
    const f = {noFaction: q.get("nf") === "1", donator: q.get("don") === "1", exceptFaction: Number(env.FACTION_ID) || 0,
      levelMin: num("lmin", 1, 100), levelMax: num("lmax", 1, 100), ageMinDays: num("amin", 0, 100000), ageMaxDays: num("amax", 0, 100000),
      sort: ["level", "age", "name"].includes(q.get("sort")) ? q.get("sort") : "level", dir: q.get("dir") === "asc" ? "asc" : "desc",
      offset: num("offset", 0, 1e6) || 0, limit: 50, skip};
    let out;
    try {
      // API: Heart Breakers Hub - Recruitment player list: Company Director Hub's saved Torn user/snapshot (no Torn call)
      out = await env.TCD.players(f);
    } catch (e) { return bad("Couldn't read the Company Director Hub's player list.", 502); }
    // 🔎 (Dec 28 2026) each player's saved check from the shared pool (rc_pool - Hub checks and leaders' Suite checks
    // alike): one read for the page. fresh = checked within RC_CHECK_FRESH_MS (7 days); older checks still show, marked old.
    const rows = out.rows || [], pids = rows.map(r => Number(r.id)).filter(Boolean);
    if (pids.length) {
      try {
        await rcPoolEnsure(env.OC_DB);
        const {results} = await env.OC_DB.prepare(`SELECT pid, level, fac, la, state, bs, pct, verdict, checked, by, data, contacted, contacted_by FROM rc_pool ` +
          `WHERE pid IN (${pids.map(() => "?").join(",")})`).bind(...pids).all();
        const byPid = new Map((results || []).map(r => [Number(r.pid), r])), names = await rcNames(env);
        rows.forEach(r => { const c = byPid.get(Number(r.id)); if (c) r.chk = rcCheckView(c, names); });
      } catch (e) { /* no pool yet - rows go out without checks */ }
    }
    return Response.json(Object.assign({ok: true, fresh_days: RC_CHECK_FRESH_MS / 864e5}, out), H);
  }
  // 🙈 HIDE / UNHIDE (Dec 28 2026). User: "Add the ability to hide/ignore players from the list. This should be retained
  // and continue to apply even after later updates to the list." Chose: hidden for EVERY leader, and on the existing
  // shared don't-contact list (rc_pool.dnc) - so the Suite's Recruit tab and pool skip them too (op rcpool "dnc").
  // Kept for good: a hide inserts a bare pool row when the player has none; rows with dnc = 1 are never deleted to make
  // room (rcPoolRoom) nor by a Suite "forget"; the daily player files never touch rc_pool; a Suite merge leaves dnc as
  // it is. Only Unhide here, a Shared-recruits status back to new / contacted, or a manual re-send from the Suite clear it.
  // POST rc/hide (X-HB-Save: 1) {id, name, level, hide: true | false} -> {ok}
  // GET  rc/hidden.json -> {ok, total, rows: [{pid, name, level, by, at}]} (newest first, 500 at most)
  if (req.method === "POST" && sub === "hide") {
    if (req.headers.get("X-HB-Save") !== "1") return bad("Missing header");
    let b; try { b = await req.json(); } catch (e) { return bad("bad request"); }
    const pid = Number(b && b.id), now = Date.now(), DB = env.OC_DB, hide = b.hide !== false;
    if (!Number.isInteger(pid) || pid <= 0) return bad("Which player?");
    await rcPoolEnsure(DB);
    const by = `${hide ? "hidden" : "unhidden"} by ${who.name}`.slice(0, 60);
    if (hide) {
      await rcPoolRoom(DB, 1, env);
      const lv = Number(b.level), nm = String(b.name || "").slice(0, 40);
      await DB.prepare("INSERT INTO rc_pool (pid, name, level, added, dnc, dnc_by, dnc_at) VALUES (?, ?, ?, ?, 1, ?, ?) " +
        "ON CONFLICT (pid) DO UPDATE SET dnc = 1, dnc_by = excluded.dnc_by, dnc_at = excluded.dnc_at, " +
        "name = COALESCE(NULLIF(rc_pool.name, ''), excluded.name), level = COALESCE(rc_pool.level, excluded.level)")
        .bind(pid, nm || null, Number.isInteger(lv) && lv > 0 ? lv : null, now, by, now).run();
    } else {
      await DB.prepare("UPDATE rc_pool SET dnc = 0, dnc_by = ?, dnc_at = ? WHERE pid = ?").bind(by, now, pid).run();
    }
    return Response.json({ok: true}, H);
  }
  if (req.method === "GET" && sub === "hidden.json") {
    const DB = env.OC_DB;
    await rcPoolEnsure(DB);
    const [cnt, list] = await Promise.all([DB.prepare("SELECT COUNT(*) AS n FROM rc_pool WHERE dnc = 1").first(),
      DB.prepare("SELECT pid, name, level, dnc_by, dnc_at FROM rc_pool WHERE dnc = 1 ORDER BY COALESCE(dnc_at, 0) DESC, pid LIMIT 500").all()]);
    return Response.json({ok: true, total: Number((cnt && cnt.n) || 0), rows: (list.results || []).map(r => ({pid: Number(r.pid), name: r.name || "",
      level: r.level == null ? null : Number(r.level), by: r.dnc_by || "", at: r.dnc_at == null ? null : Number(r.dnc_at)}))}, H);
  }
  // 🔎 CHECK A PLAYER (Dec 28 2026) - Recruitment → Player list → Check / Check this page. User: "If a leader searches in
  // the HUB, use their keys for the info" + "Checks stay fresh for 7 days" + "3. Same" (the Suite's stats and score).
  // POST rc/check (X-HB-Save: 1) {id, ff: {bs, bsHuman, ff} | null, has_ff, force}
  //   - a check of this player from the last 7 days (any leader, Hub or Suite) is returned as it is - no Torn call -
  //     unless force (the page's ↻ Re-check)
  //   - otherwise ONE Torn call with THIS LEADER'S stored Hub key (encrypted, data/optin.json - leaders agreed to the
  //     leaders' terms TOS_LV for this): v1 user/<id>?selections=profile,personalstats, the same call as the Suite's
  //     Recruit Scout quick check
  //   - battle stats: ff from the leader's own FFScouter key - the page asks ffscouter.com from the browser with the key
  //     kept on that device (My data & sharing); it never comes to the Hub. Without one, an earlier estimate in the pool
  //     is kept.
  //   - scored with the leaders' shared criteria (rc_settings, the Suite's ⚙ Criteria) by gate/rc_score.js and merged
  //     into rc_pool exactly like a Suite check (rcPoolMerge), so the Suite reuses it too.
  // -> {ok, torn: true when Torn was asked, chk: {...}} | {ok: false, error, terms?: true, rate?: true}
  if (req.method === "POST" && sub === "check") {
    if (req.headers.get("X-HB-Save") !== "1") return bad("Missing header");
    let b; try { b = await req.json(); } catch (e) { return bad("bad request"); }
    const pid = Number(b && b.id);
    if (!Number.isInteger(pid) || pid <= 0) return bad("Which player?");
    const DB = env.OC_DB, now = Date.now();
    await rcPoolEnsure(DB);
    const cur = await DB.prepare("SELECT * FROM rc_pool WHERE pid = ?").bind(pid).first();
    if (cur && !b.force && Number(cur.checked) > now - RC_CHECK_FRESH_MS && cur.data)
      return Response.json({ok: true, torn: false, chk: rcCheckView(cur, await rcNames(env))}, H);
    let e;
    try { const {data} = await readOptin(env, false); e = data.members[String(Number(who.id))]; }
    catch (x) { return bad("The Hub couldn't read your key just now - try again in a minute.", 503); }
    if (!e || !e.k) return bad("No key stored on the Hub - sign in again with a Limited API key (it's stored when you sign in).");
    if (!tosOk(e.tos, TOS_LV)) return Response.json({ok: false, terms: true, error: "Agree to the updated key terms first - reload this page."}, {status: 403});
    let key; try { key = await openKey(env, e.k); } catch (x) { return bad("Your stored key couldn't be opened - sign in again."); }
    let d;
    try {
      // API: Heart Breakers Hub - Recruitment check: a recruit's profile + personal stats with the leader's own stored key (1 call)
      d = await (await fetch(`https://api.torn.com/user/${pid}?selections=profile,personalstats&key=${encodeURIComponent(key)}&comment=${encodeURIComponent(API_COMMENT)}`)).json();
    } catch (x) { return bad("Couldn't reach Torn just now - try again in a minute.", 502); }
    if (d && d.error) {
      const code = Number(d.error.code);
      if (code === 5) return Response.json({ok: false, rate: true, error: "Torn's rate limit for your key - wait a minute."}, {status: 429});
      return bad(`Torn said: ${d.error.error || "error " + code}`, code === 6 ? 404 : 400);
    }
    const c = {quick: rcQuick(d, now), ff: null};
    const f0 = b.ff && typeof b.ff === "object" ? b.ff : null;
    if (f0) c.ff = {bs: f0.bs == null || !Number.isFinite(Number(f0.bs)) ? null : Number(f0.bs), bsHuman: String(f0.bsHuman || "").slice(0, 20),
      ff: f0.ff == null || !Number.isFinite(Number(f0.ff)) ? null : Number(f0.ff), at: now};
    else if (cur && cur.data) {                      // no FFScouter key on this device: keep the pool's earlier estimate
      let od = null; try { od = JSON.parse(cur.data); } catch (x) {}
      if (od && (od.bs != null || od.bsHuman)) c.ff = {bs: od.bs == null ? null : Number(od.bs), bsHuman: od.bsHuman || "", ff: od.ff == null ? null : Number(od.ff), at: Number(od.checkedAt) || now};
    }
    let crit = null;
    try { const st = await DB.prepare("SELECT data FROM rc_settings WHERE id = 1").first(); crit = st ? (JSON.parse(st.data) || {}).crit : null; } catch (x) { crit = null; }
    const cr = rcCrit(crit), fit = rcFit(c, cr, !!b.has_ff), q = c.quick;
    await rcPoolMerge(env, DB, [{pid, name: q.name, level: q.level, fac: q.factionId, la: q.lastActionTs, state: q.state,
      bs: c.ff && c.ff.bs != null ? Math.round(c.ff.bs) : null, pct: rcPct(fit), verdict: rcVerdict(c, fit, cr), checked: now, contacted: null,
      data: rcData(c, fit, "Hub")}], who, now);
    const row = await DB.prepare("SELECT * FROM rc_pool WHERE pid = ?").bind(pid).first();
    return Response.json({ok: true, torn: true, chk: rcCheckView(row, await rcNames(env))}, H);
  }
  if (req.method === "POST" && sub === "update") {
    // a custom header can't be sent cross-site without CORS approval -> blocks other sites posting with the cookie
    if (req.headers.get("X-HB-Save") !== "1") return bad("Missing header");
    let b; try { b = await req.json(); } catch (e) { return bad("bad request"); }
    const pid = Number(b && b.pid);
    if (!Number.isInteger(pid) || pid <= 0) return bad("Which recruit?");
    const now = Date.now(), by = `${who.name} [${who.id}]`;
    let st;
    switch (b.action) {
      case "claim":
        st = env.OC_DB.prepare("UPDATE rc_recruit SET claim_pid = ?, claim_name = ?, claim_at = ? WHERE pid = ? AND removed_at IS NULL")
          .bind(Number(who.id), String(who.name || ""), now, pid); break;
      case "unclaim":
        st = env.OC_DB.prepare("UPDATE rc_recruit SET claim_pid = NULL, claim_name = NULL, claim_at = NULL WHERE pid = ? AND removed_at IS NULL").bind(pid); break;
      case "status":
        if (!RC_STATUS.includes(b.status)) return bad("Status must be new, contacted, joined or declined.");
        st = env.OC_DB.prepare("UPDATE rc_recruit SET status = ?, status_by = ?, status_at = ? WHERE pid = ? AND removed_at IS NULL")
          .bind(b.status, by, now, pid);
        // (Suite 0.2.9) "contacted" here = contacted in the shared recruit pool too (if the pool exists yet)
        if (b.status === "contacted") await env.OC_DB.prepare("UPDATE rc_pool SET contacted = ?, contacted_by = ? WHERE pid = ?")
          .bind(now, String(who.name || "").slice(0, 40), pid).run().catch(() => {});
        // (Suite 0.2.10) declined / joined = on the shared don't-contact list; new / contacted = off it again
        await env.OC_DB.prepare("UPDATE rc_pool SET dnc = ?, dnc_by = ?, dnc_at = ? WHERE pid = ?")
          .bind(["declined", "joined"].includes(b.status) ? 1 : 0, `${b.status} by ${who.name}`.slice(0, 60), now, pid).run().catch(() => {});
        break;
      case "note": {
        const note = String(b.note == null ? "" : b.note).replace(/\r\n?/g, "\n").trim();
        if (note.length > RC_NOTE_MAX) return bad(`Notes can be at most ${RC_NOTE_MAX} characters.`);
        st = env.OC_DB.prepare("UPDATE rc_recruit SET note = ?, note_by = ?, note_at = ? WHERE pid = ? AND removed_at IS NULL")
          .bind(note, note ? by : null, note ? now : null, pid); break;
      }
      case "remove":
        st = env.OC_DB.prepare("UPDATE rc_recruit SET removed_at = ?, removed_by = ? WHERE pid = ? AND removed_at IS NULL").bind(now, by, pid);
        await env.OC_DB.prepare("UPDATE rc_pool SET dnc = 1, dnc_by = ?, dnc_at = ? WHERE pid = ?").bind(`removed by ${who.name}`.slice(0, 60), now, pid)
          .run().catch(() => {});   // (0.2.10) don't-contact
        break;
      default:
        return bad("Unknown action.");
    }
    const r = await st.run();
    if (!(r && r.meta && r.meta.changes)) return bad("That recruit isn't on the list any more.", 404);
    return Response.json({ok: true}, H);
  }
  return bad("not allowed", 405);
}

// ======================================================================================================
// CHAIN WATCHING SCHEDULE (Nov 2026, user; contract §10). Members Hub page chainwatch-schedule.html.
//   GET    /m/cw/schedule.json -> {now, slot_s 1800, ahead_s 48 h, shifts: [...] (now -> 48 h), me: {pid, name, leader, mine, stats}}
//   POST   /m/cw/schedule {start (epoch s, on :00/:30), minutes 30-360 (or hours 0.5-6), role primary|backup|backup2}
//   GET    /m/cw/live.json -> the room's live board (chain, turn, bonus, runway, queue)
//   DELETE /m/cw/schedule?id=  (your own; leaders: anyone's)
// Rules: 30-minute slots (TCT), 30 min - 6 h; up to 48 hours ahead; each role once per slot; up to 2 shifts per member, never two roles in the same slot.
// The energy check (cwEnergyCover) uses the member's last Chain Watch script report, else their war-readiness reading
// (opt-in) - stored with the shift as est_hits / need_hits. No Torn call here.
// ======================================================================================================
// Rules live in chainroom.js (cwShiftAdd / cwShiftDelete) - shared with the script's WebSocket shift_* messages.
async function cwMyStats(env, pid) {
  let st = null;
  try { if (env.CHAINROOM) st = (await (await cwStub(env).fetch(`https://do/laststats?pid=${pid}`)).json()).stats || null; } catch (e) {}
  return cwStatsFor(env, pid, st);
}
// GET /m/cw/live.json (signed-in members): the room's live board for the schedule page - chain count / timer /
// cooldown, who's up, bonus, runway and the queue. No Torn call (the room's own reading); polled every 30 s.
// RIGHT NOW (Nov 12 2026, user: "the Hub already reads wars and the chain" - no key on the homepage any more):
//   GET /m/now.json -> {ok, as_of (s), war: {kind ongoing|upcoming, opponent, start, end, our, their} | null,
//                       chain: {current, max, timeout_at, cooldown_at, as_of} | null}   (times in epoch seconds)
//   war   = the Hub's 3-minute read (faction?selections=chain,wars, ocFeedPull)
//   chain = the Chain Watch room's live board when it has a fresh reading (it's fed by members' scripts every few
//           seconds during a chain), else the Hub's 3-minute read (Torn's `end` = the exact expiry)
// LIVE MEMO (Nov 13 2026, user: chain watch on the Hub should update within 5-10 s). The Hub pages now poll every
// 5 s; the answers below are the same for every member, so each Worker instance reuses its last one for LIVE_MEMO_MS
// instead of asking the Chain Watch room (a billed Durable Object request) again. (workers.dev has no edge cache.)
// Worst-case delay = page poll (5 s) + memo (3 s); the room itself takes a new hit from a focused script at once.
const LIVE_MEMO_MS = 3000, LIVE_MEMO = {};
async function liveMemo(key, fn) {
  const m = LIVE_MEMO[key], now = Date.now();
  if (m && now - m.at < LIVE_MEMO_MS) return m.p;
  const p = fn(); LIVE_MEMO[key] = {at: now, p};
  try { return await p; } catch (e) { delete LIVE_MEMO[key]; throw e; }
}
async function hubNow(env) {
  return Response.json(await liveMemo("now", () => hubNowData(env)), {headers: {"Cache-Control": "no-store"}});
}
// =====================================================================
// ⚔ WAR TAB EXTRAS (HB Suite 0.3.38, Dec 8 2026 - the War tab rebuild + Termed war mode). One read for all three
// (oc_snap env 'hub', kept 20 s per Worker instance; the termed op clears it): 
//   'ourrank'  {rank: {name, division, position, level, wins}} - our ranked-war tier, faction/basic every 6 h (1 call)
//   'war:tgt'  {wid, orig} - the war's ORIGINAL required lead: Torn's target, kept while the war is under 24 h old
//              (it starts dropping 1% of the original an hour after that - the Suite's termed / pace maths need it)
//   'termed'   {id, on, wid, outcome, agreed, end, endAt, offOnly, idleMin, noTravel, noHosp, custom, strip, by, at}
// =====================================================================
let WAR_EXTRA = {at: 0, v: null};
async function warExtra(env) {
  if (WAR_EXTRA.v && Date.now() - WAR_EXTRA.at < 20e3) return WAR_EXTRA.v;
  const out = {};
  try {
    const r = await env.OC_DB.prepare("SELECT ds, data FROM oc_snap WHERE env = 'hub' AND ds IN ('ourrank', 'war:tgt', 'termed')").all();
    (r.results || []).forEach(x => { try { out[x.ds] = JSON.parse(x.data); } catch (e) { /* skipped */ } });
  } catch (e) { /* none */ }
  WAR_EXTRA = {at: Date.now(), v: out};
  return out;
}
let OUR_RANK_AT = 0;
async function ourRankUpdate(env, now, ops) {
  if (now - OUR_RANK_AT < 6 * 3600e3) return;
  const cur = await ocSnapGet(env, "hub", "ourrank").catch(() => null);
  if (cur && now - Number(cur.as_of) < 6 * 3600e3) { OUR_RANK_AT = Number(cur.as_of); return; }
  OUR_RANK_AT = now;
  // API: Heart Breakers Hub - War tab: our faction's ranked-war tier / position (1 call every 6 h)
  const d = await ocTorn(env, "faction/basic");
  const R = (d && d.basic && d.basic.rank) || (d && d.rank) || null;
  if (!R) return;
  const rank = {name: String(R.name || ""), division: Number(R.division) || 0, position: Number(R.position) || 0, level: Number(R.level) || 0, wins: Number(R.wins) || 0};
  ops.push(ocSnapPut(env, "hub", "ourrank", now, JSON.stringify({rank}), "hub"));
}
async function warTgtUpdate(env, ranked, now, ops) {
  if (Array.isArray(ranked)) ranked = ranked[0];
  if (!ranked) return;
  const wid = Number(ranked.war_id || ranked.id) || 0, start = Number(ranked.start) || 0, tgt = Number(ranked.target) || 0, nowS = Math.floor(now / 1000);
  if (!wid || !tgt || !start || nowS >= start + 24 * 3600) return;       // only while the target can't have dropped yet
  const X = await warExtra(env), T = X["war:tgt"];
  if (T && Number(T.wid) === wid && Number(T.orig) === tgt) return;
  ops.push(ocSnapPut(env, "hub", "war:tgt", now, JSON.stringify({wid, orig: tgt}), "hub"));
  WAR_EXTRA.at = 0;
}
// ⚖ TERMED WAR MODE (HB Suite 0.3.38, Dec 8 2026, user: "leaders should be able to enable or disable 'Termed War'
// mode" ... "Termed wars need the option to be termed wins, or termed losses." ... "Winning teams score needs to be based
// on the losing team score as well." ... "Members can hide it, but must be hidden every time a termed war is set.").
// op "termed": {do:"get"} -> {ok, termed, wid}; {do:"set", t:{...}} leaders -> saved for the CURRENT ranked war.
// A new id (= the strip shows again for everyone) when it's turned on, or the war changes; edits keep the id.
// Saving pushes a "termed" note so every open Suite re-reads op live "now" at once. Nothing is enforced here -
// the Suite only warns. No Torn call.
const TERMED_ENDS = ["mon06", "mon12", "mon18", "tue00", "tue06"];
async function termedDo(env, ctx, who, b) {
  if (!env.OC_DB) return {ok: false, error: "not set up"};
  const snap = await ocSnapGet(env, "hub", "now").catch(() => null);
  let w = snap && snap.data && snap.data.wars && snap.data.wars.ranked; if (Array.isArray(w)) w = w[0];
  const nowS = Math.floor(Date.now() / 1000), wid = w && !(w.end && w.end <= nowS) ? Number(w.war_id || w.id) || 0 : 0;
  const X = await warExtra(env), cur = X.termed || null;
  if (b.do !== "set") return {ok: true, wid, termed: cur && wid && Number(cur.wid) === wid ? cur : null};
  if (!who.leader) return {ok: false, error: "Leaders only."};
  if (!wid) return {ok: false, error: "There's no ranked war to set terms for."};
  const t = b.t && typeof b.t === "object" ? b.t : {}, now = Date.now();
  const clean = v => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  const on = !!t.on, same = cur && Number(cur.wid) === wid;
  const T = {
    id: same && cur.on && on ? cur.id : now,          // turned on / a new war -> a new id (the strip shows again)
    on, wid, outcome: t.outcome === "loss" ? "loss" : "win",
    agreed: Math.max(0, Math.min(1e6, Math.round(Number(t.agreed) || 0))),
    end: t.end === "finish" ? "finish" : "decay", endAt: TERMED_ENDS.includes(t.endAt) ? t.endAt : "mon12",
    offOnly: t.offOnly !== false, idleMin: Math.max(1, Math.min(240, Math.round(Number(t.idleMin) || 20))),
    noTravel: !!t.noTravel, noHosp: !!t.noHosp, custom: clean(t.custom), strip: t.strip !== false,
    by: `${String(who.name || "").slice(0, 40)} [${Number(who.id)}]`, at: now};
  await ocSnapPut(env, "hub", "termed", now, JSON.stringify(T), "hub").run();
  WAR_EXTRA.at = 0; delete LIVE_MEMO.now;
  busNote(env, ctx, "termed", now);
  return {ok: true, wid, termed: T};
}
async function hubNowData(env) {
  const snap = await ocSnapGet(env, "hub", "now").catch(() => null);
  const d = (snap && snap.data) || {}, t = Date.now() / 1e3, FID = String(env.FACTION_ID || "51384");
  let war = null;
  let w = d.wars && d.wars.ranked; if (Array.isArray(w)) w = w[0];
  if (w && w.factions && !(w.end && w.end <= t)) {
    const F = Array.isArray(w.factions) ? w.factions : Object.entries(w.factions).map(([id, f]) => Object.assign({id}, f));
    const me = F.find(f => String(f.id) === FID) || {}, them = F.find(f => String(f.id) !== FID) || {};
    war = {kind: w.start && w.start <= t ? "ongoing" : "upcoming", opponent: them.name || "?", start: w.start || 0, end: w.end || 0,
           our: me.score || 0, their: them.score || 0,
           // (HB Suite 0.2.64, Nov 16 2026: War tab priority targets) the enemy faction's id - each member's script reads
           // that faction's member list with their OWN key while their War tab is open - and the war's target score
           opponent_id: Number(them.id) || 0, target: Number(w.target) || 0,
           // 📜 (Suite 0.3.15) the war's mode + special rules, with Torn's descriptions
           template: await rwTemplateFor(env, w.template).catch(() => null)};
    // ⚔ (Suite 0.3.38) the war's id + original required lead + the leaders' termed settings for THIS war
    const X = await warExtra(env).catch(() => ({})), wid = Number(w.war_id || w.id) || 0, TG = X["war:tgt"], TM = X.termed;
    war.id = wid;
    war.target_orig = TG && Number(TG.wid) === wid ? Number(TG.orig) || 0 : 0;
    if (TM && TM.on && Number(TM.wid) === wid) war.termed = TM;
  }
  const ours = await warExtra(env).then(X => X.ourrank && X.ourrank.rank || null).catch(() => null);
  const sAt = snap ? Number(snap.as_of) / 1e3 : 0, c = d.chain || null;
  const secs = (v, base) => !v ? 0 : (+v > 1e9 ? +v : base + +v);
  let chain = c ? {current: +c.current || 0, max: +c.max || 0, as_of: sAt,
                   timeout_at: (+c.current > 0 && +c.end > 1e9) ? +c.end : secs(c.timeout, sAt), cooldown_at: secs(c.cooldown, sAt)} : null;
  try {
    if (env.CHAINROOM) {
      const b = await liveMemo("board", async () => (await cwStub(env).fetch("https://do/board")).json());
      const rc = b && b.chain, rAt = rc ? (Number(rc.as_of) > 1e12 ? rc.as_of / 1e3 : Number(rc.as_of) || 0) : 0;
      if (rc && rAt > (chain ? chain.as_of : 0) && t - rAt < 120) {
        const ex = Number(rc.expires_at) || 0, cd = Number(rc.cooldown_until) || 0;
        chain = {current: rc.current || 0, max: rc.max || 0, as_of: rAt, timeout_at: ex > 1e12 ? ex / 1e3 : ex, cooldown_at: cd > 1e12 ? cd / 1e3 : cd,
                 seen_at: Number(rc.seen_at) > 1e12 ? rc.seen_at / 1e3 : rAt};   // last confirmed (s) - Nov 13 2026
      }
    }
  } catch (e) {}
  return {ok: true, as_of: sAt || null, war, chain, ours};
}
// ⚔ WAR LIST FF / ESTIMATES (HB Suite 0.3.41, Dec 9 2026, user: "A + B. The hub will always have an FFScouter key."
// + "We can phase out the EST/IPS estimates from CAT and completely replace them with FFScouter reads."): the Suite's
// war list shows FF + estimated stats on every enemy row. A = the member's own FFScouter key (on their device, exact);
// B = this: what the site build already worked out in db/war_targets.json (generate.py write_war_targets - the Hub's
// FFScouter key, every full / war run during a ranked war): the estimate of every enemy, and the FF each enemy gives
// THIS member (from their shared battle stats, else FFScouter's estimate of them). Only the caller's own FF list is
// sent. {ok, none} with no war; {ok, gen (s), enemy_id, src: "shared" | "ffs" | "none", est: {id: [human, number]},
// ff: {id: FF (uncapped)}}. The file is read at most once a minute per worker.
let WAR_FF_CACHE = null;
// (Dec 14 2026, 🔒 war targets privacy - user: "5. Yes.") the LEADERS' copy has every member's list (the members' copy
// leaves out lists built from battle stats shared with leaders only); read here so each member still gets their own.
// Falls back to the members' copy until the site has built the leaders' one.
async function warTargetsFull(env) {
  const now = Date.now();
  if (!WAR_FF_CACHE || now - WAR_FF_CACHE.at > 60e3) {
    let r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(env.LEADER_DIR)}/db/war_targets.json`));
    if (!r.ok) r = await env.ASSETS.fetch(new Request(`https://assets.local/${await physDir(env.MEMBER_DIR)}/db/war_targets.json`));
    if (!r.ok) return null;
    WAR_FF_CACHE = {at: now, d: await r.json()};
  }
  return WAR_FF_CACHE.d || {};
}
// GET /m/war/targets.json (war-targets.html): the war targets data with only the lists this member may see - their own,
// every list built from FFScouter's public estimates or from stats shared with the faction ("f"), and (leaders) all
async function warTargetsFor(env, who) {
  const d = await warTargetsFull(env);
  if (!d) return Response.json({error: "not built"}, {status: 404, headers: {"Cache-Control": "no-store"}});
  const me = String(Number(who.id)), members = {};
  for (const [id, m] of Object.entries(d.members || {})) if (who.leader || id === me || !m || m.f !== false) members[id] = m;
  return Response.json(Object.assign({}, d, {members}), {headers: {"Cache-Control": "no-store"}});
}
async function warFfView(env, who) {
  const d = await warTargetsFull(env);
  if (!d) return {ok: false, error: "The war targets aren't built yet."};
  if (!d.war || !d.war.enemy_id) return {ok: true, none: true};
  const est = {};
  for (const [id, e] of Object.entries(d.enemy || {})) if (e && (e.bs || e.b)) est[id] = [String(e.bs || "").slice(0, 12), Number(e.b) || 0];
  const mine = (d.members || {})[String(Number(who.id))] || null, ff = {};
  if (mine && Array.isArray(mine.t)) for (const t of mine.t) if (Array.isArray(t) && Number(t[0]) > 0) ff[Number(t[0])] = Number(t[1]);
  return {ok: true, gen: Number(d.generated) || 0, enemy_id: Number(d.war.enemy_id) || 0, src: mine ? mine.s : "none", est, ff};
}
// WAR TARGETS (Nov 12 2026, members' war-targets.html): the current / next ranked war's ENEMY members as Torn has them
// now - {ok, as_of (ms), enemy_id, members: {id: {status, desc, until, travel, action, ago}}}. The enemy comes from the
// Hub's own war reading (oc_snap hub 'now', every 3 min), so the page can't ask about any other faction.
// 1 Torn call per 60 s at most, however many members have the page open (cached in oc_snap hub 'war:enemy').
async function warEnemy(env) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (!env.OC_DB || !env.HUB_TORN_KEY) return Response.json({ok: false, error: "not set up"}, Object.assign({status: 503}, H));
  const snap = await ocSnapGet(env, "hub", "now").catch(() => null);
  const d = (snap && snap.data) || {}, FID = String(env.FACTION_ID || "51384"), t = Date.now() / 1e3;
  let w = d.wars && d.wars.ranked; if (Array.isArray(w)) w = w[0];
  if (!w || !w.factions || (w.end && w.end <= t)) return Response.json({ok: true, enemy_id: null, members: {}}, H);
  const F = Array.isArray(w.factions) ? w.factions : Object.entries(w.factions).map(([id, f]) => Object.assign({id}, f));
  const them = F.find(f => String(f.id) !== FID);
  if (!them || !them.id) return Response.json({ok: true, enemy_id: null, members: {}}, H);
  const eid = Number(them.id);
  const cur = await ocSnapGet(env, "hub", "war:enemy").catch(() => null);
  if (cur && cur.data && cur.data.enemy_id === eid && Date.now() - Number(cur.as_of) < 60e3)
    return Response.json(Object.assign({ok: true, as_of: Number(cur.as_of)}, cur.data), H);
  try {
    // API: Heart Breakers Hub - War targets (enemy faction members, live status)
    const r = await ocTorn(env, `faction/${eid}/members`);
    const list = Array.isArray(r.members) ? r.members : Object.entries(r.members || {}).map(([id, m]) => Object.assign({id}, m));
    const members = {};
    for (const m of list) {
      const st = m.status || {}, la = m.last_action || {};
      members[String(m.id)] = {status: st.state || "", desc: st.description || "", until: Number(st.until) || 0,
                               travel: st.travel_type || null, action: la.status || "", ago: Number(la.timestamp) || 0};
    }
    const data = {enemy_id: eid, members}, now = Date.now();
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'war:enemy', ?, ?, 'hub') " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by").bind(now, JSON.stringify(data)).run();
    return Response.json(Object.assign({ok: true, as_of: now}, data), H);
  } catch (e) {
    if (cur && cur.data && cur.data.enemy_id === eid) return Response.json(Object.assign({ok: true, stale: true, as_of: Number(cur.as_of)}, cur.data), H);
    return Response.json({ok: false, error: "Torn didn't answer"}, Object.assign({status: 502}, H));
  }
}
async function cwLive(env) {
  if (!env.CHAINROOM) return Response.json({ok: false, error: "Chain Watch isn't set up yet"}, {status: 503});
  try {
    // LIVE MEMO: the same board for every member - reused for 3 s per Worker instance (pages poll every 5 s)
    const d = await liveMemo("board", async () => (await cwStub(env).fetch("https://do/board")).json());
    return Response.json(d, {headers: {"Cache-Control": "no-store"}});
  } catch (e) { return Response.json({ok: false, error: "Chain Watch room unavailable"}, {status: 502}); }
}
async function cwPokeRoom(env) {   // tell every connected script about the change
  try { if (env.CHAINROOM) await cwStub(env).fetch("https://do/schedule-changed", {method: "POST"}); } catch (e) {}
}
// SHIFT ATTENDANCE (Nov 10 2026, user) - ended shifts of the last 30 days with what the ChainRoom recorded (D1 cw_att):
//   kept   = in the queue (not away) for at least half the shift
//   partly = in the queue for some of it
//   missed = never in the queue (no cw_att row = the room never saw them queued)
// -> {days: 30, members: [{pid, name, shifts, kept, partly, missed, hits, queue_s, shift_s}] (most shifts first),
//     recent: [{id, pid, name, role, start, end, in_queue_s, hits, status}] (newest 25)}
async function cwAttendance(env, nowS) {
  let rows = [];
  try {
    rows = (await env.OC_DB.prepare("SELECT s.id, s.pid, s.name, s.role, s.start_at, s.end_at, a.in_queue_s, a.hits FROM cw_shift s " +
      "LEFT JOIN cw_att a ON a.shift_id = s.id WHERE s.end_at <= ? AND s.end_at > ? ORDER BY s.end_at DESC LIMIT 500")
      .bind(nowS, nowS - 30 * 86400).all()).results || [];
  } catch (e) { return {days: 30, members: [], recent: []}; }   // cw_att not there yet (first deploy)
  const by = {}, recent = [];
  for (const r of rows) {
    const len = Math.max(1, r.end_at - r.start_at), q = Number(r.in_queue_s) || 0;
    const status = q >= len / 2 ? "kept" : q > 0 ? "partly" : "missed";
    const m = by[r.pid] || (by[r.pid] = {pid: Number(r.pid), name: r.name, shifts: 0, kept: 0, partly: 0, missed: 0, hits: 0, queue_s: 0, shift_s: 0});
    m.shifts++; m[status]++; m.hits += Number(r.hits) || 0; m.queue_s += Math.min(q, len); m.shift_s += len;
    if (recent.length < 25) recent.push({id: r.id, pid: Number(r.pid), name: r.name, role: r.role, start: r.start_at, end: r.end_at,
                                         in_queue_s: q, hits: Number(r.hits) || 0, status});
  }
  return {days: 30, members: Object.values(by).sort((a, b) => b.shifts - a.shifts || b.kept - a.kept), recent};
}
async function cwSchedule(env, req, url, who) {
  const H = {headers: {"Cache-Control": "no-store"}};
  if (!env.OC_DB) return Response.json({ok: false, error: "Hub storage isn't set up yet"}, {status: 503});
  const nowS = Math.floor(Date.now() / 1000), pid = Number(who.id);
  if (req.method === "GET") {
    const shifts = await cwShiftRows(env);
    return Response.json({ok: true, now: nowS, roles: CW_ROLES, max_hours: CW_MAX_HOURS, ahead_s: CW_AHEAD_S, slot_s: 1800, shifts,
      max_shifts: CW_MAX_SHIFTS,
      me: {pid, name: who.name, leader: !!who.leader, mine: shifts.find(x => Number(x.pid) === pid) || null,
           mine_all: shifts.filter(x => Number(x.pid) === pid), stats: await cwMyStats(env, pid)},
      attendance: await cwAttendance(env, nowS)}, H);
  }
  if (req.method === "POST") {
    let b; try { b = await req.json(); } catch (e) { return Response.json({ok: false, error: "bad request"}, {status: 400}); }
    const r = await cwShiftAdd(env, pid, who.name, b.start, b.hours, b.role, await cwMyStats(env, pid), b.minutes);
    if (!r.ok) return Response.json({ok: false, error: r.error}, {status: r.status || 400});
    await cwPokeRoom(env);
    return Response.json({ok: true, cover: r.cover}, H);
  }
  if (req.method === "DELETE") {
    const r = await cwShiftDelete(env, Number(url.searchParams.get("id")) || null, pid, !!who.leader);
    if (!r.ok) return Response.json({ok: false, error: r.error}, {status: r.status || 400});
    await cwPokeRoom(env);
    return Response.json({ok: true}, H);
  }
  return Response.json({ok: false, error: "not allowed"}, {status: 405});
}

// Discord "your chain watch shift is starting" (Worker timer, every 3 min): every shift starting within the next
// 3 minutes (or that started in the last 10 and wasn't pinged) - one message per start time, chains channel webhook
// (Worker secret CW_DISCORD_WEBHOOK, copied from the DISCORD_WEBHOOK_CHAINS GitHub secret; never logged).
// Mentions: the member's linked Discord account (Torn /v2/user/{id}/discord on the Hub key, 1 call each, not
// saved), else "Name [ID]" (the user's rule for unknown Discord users).
// The chains webhook URL (secret, never logged) + an optional suffix ("?wait=true", "/messages/{id}").
function cwHookUrl(env, suffix) {
  const u = new URL(String(env.CW_DISCORD_WEBHOOK).trim());
  const extra = suffix || "";
  if (extra.startsWith("?")) { new URLSearchParams(extra.slice(1)).forEach((v, k) => u.searchParams.set(k, v)); return u.toString(); }
  u.pathname = u.pathname.replace(/\/$/, "") + extra;
  return u.toString();
}
// SELF-DELETING SHIFT PINGS (Nov 10 2026, user): once a ping's time slot has ended (the latest end among the shifts
// in that message), delete the Discord message with the same webhook (DELETE /webhooks/{id}/{token}/messages/{msg}).
// Runs with cwShiftAlerts on the 3-minute timer, so a message goes within ~3 min of its slot ending. Already gone
// (404) counts as done; other failures retry on the next run, up to 20 tries. Counts only - nothing logged.
async function cwPingCleanup(env, nowS) {
  let rows = [];
  try {
    rows = (await env.OC_DB.prepare("SELECT msg_id, tries FROM cw_ping WHERE end_at <= ? ORDER BY end_at LIMIT 10").bind(nowS).all()).results || [];
  } catch (e) { return; }                                  // table not there yet (first deploy)
  for (const r of rows) {
    let done = false;
    try {
      const res = await fetch(cwHookUrl(env, `/messages/${encodeURIComponent(r.msg_id)}`), {method: "DELETE"});
      done = res.ok || res.status === 404;
    } catch (e) { done = false; }
    if (done || Number(r.tries) >= 19) await env.OC_DB.prepare("DELETE FROM cw_ping WHERE msg_id = ?").bind(r.msg_id).run().catch(() => {});
    else await env.OC_DB.prepare("UPDATE cw_ping SET tries = tries + 1 WHERE msg_id = ?").bind(r.msg_id).run().catch(() => {});
  }
}
async function cwShiftAlerts(env) {
  if (!env.OC_DB || !env.CW_DISCORD_WEBHOOK) return;
  const nowS = Math.floor(Date.now() / 1000);
  await cwPingCleanup(env, nowS);                          // delete pings whose time slot has ended
  const CT = (((await dcLayout(env)) || {})._msg || {}).chain_shift || {};   // the leaders' template (Discord message editor) or built-in
  const {results} = await env.OC_DB.prepare("SELECT id, pid, name, role, start_at, end_at FROM cw_shift " +
    "WHERE notified = 0 AND start_at <= ? AND start_at > ? AND end_at > ? ORDER BY start_at").bind(nowS + 180, nowS - 600, nowS).all();
  if (!results || !results.length) return;
  const byStart = {};
  results.forEach(r => (byStart[r.start_at] = byStart[r.start_at] || []).push(r));
  for (const st of Object.keys(byStart)) {
    const rows = byStart[st].sort((a, b) => Object.keys(CW_ROLES).indexOf(a.role) - Object.keys(CW_ROLES).indexOf(b.role));
    const users = [], lines = [];
    for (const r of rows) {
      let did = null;
      try {
        // API: Heart Breakers Hub - Chain Watch schedule ping (Discord link, Torn V2, key in the header)
        const d = await ocTorn(env, `user/${Number(r.pid)}/discord`);
        const x = d && (d.discord || d);
        did = x && (x.discord_id || x.discordId || x.discordID);
        did = did && /^\d+$/.test(String(did)) ? String(did) : null;
      } catch (e) { did = null; }
      if (did) users.push(did);
      lines.push(dcFill(CT.line || "**{role}:** {who} · until {until}", {role: CW_ROLES[r.role] || r.role, who: did ? `<@${did}>` : `${r.name} [${r.pid}]`,
                                                                         name: r.name, pid: r.pid, until: `<t:${r.end_at}:t>`}));
    }
    // MESSAGE CONFIG (Nov 14 2026): "discord_messages".chain_shift {main, line} - {status} {relative} {time} {roles} /
    // per member {role} {who} {name} {pid} {until}; blank = this built-in wording
    const body = {content: dcFill(CT.main || "⛓️ **Chain watch shift {status} {relative}** ({time})\n{roles}",
                    {status: Number(st) > nowS ? "starting" : "started", relative: `<t:${st}:R>`, time: `<t:${st}:t>`, roles: lines.join("\n")}).slice(0, 2000),
                  allowed_mentions: {users}};
    try {
      // ?wait=true -> Discord returns the message (its id), so it can be deleted when the slot ends
      const res = await fetch(cwHookUrl(env, "?wait=true"), {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(await dcStyle(env, "chains", "POST", body))});
      if (!res.ok) continue;                               // try again on the next run
      let msgId = null;
      try { const m = await res.json(); msgId = m && /^\d+$/.test(String(m.id)) ? String(m.id) : null; } catch (e) { msgId = null; }
      if (msgId) {
        const endAt = Math.max(...rows.map(r => Number(r.end_at)));
        await env.OC_DB.prepare("INSERT OR REPLACE INTO cw_ping (msg_id, end_at, created, tries) VALUES (?, ?, ?, 0)")
          .bind(msgId, endAt, Date.now()).run().catch(() => {});
      }
    } catch (e) { continue; }
    await env.OC_DB.prepare(`UPDATE cw_shift SET notified = 1 WHERE id IN (${rows.map(() => "?").join(",")})`).bind(...rows.map(r => r.id)).run();
  }
}

// NEWEST RATE PER CRIME/ROLE (Nov 2026): record when each of a member's roles was last read (oc_cpr_t, JSON
// {"Crime|Role": ms}) - by script shares and opt-in OC reads. The planner / OC Management compare THAT time with the
// history rate's completion time, so the newest rate for each crime/role wins and older ones never count.
async function ocCprTimes(env, envName, pid, keys, now) {
  if (!keys || !keys.length) return;
  CPR_PAGE.clear();                                            // (fix 4) the page list shows these times
  now = now || Date.now();
  try {
    const row = await env.OC_DB.prepare("SELECT t FROM oc_cpr_t WHERE env = ? AND faction_id = ? AND player_id = ?")
      .bind(envName, Number(env.FACTION_ID), Number(pid)).first();
    let t = {}; try { t = row ? JSON.parse(row.t) || {} : {}; } catch (e) {}
    keys.forEach(k => { t[k] = now; });
    await env.OC_DB.prepare("INSERT INTO oc_cpr_t (env, faction_id, player_id, t) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT (env, faction_id, player_id) DO UPDATE SET t = excluded.t").bind(envName, Number(env.FACTION_ID), Number(pid), JSON.stringify(t)).run();
  } catch (e) { /* the member's last-share time is the fallback */ }
}


// ======================================================================================================
// ROLE WEIGHTS + SUCCESS (Nov 2026, the user: tornprobability.com). Free endpoints, once a day:
//   GetRoleWeights {CrimeKey: {RoleKey: weight}} - how much each role moves the crime's success (the planner's
//   weighted team success), GetRoleNames {"Crime": {P1: "Role 1", ...}} - the role order CalculateSuccess expects.
// CalculateSuccess (POST {scenario, parameters: [rate per role, P1..Pn]}) answers WITHOUT a key (the user's test,
// Nov 10 2026). The scenario name is case-sensitive ("Break the Bank", not "Break The Bank") - we always send the
// name exactly as GetRoleNames gives it. If a key is ever needed: GitHub secret TP_API_KEY -> Worker secret, sent as
// the X-API-KEY header (never in the address).
// Stored in oc_snap hub 'tp:weights' {weights, names} and 'tp:success' {"Crime|r1,r2,...": {s, f, at}}.
// ======================================================================================================
const TP_BASE = "https://tornprobability.com:3000/api";
const tpKey = v => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
async function tpWeightsRefresh(env, force) {
  if (!env.OC_DB) return;
  const cur = await ocSnapGet(env, "hub", "tp:weights").catch(() => null);
  if (!force && cur && Date.now() - Number(cur.as_of) < 24 * 3600e3) return;
  const [w, n] = await Promise.all([fetch(TP_BASE + "/GetRoleWeights", {headers: {Accept: "application/json"}}).then(r => r.json()),
                                    fetch(TP_BASE + "/GetRoleNames", {headers: {Accept: "application/json"}}).then(r => r.json())]);
  if (!w || typeof w !== "object" || !Object.keys(w).length) return;
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'tp:weights', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
    .bind(Date.now(), JSON.stringify({weights: w, names: n && typeof n === "object" ? n : null})).run();
}
// weighted success of the filled roles (%, 1 decimal) - same normalisation as the planner (mean role weight = 1)
function tpWeighted(tp, crime, roles) {
  if (!roles.length) return null;
  const m = tp && tp.weights ? Object.entries(tp.weights).find(([k]) => tpKey(k) === tpKey(crime)) : null;
  const wm = {}; if (m) Object.entries(m[1] || {}).forEach(([r, v]) => { wm[tpKey(r)] = Math.max(0, Number(v) || 0); });
  let a = 0, ws = 0;
  const look = l => { const k = tpKey(l); return wm[k] ?? (/\d+$/.test(k) ? wm[k.replace(/\d+$/, "")] : undefined); };
  roles.forEach(r => { const w = m ? (look(r.position) ?? 1) : 1; a += w * r.rate; ws += w; });
  return ws > 0 ? Math.round(a / ws * 10) / 10 : null;
}
// ROLE WEIGHTS FOR DISPLAY (HB Suite 0.2.25, Nov 15 2026, user: "Show weights with roles."): each role's share of the
// crime's total weight, in % (tornprobability GetRoleWeights; "Enforcer #2" falls back to "Enforcer"). positions = the
// crime's slot labels; -> {label: pct (1 decimal)} or null when the Hub has no weights for that crime.
function tpRoleShares(tp, crime, positions) {
  const m = tp && tp.weights ? Object.entries(tp.weights).find(([k]) => tpKey(k) === tpKey(crime)) : null;
  if (!m || !positions.length) return null;
  const wm = {}; Object.entries(m[1] || {}).forEach(([r, v]) => { wm[tpKey(r)] = Math.max(0, Number(v) || 0); });
  const look = l => { const k = tpKey(l); return wm[k] ?? (/\d+$/.test(k) ? wm[k.replace(/\d+$/, "")] : undefined); };
  const ws = positions.map(p => look(p)), tot = ws.reduce((a, w) => a + (w || 0), 0);
  if (!(tot > 0)) return null;
  const out = {}; positions.forEach((p, i) => { out[p] = ws[i] != null ? Math.round(ws[i] / tot * 1000) / 10 : null; });
  return out;
}
// the parameter order for CalculateSuccess: the crime's roles P1..Pn (GetRoleNames) matched to our slot labels
function tpOrder(names, crime, roles) {
  const e = names ? Object.entries(names).find(([k]) => tpKey(k) === tpKey(crime)) : null;
  if (!e) return null;
  const ps = Object.keys(e[1]).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).map(p => tpKey(e[1][p]));
  const same = (pos, k) => { const q = tpKey(pos); return q === k || q.replace(/\d+$/, "") === k; };   // "Enforcer #1" = "Enforcer"
  const out = ps.map(k => { const r = roles.find(x => same(x.position, k)); return r && r.pid != null && r.rate != null ? Math.round(r.rate) : null; });
  return out.every(v => v != null) ? {scenario: e[0], params: out} : null;
}
function tpSuccessOf(succ, names, crime, roles) {
  const o = tpOrder(names, crime, roles); if (!o) return null;
  const h = succ[o.scenario + "|" + o.params.join(",")];
  return h ? {chance: Math.round(h.s * 1000) / 10, fail: h.f != null ? Math.round(h.f * 1000) / 10 : null} : null;
}
// exact success for every FULL team in the plan (one call per new crime + rates combination, at most 20 a run)
async function tpSuccessForTeams(env, teams) {
  if (!env.OC_DB) return;
  const tp = ((await ocSnapGet(env, "hub", "tp:weights").catch(() => null)) || {}).data;
  if (!tp || !tp.names) return;
  const cur = ((await ocSnapGet(env, "hub", "tp:success").catch(() => null)) || {}).data || {};
  let calls = 0, added = 0;
  for (const t of teams || []) {
    const o = tpOrder(tp.names, t.crime, t.roles || []); if (!o) continue;
    const k = o.scenario + "|" + o.params.join(",");
    if (cur[k] || calls >= 20) continue;
    calls++;
    try {
      // tornprobability.com CalculateSuccess - the Hub's key in the header (never in the address)
      const h = {"Content-Type": "application/json", Accept: "application/json"};
      if (env.TP_API_KEY) h["X-API-KEY"] = String(env.TP_API_KEY).trim();   // only if one is ever required
      // API: Heart Breakers Hub - OC team success (tornprobability.com CalculateSuccess)
      const r = await fetch(TP_BASE + "/CalculateSuccess", {method: "POST", headers: h,
        body: JSON.stringify({scenario: o.scenario, parameters: o.params})});
      if (!r.ok) continue;
      const d = await r.json();
      if (typeof d.successChance === "number") { cur[k] = {s: d.successChance, f: d.failureChance ?? null, at: Date.now()}; added++; }
    } catch (e) { /* next run */ }
  }
  if (!added) return;
  // keep the newest 2000 combinations
  const keys = Object.keys(cur).sort((a, b) => cur[b].at - cur[a].at).slice(0, 2000), keep = {};
  keys.forEach(k => { keep[k] = cur[k]; });
  await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('hub', 'tp:success', ?, ?, 'hub') " +
    "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
    .bind(Date.now(), JSON.stringify(keep)).run();
}
