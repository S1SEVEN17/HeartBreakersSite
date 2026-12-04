// ==UserScript==
// @name         HB Calls (Test)
// @namespace    S1SEVEN.calls
// @version      0.2.4
// @description  TEST module for Heart Breakers: war hit calling on Torn's war list and in the Heart Breakers Suite. Works alongside the Suite; will be merged into it.
// @author       Chris5295 [974757]
// @match        https://www.torn.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      hb-gate.heartbreakers.workers.dev
// @run-at       document-idle
// @noframes
// ==/UserScript==

/* =====================================================================================================================
 * HB CALLS (TEST) — war hit calling, as a stand-alone TEST module next to the Heart Breakers Suite.
 *
 * WHY A SEPARATE SCRIPT (Dec 3 2026, user): "I want to create this calling script, but I want it to be in a secondary
 * script that works alongside the Suite when installed, this is only for testing and will eventually be embedded into
 * the Suite script ... while the Suite remains unchanged for current use." It never changes the Suite: it adds its
 * buttons to the Suite's War tab rows from the outside (and re-adds them whenever the Suite redraws), has its own
 * storage (hbc_*), its own launcher + panel, and its own live room on the Hub (/calls/*, gate/callroom.js) - NOT the
 * Chain Watch connection (the Hub allows one of those per member; a second would knock the Suite's Chain Watch off).
 * Uninstalling it leaves the Suite exactly as it was. Install: unlisted Greasy Fork listing synced from this repo file.
 *
 * THE USER'S RULES (approved mockups, Dec 3 2026)
 *   - Torn's war list (enemy side only) + the Suite's War tab. Torn's own Attack is untouched (Call is its own button,
 *     calling never starts an attack - one click = one action).
 *   - Simple buttons: "Call" (grey) · your own call = YOUR NAME on a green button (tap = cancel) · a teammate's call =
 *     THEIR NAME on a red button.
 *   - 1 call per member, first tap wins ("Couldn't call X: Y called them first"); calling another target asks for a
 *     second tap to switch. Only 1 person per call (no queue behind someone).
 *   - Enemies in hospital (or jail) can be called = QUEUED; when they come out (or are revived early) the caller gets
 *     an alert (toast + optional sound / vibration).
 *   - Travelling enemies can't be called. Abroad enemies only by members in the same country (and the other way).
 *   - A call is released when its target becomes unavailable for ANY reason (any win, someone else's hit, a status
 *     change that wasn't an attack); a loss / stalemate / escape keeps it. Also when the CALLER is hospitalised,
 *     jailed, travelling or Offline 5+ min. Leaders can clear anyone's call.
 *   - ★ Best free target = the first uncalled, hittable target from YOUR "Your targets" list in the Suite (your own FF
 *     range) - this script remembers that list's order each time the Suite's War tab shows it.
 *   - "Hide called": hides teammates' calls (your own call always stays) - war list + panel.
 *   - Test log: every event with how long it took to reach you (ms).
 *
 * HOW FAST (the point of the test): calls / cancels / releases go to the Hub's CallRoom over a WebSocket and are pushed
 * to every tester at once (well under a second). Releases come from, fastest first: YOUR fight result on Torn's attack
 * page (~0.3 s, read from the page - see attackWatch), a status change in ANY tester's war list (~1 s), the Hub's own
 * 30 s read (backup). Numbered updates (seq) mean a late message can never undo a newer one; a dead connection shows
 * "⚠ Not live" and the full state is fetched again on every reconnect and whenever the tab comes back into view.
 * If a page refuses the WebSocket (iOS TornPDA always does), the script long-polls the Hub instead (GM_xmlhttpRequest /
 * PDA_httpPost): the Hub holds each request until the calls change (0.2.4). Other failures retry the WebSocket every 3 min.
 *
 * CAT (0.2.0, Dec 3 2026 - user: "Is there a way I can make this compatible with the CAT calling system while we
 * transition over to using the Suite as a primary method?" -> picked options 1 + 2, "Can there be a way to determine
 * what the user used to call the hit, Suite or CAT?" -> source labels; "1. Optional for now." (one Call column);
 * "2. Yes." (testers with CAT pass CAT's calls to the Hub); "3. Yes, it's fine." (pressing CAT's buttons))
 *   1. CAT's own column stays as it is. HB's column shows every call with its source: HB (amber) = made with HB Calls /
 *      the Suite (also when it was copied into CAT), CAT (blue) = made in CAT only. Testers who have CAT on their war
 *      list send what CAT shows as called to the Hub, so testers WITHOUT CAT see CAT calls too.
 *   2. Two-way: your HB call goes to the Hub first (first tap wins). Then, if CAT's button is on that row, HB presses it
 *      so CAT makes the call itself (with CAT's own login) and CAT-only members see it. If CAT says someone else has it,
 *      your HB call is cancelled ("called in CAT by X"). Cancel / switch press CAT's button the same way. Only on YOUR
 *      taps - nothing is pressed in CAT by itself.
 *   Layout (0.2.1, user picked "Option A"): CAT's CALL sits inside Torn's Attack cell and CAT fixes the other column
 *   widths, so a narrow list (PDA, small windows) has no room for HB's own column - there HB's Call takes CAT's CALL
 *   slot (CAT's CALL hidden, CAT keeps running and the two-way link keeps it in sync). Wide lists show both.
 *   Optional: "One Call column" = the CAT-slot layout at every width.
 *   HB NEVER reads CAT's login / saved token or talks to CAT's server: it only reads CAT's buttons on the war list
 *   (.call-button, my-call / other-call, the caller's name in data-tooltip) and clicks them.
 *   Checked against the user's saved war pages (CAT 1.9.174): .call-button inside .attack.cat-has-call, my-call /
 *   other-call / call-locked, data-call-state, data-tooltip = caller.
 *
 * TORN RULES: page reading (war list statuses, the fight result) only while this Torn tab is visible; nothing is ever
 * clicked or sent to Torn for you. IDENTITY: only the userID from Torn's page (#websocketConnectionData - its chat
 * token is NEVER read) -> the Hub's /cw/hello (checked against the member list). No API key is used or sent.
 *
 * CHANGES
 *   0.2.4 (Dec 4 2026, user's PDA log: "Live connection failed: blocked by the page (The operation is insecure.)" -
 *         iOS TornPDA never allows the WebSocket on Torn's page) the 2 s polling is now a LONG POLL: the Hub holds the
 *         request until the calls change and answers at once, with events (toasts, test log) like the WebSocket; your
 *         own taps go in their own quick request. A security block is no longer retried every 3 min.
 *   0.2.3 (Dec 4 2026, user's PDA log showed "polling" + 200-550ms taps; user picked "1 and 4") the "no live
 *         connection on this device" flag is no longer remembered forever: every page load tries the live connection,
 *         a device that has to poll retries it every 3 min, and the test log says why it failed. CAT's button is
 *         checked every 40 ms (was 150 ms), so "CAT confirmed" times are real.
 *   0.2.2 (Dec 4 2026, user's PDA screenshot) no tooltips (PDA left them stuck on screen: "we don't need any
 *         tooltips honestly"). Names in CAT's narrow CALL slot showed as "C…": user picked "C with the text shrinking
 *         of B when necessary" - two lines (name, then HB / CAT), the name's font shrinks to fit (9px -> 7px).
 *   0.2.1 (Dec 4 2026, user sent the war page with CAT + HB running: the narrow desktop list overflowed) CAT's CALL +
 *         rally buttons sit inside Torn's Attack cell, which HB had squeezed to 46px - rows with CAT now get an Attack
 *         cell as wide as its buttons (measured). CAT gives the other columns fixed widths, so narrow lists have no
 *         room for a second Call column: user picked "Option A" - on a list too narrow for both, HB's Call takes
 *         CAT's CALL slot (CAT's CALL hidden there, the two-way link keeps CAT in sync); wide lists keep both columns.
 *         "One Call column" now = that layout at every width. Reads CAT's data-call-state ("my:<caller>:<id>:" /
 *         "none:locked"). CAT allows one call per member and locks the other CALL buttons, so calling / switching
 *         cancels your old CAT call first and waits for CAT to unlock the new row before pressing it.
 *   0.2.0 (Dec 3 2026) CAT link (see "CAT" above): source labels HB / CAT on every call, CAT-only calls passed to
 *         the Hub for testers without CAT, two-way call / cancel / switch through CAT's own buttons, conflict =
 *         "called in CAT by X" (your HB call is cancelled), optional One Call column, CAT settings in the panel.
 *   0.1.1 (Dec 3 2026, user picked "#2 3 and 5" to increase responsiveness): the Hub never reads Torn while answering
 *         a tap (no more ~0.5 s spikes) and doesn't hold replies for its storage write; the test log splits each of
 *         your own calls into network time + Hub time, shows "Hub → you" for teammates' events, and the header shows
 *         the live ping to the Hub (measured every 20 s). Torn's war list: Call is now its OWN column before Attack
 *         (user: "The UI is also kinda broken with the layout." - it was squeezed into the Attack cell).
 *   0.1.0 (Dec 3 2026) first test build.
 * ===================================================================================================================== */
(function () {
    'use strict';
    const VERSION = '0.2.4';
    const HUB = 'https://hb-gate.heartbreakers.workers.dev';
    const FACTION_ID = 51384;
    const LOG = '[HB Calls]';
    try { if (window.top !== window.self) return; } catch (e) { return; }
    if (document.getElementById('hbc-panel')) return;

    // ---------------------------------------------------------------------------------------------------------------
    // STORAGE (GM_* when the manager has it, else localStorage) - keys hbc_* (separate from the Suite's hbs_*)
    // ---------------------------------------------------------------------------------------------------------------
    const store = {
        get(k, d) { try { if (typeof GM_getValue === 'function') { const v = GM_getValue('hbc_' + k); return v === undefined ? d : v; } } catch (e) { /* */ }
            try { const v = localStorage.getItem('hbc_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
        set(k, v) { try { if (typeof GM_setValue === 'function') { GM_setValue('hbc_' + k, v); return; } } catch (e) { /* */ }
            try { localStorage.setItem('hbc_' + k, JSON.stringify(v)); } catch (e) { /* */ } },
    };
    const num = v => Number(v) || 0;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const visible = () => document.visibilityState === 'visible';
    const hhmmss = t => new Date(t).toTimeString().slice(0, 8);

    // ---------------------------------------------------------------------------------------------------------------
    // HTTP to the Hub (PDA_httpPost on TornPDA, GM_xmlhttpRequest on desktop, fetch as a last resort)
    // ---------------------------------------------------------------------------------------------------------------
    function post(path, body) {
        const url = HUB + path, payload = JSON.stringify(body);
        return new Promise((resolve, reject) => {
            const done = (status, txt) => { let r = null; try { r = txt ? JSON.parse(txt) : null; } catch (e) { /* */ }
                if (!r) return reject(new Error('Hub error (' + (status || 'no response') + ')'));
                if (num(status) >= 400 || r.ok === false) return reject(new Error(r.error || 'Hub error (' + status + ')'));
                resolve(r); };
            if (typeof PDA_httpPost === 'function') {
                try { Promise.resolve(PDA_httpPost(url, { 'Content-Type': 'application/json' }, payload))
                    .then(r => done(r && r.status, (r && (r.responseText || r.response || r.body || r.text)) || ''))
                    .catch(() => reject(new Error('Hub unreachable'))); return; } catch (e) { /* fall through */ }
            }
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({ method: 'POST', url, data: payload, timeout: 15000, headers: { 'Content-Type': 'application/json' },
                    onload: r => done(r.status, r.responseText), onerror: () => reject(new Error('Hub unreachable')),
                    ontimeout: () => reject(new Error('Hub timed out')) });
                return;
            }
            fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json' } })
                .then(r => r.text().then(t => done(r.status, t))).catch(() => reject(new Error('Hub unreachable')));
        });
    }

    // ---------------------------------------------------------------------------------------------------------------
    // IDENTITY - only the userID from Torn's page. (#websocketConnectionData also holds Torn's chat token: it is never
    // read - only the digits after "userID" are taken from it.) Fallback: Torn's "uid" cookie.
    // ---------------------------------------------------------------------------------------------------------------
    function pagePid() {
        try { const n = document.getElementById('websocketConnectionData');
              const m = n && /"?userID"?\s*[:=]\s*"?(\d{1,9})/.exec(n.textContent || n.value || '');
              if (m) return num(m[1]); } catch (e) { /* */ }
        const c = /(?:^|;\s*)uid=(\d{1,9})/.exec(document.cookie || ''); return c ? num(c[1]) : 0;
    }
    let me = { pid: 0, name: '', lead: false }, token = null, tokenExp = 0;
    async function session() {
        if (token && tokenExp - Date.now() > 60e3) return token;
        const c = store.get('ses', null);
        if (c && c.pid === me.pid && num(c.exp) - Date.now() > 60e3) { token = c.token; tokenExp = c.exp; me.name = c.name || me.name; me.lead = !!c.lead; return token; }
        // [HB Calls] Hub API — /cw/hello: client-reported identity {pid, faction} -> session token (no key is ever sent)
        const r = await post('/cw/hello', { pid: me.pid, faction: FACTION_ID, name: '', ver: 'calls-' + VERSION });
        token = r.token; tokenExp = num(r.expires) || Date.now() + 12 * 3600e3; me.name = r.name || me.name; me.lead = !!r.is_leader;
        store.set('ses', { pid: me.pid, token, exp: tokenExp, name: me.name, lead: me.lead });
        return token;
    }

    // ---------------------------------------------------------------------------------------------------------------
    // STATE (from the Hub) + the local test log
    // ---------------------------------------------------------------------------------------------------------------
    const S = { seq: 0, wid: 0, fid: 0, start: 0, calls: {}, cat: {}, en: {}, ours: {}, testers: 0, offset: 0 };
    const logList = [];                                 // [{at, text, ms, slow}]
    const set = { sound: store.get('sound', true), vib: store.get('vib', true), hide: store.get('hide', false),
        // (0.2.0) CAT: show CAT's calls · also call / cancel in CAT when I use HB · one Call column (optional, off)
        catShow: store.get('catShow', true), catMirror: store.get('catMirror', true), catOne: store.get('catOne', false) };
    const myCall = () => { const k = Object.keys(S.calls).find(t => num(S.calls[t].pid) === me.pid); return k ? num(k) : 0; };
    const myLoc = () => { const o = S.ours[me.pid]; return o ? o[1] : 'Torn'; };
    const mySt = () => { const o = S.ours[me.pid]; return o ? o[0] : 'Okay'; };
    const enOf = tid => { const e = S.en[tid]; return e ? { st: e[0], loc: e[1], until: e[2] } : null; };
    // what the Call button can do for this target (before asking the Hub, which decides for real)
    function callable(tid, domSt) {
        const e = enOf(tid), st = domSt || (e && e.st) || 'Okay', loc = e ? e.loc : 'Torn';
        if (st === 'Traveling') return { ok: false, label: '—' };
        if (st === 'Federal' || st === 'Fallen') return { ok: false, label: '—' };
        if (loc !== myLoc()) return { ok: false, label: (loc === 'Torn' ? 'Torn' : loc) + ' only' };
        return { ok: true, queued: st === 'Hospital' || st === 'Jail' };
    }

    // ---------------------------------------------------------------------------------------------------------------
    // CONNECTION - WebSocket to the Hub's CallRoom; POST /calls/sync every 2 s when the page refuses the socket
    // ---------------------------------------------------------------------------------------------------------------
    let wsFails = 0;
    let ws = null, live = false, lastMsg = 0, polling = false, pollT = 0, hbT = 0, connecting = false, outQ = [];
    let rid = 0; const waiting = {};                    // rid -> {resolve, sent}
    let lastErr = '';
    function wsUrl() { return HUB.replace(/^http/, 'ws') + '/calls/ws?token=' + encodeURIComponent(token); }
    // (0.2.3, user's PDA showed "polling" with 200-550ms taps - "1 and 4") a device is NEVER marked "no live connection"
    // for good any more (0.1.x-0.2.2 remembered it forever after two failed tries - e.g. while a Hub deploy was down -
    // and never tried again). Now: try the live connection on every page load; if it fails twice, poll and try it again
    // every 3 min (while the page is visible). The reason it failed goes in the test log.
    let wsRetryT = 0, wsBlocked = false;
    async function connect() {
        if (connecting || (ws && ws.readyState <= 1)) return;
        connecting = true;
        try { await session(); } catch (e) { connecting = false; lastErr = 'Sign-in failed: ' + e.message; setLive(false); setTimeout(connect, 15000); return; }
        if (typeof WebSocket !== 'function') { connecting = false; addLog('Live connection not available here - polling', null); startPolling(); return; }
        let opened = false;
        // a socket that doesn't open: first try once more with a fresh session token, then poll (and retry later)
        const failed = why => { ws = null; connecting = false; token = null; store.set('ses', null);
            if (++wsFails >= 2) { wsFails = 0; addLog(`Live connection failed: ${why}`, null, wsBlocked ? 'long polling instead (this page never allows it)' : polling ? 'still long polling · next try in 3 min' : 'long polling instead · next try in 3 min'); startPolling(); }
            else setTimeout(connect, 1000); };
        // (0.2.4) "The operation is insecure" (iOS / TornPDA) = the page's security rules forbid it: no retries this page load
        try { ws = new WebSocket(wsUrl()); } catch (e) { connecting = false; ws = null; wsFails = 1; wsBlocked = true; failed('blocked by the page (' + (e && e.message || e) + ')'); return; }
        const openT = setTimeout(() => { if (!opened) { const w = ws; ws = null; try { w && w.close(); } catch (e) { /* */ } failed("didn't open within 8 s"); } }, 8000);
        ws.onopen = () => { opened = true; wsFails = 0; clearTimeout(openT); connecting = false; lastErr = '';
            if (polling) { polling = false; clearTimeout(pollT); clearTimeout(wsRetryT); addLog('Live connection up - polling stopped', null); }
            helloT0 = Date.now(); send({ t: 'hello' }); heartbeat(); };
        ws.onmessage = e => { lastMsg = Date.now(); if (e.data === 'pong') { if (pingAt) { pingMs = Date.now() - pingAt; pingAt = 0; drawPanel(); } return; } let m; try { m = JSON.parse(e.data); } catch (x) { return; } onIn(m); };
        ws.onclose = ev => { clearTimeout(openT); const was = ws; connecting = false; setLive(false);
            if (!opened) { if (was) failed(`closed before opening (code ${ev && ev.code}${ev && ev.reason ? ', ' + ev.reason : ''})`); return; }
            ws = null;
            if (ev && ev.code === 4000) { lastErr = 'Connected in another tab.'; return; }        // replaced by a newer tab
            setTimeout(connect, 2000); };
        ws.onerror = () => { lastErr = 'Live connection error.'; };
    }
    let pingAt = 0, pingMs = null;                       // (0.1.1) network round trip to the Hub's room (its auto "pong")
    function ping() { if (!ws || ws.readyState !== 1) return; pingAt = Date.now(); try { ws.send('ping'); } catch (e) { /* */ } }
    function heartbeat() {
        clearInterval(hbT); setTimeout(ping, 500);
        hbT = setInterval(() => {
            if (!ws || ws.readyState !== 1) return;
            ping();
            if (Date.now() - lastMsg > 45000) { setLive(false); try { ws.close(); } catch (e) { /* */ } }     // dead link
        }, 20000);
    }
    function startPolling() {
        if (!polling) { polling = true; setLive(false); pollRun(); }
        clearTimeout(wsRetryT);
        if (wsBlocked) return;                                               // (0.2.4) blocked for good on this page
        const retry = () => { if (!polling) return; if (visible()) connect(); else wsRetryT = setTimeout(retry, 30000); };
        wsRetryT = setTimeout(retry, 180e3);                                 // (0.2.3) try the live connection again
    }
    // (0.2.4, user's PDA log: "Live connection failed: blocked by the page (The operation is insecure.)") LONG POLL
    // instead of asking every 2 s: one request the Hub holds open (up to 15 s here) and answers the moment anything
    // changes, so other members' calls reach PDA right away. Your own taps / reports go in their own quick request
    // (flushOut) next to it. While the page is hidden: a plain check every 10 s.
    let lpBusy = false, flushT = 0, flushing = false;
    async function pollRun() {
        if (!polling || lpBusy) return;
        lpBusy = true; clearTimeout(pollT);
        let ok = true;
        try {
            await session();
            const out = S.seq ? [] : [{ t: 'hello' }];
            // [HB Calls] Hub API — /calls/sync long poll: held by the Hub until the calls change (no-WebSocket fallback)
            const r = await post('/calls/sync', { token, out, since: S.seq, wait: visible() ? 15 : 0 });
            lastMsg = Date.now();
            (r.in || []).forEach(onIn);
        } catch (e) { ok = false; lastErr = e.message; setLive(false); if (/bad_token/.test(e.message)) { token = null; store.set('ses', null); } }
        lpBusy = false;
        if (polling) pollT = setTimeout(pollRun, !ok ? 3000 : visible() ? 0 : 10000);
    }
    async function flushOut() {
        if (flushing || !outQ.length) return;
        flushing = true;
        const out = outQ.splice(0, 20);
        try {
            await session();
            helloT0 = Date.now();
            // [HB Calls] Hub API — /calls/sync: send your calls / cancels / reports now (answered right away)
            const r = await post('/calls/sync', { token, out, since: S.seq });
            lastMsg = Date.now();
            (r.in || []).forEach(onIn);
        } catch (e) { lastErr = e.message; if (/bad_token/.test(e.message)) { token = null; store.set('ses', null); } }
        flushing = false;
        if (outQ.length) flushOut();
    }
    function send(m) {
        if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(m)); return true; } catch (e) { /* */ } }
        if (polling) { outQ.push(m); clearTimeout(flushT); flushT = setTimeout(flushOut, 0); return true; }
        return false;
    }
    function ask(m) {
        return new Promise(resolve => {
            m.rid = ++rid; waiting[m.rid] = { resolve, sent: Date.now() };
            if (!send(m)) { delete waiting[m.rid]; return resolve({ ok: false, why: 'offline' }); }
            setTimeout(() => { if (waiting[m.rid]) { delete waiting[m.rid]; resolve({ ok: false, why: 'timeout' }); } }, 8000);
        });
    }
    let helloT0 = 0;
    function setLive(v) { live = v; drawAll(); }

    // ---------------------------------------------------------------------------------------------------------------
    // INCOMING
    // ---------------------------------------------------------------------------------------------------------------
    function onIn(m) {
        if (!m || !m.t) return;
        if (m.t === 'snap') {
            // clock offset only from a quick answer (a held long poll would skew it)
            const t1 = Date.now(); if (helloT0 && t1 - helloT0 < 3000) S.offset = num(m.now) - (helloT0 + t1) / 2; helloT0 = 0;
            if (num(m.seq) >= S.seq || !S.seq) {
                Object.assign(S, { seq: num(m.seq), wid: num(m.wid), fid: num(m.fid), start: num(m.start), calls: m.calls || {}, cat: m.cat || {}, en: m.en || {}, ours: m.ours || {}, testers: num(m.testers) });
                if (m.me) { if (m.me.lead != null) me.lead = !!m.me.lead; if (m.me.name) me.name = m.me.name; }   // null = the Hub hasn't read the member list yet
            }
            setLive(true); return;
        }
        if (m.t === 'up') {
            if (num(m.seq) <= S.seq) return;                         // older than what we have
            const gap = num(m.seq) > S.seq + 1 && S.seq;
            S.seq = num(m.seq); S.calls = m.calls || {}; if (m.cat) S.cat = m.cat;
            (m.ev || []).forEach(onEvent);
            if (gap) { helloT0 = Date.now(); send({ t: 'hello' }); }  // missed something: full state again
            drawAll(); return;
        }
        if (m.t === 'res') { const w = waiting[m.rid]; if (w) { delete waiting[m.rid]; m.rtt = Date.now() - w.sent; w.resolve(m); } return; }
    }
    const lat = at => Math.max(0, Math.round(Date.now() + S.offset - num(at)));
    const WHY = { t_hospital: 'went to hospital', t_jail: 'went to jail', t_federal: 'went to federal jail', t_traveling: 'started travelling',
        t_fallen: 'is no longer available', t_moved: 'moved country', hit: 'hit by a teammate (win)', win: 'hit (win)', cancel: 'cancelled', switch: 'switched target',
        leader: 'cleared by a leader', c_hospital: 'caller hospitalised', c_jail: 'caller jailed', c_federal: 'caller in federal jail',
        c_traveling: 'caller travelling', c_offline: 'caller offline 5+ min', c_fallen: 'caller unavailable' };
    function onEvent(e) {
        if (!e) return;
        const ms = lat(e.at);
        if (e.k === 'cat') {                                         // (0.2.0) CAT calls passed on by a tester with CAT
            if (num(e.rp) !== me.pid) addLog(e.stale ? `CAT call on ${e.tname} dropped (no CAT report for 2 min)` : `${e.by} ${e.on ? 'called' : 'released'} ${e.tname} in CAT`, e.stale ? null : ms, e.stale ? '' : 'CAT → a tester → Hub → you');
            return;
        }
        if (e.k === 'call') { if (num(e.byPid) !== me.pid) addLog(`${e.by} ${e.q ? 'queued' : 'called'} ${e.tname}`, ms, 'Hub → you'); return; }
        if (e.k === 'live') {
            addLog(`${e.tname} ${e.why === 'revived' ? 'was revived' : 'is out of hospital'} (${e.owner}'s queued call is live)`, ms, 'Hub → you');
            if (num(e.ownerPid) === me.pid) { toast(`🔔 ${e.tname} ${e.why === 'revived' ? 'was revived' : 'is out of hospital'}. Your queued call is live, hit now!`, 'q', 9000); alertMe(); }
            return;
        }
        if (e.k === 'rel') {
            addLog(`${e.tname} released: ${WHY[e.why] || e.why}${e.owner ? ` (${e.owner}'s call)` : ''}`, ms, 'Hub → you');
            const own = num(e.ownerPid) === me.pid;
            if (e.why === 'leader') toast(`${e.tname}'s call was cleared by leader ${e.by || ''}.`, 'inf');
            else if (own && e.why === 'win') toast(`✔ ${e.tname} released: you won.`, 'ok');
            else if (own && /^c_/.test(e.why)) toast(`Your call on ${e.tname} was released: ${e.why === 'c_offline' ? 'you were offline 5+ min' : 'you\'re ' + (WHY[e.why] || '').replace('caller ', '')}.`, 'inf');
            else if (own && /^t_|^hit$/.test(e.why)) toast(`${e.tname} released: ${WHY[e.why]}.`, 'inf');
        }
    }
    function addLog(text, ms, det) { logList.unshift({ at: Date.now(), text, ms, det }); logList.length = Math.min(logList.length, 30); }

    // ---------------------------------------------------------------------------------------------------------------
    // CALL / CANCEL / CLEAR (the Hub decides; the button says "Calling…" until it answers)
    // ---------------------------------------------------------------------------------------------------------------
    const pending = {};                                  // tid -> true while asking
    let armed = { tid: 0, until: 0 };                    // second tap = switch
    async function doCall(tid, tname, domSt) {
        tid = num(tid); if (!tid || pending[tid]) return;
        if (!live) return toast('Not live - calls are paused until the connection is back.', 'err');
        const c = callOf(tid, catRaw());
        if (c && c.mine) return c.src === 'HB' ? doCancel() : catCancelOwn(tid, tname);
        if (c) return toast(`${tname} is called by ${c.name}${c.src === 'CAT' ? ' in CAT' : ''}.`, 'err');
        const can = callable(tid, domSt);
        if (!can.ok) return toast(can.label === '—' ? `Can't call ${tname}: travelling.` : `Can't call ${tname}: they're ${can.label.replace(' only', '') === 'Torn' ? 'in Torn' : 'in ' + can.label.replace(' only', '')} and you're ${myLoc() === 'Torn' ? 'in Torn' : 'in ' + myLoc()}.`, 'err');
        const sw = armed.tid === tid && Date.now() < armed.until; armed = { tid: 0, until: 0 };
        pending[tid] = true; drawAll();
        const t0 = Date.now();
        // [HB Calls] Hub API — CallRoom "call": first tap wins (the Hub decides)
        const r = await ask({ t: 'call', tid, tname, tst: domSt || '', sw, name: me.name });
        delete pending[tid];
        if (r.ok) { const total = r.rtt != null ? r.rtt : Date.now() - t0, hubMs = num(r.pt);
            addLog(`Your call on ${tname} confirmed${r.q ? ' (queued)' : ''}`, total, `network ${Math.max(0, total - hubMs)}ms · Hub ${hubMs}ms`);
            if (!r.same) catMirror(tid, tname); }
        else {
            const MSG = { taken: `Couldn't call ${tname}: ${r.by} called them first.`, travel: `Can't call ${tname}: travelling.`,
                loc: `Can't call ${tname}: they're ${r.tloc === 'Torn' ? 'in Torn' : 'in ' + r.tloc} and you're ${r.cloc === 'Torn' ? 'in Torn' : 'in ' + r.cloc}.`,
                you: `You can't call while you're ${String(r.st || '').toLowerCase()}.`, cat: `Couldn't call ${tname}: called in CAT by ${r.by}.`, nowar: 'No ranked war right now.', gone: `Can't call ${tname}.`,
                offline: 'Not live - try again in a moment.', timeout: 'The Hub didn\'t answer - try again.' };
            if (r.why === 'have') { armed = { tid, until: Date.now() + 6000 }; toast(`You already have a call (${r.curName}). Tap Call on ${tname} again to switch.`, 'inf', 6000); }
            else toast(MSG[r.why] || 'Couldn\'t call - try again.', 'err');   // (0.1.1) "notyet" only for Clear, below
            if (r.why === 'taken') addLog(`You failed to call ${tname} (${r.by} first)`, r.rtt);
        }
        drawAll();
    }
    async function doCancel(quiet) {
        const t = myCall(), tn = t && S.calls[t] ? S.calls[t].tname : '';
        // [HB Calls] Hub API — CallRoom "cancel": release your call
        const r = await ask({ t: 'cancel' }); drawAll();
        // (0.2.0) cancel it in CAT too (only when CAT's button on that row shows it as your call)
        if (!quiet && r.ok && t && set.catMirror && catPress(t, 'my-call')) toast(`You cancelled ${tn}: cancelled in HB and CAT.`, 'inf');
    }
    // (0.2.0) your own call made in CAT (not HB): tapping it presses CAT's button to cancel it there
    function catCancelOwn(tid, tname) {
        if (set.catMirror && catPress(tid, 'my-call')) return toast(`Cancelled your CAT call on ${tname}.`, 'inf');
        toast(`That call on ${tname} was made in CAT - cancel it with CAT's button.`, 'inf');
    }
    async function doClear(tid) {
        // [HB Calls] Hub API — CallRoom "clear": a leader releases someone's call
        const r = await ask({ t: 'clear', tid: num(tid) });
        if (!r.ok) toast(r.why === 'leaders' ? 'Leaders only.' : r.why === 'notyet' ? 'The Hub is still reading the member list - try again in a few seconds.' : 'Couldn\'t clear that call.', 'err');
    }

    // ---------------------------------------------------------------------------------------------------------------
    // ★ BEST FREE TARGET - first uncalled, hittable target from the Suite's "Your targets" list (your own FF range)
    // ---------------------------------------------------------------------------------------------------------------
    function bestTarget() {
        const L = store.get('yt', null); if (!L || !Array.isArray(L.ids)) return null;
        const cr = catRaw();                                // (0.2.0) targets called in CAT aren't free either
        for (const x of L.ids) {
            const tid = num(x[0]); if (!tid || S.calls[tid] || cr[tid]) continue;
            const e = enOf(tid), st = (e && e.st) || x[2] || 'Okay';
            if (st !== 'Okay' && st !== 'Abroad') continue;
            if (((e && e.loc) || 'Torn') !== myLoc()) continue;
            return { tid, name: x[1], ff: x[3] };
        }
        return null;
    }

    // ---------------------------------------------------------------------------------------------------------------
    // TORN'S WAR LIST (factions.php - the enemy side): a Call button in each row's Attack cell + status reports
    // ---------------------------------------------------------------------------------------------------------------
    // ---------------------------------------------------------------------------------------------------------------
    // CAT (0.2.0) - reading and pressing CAT's buttons on Torn's war list. Never its login or its server.
    // ---------------------------------------------------------------------------------------------------------------
    const CAT = { on: false, since: 0, at: 0, local: {}, sent: '', sentAt: 0, everSeen: store.get('catSeen', false) };
    const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const catBtn = li => li && li.querySelector('.call-button');
    // what CAT's button says: {free, locked} | {mine, name} | {name} (someone else) - null when there's no CAT button.
    // (0.2.1, from the user's saved war pages, CAT 1.9.174) data-call-state = "none" | "none:locked" (CAT allows ONE call
    // per member: while you have one, every other CALL is disabled + .call-locked, tooltip "You already have an active
    // call") | "my:<caller>:<call id>:" (+ .my-call, data-tooltip = caller) | someone else's call (.other-call).
    function catRead(b) {
        if (!b) return null;
        const p = String(b.getAttribute('data-call-state') || '').split(':');
        if (b.classList.contains('my-call') || p[0] === 'my') return { mine: true, name: p[1] || me.name || 'You' };
        if (b.classList.contains('other-call') || (p[0] && p[0] !== 'none' && p[1])) {
            let n = p[0] && p[0] !== 'none' && p[1] ? p[1] : String(b.getAttribute('data-tooltip') || '').trim().replace(/^called by:?\s*/i, '').replace(/\s*\(.*$/, '');
            if (!n) n = String(b.textContent || '').trim();
            return { mine: false, name: n.slice(0, 40) || '?' };
        }
        return { free: true, locked: !!(b.disabled || b.classList.contains('call-locked')) };
    }
    // (0.2.1) is this list too narrow for HB's own Call column next to CAT? CAT gives names / FF / status / Attack fixed
    // widths, so the room needed is measured once in the two-column layout (names counted at 90px, + 40px for CAT's
    // L.Act strip at the right edge) and reused while the list is in the compact layout.
    function catNarrow(ul, li) {
        const w = li.clientWidth; if (!w) return ul.classList.contains('hbc-compact');
        if (!ul.classList.contains('hbc-compact')) {
            let need = 0;
            [...li.children].forEach(ch => { const cs = getComputedStyle(ch); if (cs.position === 'absolute' || cs.display === 'none') return;
                const m = (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0);
                need += (/member/.test(ch.className) ? 90 : ch.getBoundingClientRect().width) + m; });
            if (li.querySelector(':scope > .cat-la-col')) need += 40;
            CAT.need = Math.ceil(need);
        }
        return !!CAT.need && w < CAT.need;
    }
    function catRow(tid) { return [...document.querySelectorAll('li.enemy')].find(li => { const r = rowInfo(li); return r && r.tid === tid; }) || null; }
    // CAT calls as {tid: {name, tname, mine}}: this page's CAT buttons when they're here (freshest), else the Hub's copy
    function catRaw() {
        if (CAT.on && Date.now() - CAT.at < 15000) return CAT.local;
        const o = {}; Object.entries(S.cat || {}).forEach(([t, v]) => { const a = Array.isArray(v) ? v : [v, '']; o[t] = { name: a[0], tname: a[1], mine: same(a[0], me.name) }; });
        return o;
    }
    const catMap = () => set.catShow ? catRaw() : {};
    const showTags = () => set.catShow && (CAT.on || CAT.everSeen || Object.keys(S.cat || {}).length > 0);
    // one call per target as the buttons show it: HB first (an HB call copied into CAT is still HB), else CAT
    function callOf(tid, cm) {
        const h = S.calls[tid], c = (cm || catMap())[tid];
        if (h) return { src: 'HB', name: h.name, mine: num(h.pid) === me.pid, q: h.q, also: c && !same(c.name, h.name) ? c.name : '' };
        if (c) return { src: 'CAT', name: c.name, mine: !!c.mine, q: false, tname: c.tname };
        return null;
    }
    function catPress(tid, need) { const b = catBtn(catRow(tid)); if (b && b.classList.contains(need)) { b.click(); return true; } return false; }
    // after the Hub confirmed your HB call: press CAT's Call on the same row and watch what CAT says (up to 4 s)
    async function catMirror(tid, tname) {
        if (!set.catMirror) return;
        const b0 = catBtn(catRow(tid));
        if (!b0) { if (CAT.on || CAT.everSeen) toast(`Called ${tname} in HB. CAT isn't on this page, so CAT-only members won't see it.`, 'inf'); return; }
        let s0 = catRead(b0);
        if (s0.mine) { toast(`✔ Called ${tname} in HB and CAT.`, 'ok'); return; }
        if (!s0.free) { await catConflict(tid, tname, s0.name); return; }
        // (0.2.1) CAT allows one call per member and locks every other CALL while you have one: your old CAT call
        // (your previous HB target, or one you made in CAT itself) is cancelled first, then wait for CAT to unlock this row
        const old = [...document.querySelectorAll('li.enemy .call-button.my-call')].find(x => { const r = rowInfo(x.closest('li.enemy')); return r && r.tid !== tid; });
        if (old) old.click();                                                    // [HB Calls] CAT — uncall your old CAT call
        if (old || s0.locked) {
            const t1 = Date.now();
            while (Date.now() - t1 < 3000) { await sleep(40); s0 = catRead(catBtn(catRow(tid))) || s0; if (!s0.free || !s0.locked) break; }
            if (s0.mine) { toast(`✔ Called ${tname} in HB and CAT.`, 'ok'); return; }
            if (!s0.free) { await catConflict(tid, tname, s0.name); return; }
            if (s0.locked) { toast(`Called ${tname} in HB. CAT still shows your other call, so it wasn't called in CAT.`, 'inf'); return; }
        }
        // [HB Calls] CAT — presses CAT's own Call button (CAT sends the call with its own login; HB never sees it)
        const b1 = catBtn(catRow(tid)); if (!b1) return;
        b1.click();
        const t0 = Date.now();
        while (Date.now() - t0 < 4000) {
            await sleep(40);                                                 // (0.2.3) was 150 ms - the log showed "151ms" every time
            const s = catRead(catBtn(catRow(tid))); if (!s || s.free) continue;
            if (s.mine) { toast(`✔ Called ${tname} in HB and CAT.`, 'ok'); addLog(`CAT confirmed your call on ${tname}`, Date.now() - t0, 'CAT button → CAT'); return; }
            await catConflict(tid, tname, s.name); return;
        }
        toast(`Called ${tname} in HB. CAT didn't confirm in time - check CAT's button.`, 'inf');
    }
    async function catConflict(tid, tname, by) {
        if (myCall() === tid) await doCancel(true);
        toast(`Couldn't call ${tname}: called in CAT by ${by}. Your HB call was cancelled.`, 'err', 6000);
        addLog(`Your HB call on ${tname} lost to ${by} in CAT`, null);
    }

    const ST_OF = cl => /\bhospital\b/.test(cl) ? 'Hospital' : /\btraveling\b/.test(cl) ? 'Traveling' : /\babroad\b/.test(cl) ? 'Abroad'
        : /\bfederal\b/.test(cl) ? 'Federal' : /\bjail\b/.test(cl) ? 'Jail' : /\bokay\b/.test(cl) ? 'Okay' : '';
    const seen = {};                                    // tid -> last status this page showed (reports only real changes)
    let repT = 0, repQ = {};
    function rowInfo(li) {
        const a = li.querySelector('a[href*="user2ID="]') || li.querySelector('a[href*="profiles.php?XID="]');
        const m = a && /(?:user2ID|XID)=(\d+)/.exec(a.getAttribute('href') || ''); if (!m) return null;
        const sc = li.querySelector('[class*="status"]');
        const nameA = li.querySelector('a[href*="profiles.php?XID="]');
        const nm = (nameA && (nameA.getAttribute('aria-label') || '').replace(/^View profile of /, '')) || (nameA && nameA.textContent.trim()) || ('#' + m[1]);
        return { tid: num(m[1]), name: nm, st: sc ? ST_OF(sc.className) : '' };
    }
    function warListTick() {
        if (!/factions\.php/.test(location.href)) return;
        const rows = document.querySelectorAll('li.enemy');
        if (!rows.length) return;
        const best = bestTarget();
        // (0.2.0) CAT's buttons on this page (read only while you're looking at it)
        const cLocal = {}; let cFound = 0;
        rows.forEach(li => { const cb = catBtn(li); if (!cb) return; cFound++; const r = rowInfo(li); const c = r && catRead(cb);
            if (c && !c.free) cLocal[r.tid] = { name: c.name, mine: c.mine, tname: r.name }; });
        if (cFound && visible()) { if (!CAT.on) { CAT.on = true; CAT.since = Date.now();
                setTimeout(() => { try { warListTick(); } catch (e) { /* */ } }, 3200); }       // first report right after the 3 s wait
            CAT.at = Date.now(); CAT.local = cLocal;
            if (!CAT.everSeen) { CAT.everSeen = true; store.set('catSeen', true); } }
        else if (!cFound) CAT.on = false;
        const cm = catMap();
        rows.forEach(li => {
            const r = rowInfo(li); if (!r) return;
            // status change seen on this page -> the Hub (only while you're looking at it)
            if (r.st && visible() && seen[r.tid] !== r.st) { const was = seen[r.tid]; seen[r.tid] = r.st;
                const e = enOf(r.tid); if (was !== undefined || (e && e.st !== r.st)) repQ[r.tid] = r.st; }
            // (0.1.1, user: "The UI is also kinda broken with the layout." - the button was squeezed into Torn's narrow
            // Attack cell) its OWN "Call" column before Attack: the row becomes a flex row, Level / Score / Status /
            // Attack get fixed widths and the member column gives up the space (see .hbc-row in css()).
            let col = li.querySelector(':scope > .hbc-col'), b = col && col.querySelector('.hbc-cb');
            if (!col) { col = document.createElement('div'); col.className = 'hbc-col';
                b = document.createElement('button'); b.type = 'button'; b.className = 'hbc-cb'; col.appendChild(b);
                const atk = li.querySelector(':scope > [class*="attack"]'); if (atk) li.insertBefore(col, atk); else { const cl = li.querySelector(':scope > .clear'); li.insertBefore(col, cl || null); }
                li.classList.add('hbc-row');
                b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); const i = rowInfo(li); if (i) doCall(i.tid, i.name, i.st); }); }
            paintBtn(b, r.tid, r.st, cm);
            const c = callOf(r.tid, cm), other = c && !c.mine;
            li.classList.toggle('hbc-hide', !!(set.hide && other));
            li.classList.toggle('hbc-best', !!(best && best.tid === r.tid));
            li.classList.toggle('hbc-mine', !!(c && !other));
            // (0.2.1) CAT puts its CALL + rally buttons INSIDE Torn's Attack cell (.cat-has-call) and its L.Act column
            // floats at the row's right edge (.cat-la-col, absolute). Those rows get a wider Attack cell + room for L.Act.
            const atk = li.querySelector(':scope > [class*="attack"]'), cbtn = atk && atk.querySelector('.call-button');
            li.classList.toggle('hbc-cat', !!cbtn);
            // (0.2.1, user picked "Option A") a second HB button that sits in CAT's CALL slot - shown only when the
            // list is too narrow for HB's own column (.hbc-compact on the list), with CAT's CALL hidden there
            let bi = atk && atk.querySelector(':scope > .hbc-incell');
            if (cbtn && !bi) { bi = document.createElement('button'); bi.type = 'button'; bi.dataset.k = ' hbc-incell'; bi.className = 'hbc-cb hbc-incell';
                atk.insertBefore(bi, cbtn);
                bi.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); const i = rowInfo(li); if (i) doCall(i.tid, i.name, i.st); }); }
            if (bi) paintBtn(bi, r.tid, r.st, cm);
        });
        // (0.2.1) Option A: one list at a time - HB's own column when there's room, CAT's CALL slot when there isn't
        // (or always, with "One Call column" on)
        const ul0 = rows[0].closest('ul');
        const compact = !!(cFound && ul0 && (set.catOne || catNarrow(ul0, [...rows].find(li => li.offsetWidth) || rows[0])));
        if (ul0) ul0.classList.toggle('hbc-compact', compact);
        // the list changes width without any DOM change (window resize, PDA rotation, CAT's split handle): re-check then
        if (ul0 && cFound && !ul0.__hbcRO && window.ResizeObserver) { let rT = 0; ul0.__hbcRO = new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(() => { try { warListTick(); } catch (e) { /* */ } }, 150); }); ul0.__hbcRO.observe(ul0); }
        // (0.2.1) the Attack cell is as wide as what's in it (CAT's or HB's Call + rally + Attack), measured, so the
        // header and the rows line up
        if (cFound) {
            let w = 0;
            [...document.querySelectorAll('li.enemy.hbc-cat > [class*="attack"]')].slice(0, 6).forEach(a => {
                let sum = 0, n = 0; [...a.children].forEach(ch => { const cw = ch.offsetWidth; if (cw) { sum += cw; n++; } });
                w = Math.max(w, sum + Math.max(0, n - 1) * 4 + 6); });
            if (w > 30) { w = Math.min(140, Math.ceil(w)); if (CAT.atkW !== w) { CAT.atkW = w; document.documentElement.style.setProperty('--hbc-atk', w + 'px'); } }
        }
        // the header row above the enemy list gets the matching "Call" column (same flex layout as the rows)
        const list = rows[0].closest('ul');
        const head = list && list.previousElementSibling && !list.previousElementSibling.classList.contains('hbc-bar') ? list.previousElementSibling
            : list && list.previousElementSibling && list.previousElementSibling.previousElementSibling;
        if (head && !head.querySelector(':scope > .hbc-col') && head.querySelector(':scope > [class*="attack"]')) {
            const hc = document.createElement('div'); hc.className = 'hbc-col hbc-colh'; hc.textContent = 'Call';
            head.insertBefore(hc, head.querySelector(':scope > [class*="attack"]')); head.classList.add('hbc-row');
        }
        if (head && head.classList.contains('hbc-row')) {                    // (0.2.1) header matches CAT's row layout
            head.classList.toggle('hbc-cat', cFound > 0);
            head.classList.toggle('hbc-compact', compact);
        }
        // the strip above the enemy list: live state + Hide called
        if (list && !list.previousElementSibling?.classList?.contains('hbc-bar')) {
            const bar = document.createElement('div'); bar.className = 'hbc-bar';
            list.parentNode.insertBefore(bar, list);
            bar.addEventListener('change', e => { if (e.target.matches('[data-hide]')) { set.hide = e.target.checked; store.set('hide', set.hide); drawAll(); } });
        }
        const bar = list && list.previousElementSibling;
        if (bar && bar.classList.contains('hbc-bar')) {
            const hidden = [...rows].filter(li => li.classList.contains('hbc-hide')).length;
            const html = `<span class="${live ? 'hbc-ok' : 'hbc-bad'}">${live ? '● HB Calls live' : '⚠ HB Calls not live - calls paused'}</span>
                <label><input type="checkbox" data-hide${set.hide ? ' checked' : ''}> Hide called${set.hide && hidden ? ` (${hidden} hidden)` : ''}</label>${best ? '<span>★ = best free target</span>' : ''}${CAT.on ? '<span>CAT linked</span>' : ''}`;
            if (bar.dataset.h !== html) { bar.dataset.h = html; bar.innerHTML = html; }
        }
        if (Object.keys(repQ).length && live) { clearTimeout(repT); repT = setTimeout(() => {
            const list2 = Object.entries(repQ).map(([t, st]) => [num(t), st, 0]); repQ = {};
            // [HB Calls] Hub API — CallRoom "st": statuses this war list just showed (only changes)
            send({ t: 'st', list: list2 }); }, 300); }
        // (0.2.0, user "2. Yes") pass what CAT shows as called to the Hub - on a change, and every 30 s while anything
        // is called (so it doesn't go stale). Waits 3 s after CAT appears so its first load isn't sent as "nobody".
        if (CAT.on && visible() && live && Date.now() - CAT.since > 3000) {
            const list3 = Object.entries(cLocal).map(([t, c]) => [num(t), c.mine ? '' : c.name, c.mine ? 1 : 0, c.tname]).sort((a, b) => a[0] - b[0]);
            const key = JSON.stringify(list3);
            if (key !== CAT.sent || (list3.length && Date.now() - CAT.sentAt > 30000)) { CAT.sent = key; CAT.sentAt = Date.now();
                // [HB Calls] Hub API — CallRoom "cat": the calls CAT's buttons show on this war list
                send({ t: 'cat', list: list3, name: me.name }); }
        }
    }
    // (0.2.2) shrink the caller's name until it fits the narrow button (9px down to 7px, then it ends in "…")
    function fitName(b) {
        const n = b.querySelector('.hbc-cn'); if (!n) return;
        let fs = 9; n.style.fontSize = fs + 'px';
        while (fs > 7 && n.scrollWidth > n.clientWidth + 0.5) { fs -= 0.5; n.style.fontSize = fs + 'px'; }
        b.dataset.fit = '1';
    }
    function paintBtn(b, tid, domSt, cm) {
        const c = callOf(tid, cm), can = callable(tid, domSt);
        let cls = 'hbc-cb' + (b.dataset.k || ''), txt = 'Call', dis = false, src = '';
        if (pending[tid]) { cls += ' hbc-pend'; txt = 'Calling…'; }
        else if (c && c.mine) { cls += ' hbc-me'; txt = c.name || me.name || 'You'; src = c.src; }
        else if (c) { cls += ' hbc-them'; txt = c.name; src = c.src; }
        else if (!can.ok) { cls += ' hbc-no'; txt = can.label; dis = true; }
        else if (!live) { cls += ' hbc-no'; txt = 'Call'; dis = true; }
        // (0.2.2, user picked "C with the text shrinking of B when necessary") in CAT's narrow CALL slot a called
        // button has two lines: the caller's name, then HB / CAT under it; the name's font shrinks (9px -> 7px) to fit
        const two = !!(src && showTags() && (b.dataset.k || '').includes('incell'));
        if (two) cls += ' hbc-two';
        if (b.className !== cls) b.className = cls;
        // (0.2.0) source label: HB (amber) = HB Calls / the Suite, CAT (blue) = CAT only
        const html = two ? `<span class="hbc-cn">${esc(txt)}</span><i class="hbc-src2">${src}</i>`
            : `<span class="hbc-cn">${esc(txt)}</span>${src && showTags() ? `<b class="hbc-src hbc-s-${src.toLowerCase()}">${src}</b>` : ''}`;
        if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; b.dataset.fit = ''; }
        if (two && b.dataset.fit !== '1' && b.offsetWidth) fitName(b);        // only once it's on screen (measurable)
        b.disabled = dis;
        // (0.2.2, user: "Tooltips aren't disappearing, we don't need any tooltips honestly." - on PDA a title tooltip
        // stays on screen after a tap) no tooltips on the buttons
        if (b.hasAttribute('title')) b.removeAttribute('title');
    }

    // ---------------------------------------------------------------------------------------------------------------
    // THE SUITE'S WAR TAB (#hbs-panel): Call buttons on its target rows (added from outside - the Suite is unchanged),
    // and the order of its "Your targets" list is remembered for ★ Best free target.
    // ---------------------------------------------------------------------------------------------------------------
    function suiteTick() {
        const P = document.getElementById('hbs-panel'); if (!P) return;
        // "Your targets" = the Suite's normal rows (.hbs-wrow) or compact tiles (.hbs-wgrid a), in the order shown
        const yt = [];
        P.querySelectorAll('.hbs-wrow, .hbs-wgrid a').forEach(n => {
            const a = n.matches('a') ? n : n.querySelector('a[href*="user2ID="]'); const m = a && /user2ID=(\d+)/.exec(a.getAttribute('href') || ''); if (!m) return;
            const nm = (n.querySelector('.n a, b') || {}).textContent || ('#' + m[1]);
            const ff = /FF\s*([\d.]+)/.exec(n.textContent || ''); const st = /Hosp|Hospital/.test(n.textContent) ? 'Hospital' : /Travel/.test(n.textContent) ? 'Traveling' : 'Okay';
            yt.push([num(m[1]), nm.trim(), st, ff ? ff[1] : '']);
        });
        if (yt.length) { const old = store.get('yt', null); if (!old || JSON.stringify(old.ids) !== JSON.stringify(yt)) store.set('yt', { at: Date.now(), ids: yt }); }
        const best = bestTarget(), cm = catMap();
        P.querySelectorAll('.hbs-wrow, .hbs-prow, .hbs-wgrid a').forEach(n => {
            const a = n.matches('a') ? n : n.querySelector('a[href*="user2ID="]'); const m = a && /user2ID=(\d+)/.exec(a.getAttribute('href') || ''); if (!m) return;
            const tid = num(m[1]);
            let b = n.querySelector('.hbc-cb');
            if (!b) {
                b = document.createElement(n.matches('a') ? 'span' : 'button'); if (b.tagName === 'BUTTON') b.type = 'button';
                const nmEl = n.querySelector('.n a, .a .n, b');
                b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); doCall(tid, (nmEl && nmEl.textContent.trim()) || ('#' + tid), ''); });
                if (n.matches('a')) n.appendChild(b);
                else { const atk = n.querySelector('a.hbs-btn[href*="user2ID="]') || a; atk.parentNode.insertBefore(b, atk); }
            }
            paintBtn(b, tid, '', cm);
            n.classList.toggle('hbc-best', !!(best && best.tid === tid));
            const c = callOf(tid, cm); n.classList.toggle('hbc-hide', !!(set.hide && c && !c.mine));
        });
    }

    // ---------------------------------------------------------------------------------------------------------------
    // TORN'S ATTACK PAGE - read the fight result (only while visible) -> "win" releases the call at once.
    // (user Dec 3 2026: "Yes" to reading the result; "Any win, keep the call on a loss/stalemate/escape.")
    // TO VERIFY ON THE FIRST REAL FIGHT: this reads Torn's result text ("You hospitalized X" / "You mugged X" /
    // "You left X on the street"); the test log says "Fight result read: win" when it works.
    // ---------------------------------------------------------------------------------------------------------------
    let fightDone = false;
    function attackWatch() {
        const m = /sid=attack.*user2ID=(\d+)/.exec(location.href); if (!m) return;
        const tid = num(m[1]);
        let lookT = 0;
        const look = () => {
            if (fightDone || !visible()) return;
            const parts = [...document.querySelectorAll('[class*="dialog"], [class*="result"], [class*="title"]')].map(n => n.textContent);
            let txt = parts.join(' ').slice(0, 6000);
            if (!/\bYou\b/.test(txt)) { const root = document.getElementById('react-root') || document.querySelector('.content-wrapper'); txt = root ? (root.innerText || '').slice(0, 20000) : ''; }
            if (/\bYou (hospitali[sz]ed|mugged|left)\b/i.test(txt)) {
                fightDone = true;
                // [HB Calls] Hub API — CallRoom "win": your fight against this target ended in a win
                send({ t: 'win', tid }); addLog('Fight result read: win', 0);
            } else if (/\b(stalemate|you lost|escaped|took too long)\b/i.test(txt)) { fightDone = true; addLog('Fight result read: not a win - call kept', 0); }
        };
        new MutationObserver(() => { if (lookT) return; lookT = setTimeout(() => { lookT = 0; look(); }, 250); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    // ---------------------------------------------------------------------------------------------------------------
    // ALERTS - toast + short beep + vibration (PDA / phones), each optional
    // ---------------------------------------------------------------------------------------------------------------
    let audioCtx = null;
    function alertMe() {
        if (set.sound) { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.25); } catch (e) { /* */ } }
        if (set.vib) { try { navigator.vibrate && navigator.vibrate([150, 80, 150]); } catch (e) { /* */ } }
    }
    let toastBox = null;
    function toast(text, kind, ms) {
        if (!toastBox) { toastBox = document.createElement('div'); toastBox.id = 'hbc-toasts'; document.body.appendChild(toastBox); }
        const t = document.createElement('div'); t.className = 'hbc-toast hbc-' + (kind || 'inf'); t.textContent = text;
        toastBox.appendChild(t); setTimeout(() => t.remove(), ms || 4500);
        while (toastBox.children.length > 4) toastBox.firstChild.remove();
    }

    // ---------------------------------------------------------------------------------------------------------------
    // PANEL + LAUNCHER (house style; .torn-launcher like every script - auto-slot up the right edge, draggable,
    // remembers its spot, clamped on screen; the panel remembers its spot and whether it's open)
    // ---------------------------------------------------------------------------------------------------------------
    const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="#FFB454" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"/></svg>';
    let panel, bodyEl, launcher, collapsed = store.get('collapsed', true) !== false;
    function css() {
        const s = document.createElement('style'); s.id = 'hbc-css';
        s.textContent = `
        #hbc-panel{position:fixed;z-index:999990;width:300px;max-width:calc(100vw - 16px);max-height:calc(100vh - 80px);display:none;flex-direction:column;background:#14171c;color:#e7e9ec;
            border:1px solid #2a2f37;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.5);font:12px/1.4 Arial,Helvetica,sans-serif;}
        #hbc-panel.hbc-open{display:flex;}
        #hbc-panel .hbc-top{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #23272e;cursor:move;touch-action:none;user-select:none;}
        #hbc-panel .hbc-top b{color:#FFB454;flex:1;} #hbc-panel .hbc-x{background:none;border:0;color:#98a1ab;font-size:16px;cursor:pointer;padding:0 4px;}
        #hbc-panel .hbc-body{overflow:auto;padding:8px 10px;}
        #hbc-panel .hbc-card{border:1px solid #2a2f37;border-radius:9px;padding:7px;margin-bottom:7px;background:#181b21;}
        #hbc-panel .hbc-h{display:flex;justify-content:space-between;align-items:center;font-weight:bold;margin-bottom:4px;} #hbc-panel .hbc-h small{font-weight:normal;color:#98a1ab;}
        #hbc-panel .hbc-r{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:4px 0;border-top:1px solid #23272e;} #hbc-panel .hbc-r:first-of-type{border-top:0;}
        #hbc-panel .hbc-m{color:#98a1ab;font-size:11px;} #hbc-panel .hbc-q{color:#c9a6ff;font-size:11px;}
        #hbc-panel .hbc-btn{background:none;border:1px solid #FFB454;color:#FFB454;border-radius:6px;padding:2px 8px;font:11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        #hbc-panel .hbc-btn.g{border-color:#3a3f47;color:#98a1ab;} #hbc-panel .hbc-btn.red{border-color:#a55;color:#ff9b9b;}
        #hbc-panel .hbc-best{border:1px solid #FFB454;background:rgba(255,180,84,.07);border-radius:8px;padding:6px 8px;display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;}
        #hbc-panel .hbc-warn{border:1px solid #a55;background:#3a2222;color:#f2c9c9;border-radius:6px;padding:5px 7px;margin-bottom:7px;display:flex;justify-content:space-between;align-items:center;gap:6px;}
        #hbc-panel .hbc-log{display:grid;grid-template-columns:56px 1fr 44px;gap:3px 6px;font-size:10.5px;color:#c9ced4;}
        #hbc-panel .hbc-log .ms{text-align:right;color:#57d98a;} #hbc-panel .hbc-det{font-style:normal;color:#7d8590;font-size:10px;} #hbc-panel .hbc-log .ms.slow{color:#ffd454;}
        #hbc-panel label.hbc-set{display:flex;align-items:center;gap:6px;font-size:11px;color:#c9ced4;margin:3px 0;}
        .hbc-ok{color:#57d98a;} .hbc-bad{color:#ff7676;}
        .torn-launcher#hbc-launcher{position:fixed;z-index:999989;width:44px;height:44px;border-radius:50%;background:#14171c;border:2px solid #FFB454;display:none;align-items:center;
            justify-content:center;cursor:pointer;touch-action:none;box-shadow:0 2px 8px rgba(0,0,0,.5);}
        .torn-launcher#hbc-launcher.hbc-show{display:flex;}
        #hbc-launcher .hbc-dot{position:absolute;top:-4px;right:-4px;background:#7fb3ff;color:#14171c;border-radius:9px;font:bold 10px/16px Arial;min-width:16px;padding:0 3px;text-align:center;}
        #hbc-launcher .hbc-dot.off{background:#ff7676;}
        #hbc-launcher:hover::after{content:attr(data-dock-label);position:absolute;right:52px;white-space:nowrap;background:#14171c;color:#e7e9ec;border:1px solid #2a2f37;border-radius:6px;padding:3px 7px;font:11px Arial;}
        #hbc-toasts{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:999995;display:flex;flex-direction:column;gap:6px;width:min(340px,calc(100vw - 20px));pointer-events:none;}
        .hbc-toast{background:#1b2130;border-left:3px solid #7fb3ff;color:#cfe0ff;padding:7px 9px;border-radius:0 7px 7px 0;font:12px/1.35 Arial,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.45);}
        .hbc-toast.hbc-err{background:#241b1b;border-color:#ff7676;color:#f2c2c2;} .hbc-toast.hbc-ok{background:#1b2420;border-color:#57d98a;color:#bfe8cf;}
        .hbc-toast.hbc-q{background:#221b2c;border-color:#c9a6ff;color:#e4d4ff;}
        /* Torn's war list + the Suite's rows */
        /* (0.1.1) Torn's war list: own Call column. The row is a flex row; fixed widths for Level / Score / Status /
           Call / Attack, the member column shrinks; anything else other scripts add (TornTools' "Stats Estimate"
           line etc.) wraps onto its own full-width line below, as before. */
        .hbc-row{display:flex !important;flex-wrap:wrap;align-items:center;}
        .hbc-row > [class*="member"]{flex:1 1 0 !important;width:auto !important;min-width:0 !important;overflow:hidden;}
        .hbc-row > [class*="level"]{flex:0 0 36px !important;width:36px !important;box-sizing:border-box;}
        .hbc-row > [class*="points"]{flex:0 0 44px !important;width:44px !important;box-sizing:border-box;}
        .hbc-row > [class*="status"]{flex:0 0 58px !important;width:58px !important;box-sizing:border-box;}
        .hbc-row > [class*="attack"]{flex:0 0 46px !important;width:46px !important;box-sizing:border-box;}
        .hbc-row > .hbc-col{flex:0 0 68px;width:68px;box-sizing:border-box;padding:0 3px;display:flex;align-items:center;justify-content:center;align-self:stretch;}
        .hbc-row > .hbc-colh{font-weight:bold;}
        .hbc-row > .clear{display:none !important;}
        /* (0.2.1, user's saved war page with CAT 1.9.174) CAT's CALL + rally buttons live INSIDE Torn's Attack cell
           (.cat-has-call), so with CAT that cell gets the measured width of its buttons (--hbc-atk), and CAT's L.Act
           (absolute, right edge) gets 48px of room so nothing overlaps it. One Call column hides CAT's CALL button. */
        .hbc-row.hbc-cat > [class*="attack"]{flex:0 0 var(--hbc-atk,96px) !important;width:var(--hbc-atk,96px) !important;overflow:hidden !important;}
        /* (0.2.1) Option A: on a list too narrow for both (or with One Call column on), HB's Call takes CAT's CALL slot */
        .hbc-cb.hbc-incell{display:none !important;}
        ul.hbc-compact > li.enemy .hbc-cb.hbc-incell{display:inline-flex !important;flex:0 0 52px;width:52px;max-width:52px;height:22px;margin:0;}
        ul.hbc-compact > li.enemy .hbc-cb.hbc-incell.hbc-two{flex-direction:column;justify-content:center;gap:0;height:28px;padding:0 2px;line-height:1.1;}
        .hbc-cb.hbc-two .hbc-cn{display:block;width:100%;text-align:center;white-space:nowrap;font-size:9px;}
        .hbc-cb.hbc-two .hbc-src2{font-style:normal;font-size:7.5px;font-weight:bold;opacity:.85;}
        ul.hbc-compact > li.enemy > .hbc-col, .hbc-row.hbc-compact > .hbc-col{display:none !important;}
        .desc-wrap ul.hbc-compact > li.enemy .call-button, ul.hbc-compact > li.enemy .call-button{display:none !important;}
        .hbc-row > :not([class*="member"]):not([class*="level"]):not([class*="points"]):not([class*="status"]):not([class*="attack"]):not(.hbc-col):not(.clear):not([style*="flex: 0 0"]):not(.cat-la-col):not(.cat-la-header){flex:0 0 100% !important;}
        .hbc-col .hbc-cb{width:100%;max-width:100%;padding:0 3px;font-size:10px;}
        .hbc-cb{display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 1 auto;min-width:0;max-width:86px;height:20px;padding:0 6px;margin:0;border-radius:3px;font:bold 10.5px/18px Arial,sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;
            text-overflow:ellipsis;background:#444;border:1px solid #777;color:#eee;touch-action:manipulation;box-sizing:border-box;}
        .hbc-cb .hbc-cn{overflow:hidden;text-overflow:ellipsis;min-width:0;}
        .hbc-src{flex:0 0 auto;font:bold 8.5px/12px Arial,sans-serif;border-radius:3px;padding:0 3px;}
        .hbc-s-hb{background:#FFB454;color:#2a1a00;} .hbc-s-cat{background:#8fb0ff;color:#0d1a3a;}
        .hbc-cb.hbc-me{background:#2f7d32;border-color:#4caf50;color:#fff;} .hbc-cb.hbc-them{background:#9a2a2a;border-color:#c44;color:#fff;}
        .hbc-cb.hbc-pend{border-style:dashed;color:#cfd8e6;background:#3a3f47;} .hbc-cb.hbc-no{background:transparent;border-color:#555;color:#777;font-weight:normal;cursor:default;}
        li.enemy.hbc-hide,.hbc-hide{display:none !important;}
        li.enemy.hbc-best{box-shadow:inset 3px 0 0 #FFB454;}
        .hbc-bar{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:4px 8px;font:11px Arial,sans-serif;color:#bbb;background:#262626;border-bottom:1px solid #3a3a3a;}
        .hbc-bar label{display:flex;align-items:center;gap:4px;cursor:pointer;}
        #hbs-panel .hbs-wgrid a .hbc-cb{display:flex;margin-top:3px;max-width:100%;}
        #hbs-panel .hbc-best{box-shadow:inset 3px 0 0 #FFB454;}
        #hbs-panel .hbs-wrow .hbc-cb,#hbs-panel .hbs-prow .hbc-cb{flex:0 0 auto;margin-right:4px;height:24px;line-height:22px;}`;
        document.head.appendChild(s);
    }
    function buildPanel() {
        panel = document.createElement('div'); panel.id = 'hbc-panel';
        panel.innerHTML = `<div class="hbc-top"><b>📞 HB Calls (Test)</b><span data-st></span><button type="button" class="hbc-x" data-min aria-label="Minimize">–</button></div><div class="hbc-body"></div>`;
        document.body.appendChild(panel);
        bodyEl = panel.querySelector('.hbc-body');
        const p = store.get('panelPos', null);
        panel.style.left = (p ? p.left : Math.max(8, window.innerWidth - 320)) + 'px'; panel.style.top = (p ? p.top : 80) + 'px';
        panel.querySelector('[data-min]').addEventListener('click', () => setCollapsed(true));
        // drag by the header (pointer events - mouse + touch)
        const h = panel.querySelector('.hbc-top'); let d = null;
        h.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = panel.getBoundingClientRect(); d = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; try { h.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
        h.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; e.preventDefault();
            panel.style.left = clamp(e.clientX - d.dx, 0, window.innerWidth - panel.offsetWidth) + 'px'; panel.style.top = clamp(e.clientY - d.dy, 0, window.innerHeight - 40) + 'px'; });
        const end = e => { if (!d || e.pointerId !== d.id) return; d = null; store.set('panelPos', { left: parseInt(panel.style.left, 10), top: parseInt(panel.style.top, 10) }); };
        h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
        bodyEl.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cancel != null) doCancel();
            else if (b.dataset.clear) doClear(b.dataset.clear);
            else if (b.dataset.best) doCall(num(b.dataset.best), b.dataset.bn, '');
            else if (b.dataset.retry != null) { wsFails = 0; connect(); }
        });
        bodyEl.addEventListener('change', e => {
            const i = e.target;
            if (i.matches('[data-hide]')) { set.hide = i.checked; store.set('hide', set.hide); }
            if (i.matches('[data-sound]')) { set.sound = i.checked; store.set('sound', set.sound); }
            if (i.matches('[data-vib]')) { set.vib = i.checked; store.set('vib', set.vib); }
            if (i.matches('[data-catshow]')) { set.catShow = i.checked; store.set('catShow', set.catShow); }
            if (i.matches('[data-catmirror]')) { set.catMirror = i.checked; store.set('catMirror', set.catMirror); }
            if (i.matches('[data-catone]')) { set.catOne = i.checked; store.set('catOne', set.catOne); CAT.atkW = 0; setTimeout(() => { try { warListTick(); } catch (e) { /* */ } }, 50); }
            drawAll();
        });
    }
    function clampPanel() { if (!panel) return; panel.style.left = clamp(parseInt(panel.style.left, 10) || 0, 0, Math.max(0, window.innerWidth - panel.offsetWidth)) + 'px';
        panel.style.top = clamp(parseInt(panel.style.top, 10) || 0, 0, Math.max(0, window.innerHeight - 60)) + 'px'; }
    const launcherDragged = () => { const p = store.get('launchPos', null); return !!(p && Number.isFinite(p.left)); };
    const isDocked = () => launcher && launcher.parentElement !== document.body;     // adopted by Torn Dock / the Suite's dock
    function buildLauncher() {
        launcher = document.createElement('div'); launcher.className = 'torn-launcher'; launcher.id = 'hbc-launcher';
        launcher.innerHTML = ICON + '<span class="hbc-dot" data-dot></span>';
        launcher.dataset.dockIcon = ICON; launcher.dataset.dockLabel = 'HB Calls (Test)';
        launcher.setAttribute('role', 'button'); launcher.setAttribute('aria-label', 'HB Calls (Test)');
        document.body.appendChild(launcher);
        if (launcherDragged()) { const p = store.get('launchPos'); launcher.style.left = p.left + 'px'; launcher.style.top = p.top + 'px'; }
        let d = null, sup = false;
        launcher.addEventListener('pointerdown', e => { if (isDocked()) return; const r = launcher.getBoundingClientRect(); d = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false }; });
        launcher.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return;
            if (!d.moved) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return; d.moved = true; try { launcher.setPointerCapture(e.pointerId); } catch (x) { /* */ } }
            e.preventDefault(); const s = launcher.offsetWidth;
            launcher.style.left = clamp(e.clientX - d.dx, 0, window.innerWidth - s) + 'px'; launcher.style.top = clamp(e.clientY - d.dy, 0, window.innerHeight - s) + 'px'; });
        const end = e => { if (!d || e.pointerId !== d.id) return; if (d.moved) { sup = true; store.set('launchPos', { left: parseInt(launcher.style.left, 10), top: parseInt(launcher.style.top, 10) }); } d = null; };
        launcher.addEventListener('pointerup', end); launcher.addEventListener('pointercancel', end);
        launcher.addEventListener('click', e => { if (sup) { sup = false; e.preventDefault(); return; } setCollapsed(false); });
    }
    function placeLauncher() {
        if (!launcher || isDocked() || !launcher.classList.contains('hbc-show')) return;
        if (launcherDragged()) { const s = launcher.offsetWidth || 44;
            launcher.style.left = clamp(parseInt(launcher.style.left, 10) || 0, 0, window.innerWidth - s) + 'px'; launcher.style.top = clamp(parseInt(launcher.style.top, 10) || 0, 0, window.innerHeight - s) + 'px'; return; }
        const size = launcher.offsetWidth || 44, gap = 10, x = window.innerWidth - size - 12;
        const others = [...document.querySelectorAll('.torn-launcher')].filter(n => n !== launcher && n.parentElement === document.body && n.getClientRects().length).map(n => n.getBoundingClientRect());
        for (let i = 0; i < 30; i++) { const y = window.innerHeight - size - 90 - i * (size + gap); if (y < 0) break;
            if (!others.some(r => !(x + size <= r.left || x >= r.right || y + size <= r.top || y >= r.bottom))) { launcher.style.left = x + 'px'; launcher.style.top = y + 'px'; return; } }
        launcher.style.left = x + 'px'; launcher.style.top = Math.max(0, window.innerHeight - size - 90) + 'px';
    }
    function setCollapsed(v) {
        collapsed = v; store.set('collapsed', v);
        panel.classList.toggle('hbc-open', !v); launcher.classList.toggle('hbc-show', v);
        if (v) placeLauncher(); else { clampPanel(); drawPanel(); }
    }

    // ---------------------------------------------------------------------------------------------------------------
    // DRAWING
    // ---------------------------------------------------------------------------------------------------------------
    let drawT = 0;
    function drawAll() { clearTimeout(drawT); drawT = setTimeout(() => { try { warListTick(); } catch (e) { console.warn(LOG, e); } try { suiteTick(); } catch (e) { console.warn(LOG, e); } drawPanel(); drawLauncher(); }, 30); }
    function drawLauncher() {
        if (!launcher) return; const dot = launcher.querySelector('[data-dot]'), n = Object.keys(S.calls).length;
        dot.textContent = live ? (n || '') : '!'; dot.className = 'hbc-dot' + (live ? '' : ' off'); dot.style.display = live && !n ? 'none' : '';
    }
    function drawPanel() {
        if (!panel || collapsed) return;
        const st = panel.querySelector('[data-st]');
        st.innerHTML = live ? `<span class="hbc-ok" style="font-size:10.5px">● live · ${S.testers || 1} tester${S.testers === 1 ? '' : 's'}${pingMs != null && !polling ? ` · ping ${pingMs}ms` : ''}${polling ? ' · long poll' : ''}</span>` : '<span class="hbc-bad" style="font-size:10.5px">● not live</span>';
        let h = '';
        if (!me.pid) h += '<div class="hbc-warn"><span>Couldn\'t find your player ID on this page yet.</span></div>';
        if (!live) h += `<div class="hbc-warn"><span>⚠ Not live - calls may be out of date. ${esc(lastErr || 'Reconnecting…')}</span><button type="button" class="hbc-btn red" data-retry>Retry</button></div>`;
        if (live && !S.wid) h += '<div class="hbc-card hbc-m">No ranked war is matched right now - calling opens when one is.</div>';
        const best = bestTarget();
        if (S.wid) h += best ? `<div class="hbc-best"><span>★ Best free target: <b>${esc(best.name)}</b>${best.ff ? ` · FF ${esc(best.ff)}` : ''}</span><button type="button" class="hbc-btn" data-best="${best.tid}" data-bn="${esc(best.name)}">Call</button></div>`
            : `<div class="hbc-card hbc-m">★ Best free target: ${store.get('yt', null) ? 'nobody free in your targets right now.' : 'open the Suite\'s War tab once so this can read your "Your targets" list.'}</div>`;
        const mt = myCall(), mc = mt && S.calls[mt];
        h += `<div class="hbc-card"><div class="hbc-h">Your call<small>1 per member</small></div>${mc ? `<div class="hbc-r"><span><b>${esc(mc.tname)}</b> ${mc.q ? `<span class="hbc-q">· queued${(() => { const e = enOf(mt); return e && e.until ? ' · out in ' + mmss(e.until - Math.floor((Date.now() + S.offset) / 1000)) : ''; })()}</span>` : `<span class="hbc-m">· ${esc((enOf(mt) || {}).st || 'Okay')}</span>`}</span><button type="button" class="hbc-btn g" data-cancel>Cancel</button></div>`
            : '<div class="hbc-m">None - tap Call on a target in Torn\'s war list or the Suite\'s War tab.</div>'}
            <div class="hbc-m" style="margin-top:3px">Released on a win or when they become unavailable; also if you're hospitalised, jailed, travelling or offline 5+ min.</div></div>`;
        // (0.2.0) HB calls + calls made in CAT only, each with its source label
        const cm = catMap(), tags = showTags();
        const all = Object.entries(S.calls).map(([t, c]) => [t, Object.assign({ src: 'HB', mine: num(c.pid) === me.pid }, c)]).sort((a, b) => num(a[1].at) - num(b[1].at));
        Object.entries(cm).forEach(([t, c]) => { if (!S.calls[t]) all.push([t, { src: 'CAT', name: c.name, tname: c.tname || ('#' + t), mine: !!c.mine }]); });
        const nCat = all.filter(x => x[1].src === 'CAT').length;
        const shown = set.hide ? all.filter(([, c]) => c.mine) : all;
        const tag = s => tags ? `<b class="hbc-src hbc-s-${s.toLowerCase()}">${s}</b>` : '';
        h += `<div class="hbc-card"><div class="hbc-h">Team calls<small>${all.length}${tags ? ` · ${all.length - nCat} HB · ${nCat} CAT` : ' active'}</small><label class="hbc-set" style="margin:0"><input type="checkbox" data-hide${set.hide ? ' checked' : ''}> Hide called</label></div>
            ${shown.map(([t, c]) => { const e = enOf(t); return `<div class="hbc-r"><span>${esc(c.tname)} <span class="hbc-m">← ${c.mine ? 'you' : esc(c.name)}${c.loc && c.loc !== 'Torn' ? ' · ' + esc(c.loc) : ''}</span></span>
                <span style="display:flex;gap:4px;align-items:center">${c.src === 'HB' && me.lead && !c.mine ? `<button type="button" class="hbc-btn red" data-clear="${t}">Clear</button>` : `<span class="${c.q ? 'hbc-q' : 'hbc-m'}">${c.q ? 'queued' : esc((e && e.st) || 'Okay')}</span>`}${tag(c.src)}</span></div>`; }).join('') || '<div class="hbc-m">No calls.</div>'}
            ${me.lead ? '<div class="hbc-m" style="margin-top:3px">Clear = leader override (HB calls only).</div>' : ''}</div>`;
        h += `<div class="hbc-card"><div class="hbc-h">Test log<small>how fast each event reached you</small></div>${logList.length ? `<div class="hbc-log">${logList.slice(0, 15).map(l => `<span>${hhmmss(l.at)}</span><span>${esc(l.text)}${l.det ? `<br><i class="hbc-det">${esc(l.det)}</i>` : ''}</span><span class="ms${l.ms != null && l.ms > 2000 ? ' slow' : ''}">${l.ms == null ? '' : l.ms >= 1000 ? (l.ms / 1000).toFixed(1) + 's' : l.ms + 'ms'}</span>`).join('')}</div>` : '<div class="hbc-m">Nothing yet.</div>'}</div>`;
        h += `<div class="hbc-card"><div class="hbc-h">Settings</div>
            <label class="hbc-set"><input type="checkbox" data-sound${set.sound ? ' checked' : ''}> Sound when your queued target comes out</label>
            <label class="hbc-set"><input type="checkbox" data-vib${set.vib ? ' checked' : ''}> Vibrate (phones / PDA)</label>
            <div class="hbc-h" style="margin-top:6px">CAT<small>${CAT.on ? 'found on this page' : CAT.everSeen ? 'not on this page' : 'not seen yet'}</small></div>
            <label class="hbc-set"><input type="checkbox" data-catshow${set.catShow ? ' checked' : ''}> Show CAT's calls</label>
            <label class="hbc-set"><input type="checkbox" data-catmirror${set.catMirror ? ' checked' : ''}> Also call / cancel in CAT when I use HB</label>
            <label class="hbc-set"><input type="checkbox" data-catone${set.catOne ? ' checked' : ''}> One Call column (HB's Call in CAT's slot)</label>
            <div class="hbc-m">Narrow lists (PDA, small windows) do this by themselves.</div>
            <div class="hbc-m">HB never reads your CAT login. It only reads and presses CAT's buttons on the war list.</div>
            <div class="hbc-m">v${VERSION} · test module - works alongside the Heart Breakers Suite.</div></div>`;
        if (bodyEl.dataset.h !== h) { const top = bodyEl.scrollTop; bodyEl.dataset.h = h; bodyEl.innerHTML = h; bodyEl.scrollTop = top; }
    }
    const mmss = s => { s = Math.max(0, num(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

    // ---------------------------------------------------------------------------------------------------------------
    // START
    // ---------------------------------------------------------------------------------------------------------------
    function init() {
        try { const mt = document.createElement('meta'); mt.name = 'hb-script'; mt.content = 'HB Calls (Test)'; mt.dataset.version = VERSION; (document.head || document.documentElement).appendChild(mt); } catch (e) { /* */ }
        css(); buildPanel(); buildLauncher(); setCollapsed(collapsed);
        window.addEventListener('resize', () => { clampPanel(); placeLauncher(); });
        // re-slot the launcher when other scripts' launchers appear
        let slotT = 0; new MutationObserver(() => { if (launcherDragged() || slotT) return; slotT = setTimeout(() => { slotT = 0; placeLauncher(); }, 200); }).observe(document.body, { childList: true });
        // Torn's war list + the Suite's panel redraw often: re-attach the buttons right away (debounced)
        let obsT = 0; new MutationObserver(muts => {
            if (muts.every(m => m.target.closest && (m.target.closest('#hbc-panel') || m.target.closest('.hbc-cb') || m.target.closest('#hbc-toasts')))) return;
            clearTimeout(obsT); obsT = setTimeout(() => { try { warListTick(); } catch (e) { /* */ } try { suiteTick(); } catch (e) { /* */ } }, 120);
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        document.addEventListener('visibilitychange', () => { if (visible() && (ws && ws.readyState === 1)) { helloT0 = Date.now(); send({ t: 'hello' }); }
            if (visible() && polling && !lpBusy) { clearTimeout(pollT); pollRun(); }               // (0.2.4) back to the long poll at once
            drawAll(); });
        setInterval(() => { if (visible() && (ws && ws.readyState === 1 || polling)) { helloT0 = Date.now(); send({ t: 'hello' }); } }, 5 * 60e3);   // full state now and then
        setInterval(() => { if (!collapsed) drawPanel(); }, 1000);                                             // countdowns
        setInterval(() => { if (visible()) { try { warListTick(); } catch (e) { /* */ } } }, 10000);           // (0.2.0) CAT report heartbeat
        attackWatch();
        // who am I (the userID from the page) -> the Hub
        let tries = 0;
        (function findMe() {
            me.pid = pagePid();
            if (!me.pid) { if (++tries < 30) setTimeout(findMe, 2000); drawAll(); return; }
            connect();
        })();
        console.log(LOG, 'loaded', VERSION, typeof PDA_httpPost === 'function' ? '(TornPDA)' : '(desktop)');
    }
    if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
