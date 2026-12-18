// =====================================================================================================================
// 💾 RAW TORN ANSWERS (Dec 18 2026, user: "Anytime the HUB API pulls data, that data should be stored regardless if its
// used or not. This way, that data is accessible in the event we begin to use that data. If we're already requesting the
// information, and receiving it, why would we not store it?")
//
// Every Torn API answer the Hub reads with ITS OWN key (HUB_TORN_KEY) - the Worker's ocTorn / tornV1 / key log reads and
// the Chain Watch, HB Calls and Other wars rooms - is kept as it came back, whether or not anything uses it yet:
//   D1 oc_snap env 'raw', ds = the endpoint, as_of = when it was read (ms), data = Torn's whole JSON answer, by = reader
// One row per endpoint, always the LATEST answer (a new read replaces the old one - history is not kept). The endpoint
// name keeps only what changes WHAT is read (the path, `selections`, `cat`, `offset`, `striptags`): read-time values
// (timestamp, from / to, comment, limit, ids lists ...) are dropped, so a reader that pages by time still has ONE row.
//
// NOT stored here: reads made with a MEMBER's key (sign-in check, opt-in stats / OC pass rates, the payout calculator
// proxy) - what the Hub keeps from those is what the Torn API terms table on the Hub tells members, nothing more.
// The key itself is never part of the stored name or data (Hub reads carry it in the Authorization header; any `key=`
// is stripped anyway). An answer over RAW_MAX_BYTES (D1's row limit is 2 MB) is skipped and counted, never cut short.
// A failed store never breaks the read that made it.
// =====================================================================================================================
export const RAW_MAX_BYTES = 1800000;
const RAW_KEEP_Q = new Set(["selections", "cat", "offset", "striptags", "sort", "type", "filters"]);
const RAW_LAST = new Map();                                          // ds -> last store (ms), per Worker / room instance
export const RAW_STATS = {kept: 0, big: 0, failed: 0};

// "v2/faction/attacks?from=1&limit=100&timestamp=5" -> "v2/faction/attacks"; "v1/faction/?selections=a,b" kept as is
export function rawDs(path) {
  const s = String(path || ""), i = s.indexOf("?");
  const base = (i < 0 ? s : s.slice(0, i)).replace(/\/+$/, "");
  if (i < 0) return base.slice(0, 180);
  const keep = [];
  for (const part of s.slice(i + 1).split("&")) {
    const [k, v] = part.split("=");
    if (k && RAW_KEEP_Q.has(k) && v != null && v !== "") keep.push(k + "=" + decodeURIComponent(v));
  }
  return (base + (keep.length ? "?" + keep.sort().join("&") : "")).slice(0, 180);
}

// keep one Torn answer. by = who read it ("hub", "chain", "calls", "ow"); minGapMs = at most one store per endpoint per
// this many ms (the rooms read every 10-15 s - they keep the newest answer once a minute; the Worker keeps every one)
export async function rawKeep(env, path, data, by, minGapMs) {
  try {
    if (!env || !env.OC_DB || !data || typeof data !== "object" || data.error) return;
    const ds = rawDs(String(path).replace(/([?&])key=[^&]*&?/gi, "$1")), now = Date.now();
    if (!ds) return;
    if (minGapMs && now - (RAW_LAST.get(ds) || 0) < minGapMs) return;
    const txt = JSON.stringify(data);
    if (txt.length > RAW_MAX_BYTES) { RAW_STATS.big++; return; }
    RAW_LAST.set(ds, now);
    await env.OC_DB.prepare("INSERT INTO oc_snap (env, ds, as_of, data, by) VALUES ('raw', ?, ?, ?, ?) " +
      "ON CONFLICT (env, ds) DO UPDATE SET as_of = excluded.as_of, data = excluded.data, by = excluded.by")
      .bind(ds, now, txt, String(by || "hub").slice(0, 20)).run();
    RAW_STATS.kept++;
  } catch (e) { RAW_STATS.failed++; /* the read itself carries on */ }
}
