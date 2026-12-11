// =====================================================================================================================
// ⚔ OTHER FACTIONS' WARS (Heart Breakers Suite 0.3.52) - the OwRoom Durable Object (wrangler.toml OWROOM binding)
// ---------------------------------------------------------------------------------------------------------------------
// User, Dec 11 2026: "I want to completely eradicate the need for CAT for any extra data" -> war lists of OTHER factions'
// wars (not ours - the CallRoom serves our war) need two things CAT gave them: FF / stat estimates (#5) and travel -
// where someone is flying and when they land (#6). "Brainstorm some ways that we could reliably host the data for 5 and
// 6, while also respecting that we don't have as many users as CAT and API usage is restricted until we have more
// opt-in keys saved to the HUB." -> picked "B, with C":
//   B  free sources first, the Hub fills the holes at a slow pace:
//      1. PAGE SIGHTINGS (no API call): a Suite with that war page open in a focused tab sees Torn's rows change live and
//         reports the change ("seen") - Okay -> Traveling = the flight start to the second (acc 3 s).
//      2. ONE SHARED SUITE READ (the member's own key), ONLY ON CHANGES: when there's no copy yet, or 20 s after a change
//         was seen on a page (where are they flying to? how long in jail?), the next viewing Suite that asks is handed a
//         20 s "lease" and reads v2 faction/{id}/members once, then sends it here ("put"). Every other Suite gets this copy.
//      3. HUB SAFETY NET: the Hub reads each viewed faction itself every 3 minutes (user: "I wouldn't mind occasionally
//         using the HUB to pull the data for these factions once every 3 minutes, staggered so as to not bog down the
//         API"), staggered, skipped when any read happened in the last 60 s, only while someone viewed it in the last 5
//         minutes, at most 4 factions at once (the most recently viewed).
//   C  the Hub's pace scales with the members' OPT-IN KEYS (Suite ⚙ → Sharing → "Keep the Hub up to date"): the worker
//      hands this room the decrypted keys every 3 minutes (memory only - never stored here, never logged, never sent
//      out); the read gap shrinks and more factions are covered as keys are added - gap = 3 min / (1 + 2n/3), floor
//      30 s; factions = 4 + 4n/3, max 12. Reads go round-robin over the Hub key + the opt-in keys.
//   ESTIMATES (#5): FFScouter's battle-stat score (bss_public) is the same for everyone, so it's shared per player,
//      kept 7 days in D1 ow_est. COLLECTED BY THE SUITES (Dec 11 2026, user: "Let users collect FFScouter data themselves
//      through their Suite API keys."): a Suite with its own FFScouter key reads the players on the war list it's viewing
//      (as it already did for its own FF) and sends the estimates here ("est"). The Hub's own FFScouter key
//      (HUB_FFS_KEY) is only a fallback when one is set: missing players, one batched request per 10 min per faction. Each Suite
//      works out ITS OWN fair fight from it and its own battle stats (FF = 1 + 8/3 x theirs / yours) - someone else's FF
//      would be wrong for you.
//   FLIGHTS (#6): dep = when the flight started (unix s), acc = how sure (+- seconds): 3 = seen on a page, else half
//      the gap between the reading that didn't show the flight and the one that did. Torn flight times vary +-3% (user,
//      Dec 11 2026) - the Suite shows a landing WINDOW from dep + flight time +-3% (+- acc).
// Everything here is memory only (a faction nobody looked at for 30 minutes is dropped) except the estimates (D1).
// =====================================================================================================================
const OW_BASE_GAP_MS = 180e3;      // the Hub's own read of a viewed faction, with the Hub key only
const OW_MIN_GAP_MS = 30e3;        // C: never faster than this, however many keys
const OW_ANY_READ_MS = 60e3;       // a read of any kind (Suite or Hub) in the last minute = no Hub read
const OW_VIEW_TTL_MS = 5 * 60e3;   // viewed within 5 min = still watched (Hub reads continue)
const OW_DROP_MS = 30 * 60e3;      // not viewed for 30 min = forgotten
const OW_LEASE_MS = 20e3;          // a Suite handed the read has this long to send it
const OW_CHANGE_READ_MS = 20e3;    // after a seen change, a Suite read is allowed this soon after the last read
const OW_DEP_GAP_MS = 10 * 60e3;   // a flight start between two readings further apart than this isn't worked out
const EST_TTL_MS = 7 * 864e5;      // an estimate is good for 7 days (user: "B ... 7 days")
const EST_RETRY_MS = 10 * 60e3;    // FFScouter at most once per 10 min per faction
const TORN_COMMENT = "Heart Breakers Hub";
const json = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { "Content-Type": "application/json" } });
// a flight as {home, place} - "Returning to Torn from Mexico" / "Traveling to Mexico" (same rule as callroom.js travelOf)
function travelOf(desc) {
  const d = String(desc || ""), home = /\breturning\b|\bto torn\b/i.test(d);
  const m = home ? /\bfrom (?:the )?(.+?)\s*$/i.exec(d) : /\bto (?:the )?(.+?)(?:\s+from\b.*)?\s*$/i.exec(d);
  return { home, place: m ? m[1].trim().toLowerCase() : "" };
}
const sameFlight = (a, b) => { const x = travelOf(a), y = travelOf(b); return x.home === y.home && (!x.place || !y.place || x.place === y.place); };

export class OwRoom {
  constructor(state, env) {
    this.state = state; this.env = env;
    this.F = {};               // fid -> {m: {pid: row}, at, by, view: {pid: ms}, lastView, lease, wantAt, estTry}
    this.keys = [];            // C: members' opt-in keys (memory only, from the worker)
    this.kix = 0; this.lastHubRead = 0;
    this.est = new Map();      // pid -> {bss, bs, at}
    this.dbReady = false;
  }
  async fetch(req) {
    const u = new URL(req.url);
    try {
      if (u.pathname === "/keys") {                                // the worker's 3-minute push (C)
        const j = await req.json().catch(() => ({}));
        this.keys = (Array.isArray(j.keys) ? j.keys : []).map(k => String(k || "").trim()).filter(k => /^[A-Za-z0-9]{16}$/.test(k));
        return json({ ok: true, n: this.keys.length });
      }
      if (u.pathname === "/op") { const j = await req.json().catch(() => ({})); return json(await this.op(j.who || {}, j.b || {})); }
      if (u.pathname === "/status") { const B = this.budget(); return json({ ok: true, keys: this.keys.length, gap: B.gap, max: B.max, factions: Object.keys(this.F).length }); }
    } catch (e) { return json({ ok: false, error: "Something went wrong" }, 500); }
    return json({ ok: false }, 404);
  }
  // C: the read gap and how many factions the Hub reads, from the keys it can use
  budget() { const n = this.keys.length; return { gap: Math.max(OW_MIN_GAP_MS, Math.round(OW_BASE_GAP_MS / (1 + 2 * n / 3))), max: Math.min(12, 4 + Math.ceil(4 * n / 3)) }; }
  fac(fid) { return this.F[fid] || (this.F[fid] = { m: {}, at: 0, by: "", view: {}, lastView: 0, lease: null, wantAt: 0, estTry: 0 }); }

  // ---- ops from the Suite (worker op "ow") ----
  //   {do: "view", fids: [id, id], seen: [[fid, pid, state, until (unix s) | 0]], read: true (this Suite has a key)}
  //      -> {ok, f: {fid: {at, by, rows: {pid: row}, read: true (= you read it now), est: {pid: [bss, "1.2b", age days]}}}, gap}
  //   {do: "put", fid, members: [v2 faction/{id}/members rows]} -> {ok}
  async op(who, b) {
    const now = Date.now(), pid = Number(who.id) || 0;
    if (b.do === "put") {
      const fid = Number(b.fid) || 0, F = fid && this.F[fid];
      if (!F || !Array.isArray(b.members) || !b.members.length) return { ok: false };
      if (now - F.at < 10e3) return { ok: true, late: true };                      // someone else's read just landed
      this.merge(F, b.members.slice(0, 120), now, "suite");
      return { ok: true };
    }
    // (Dec 11 2026, user: "Let users collect FFScouter data themselves through their Suite API keys.") a Suite with its
    // own FFScouter key sends the estimates it just read for players on these war lists - shared with every other Suite
    //   {do: "est", list: [[pid, bss_public, "1.2b"]]} -> {ok, n}
    if (b.do === "est") {
      const D = await this.db(); let n = 0;
      for (const x of (Array.isArray(b.list) ? b.list : []).slice(0, 200)) {
        const id = Number(x && x[0]), bss = Number(x && x[1]); if (!id || !(bss > 0) || bss > 1e7) continue;
        const e = { bss, bs: String((x && x[2]) || "").slice(0, 12), at: now }; this.est.set(id, e); n++;
        if (D) await D.prepare("INSERT INTO ow_est (pid, bss, bs, at) VALUES (?, ?, ?, ?) ON CONFLICT (pid) DO UPDATE SET bss = excluded.bss, bs = excluded.bs, at = excluded.at")
          .bind(id, e.bss, e.bs, now).run().catch(() => {});
      }
      return { ok: true, n };
    }
    if (b.do !== "view") return { ok: false, error: "unknown" };
    const fids = (Array.isArray(b.fids) ? b.fids : []).map(Number).filter(x => x > 0).slice(0, 2);
    for (const fid of fids) { const F = this.fac(fid); F.view[pid] = now; F.lastView = now; }
    // 1. page sightings - Torn's own rows, live: a state change is the freshest thing there is
    for (const s of (Array.isArray(b.seen) ? b.seen : []).slice(0, 60)) {
      const [fid, id, st0, until] = s, F = this.F[Number(fid)]; if (!F || !id) continue;
      const st = String(st0 || "").slice(0, 20), r = F.m[Number(id)]; if (!r || r.state === st) continue;
      r.state = st; r.t = now;
      // (Suite 0.3.53) the page's own destination (Torn's country code) + exact last action come with the sighting: no read
      // is needed to learn where they're going (only the plane type is missing - it's asked for on the next read)
      const sDesc = String(s[4] || "").slice(0, 60), sLt = Number(s[5]) || 0, sLa = String(s[6] || "").slice(0, 12);
      if (sLt) { r.lt = sLt; if (sLa) r.la = sLa; }
      if (st === "Traveling") { r.dep = Math.round(now / 1000); r.acc = 3; r.desc = sDesc; r.pt = ""; if (!sDesc) F.wantAt = F.wantAt || now; }   // no destination on the page -> a read soon
      else { r.dep = 0; r.acc = 0; r.pt = ""; if (st !== "Abroad") r.desc = ""; if (st === "Abroad") F.wantAt = F.wantAt || now; }
      if (st === "Hospital" || st === "Jail") { const u = Number(until) || 0; r.until = u; if (!u) F.wantAt = F.wantAt || now; }
      else r.until = 0;
    }
    const out = {};
    for (const fid of fids) {
      const F = this.F[fid];
      // 2. ONE shared Suite read - only when there's no copy yet, or a change was seen on a page (picked B: "Suite calls
      // only on changes"), at least 20 s after the last read. Timed reads are the Hub's (3.)
      let read = false;
      const due = !F.at || (F.wantAt && now - F.at >= OW_CHANGE_READ_MS);
      if (b.read && due && !(F.lease && F.lease.until > now)) { F.lease = { pid, until: now + OW_LEASE_MS }; read = true; }
      out[fid] = { at: F.at, by: F.by, rows: F.m, read, est: await this.estFor(F, fid, now) };
    }
    await this.arm();
    return { ok: true, f: out, gap: this.budget().gap };
  }

  // a v2 faction/{id}/members reading -> the table (prev rows give flight starts and how long a state has lasted)
  merge(F, list, now, by) {
    const prevAt = F.at, next = {};
    for (const m of list) {
      const id = Number(m && m.id); if (!id) continue;
      const s = m.status || {}, st = String(s.state || "").slice(0, 20), desc = String(s.description || "").slice(0, 60), prev = F.m[id];
      let dep = 0, acc = 0;
      if (st === "Traveling") {
        if (prev && prev.state === "Traveling" && sameFlight(prev.desc, desc) && prev.dep) { dep = prev.dep; acc = prev.acc || 0; }   // same flight keeps its start
        else if (prev && prev.state !== "Traveling" && prevAt && now - prevAt <= OW_DEP_GAP_MS) { dep = Math.round((prevAt + now) / 2000); acc = Math.round((now - prevAt) / 2000); }
      }
      next[id] = { name: String(m.name || "").slice(0, 40), lvl: Number(m.level) || 0, state: st, until: Number(s.until) || 0, desc,
        pt: st === "Traveling" ? String(s.plane_image_type || "").slice(0, 20) : "", dep, acc,
        la: String((m.last_action || {}).status || "").slice(0, 12), lt: Number((m.last_action || {}).timestamp) || 0,
        rv: String(m.revive_setting || "").slice(0, 24), t: prev && prev.state === st ? prev.t || 0 : (prevAt ? now : 0) };
    }
    F.m = next; F.at = now; F.by = by; F.wantAt = 0; F.lease = null;
  }

  // ---- 3. the Hub's own reads (alarm) - staggered, only for factions being viewed ----
  async arm() {
    const cur = await this.state.storage.getAlarm();
    if (!cur) await this.state.storage.setAlarm(Date.now() + 5000);
  }
  async alarm() {
    const now = Date.now(), B = this.budget();
    for (const [fid, F] of Object.entries(this.F)) {
      if (now - F.lastView > OW_DROP_MS) { delete this.F[fid]; continue; }
      for (const [p, t] of Object.entries(F.view)) if (now - t > OW_VIEW_TTL_MS) delete F.view[p];
    }
    const active = Object.entries(this.F).filter(([, F]) => now - F.lastView <= OW_VIEW_TTL_MS)
      .sort((a, b) => b[1].lastView - a[1].lastView).slice(0, B.max);
    if (!active.length) { if (Object.keys(this.F).length) await this.state.storage.setAlarm(now + 60e3); return; }
    // STAGGERED: one Hub read at a time, spaced gap / (factions) apart - never several on the same second
    const space = Math.max(5000, Math.floor(B.gap / active.length));
    const due = active.filter(([, F]) => now - F.at >= B.gap && now - F.at >= OW_ANY_READ_MS && !(F.lease && F.lease.until > now))
      .sort((a, b) => a[1].at - b[1].at);
    if (due.length && now - this.lastHubRead >= space) {
      const [fid, F] = due[0]; this.lastHubRead = now;
      const d = await this.tornGet(`faction/${fid}/members`);
      const list = d && (Array.isArray(d.members) ? d.members : Object.entries(d.members || {}).map(([id, m]) => Object.assign({ id }, m)));
      if (list && list.length) this.merge(F, list, Date.now(), "hub");
      else F.at = Date.now() - B.gap + 30e3;                                       // failed: try again in 30 s, not at once
    }
    await this.state.storage.setAlarm(Date.now() + 5000);
  }
  async tornGet(path) {
    // API: Heart Breakers Hub - Other wars (v2 faction/{id}/members of a faction at war that a Suite has open; every 3
    // minutes at most per faction with the Hub key alone, faster only with members' opt-in keys; `timestamp` skips Torn's
    // ~30 s cache). Keys round-robin: the Hub key + opt-in keys; a key Torn rejects is dropped until the next push.
    const pool = [this.env.HUB_TORN_KEY].concat(this.keys).filter(Boolean); if (!pool.length) return null;
    const key = String(pool[this.kix++ % pool.length]).trim();
    const base = this.env.TORN_API_BASE || "https://api.torn.com";
    try {
      const r = await fetch(`${base}/v2/${path}?timestamp=${Math.floor(Date.now() / 1000)}&comment=${encodeURIComponent(TORN_COMMENT)}`,
        { headers: { Authorization: "ApiKey " + key, Accept: "application/json" } });
      const d = await r.json();
      if (d && d.error) { if ([2, 10, 13, 18].includes(Number(d.error.code)) && key !== String(this.env.HUB_TORN_KEY || "").trim()) this.keys = this.keys.filter(k => k !== key); return null; }
      return d;
    } catch (e) { return null; }
  }

  // ---- estimates: memory -> D1 ow_est -> FFScouter (Hub key, batched) ----
  async db() {
    const D = this.env.OC_DB; if (!D) return null;
    if (!this.dbReady) { await D.prepare("CREATE TABLE IF NOT EXISTS ow_est (pid INTEGER PRIMARY KEY, bss REAL, bs TEXT, at INTEGER)").run().catch(() => {}); this.dbReady = true; }
    return D;
  }
  async estFor(F, fid, now) {
    const ids = Object.keys(F.m).map(Number); if (!ids.length) return {};
    const miss = ids.filter(id => !this.est.has(id));
    const D = await this.db();
    if (D && miss.length) {
      try { const q = await D.prepare(`SELECT pid, bss, bs, at FROM ow_est WHERE pid IN (${miss.map(() => "?").join(",")})`).bind(...miss).all();
        for (const r of (q.results || [])) this.est.set(Number(r.pid), { bss: Number(r.bss) || 0, bs: String(r.bs || ""), at: Number(r.at) || 0 }); } catch (e) { /* next time */ }
      miss.forEach(id => { if (!this.est.has(id)) this.est.set(id, { bss: 0, bs: "", at: 0 }); });
    }
    const stale = ids.filter(id => { const e = this.est.get(id); return !e || now - e.at > EST_TTL_MS; });
    if (stale.length && this.env.HUB_FFS_KEY && now - F.estTry > EST_RETRY_MS) { F.estTry = now; this.estPull(stale.slice(0, 200), now).catch(() => {}); }
    const o = {};
    for (const id of ids) { const e = this.est.get(id); if (e && e.bss > 0) o[id] = [Math.round(e.bss), e.bs, Math.floor((now - e.at) / 864e5)]; }
    return o;
  }
  async estPull(ids, now) {
    // API: FFScouter (not Torn) - Heart Breakers Hub - Other wars estimates: get-stats for up to 200 players of a faction
    // at war that a Suite has open and the Hub has no estimate for (7 days); the Hub's FFScouter key, never sent out or logged
    const r = await fetch(`https://ffscouter.com/api/v1/get-stats?key=${encodeURIComponent(String(this.env.HUB_FFS_KEY).trim())}&targets=${ids.join(",")}`);
    const rows = await r.json(); if (!Array.isArray(rows)) return;
    const D = await this.db(), got = new Set();
    for (const x of rows) {
      const id = Number(x && x.player_id); if (!id) continue; got.add(id);
      const e = { bss: Number(x.bss_public) || 0, bs: String(x.bs_estimate_human || "").slice(0, 12), at: now };
      this.est.set(id, e);
      if (D && e.bss > 0) await D.prepare("INSERT INTO ow_est (pid, bss, bs, at) VALUES (?, ?, ?, ?) ON CONFLICT (pid) DO UPDATE SET bss = excluded.bss, bs = excluded.bs, at = excluded.at")
        .bind(id, e.bss, e.bs, now).run().catch(() => {});
    }
    // players FFScouter has nothing on: not asked again for a day (memory only)
    ids.forEach(id => { if (!got.has(id)) this.est.set(id, { bss: 0, bs: "", at: now - EST_TTL_MS + 864e5 }); });
  }
}
