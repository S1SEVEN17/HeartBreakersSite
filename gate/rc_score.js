// =====================================================================================================
// 🗂 RECRUIT SCORING for the Hub (Dec 28 2026) - used by worker.js rcCheck (Recruitment → Player list → Check).
// User: "Need a way to search the stats of players on the list. Cached on the HUB for each player entry." then
// "1. Both. If a leader searches with their keys, cache the results on the HUB. If a leader searches in the HUB, use
// their keys for the info. 2. Both. 3. Same. 4. Checks stay fresh for 7 days."
// "3. Same" = the SAME stats and the SAME weighted fit score as the HB Suite's Recruit tab. So this file is a straight
// port of the Suite's (suite/Heart Breakers Suite.master.js, Recruit Scout section):
//   RS_CRIT0 / RS_NEAR       -> RC_CRIT0 / RC_NEAR        (default criteria; leaders' shared criteria = rc_settings.crit)
//   rsQuick                  -> rcQuick                   (v1 user/<id>?selections=profile,personalstats -> quick fields)
//   rsEvaluate / rsExclusion -> rcEvaluate / rcExclusion  (one entry per enabled check: pass / near / fail / unknown)
//   rsPct / rsVerdict        -> rcPct / rcVerdict         (weighted 0-100 score; fit / near / fail / excl)
//   rsPayload(c).data        -> rcData                    (the snapshot saved in rc_pool.data - the Suite reads it back
//                                                          with rsFromHub and re-scores it with its own criteria)
//   big / dur / ago          -> the Suite's own formatting, so the check labels read the same in both places
// KEEP IN STEP: a change to the Suite's checks or score must be made here too (when this was built, both were run on the
// same players and gave the same checks, score and verdict).
// No Torn or network call in this file.
// =====================================================================================================

export const RC_NEAR = 0.15;
export const RC_CRIT0 = { minLevel: 15, minBs: 500000, maxBs: 0, minRwHits: 1, maxLastActionHrs: 24, requireNoFaction: true,
  minXanPerDay: 0, minRespect: 0, skipHospHrs: 0, must: { fac: true }, enemyFlag: 50,
  minStreak: 0, minAvgHrs: 0, minRespDay: 0, minAtkDay: 0, minRefDay: 0, fitScore: 75, nearScore: 50,
  w: { lvl: 1, bs: 3, rw: 2, la: 2, fac: 2, xpd: 1, resp: 1, stk: 1, avg: 1, rpd: 1, apd: 1, fpd: 1 } };

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const int = n => Math.round(num(n)).toLocaleString("en-US");
const big = n => n == null ? "-" : n >= 1e9 ? (n / 1e9).toFixed(2) + "b" : n >= 1e6 ? (n / 1e6).toFixed(2) + "m" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(Math.round(n));
const nowS = () => Math.floor(Date.now() / 1000);
const dur = s => { s = Math.max(0, Math.floor(s)); if (!s) return "0s"; const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${String(x).padStart(2, "0")}s` : `${x}s`; };
const ago = t => t ? dur(nowS() - t) + " ago" : "-";

// the leaders' shared criteria (rc_settings data.crit, saved from the Suite's ⚙ Criteria) over the defaults
export function rcCrit(saved) {
  const s = saved && typeof saved === "object" ? saved : {};
  return Object.assign({}, RC_CRIT0, s, { w: Object.assign({}, RC_CRIT0.w, s.w || {}) });
}
const perDay = (q, k) => (q && q[k] != null && q.age > 0) ? q[k] / q.age : null;      // lifetime total ÷ account age
const xanPerDay = q => (q && q.xan != null && q.age > 0) ? q.xan / q.age : null;

// Torn v1 user/<id>?selections=profile,personalstats -> the Suite's "quick" fields (rsQuick)
export function rcQuick(d, at) {
  const ps = d.personalstats || {}, fac = d.faction || {}, la = d.last_action || {}, st = d.status || {};
  const g = k => ps[k] == null ? null : num(ps[k]);
  return { name: d.name || "", level: num(d.level), age: num(d.age), factionId: num(fac.faction_id), factionName: fac.faction_name || "",
    lastActionTs: num(la.timestamp), state: st.state || "", stateUntil: num(st.until), respect: g("respectforfaction"),
    friends: d.friends == null ? null : num(d.friends), enemies: d.enemies == null ? null : num(d.enemies),
    rwHits: g("rankedwarhits"), xan: g("xantaken"), refills: g("refills"), attacksWon: g("attackswon"), activity: g("useractivity"),
    streak: g("activestreak"), bestStreak: g("bestactivestreak"), v: 3, at: at || Date.now() };
}

// c = {quick, ff: {bs, bsHuman, ff, at} | null}; hasFfKey = the checking leader had an FFScouter key on their device
export function rcEvaluate(c, cr, hasFfKey) {
  const q = c.quick, out = [];
  const nearMin = (v, min) => v >= min ? "pass" : (v >= min * (1 - RC_NEAR) ? "near" : "fail");
  if (cr.minLevel > 0) out.push({ key: "lvl", label: "Lvl", value: q ? q.level : "?", state: q ? nearMin(q.level, cr.minLevel) : "unknown" });
  if (cr.minBs > 0 || cr.maxBs > 0) { const bs = c.ff && c.ff.bs != null ? c.ff.bs : null;
    let st = "unknown";
    if (bs != null) { st = cr.minBs > 0 ? nearMin(bs, cr.minBs) : "pass";
      if (st === "pass" && cr.maxBs > 0 && bs > cr.maxBs) st = bs <= cr.maxBs * (1 + RC_NEAR) ? "near" : "fail"; }
    out.push({ key: "bs", label: "BS", value: bs == null ? (c.ff ? "no est." : (hasFfKey ? "?" : "no key")) : ((c.ff.bsHuman || big(bs)) + " est"), state: st }); }
  if (cr.minRwHits > 0) { const rw = q ? q.rwHits : null; out.push({ key: "rw", label: "RW hits", value: rw == null ? "?" : big(rw), state: rw == null ? "unknown" : nearMin(rw, cr.minRwHits) }); }
  if (cr.maxLastActionHrs > 0) { let st = "unknown", val = "?";
    if (q && q.lastActionTs) { const h = (Date.now() / 1000 - q.lastActionTs) / 3600; st = h <= cr.maxLastActionHrs ? "pass" : (h <= cr.maxLastActionHrs * 2 ? "near" : "fail"); val = ago(q.lastActionTs); }
    out.push({ key: "la", label: "Seen", value: val, state: st }); }
  if (cr.requireNoFaction) out.push({ key: "fac", label: "Faction", value: q ? (q.factionId ? q.factionName || ("#" + q.factionId) : "none") : "?", state: q ? (q.factionId ? "fail" : "pass") : "unknown" });
  if (cr.minXanPerDay > 0) { const x = xanPerDay(q); out.push({ key: "xpd", label: "Xan/day", value: x == null ? "?" : x.toFixed(2), state: x == null ? "unknown" : nearMin(x, cr.minXanPerDay) }); }
  if (cr.minRespect > 0) { const r = q ? q.respect : null; out.push({ key: "resp", label: "Respect", value: r == null ? "?" : big(r), state: r == null ? "unknown" : nearMin(r, cr.minRespect) }); }
  if (cr.minStreak > 0) { const v = q ? q.streak : null; out.push({ key: "stk", label: "Streak", value: v == null ? "?" : int(v) + "d", state: v == null ? "unknown" : nearMin(v, cr.minStreak) }); }
  if (cr.minAvgHrs > 0) { const v = perDay(q, "activity"); out.push({ key: "avg", label: "Play/day", value: v == null ? "?" : dur(v), state: v == null ? "unknown" : nearMin(v / 3600, cr.minAvgHrs) }); }
  if (cr.minRespDay > 0) { const v = perDay(q, "respect"); out.push({ key: "rpd", label: "Resp/day", value: v == null ? "?" : v.toFixed(1), state: v == null ? "unknown" : nearMin(v, cr.minRespDay) }); }
  if (cr.minAtkDay > 0) { const v = perDay(q, "attacksWon"); out.push({ key: "apd", label: "Wins/day", value: v == null ? "?" : v.toFixed(2), state: v == null ? "unknown" : nearMin(v, cr.minAtkDay) }); }
  if (cr.minRefDay > 0) { const v = perDay(q, "refills"); out.push({ key: "fpd", label: "Refills/day", value: v == null ? "?" : v.toFixed(2), state: v == null ? "unknown" : nearMin(v, cr.minRefDay) }); }
  out.forEach(e => { e.w = Math.max(0, num(cr.w[e.key] != null ? cr.w[e.key] : 1)); });
  const must = cr.must || {}; out.forEach(e => { e.must = !!must[e.key]; });
  return out;
}
export function rcExclusion(c, ev) {
  const q = c.quick; if (q && /federal/i.test(q.state || "")) return "Federal jail";
  const bad = ev.filter(e => e.must && (e.state === "fail" || e.state === "near"));
  return bad.length ? "Must-have: " + bad.map(e => e.label).join(", ") : "";
}
export function rcFit(c, cr, hasFfKey) {
  const ev = rcEvaluate(c, cr, hasFfKey), n = s => ev.filter(e => e.state === s).length;
  return { ev, pass: n("pass"), near: n("near"), fail: n("fail"), total: ev.length, excluded: c.quick ? rcExclusion(c, ev) : "", mustPending: ev.some(e => e.must && e.state === "unknown") };
}
// WEIGHTED SCORE 0-100: pass = the check's full weight, near miss = half, fail / unknown = nothing
export function rcPct(f) {
  const W = f.ev.reduce((a, e) => a + e.w, 0);
  return W ? Math.round(1000 * f.ev.reduce((a, e) => a + e.w * (e.state === "pass" ? 1 : e.state === "near" ? 0.5 : 0), 0) / W) / 10 : 0;
}
export function rcVerdict(c, f, cr) {
  if (!c.quick) return ""; if (f.excluded) return "excl";
  const sc = rcPct(f); return sc >= num(cr.fitScore) ? "fit" : sc >= num(cr.nearScore) ? "near" : "fail";
}
// the snapshot kept in rc_pool.data - the same fields the Suite sends (rsPayload(c).data)
export function rcData(c, f, ver) {
  const q = c.quick || {};
  return { level: q.level, age: q.age, factionId: q.factionId, factionName: q.factionName, lastActionTs: q.lastActionTs, rwHits: q.rwHits, xan: q.xan, refills: q.refills,
    attacksWon: q.attacksWon, streak: q.streak, bestStreak: q.bestStreak, lifeAvgSec: q.activity != null && q.age > 0 ? Math.round(q.activity / q.age) : null,
    bs: c.ff ? c.ff.bs : null, bsHuman: c.ff ? (c.ff.bsHuman || "") : "", ff: c.ff ? c.ff.ff : null,
    activity: null, respect: q.respect, friends: q.friends, enemies: q.enemies, xpd: xanPerDay(q),
    fit: { pass: f.pass, total: f.total, pct: rcPct(f), checks: f.ev.map(e => ({ key: e.key, label: e.label, value: String(e.value), state: e.state })) },
    checkedAt: q.at || null, ver: ver || "Hub" };
}
