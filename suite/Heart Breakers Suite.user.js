// ==UserScript==
// @name         Heart Breakers Suite
// @namespace    S1SEVEN.suite
// @version      0.3.46.66
// @description  One centralized "Suite" of scripts for Heart Breakers.
// @author       Chris5295 [974757]
// @match        https://www.torn.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @connect      hb-gate.heartbreakers.workers.dev
// @connect      api.torn.com
// @connect      raw.githubusercontent.com
// @connect      ffscouter.com
// @run-at       document-idle
// @noframes
// @sandbox      DOM
// @homepageURL  https://greasyfork.org/en/scripts/605562-heart-breakers-suite
// @supportURL   https://greasyfork.org/en/scripts/605562-heart-breakers-suite/feedback
// @downloadURL  https://raw.githubusercontent.com/S1SEVEN17/HeartBreakersSite/suite-test/suite/Heart%20Breakers%20Suite.user.js
// @updateURL    https://raw.githubusercontent.com/S1SEVEN17/HeartBreakersSite/suite-test/suite/Heart%20Breakers%20Suite.user.js
// ==/UserScript==


(function () {
    'use strict';

    const SCRIPT_NAME = 'HB Suite';
    const VERSION = '0.3.46.66';
    const LOG = '[HBSuite]';
    const HUB_BASE = 'https://hb-gate.heartbreakers.workers.dev';
    const API_COMMENT = 'HBSuite';
    const PDA_KEY = '###PDA-APIKEY###';
    const isPDA = () => typeof PDA_httpGet === 'function' && !PDA_KEY.includes('###');
    const CACHE_MS = 5 * 60 * 1000;
    const MIN_HITS = 10;
    const READY_POLL_MS = 60000;
    const OC_SHARE_MS = 6 * 3600000;
    const OC_SHARE_MS_OLD = 3600000;
    const SHARE_PING_MS = 120000;
    const SHARE_READY_MS = 60000;

    const K = {
        key: 'hbs_key',
        session: 'hbs_session',
        collapsed: 'hbs_collapsed',
        panelPos: 'hbs_panel_pos',
        panelSize: 'hbs_panel_size',
        launchPos: 'hbs_launch_pos',
        tab: 'hbs_tab',
        pay: 'hbs_pay_settings',
        presets: 'hbs_pay_presets',
        paid: 'hbs_paid_',
        rcpt: 'hbs_rcpt_',
        share: 'hbs_share',
        shareMig: 'hbs_share_mig255',
        ocShareAt: 'hbs_share_ocat',
        sharePingAt: 'hbs_share_pingat',
        shareDay: 'hbs_share_day',
        ocCurSig: 'hbs_oc_cur_sig',
        myOcSync: 'hbs_myoc_sync',
        ocAlAck: 'hbs_oc_al_ack',
        ntfAlAck: 'hbs_ntf_al_ack',
        ocAlToast: 'hbs_oc_al_toast',
        dockOn: 'hbs_dock_on',
        dockNote: 'hbs_dock_note',
        ocJoinToast: 'hbs_oc_join_toast',
        alertsV: 'hbs_alerts_v',
        busSeen: 'hbs_bus_seen',
        ocMeSig: 'hbs_oc_me_sig',
        feedDoneAt: 'hbs_feed_done_at',
        feedOn: 'hbs_feed_on',
        feedAt: 'hbs_feed_at',
        feedNo: 'hbs_feed_no',
        ocTag: 'hbs_share_octag',
        mods: 'hbs_mods',
        cwTok: 'hbs_cw_token',
        cwStats: 'hbs_cw_stats',
        cwSnap: 'hbs_cw_snap',
        ffKey: 'hbs_ff_key',
        warRange: 'hbs_war_range',
        warFF: 'hbs_war_ff',
        warMine: 'hbs_war_mine',
        warPace: 'hbs_war_pace',
        termHide: 'hbs_term_hide',
        termMed: 'hbs_term_med',
        ffCache: 'hbs_ff_cache',
        rtHide: 'hbs_rt_hide',
        rtSort: 'hbs_rt_sort',
        rtFf: 'hbs_rt_ff',
        schTz: 'hbs_sch_tz',
        setTab: 'hbs_set_tab',
        ourFF: 'hbs_our_ff',
        schHr: 'hbs_sch_hr',
        view: 'hbs_view',
        armTabs: 'hbs_arm_tabs',
        loanCache: 'hbs_loan_cache',
        loanIgn: 'hbs_loan_ign',
        loanFacIgn: 'hbs_loan_facign',
        rsDb: 'hbs_rs_db',
        rsPool: 'hbs_rs_pool',
        rsCrit: 'hbs_rs_crit',
        rsTpl: 'hbs_rs_tpl',
        rsSubj: 'hbs_rs_subj',
        rsSetAt: 'hbs_rs_set_at', rsSetAt0: 'hbs_rs_set_at0',
        rsSetNote: 'hbs_rs_set_note',
        rtOpen: 'hbs_rt_open',
        cfold: 'hbs_cfold',
        cwHits: 'hbs_cw_hits',
        cwDump: 'hbs_cw_dump',
        cwCompact: 'hbs_cw_compact',

        relSeen: 'hbs_rel_seen',
        onb: 'hbs_onboard',
        ocDepOpen: 'hbs_oc_dep_open', ocShareOpen: 'hbs_oc_share_open',
        chatFill: 'hbs_chat_fill',
        armHide: 'hbs_arm_hide',
        rsAtk: 'hbs_rs_atk',
        rsPassive: 'hbs_rs_passive',
        mailFill: 'hbs_mail_fill',
        rsRate: 'hbs_rs_rate',
        rsHubAuto: 'hbs_rs_hubauto', rsHubPct: 'hbs_rs_hubpct',
        rsView: 'hbs_rs_view', rsSort: 'hbs_rs_sort', rsPf: 'hbs_rs_pf',
        alerts: 'hbs_alerts',
        alertSeen: 'hbs_alert_seen',
        uiPdaMig: 'hbs_ui_pda_mig272',
        ui: 'hbs_ui',
        armAlert: 'hbs_arm_alert',
        annDismiss: 'hbs_ann_dismiss',
        annCache: 'hbs_ann_cache',
        upd: 'hbs_update',
        updT: 'hbs_update_test',
        layout: 'hbs_layout',
        meC: 'hbs_me',
        cwq: 'hbs_cw_queued',
    };

    const store = {
        get(k, d) {
            try { if (typeof GM_getValue === 'function') { const v = GM_getValue(k, undefined); return v === undefined ? d : v; } } catch (e) {   }
            try { const raw = localStorage.getItem(k); return raw === null ? d : JSON.parse(raw); } catch (e) { return d; }
        },
        set(k, v) {
            try { if (typeof GM_setValue === 'function') { GM_setValue(k, v); return; } } catch (e) {   }
            try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {   }
        },
    };

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    const pnum = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
    const int = n => Math.round(num(n)).toLocaleString('en-US');
    const RX = '<span class="hb-rx">✚</span>';
    const shortNum = n => { n = num(n); return n >= 1e12 ? +(n / 1e12).toFixed(1) + 't' : n >= 1e9 ? +(n / 1e9).toFixed(1) + 'b' : n >= 1e6 ? +(n / 1e6).toFixed(1) + 'm' : n >= 1e3 ? +(n / 1e3).toFixed(1) + 'k' : String(Math.round(n)); };
    const tzLocal = () => store.get(K.schTz, 'tct') === 'local';
    const tzTag = () => tzLocal() ? 'local' : 'TCT';
    const tzTagH = () => tzLocal() ? 'local' : '<span class="hbs-tct" aria-label="TCT"></span>';
    const tzOpt = o => tzLocal() ? Object.assign(o, o.hour ? { hour12: store.get(K.schHr, '24') === '12' } : {}) : Object.assign(o, { timeZone: 'UTC' }, o.hour ? { hour12: false } : {});
    const fmtD = t => t ? new Date(t * 1000).toLocaleDateString('en-US', tzOpt({ month: 'short', day: 'numeric', year: 'numeric' })) : '-';
    const fmtDT = t => t ? new Date(t * 1000).toLocaleString('en-US', tzOpt({ month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : '-';
    const money = n => '$' + Math.round(num(n)).toLocaleString('en-US');
    const shortMoney = n => { n = num(n); return n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'b' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'm' : n >= 1e3 ? '$' + Math.round(n / 1e3) + 'k' : '$' + n; };
    const big = n => n == null ? '-' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'b' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'm' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n));
    const nowS = () => Math.floor(Date.now() / 1000);
    const dur = s => { s = Math.max(0, Math.floor(s)); if (!s) return '0s'; const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
        return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${String(x).padStart(2, '0')}s` : `${x}s`; };
    const ago = t => t ? dur(nowS() - t) + ' ago' : '-';
    const monthOf = t => new Date(t * 1000).toISOString().slice(0, 7);
    const monthName = m => new Date(m + '-01T00:00:00Z').toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const thisMonth = () => new Date().toISOString().slice(0, 7);
    const lastMonth = () => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };
    const b64ToText = b => new TextDecoder().decode(Uint8Array.from(atob(String(b).replace(/\n/g, '')), c => c.charCodeAt(0)));
    const textToB64 = t => { const u = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const abs = u => !u ? '' : /^https?:/i.test(u) ? u : HUB_BASE + (u.startsWith('/') ? u : '/m/' + u);
    const GRADES = [[95, 'S', '#c9a0ff'], [85, 'A', '#78c878'], [75, 'B', '#a8d878'], [65, 'C', '#e8be5a'], [55, 'D', '#e8a05a'], [45, 'E', '#e8705a'], [0, 'F', '#e4382e']];
    const relG = s => { for (const g of GRADES) if ((s || 0) >= g[0]) return [g[1], g[2]]; return ['F', '#e4382e']; };
    const SRC_ICON = { site: '🌐', script: '🧩', ocopt: '🕵️' }, SRC_NAME = { site: 'Hub site', script: 'Hub script', ocopt: 'OC Optimizer script' };
    const srcIcons = v => (v || []).map(x => `<span title="${SRC_NAME[x] || x}">${SRC_ICON[x] || x}</span>`).join('');
    const srcNames = v => (v || []).map(x => (SRC_ICON[x] || '') + ' ' + (SRC_NAME[x] || x)).join(' · ');

    async function copyText(text) {
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) {   }
        try {
            const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length); const ok = document.execCommand('copy'); ta.remove(); return ok;
        } catch (e) { return false; }
    }
    let notifyList = [];
    const OC_CRIME_LINK = id => `https://www.torn.com/factions.php?step=your&type=1#/tab=crimes&crimeId=${id}`;
    let notifyTplS = null;
    const OC_CRIMES_TAB = 'https://www.torn.com/factions.php?step=your&type=1#/tab=crimes';
    const NOTIFY_DEFAULT = {
        chat: 'Hi {name}! Your best open OCs right now: {crimes}. Join one here: {link} 💗',
        subject: 'OC: {count} you can join right now',
        mail: 'Hi {name},\n\nThese are the best Organized Crimes open for you right now:\n\n{crimes}\n\nSeats fill fast, so join whichever is still open.\n\n'
            + 'Tip: the Heart Breakers Suite shows your best crimes automatically - [install the Heart Breakers Suite]({scripts}).\n\nThanks!' };
    function notifyFill(tpl, x, kind) {
        const L = x.crimes || [];
        const crimes = kind === 'mail'
            ? L.map((c, i) => `${i + 1}. **[${c.crime} #${c.crime_id}](${OC_CRIME_LINK(c.crime_id)})** - ${(c.roles || []).map(r => `${r.position} (${r.rate}%)`).join(', ')}`).join('\n')
            : L.map((c, i) => `${i + 1}) ${c.crime} - ${(c.roles || []).map(r => r.position).join(' or ')}`).join(' ');
        const v = { name: x.name, crimes, count: L.length === 1 ? '1 crime' : L.length + ' crimes', link: OC_CRIMES_TAB,
            scripts: 'https://greasyfork.org/en/scripts/605562-heart-breakers-suite', hub: HUB_BASE + '/m/' };
        return String(tpl).replace(/\{(name|crimes|count|link|scripts|hub)\}/g, (m, k) => v[k] == null ? '' : String(v[k]));
    }
    const mdPlain = t => t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1: $2').replace(/\*\*([^*]+)\*\*/g, '$1');
    function mdHtml(t) {
        const link = (u, txt) => `<a href="${esc(u)}">${txt}</a>`;
        return t.split(/\n\s*\n/).map(par => {
            const parts = [], re = /\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<]*[^\s<.,!?;:)])/g; let last = 0, m;
            while ((m = re.exec(par))) { parts.push(esc(par.slice(last, m.index))); parts.push(m[1] ? link(m[2], esc(m[1])) : link(m[3], esc(m[3]))); last = re.lastIndex; }
            parts.push(esc(par.slice(last)));
            return '<p>' + parts.join('').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>') + '</p>';
        }).join('');
    }
    function notifyMsgs(x) {
        if (x && x.msg && (x.msg.mail || x.msg.chat)) return { chat: x.msg.chat || '', subject: x.msg.subject || '', mail: x.msg.mail || '', mailHtml: x.msg.html || '' };
        const t = notifyTplS || {}, T = { chat: t.chat || NOTIFY_DEFAULT.chat, subject: t.subject || NOTIFY_DEFAULT.subject, mail: t.mail || NOTIFY_DEFAULT.mail };
        const mail = notifyFill(T.mail, x, 'mail');
        return { chat: mdPlain(notifyFill(T.chat, x, 'chat')), subject: mdPlain(notifyFill(T.subject, x, 'chat')), mail: mdPlain(mail), mailHtml: mdHtml(mail) };
    }
    async function copyRich(html, text) {
        try {
            if (navigator.clipboard && window.ClipboardItem) {
                await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
                return true;
            }
        } catch (e) {   }
        try {
            const d = document.createElement('div'); d.contentEditable = 'true'; d.innerHTML = html;
            d.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;'; document.body.appendChild(d);
            const r = document.createRange(); r.selectNodeContents(d); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
            const ok = document.execCommand('copy'); sel.removeAllRanges(); d.remove(); return ok;
        } catch (e) { return copyText(text); }
    }
    const ntfSame = x => { const c = x.contacted, c0 = (x.crimes || [])[0]; if (!c || !c.at) return false;
        if (Date.now() - num(c.at) < 48 * 3600e3) return true;
        return c0 ? c.role === 'Top 3' && String(c.crime_id) === String(c0.crime_id) : c.role === 'Script invite'; };
    const ntfTodo = NT => NT.filter(x => (x.crimes && x.crimes.length || x.why === 'norates') && !ntfSame(x));
    function ntfBadge(x) {
        const c = x.contacted, line = (cls, t) => `<span class="hbs-ntfs ${cls}" title="${esc(t)}">${esc(t)}</span>`;
        if (!c || !c.at) return line('hbs-bad', 'Not notified yet');
        const mins = Math.max(0, Math.round((Date.now() - c.at) / 60000));
        const ago = mins < 60 ? mins + 'm ago' : mins < 2880 ? Math.round(mins / 60) + 'h ago' : Math.round(mins / 1440) + 'd ago';
        const same = ntfSame(x), how = { chat: 'chat', mail: 'mail', sent: 'marked' }[c.how] || c.how || '';
        const by = c.by ? ' · ' + String(c.by).replace(/ \[\d+\]$/, '') : '';
        return same ? line('hbs-good', `Notified ${ago}${how ? ' · ' + how : ''}${by}`)
                    : line('hbs-ntfw', `List changed since ${ago}${c.role === 'Top 3' && c.crime ? ' · #1 was ' + c.crime : ''}${how ? ' · ' + how : ''}${by}`);
    }
    function ntfListHtml(NT, nameHtml, max) {
        const idx = NT.map((x, i) => i).filter(i => (NT[i].crimes && NT[i].crimes.length) || NT[i].why === 'norates');
        const todo = idx.filter(i => !ntfSame(NT[i])), done = idx.filter(i => ntfSame(NT[i])), none = NT.filter(x => x.why === 'none').length;
        const cap = max ? Math.max(0, max - todo.length) : Infinity;
        const row = i => { const x = NT[i], L = x.crimes || [];
            const det = L.length ? L.map((c, j) => `<span class="hbs-ntfc"><b>${j + 1}. ${esc(c.crime)}</b> · ${c.pay_day ? shortMoney(c.pay_day) + '/day' : '-'} · ${num(c.filled)}/${num(c.seats)}</span>`
                    + `<span class="hbs-ntfc hbs-ntfr">${(c.roles || []).map(r => `${esc(r.position)} ${num(r.rate)}%`).join(' · ')}</span>`).join('')
                : '<span class="hbs-ntfc">No pass rates known - ✉️ sends the Suite invite</span>';
            return `<div class="hbs-li hbs-ntf" title="${esc(x.name)}"><span class="hbs-ntfl"><b class="hbs-ntfn">${nameHtml(x)}</b>${det}<span data-ntfst="${i}">${ntfBadge(x)}</span></span>
            <span class="hbs-ntfb">${L.length ? `<button class="hbs-btn" data-ntf="chat" data-i="${i}" title="Chat">💬</button>` : ''}<button class="hbs-btn" data-ntf="mail" data-i="${i}" title="Mail">✉️</button><button class="hbs-btn" data-ntf="sent" data-i="${i}" title="Mark as notified">✓</button></span></div>`; };
        return (none ? `<div class="hbs-hint" style="text-align:left">${none} more have rates, but none reaches the Min role % in an open seat.</div>` : '') + (todo.length ? `<div class="hbs-ntfh">Needs a message · ${todo.length}</div>` + (max ? todo.slice(0, max) : todo).map(row).join('') : '<div class="hbs-hint hbs-good" style="text-align:left">✓ Everyone has been notified.</div>')
            + (done.length ? cFold('ntfdone', '✅', 'Already notified', `<b class="hbs-foldn">${done.length}</b>`, done.slice(0, cap).map(row).join('') || '<div class="hbs-hint">Listed in OC Management → Notify.</div>') : '');
    }
    // [HB Suite] Hub API — op "oc_contacted": log the contact in the Hub's shared Notify log (leaders)
    function logContact(x, how) {
        const c0 = (x.crimes || [])[0] || {}, role = c0.crime ? 'Top 3' : 'Script invite';
        x.contacted = { at: Date.now(), crime: c0.crime || '', crime_id: c0.crime_id || null, role, how, by: 'you' };
        const el = bodyEl.querySelector(`[data-ntfst="${notifyList.indexOf(x)}"]`); if (el) el.innerHTML = ntfBadge(x);
        hub('oc_contacted', { entry: { pid: x.pid, crime: c0.crime || '', crime_id: c0.crime_id || null, role, how } }).catch(() => {   });
    }
    async function notifyClick(b) {
        const x = notifyList[Number(b.dataset.i)]; if (!x) return;
        const msgEl = bodyEl.querySelector('[data-ntfmsg]');
        const say = t => { if (msgEl) msgEl.textContent = t; };
        logContact(x, b.dataset.ntf);
        if (b.dataset.ntf === 'sent') return;
        if (!(x.crimes && x.crimes.length) && !x.msg) { cprNotify(x.pid, x.name); return; }
        const m = notifyMsgs(x), chat = b.dataset.ntf === 'chat';
        if (chat) store.set(K.chatFill, { pid: Number(x.pid), text: m.chat, at: Date.now() });
        else store.set(K.mailFill, { pid: Number(x.pid), subject: m.subject, html: m.mailHtml, text: m.mail, at: Date.now() });
        const ok = chat ? await copyText(m.chat) : await copyRichQuick(m.mailHtml, m.mail);
        const url = chat ? `https://www.torn.com/profiles.php?XID=${x.pid}` : mailUrl(x.pid, m.subject, m.mailHtml, m.mail);
        say(ok ? (chat ? `On ${x.name}'s profile tap Chat - the message is typed in for you; press Enter to send. (Also copied.)` : `Opening the mail - subject and message are filled in for you; check it and press Send. (Also copied.)`)
               : `Couldn't copy on this device - the message: ${chat ? m.chat : m.mail}`);
        const w = window.open(url, '_blank'); if (!w) location.href = url;
    }
    function download(name, blobOrUrl) {
        const a = document.createElement('a'); a.download = name;
        a.href = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
        document.body.appendChild(a); a.click(); a.remove();
    }

    class HubError extends Error { constructor(message, relink) { super(message); this.relink = !!relink; } }

    function rawPost(body) {
        const url = HUB_BASE + '/sx';
        const payload = JSON.stringify(body);
        return new Promise((resolve, reject) => {
            const done = (status, txt) => {
                let r = null; try { r = txt ? JSON.parse(txt) : null; } catch (e) {   }
                if (r == null) return reject(new HubError(`Hub error (${status || 'no response'}).`));
                if (r && r.ok === false) return reject(new HubError(r.error || `Hub error (${status}).`, r.relink));
                if (num(status) >= 400) return reject(new HubError(num(status) === 409 ? 'Someone else saved at the same time - try again.' : (r.message || `Hub error (${status}).`)));
                resolve({ status: num(status), data: r });
            };
            if (typeof PDA_httpPost === 'function') {
                try {
                    Promise.resolve(PDA_httpPost(url, { 'Content-Type': 'application/json' }, payload))
                        .then(r => done(r && r.status, (r && (r.responseText || r.response || r.body || r.text)) || ''))
                        .catch(() => reject(new HubError('Hub unreachable.')));
                    return;
                } catch (e) {   }
            }
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({
                    method: 'POST', url, data: payload, timeout: 25000, headers: { 'Content-Type': 'application/json' },
                    onload: r => done(r.status, r.responseText),
                    onerror: () => reject(new HubError('Hub unreachable.')),
                    ontimeout: () => reject(new HubError('Hub timed out.')),
                });
                return;
            }
            fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json' } })
                .then(r => r.text().then(t => done(r.status, t)))
                .catch(() => reject(new HubError('Hub unreachable.')));
        });
    }

    const getKey = () => isPDA() ? PDA_KEY : String(store.get(K.key, '') || '').trim();

    // [HB Suite] Torn API — every Torn call goes through here (GET, key in Torn's own address as Torn requires; it goes
    const TORN_GAP = 650;
    let tornNext = 0;
    const tornCount = {};
    const tornKind = url => { const m = String(url).replace(/^https:\/\/api\.torn\.com\//, '').split('?'); const sel = (m[1] || '').match(/selections=([^&]*)/);
        return (m[0].replace(/\/\d+/g, '/#').replace(/\/$/, '') + (sel ? ':' + sel[1] : '') + (/cat=(\w+)/.test(m[1] || '') ? ':' + RegExp.$1 : '')).slice(0, 30); };
    const TORN_MEMO_MS = 30000, tornMemo = new Map();
    async function tornGet(url) {
        const hit = tornMemo.get(url);
        if (hit && Date.now() - hit.at < TORN_MEMO_MS) return hit.p;
        const p = tornGetRaw(url);
        tornMemo.set(url, { at: Date.now(), p }); if (tornMemo.size > 40) tornMemo.delete(tornMemo.keys().next().value);
        p.catch(() => tornMemo.delete(url));
        return p;
    }
    async function tornGetRaw(url) {
        const k = tornKind(url); tornCount[k] = (tornCount[k] || 0) + 1;
        const wait = Math.max(0, tornNext - Date.now());
        tornNext = Math.max(Date.now(), tornNext) + TORN_GAP;
        if (wait) await sleep(wait);
        return tornCall(url);
    }
    function tornCall(url) {
        const u = url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(getKey()) + '&comment=' + API_COMMENT;
        return new Promise((resolve, reject) => {
            const fail = () => reject(new HubError("Torn didn't answer - try again."));
            const done = txt => {
                let d = null; try { d = JSON.parse(txt); } catch (e) {   }
                if (!d) return fail();
                if (d.error) return reject(new HubError('Torn: ' + (d.error.error || 'key error') + (d.error.code === 2 ? ' - check your API key in ⚙.' : '')
                    + (d.error.code === 16 ? ' - this needs a key with Faction API access.' : '')));
                resolve(d);
            };
            if (typeof PDA_httpGet === 'function') {
                Promise.resolve(PDA_httpGet(u)).then(r => done((r && (r.responseText || r.response || r.body)) || '')).catch(fail);
                return;
            }
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({ method: 'GET', url: u, timeout: 20000, onload: r => done(r.responseText), onerror: fail,
                                    ontimeout: () => reject(new HubError('Torn timed out - try again.')) });
                return;
            }
            fetch(u).then(r => r.text()).then(done).catch(fail);
        });
    }

    const keyOk = () => /^[A-Za-z0-9]{16}$/.test(getKey());
    let signingIn = null;
    function signIn() {
        if (signingIn) return signingIn;
        signingIn = (async () => {
            if (!keyOk()) throw new HubError('Add your API key first: ⚙ → API key.', true);
            // [HB Suite] Torn API — sign-in: this key's own profile (id, name, faction)
            const p = await tornGet('https://api.torn.com/user/?selections=profile');
            const id = { pid: p.player_id, faction: p.faction && p.faction.faction_id, name: p.name };
            // [HB Suite] Hub API — op "hello": client-reported identity -> session (no key is sent)
            const r = (await rawPost(Object.assign({ op: 'hello' }, id))).data;
            store.set(K.session, { code: r.code, exp: r.exp });
            setMe(r.me);
            return r.code;
        })().finally(() => { signingIn = null; });
        return signingIn;
    }

    // [HB Suite] Hub API — every Hub call goes through here (the Hub session, never a Torn key). Signs in by itself
    let shareMemo = null;
    let whoMemo = null;
    async function hub(op, extra) {
        if (op === 'whoami') {
            if (whoMemo && Date.now() - whoMemo.at < 30000) return whoMemo.p;
            const p = (async () => { const ses = store.get(K.session, null);
                if (!(ses && ses.code && ses.exp > Date.now() + 60000) || (ses.keyless && keyOk())) { await signIn(); if (me) return { ok: true, me }; }
                return hubCall(op, extra); })();
            whoMemo = { at: Date.now(), p }; p.catch(() => { whoMemo = null; }); return p;
        }
        if (op === 'share_get' && shareMemo && Date.now() - shareMemo.at < 60000) return shareMemo.p;
        if (op === 'share_get') { const p = hubCall(op, extra); shareMemo = { at: Date.now(), p }; p.catch(() => { shareMemo = null; }); return p; }
        if (op === 'share_set') shareMemo = null;
        return hubCall(op, extra);
    }
    async function hubCall(op, extra) {
        if ((/^(rc|rcset|cwcfg|oc_contacted|share_set)$/.test(op) && !/^(get|list|page)$/.test(String((extra || {}).do || ''))) || (op === 'gh' && (extra || {}).method === 'PUT')) { try { liveClear(); } catch (e) {   } }
        const ses = store.get(K.session, null);
        let code = ses && ses.code && ses.exp > Date.now() + 60000 && !(ses.keyless && keyOk()) ? ses.code : null;
        if (!code) code = await signIn();
        try {
            return (await rawPost(Object.assign({ code, op }, extra || {}))).data;
        } catch (e) {
            if (!e.relink) throw e;
            store.set(K.session, null);
            code = await signIn();
            return (await rawPost(Object.assign({ code, op }, extra || {}))).data;
        }
    }

    // [HB Suite] Hub API — read a Hub data file (op "read"), cached CACHE_MS in memory.
    const cache = {};
    const readsOut = {};
    async function readFile(area, path, force) {
        const k = area + ':' + path;
        if (!force && cache[k] && Date.now() - cache[k].at < CACHE_MS) return cache[k].data;
        if (readsOut[k]) return readsOut[k];
        readsOut[k] = hub('read', { area, path }).then(d => { cache[k] = { at: Date.now(), data: d }; return d; }).finally(() => { delete readsOut[k]; });
        return readsOut[k];
    }
    const optMiss = {};
    const readOpt = (area, path) => { const k = area + ':' + path; if (optMiss[k] && Date.now() - optMiss[k] < 60000) return Promise.resolve(null);
        return readFile(area, path).then(d => { delete optMiss[k]; return d; }, () => { optMiss[k] = Date.now(); return null; }); };

    // [HB Suite] Hub API — live data (op "live"): board / schedule / scripts / readiness / spawn. Not cached (polled).
    const LIVE_TTL = 30000, liveMemo = {};
    const liveClear = () => { Object.keys(liveMemo).forEach(k => delete liveMemo[k]); };
    const live = what => {
        const m = liveMemo[what], now = Date.now();
        if (m && now - m.at < LIVE_TTL) return m.p;
        const p = hub('live', { what }); liveMemo[what] = { at: now, p };
        p.catch(() => { if (liveMemo[what] && liveMemo[what].p === p) delete liveMemo[what]; });
        return p;
    };

    // [HB Suite] Hub API — config.json through the leaders' save route (op "gh"): read, change, write back.
    async function editConfig(mutate, message) {
        const j = await hub('gh', { method: 'GET', path: 'config.json', ref: 'main' });
        if (!j || !j.content || !j.sha) throw new HubError("Couldn't read the Hub settings.");
        const c = JSON.parse(b64ToText(j.content));
        mutate(c);
        await hub('gh', { method: 'PUT', path: 'config.json',
                          body: { message, sha: j.sha, branch: 'main', content: textToB64(JSON.stringify(c, null, 2) + '\n') } });
        return c;
    }
    // [HB Suite] Hub API — config.json (read only)
    async function readConfig() {
        const j = await hub('gh', { method: 'GET', path: 'config.json', ref: 'main' });
        return JSON.parse(b64ToText(j.content));
    }

    function injectStyles() {
        const s = document.createElement('style');
        s.id = 'hbs-styles';
        s.textContent = `
            #hbs-panel{position:fixed;z-index:2147482000;display:none;flex-direction:column;
                width:min(430px, calc(100vw - 16px));height:min(680px, 82vh);
                background:var(--bg);color:var(--txt);border:1px solid var(--edge);border-radius:10px;
                font:12px/1.4 var(--font);box-shadow:0 6px 24px rgba(0,0,0,.55);overflow:hidden;}
            #hbs-panel.hbs-open{display:flex;}
            /* resize grip (v2.4.0) - bottom-right corner, touch friendly */
            #hbs-panel .hbs-grip{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;z-index:3;
                touch-action:none;user-select:none;-webkit-user-select:none;display:flex;align-items:flex-end;justify-content:flex-end;
                padding:0 3px 2px 0;color:#6b7280;font-size:13px;line-height:1;}
            #hbs-panel .hbs-grip:hover,#hbs-panel .hbs-grip.hbs-on{color:var(--acc);}
            #hbs-panel.hbs-resizing{user-select:none;-webkit-user-select:none;}
            #hbs-panel *{box-sizing:border-box;}
            #hbs-panel .hbs-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 10px;
                background:var(--bg);border-bottom:1px solid var(--edge);cursor:move;
                user-select:none;-webkit-user-select:none;touch-action:none;}
            #hbs-panel .hbs-title{font-weight:bold;color:var(--acc);}
            #hbs-panel .hbs-ver{margin-left:6px;font-size:10px;color:var(--link);}
            #hbs-panel .hbs-who{font-size:10.5px;opacity:.7;margin-left:6px;}
            #hbs-panel .hbs-ctrls{display:flex;gap:4px;}
            #hbs-panel .hbs-ibtn{cursor:pointer;min-width:26px;height:24px;padding:0 6px;color:var(--txt);background:var(--raise);
                border:1px solid var(--edge);border-radius:5px;font:13px/22px var(--font);}
            #hbs-panel .hbs-ibtn:hover,#hbs-panel .hbs-ibtn.hbs-on{border-color:var(--acc);color:var(--acc);}
            /* tab bar wraps onto more rows when the tabs don't fit (user, Nov 11 2026: "Make the header multiple rows if necessary") */
            #hbs-panel .hbs-tabs{display:flex;flex-wrap:wrap;border-bottom:1px solid var(--edge);background:var(--card);flex:0 0 auto;padding:0 2px;}
            #hbs-panel .hbs-tabs button{flex:1 0 auto;cursor:pointer;padding:7px 8px;background:none;border:0;color:#cfd3d9;white-space:nowrap;
                font:bold 11.5px var(--font);border-bottom:2px solid transparent;touch-action:manipulation;}
            #hbs-panel .hbs-tabs button.hbs-on{color:var(--acc);border-bottom-color:var(--acc);}
            #hbs-panel .hbs-tabs button.hbs-lead{color:#e8be5a;}
            #hbs-panel .hbs-tabs .hbs-sep{flex:0 0 1px;background:var(--edge);margin:6px 2px;}
            #hbs-panel .hbs-bar{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:7px 10px 0;}
            #hbs-panel .hbs-btn{cursor:pointer;padding:5px 9px;color:var(--bg);background:var(--acc);border:0;border-radius:6px;
                font:bold 11px var(--font);touch-action:manipulation;text-decoration:none;display:inline-block;}
            #hbs-panel .hbs-btn.hbs-ghost{color:var(--txt);background:var(--raise);border:1px solid var(--edge);}
            #hbs-panel .hbs-btn.hbs-ghost:hover{border-color:var(--acc);}
            #hbs-panel .hbs-btn:disabled{opacity:.45;cursor:default;}
            #hbs-panel .hbs-input{min-width:0;padding:5px 7px;color:var(--txt);background:var(--well);border:1px solid var(--edge);
                border-radius:6px;font:12px var(--font);}
            #hbs-panel .hbs-input:focus{outline:none;border-color:var(--acc);}
            #hbs-panel .hbs-status{padding:5px 10px;font-size:11px;opacity:.85;min-height:16px;}
            #hbs-panel .hbs-status.hbs-err{color:#FF7676;opacity:1;}
            #hbs-panel .hbs-body{flex:1 1 auto;overflow-y:auto;padding:0 10px 12px;-webkit-overflow-scrolling:touch;}
            #hbs-panel .hbs-empty{padding:20px 4px;text-align:center;opacity:.65;}
            #hbs-panel .hbs-card{border:1px solid var(--edge);border-left:3px solid var(--edge);border-radius:8px;background:var(--card);
                padding:7px 8px;margin-top:7px;}
            #hbs-panel .hbs-card.hbs-gold{border-left-color:var(--acc);}
            #hbs-panel .hbs-card.hbs-green{border-left-color:#5fd38a;}
            #hbs-panel .hbs-card.hbs-red{border-left-color:#FF7676;}
            #hbs-panel .hbs-r1{display:flex;align-items:center;gap:6px;cursor:pointer;}
            #hbs-panel .hbs-name{color:var(--link);font-weight:bold;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}
            #hbs-panel a.hbs-name{text-decoration:none;}
            #hbs-panel .hbs-sub{font-size:11px;opacity:.75;margin-top:2px;}
            #hbs-panel .hbs-chip{margin-left:auto;flex:0 0 auto;font-size:10.5px;font-weight:bold;padding:1px 7px;border-radius:9px;
                background:var(--well);border:1px solid var(--edge);white-space:nowrap;}
            #hbs-panel .hbs-tag{font-size:10px;padding:1px 6px;border-radius:5px;background:#3a2d12;color:var(--acc);border:1px solid #6b4a18;white-space:nowrap;}
            #hbs-panel .hbs-tag.hbs-red{background:#3a1414;color:#FF7676;border-color:#7a2f2f;}
            #hbs-panel .hbs-tag.hbs-green{background:#143a20;color:#8ee6ae;border-color:#2f7a4c;}
            #hbs-panel .hbs-actions{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;}
            #hbs-panel .hbs-detail{margin-top:6px;padding:6px;border-radius:6px;background:var(--well);border:1px solid var(--edge2);}
            #hbs-panel .hbs-kv{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-size:11.5px;}
            #hbs-panel .hbs-kv b{color:#fff;text-align:right;}
            #hbs-panel .hbs-list{max-height:220px;overflow-y:auto;margin-top:5px;}
            #hbs-panel .hbs-li{display:flex;gap:6px;justify-content:space-between;padding:2px 0;border-bottom:1px solid var(--line);font-size:11.5px;}
            #hbs-panel .hbs-li.hbs-low{color:#FF7676;}
            #hbs-panel .hbs-img{display:block;width:100%;max-height:170px;object-fit:cover;object-position:top;border-radius:6px;
                border:1px solid var(--edge2);margin-top:6px;background:var(--well);}
            #hbs-panel canvas{width:100%;height:auto;display:block;border-radius:6px;border:1px solid var(--edge2);margin-top:6px;}
            #hbs-panel .hbs-msg{font-size:11px;color:var(--acc);margin-top:5px;word-break:break-word;}
            #hbs-panel .hbs-sec{margin:10px 0 5px;font-weight:bold;color:var(--acc);border-bottom:1px solid var(--edge);padding-bottom:3px;}
            #hbs-panel .hbs-hint{font-size:10.5px;opacity:.65;margin-top:3px;}
            #hbs-panel textarea.hbs-input{width:100%;min-height:70px;resize:vertical;font:11px monospace;word-break:break-all;}
            #hbs-panel .hbs-lvadd{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:6px;}
            #hbs-panel .hbs-lvadd label{display:flex;flex-direction:column;gap:2px;font-size:10.5px;opacity:.85;}

            /* --- v2 building blocks --- */
            #hbs-panel .hbs-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:6px;margin-top:7px;}
            #hbs-panel .hbs-tiles div{background:var(--card);border:1px solid var(--edge);border-radius:8px;padding:6px;text-align:center;min-width:0;}
            #hbs-panel .hbs-tiles b{display:block;color:#fff;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
            #hbs-panel .hbs-tiles > div > span{display:block;font-size:9.5px;opacity:.7;text-transform:uppercase;letter-spacing:.5px;}
            #hbs-panel .hbs-tiles i{display:block;font-style:normal;font-size:10px;opacity:.75;margin-top:1px;}
            #hbs-panel .hbs-up{color:#8ee6ae;} #hbs-panel .hbs-down{color:#FF7676;}
            #hbs-panel .hbs-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px;}
            #hbs-panel .hbs-chips button{cursor:pointer;padding:4px 9px;border-radius:12px;background:var(--card);border:1px solid var(--edge);color:#cfd3d9;
                font:11px var(--font);touch-action:manipulation;}
            #hbs-panel .hbs-chips button.hbs-on{background:var(--acc);color:var(--bg);border-color:var(--acc);font-weight:bold;}
            #hbs-panel .hbs-meter{margin-top:4px;}
            #hbs-panel .hbs-meter .l{display:flex;justify-content:space-between;font-size:11px;}
            #hbs-panel .hbs-meter .t{height:6px;border-radius:3px;background:var(--well);overflow:hidden;margin-top:2px;}
            #hbs-panel .hbs-meter .t i{display:block;height:100%;}
            #hbs-panel table.hbs-tbl{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:5px;}
            #hbs-panel table.hbs-tbl th{color:var(--acc);font-weight:bold;text-align:right;padding:3px 4px;border-bottom:1px solid var(--edge);white-space:nowrap;}
            #hbs-panel table.hbs-tbl td{text-align:right;padding:3px 4px;border-bottom:1px solid var(--line);white-space:nowrap;}
            #hbs-panel table.hbs-tbl th:first-child,#hbs-panel table.hbs-tbl td:first-child{text-align:left;}
            #hbs-panel table.hbs-tbl td.hbs-nm{max-width:120px;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;}
            #hbs-panel .hbs-form label{display:block;font-size:10.5px;opacity:.8;margin:6px 0 2px;}
            #hbs-panel .hbs-form .hbs-input{width:100%;}
            #hbs-panel .hbs-row{display:flex;gap:5px;align-items:center;margin-top:4px;}
            #hbs-panel .hbs-row > *{min-width:0;}
            #hbs-panel .hbs-row .hbs-input{flex:1 1 0;}
            #hbs-panel .hbs-row .hbs-btn{flex:0 0 auto;}
            #hbs-panel .hbs-ck,#hbs-panel .hbs-form label.hbs-ck{display:flex;gap:6px;align-items:center;font-size:11.5px;margin-top:5px;cursor:pointer;}
            #hbs-panel .hbs-ck input{width:16px;height:16px;flex:0 0 auto;}
            #hbs-panel .hbs-item{border:1px solid var(--edge2);border-radius:7px;padding:6px;margin-top:6px;background:var(--well2);}
            #hbs-panel .hbs-bad{color:#FF7676;} #hbs-panel .hbs-good{color:#8ee6ae;}
            #hbs-panel .hbs-paid td{opacity:.45;}
            #hbs-panel a{color:var(--link);}
            /* leaderboards (v2.1.0) */
            #hbs-panel .hbs-lb{border:1px solid var(--edge);border-radius:9px;background:var(--card);margin-top:8px;overflow:hidden;}
            #hbs-panel .hbs-lb .h{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:8px 10px;background:var(--raise2);border-bottom:1px solid var(--edge);}
            #hbs-panel .hbs-lb .h b{color:var(--acc);font-size:11px;text-transform:uppercase;letter-spacing:.9px;}
            #hbs-panel .hbs-lb .h span{font-size:10.5px;opacity:.65;white-space:nowrap;}
            #hbs-panel .hbs-lb .r{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:9px;align-items:center;padding:6px 10px;cursor:pointer;}
            #hbs-panel .hbs-lb .r + .r{border-top:1px solid var(--raise2);}
            #hbs-panel .hbs-lb .r:hover{background:var(--raise2);}
            #hbs-panel .hbs-lb .rk{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:bold;
                background:var(--well);color:#9aa0a8;border:1px solid var(--edge);}
            #hbs-panel .hbs-lb .r1 .rk{background:#e8be5a;color:var(--bg);border-color:#e8be5a;}
            #hbs-panel .hbs-lb .r2 .rk{background:#c3c9d2;color:var(--bg);border-color:#c3c9d2;}
            #hbs-panel .hbs-lb .r3 .rk{background:#cd8b52;color:var(--bg);border-color:#cd8b52;}
            #hbs-panel .hbs-lb .nm > span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--txt);font-weight:bold;font-size:12px;}
            #hbs-panel .hbs-lb .nm small{font-weight:normal;font-size:9.5px;opacity:.6;text-transform:uppercase;letter-spacing:.5px;}
            #hbs-panel .hbs-lb .nm i{display:block;height:3px;border-radius:2px;background:#2e323a;margin-top:4px;}
            #hbs-panel .hbs-lb .nm em{display:block;height:100%;border-radius:2px;background:var(--acc);opacity:.75;}
            #hbs-panel .hbs-lb .r1 .nm em{opacity:1;}
            #hbs-panel .hbs-lb .v{font-weight:bold;color:#fff;font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap;}
            #hbs-panel .hbs-lb .r.me{background:#2a2414;box-shadow:inset 3px 0 0 var(--acc);}
            #hbs-panel .hbs-lb .gap{text-align:center;opacity:.4;font-size:11px;line-height:10px;}
            #hbs-panel .hbs-lb .none{padding:10px;text-align:center;opacity:.6;font-size:11.5px;}
            /* war detail (v2.2.1): compact rows, own scroll area with room for the scroll bar */
            #hbs-panel .hbs-wtiles .hbs-tiles{grid-template-columns:repeat(auto-fill,minmax(70px,1fr));}
            /* average marker (v2.4.1): blue vertical line across each bar at the war's average */
            #hbs-panel .hbs-wl .nm i{position:relative;height:4px;overflow:visible;}
            #hbs-panel .hbs-wl .nm i u{position:absolute;top:-4px;bottom:-4px;width:2px;margin-left:-1px;background:var(--link);border-radius:1px;box-shadow:0 0 0 1px rgba(20,22,27,.8);}
            #hbs-panel .hbs-avgkey{display:inline-block;width:2px;height:10px;background:var(--link);border-radius:1px;margin-right:4px;vertical-align:-1px;}
            #hbs-panel .hbs-wtiles .hbs-tiles b{font-size:13.5px;}
            /* thin dark scroll bars in the panel (v2.2.1) */
            #hbs-panel, #hbs-panel *{scrollbar-width:thin;scrollbar-color:#4a505b transparent;}
            #hbs-panel ::-webkit-scrollbar{width:6px;height:6px;}
            #hbs-panel ::-webkit-scrollbar-track{background:transparent;}
            #hbs-panel ::-webkit-scrollbar-thumb{background:#4a505b;border-radius:3px;}
            /* armory use cards (v2.4.2): items grouped by type */
            #hbs-panel .hbs-arm .hbs-ag{margin-top:6px;}
            #hbs-panel .hbs-arm .hbs-agh{font-size:10.5px;color:var(--acc);text-transform:uppercase;letter-spacing:.6px;font-weight:bold;}
            #hbs-panel .hbs-arm .hbs-agh b{color:#fff;margin-left:3px;}
            #hbs-panel .hbs-arm .hbs-agi{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;}
            #hbs-panel .hbs-arm .hbs-agi span{font-size:11px;background:var(--well2);border:1px solid var(--edge2);border-radius:5px;padding:2px 6px;white-space:nowrap;}
            #hbs-panel .hbs-arm .hbs-agi b{color:#fff;}
            /* member card stats (v2.4.3) */
            #hbs-panel .hbs-ms{margin-top:5px;border-top:1px solid var(--edge2);padding-top:4px;}
            #hbs-panel .hbs-msr{display:grid;grid-template-columns:58px 52px repeat(4,minmax(0,1fr));align-items:stretch;gap:3px;
                font-size:11px;padding:2px 0;font-variant-numeric:tabular-nums;}
            #hbs-panel .hbs-msr .k{color:var(--acc);font-weight:bold;white-space:nowrap;align-self:center;}
            #hbs-panel .hbs-src{display:block;font-size:10px;font-weight:normal;letter-spacing:1px;margin-top:1px;}
            #hbs-panel .hbs-msr .t{color:#fff;text-align:right;padding-right:4px;align-self:center;white-space:nowrap;}
            #hbs-panel .hbs-msr .na{grid-column:2 / -1;align-self:center;opacity:.45;font-size:10.5px;font-style:italic;}
            #hbs-panel .hbs-msr .p{background:var(--well2);border-radius:4px;padding:1px 2px;text-align:center;white-space:nowrap;overflow:hidden;min-width:0;}
            #hbs-panel .hbs-msr .p.e{background:transparent;}
            #hbs-panel .hbs-msr .p i{display:block;font-style:normal;opacity:.6;font-size:8.5px;letter-spacing:.4px;}
            #hbs-panel .hbs-msr .p b{color:var(--txt);font-size:10.5px;}
            #hbs-panel .hbs-wlist{max-height:300px;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-right:6px;}
            #hbs-panel .hbs-wl .r{padding:4px 10px;gap:8px;}
            #hbs-panel .hbs-wl .r + .r{border-top:1px solid var(--raise2);}
            #hbs-panel .hbs-wl .v{min-width:34px;text-align:right;}
            #hbs-panel .hbs-wl .r.low .v{color:#FF7676;}
            #hbs-panel .hbs-wl .r.low .nm em{background:#FF7676;}
            /* history rows (v2.1.0 - Me / profile wars + chains) */
            #hbs-panel .hbs-ev{border:1px solid var(--edge2);border-radius:8px;background:var(--card);padding:6px 9px;margin-top:5px;}
            #hbs-panel .hbs-ev.low{border-left:3px solid #FF7676;}
            #hbs-panel .hbs-ev .t{display:flex;justify-content:space-between;gap:8px;align-items:baseline;}
            #hbs-panel .hbs-ev .t b{color:var(--txt);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}
            #hbs-panel .hbs-ev .t span{font-size:10.5px;opacity:.6;white-space:nowrap;}
            #hbs-panel .hbs-ev .s{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:5px;}
            #hbs-panel .hbs-ev .s div{text-align:center;background:var(--well2);border-radius:5px;padding:3px 0;}
            #hbs-panel .hbs-ev .s div b{display:block;color:#fff;font-size:12.5px;font-variant-numeric:tabular-nums;}
            #hbs-panel .hbs-ev .s div span{display:block;font-size:9px;opacity:.6;text-transform:uppercase;letter-spacing:.5px;}
            #hbs-panel .hbs-ev.low .s div:first-child b{color:#FF7676;}

            /* --- launcher (suite FAB) --- */
            #hbs-launcher{position:fixed;z-index:2147481000;width:52px;height:52px;border-radius:50%;display:none;
                align-items:center;justify-content:center;box-sizing:border-box;background:linear-gradient(180deg,var(--raise),var(--bg));
                border:1px solid var(--edge);color:#9aa0a8;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;
                -webkit-touch-callout:none;box-shadow:0 3px 10px rgba(0,0,0,.45);transition:box-shadow .15s,color .15s;}
            #hbs-launcher.hbs-show{display:flex;}
            #hbs-launcher svg{width:26px;height:26px;pointer-events:none;}
            #hbs-launcher:hover{color:var(--acc);box-shadow:0 0 12px rgba(255,180,84,.6);}
            #hbs-launcher::after{content:attr(data-dock-label);position:absolute;right:calc(100% + 8px);top:50%;transform:translateY(-50%);
                white-space:nowrap;padding:3px 7px;border-radius:5px;background:var(--bg);border:1px solid var(--edge);color:var(--txt);
                font:11px var(--font);opacity:0;pointer-events:none;transition:opacity .15s;}
            #hbs-launcher:hover::after{opacity:1;}
            @media (max-width:600px), (pointer:coarse){ #hbs-launcher{width:46px;height:46px;} #hbs-launcher svg{width:23px;height:23px;} }
            /* ===== SUITE LOOK (v0.1.0): graphite + amber, chips row, bottom tab bar, More grid ===== */
            #hbs-panel,#hbs-launcher,#hbs-toast{--bg:#111318;--card:#181b21;--edge:#2b3039;--edge2:#262a32;--well:#0c0e12;--well2:#14171c;
                --raise:#20242c;--raise2:#1d2128;--line:#1f232a;--acc:#FFB454;--link:#7CC5FF;--txt:#e7e9ec;--mut:#98a1ab;--ok:#5fd38a;--bad:#FF7676;
                --font:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;}
            #hbs-panel{border-radius:14px;border-color:var(--edge);box-shadow:0 12px 36px rgba(0,0,0,.6);font-size:12.5px;}
            #hbs-panel .hbs-head{padding:9px 12px 6px;border-bottom:0;}
            #hbs-panel .hbs-title{font-size:13.5px;letter-spacing:.3px;}
            #hbs-panel .hbs-ver{color:var(--mut);}
            #hbs-panel .hbs-ibtn{background:transparent;border-color:transparent;border-radius:8px;}
            #hbs-panel .hbs-ibtn:hover,#hbs-panel .hbs-ibtn.hbs-on{background:var(--raise);}
            #hbs-panel .hbs-chipbar{display:flex;gap:5px;overflow-x:auto;padding:0 12px 8px;flex:0 0 auto;border-bottom:1px solid var(--edge);scrollbar-width:none;}
            #hbs-panel .hbs-chipbar::-webkit-scrollbar{display:none;}
            #hbs-panel .hbs-chipb{flex:0 0 auto;display:flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:var(--card);
                border:1px solid var(--edge);color:var(--txt);font:600 11px var(--font);cursor:pointer;white-space:nowrap;touch-action:manipulation;}
            #hbs-panel .hbs-chipb:hover{border-color:var(--acc);}
            #hbs-panel .hbs-dot{width:7px;height:7px;border-radius:50%;background:var(--mut);display:inline-block;}
            #hbs-panel .hbs-dot.ok{background:var(--ok);box-shadow:0 0 6px var(--ok);} #hbs-panel .hbs-dot.warn{background:var(--acc);box-shadow:0 0 6px var(--acc);}
            #hbs-panel .hbs-body{padding:0 12px 14px;}
            #hbs-panel .hbs-tabs{order:9;flex-wrap:nowrap;border-bottom:0;border-top:1px solid var(--edge);background:var(--bg);padding:2px 4px calc(2px + env(safe-area-inset-bottom));}
            #hbs-panel .hbs-tabs button{flex:1 1 0;display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 2px 5px;
                border-bottom:0;border-top:2px solid transparent;color:var(--mut);font:600 10px var(--font);}
            #hbs-panel .hbs-tabs button span{font-size:16px;line-height:18px;}
            #hbs-panel .hbs-tabs button.hbs-on{color:var(--acc);border-top-color:var(--acc);border-bottom-color:transparent;}
            #hbs-panel .hbs-card{border-radius:12px;border-left-width:1px;padding:9px 10px;margin-top:8px;}
            #hbs-panel .hbs-card.hbs-gold,#hbs-panel .hbs-card.hbs-alert{box-shadow:inset 3px 0 0 var(--acc);}
            #hbs-panel .hbs-card.hbs-green{box-shadow:inset 3px 0 0 var(--ok);} #hbs-panel .hbs-card.hbs-red{box-shadow:inset 3px 0 0 var(--bad);}
            #hbs-panel .hbs-hero{background:linear-gradient(160deg,#1f232b,#15181d);}
            #hbs-panel .hbs-big{font:700 28px/1.1 var(--font);color:#fff;margin-top:6px;font-variant-numeric:tabular-nums;}
            #hbs-panel .hbs-big small{display:block;font:500 10.5px var(--font);color:var(--mut);margin-top:2px;}
            #hbs-panel .hbs-banner{margin-top:7px;padding:6px 8px;border-radius:8px;background:#2a2414;border:1px solid #6b4a18;color:#ffd9a0;font-size:11.5px;}
            #hbs-panel .hbs-sec{border-bottom:0;margin:14px 0 4px;font-size:10.5px;text-transform:uppercase;letter-spacing:1px;color:var(--mut);}
            #hbs-panel .hbs-li{padding:5px 0;align-items:center;}
            /* 0.2.42 - ⛶ compact view (edge tab) */
            #hbs-launcher.hbs-cvhide{display:none !important;}
            /* (0.2.60) ⛓ queue: podium (top 3) + "also queued" tiles */
            #hbs-panel .hbs-qyou{font-size:11px;color:#bcd9ff;text-align:center;margin:0 0 5px;}
            #hbs-panel .hbs-pod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;}
            #hbs-panel .hbs-pt{background:#1b1e24;border:1px solid #2c313a;border-radius:8px;padding:5px 3px 6px;text-align:center;min-width:0;}
            #hbs-panel .hbs-pt.up{border-color:#FFB454;} #hbs-panel .hbs-pt.me, #hbs-panel .hbs-ch.me{box-shadow:inset 0 0 0 1px #6aa9ff;} #hbs-panel .hbs-pt.dim, #hbs-panel .hbs-ch.dim{opacity:.55;}
            #hbs-panel .hbs-pt .hd{display:flex;align-items:center;justify-content:center;gap:4px;min-height:16px;flex-wrap:nowrap;overflow:hidden;} #hbs-panel .hbs-pt .ps{font-size:10px;opacity:.65;flex:0 0 auto;}
            #hbs-panel .hbs-pt b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;font-weight:bold;}
            #hbs-panel .hbs-pt .hbs-qe{display:block;font-size:16px;font-weight:bold;line-height:1.25;} #hbs-panel .hbs-pt .hbs-qe.none{font-size:12px;line-height:20px;}
            #hbs-panel .hbs-qe{cursor:pointer;text-decoration:underline dotted #555;text-underline-offset:3px;white-space:nowrap;} #hbs-panel .hbs-qe.none{cursor:default;text-decoration:none;opacity:.6;}
            #hbs-panel .hbs-dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:middle;flex:0 0 7px;background:#4caf50;} #hbs-panel .hbs-dot.idle{background:#FFB454;} #hbs-panel .hbs-dot.off{background:#666;}
            #hbs-panel .hbs-pt .ic, #hbs-panel .hbs-ch .ic{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 2px;}
            #hbs-panel .hbs-pt .ic{margin-top:5px;padding-top:5px;border-top:1px solid #2c313a;} #hbs-panel .hbs-ch .ic{margin-top:3px;gap:2px 4px;}
            #hbs-panel .hbs-ci{display:flex;align-items:center;justify-content:center;gap:2px;font-size:10px;white-space:nowrap;line-height:13px;} #hbs-panel .hbs-ch .hbs-ci{justify-content:flex-start;}
            #hbs-panel .hbs-ci svg{width:13px;height:13px;flex:0 0 13px;} #hbs-panel .hbs-ci em{font-style:normal;}
            #hbs-panel .hbs-ci.free{color:#7CFC9A;} #hbs-panel .hbs-ci.cd{color:#FFB454;} #hbs-panel .hbs-ci.blk{color:#FF6B6B;} #hbs-panel .hbs-ci.off{color:#6b7078;}
            #hbs-panel .hbs-qsub{font-size:10.5px;opacity:.65;text-transform:uppercase;letter-spacing:.5px;margin:8px 0 4px;}
            #hbs-panel .hbs-chg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;}
            #hbs-panel .hbs-ch{background:#1b1e24;border:1px solid #2c313a;border-radius:7px;padding:4px 5px;min-width:0;} #hbs-panel .hbs-ch.up{border-color:#FFB454;}
            #hbs-panel .hbs-ch .t{display:flex;align-items:center;gap:4px;min-width:0;} #hbs-panel .hbs-ch .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:bold;min-width:0;flex:0 1 auto;}
            #hbs-panel .hbs-ch .hbs-qe{margin-left:auto;font-size:11px;padding-left:3px;flex:0 0 auto;}
            #hbs-panel .hbs-pt .hbs-qt, #hbs-panel .hbs-ch .hbs-qt{font-size:10px;line-height:15px;padding:0 6px;border-radius:8px;white-space:nowrap;margin:0;flex:0 0 auto;} #hbs-panel .hbs-qt em{font-style:normal;}
            #hbs-panel .hbs-pt .hbs-qt.up, #hbs-panel .hbs-ch .hbs-qt.up{background:#FFB454;color:#2a1c00;} #hbs-panel .hbs-pt .hbs-qt.bon, #hbs-panel .hbs-ch .hbs-qt.bon{background:#4a3a10;color:#FFD48A;}
            #hbs-panel .hbs-qt.you{background:#1f3a5c;color:#bcd9ff;} #hbs-panel .hbs-rot{display:inline-flex;flex:0 0 auto;} #hbs-panel .hbs-rot > span[hidden]{display:none;}
            /* (0.2.59) key fields: text inputs drawn as dots - not type=password, so password managers leave the page alone */
            #hbs-panel input.hbs-secret{-webkit-text-security:disc;text-security:disc;font-family:text-security-disc,monospace;}
            #hbs-panel label.hbs-ck.hbs-ckx{pointer-events:none;cursor:default;} #hbs-panel label.hbs-ck.hbs-ckx input{pointer-events:auto;cursor:pointer;}
            #hbs-panel .hbs-depm .hbs-cprn{flex:0 0 auto;width:auto;min-width:0;padding:2px 8px;margin:0;font-size:11px;} #hbs-panel .hbs-depm .nt{flex:1 0 100%;opacity:.7;font-size:11px;}
            #hbs-panel .hbs-pay2{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:5px 0 3px;} #hbs-panel .hbs-pay2 div{background:rgba(0,0,0,.25);border-radius:7px;padding:5px 4px;text-align:center;}
            #hbs-panel .hbs-pay2 small{display:block;font-size:10px;opacity:.75;text-transform:uppercase;letter-spacing:.3px;} #hbs-panel .hbs-pay2 b{display:block;font-size:19px;color:#7CFC9A;}
            /* (0.2.48) 💩 dumping hits */
            #hbs-panel .hbs-dmbtn{flex:0 0 auto;min-width:0;width:38px;padding-left:0;padding-right:0;font-size:16px;} #hbs-panel .hbs-dmbtn.on{background:#3a2f55;border-color:#9b86e0;}
            #hbs-panel .hbs-dmline{display:flex;align-items:center;gap:8px;text-align:left;background:var(--card);border:1px solid var(--edge);border-radius:8px;padding:6px 8px;margin-top:7px;font-size:12px;}
            #hbs-panel .hbs-dmline span{flex:1 1 auto;min-width:0;} #hbs-panel .hbs-dmline b{color:#FFB454;} #hbs-panel .hbs-dmline small{opacity:.7;white-space:nowrap;}
            #hbs-panel .hbs-dmline i{flex:1 1 40px;height:4px;border-radius:2px;background:#2c313a;overflow:hidden;} #hbs-panel .hbs-dmline em{display:block;height:100%;background:#9b86e0;}
            #hbs-panel .hbs-dmline .hbs-btn{flex:0 0 auto;width:auto;min-width:0;padding:4px 10px;margin:0;}
            #hbs-panel .hbs-dmstop{background:#5a2626;border:1px solid #ff5b5b;border-radius:8px;padding:9px;margin-top:7px;text-align:center;color:#ffd6d6;font-size:12px;}
            #hbs-panel .hbs-dmstop b{display:block;font-size:16px;color:#fff;} #hbs-panel .hbs-dmstop span, #hbs-panel .hbs-dmstop small{display:block;} #hbs-panel .hbs-dmstop small{opacity:.75;margin-top:3px;}
            #hbs-panel .hbs-qt.dmp{background:#3a2f55;color:#d9ccff;}
            #hbs-dmcover{position:fixed;z-index:2147481500;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;gap:3px;background:#3a1d1d;border:2px dashed #ff5b5b;border-radius:10px;padding:8px 10px;color:#ffd6d6;font:12px/1.3 Arial,sans-serif;text-align:center;cursor:pointer;touch-action:manipulation;}
            #hbs-dmcover b{color:#fff;font-size:13px;} #hbs-dmcover u{text-decoration:none;display:block;background:#8a2a2a;color:#ffe0e0;border-radius:7px;padding:5px;font-weight:bold;margin-top:2px;}
            #hbs-dmwarn{position:fixed;z-index:2147481500;left:8px;right:8px;top:8px;max-width:520px;margin:0 auto;background:#5a4417;border:1px solid #FFB454;border-radius:8px;padding:8px 10px;color:#FFE3B0;font:12px/1.35 Arial,sans-serif;text-align:center;pointer-events:none;}
            /* (0.2.47) alert timer tiles above the Queue: next = amber outline, sent = amber fill (last alert red), off = dimmed (chain under the minimum) */
            #hbs-panel .hbs-altiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:5px;margin-top:7px;}
            #hbs-panel .hbs-altiles div{background:var(--card);border:1px solid var(--edge);border-radius:8px;padding:6px 2px;text-align:center;min-width:0;}
            #hbs-panel .hbs-altiles span{display:block;font-size:9.5px;opacity:.75;text-transform:uppercase;letter-spacing:.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-altiles b{display:block;color:#ccc;font-size:15px;white-space:nowrap;} #hbs-panel .hbs-altiles i{display:block;font-style:normal;font-size:10px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-altiles .next{border-color:#FFB454;} #hbs-panel .hbs-altiles .next b{color:#FFB454;}
            #hbs-panel .hbs-altiles .sent{background:#5a4417;border-color:#FFB454;} #hbs-panel .hbs-altiles .sent b, #hbs-panel .hbs-altiles .sent span, #hbs-panel .hbs-altiles .sent i{color:#FFD48A;opacity:1;}
            #hbs-panel .hbs-altiles .sent.last{background:#5a2626;border-color:#ff5b5b;} #hbs-panel .hbs-altiles .sent.last b, #hbs-panel .hbs-altiles .sent.last span, #hbs-panel .hbs-altiles .sent.last i{color:#ffc4c4;}
            #hbs-panel .hbs-altiles .off{opacity:.45;} #hbs-panel .hbs-altiles .met b{color:#7CFC9A;}
            #hbs-panel .hbs-altiles .below{border-style:dashed;} #hbs-panel .hbs-altiles .below b{color:#ff8f8f;}
            #hbs-compact{position:fixed;z-index:2147481000;box-sizing:border-box;background:#14161b;border:1px solid #FFB454;color:#e8e8e8;font:13px/1.3 Arial,sans-serif;text-align:center;
                cursor:pointer;user-select:none;-webkit-user-select:none;box-shadow:0 2px 10px rgba(0,0,0,.5);padding:5px 6px;}
            #hbs-compact.cv-right{right:0;border-right:0;border-radius:10px 0 0 10px;} #hbs-compact.cv-left{left:0;border-left:0;border-radius:0 10px 10px 0;}
            #hbs-compact .t{font-weight:bold;color:#fff;font-variant-numeric:tabular-nums;} #hbs-compact .t.amber{color:#FFB454;} #hbs-compact .t.red{color:#ff5b5b;} #hbs-compact .t.dim{color:#777;}
            #hbs-compact .p{font-size:11px;color:#bbb;} #hbs-compact .s{font-size:11px;color:#999;}
            #hbs-compact .pl span{display:inline-block;padding:2px 8px;border-radius:9px;background:#2c313a;color:#ddd;font-weight:bold;font-size:12px;white-space:nowrap;}
            #hbs-compact.up .pl span{background:#2f5d33;color:#c8f5cf;} #hbs-compact.bk .pl span{background:#5a4417;color:#FFD48A;}
            #hbs-compact.cv-right.up{border-left:3px solid #4caf50;} #hbs-compact.cv-right.bk{border-left:3px solid #FFB454;}
            #hbs-compact.cv-left.up{border-right:3px solid #4caf50;} #hbs-compact.cv-left.bk{border-right:3px solid #FFB454;}
            #hbs-compact .b{display:block;width:100%;margin-top:6px;padding:8px 6px;border:0;border-radius:8px;background:#FFB454;color:#2a1c00;font:bold 13px Arial,sans-serif;cursor:pointer;touch-action:none;}
            #hbs-compact .b.on{background:#2f5d33;color:#c8f5cf;}
            #hbs-compact .x{position:absolute;top:2px;font-size:13px;color:#999;padding:2px 5px;} #hbs-compact.cv-right .x{left:2px;} #hbs-compact.cv-left .x{right:2px;}
            /* (0.3.33) queue buttons under I'm hitting (queued only): Target / Away / Dump / Leave, + the Leave confirm and the dump offer */
            #hbs-compact .cg{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:5px;}
            #hbs-compact .q{display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px 2px;border:1px solid #2b3039;border-radius:7px;background:#1e2229;color:#ddd;font:11px/1.15 Arial,sans-serif;cursor:pointer;touch-action:none;min-width:0;}
            #hbs-compact .q i{font-style:normal;font-size:14px;line-height:15px;} #hbs-compact .q.on{background:#5a4417;color:#FFD48A;border-color:#7a5c1e;}
            #hbs-compact .q.lv{color:#ff8a80;} #hbs-compact .q.dm.on{background:#3a2a14;color:#FFD48A;}
            #hbs-compact .cq{margin-top:7px;font-size:12px;font-weight:bold;color:#fff;} #hbs-compact .cs{font-size:10px;color:#999;margin-top:4px;}
            #hbs-compact .b.red{background:#a33a33;color:#fff;} #hbs-compact .b.gh{background:#1e2229;color:#ddd;border:1px solid #2b3039;font-weight:normal;}
            #hbs-compact.cv-s.open .q{font-size:10px;padding:3px 1px;} #hbs-compact.cv-s.open .q i{font-size:13px;}
            #hbs-compact.cv-l:not(.open) .t{font-size:16px;} #hbs-compact.cv-s:not(.open){padding:4px 6px;} #hbs-compact.cv-s:not(.open) .t{font-size:13px;}
            #hbs-compact.cv-l.open{width:138px;padding:8px;} #hbs-compact.cv-l.open .t{font-size:30px;line-height:1.2;} #hbs-compact.cv-l.open .pl{margin:4px 0 2px;}
            #hbs-compact.cv-s.open{width:100px;padding:6px;} #hbs-compact.cv-s.open .r{display:flex;align-items:baseline;justify-content:center;gap:6px;margin-top:8px;}
            #hbs-compact.cv-s.open .t{font-size:21px;} #hbs-compact.cv-s.open .pl span{font-size:11px;padding:1px 6px;} #hbs-compact.cv-s.open .b{font-size:12px;padding:7px 4px;margin-top:5px;}
            #hbs-compact.flash{animation:hbsCvFlash .9s steps(1,end) infinite;} #hbs-compact.flash.panic{animation-duration:.45s;}
            @keyframes hbsCvFlash{0%{background:#7a1410;border-color:#ff3b30;}50%{background:#14161b;border-color:#FFB454;}}
            #hbs-panel .hbs-cvopt{text-align:left;margin-top:6px;}
            /* (0.3.33) "Compact Chain Watch" - full-width amber-outlined button in the queue card + its options box */
            #hbs-panel .hbs-cvbtn{display:block;width:100%;margin:7px 0 0;border:1px solid var(--acc);color:var(--acc);background:transparent;}
            #hbs-panel .hbs-cvbtn.open{background:#2a2416;}
            #hbs-panel .hbs-cvbox{background:var(--bg);border:1px solid var(--edge);border-radius:8px;padding:7px 8px;margin-top:5px;text-align:left;}
            #hbs-panel .hbs-cvbox .hbs-cfgrow{margin-top:4px;}
            /* 0.2.40 - queue cover headline + time setting row */
            #hbs-panel .hbs-cover{margin:8px 0 2px;padding:9px 12px;border-radius:9px;text-align:left;border:1px solid #2f5d33;background:#16261b;color:#c8f5cf;}
            #hbs-panel .hbs-cover .h{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;}
            #hbs-panel .hbs-cover .h i{font-style:normal;font-size:15px;}
            #hbs-panel .hbs-cover .h b{font-size:14.5px;}
            #hbs-panel .hbs-cover .h span{margin-left:auto;font-size:11.5px;opacity:.85;white-space:nowrap;}
            #hbs-panel .hbs-cover .d{margin-top:5px;font-size:11.5px;opacity:.9;line-height:1.5;}
            #hbs-panel .hbs-cover .d .y{color:#7CFC9A;font-weight:bold;} #hbs-panel .hbs-cover .d .n{color:#ff8f8f;font-weight:bold;}
            #hbs-panel .hbs-cover.warn{border-color:#6b4a18;background:#2a2414;color:#ffd9a0;}
            #hbs-panel .hbs-cover.low{border-color:#7a3a3a;background:#3a1f1f;color:#ffd0d0;}
            #hbs-panel .hbs-tzrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;text-align:left;}
            #hbs-panel .hbs-tzrow > span:first-child{display:flex;flex-direction:column;min-width:0;}
            #hbs-panel .hbs-tzrow small{color:#888;font-size:10.5px;}
            #hbs-panel .hbs-tzrow .hbs-chips{flex:0 0 auto;margin:0;}
            /* (0.3.41) ⚙ Settings redesign - Option B: sub-tab bar + cards of rows (name + explanation left, control right).
               Scoped to .hbs-set / .hbs-stcard and left-aligned on purpose (the panel body is centred elsewhere). */
            #hbs-panel .hbs-set{text-align:left;}
            #hbs-panel .hbs-set .hbs-banner{margin:0 0 8px;}
            #hbs-panel .hbs-stbar{display:flex;gap:2px;padding:2px;margin:0 0 10px;background:var(--well);border:1px solid var(--edge);border-radius:9px;}
            #hbs-panel .hbs-stbar button{flex:1 1 0;min-width:0;min-height:32px;padding:6px 4px;border:0;border-radius:7px;background:none;color:var(--mut);
                font:600 12px var(--font);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;touch-action:manipulation;}
            #hbs-panel .hbs-stbar button.hbs-on{background:var(--acc);color:var(--bg);font-weight:700;}
            #hbs-panel .hbs-stcard{background:var(--card);border:1px solid var(--edge);border-radius:10px;margin:0 0 10px;overflow:hidden;text-align:left;}
            #hbs-panel .hbs-stch{display:flex;align-items:center;gap:8px;padding:9px 11px;border-bottom:1px solid var(--line);}
            #hbs-panel .hbs-stic{flex:none;width:26px;height:26px;border-radius:7px;background:rgba(255,180,84,.12);display:flex;align-items:center;justify-content:center;font-size:14px;}
            #hbs-panel .hbs-sttag{margin-left:auto;flex:none;font-size:10px;color:var(--mut);border:1px solid var(--edge);border-radius:20px;padding:1px 7px;}
            #hbs-panel .hbs-stl{flex:1 1 auto;min-width:0;}
            #hbs-panel .hbs-stl b{display:block;font-size:12.5px;font-weight:600;color:var(--txt);}
            #hbs-panel .hbs-stch .hbs-stl b{font-size:13px;font-weight:700;}
            #hbs-panel .hbs-stl small{display:block;margin-top:1px;font-size:10.5px;color:var(--mut);line-height:1.3;}
            #hbs-panel .hbs-stit{display:flex;align-items:center;gap:10px;padding:8px 11px;border-bottom:1px solid var(--line);}
            #hbs-panel .hbs-stit:last-child{border-bottom:0;}
            #hbs-panel .hbs-stsub{display:flex;justify-content:space-between;gap:8px;padding:5px 11px 4px;font-size:10px;letter-spacing:.06em;text-transform:uppercase;
                color:var(--mut);background:var(--well2);border-bottom:1px solid var(--line);}
            #hbs-panel .hbs-stsub span:last-child:not(:first-child){text-transform:none;letter-spacing:0;}
            /* switch = a checkbox drawn as a toggle (44 x 26 - easy to hit on PDA) */
            #hbs-panel input.hbs-sw{-webkit-appearance:none;appearance:none;flex:none;position:relative;width:44px;height:26px;margin:0;border-radius:26px;
                background:#3a3f48;border:0;cursor:pointer;transition:background .15s;touch-action:manipulation;}
            #hbs-panel input.hbs-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#c3c7cd;transition:left .15s;}
            #hbs-panel input.hbs-sw:checked{background:var(--acc);}
            #hbs-panel input.hbs-sw:checked::after{left:21px;background:var(--bg);}
            #hbs-panel input.hbs-sw:focus-visible{outline:2px solid var(--link);outline-offset:2px;}
            /* segmented choice */
            #hbs-panel .hbs-seg{display:inline-flex;flex:none;padding:2px;background:var(--well);border:1px solid var(--edge);border-radius:8px;}
            #hbs-panel .hbs-seg button{min-height:28px;padding:3px 9px;border:0;border-radius:6px;background:none;color:#b3b9c1;font:11.5px var(--font);cursor:pointer;touch-action:manipulation;}
            #hbs-panel .hbs-seg button.hbs-on{background:var(--acc);color:var(--bg);font-weight:700;}
            #hbs-panel .hbs-stnum{display:inline-flex;align-items:center;gap:5px;flex:none;}
            #hbs-panel .hbs-stnum .hbs-input{width:60px;margin:0;text-align:center;}
            #hbs-panel .hbs-stnum small{width:24px;color:var(--mut);font-size:10.5px;}
            #hbs-panel .hbs-stval{flex:none;color:var(--acc);}
            #hbs-panel .hbs-stfoot{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;padding:9px 11px;}
            #hbs-panel .hbs-stfoot > small{margin-left:auto;color:var(--mut);font-size:10.5px;display:inline-flex;align-items:center;gap:5px;}
            #hbs-panel .hbs-stfoot .hbs-btn{margin:0;}
            #hbs-panel .hbs-stmsg{padding:0 11px 8px;margin:0;}
            #hbs-panel .hbs-stnote{display:flex;align-items:flex-start;gap:6px;padding:7px 11px 9px;font-size:10.5px;color:var(--mut);line-height:1.35;}
            #hbs-panel .hbs-stnote a{color:var(--link);}
            #hbs-panel .hbs-stdot{flex:none;display:inline-block;width:8px;height:8px;margin-top:3px;border-radius:50%;background:var(--ok);}
            #hbs-panel .hbs-stfoot .hbs-stdot{margin-top:0;}
            #hbs-panel .hbs-stdot.w{background:#e3a948;}
            #hbs-panel .hbs-stwho{display:flex;align-items:center;gap:10px;padding:10px 11px;border-bottom:1px solid var(--line);}
            #hbs-panel .hbs-stav{flex:none;width:34px;height:34px;border-radius:50%;background:rgba(255,180,84,.12);color:var(--acc);display:flex;align-items:center;justify-content:center;font-weight:800;}
            #hbs-panel .hbs-stpill{display:inline-block;font-size:10px;font-weight:600;border-radius:20px;padding:1px 7px;background:rgba(95,211,138,.12);color:var(--ok);border:1px solid rgba(95,211,138,.35);vertical-align:1px;}
            #hbs-panel .hbs-stkey{display:inline-flex;align-items:center;gap:6px;flex:none;}
            #hbs-panel .hbs-stkey .hbs-btn{margin:0;}
            #hbs-panel .hbs-stfld{padding:0 11px 8px;border-bottom:1px solid var(--line);}
            #hbs-panel .hbs-stfld .hbs-input{width:100%;margin:0;text-align:left;}
            #hbs-panel .hbs-stacc{display:inline !important;color:var(--acc) !important;font-size:11px !important;}
            #hbs-panel .hbs-stopt{display:inline !important;color:var(--mut);font-weight:400;}
            #hbs-panel .hbs-stred{color:var(--bad) !important;border-color:rgba(255,118,118,.4) !important;}
            #hbs-panel .hbs-stcard .hbs-dockwarn{margin:0 11px 8px;}
            @media (max-width:380px){ #hbs-panel .hbs-stit{flex-wrap:wrap;} #hbs-panel .hbs-stit > .hbs-seg{margin-left:auto;} }
            #hbs-panel .hbs-tzset{display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex:0 0 auto;}
            /* 0.2.39 - red update banner (3+ versions behind / required) */
            #hbs-panel .hbs-upd.hbs-updreq{background:#4a1616;border-color:#ff6b6b;color:#ffe0e0;font-size:12.5px;line-height:1.5;padding:8px 10px;}
            #hbs-panel .hbs-upd.hbs-updreq .hbs-btn{margin-left:6px;text-decoration:none;}
            /* 0.2.37 - "your energy isn't reaching the queue" note */
            #hbs-panel .hbs-banner.hbs-warnb{background:#3a1f1f;border-color:#7a3a3a;color:#ffd0d0;text-align:left;line-height:1.45;}
            #hbs-panel .hbs-banner.hbs-warnb .hbs-actions{margin-top:6px;justify-content:flex-start;}
            /* 0.2.35 - low reliability: who's new / dropped a grade */
            #hbs-panel .hbs-relnew{margin:4px 0 6px;padding:6px 10px;border-radius:8px;background:#3a1f1f;border:1px solid #7a3a3a;color:#ffd0d0;font-size:12px;text-align:left;line-height:1.5;}
            #hbs-panel .hbs-relrow.new{border-color:#ff6b6b;box-shadow:inset 3px 0 0 #ff6b6b;}
            #hbs-panel .hbs-relrow .n{position:relative;}
            #hbs-panel .hbs-relrow .n em{align-self:flex-start;font-style:normal;font-size:10px;font-weight:bold;padding:0 6px;border-radius:8px;background:#c0392b;color:#fff;margin:2px 0;}
            /* 0.2.34 - minimized icon: chain timer, you're-up, alert flash */
            #hbs-launcher .hbs-ltime{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);padding:1px 6px;border-radius:9px;background:#111318;border:1px solid var(--acc,#FFB454);
                color:#e8e8e8;font:bold 11px/1.3 Arial,sans-serif;white-space:nowrap;pointer-events:none;}
            #hbs-launcher .hbs-ltime.amber{color:#FFB454;} #hbs-launcher .hbs-ltime.red{color:#fff;background:#c0392b;border-color:#ff6b6b;}
            #hbs-launcher.hbs-l-up{box-shadow:0 0 0 3px #ff4d4d,0 2px 10px rgba(0,0,0,.6);}
            #hbs-launcher.hbs-l-flash,#hbs-launcher.hbs-l-flash.hbs-alerting{animation:hbsLFlash .9s steps(1,end) infinite;}   /* wins over the old 2.6 s hbs-alerting pulse */
            #hbs-launcher.hbs-l-flash.hbs-l-panic,#hbs-launcher.hbs-l-flash.hbs-l-panic.hbs-alerting{animation-duration:.45s;}
            /* 0.2.94 - 🔔 OC icon alert: green label + a hop every 2 s (translate, not transform - the Dock pins transform) */
            #hbs-launcher.hbs-l-oc{border-color:#3ecf6e;color:#3ecf6e;}
            #hbs-launcher.hbs-l-oc:not(.hbs-l-flash):not(.hbs-alerting){animation:hbsOcHop 2s ease-in-out infinite;}
            @keyframes hbsOcHop{0%,60%,100%{translate:0 0;}70%{translate:0 -8px;}80%{translate:0 0;}88%{translate:0 -4px;}}
            #hbs-launcher .hbs-loc{position:absolute;z-index:2;white-space:nowrap;padding:3px 8px;border-radius:9px;background:#3ecf6e;color:#0b2a14;
                font:700 11px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.5);}
            #hbs-launcher .hbs-loc::after{content:"";position:absolute;border:4px solid transparent;}
            #hbs-launcher .hbs-loc.l{right:calc(100% + 9px);top:50%;transform:translateY(-50%);} #hbs-launcher .hbs-loc.l::after{left:100%;top:50%;margin-top:-4px;border-left-color:#3ecf6e;}
            #hbs-launcher .hbs-loc.r{left:calc(100% + 9px);top:50%;transform:translateY(-50%);} #hbs-launcher .hbs-loc.r::after{right:100%;top:50%;margin-top:-4px;border-right-color:#3ecf6e;}
            #hbs-launcher .hbs-loc.t{bottom:calc(100% + 9px);left:50%;transform:translateX(-50%);} #hbs-launcher .hbs-loc.t::after{top:100%;left:50%;margin-left:-4px;border-top-color:#3ecf6e;}
            #hbs-launcher .hbs-loc.b{top:calc(100% + 9px);left:50%;transform:translateX(-50%);} #hbs-launcher .hbs-loc.b::after{bottom:100%;left:50%;margin-left:-4px;border-bottom-color:#3ecf6e;}
            #hbs-launcher.hbs-l-oc:hover::after{opacity:0;}
            /* 0.3.4 - 🛡 the HB button in a Torn profile's Actions row (sized like Torn's buttons at run time) */
            #hbs-profbtn{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;vertical-align:top;
                min-width:34px;min-height:34px;background:#333;border:1px solid #a8742c;border-radius:5px;color:#FFB454;text-decoration:none;
                cursor:pointer;touch-action:manipulation;font-family:Arial,sans-serif;line-height:1;overflow:hidden;}
            #hbs-profbtn:hover{border-color:#FFB454;background:#3b3b3b;}
            #hbs-profbtn b{font-size:15px;font-weight:700;} #hbs-profbtn i{font-style:normal;font-size:9px;font-weight:700;margin-top:2px;color:#FFB454;}
            #hbs-profbtn svg{width:20px;height:20px;}
            /* 0.3.3 - 🏷 "HB SUITE" on the built-in dock's closed tab: chevron on top, vertical lettering reading upward */
            #torn-dock[data-hbs="1"] .torn-dock-tab{flex-direction:column;gap:6px;height:auto;min-height:104px;padding:8px 0;}
            #torn-dock[data-hbs="1"] .torn-dock-tab .hbs-dock-word{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;
                font:700 10.5px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:1.5px;pointer-events:none;}
            /* 0.3.0 - 🧲 alert label on the Torn Dock's tab / pill while the dock is closed */
            #torn-dock .torn-dock-tab,#torn-dock .torn-dock-pill{position:relative;overflow:visible;}
            #torn-dock .hbs-dtl{position:absolute;top:50%;transform:translateY(-50%);white-space:nowrap;padding:3px 8px;border-radius:9px;background:#3ecf6e;color:#0b2a14;
                font:700 11px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.5);}
            #torn-dock .hbs-dtl.r{left:calc(100% + 8px);} #torn-dock .hbs-dtl.l{right:calc(100% + 8px);} #torn-dock .hbs-dtl.b{top:calc(100% + 8px);left:50%;transform:translateX(-50%);}
            #torn-dock.hbs-d-join .hbs-dtl{background:#e53935;color:#fff;}
            /* (0.3.13, user: "HB Suite dock arrow tab doesn't need a notify highlight and shake effect. The icon already has it.")
               the tab / pill is no longer recoloured or animated - only the small label stays */
            #torn-dock[data-open="true"] .torn-dock-tab .hbs-dtl{display:none;}
            /* 0.3.27 - 🧲 Top Mount badge on the closed dock's round button (count + colour, no wording) */
            /* 0.3.28 - the badge sits on the Suite heart (the Top Mount no longer closes) */
            #torn-dock .hbs-tmb{position:absolute;top:-6px;right:-8px;z-index:3;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;
                border-radius:10px;border:2px solid #1b1e24;font:700 12px/16px Arial,sans-serif;text-align:center;pointer-events:none;}
            #torn-dock .hbs-tmb.r{background:#e53935;color:#fff;}
            #torn-dock .hbs-tmb.a{background:#FFB454;color:#3a2600;}
            #torn-dock .hbs-tmb.g{background:#3ecf6e;color:#0b2a14;}
            #torn-dock .torn-dock-pill .hbs-tmb{top:-4px;right:-12px;min-width:18px;height:18px;font-size:11px;line-height:14px;}
            #torn-dock.torn-dock--top .hbs-loc{display:none;}   /* 0.3.27 - no alert wording on the Top Mount */
            /* 0.3.28 - 🧲 TOP MOUNT (user: "This Heart icon should be the main icon for the Top Mount. Alerts should just be
               badges on the icon." / "Top Mounted should always be visible, no need for a minimize arrow."):
               always open (no ⌃ / round button), the heart first and still there while the Suite is open (amber edge = open),
               alerts only as the badge - no ring / flash / hop / shake / glow - and the chain timer kept under it */
            /* (0.3.30, user: "Readd the minimize button" / "Arrow pointing down for the minimized view.") the ⌃ minimizes
               again; minimized = a small tab hanging under Torn's header with a ⌄ (the dock's pill, restyled) */
            #torn-dock.torn-dock--top .torn-dock-body:has(.hbs-ltime){padding-bottom:11px;}
            #torn-dock.torn-dock--top .torn-dock-pill{width:46px;height:22px;margin-top:-5px;border-radius:0 0 10px 10px;border-top:0;
                background:#1f2228;color:var(--acc,#FFB454);box-shadow:0 4px 12px rgba(0,0,0,.45);}
            #torn-dock.torn-dock--top .torn-dock-pill svg{width:15px;height:15px;}
            /* (0.3.33, user: "instead of showing (1) alert for a low chain, anytime a chain is active, show the timer above the
               minimized arrow-down icon") minimized Top Mount: the live chain timer over the ⌄ - white, amber under your 1st
               alert, red under 30 s; it flashes while you're up / a chain alert rings / under 30 s */
            #torn-dock.torn-dock--top .torn-dock-pill.hbs-tmt-on{height:auto;min-height:22px;width:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 0 1px;}
            #torn-dock .hbs-tmt{display:block;font:700 12px/13px Arial,sans-serif;color:#fff;font-variant-numeric:tabular-nums;pointer-events:none;}
            #torn-dock .hbs-tmt.amber{color:#FFB454;} #torn-dock .hbs-tmt.red{color:#ff5b5b;}
            #torn-dock .torn-dock-pill.hbs-tmt-amber{border-color:#FFB454 !important;} #torn-dock .torn-dock-pill.hbs-tmt-red{border-color:#ff5b5b !important;}
            #torn-dock .torn-dock-pill.hbs-tmt-flash .hbs-tmt{animation:hbsTmtFlash .9s steps(1,end) infinite;}
            @keyframes hbsTmtFlash{0%{opacity:1;}50%{opacity:.25;}}
            #torn-dock.torn-dock--top #hbs-launcher{order:-1;display:flex !important;}
            #torn-dock.torn-dock--top #hbs-launcher,#torn-dock.torn-dock--top #hbs-launcher[class]{animation:none !important;translate:none !important;rotate:none !important;
                border:1px solid var(--edge) !important;color:#9aa0a8 !important;box-shadow:0 3px 10px rgba(0,0,0,.45) !important;
                background:linear-gradient(180deg,var(--raise),var(--bg)) !important;}
            #torn-dock.torn-dock--top #hbs-launcher:not(.hbs-show){border-color:var(--acc,#FFB454) !important;color:var(--acc,#FFB454) !important;}
            /* 0.2.99 - 🧲 built-in Dock: the Home card + the two-docks warning */
            #hbs-panel .hbs-docknote{border-color:#FFB454 !important;}
            #hbs-panel .hbs-dockwarn{margin:4px 0 8px;padding:7px 9px;border:1px solid #e53935;border-radius:7px;background:#2a1717;color:#ffd6d6;font-size:11.5px;line-height:1.4;}
            #hbs-panel .hbs-dockwarn b{color:#ff6b6b;}
            /* 0.2.95 - 🚨 not in a crime: red + a shake every 2 s (rotate, not transform - the Dock pins transform) */
            #hbs-launcher.hbs-l-join{border:2px solid #ff4d4d;color:#ff4d4d;}
            #hbs-launcher.hbs-l-join:not(.hbs-l-flash):not(.hbs-alerting){animation:hbsOcShake 2.2s ease-in-out infinite;}
            @keyframes hbsOcShake{0%,70%,100%{rotate:0deg;}74%{rotate:-14deg;}78%{rotate:12deg;}82%{rotate:-9deg;}86%{rotate:6deg;}90%{rotate:0deg;}}
            #hbs-launcher.hbs-l-join .hbs-loc{background:#e53935;color:#fff;rotate:0deg;}
            #hbs-launcher.hbs-l-join .hbs-loc.l::after{border-left-color:#e53935;} #hbs-launcher.hbs-l-join .hbs-loc.r::after{border-right-color:#e53935;}
            #hbs-launcher.hbs-l-join .hbs-loc.t::after{border-top-color:#e53935;} #hbs-launcher.hbs-l-join .hbs-loc.b::after{border-bottom-color:#e53935;}
            #hbs-launcher.hbs-l-join:hover::after{opacity:0;}   /* the hover name label would sit on top of ours */
            @keyframes hbsLFlash{0%{background:#ff3b30;box-shadow:0 0 0 6px rgba(255,59,48,.55),0 0 18px 6px rgba(255,59,48,.6);transform:scale(1.12);}
                50%{background:#FFB454;box-shadow:0 0 0 2px rgba(255,180,84,.5);transform:scale(1);}}
            /* 0.2.33 - 🛡 low reliability rows */
            #hbs-panel .hbs-rel{display:flex;flex-direction:column;gap:4px;margin:4px 0 6px;}
            #hbs-panel .hbs-relrow{display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px;background:#1b1e24;border:1px solid #2c313a;text-align:left;}
            #hbs-panel .hbs-relrow .g{flex:0 0 26px;height:26px;line-height:26px;border-radius:6px;text-align:center;color:#111;font-size:14px;}
            #hbs-panel .hbs-relrow .n{flex:1;min-width:0;display:flex;flex-direction:column;}
            #hbs-panel .hbs-relrow .n a{font-weight:bold;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
            #hbs-panel .hbs-relrow .n small{color:#999;font-size:10.5px;}
            #hbs-panel .hbs-relrow .sc{flex:0 0 64px;display:flex;flex-direction:column;align-items:flex-end;gap:3px;}
            #hbs-panel .hbs-relrow .sc b{font-size:14px;line-height:1;}
            #hbs-panel .hbs-relrow .sc i{display:block;width:100%;height:4px;border-radius:2px;background:#2c313a;overflow:hidden;}
            #hbs-panel .hbs-relrow .sc u{display:block;height:100%;text-decoration:none;}
            /* 0.2.32 - ✅ Getting started */
            #hbs-panel .hbs-onb{box-shadow:inset 3px 0 0 var(--acc);text-align:left;}
            #hbs-panel .hbs-onbrow{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid #2c313a;}
            #hbs-panel .hbs-onbrow i{font-style:normal;width:18px;text-align:center;color:#888;font-weight:bold;}
            #hbs-panel .hbs-onbrow span{flex:1;min-width:0;display:flex;flex-direction:column;}
            #hbs-panel .hbs-onbrow small{color:#888;font-size:10.5px;}
            #hbs-panel .hbs-onbrow.ok i{color:#7CFC9A;} #hbs-panel .hbs-onbrow.ok b{color:#888;font-weight:normal;text-decoration:line-through;}
            /* 0.2.31 - chain goal + tab dots */
            #hbs-panel .hbs-goal{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 12px;margin:6px 0 4px;padding:6px 10px;border-radius:8px;background:#1b1e24;border:1px solid #2c313a;font-size:12px;color:#bbb;}
            #hbs-panel .hbs-goal b{color:#e8e8e8;} #hbs-panel .hbs-goal span:first-child b{color:var(--acc);}
            #hbs-panel .hbs-tabs button{position:relative;}
            #hbs-panel .hbs-tdot{position:absolute;top:4px;left:calc(50% + 9px);width:9px;height:9px;border-radius:50%;background:#FF4D4D;box-shadow:0 0 0 2px #111318;}
            /* 0.2.30 - unfilled roles in 🚀 Deployed crimes */
            #hbs-panel .hbs-depm.open{background:rgba(255,107,107,.06);}
            #hbs-panel .hbs-depm.open i{color:#888;}
            /* 0.2.27 - bonus guard */
            #hbs-panel .hbs-bguard{font-size:11px;color:#FFB454;margin:4px 0 2px;}
            #hbs-panel .hbs-btn.hbs-warnbtn{background:#5a4417;color:#FFD48A;border-color:#8a6a2a;}
            /* 0.2.26 - 📌 OC assignment tile */
            #hbs-panel .hbs-pin.hbs-ocpin{box-shadow:inset 3px 0 0 var(--acc);cursor:pointer;}
            #hbs-panel .hbs-ocpin .hbs-pin-l{flex-wrap:wrap;row-gap:2px;white-space:normal;}
            #hbs-panel .hbs-ocpin .hbs-pin-t{color:var(--acc);font-size:14px;}
            #hbs-panel .hbs-ocpin .hbs-pin-s{flex-basis:100%;white-space:normal;}
            /* 0.2.25 - role weights */
            #hbs-panel .hbs-wt{display:inline-block;margin-left:4px;padding:0 5px;border-radius:8px;background:#2a2440;color:#d9ccff;font-size:10px;font-weight:bold;white-space:nowrap;vertical-align:middle;}
            #hbs-panel .hbs-depm .r .hbs-wt{display:block;margin:2px 0 0;width:max-content;}
            /* 0.2.23 - 🚀 Deployed crimes / 📡 Sharing rows */
            #hbs-panel .hbs-dep{margin:6px 0;text-align:left;}
            #hbs-panel .hbs-depm{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:4px 2px;border-top:1px solid #2c313a;font-size:12px;text-align:left;}
            #hbs-panel .hbs-depm .r{flex:0 0 32%;color:#bbb;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
            #hbs-panel .hbs-depm a{flex:1 1 auto;min-width:35%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:bold;}
            #hbs-panel .hbs-depm .s{font-size:11px;white-space:nowrap;} #hbs-panel .hbs-depm .s.ok{color:#7CFC9A;} #hbs-panel .hbs-depm .s.q{color:#FFB454;} #hbs-panel .hbs-depm .s.no{color:#ff6b6b;}
            #hbs-panel .hbs-depm .p{font-size:11px;color:#888;min-width:30px;text-align:right;}
            #hbs-panel .hbs-depm.t{display:grid;grid-template-columns:30% minmax(0,1fr) auto;gap:2px 8px;}
            #hbs-panel .hbs-depm.t .n{display:flex;flex-direction:column;min-width:0;}
            #hbs-panel .hbs-depm.t .n a{min-width:0;}
            /* 0.2.23 - paged lists */
            #hbs-panel .hbs-pgmore{display:flex;flex-direction:column;align-items:center;gap:4px;margin:10px 0 4px;}
            #hbs-panel .hbs-pgmore small,#hbs-panel .hbs-pgend{font-size:10.5px;color:#888;text-align:center;}
            #hbs-panel .hbs-pgend{margin:10px 0 4px;}
            /* 0.2.22 - queue runway + dead-chain timer */
            #hbs-panel .hbs-runway{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0 2px;}
            #hbs-panel .hbs-runway > div{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6px 4px;border-radius:8px;
                background:#1b1e24;border:1px solid #2c313a;text-align:center;min-width:0;}
            #hbs-panel .hbs-runway b{font-size:15px;color:#e8e8e8;line-height:1.2;}
            #hbs-panel .hbs-runway small{font-size:9.5px;color:#888;text-transform:uppercase;letter-spacing:.4px;line-height:1.25;margin-top:2px;}
            #hbs-panel .hbs-runway .ok b{color:#7CFC9A;} #hbs-panel .hbs-runway .no b{color:#ff6b6b;}
            @media (max-width:360px){ #hbs-panel .hbs-runway{grid-template-columns:repeat(2,1fr);} }
            #hbs-panel .hbs-big.hbs-dead{color:#666;}
            /* 0.2.21 - 🔍 Alert check */
            #hbs-panel .hbs-allog{display:flex;flex-direction:column;gap:2px;margin:4px 0 8px;max-height:220px;overflow:auto;text-align:left;font-size:11px;}
            #hbs-panel .hbs-allog > div{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;padding:3px 6px;border-radius:6px;background:#1b1e24;}
            #hbs-panel .hbs-allog span{color:#888;min-width:54px;}
            #hbs-panel .hbs-allog em{font-style:normal;color:#bbb;margin-left:auto;}
            /* 0.2.20 - 🛠 Chain settings (leaders) */
            #hbs-panel .hbs-cwcfg{margin-top:6px;text-align:left;}
            #hbs-panel .hbs-cwcfg .hbs-ck{display:flex;align-items:center;gap:8px;padding:8px 0;text-align:left;}
            #hbs-panel .hbs-cwcfg .hbs-ck small{color:#888;}
            #hbs-panel .hbs-cfgrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #2c313a;}
            #hbs-panel .hbs-cfgrow > span:first-child{display:flex;flex-direction:column;min-width:0;}
            #hbs-panel .hbs-cfgrow small{color:#888;font-size:10.5px;}
            #hbs-panel .hbs-cfgin{display:flex;align-items:center;gap:6px;flex:0 0 auto;}
            #hbs-panel .hbs-cfgin input{width:78px;text-align:right;}
            #hbs-panel .hbs-cfgin small{min-width:44px;color:var(--acc);}
            /* 0.2.19 - fold bars (Retals / Schedule) */
            #hbs-panel .hbs-fold{display:flex;align-items:center;gap:8px;width:100%;margin:14px 0 0;padding:9px 12px;border-radius:9px;cursor:pointer;
                background:#1b1e24;border:1px solid #2c313a;border-left:3px solid var(--acc);color:#e8e8e8;font:inherit;text-align:left;touch-action:manipulation;}
            #hbs-panel .hbs-fold:hover{background:#21252d;}
            #hbs-panel .hbs-fold .ic{font-size:15px;}
            #hbs-panel .hbs-fold .tt{font-weight:bold;font-size:12.5px;color:var(--acc);white-space:nowrap;}
            #hbs-panel .hbs-fold .mt{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:11px;color:#bbb;min-width:0;overflow:hidden;white-space:nowrap;}
            #hbs-panel .hbs-fold .mt small{color:#888;}
            #hbs-panel .hbs-fold .cv{display:inline-block;transition:transform .15s;color:var(--acc);font-size:12px;}
            #hbs-panel .hbs-fold.open{border-radius:9px 9px 0 0;border-bottom-color:transparent;}
            #hbs-panel .hbs-fold.open .cv{transform:rotate(90deg);}
            #hbs-panel .hbs-fold.alert{border-left-color:#ff6b6b;}
            #hbs-panel .hbs-foldn{display:inline-block;min-width:18px;padding:0 6px;border-radius:9px;background:#2c313a;color:#fff;text-align:center;font-size:11px;}
            #hbs-panel .hbs-fold.alert .hbs-foldn{background:#c0392b;}
            #hbs-panel .hbs-foldme{padding:1px 6px;border-radius:9px;background:#2f5d33;color:#b9f5c0;font-weight:bold;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-foldb{padding:6px 10px 8px;border:1px solid #2c313a;border-top:0;border-radius:0 0 9px 9px;background:#16191e;}
            #hbs-panel .hbs-fold:not(.open) + .hbs-foldb{border-top:1px solid #2c313a;border-radius:9px;margin-top:4px;}
            #hbs-panel .hbs-foldb .hbs-sec:first-child{margin-top:4px;}
            /* 0.2.18 - Chain Watch queue + bonus line */
            .hbs-bonusline{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0;padding:6px 10px;border-radius:8px;background:#2a2440;border:1px solid #4a3f6e;color:#d9ccff;font-size:12px;}
            .hbs-bonusline .hbs-mini{margin-left:auto;}
            .hbs-cap{font-size:12px;font-weight:bold;color:#7CFC9A;margin:2px 0 6px;}
            .hbs-cap.warn{color:#FFB454;} .hbs-cap.low{color:#ff6b6b;}
            .hbs-q{display:flex;flex-direction:column;gap:4px;}
            .hbs-qr{padding:6px 8px;border-radius:8px;background:#1b1e24;border:1px solid #2c313a;}
            .hbs-qr.up{box-shadow:inset 3px 0 0 #4caf50;border-color:#2f5d33;}
            .hbs-qr.bon{box-shadow:inset 3px 0 0 #9b87f5;}
            .hbs-qr.me{border-color:#FFB454;}
            .hbs-qr.dim{opacity:.55;}
            .hbs-qr .m{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;}
            .hbs-qr .m .p{min-width:16px;color:#888;font-weight:bold;}
            .hbs-qr .m a{font-weight:bold;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:45%;}
            .hbs-qr .m .h{margin-left:auto;font-weight:bold;font-size:15px;color:#e8e8e8;}
            .hbs-qr .m .h small{font-size:10px;font-weight:normal;color:#888;margin-left:2px;}
            .hbs-qr.dry .h{color:#ff6b6b;}
            .hbs-qt{font-size:10px;font-weight:bold;padding:1px 6px;border-radius:9px;background:#2c313a;color:#ccc;white-space:nowrap;}
            .hbs-qt.up{background:#2f5d33;color:#b9f5c0;} .hbs-qt.bon{background:#4a3f6e;color:#d9ccff;}
            .hbs-qt.cant{background:#5a2626;color:#ffc4c4;} .hbs-qt.hit{background:#1f4d3a;color:#7CFC9A;}
            .hbs-qr .st{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:3px;padding-left:22px;font-size:11px;}
            .hbs-qr .st span{display:inline-flex;align-items:center;gap:3px;}
            .hbs-qr .st .en{color:#7CFC9A;font-weight:bold;} .hbs-qr .st .cd{color:#FFB454;} .hbs-qr .st .blk{color:#FF6B6B;} .hbs-qr .st .ok{color:#888;} .hbs-qr .st .n{color:#888;}
            .hbs-qr .st .bolt.off{opacity:.3;filter:grayscale(1);}
            .hbs-ic{height:12px;width:auto;vertical-align:middle;}
            /* 0.2.18 - Armory Loan Filter (on Torn's page, outside the panel) */
            .hbs-armbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:6px 0;padding:6px 10px;border-radius:8px;background:#1b1e24;
                border:1px solid #33373f;color:#eaeaea;font:12px Arial,sans-serif;}
            .hbs-armbar label{display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:bold;color:#FFB454;}
            .hbs-armbar span{opacity:.7;}
            li.hbs-armhide{display:none !important;}
            /* 0.2.15 - Home Latest tiles */
            #hbs-panel .hbs-latest{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px;}
            #hbs-panel .hbs-lt{display:flex;flex-direction:column;gap:3px;padding:6px;border-radius:9px;background:var(--card);border:1px solid var(--edge);text-decoration:none;color:inherit;min-width:0;}
            #hbs-panel .hbs-lt .k{font-size:9.5px;letter-spacing:.5px;text-transform:uppercase;color:var(--acc);font-weight:800;}
            #hbs-panel .hbs-lt img{width:100%;height:70px;object-fit:cover;object-position:top;border-radius:6px;background:var(--well);}
            #hbs-panel .hbs-lt b{font-size:11.5px;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}
            #hbs-panel .hbs-lt small{font-size:10px;opacity:.65;}
            /* 0.2.13 - OC crime card for narrow panels: ready line, seat blocks with a planning bar */
            #hbs-panel .hbs-ocready{margin-top:7px;padding:6px 8px;border-radius:8px;background:var(--well);border:1px solid var(--edge);}
            #hbs-panel .hbs-ocready small{display:block;font-size:10.5px;opacity:.7;}
            #hbs-panel .hbs-seat{max-width:520px;margin:0 auto;padding:6px 8px;border-bottom:1px solid var(--edge);text-align:left;}
            #hbs-panel .hbs-seat.me{background:#2a2414;box-shadow:inset 3px 0 0 var(--acc);border-radius:4px;}
            #hbs-panel .hbs-seat.open{opacity:.6;}
            #hbs-panel .hbs-seat .t{display:flex;justify-content:space-between;gap:8px;align-items:baseline;}
            #hbs-panel .hbs-seat .t span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
            #hbs-panel .hbs-seat .b{display:grid;grid-template-columns:1fr auto auto;gap:8px;align-items:center;margin-top:3px;}
            #hbs-panel .hbs-seat .b i{display:block;height:5px;border-radius:3px;background:var(--edge);overflow:hidden;}
            #hbs-panel .hbs-seat .b em{display:block;height:100%;background:var(--ok);}
            #hbs-panel .hbs-seat .b small{font-size:10.5px;opacity:.85;white-space:nowrap;}
            /* 0.2.11 - recruit layout for narrow panels */
            #hbs-panel .hbs-chips[data-chips="rsv"]{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:5px;}
            #hbs-panel .hbs-chips[data-chips="rsv"] button{margin:0;}
            #hbs-panel .hbs-rstool{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;}
            #hbs-panel .hbs-rstool > label{grid-column:1 / -1;}
            #hbs-panel .hbs-rstool .hbs-btn{margin:0;width:100%;font-size:11.5px;}
            #hbs-panel .hbs-rsfld{display:flex;flex-direction:column;gap:2px;text-align:left;min-width:0;}
            #hbs-panel .hbs-rsfld > span{font-size:9.5px;letter-spacing:.4px;text-transform:uppercase;opacity:.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-rsfld .hbs-input{width:100%;box-sizing:border-box;text-align:right;} #hbs-panel .hbs-rsfld select.hbs-input{text-align:left;}
            #hbs-panel .hbs-rsfldck{justify-content:flex-start;} #hbs-panel .hbs-rsfldck input{width:18px;height:18px;margin:4px 0 0;}
            /* (0.3.9) ⚙ Criteria - compact rows: name | limit · weight | must | ✕ (fixed widths so Torn / PDA can't stretch them) */
            /* (0.3.16) 🔎 Enemy Scout - hourly bars + strength bands */
            #hbs-panel .hbs-ibtn.hbs-spin{animation:hbsRefSpin .9s linear infinite;}   /* (0.3.18) ↻ while refreshing */
            @keyframes hbsRefSpin{to{transform:rotate(360deg);}}
            #hbs-panel [data-h="reload"]{touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}
            #hbs-panel .hbs-scchart{position:relative;height:76px;margin:8px 0 0 20px;}
            #hbs-panel .hbs-scchart .g{position:absolute;left:0;right:0;border-top:1px dashed var(--edge);}
            #hbs-panel .hbs-scchart .y{position:absolute;left:-20px;width:16px;text-align:right;font-size:9px;opacity:.55;transform:translateY(50%);}
            #hbs-panel .hbs-scchart .hbs-scbars{position:absolute;inset:0;height:auto;margin:0;}
            #hbs-panel .hbs-scbars i{cursor:pointer;touch-action:manipulation;} #hbs-panel .hbs-scbars i.sel{outline:1.5px solid #fff;outline-offset:0;}
            #hbs-panel .hbs-sctip{position:absolute;top:-4px;background:#2a2f37;border:1px solid var(--acc);border-radius:6px;padding:2px 6px;font-size:10.5px;white-space:nowrap;pointer-events:none;}
            #hbs-panel .hbs-scchart + .hbs-scax{margin-left:20px;}
            /* (0.3.20) FFScouter difficulty tags (rows, tiles, High priority) + the 🚨 High priority card */
            #hbs-panel .hbs-fd{display:inline-block;font:600 10px/1.5 var(--font);border-radius:9px;padding:0 6px;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;}
            #hbs-panel .hbs-fd.e{background:rgba(62,207,110,.18);color:#57d98a;} #hbs-panel .hbs-fd.m{background:rgba(255,212,84,.18);color:#ffd454;}
            #hbs-panel .hbs-fd.d{background:rgba(255,150,70,.2);color:#ff9646;} #hbs-panel .hbs-fd.i{background:rgba(255,90,90,.22);color:#ff5a5a;}
            #hbs-panel .hbs-wrow .n .hbs-fd{margin-top:2px;}
            #hbs-panel .hbs-wgrid a span.hbs-fd{display:inline-block;font-size:10px;margin-top:2px;} #hbs-panel .hbs-wgrid a span.hbs-fd.e{color:#57d98a;} #hbs-panel .hbs-wgrid a span.hbs-fd.m{color:#ffd454;}
            #hbs-panel .hbs-wgrid a span.hbs-fd.d{color:#ff9646;} #hbs-panel .hbs-wgrid a span.hbs-fd.i{color:#ff5a5a;}
            #hbs-panel .hbs-wgrid a.fd-e{border-left:3px solid #57d98a;} #hbs-panel .hbs-wgrid a.fd-m{border-left:3px solid #ffd454;}
            #hbs-panel .hbs-wgrid a.fd-d{border-left:3px solid #ff9646;} #hbs-panel .hbs-wgrid a.fd-i{border-left:3px solid #ff5a5a;}
            #hbs-panel .hbs-card.hbs-prio{border-color:#7a3030;background:rgba(255,90,90,.04);}
            #hbs-panel .hbs-prow{padding:6px 0;border-top:1px solid var(--edge);text-align:left;min-width:0;} #hbs-panel .hbs-prow.off{opacity:.55;}
            #hbs-panel .hbs-prow .a{display:flex;align-items:center;gap:6px;min-width:0;}
            #hbs-panel .hbs-prow .a .n{flex:1 1 auto;min-width:0;font-weight:bold;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-prow .a .hbs-btn{flex:0 0 auto;text-decoration:none;margin:0;}
            #hbs-panel .hbs-psc{flex:0 0 auto;font:700 10px/1.5 var(--font);color:#14171c;background:#ff7676;border-radius:8px;padding:0 6px;}
            #hbs-panel .hbs-ptags{display:flex;flex-wrap:wrap;gap:3px;margin-top:3px;} #hbs-panel .hbs-ptags span{font-size:10px;border-radius:9px;padding:1px 6px;background:var(--well);color:#c9ced4;white-space:nowrap;}
            #hbs-panel .hbs-ptags span.fire{background:rgba(255,90,90,.18);color:#ff7676;}
            #hbs-panel .hbs-pmeta{display:flex;flex-wrap:wrap;align-items:center;gap:3px 7px;margin-top:3px;font-size:10.5px;color:#999;}
            #hbs-panel .hbs-pnote{margin-top:4px;border-left:3px solid var(--acc);background:rgba(255,180,84,.07);padding:3px 6px;font-size:11px;border-radius:0 5px 5px 0;overflow-wrap:anywhere;}
            #hbs-panel .hbs-pin{width:100%;box-sizing:border-box;margin-top:5px;text-align:left;} #hbs-panel .hbs-pact{display:flex;gap:6px;justify-content:flex-end;margin-top:5px;}
            #hbs-panel .hbs-pall{display:block;margin:6px auto 2px;}
            /* (0.3.21) scout names with difficulty tag + estimate, Show more, them-vs-us bars */
            #hbs-panel .hbs-scrow{align-items:center;} #hbs-panel .hbs-scrow > span:first-child{min-width:0;text-align:left;}
            #hbs-panel .hbs-scnm{display:inline;} #hbs-panel .hbs-scmeta{display:flex;flex-wrap:wrap;align-items:center;gap:3px 6px;margin-top:2px;}
            #hbs-panel .hbs-scest{font-size:10.5px;color:#999;}
            #hbs-panel .hbs-scmore{display:flex;gap:6px;justify-content:center;margin:6px 0 2px;}
            /* (0.3.37) Home layout A: on/off switches (pass rates, battle / work stats sharing), the stats bar, the name plate */
            #hbs-panel .hbs-tog{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin:8px 0 0;padding:4px 0;background:none;border:0;color:inherit;font:inherit;font-size:11.5px;text-align:left;cursor:pointer;}
            #hbs-panel .hbs-tog small{display:block;opacity:.6;font-size:10.5px;}
            #hbs-panel .hbs-tog i{flex:0 0 auto;width:34px;height:18px;border-radius:9px;background:#2b3039;position:relative;transition:background .15s;}
            #hbs-panel .hbs-tog i:after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#98a1ab;transition:left .15s;}
            #hbs-panel .hbs-tog.on i{background:var(--acc);} #hbs-panel .hbs-tog.on i:after{left:18px;background:#2a1c00;}
            #hbs-panel .hbs-hbar{display:flex;justify-content:space-between;width:100%;margin:10px 0 0;}
            #hbs-panel .hbs-hplate .hbs-tiles,#hbs-panel .hbs-hoc .hbs-tiles{grid-template-columns:repeat(4,minmax(0,1fr));}
            #hbs-panel [data-chips="hh"]{margin-top:10px;}
            /* (0.3.38) Chain tab layout A: badge, your spot line, the 4 equal buttons, one-line queue rows from #4 */
            #hbs-panel .hbs-cwbadge{font-size:11px;white-space:nowrap;} #hbs-panel .hbs-cwbadge.on{color:#7fd08a;border-color:#3d6b41;}
            #hbs-panel .hbs-cwme{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;font-size:11.5px;}
            #hbs-panel .hbs-cwme .hbs-chip.on{color:var(--acc);border-color:var(--acc);} #hbs-panel .hbs-cwst{display:flex;gap:8px;flex-wrap:wrap;opacity:.9;}
            #hbs-panel .hbs-cwst span{display:inline-flex;align-items:center;gap:2px;} #hbs-panel .hbs-cwst svg{width:12px;height:12px;}
            #hbs-panel .hbs-cwhit{margin-top:7px;} #hbs-panel .hbs-cwhit .hbs-btn{flex:1;padding:9px;}
            #hbs-panel .hbs-cwbtns{display:flex;gap:5px;margin-top:5px;} #hbs-panel .hbs-cwbtns .hbs-btn{flex:1;display:flex;flex-direction:column;align-items:center;padding:5px 2px;font-size:14px;margin:0;}
            #hbs-panel .hbs-cwbtns small{font-size:11px;} #hbs-panel .hbs-cwbtns .hbs-cwlv{color:#ff8a80;}
            #hbs-panel [data-chips="cwsub"]{margin-top:10px;flex-wrap:wrap;} #hbs-panel .hbs-cwqsum{margin:4px 0 5px;}
            #hbs-panel .hbs-chg.hbs-chrows{display:block;margin-top:4px;} #hbs-panel .hbs-ch.hbs-chrow{background:none;border:0;border-bottom:1px solid #1f232a;border-radius:0;padding:5px 2px;box-shadow:none;}
            #hbs-panel .hbs-ch.hbs-chrow.me{background:#2a2416;} #hbs-panel .hbs-chrow .ps{font-weight:bold;font-size:11px;opacity:.8;margin-right:2px;}
            #hbs-panel .hbs-foldb.hbs-flat{padding:4px 0 0;border:0;background:none;}
            /* (0.3.38) OC tab layout A */
            #hbs-panel .hbs-ocpay{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 8px;margin-top:4px;white-space:normal;padding:0;border:0;border-radius:0;background:none;font:inherit;color:inherit;}   /* (0.3.41) the crime page's pill style (.hbs-ocpay, nowrap) leaked in: the line couldn't wrap and pushed the OC tab wider than the panel (PDA) */
            #hbs-panel .hbs-ocpay .hbs-sub{margin:0;text-align:left;min-width:0;flex:1 1 180px;} #hbs-panel .hbs-ocpay > span:last-child{white-space:nowrap;}
            #hbs-panel .hbs-ocpay b{font-size:20px;color:#7fd08a;} #hbs-panel .hbs-ocpay small{font-size:10.5px;opacity:.7;}
            #hbs-panel .hbs-ocyou b{color:var(--acc);} #hbs-panel .hbs-ocopen{color:var(--acc);}
            #hbs-panel .hbs-ocpick{background:#14161b;border:1px solid #2b3039;border-radius:10px;padding:8px;margin-top:6px;} #hbs-panel .hbs-ocpick.asg{border-color:#FFB45488;}
            #hbs-panel .hbs-ocpick .hbs-chip.on{color:var(--acc);border-color:#FFB45466;}
            #hbs-panel .hbs-ocpk{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:5px;font-size:11.5px;} #hbs-panel .hbs-ocpk b{font-size:inherit;}
            #hbs-panel .hbs-ocpk span:last-child b{color:#7fd08a;font-size:15px;} #hbs-panel .hbs-ocpk small{font-size:10.5px;opacity:.7;}
            /* (0.3.38) War tab layout A + ⚖ termed war + Enemy Scout threats */
            #hbs-panel .hbs-wcd{font-size:30px;} #hbs-panel .hbs-wprog{height:7px;border-radius:4px;background:var(--well);margin:8px 0 3px;overflow:hidden;}
            #hbs-panel .hbs-wprog i{display:block;height:100%;background:var(--acc);border-radius:4px;}
            #hbs-panel .hbs-wpace{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:var(--mut);flex-wrap:wrap;}
            #hbs-panel .hbs-wrules{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0 0;padding:6px 9px;border:1px solid var(--edge);border-radius:8px;background:var(--well);font-size:11.5px;cursor:pointer;text-align:left;}
            #hbs-panel .hbs-wrules span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} #hbs-panel .hbs-wrules i{font-style:normal;opacity:.6;}
            #hbs-panel [data-chips="ws"]{margin-top:10px;}
            #hbs-panel .hbs-sct4 .hbs-tiles{grid-template-columns:repeat(4,minmax(0,1fr));}
            #hbs-panel .hbs-thr{padding:7px 0;border-top:1px solid var(--line);text-align:left;} #hbs-panel .hbs-thr:first-of-type{border-top:0;}
            #hbs-panel .hbs-thr .a{display:flex;align-items:center;gap:6px;flex-wrap:wrap;} #hbs-panel .hbs-thr .a a{font-weight:bold;color:var(--txt);text-decoration:none;}
            #hbs-panel .hbs-thr .a small{font-size:10.5px;color:var(--mut);}
            #hbs-panel .hbs-thr .why{margin:3px 0 0;font-size:11px;color:#c5cad1;line-height:1.45;}
            #hbs-panel .hbs-tlv{font:700 10px/1.6 var(--font);border-radius:9px;padding:0 7px;text-transform:uppercase;letter-spacing:.03em;}
            #hbs-panel .hbs-tlv.h{background:rgba(255,90,90,.22);color:#ff6b6b;} #hbs-panel .hbs-tlv.m{background:rgba(255,180,84,.2);color:#FFB454;} #hbs-panel .hbs-tlv.l{background:rgba(152,161,171,.18);color:#aab2bb;}
            #hbs-panel .hbs-term{border-color:#3d7bd1;background:linear-gradient(160deg,#14233a,#12161c);} #hbs-panel .hbs-term.stop{border-color:#e4382e;background:linear-gradient(160deg,#3a1616,#16181c);}
            #hbs-panel .hbs-tbadge.w{background:#1d3b66;color:#cfe3ff;border-color:#3d7bd1;} #hbs-panel .hbs-tbadge.l{background:#4a2a12;color:#ffd7a8;border-color:#d9771f;}
            #hbs-panel .hbs-tnow{display:flex;flex-direction:column;align-items:flex-start;gap:1px;margin:6px 0 2px;text-align:left;} #hbs-panel .hbs-tnow span{font-size:10.5px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em;}
            #hbs-panel .hbs-tnow b{font-size:14px;color:#fff;}
            #hbs-panel .hbs-tnote{margin:6px 0 0;padding:5px 8px;border-radius:7px;background:rgba(61,123,209,.18);color:#cfe3ff;font-size:11.5px;text-align:left;}
            #hbs-panel .hbs-tterms{display:flex;flex-direction:column;gap:3px;text-align:left;font-size:12px;} #hbs-panel .hbs-tterms small{color:var(--mut);}
            #hbs-panel .hbs-tstop{border-color:#e4382e;background:linear-gradient(160deg,#3a1616,#16181c);}
            #hbs-panel .hbs-tmrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;} #hbs-panel .hbs-tmrow .hbs-input{width:110px;}
            #hbs-panel .hbs-tmidle{font-size:11.5px;} #hbs-panel .hbs-tmidle .hbs-input{width:64px;}
            #hbs-panel .hbs-tmsel,#hbs-panel .hbs-tmcus{width:100%;box-sizing:border-box;margin-top:4px;}
            #hbs-panel [data-chips="tmo"],#hbs-panel [data-chips="tme"]{flex-wrap:wrap;} #hbs-panel [data-chips="tmo"] small,#hbs-panel [data-chips="tme"] small{opacity:.65;}
            #hbs-panel .hbs-nallow{opacity:.55;cursor:not-allowed;font-size:11px;}
            #hbs-panel .hbs-wgrid div.nallow{display:block;text-align:left;padding:5px 7px;border-radius:7px;background:var(--well);border:1px dashed var(--edge);min-width:0;opacity:.5;}
            #hbs-panel .hbs-wgrid div.nallow b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} #hbs-panel .hbs-wgrid div.nallow span{font-size:10.5px;}
            #hbs-panel .hbs-ocpanel{margin-top:4px;} #hbs-panel [data-chips="ocsub"],#hbs-panel [data-chips="ocsubl"]{margin-top:10px;flex-wrap:wrap;}
            #hbs-panel .hbs-shr{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;font-size:11.5px;} #hbs-panel .hbs-shr .hbs-chips{margin:0;}
            /* (0.3.33) Home: Wars / Chains / OCs "5 of N" + Show more */
            #hbs-panel .hbs-homemore{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0 2px;font-size:11px;color:var(--mut);}
            #hbs-panel .hbs-sccmp{display:grid;grid-template-columns:minmax(84px,1fr) 1fr 1fr;gap:6px;align-items:center;padding:4px 0;font-size:11px;text-align:left;border-top:1px solid var(--edge);}
            #hbs-panel .hbs-sccmp.hbs-sccmph{border-top:0;padding:0;font-size:10px;color:#999;}
            #hbs-panel .hbs-sccmp div{display:flex;align-items:center;gap:4px;min-width:0;} #hbs-panel .hbs-sccmp i{display:block;height:8px;border-radius:3px;min-width:2px;max-width:70%;}
            #hbs-panel .hbs-sccmp .t i{background:var(--bad);} #hbs-panel .hbs-sccmp .u i{background:#3ecf6e;} #hbs-panel .hbs-sccmp b{font-size:11.5px;}
            #hbs-panel .hbs-sec2{font-size:10.5px;letter-spacing:.4px;text-transform:uppercase;color:var(--acc);margin:8px 0 3px;text-align:left;}
            #hbs-panel .hbs-scpace{display:grid;grid-template-columns:40px 1fr 52px;gap:6px;align-items:center;font-size:11.5px;margin:3px 0;text-align:left;}
            #hbs-panel .hbs-scpace div{min-width:0;} #hbs-panel .hbs-scpace i{display:block;height:9px;border-radius:3px;min-width:2px;}
            #hbs-panel .hbs-scpace i.t{background:var(--bad);} #hbs-panel .hbs-scpace i.u{background:#3ecf6e;} #hbs-panel .hbs-scpace b{text-align:right;}
            #hbs-panel .hbs-scwl{display:flex;gap:4px;margin-top:6px;}
            #hbs-panel .hbs-scwl button{flex:1;min-width:0;height:22px;padding:0;margin:0;border:0;border-radius:4px;font:600 10.5px var(--font);cursor:pointer;touch-action:manipulation;}
            #hbs-panel .hbs-scwl button.w{background:rgba(62,207,110,.18);color:#3ecf6e;} #hbs-panel .hbs-scwl button.l{background:rgba(255,77,77,.18);color:#ff6b6b;}
            #hbs-panel .hbs-scwl button.on{outline:2px solid var(--acc);outline-offset:1px;}
            #hbs-panel .hbs-scdet{margin:8px 0 4px;border:1px solid var(--acc);border-radius:9px;padding:7px 8px;background:rgba(255,180,84,.05);}
            #hbs-panel .hbs-scbars{display:flex;align-items:flex-end;gap:2px;height:56px;margin-top:6px;}
            #hbs-panel .hbs-scbars i{flex:1;background:var(--acc);border-radius:2px 2px 0 0;opacity:.85;min-width:0;}
            #hbs-panel .hbs-scbars i.lo{background:#5a616c;opacity:.9;} #hbs-panel .hbs-scbars i.na{background:var(--edge);opacity:.6;}
            #hbs-panel .hbs-scax{display:flex;justify-content:space-between;font-size:10px;opacity:.55;margin-top:2px;}
            #hbs-panel .hbs-scband{display:grid;grid-template-columns:78px 1fr 1fr;gap:6px;align-items:center;padding:3px 0;font-size:11px;text-align:left;}
            #hbs-panel .hbs-scband > span{opacity:.7;white-space:nowrap;}
            #hbs-panel .hbs-scband div{display:flex;align-items:center;gap:4px;min-width:0;}
            #hbs-panel .hbs-scband i{display:block;height:9px;border-radius:3px;min-width:2px;} #hbs-panel .hbs-scband i.t{background:var(--bad);} #hbs-panel .hbs-scband i.u{background:#3ecf6e;}
            #hbs-panel .hbs-scband em{font-style:normal;font-size:10.5px;opacity:.75;}
            /* (0.3.10) stacked rows: name · % · ✕ on top, one field per line (label left, box right), priority bar */
            #hbs-panel .hbs-rscrit{padding:7px 2px;border-top:1px solid var(--edge);text-align:left;}
            #hbs-panel .hbs-rscrit[hidden],#hbs-panel .hbs-rsadd[hidden]{display:none !important;}
            #hbs-panel .hbs-rstop{display:flex;align-items:center;gap:6px;}
            #hbs-panel .hbs-rsname{flex:1 1 auto;font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
            #hbs-panel .hbs-rspct{flex:0 0 auto;font-size:10.5px;color:var(--mut);white-space:nowrap;} #hbs-panel .hbs-rspct.req{color:var(--bad);}
            #hbs-panel .hbs-rsline{display:flex;align-items:center;gap:8px;margin-top:4px;}
            #hbs-panel .hbs-rsline > span{flex:1 1 auto;min-width:0;font-size:11.5px;color:var(--mut);}
            #hbs-panel .hbs-rsplain{padding:2px 2px;} #hbs-panel .hbs-rsplain > span{color:var(--txt);font-size:12px;}
            #hbs-panel .hbs-rsseg{display:grid;grid-template-columns:repeat(3,1fr);margin-top:6px;border:1px solid var(--edge);border-radius:6px;overflow:hidden;}
            #hbs-panel .hbs-rsseg button{background:none;border:0;border-left:1px solid var(--edge);color:var(--mut);font:11px var(--font);padding:5px 0;margin:0;
                cursor:pointer;touch-action:manipulation;min-width:0;}
            #hbs-panel .hbs-rsseg button:first-child{border-left:0;}
            #hbs-panel .hbs-rsseg button.on{background:rgba(255,180,84,.14);color:var(--acc);}
            #hbs-panel .hbs-rsseg button[data-rslvl="req"].on{background:rgba(255,118,118,.14);color:var(--bad);}
            #hbs-panel .hbs-rsform input.hbs-rsn{flex:0 0 auto !important;height:26px !important;min-height:0 !important;padding:2px 6px !important;margin:0 !important;
                box-sizing:border-box !important;font-size:12px !important;text-align:right !important;min-width:0 !important;max-width:none !important;}
            #hbs-panel .hbs-rsrm,#hbs-panel .hbs-armx{display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;margin:0;box-sizing:border-box;
                background:none;border:1px solid #5a2a2a;color:var(--bad);border-radius:6px;cursor:pointer;line-height:0;flex:0 0 auto;touch-action:manipulation;}
            #hbs-panel .hbs-rsrm:hover,#hbs-panel .hbs-armx:hover{background:rgba(220,60,60,.12);}
            #hbs-panel .hbs-rsadd{display:flex;gap:6px;align-items:center;padding:8px 2px 2px;border-top:1px solid var(--edge);}
            #hbs-panel .hbs-rsadd select{flex:1 1 auto;min-width:0;height:28px;} #hbs-panel .hbs-rsadd .hbs-btn{margin:0;flex:0 0 auto;}
            #hbs-panel .hbs-rsset2{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 2px;font-size:12px;}
            #hbs-panel .hbs-rsmore{cursor:pointer;padding:6px 8px;margin:10px 0 2px;border:1px solid var(--edge);border-radius:8px;display:flex;justify-content:space-between;}
            #hbs-panel .hbs-rsmore:hover{border-color:var(--acc);}
            #hbs-panel .hbs-rsset{grid-template-columns:1fr 96px !important;}
            #hbs-panel .hbs-rscrit input[type=number],#hbs-panel .hbs-rsset input[type=number]{-moz-appearance:textfield;appearance:textfield;}
            #hbs-panel .hbs-rscrit input::-webkit-outer-spin-button,#hbs-panel .hbs-rscrit input::-webkit-inner-spin-button,
            #hbs-panel .hbs-rsset input::-webkit-outer-spin-button,#hbs-panel .hbs-rsset input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}
            /* 0.2.10 - ⚙ Criteria rows: check · limit · weight · must */
            #hbs-panel .hbs-rsset4{display:grid;grid-template-columns:1fr 104px 44px 50px;gap:5px;align-items:center;margin-top:5px;text-align:left;}
            #hbs-panel .hbs-rsset4 > span:first-child{font-size:11.5px;} #hbs-panel .hbs-rsset4 .hbs-input{width:100%;text-align:right;padding-left:3px;padding-right:3px;}
            #hbs-panel .hbs-rsset4 .hbs-ck{margin:0;font-size:10.5px;} #hbs-panel .hbs-rsset4 > input[type=checkbox]{justify-self:end;}
            #hbs-panel .hbs-rshead span{font-size:9.5px !important;text-transform:uppercase;letter-spacing:.5px;opacity:.6;text-align:center;}
            #hbs-panel .hbs-rshead span:first-child{text-align:left;}
            #hbs-panel .hbs-rsrange{grid-column:1 / -1;display:grid;grid-template-columns:auto 1fr auto 1fr;gap:5px;align-items:center;}
            #hbs-panel .hbs-rsrange small{font-size:10px;opacity:.65;}
            /* 0.2.9 - recruit tiles for phones: 3-column value / label grid, even button rows, two-line pool rows */
            #hbs-panel .hbs-rsg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-top:7px;}
            #hbs-panel .hbs-rsg > div{background:var(--well);border:1px solid var(--edge);border-radius:7px;padding:4px 3px;text-align:center;min-width:0;}
            #hbs-panel .hbs-rsg b{display:block;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-rsg span{display:block;font-size:9px;letter-spacing:.4px;text-transform:uppercase;opacity:.65;}
            #hbs-panel .hbs-rsbtns,#hbs-panel .hbs-rsact{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:5px;margin-top:7px;}
            #hbs-panel .hbs-rsbtns .hbs-btn,#hbs-panel .hbs-rsact .hbs-btn,#hbs-panel .hbs-rsbtns select{width:100%;margin:0;}
            #hbs-panel .hbs-rshd{text-align:center;} #hbs-panel .hbs-rshd small{opacity:.6;}
            #hbs-panel .hbs-rsfit{height:5px;max-width:180px;margin:5px auto 2px;border-radius:3px;background:var(--edge);overflow:hidden;}
            #hbs-panel .hbs-rsfit i{display:block;height:100%;background:var(--acc);}
            #hbs-panel .hbs-rsrow{max-width:520px;margin:0 auto;padding:7px 4px;border-bottom:1px solid var(--edge);text-align:left;}
            #hbs-panel .hbs-rsrow .t{font-weight:bold;} #hbs-panel .hbs-rsrow .t small{opacity:.55;font-weight:normal;}
            #hbs-panel .hbs-rsrow .s{font-size:11px;opacity:.8;margin-top:2px;}
            #hbs-panel .hbs-rsset{display:grid;grid-template-columns:1fr 90px 54px;gap:6px;align-items:center;margin-top:5px;text-align:left;}
            #hbs-panel .hbs-rsset span{font-size:11.5px;} #hbs-panel .hbs-rsset .hbs-input{width:100%;text-align:right;}
            #hbs-panel .hbs-rsset .hbs-ck{margin:0;font-size:10.5px;}
            /* 0.2.8 - Recruit Scout cards: check chips, 7-day bars */
            #hbs-panel .hbs-rsck{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin-top:6px;}
            #hbs-panel .hbs-rsck span{font-size:10.5px;padding:1px 6px;border-radius:5px;background:var(--well);border:1px solid var(--edge);color:#9aa0a8;white-space:nowrap;}
            #hbs-panel .hbs-rsck span.pass{border-color:#2f7a4c;color:#8ee6ae;} #hbs-panel .hbs-rsck span.near{border-color:#8a6a2e;color:var(--acc);}
            #hbs-panel .hbs-rsck span.fail{border-color:#7a2f2f;color:#FF7676;} #hbs-panel .hbs-rsck span.must{font-weight:bold;}
            #hbs-panel .hbs-rsbars{display:flex;align-items:flex-end;gap:3px;height:30px;max-width:260px;margin:4px auto;}
            #hbs-panel .hbs-rsbars i{flex:1 1 0;min-height:2px;border-radius:2px 2px 0 0;background:var(--acc);}
            #hbs-panel .hbs-rsbars i.idle{background:#FF7676;} #hbs-panel .hbs-rsbars i.na{background:var(--edge);height:2px;}
            /* 0.2.4 - Home tile groups (centred), Armoury loan outlines */
            #hbs-panel .hbs-grps{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:8px;}
            #hbs-panel .hbs-grp{flex:1 1 150px;max-width:100%;background:rgba(255,255,255,.02);border:1px solid var(--edge);border-radius:10px;padding:5px 6px 6px;}
            #hbs-panel .hbs-grp > .t{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--acc);text-align:center;}
            #hbs-panel .hbs-grp .hbs-tiles{display:flex;flex-wrap:wrap;justify-content:center;margin-top:4px;}
            #hbs-panel .hbs-grp .hbs-tiles > div{flex:1 1 84px;max-width:140px;}
            #hbs-panel .hbs-grp2{display:grid;grid-template-columns:1fr 1fr;gap:6px;}
            #hbs-panel .hbs-grp2 > div{min-width:0;}
            #hbs-panel .hbs-grp2 > div > .t{font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--acc);text-align:center;}
            #hbs-panel .hbs-ctiles .hbs-tiles{display:flex;flex-wrap:wrap;justify-content:center;}
            #hbs-panel .hbs-ctiles .hbs-tiles > div{flex:1 1 96px;max-width:150px;}
            .hbs-arm-loan{outline:2px solid #4caf50 !important;outline-offset:-2px;border-radius:4px;}
            .hbs-arm-retr{outline:2px solid #e4382e !important;outline-offset:-2px;border-radius:4px;}
            .hbs-arm-pulse{animation:hbsArmPulse .6s ease-in-out 4;}
            @keyframes hbsArmPulse{50%{box-shadow:0 0 0 4px rgba(232,190,90,.75);}}
            /* 0.2.3 - schedule day chip (date on a second line), OC pay hero, alert settings, alert flash */
            #hbs-panel .hbs-day{display:inline-flex;flex-direction:column;align-items:center;line-height:1.15;}
            #hbs-panel .hbs-day small{display:block;font-size:10px;opacity:.75;font-weight:normal;}
            #hbs-panel .hbs-pay{margin:8px auto;padding:8px 10px;border-radius:8px;background:#1b2418;border:1px solid #2f5a34;max-width:360px;}
            #hbs-panel .hbs-pay.jn{background:#2a2410;border-color:var(--acc);box-shadow:0 0 0 1px rgba(232,190,90,.25);}
            #hbs-panel .hbs-pay .l{font-size:11px;font-weight:700;letter-spacing:.04em;opacity:.85;}
            #hbs-panel .hbs-pay .v{font-size:22px;font-weight:800;color:#7cfc9a;}
            #hbs-panel .hbs-pay.jn .v{color:var(--acc);}
            #hbs-panel .hbs-pay .v small{font-size:11px;font-weight:normal;opacity:.7;}
            #hbs-panel .hbs-pay .s{font-size:11px;opacity:.75;}
            #hbs-panel .hbs-alcfg{text-align:center;}
            #hbs-panel .hbs-alrow{padding:6px 0;border-top:1px solid var(--edge);}
            #hbs-panel .hbs-alrow:first-of-type{border-top:0;}
            #hbs-panel .hbs-alcfg .hbs-row{gap:6px;flex-wrap:wrap;margin-top:4px;}
            #hbs-panel .hbs-alcfg select.hbs-input{width:auto;min-width:96px;}
            #hbs-panel .hbs-alcfg input[type=range]{width:140px;}
            #hbs-panel .hbs-alcfg label.hbs-ck{display:inline-flex;align-items:center;gap:4px;margin:3px 6px;}
            #hbs-panel.hbs-alerting,#hbs-launcher.hbs-alerting{animation:hbsAlertFlash .65s ease-in-out 4;}
            @keyframes hbsAlertFlash{50%{box-shadow:0 0 0 3px #FF3B3B,0 0 24px rgba(255,59,59,.7);}}
            #hbs-panel .hbs-li.hbs-me{background:#2a2414;box-shadow:inset 3px 0 0 var(--acc);padding-left:6px;border-radius:4px;}
            #hbs-panel .hbs-li.hbs-dim{opacity:.55;}
            #hbs-panel .hbs-btn{border-radius:8px;padding:6px 11px;}
            #hbs-panel .hbs-more{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px;}
            #hbs-panel .hbs-more a.hbs-morelink{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 4px;border-radius:12px;   /* (0.3.2) */
                background:var(--card);border:1px solid var(--edge);color:var(--txt);font:600 11px var(--font);cursor:pointer;touch-action:manipulation;text-decoration:none;text-align:center;}
            #hbs-panel .hbs-more a.hbs-morelink span{font-size:20px;} #hbs-panel .hbs-more a.hbs-morelink:hover{border-color:var(--acc);}
            #hbs-panel .hbs-more button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 4px;border-radius:12px;
                background:var(--card);border:1px solid var(--edge);color:var(--txt);font:600 11px var(--font);cursor:pointer;touch-action:manipulation;}
            #hbs-panel .hbs-more button span{font-size:20px;}
            #hbs-panel .hbs-more button:hover{border-color:var(--acc);}
            #hbs-panel .hbs-tiles div{border-radius:10px;}
            #hbs-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,420px);padding:9px 14px;
                border-radius:10px;background:var(--bg);color:var(--txt);border:1px solid var(--edge);font:600 13px var(--font);
                box-shadow:0 8px 24px rgba(0,0,0,.6);opacity:0;transition:opacity .2s;pointer-events:none;}
            #hbs-toast.hbs-strong{border-color:var(--acc);color:var(--acc);box-shadow:0 0 18px rgba(255,180,84,.45);}
            /* 0.2.1: pinned chain tile, badges, update banner, retals, schedule grid, compact mode */
            #hbs-panel .hbs-pin{display:flex;align-items:center;gap:8px;margin:0 12px 6px;padding:6px 8px;border-radius:10px;background:var(--card);border:1px solid var(--edge);box-shadow:inset 3px 0 0 var(--ok);}
            #hbs-panel .hbs-pin-l{flex:1;min-width:0;display:flex;align-items:baseline;gap:8px;cursor:pointer;white-space:nowrap;overflow:hidden;}
            #hbs-panel .hbs-pin-t{font:700 15px var(--font);color:#fff;font-variant-numeric:tabular-nums;}
            #hbs-panel .hbs-pin-s{font-size:11px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-pin .hbs-btn{padding:4px 9px;}
            #hbs-panel .hbs-upd{margin:0 12px 6px;padding:6px 8px;border-radius:8px;background:#2a2414;border:1px solid #6b4a18;color:#ffd9a0;font-size:11.5px;}
            #hbs-panel .hbs-upd button{float:right;background:none;border:0;color:#ffd9a0;cursor:pointer;}
            /* badge: flex-centred number (0.2.2 - user: "very out of center and hard to read") */
            .hbs-badge{position:absolute;top:1px;left:calc(50% + 5px);box-sizing:border-box;min-width:18px;height:18px;padding:0 5px;border-radius:9px;
                display:flex;align-items:center;justify-content:center;background:#FF3B3B;color:#fff;font:800 11px/1 system-ui,Arial,sans-serif;
                letter-spacing:0;box-shadow:0 0 0 2px #111318;pointer-events:none;}
            #hbs-panel .hbs-tabs button, #hbs-panel .hbs-more button{position:relative;}
            #hbs-panel .hbs-more .hbs-badge{left:auto;right:8px;top:6px;}
            #hbs-launcher .hbs-badge.hbs-lb{left:auto;top:-4px;right:-4px;}
            .hbs-tct::before{content:"TCT";}
            #hbs-panel .hbs-btn.hbs-hitting{background:#2f8f4e;color:#fff;box-shadow:0 0 0 2px rgba(124,252,154,.45);}
            /* CENTRE-FOCUSED (0.2.2, user: "Center all of the pages and information. The entire suite should be
               center-focused."): text, card headers, buttons, chips, tiles and the pinned tile are centred; list rows
               (queue, members...) keep name left / value right but sit in a centred column */
            #hbs-panel .hbs-body{text-align:center;}
            #hbs-panel .hbs-r1{justify-content:center;flex-wrap:wrap;}
            #hbs-panel .hbs-r1 .hbs-chip{margin-left:0;}
            #hbs-panel .hbs-actions,#hbs-panel .hbs-chips,#hbs-panel .hbs-rtc,#hbs-panel .hbs-bar,#hbs-panel .hbs-row{justify-content:center;}
            #hbs-panel .hbs-sec{text-align:center;}
            #hbs-panel .hbs-kv{grid-template-columns:1fr 1fr;column-gap:12px;}
            #hbs-panel .hbs-kv span{text-align:right;} #hbs-panel .hbs-kv b{text-align:left;}
            #hbs-panel .hbs-li{max-width:520px;margin-left:auto;margin-right:auto;text-align:left;}
            #hbs-panel .hbs-pin{justify-content:center;} #hbs-panel .hbs-pin-l{flex:0 1 auto;justify-content:center;}
            #hbs-panel .hbs-upd{text-align:center;}
            /* (0.2.66) 📢 announcement tile + the leaders' Announce tab */
            /* (0.2.78) armory: the Home line, the tab's headline, the detail under a low item, the minimums grid */
            #hbs-panel .hbs-armal{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px;padding:7px 10px;border-radius:8px;background:#2a1719;border:1px solid #7a2f2f;color:#FF9a9a;font-size:12.5px;cursor:pointer;}
            #hbs-panel .hbs-armal small{display:block;color:#c9a3a3;font-size:11px;font-weight:normal;} #hbs-panel .hbs-armal > b{color:#FFB454;white-space:nowrap;}
            #hbs-panel .hbs-armhd{font-size:13px;margin:0 0 4px;text-align:left;} #hbs-panel .hbs-armhd small{opacity:.7;font-size:11px;}
            #hbs-panel .hbs-armtip{display:block;font-size:10.5px;opacity:.6;}
            /* (0.2.81) 📣 Notify rows: three one-line rows that cut off instead of wrapping; buttons on the right */
            #hbs-panel .hbs-ntf{align-items:center;gap:8px;} #hbs-panel .hbs-ntfl{flex:1;min-width:0;display:block;}
            #hbs-panel .hbs-ntfn,#hbs-panel .hbs-ntfc,#hbs-panel .hbs-ntfs{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-ntfr{padding-left:12px;font-size:11px;opacity:.65 !important;}
            #hbs-panel .hbs-ntfn{font-size:12.5px;} #hbs-panel .hbs-ntfc{opacity:.75;} #hbs-panel .hbs-ntfs{font-size:10.5px;} #hbs-panel .hbs-ntfw{color:#FFB454;}
            #hbs-panel .hbs-ntfb{display:flex;gap:4px;flex:none;} #hbs-panel .hbs-ntfb .hbs-btn{min-width:34px;padding-left:0;padding-right:0;}
            #hbs-panel .hbs-ntfh{font-size:11px;color:#FFB454;margin:6px 0 1px;text-align:left;}
            /* 0.3.7 - 🧰 Minimum stock editor: category groups, ✕ remove, ＋ Add item */
            #hbs-panel .hbs-armcat{font-size:10.5px;text-transform:uppercase;letter-spacing:1px;color:var(--mut);margin:10px 0 2px;display:flex;justify-content:space-between;}
            /* 0.3.8 - collapsible category headers (tap to open / close) */
            #hbs-panel .hbs-armcat[data-toggle]{cursor:pointer;padding:6px 8px;margin:6px 0 2px;border:1px solid var(--edge);border-radius:8px;background:var(--card);
                user-select:none;-webkit-user-select:none;touch-action:manipulation;}
            #hbs-panel .hbs-armcat[data-toggle]:hover{border-color:var(--acc);} #hbs-panel .hbs-armcat b{color:var(--txt);font-weight:600;}
            #hbs-panel .hbs-armrow{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid var(--line);font-size:11.5px;}
            #hbs-panel .hbs-armrow > span{flex:1;min-width:0;} #hbs-panel .hbs-armrow small{color:var(--mut);margin-left:4px;font-size:10.5px;}
            #hbs-panel .hbs-armrow .hbs-input{width:74px;text-align:right;flex:0 0 auto;}
            /* .hbs-armx (✕ remove) is styled with .hbs-rsrm above - 26×26, the X centred (0.3.9) */
            #hbs-panel .hbs-armadd{border:1px dashed #6b4a18;border-radius:10px;padding:8px 10px;margin-top:12px;background:#15130d;}
            #hbs-panel .hbs-armadd .hbs-input{width:100%;margin-top:3px;}
            #hbs-panel .hbs-armopts{max-height:190px;overflow-y:auto;border:1px solid var(--edge);border-radius:6px;margin-top:4px;background:var(--well);}
            #hbs-panel .hbs-armopts button{display:flex;justify-content:space-between;gap:8px;width:100%;padding:6px 8px;background:none;border:0;border-bottom:1px solid var(--line);
                color:var(--txt);font:12px var(--font);text-align:left;cursor:pointer;touch-action:manipulation;}
            #hbs-panel .hbs-armopts button small{color:var(--mut);white-space:nowrap;} #hbs-panel .hbs-armopts button.on{background:var(--raise);color:var(--acc);}
            #hbs-panel .hbs-armopts button:disabled{opacity:.4;cursor:default;}
            #hbs-panel .hbs-armrm{display:inline-flex;gap:4px;align-items:center;font-size:11px;padding:2px 7px;border-radius:999px;border:1px solid var(--edge);margin:3px 4px 0 0;
                background:var(--card);color:var(--mut);cursor:pointer;}
            #hbs-panel .hbs-armset{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:5px 10px;}
            #hbs-panel .hbs-armset label{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11.5px;} #hbs-panel .hbs-armset .hbs-input{width:74px;text-align:right;}
            #hbs-panel .hbs-ann{margin:0 12px 6px;padding:7px 10px;border-radius:8px;background:#2a2414;border:1px solid #6b4a18;color:#ffd9a0;font-size:12.5px;line-height:1.4;word-break:break-word;position:relative;}
            #hbs-panel .hbs-ann.urgent{background:#4a1616;border-color:#ff6b6b;color:#ffe0e0;}
            #hbs-panel .hbs-anns .hbs-ann{display:block;} #hbs-panel .hbs-annmore{display:block;margin:-2px 12px 6px auto;background:none;border:0;color:#FFB454;font-size:11px;cursor:pointer;padding:2px 4px;}
            /* (0.3.35) 📢 announcement strips on every Torn page (option B, centered) - under Torn's news ticker */
            #hbs-annstrip{font:12px/1.4 Arial,sans-serif;position:relative;z-index:5;}
            #hbs-annstrip.hbs-col{box-sizing:border-box;border-radius:0 0 8px 8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.55);max-width:100%;}   /* (0.3.41) option B - Torn's content column */
            #hbs-annstrip .s{position:relative;text-align:center;padding:6px 64px;word-break:break-word;}
            #hbs-annstrip .s.u{background:#4a1616;color:#ffe0e0;border-bottom:1px solid #ff6b6b;} #hbs-annstrip .s.y{background:#2a2414;color:#ffd9a0;border-bottom:1px solid #6b4a18;}
            #hbs-annstrip .p{display:inline-block;color:#fff;border-radius:4px;padding:1px 6px;font-weight:bold;font-size:11px;margin-right:8px;white-space:nowrap;}
            #hbs-annstrip .s.u .p{background:#e4382e;} #hbs-annstrip .s.y .p{background:#b8862e;}
            #hbs-annstrip .r{position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:11px;opacity:.8;white-space:nowrap;}
            #hbs-annstrip .l{position:absolute;left:8px;top:50%;transform:translateY(-50%);font-size:11px;white-space:nowrap;cursor:pointer;background:none;border:0;color:inherit;padding:4px;}
            #hbs-annstrip button.x{position:absolute;right:4px;top:50%;transform:translateY(-50%);background:none;border:0;color:inherit;font-size:14px;cursor:pointer;padding:4px 8px;min-width:30px;min-height:30px;}
            #hbs-annstrip .s.y.hasx .r{right:40px;}
            #hbs-annstrip .s.t{background:#10263f;color:#d6e9ff;border-bottom:1px solid #3d7bd1;} #hbs-annstrip .s.t .p{background:#2f6fd0;}
            #hbs-annstrip .s.t.stop{background:#4a1616;color:#ffe0e0;border-bottom:1px solid #ff6b6b;} #hbs-annstrip .s.t.stop .p{background:#e4382e;}
            #hbs-annstrip .s.t.warn{background:#3a2208;color:#ffd7a8;border-bottom:1px solid #e08a2e;} #hbs-annstrip .s.t.warn .p{background:#d9771f;}
            /* (0.3.40) ⛔ termed war attack-page card - over Torn's player window on the enemy's side; taps pass through
               everywhere but the card itself; sizes follow the area's width (container query) for PDA */
            @keyframes hbs-tpulse{0%,100%{box-shadow:0 0 0 2px #ff2d2d,0 0 22px 4px rgba(255,45,45,.55);}50%{box-shadow:0 0 0 2px #ff2d2d,0 0 6px 1px rgba(255,45,45,.25);}}
            #hbs-tatk{position:absolute;z-index:50;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:6px;pointer-events:none;container-type:inline-size;
                background:rgba(60,0,0,.35);outline:3px solid #ff2d2d;outline-offset:-3px;font-family:Arial,sans-serif;}
            #hbs-tatk.fixed{position:fixed !important;left:50% !important;top:auto !important;bottom:18vh;transform:translateX(-50%);width:min(360px,92vw) !important;height:auto !important;padding:0 !important;z-index:2147480000;background:none;outline:0;}
            #hbs-tatk.pill{background:none;outline:0;align-items:flex-start;padding:6px !important;}
            #hbs-tatk .hbs-tcard{pointer-events:auto;position:relative;width:100%;max-width:360px;box-sizing:border-box;background:rgba(55,7,7,.97);border:3px solid #ff2d2d;border-radius:12px;
                padding:12px 12px 10px;text-align:center;animation:hbs-tpulse 1.6s infinite;}
            #hbs-tatk .h{font:900 22px/1.1 Arial,sans-serif;font-size:min(22px,7.6cqw);color:#ff3b3b;text-shadow:0 2px 0 #000;white-space:nowrap;padding:0 22px;}
            #hbs-tatk .m{color:#ffe3e3;font-size:13px;font-size:min(13px,4.6cqw);line-height:1.35;margin-top:6px;}
            #hbs-tatk .m b{color:#fff;} #hbs-tatk .f{color:#ffbdbd;font-size:10.5px;font-size:min(10.5px,3.8cqw);opacity:.8;margin-top:6px;}
            #hbs-tatk .x{position:absolute;top:2px;right:4px;background:none;border:0;color:#ffd0d0;font-size:20px;line-height:1;padding:4px 6px;cursor:pointer;touch-action:manipulation;}
            #hbs-tatk .b{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:9px;}
            #hbs-tatk .b button{background:#2a0b0b;color:#ffe3e3;border:1px solid #ff6b6b;border-radius:7px;padding:7px 12px;min-height:34px;font:600 12px Arial,sans-serif;font-size:min(12px,4.4cqw);cursor:pointer;touch-action:manipulation;line-height:1.15;}
            .hb-rx{display:inline-flex !important;align-items:center;justify-content:center;width:13px;height:13px;color:#e3242b !important;background:#fff;border-radius:3px;font:900 11px/1 Arial,sans-serif !important;vertical-align:-2px;margin:0 1px;flex:0 0 auto;text-decoration:none;pointer-events:none;}
            #hbs-panel button svg,#hbs-panel button svg *,#hbs-launcher svg,#hbs-launcher svg *,#hbs-compact button svg,#hbs-compact button svg *{pointer-events:none;}   /* (0.3.41) PDA: taps land on the button, not its icon */
            #hbs-tatk .b button small{display:block;font-weight:400;font-size:.85em;opacity:.85;}
            #hbs-tatk .hbs-tpill{pointer-events:auto;width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;box-sizing:border-box;background:#2a1a08;border:1px solid #e08a2e;
                color:#ffd7a8;border-radius:8px;padding:5px 9px;font:12px Arial,sans-serif;font-size:min(12px,4.2cqw);}
            #hbs-tatk .hbs-tpill button{background:none;border:1px solid #e08a2e;color:#ffd7a8;border-radius:6px;padding:4px 9px;min-height:28px;font:600 11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
            /* (0.3.36, user: "Alerts should show who they were issued by on the alert.") the sender, inline after the text */
            #hbs-annstrip .by{opacity:.75;font-size:11px;white-space:nowrap;margin-left:6px;}
            @media (max-width:600px){ #hbs-annstrip .s{padding:6px 40px;} #hbs-annstrip .s .p{display:block;width:max-content;margin:0 auto 3px;} #hbs-annstrip .by{display:block;margin:2px 0 0;} }
            #hbs-panel .hbs-ann small{display:block;opacity:.7;font-size:10.5px;margin-top:2px;}
            #hbs-panel .hbs-ann.dis{padding-right:30px;} #hbs-panel .hbs-ann button{position:absolute;top:2px;right:2px;width:28px;height:28px;background:none;border:0;color:inherit;cursor:pointer;font-size:13px;}
            #hbs-panel .hbs-annbox{width:100%;min-height:64px;resize:vertical;font:13px var(--font);margin:0;}
            #hbs-panel .hbs-annpick{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;}
            #hbs-panel .hbs-annpick label{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:999px;border:1px solid var(--edge);background:var(--well);font-size:11.5px;cursor:pointer;min-height:30px;}
            #hbs-panel .hbs-annpick label.on{border-color:var(--acc);color:var(--acc);} #hbs-panel .hbs-annpick input{margin:0;accent-color:var(--acc);}
            #hbs-panel .hbs-ck,#hbs-panel .hbs-form label.hbs-ck{justify-content:center;}
            #hbs-panel .hbs-lay{text-align:left;}
            #hbs-panel table.hbs-tbl{margin-left:auto;margin-right:auto;}
            #hbs-panel .hbs-rtc{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
            #hbs-panel .hbs-rtc .hbs-chips{margin-top:4px;}
            #hbs-panel .hbs-rtaloff{opacity:.6;}   /* (0.3.25) Retal alerts: Off */
            #hbs-panel .hbs-rtff{display:flex;align-items:center;gap:4px;font-size:11px;color:var(--mut);}
            #hbs-panel .hbs-rtff .hbs-input{width:52px;padding:3px 5px;}
            #hbs-panel .hbs-rt{border:1px solid var(--edge);border-radius:10px;padding:7px 9px;margin-top:6px;background:var(--card);box-shadow:inset 3px 0 0 #FF5C5C;}
            #hbs-panel .hbs-rt.hbs-rtsoon{box-shadow:inset 3px 0 0 var(--acc);}
            #hbs-panel .hbs-rt.hbs-rtcalled{box-shadow:inset 3px 0 0 var(--link);opacity:.85;}
            #hbs-panel .hbs-ff{font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;background:#2b2f37;color:#cfd3da;white-space:nowrap;}
            #hbs-panel .hbs-ffe{background:#2f5f3a;color:#b6f0c4;} #hbs-panel .hbs-ffm{background:#5f5330;color:#ffe0a3;} #hbs-panel .hbs-ffh{background:#5f2f2f;color:#ffbcbc;}
            #hbs-panel .hbs-schh{cursor:pointer;}
            #hbs-panel .hbs-slots{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:3px;margin:3px 0 6px;}
            #hbs-panel .hbs-slot{padding:5px 0;border-radius:5px;border:1px solid var(--edge);background:var(--well2);color:var(--txt);font:10.5px var(--font);cursor:pointer;touch-action:manipulation;}
            #hbs-panel .hbs-slot.hbs-sp{background:#173d27;border-color:#2f7a4c;} #hbs-panel .hbs-slot.hbs-sb{background:#3d3217;border-color:#6b4a18;}
            #hbs-panel .hbs-slot.hbs-past{opacity:.3;cursor:default;} #hbs-panel .hbs-slot.hbs-on{outline:2px solid var(--acc);}
            #hbs-panel .hbs-key{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 3px 0 8px;vertical-align:-1px;border:1px solid var(--edge);}
            #hbs-panel .hbs-key.hbs-sp{background:#173d27;} #hbs-panel .hbs-key.hbs-sb{background:#3d3217;} #hbs-panel .hbs-key.hbs-so{background:var(--well2);}
            #hbs-panel .hbs-chips button:disabled{opacity:.4;}
            #hbs-panel.hbs-compact{font-size:11px;}
            #hbs-panel.hbs-compact .hbs-card{padding:6px 8px;margin-top:5px;border-radius:9px;}
            #hbs-panel.hbs-compact .hbs-tiles{gap:4px;} #hbs-panel.hbs-compact .hbs-tiles div{padding:4px;} #hbs-panel.hbs-compact .hbs-tiles b{font-size:13px;}
            /* (0.3.39, user on PDA: "Some text cuts off in PDA display. Make the text in tiles match the panel width to ensure
               nothing gets cut off.") a tile's number shrinks with the tile (container query - 1cqw = 1% of the tile's width)
               instead of ending in "…"; if a value still can't fit (an old browser), it wraps rather than being cut. */
            #hbs-panel .hbs-tiles b{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere;line-height:1.15;}
            #hbs-panel .hbs-tiles > div > span,#hbs-panel .hbs-tiles i{overflow-wrap:break-word;}
            @supports (container-type:inline-size){
                #hbs-panel .hbs-tiles > div{container-type:inline-size;}
                #hbs-panel .hbs-tiles b{font-size:min(15px,17cqw);}
                #hbs-panel .hbs-wtiles .hbs-tiles b{font-size:min(13.5px,17cqw);}
                #hbs-panel.hbs-compact .hbs-tiles b{font-size:min(13px,17cqw);}
            }
            #hbs-panel.hbs-compact .hbs-big{font-size:22px;} #hbs-panel.hbs-compact .hbs-btn{padding:4px 8px;font-size:10.5px;}
            #hbs-panel.hbs-compact .hbs-tabs button{padding:4px 2px 3px;font-size:9px;} #hbs-panel.hbs-compact .hbs-tabs button span{font-size:14px;}
            #hbs-panel.hbs-compact .hbs-li{padding:3px 0;font-size:11px;} #hbs-panel.hbs-compact .hbs-sec{margin:9px 0 3px;}
            /* (0.2.62) compact-mode layouts: Chain + OC */
            #hbs-panel.hbs-compact .hbs-fold{margin-top:5px;padding:6px 9px;} #hbs-panel.hbs-compact .hbs-fold .tt{font-size:11.5px;}
            #hbs-panel.hbs-compact .hbs-foldb{padding:4px 8px 6px;}
            #hbs-panel .hbs-cmtop{display:flex;align-items:center;gap:8px;min-width:0;}
            #hbs-panel .hbs-cmt{font:700 24px/1 var(--font);color:#fff;font-variant-numeric:tabular-nums;flex:0 0 auto;} #hbs-panel .hbs-cmt.dead{color:#777;}
            #hbs-panel .hbs-cmi{flex:1 1 auto;min-width:0;line-height:1.25;text-align:left;} #hbs-panel .hbs-cmi > b{display:block;font-size:12.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-cmi > small{display:block;font-size:10.5px;color:#aaa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} #hbs-panel .hbs-cmi > small b{color:var(--acc);}
            #hbs-panel .hbs-cmdot{flex:0 0 auto;font-size:10px;color:#7CFC9A;} #hbs-panel .hbs-cmdot.poll{color:#FFB454;} #hbs-panel .hbs-cmdot.off{color:#777;}
            #hbs-panel .hbs-cmic{flex:0 0 auto !important;width:34px;min-width:34px;padding:6px 0 !important;font-size:14px !important;text-align:center;}
            #hbs-panel .hbs-cmup{margin-top:4px;font-size:11px;color:#bbb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-cmcov{display:flex;align-items:center;gap:6px;margin:5px 0 0;padding:5px 9px;font-size:11.5px;cursor:pointer;white-space:nowrap;overflow:hidden;}
            #hbs-panel .hbs-cmcov b{flex:0 0 auto;} #hbs-panel .hbs-cmcov span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;opacity:.9;} #hbs-panel .hbs-cmcov em{font-style:normal;flex:0 0 auto;opacity:.8;}
            #hbs-panel .hbs-cmcovd{margin:0;border-radius:0 0 9px 9px;border-top:0;padding:4px 9px 6px;font-size:11px;} #hbs-panel .hbs-cmcov.open{border-radius:9px 9px 0 0;}
            #hbs-panel .hbs-cmact{flex-wrap:nowrap;} #hbs-panel .hbs-cmact > .hbs-btn:first-child{flex:1 1 auto;padding:7px 8px !important;font-size:12px !important;}
            #hbs-panel .hbs-cmact .hbs-dmbtn{width:34px;min-width:34px;padding:6px 0 !important;font-size:14px !important;}
            /* (0.2.62, user: "Add small text under the icons. 'Target' 'Dump'. Remove the X, replace it as 'Leave'. Use small text ... so they fit in the existing buttons") */
            #hbs-panel .hbs-cmact .hbs-cmic, #hbs-panel .hbs-cmact .hbs-dmbtn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 0 !important;line-height:1;font-size:13px !important;}
            #hbs-panel .hbs-cmact small{display:block;font-size:7.5px;font-weight:bold;letter-spacing:.1px;line-height:1;white-space:nowrap;opacity:.9;} #hbs-panel .hbs-cmact small.only{font-size:8.5px;}
            #hbs-panel .hbs-cmal .hbs-altiles{gap:4px;margin-top:5px;} #hbs-panel .hbs-cmal .hbs-altiles div{padding:2px 2px 3px;border-radius:7px;}
            #hbs-panel .hbs-cmal .hbs-altiles i{display:none;} #hbs-panel .hbs-cmal .hbs-altiles b{font-size:12.5px;} #hbs-panel .hbs-cmal .hbs-altiles span{font-size:8.5px;}
            #hbs-panel .hbs-cmq{display:flex;align-items:baseline;gap:8px;} #hbs-panel .hbs-cmq .hbs-cap{margin:0 0 0 auto;font-size:11px;}
            /* (0.2.64) ⚔ War tab: priority targets */
            #hbs-panel .hbs-wscore{font:700 24px/1.1 var(--font);color:#fff;text-align:center;margin-top:6px;font-variant-numeric:tabular-nums;} #hbs-panel .hbs-wscore small{display:block;font:normal 11.5px var(--font);color:#aaa;margin-top:3px;}
            #hbs-panel .hbs-wscore .up{color:#7CFC9A;} #hbs-panel .hbs-wscore .dn{color:#ff8f8f;}
            #hbs-panel .hbs-wrange{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11.5px;color:#bbb;} #hbs-panel .hbs-wrange input{width:58px;margin:0;text-align:center;}
            #hbs-panel .hbs-wrow{display:flex;align-items:center;gap:6px;padding:6px 0;border-top:1px solid var(--edge);text-align:left;min-width:0;}
            #hbs-panel .hbs-wrow .n{flex:1 1 auto;min-width:0;line-height:1.25;} #hbs-panel .hbs-wrow .n a{font-weight:bold;font-size:12.5px;} #hbs-panel .hbs-wrow .n small{display:block;font-size:10.5px;color:#999;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-wrow .hbs-btn{flex:0 0 auto;text-decoration:none;} #hbs-panel .hbs-wrow.off{opacity:.5;}
            #hbs-panel .hbs-wst{font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;white-space:nowrap;background:#2f5f3a;color:#b6f0c4;} #hbs-panel .hbs-wst.no{background:#5f2f2f;color:#ffbcbc;} #hbs-panel .hbs-wst.aw{background:#2b2f37;color:#cfd3da;}
            #hbs-panel .hbs-wgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:6px;}
            #hbs-panel .hbs-wgrid a{display:block;cursor:pointer;text-decoration:none;text-align:left;padding:5px 7px;border-radius:7px;background:var(--well);border:1px solid var(--edge);min-width:0;}
            #hbs-panel .hbs-wgrid a b{display:block;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} #hbs-panel .hbs-wgrid a span{display:block;font-size:10.5px;color:#bbb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            #hbs-panel .hbs-wgrid .hbs-tr,#hbs-panel .hbs-wgrid a .hbs-tr{display:flex;align-items:baseline;gap:6px;min-width:0;} #hbs-panel .hbs-wgrid .hbs-tr b{flex:1 1 auto;min-width:0;}
            #hbs-panel .hbs-wgrid .hbs-tla{flex:0 0 auto;font:bold 10px Monaco,Menlo,monospace;font-style:normal;color:#9aa0a8;} #hbs-panel .hbs-wgrid .hbs-tla.on{color:#57d98a;} #hbs-panel .hbs-wgrid .hbs-tla.idle{color:#ffd454;}
            #hbs-panel .hbs-wgrid .hbs-ts,#hbs-panel .hbs-wgrid a .hbs-ts{display:flex;gap:6px;min-width:0;} #hbs-panel .hbs-wgrid .hbs-test{margin-left:auto;flex:0 0 auto;font-style:normal;font-weight:bold;color:#d9e2ec;}
            #hbs-panel .hbs-wgrid a.ok{border-color:#2f5d33;} #hbs-panel .hbs-wgrid a.ok span i{font-style:normal;color:#7CFC9A;} #hbs-panel .hbs-wgrid a.off{opacity:.5;}
            #hbs-panel .hbs-cmpay{flex:0 0 auto;text-align:right;line-height:1.15;} #hbs-panel .hbs-cmpay b{display:block;font-size:17px;color:#7CFC9A;} #hbs-panel .hbs-cmpay small{font-size:9.5px;opacity:.75;text-transform:uppercase;}
            #hbs-panel .hbs-cm4 .hbs-rsg{grid-template-columns:repeat(4,minmax(0,1fr));margin-top:5px;} #hbs-panel .hbs-cm4 .hbs-rsg b{font-size:12px;}
            /* ⚙ Layout rows (0.2.0) */
            #hbs-panel .hbs-lay{display:flex;align-items:center;gap:6px;padding:4px 0;border-bottom:1px solid var(--line);font-size:11.5px;}
            #hbs-panel .hbs-lay > span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
            #hbs-panel .hbs-lay small{opacity:.55;font-size:9.5px;}
            #hbs-panel .hbs-lay label{display:flex;align-items:center;gap:3px;font-size:10.5px;color:var(--mut);white-space:nowrap;}
            #hbs-panel .hbs-btn.hbs-mini{padding:3px 8px;min-width:28px;}
            /* pictures open full size (0.2.0) */
            #hbs-panel img, #hbs-panel canvas{cursor:zoom-in;}
            #hbs-full{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.88);display:none;align-items:center;justify-content:center;overflow:auto;padding:12px;}
            #hbs-full > div{display:flex;flex-direction:column;align-items:center;gap:8px;max-width:100%;}
            #hbs-full img{max-width:none;width:auto;height:auto;}
            @media (max-width:700px){ #hbs-full img{max-width:100%;} }
            #hbs-full a{color:#1b1e24;background:#FFB454;border-radius:8px;padding:6px 12px;font:bold 12px system-ui,Arial,sans-serif;text-decoration:none;}
            #hbs-full span{color:#ccc;font:12px system-ui,Arial,sans-serif;}
            /* crimes page: your assigned crime + seat (OC module) */
            .hbs-occard{outline:2px solid #FFB454 !important;outline-offset:2px;border-radius:6px;}
            /* 0.2.96 - 💰 pay per day beside each crime's title on Torn's crimes page */
            .hbs-ocpayrow{display:block;padding:6px 10px 0;line-height:1;}
            /* (0.3.23) 🕵️ Share Pass Rates row on Torn's Crimes tab */
            /* 0.3.29 - 🚫 faction loan ignore list */
            #hbs-panel .hbs-fimenu{display:flex;flex-direction:column;margin:2px 0 6px auto;width:82%;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--raise);}
            #hbs-panel .hbs-fimenu button{all:unset;cursor:pointer;padding:7px 9px;border-top:1px solid var(--line);font-size:11.5px;color:var(--txt);touch-action:manipulation;}
            #hbs-panel .hbs-fimenu button:first-child{border-top:0;}
            #hbs-panel .hbs-fimenu button small{display:block;opacity:.7;font-size:10.5px;margin-top:2px;}
            #hbs-panel .hbs-fimenu .hbs-fiall{color:var(--acc,#FFB454);}
            #hbs-panel .hbs-ficonf{margin:2px 0 8px;padding:8px 9px;border:1px solid var(--acc,#FFB454);border-radius:8px;background:#2a2008;color:#f3e3c4;font-size:11.5px;line-height:1.4;}
            #hbs-panel .hbs-ficonf div{opacity:.85;margin:3px 0 7px;}
            #hbs-panel .hbs-figrp{margin-top:8px;border:1px solid var(--line);border-radius:8px;padding:6px 8px;}
            #hbs-panel .hbs-figrp summary{cursor:pointer;font-size:12px;color:var(--txt);}
            #hbs-panel .hbs-figrp summary span{float:right;opacity:.65;font-size:11px;}
            #hbs-panel .hbs-fitags{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;}
            #hbs-panel .hbs-fitag{display:inline-flex;align-items:center;gap:6px;padding:3px 4px 3px 9px;border-radius:12px;background:var(--raise);border:1px solid var(--line);font-size:11.5px;}
            #hbs-panel .hbs-fitag button{all:unset;cursor:pointer;color:#ff7a70;padding:0 4px;font-size:12px;touch-action:manipulation;}
            #hbs-panel .hbs-fiadd{display:flex;gap:6px;}
            #hbs-panel .hbs-fiadd input{flex:1;min-width:0;padding:5px 8px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--txt);font-size:12px;}
            .hbs-cprrow{display:flex;align-items:center;gap:8px;margin:6px 0 0;padding:5px 8px;border-radius:5px;background:#1c1c1c;border:1px solid #3a3a3a;font:12px Arial,sans-serif;color:#bbb;box-sizing:border-box;}
            .hbs-cprrow .hbs-cprhb{color:#FFB454;font-weight:bold;white-space:nowrap;}
            .hbs-cprrow .hbs-cprtx{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
            .hbs-cprrow .hbs-cprmsg{color:#9be7ad;font-size:11px;white-space:nowrap;}
            .hbs-cprrow .hbs-cprmsg:empty{display:none;}
            .hbs-cprrow .hbs-cprbtn{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:14px;border:1px solid #666;background:transparent;color:#bbb;
                font:bold 12px Arial,sans-serif;white-space:nowrap;cursor:pointer;touch-action:manipulation;flex:0 0 auto;}
            .hbs-cprrow .hbs-cprbtn i{width:7px;height:7px;border-radius:50%;background:#777;}
            .hbs-cprrow .hbs-cprbtn.on{border-color:#FFB454;background:#2a2008;color:#FFB454;} .hbs-cprrow .hbs-cprbtn.on i{background:#57d98a;}
            .hbs-cprrow .hbs-cprbtn:disabled{opacity:.6;}
            .hbs-cprrow.hbs-cprnarrow .hbs-cprtx{display:none;} .hbs-cprrow.hbs-cprnarrow .hbs-cprbtn{margin-left:auto;}
            .hbs-ocpay{display:inline-block;margin:0;padding:1px 7px;border-radius:9px;vertical-align:middle;white-space:nowrap;
                font:600 11px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#181b21;border:1px solid #3a3f48;color:#c9ced6;}
            .hbs-ocpay b{font-weight:800;} .hbs-ocpay small{font-size:10px;opacity:.8;margin-left:3px;}
            .hbs-ocpay.jn{border-color:#FFB454;color:#FFB454;} .hbs-ocpay.you{border-color:#3ecf6e;color:#3ecf6e;}
            /* (0.2.74) a crime leadership disabled: red hatch (never catches a press itself) + dead Join buttons */
            .hbs-ocdis{position:relative !important;}
            .hbs-ocdis::before{content:'';position:absolute;inset:0;z-index:3;border-radius:6px;pointer-events:none;
                background:repeating-linear-gradient(135deg,rgba(255,118,118,.13) 0 5px,rgba(0,0,0,.34) 5px 10px);box-shadow:inset 0 0 0 1px rgba(255,118,118,.6);}
            .hbs-ocdis::after{content:'⛔ Disabled by leadership';position:absolute;top:2px;left:2px;z-index:4;max-width:calc(100% - 4px);pointer-events:none;
                background:#FF7676;color:#2a0000;font:bold 10px Arial,sans-serif;padding:1px 6px;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            .hbs-ocdis [class*="joinButton"]{pointer-events:none !important;opacity:.35 !important;cursor:not-allowed !important;}
            .hbs-ocseat{position:relative !important;outline:3px solid #4caf50 !important;outline-offset:1px;border-radius:6px;animation:hbsSeatPulse 1.4s ease-in-out infinite;}
            .hbs-ocseat::after{content:'★ Your role';position:absolute;top:1px;left:1px;z-index:5;max-width:calc(100% - 2px);pointer-events:none;
                background:#4caf50;color:#06240a;font:bold 9px Arial,sans-serif;padding:0 5px;border-radius:3px;line-height:1.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            @keyframes hbsSeatPulse{0%,100%{box-shadow:0 0 0 2px rgba(76,175,80,.4),0 0 10px rgba(76,175,80,.4);}50%{box-shadow:0 0 0 3px rgba(76,175,80,.7),0 0 20px rgba(76,175,80,.75);}}
        `;
        (document.head || document.documentElement).appendChild(s);
    }

    const ICON_SVG =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>' +
        '<circle cx="12" cy="12.6" r="1.6"/><path d="M12 14.2v2.3M10.6 11.8l-2-1.3M13.4 11.8l2-1.3"/></svg>';

    let panel, bodyEl, statusEl, whoEl, gearBtn, tabsEl, launcher;
    let collapsed = true, showSettings = !!(store.get(K.view, null) || {}).set;
    let tab = store.get(K.tab, 'home');
    let me = null;
    const open = Object.assign({}, (store.get(K.view, null) || {}).open || {});
    let profileId = (store.get(K.view, null) || {}).pid || null;

    const TABS = [
        { id: 'home', icon: '🏠', label: 'Home', main: true }, { id: 'chain', icon: '⛓', label: 'Chain', main: true, mod: 'chain' },
        { id: 'oc', icon: '🕵', label: 'OC', main: true }, { id: 'wars', icon: '⚔', label: 'War', main: true },
        { id: 'more', icon: '☰', label: 'Menu', main: true },
        { id: 'boards', icon: '🏆', label: 'Boards' }, { id: 'members', icon: '👥', label: 'Members' },
        { id: 'history', icon: '📜', label: 'History' }, { id: 'news', icon: '📰', label: 'News' }, { id: 'payouts', icon: '💰', label: 'Payouts' }, { id: 'scripts', icon: '🧩', label: 'Scripts' },
        { id: 'alerts', icon: '🔔', label: 'Alerts', lead: true }, { id: 'announce', icon: '📢', label: 'Announce', lead: true }, { id: 'ocm', icon: '🗂', label: 'OC Management ↗', lead: true, href: '/l/oc.html' },
        { id: 'panels', icon: '🖼', label: 'Panel Editor ↗', lead: true, href: '/l/panels.html' },
        { id: 'recruit', icon: '🤝', label: 'Recruit', lead: true, mod: 'recruit' },
        { id: 'stats', icon: '💪', label: 'Stats', lead: true },
        { id: 'armory', icon: '🗄', label: 'Armory', lead: true }, { id: 'calc', icon: '🧮', label: 'Payout calculator ↗', lead: true, href: '/l/payout.html' },
    ];
    const hrefTab = id => { const t = TABS.find(x => x.id === id); if (!t || !t.href) return false; window.open(HUB_BASE + t.href, '_blank', 'noopener'); return true; };
    const tabOk = id => { const t = TABS.find(x => x.id === id); if (t && t.href) return false;
        return !!t && (!t.lead || !!(me && me.leader)) && (!t.mod || MOD[t.mod] !== false); };

    function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

    function buildPanel() {
        panel = el('div'); panel.id = 'hbs-panel';
        panel.innerHTML = `
            <div class="hbs-head">
                <span><span class="hbs-title">${SCRIPT_NAME}</span><span class="hbs-ver">v${VERSION}</span><span class="hbs-who"></span></span>
                <span class="hbs-ctrls">
                    <button type="button" class="hbs-ibtn" data-h="reload" title="Refresh this tab (hold to see what it refreshes)">↻</button>
                    <button type="button" class="hbs-ibtn" data-h="gear" title="Settings">⚙</button>
                    <button type="button" class="hbs-ibtn" data-h="min" title="Minimize">–</button>
                </span>
            </div>
            <div class="hbs-chipbar"></div>
            <div class="hbs-upd" style="display:none"></div>
            <div class="hbs-anns" style="display:none"></div>
            <div class="hbs-pin" style="display:none"></div>
            <div class="hbs-pin hbs-ocpin" style="display:none"></div>
            <div class="hbs-tabs"></div>
            <div class="hbs-status"></div>
            <div class="hbs-body"></div>`;
        document.body.appendChild(panel);
        bodyEl = panel.querySelector('.hbs-body');
        statusEl = panel.querySelector('.hbs-status');
        whoEl = panel.querySelector('.hbs-who');
        tabsEl = panel.querySelector('.hbs-tabs');
        gearBtn = panel.querySelector('[data-h="gear"]');
        chipsEl = panel.querySelector('.hbs-chipbar');
        pinEl = panel.querySelector('.hbs-pin:not(.hbs-ocpin)'); updEl = panel.querySelector('.hbs-upd');
        ocPinEl = panel.querySelector('.hbs-ocpin');
        ocPinEl.addEventListener('click', e => { if (e.target.closest('a')) return; if (!e.target.closest('[data-ocpin]')) return; tab = 'oc'; store.set(K.tab, tab); showSettings = false; render(); });
        pinEl.addEventListener('click', e => { const b = e.target.closest('[data-pin]'); if (b) cwAction(b.dataset.pin, b.tagName === 'BUTTON' ? b : null); });
        annEl = panel.querySelector('.hbs-anns');
        annEl.addEventListener('click', e => { const d = e.target.closest('[data-anndis]'); if (d) { annDismiss(d.dataset.anndis); return; }
            if (e.target.closest('[data-annmore]')) { annMore = !annMore; drawAnn(); } });
        updEl.addEventListener('click', e => { if (!e.target.closest('[data-upd]')) return; const U = store.get(K.upd, {}) || {}; U.dismissed = U.ver; store.set(K.upd, U); drawUpdate(); });
        chipsEl.addEventListener('click', e => { const b = e.target.closest('[data-gotab]'); if (!b || hrefTab(b.dataset.gotab) || !tabOk(b.dataset.gotab)) return;
            tab = b.dataset.gotab; store.set(K.tab, tab); showSettings = false; render(); });
        panel.querySelector('[data-h="min"]').addEventListener('click', () => setCollapsed(true));
        gearBtn.addEventListener('click', () => { showSettings = !showSettings; render(); });
        { const rb = panel.querySelector('[data-h="reload"]'); let hold = 0, held = false;
          rb.addEventListener('pointerdown', () => { held = false; clearTimeout(hold); hold = setTimeout(() => { held = true; toast(refreshInfo(), false); }, 600); });
          ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => rb.addEventListener(ev, () => clearTimeout(hold)));
          rb.addEventListener('contextmenu', e => e.preventDefault());
          rb.addEventListener('click', () => { if (held) { held = false; return; } tabRefresh(); }); }
        tabsEl.addEventListener('click', e => {
            const b = e.target.closest('button[data-tab]'); if (!b || hrefTab(b.dataset.tab)) return;
            if (tab === b.dataset.tab && b.dataset.tab === 'members') profileId = null;
            profileBack = null;
            tab = b.dataset.tab; store.set(K.tab, tab); showSettings = false; render();
        });
        panel.addEventListener('keydown', e => { if (e.target.matches('input,textarea,select')) e.stopPropagation(); }, true);
        ['pointerdown', 'keydown', 'input', 'change'].forEach(ev => panel.addEventListener(ev, () => { userActAt = Date.now(); }, true));
        buildTabs();
        restorePanelSize();
        restorePanelPos();
        makePanelDraggable(panel.querySelector('.hbs-head'), panel.querySelector('.hbs-ctrls'));
        makePanelResizable();
    }

    function buildTabs() {
        if (!tabsEl) return;
        const lead = !!(me && me.leader);
        void lead;
        tabsEl.innerHTML = barTabs().map(t =>
            `<button type="button" data-tab="${t.id}"><span>${t.icon}</span>${t.label}</button>`).join('');
    }

    function setMe(m) {
        const wasLead = !!(me && me.leader);
        me = m || null;
        if (me) me.id = num(me.id);
        if (me && me.leader) { try { rsLeaderLoad(); } catch (e) {   } }
        try { const ses = store.get(K.session, null); store.set(K.meC, me && ses ? { me, exp: ses.exp } : null); } catch (e) {   }
        if (whoEl) whoEl.textContent = me ? '· ' + me.name : '';
        if (wasLead !== !!(me && me.leader)) buildTabs();
    }

    function setStatus(text, isErr) {
        if (!statusEl) return;
        statusEl.textContent = text || '';
        statusEl.classList.toggle('hbs-err', !!isErr);
    }

    let pollTimer = null, tickTimer = null;
    function stopTimers() { clearTimeout(pollTimer); pollTimer = null; clearInterval(tickTimer); tickTimer = null; }
    function schedulePoll() {
        clearTimeout(pollTimer); pollTimer = null;
        if (collapsed || showSettings || document.visibilityState !== 'visible') return;
        const ms = tab === 'ready' ? READY_POLL_MS : 0;
        if (ms) pollTimer = setTimeout(() => { if (tab === 'ready') render(true); }, ms);
        if (!tickTimer) tickTimer = setInterval(tick, 1000);
    }
    function tick() {
        if (collapsed || !panel) return;
        tickEl(panel);
        refreshNow(false);
    }
    function tickEl(root) {
        const n = Date.now();
        root.querySelectorAll('[data-exp]').forEach(x => { const v = Number(x.dataset.exp) - n; x.textContent = v > 0 ? dur(v / 1000) : (x.dataset.zero || '0s'); });
        root.querySelectorAll('[data-until]').forEach(x => { const v = Number(x.dataset.until) - n / 1000; x.textContent = v > 0 ? dur(v) : (x.dataset.zero || 'Ready'); });
    }
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') { if (!collapsed && (tab === 'home' || tab === 'ready')) render(true); }
        else stopTimers();
    });

    let renderSeq = 0;
    let userActAt = 0;
    async function render(quiet) {
        if (!panel || collapsed) return;
        if (quiet && showSettings && Date.now() - userActAt > 5000) return;
        if (quiet && tab === 'recruit' && rsView === 'set' && !showSettings) return;
        if (quiet && tab === 'wars' && prEdit != null && cwBusy()) return;
        const seq = ++renderSeq;
        gearBtn.classList.toggle('hbs-on', showSettings);
        if (showSettings || !getKey()) { markTab(); renderSettings(); stopTimers(); viewSave(); return; }
        const top = bodyEl.scrollTop;
        if (!quiet) viewHold();
        if (!quiet) { bodyEl.innerHTML = '<div class="hbs-empty">Loading…</div>'; setStatus(''); }
        try {
            if (!me) setMe((await hub('whoami')).me);
            if (!tabOk(tab)) { tab = 'home'; store.set(K.tab, tab); }
            markTab(); cwWatch(); refreshNow(false);
            if (tab === 'ready') { tab = 'home'; store.set(K.tab, tab); }
            const T = VIEWS[tab];
            const html = await T.html();
            if (seq !== renderSeq) return;
            bodyEl.innerHTML = html;
            if (quiet) bodyEl.scrollTop = top;
            if (T.bind) T.bind();
            if (!quiet) viewRestore();
            tick(); drawPin(); drawBadges();
        } catch (e) {
            if (seq !== renderSeq) return;
            console.warn(LOG, e);
            if (!quiet) bodyEl.innerHTML = `<div class="hbs-empty">${esc(e.message || 'Something went wrong.')}</div>`;
            setStatus(e.message, true);
        }
        schedulePoll();
    }
    function markTab() {
        const t = TABS.find(x => x.id === tab), on = t && inBar(t.id) && barTabs().includes(t) ? tab : 'more';
        tabsEl.querySelectorAll('button[data-tab]').forEach(b => b.classList.toggle('hbs-on', !showSettings && b.dataset.tab === on));
    }
    const msgIn = key => bodyEl.querySelector(`[data-msg="${key}"]`);

    async function names() {
        const M = await readFile('m', 'db/members.json');
        if (!M._by) { M._by = {}; (M.members || []).forEach(m => { M._by[m.id] = m; }); }
        return { list: M.members || [], byId: M._by };
    }
    const nameOf = (N, id) => (N.byId[id] || {}).name || '[' + id + ']';
    const kv = rows => `<div class="hbs-kv">${rows.filter(Boolean).map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>`;
    const tiles = rows => `<div class="hbs-tiles">${rows.filter(Boolean).map(([v, l, sub]) => `<div><b>${v}</b><span>${l}</span>${sub ? `<i>${sub}</i>` : ''}</div>`).join('')}</div>`;
    const sec = t => `<div class="hbs-sec">${t}</div>`;
    const meter = (lab, b, col) => !b ? '' : `<div class="hbs-meter"><div class="l"><span>${lab}</span><b>${int(b.cur)} / ${int(b.max)}</b></div>
        <div class="t"><i style="width:${b.max ? Math.min(100, Math.round(100 * b.cur / b.max)) : 0}%;background:${col}"></i></div></div>`;
    const vsAvg = (v, a) => v == null || !a ? '' : `<span class="${v >= a ? 'hbs-up' : 'hbs-down'}">${v >= a ? '▲' : '▼'} ${Math.abs(Math.round((v / a - 1) * 100))}% vs avg</span>`;
    const chips = (name, opts, cur) => `<div class="hbs-chips" data-chips="${name}">${opts.map(([v, l]) =>
        `<button type="button" data-v="${esc(v)}" class="${String(v) === String(cur) ? 'hbs-on' : ''}">${l}</button>`).join('')}</div>`;
    function bindChips(name, set) {
        const c = bodyEl.querySelector(`[data-chips="${name}"]`);
        if (c) c.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; set(b.dataset.v); render(); });
    }

    let mineCache = null;
    let homeHist = 'wars', homeStats = false;
    const OC_LINK = id => `https://www.torn.com/factions.php?step=your&type=1#/tab=crimes&crimeId=${id}`;
    const onb = () => store.get(K.onb, {}) || {};
    const onbSet = p => { const o = onb(); if (o.done) return; store.set(K.onb, Object.assign(o, p)); };
    let onbBusy = false;
    function onbHtml() {
        const o = onb(); if (o.done) return '';
        if (!o.oc && !onbBusy && Date.now() - num(o.ocAt) > 20000) { onbBusy = true;
            // [HB Suite] Hub API — op "share_get" (your sharing settings; kept 60 s) for the Getting started tile
            hub('share_get').then(g => { const on = !!((g && g.settings) || {}).oc; onbSet({ oc: on, ocAt: Date.now() }); if (on && tab === 'home' && !collapsed && !showSettings) render(true); }, () => onbSet({ ocAt: Date.now() }))
                .then(() => { onbBusy = false; }); }
        if (cw.queued && !o.join) { onbSet({ join: true }); o.join = true; }
        const MO = typeof myOc !== 'undefined' ? myOc : null, as = MO && MO.assignment;
        if (!MO && !o.crime) loadMyOc(false).then(d => { if (d && tab === 'home' && !collapsed && !showSettings) render(true); }, () => {});
        if (MO && MO.current && !o.crime) { onbSet({ crime: true }); o.crime = true; }
        const ocBtn = as && !as.joined && as.kind === 'live' && as.crime_id
            ? `<a class="hbs-btn hbs-mini" href="${OC_LINK(as.crime_id)}">Join ${esc(as.crime)}</a>` : '<button type="button" class="hbs-btn hbs-mini" data-onb="oc">Open 🕵 OC</button>';
        const steps = [
            ['key', !!getKey(), 'Add your API key', 'A Limited Access key. Stays on this device.', ''],
            ['oc', !!o.oc, 'Share your OC pass rates', 'So the planner seats you in roles you pass.', '<button type="button" class="hbs-btn hbs-mini" data-onb="oc">Open 🕵 OC</button>'],
            ['test', !!o.test, 'Test your alerts', "Hear and feel what a chain alert is like.", '<button type="button" class="hbs-btn hbs-mini" data-onb="test">🔔 Test</button>'],
            ['join', !!o.join, 'Join the Chain Watch queue', 'Take a turn keeping the chain alive.', '<button type="button" class="hbs-btn hbs-mini" data-onb="chain">Open ⛓ Chain</button>'],
            ['crime', !!o.crime, 'Join an organized crime', as && !as.joined ? `You're assigned: ${esc(as.crime)} · ${esc(as.position)}${as.kind === 'live' ? '' : ' (waiting to be spawned)'}.` : 'Take a seat in a faction OC.', ocBtn]];
        const left = steps.filter(x => !x[1]).length;
        if (!left) { store.set(K.onb, { done: true }); return ''; }
        return `<div class="hbs-card hbs-onb"><div class="hbs-r1"><span class="hbs-name">✅ Getting started</span><span class="hbs-chip">${steps.length - left}/${steps.length}</span></div>
            ${steps.map(([k, ok, t, sub, btn]) => `<div class="hbs-onbrow${ok ? ' ok' : ''}"><i>${ok ? '✓' : '○'}</i><span><b>${t}</b><small>${sub}</small></span>${ok ? '' : btn}</div>`).join('')}</div>`;
    }
    function dockNoteHtml() {
        if (store.get(K.dockNote, '') === '1' || num(store.get(K.dockOn, 0)) === 1) return '';
        const had = dockHasStandaloneData() || dockForeign();
        return `<div class="hbs-card hbs-docknote"><div class="hbs-r1"><span class="hbs-name">🧲 ${had ? 'Torn Dock is now part of the Suite' : 'New: Torn Dock is built in'}</span></div>
            <div class="hbs-sub">${had ? 'You use the Torn Dock script. Switch to the built-in one: your icon order and position carry over. Then turn off or remove the separate Torn Dock script.'
                : 'Gather all your minimized script icons into one tidy bar you can drag and reorder. Works with every script in the suite.'}</div>
            <div class="hbs-row" style="margin-top:6px"><button type="button" class="hbs-btn" data-dockn="on">${had ? 'Switch to built-in' : 'Turn it on'}</button>
                <button type="button" class="hbs-btn hbs-ghost" data-dockn="no">${had ? 'Keep the separate one' : 'Not now'}</button></div></div>`;
    }
    function homeBind() {
        bodyEl.querySelectorAll('[data-dockn]').forEach(x => x.addEventListener('click', () => {
            store.set(K.dockNote, '1');
            if (x.dataset.dockn === 'on') { store.set(K.dockOn, 1); dockStart();
                toast(dockConflict ? '⚠ The separate Torn Dock script is still running - turn it off in your userscript manager, then reload.' : '🧲 Torn Dock on - find it in ⚙ Display any time.', !!dockConflict); }
            const c = x.closest('.hbs-docknote'); if (c) c.remove(); }));
        bodyEl.querySelectorAll('[data-onb]').forEach(x => x.addEventListener('click', () => { const a = x.dataset.onb;
            if (a === 'test') { cwAction('test'); toast('🔔 Test alert sent - it comes back from the Hub in a moment.'); setTimeout(() => { if (tab === 'home') render(true); }, 300); return; }
            tab = a; store.set(K.tab, tab); render(); }));
        bindChips('hh', v => { homeHist = v; });
        const hs = bodyEl.querySelector('[data-hstats]'); if (hs) hs.addEventListener('click', () => { homeStats = !homeStats; render(true); });
        const pg = bodyEl.querySelector('[data-paygo]'); if (pg) pg.addEventListener('click', () => { tab = 'payouts'; store.set(K.tab, tab); render(); bodyEl.scrollTop = 0; });
        bodyEl.querySelectorAll('[data-htog]').forEach(b => b.addEventListener('click', async () => {
            const msg = bodyEl.querySelector('[data-htogmsg]'); b.disabled = true;
            try { await shareOcToggle(); render(true); }
            catch (e) { b.disabled = false; if (msg) msg.textContent = e.message; }
        }));
        bodyEl.querySelectorAll('[data-hshare]').forEach(b => b.addEventListener('click', async () => {
            const k = b.dataset.hshare, to = b.dataset.v, msg = bodyEl.querySelector('[data-htogmsg]');
            if (b.classList.contains('hbs-on')) return;
            bodyEl.querySelectorAll(`[data-hshare="${k}"]`).forEach(x => { x.disabled = true; });
            try {
                // [HB Suite] Hub API — op "share_get" then "share_set": battle / work stats off / leaders / faction, keep the rest
                const g = await hub('share_get'), st = Object.assign({ bs: 'off', ws: 'off', ready: false, oc: false, cw: false }, g.settings || {});
                const v = { bs: st.bs, ws: st.ws, ready: false, oc: !!st.oc, cw: false };
                v[k] = to;
                const r = await hub('share_set', v); store.set(K.share, r.settings || v);
                if (to !== 'off') { store.set(K.shareDay, ''); shareTick(true); }
                mineCache = null;
                render(true);
            } catch (e) { bodyEl.querySelectorAll(`[data-hshare="${k}"]`).forEach(x => { x.disabled = false; }); if (msg) msg.textContent = e.message; }
        }));
        bodyEl.querySelectorAll('[data-histgo]').forEach(x => x.addEventListener('click', () => {
            histSec = x.dataset.histgo; tab = 'history'; store.set(K.tab, tab); render(); bodyEl.scrollTop = 0; }));
        profileBind(); }
    async function homeHtml() {
        // [HB Suite] Hub API — op "live" what "myoc" (your crime + plan seat) and op "mine" (your reliability)
        const myP = live('myoc').catch(() => null);
        const minP = mineCache && Date.now() - mineCache.at < 600000 ? Promise.resolve(mineCache.d)
            : hub('mine').then(d => { mineCache = { at: Date.now(), d }; return d; }).catch(() => null);
        const pend = [], peek = (area, path) => { const k = area + ':' + path;
            if (cache[k] && Date.now() - cache[k].at < CACHE_MS) return cache[k].data;
            if (optMiss[k] && Date.now() - optMiss[k] < 60000) return null;
            pend.push(readOpt(area, path)); return null; };
        const soon = p => Promise.race([p, new Promise(r => setTimeout(() => r(undefined), 150))]).then(v => { if (v === undefined) { pend.push(p); return null; } return v; });
        const SH = peek('m', 'db/optin_shared.json'), F = peek('m', 'db/script_feed.json'), W = peek('m', 'db/wars.json'), C = peek('m', 'db/chains.json'),
              O = peek('m', 'db/crimes.json'), PO = peek('m', 'db/payouts.json');
        const [N, MY, MINE] = await Promise.all([names(), soon(myP), soon(minP)]);
        if (pend.length) Promise.all(pend.map(p => p.catch(() => null))).then(() => { if (tab === 'home' && !collapsed && !showSettings) render(true); });
        let out = onbHtml();
        out += dockNoteHtml();
        let latest = '';
        {
            const pick = (l, label) => { const x = ((F && F[l]) || [])[0]; return x ? [x, label] : null; };
            const T = [pick('newsletters', '📰 Newsletter'), pick('war_reports', '⚔ War report'), pick('chain_reports', '⛓ Chain report')].filter(Boolean);
            if (T.length) latest = `<div class="hbs-latest">${T.map(([x, label]) => `<a class="hbs-lt" href="${esc(x.url)}" target="_blank" rel="noopener">
                <span class="k">${label}</span>${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ''}<b>${esc(x.title || '')}</b><small>${esc(x.sub || '')}</small></a>`).join('')}</div>`;
        }
        const m = N.byId[me.id] || {}, t = m.t || {}, cur0 = N.list.filter(x => x.current);
        const gsumM = o => GS.reduce((a, [k]) => a + num((o || {})[k]), 0);
        {
            const R = MINE && MINE.reliability, G = R && R.score != null ? relG(R.score) : null;
            const gymM = gsumM(m.gym_month);
            const gymRank = gymM > 0 ? cur0.map(x => gsumM(x.gym_month)).filter(v => v > gymM).length + 1 : null;
            const wars = ((W && W.wars) || []).slice().sort((x, y) => num(x.end) - num(y.end)).filter(w => (w.m || []).some(r => r[0] === me.id));
            const lw = wars[wars.length - 1], lwx = lw ? lw.m.find(r => r[0] === me.id) : null;
            const lwRank = lwx ? lw.m.filter(r => r[1] > lwx[1]).length + 1 : null;
            const chs = ((C && C.chains) || []).slice().sort((x, y) => num(x.end) - num(y.end)).filter(c => (c.m || []).some(r => r[0] === me.id));
            const lc = chs[chs.length - 1], lcx = lc ? lc.m.find(r => r[0] === me.id) : null;
            out += latest + `<div class="hbs-card hbs-gold hbs-hplate"><div class="hbs-r1"><span class="hbs-name">${esc(me.name)} <span style="opacity:.5;font-weight:normal">· ${esc(me.position || m.position || 'Member')}</span></span>
                ${G ? `<span class="hbs-chip" style="color:${G[1]};border-color:${G[1]}66">🛡 ${G[0]} · ${R.score}</span>` : ''}</div>
                <div class="hbs-sub">${[m.level != null ? 'Level ' + m.level : '', m.days != null ? int(m.days) + ' days in the faction' : ''].filter(Boolean).join(' · ')}</div>`
                + tiles([[int(t.war_hits), 'War hits', `${int(t.wars)} wars`], [int(t.chain_hits), 'Chain hits', `${int(t.chains)} chains`],
                    [`${int(t.crimes_ok)}/${int(t.crimes)}`, 'OCs passed', t.crimes ? Math.round(100 * num(t.crimes_ok) / num(t.crimes)) + '%' : ''],
                    [gymRank ? '#' + gymRank : '-', 'Gym rank', 'this month'],
                    [lwx ? int(lwx[1]) : '-', 'Last war hits', lwx ? `#${lwRank} of ${lw.m.length}` : 'no war yet'],
                    [lcx ? int(lcx[1]) : '-', 'Last chain hits', lcx ? `of ${int(lc.length)}` : 'no chain yet'],
                    [shortMoney(t.crime_money), 'OC earnings'], [big(gymM), 'Gym / month']]) + '</div>';
        }
        {
            const cur = MY && MY.current, as = MY && MY.assignment, sh = store.get(K.share, null) || { oc: true };
            const tog = (k, on, label, sub) => `<button type="button" class="hbs-tog${on ? ' on' : ''}" data-htog="${k}"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><i></i></button>`;
            let h = '';
            if (cur) {
                const pay = cur.pay || {}, now = Date.now() / 1000, left = cur.ready_at ? num(cur.ready_at) - now : null;
                const you = (cur.slots || []).find(x => x.you) || {};
                h += `<div class="hbs-r1"><span class="hbs-name">🕵 <a href="${OC_LINK(cur.crime_id)}">${esc(cur.crime)}</a> <span style="opacity:.55;font-weight:normal">· ${esc(cur.position)}</span></span>
                    ${cur.difficulty != null ? `<span class="hbs-chip">Lvl ${esc(String(cur.difficulty))}</span>` : ''}</div>`
                    + tiles([[cur.rate != null ? cur.rate + '%' : (you.rate != null ? you.rate + '%' : '-'), 'Your pass rate'],
                        [pay.pay_day ? shortMoney(pay.pay_day) : '-', 'Pay / day', pay.yours ? 'at joined rate' : ''],
                        [left == null ? '-' : left > 0 ? dur(left).replace(/ \d+s$/, '') : 'ready', 'Time left', cur.ready_at ? 'ready ' + ocWhen(cur.ready_at) : ''],
                        [cur.success != null ? Math.round(cur.success) + '%' : '-', 'Crime success', cur.filled < cur.seats ? 'seats filled now' : 'all seats']])
                    + `<div class="hbs-sub" style="margin-top:5px">${[cur.joined_at ? 'Joined ' + ocWhen(cur.joined_at) : '', 'planning ' + Math.round(num(cur.progress)) + '%', `${cur.filled}/${cur.seats} seats filled`].filter(Boolean).join(' · ')}</div>`;
            } else h += `<div class="hbs-r1"><span class="hbs-name">🕵 Organized crime</span></div><div class="hbs-hint" style="text-align:left">${as && !as.joined ? 'Not in a crime yet - see your assignment below.' : 'Not in a crime and nothing assigned right now.'}</div>`;
            if (as && !as.joined && !(cur && String(cur.crime_id) === String(as.crime_id))) {
                h += `<div class="hbs-li"><span>📌 Assigned: <b>${esc(as.crime)}</b> · <b>${esc(as.position)}</b>${as.rate != null ? ` · ${Math.round(as.rate)}%` : ''}
                    ${as.leave ? `<br><span style="color:#e8be5a">↪ Leave ${esc(as.leave.crime)} first - your planning there hasn't started</span>` : ''}
                    ${as.kind !== 'live' ? '<br><span style="opacity:.75">Waiting for this crime to be spawned</span>' : ''}</span>
                    ${as.kind === 'live' && as.crime_id ? `<a class="hbs-btn" href="${OC_LINK(as.crime_id)}">Join</a>` : ''}</div>`;
            }
            h += tog('oc', sh.oc !== false, '📊 Share my pass rates', 'with leaders - for Team Builder and assignments');
            out += `<div class="hbs-card hbs-hoc">${h}</div>`;
        }
        {
            const S = { wars: '⚔ Wars', chains: '⛓ Chains', ocs: '🕵 Crimes', pay: '💰 Payouts' };
            if (!S[homeHist]) homeHist = 'wars';
            const row = (a, b, cls) => `<div class="hbs-li"><span>${a}</span><b class="${cls || ''}">${b}</b></div>`;
            const dim = x => ` <span style="opacity:.55">· ${x}</span>`;
            const more = (n, list, unit) => n > 5 ? `<div class="hbs-homemore"><span>5 of ${int(n)} ${unit}</span>
                <button type="button" class="hbs-btn hbs-ghost hbs-mini" data-histgo="${list}">Show more</button></div>` : '';
            let L = '';
            if (homeHist === 'wars') { const A = ((W && W.wars) || []).map(w => { const x = (w.m || []).find(r => r[0] === me.id); return x ? [w, x] : null; }).filter(Boolean).sort((p, q) => num(q[0].end) - num(p[0].end));
                L = A.slice(0, 5).map(([w, x]) => row('vs ' + esc(w.opponent || '?') + dim(fmtD(w.end)), int(x[1]) + ' hits', x[1] < MIN_HITS ? 'hbs-bad' : 'hbs-good')).join('') + more(A.length, 'wars', 'wars'); }
            else if (homeHist === 'chains') { const A = ((C && C.chains) || []).filter(c => (c.m || []).some(r => r[0] === me.id)).sort((p, q) => num(q.end) - num(p.end));
                L = A.slice(0, 5).map(c => { const x = c.m.find(r => r[0] === me.id); return row(int(c.length) + '-hit chain' + dim(fmtD(c.end)), 'yours ' + int(x[1]), 'hbs-good'); }).join('') + more(A.length, 'chains', 'chains'); }
            else if (homeHist === 'ocs') { const A = ((O && O.crimes) || []).filter(c => (c.m || []).includes(me.id)).slice().reverse();
                L = A.slice(0, 5).map(c => { const ok = String(c.status).toLowerCase() === 'successful'; return row(esc(c.name || '?') + dim(fmtD(c.t)), ok ? (c.share ? shortMoney(c.share) : 'Successful') : esc(c.status || 'Failure'), ok ? 'hbs-good' : 'hbs-bad'); }).join('') + more(A.length, 'ocs', 'crimes'); }
            else { const A = ((PO && PO.payouts) || []).map(p => { const x = (p.m || []).find(r => r[0] === me.id); return x && x[1] ? [p, x] : null; }).filter(Boolean).reverse();
                L = A.slice(0, 5).map(([p, x]) => row('vs ' + esc(p.opponent || '?') + dim(int(x[2]) + ' hits'), money(x[1]))).join('')
                    + (A.length > 5 ? `<div class="hbs-homemore"><span>5 of ${int(A.length)} payouts</span><button type="button" class="hbs-btn hbs-ghost hbs-mini" data-paygo>Show more</button></div>` : ''); }
            out += chips('hh', Object.entries(S), homeHist) + (L || '<div class="hbs-hint">Nothing on record yet.</div>');
        }
        {
            const sh = Object.assign({ bs: 'off', ws: 'off' }, store.get(K.share, null) || {});
            const op = (MINE && MINE.optin) || (SH && SH.members && SH.members[me.id]) || null;
            out += `<button type="button" class="hbs-btn hbs-ghost hbs-hbar" data-hstats><span>💪 Battle and work stats</span><span>${homeStats ? '▾' : '▸'}</span></button>`;
            if (homeStats) {
                const tog = (k, v) => `<div class="hbs-shr"><span>Share</span><div class="hbs-chips">${[['off', 'Off'], ['leaders', 'Leaders'], ['faction', 'Faction']]
                    .map(([x, l]) => `<button type="button" data-hshare="${k}" data-v="${x}" class="${v === x ? 'hbs-on' : ''}">${l}</button>`).join('')}</div></div>`;
                const bs = op && op.bs && op.bs.s && op.bs.s.length ? op.bs.s[op.bs.s.length - 1] : null, ws = op && op.ws && op.ws.s && op.ws.s.length ? op.ws.s[op.ws.s.length - 1] : null;
                out += `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">💪 Battle stats</span>${bs ? `<span class="hbs-chip">${big(bs[1] + bs[2] + bs[3] + bs[4])} total</span>` : ''}</div>`
                    + (bs ? tiles([[big(bs[1]), 'Str'], [big(bs[2]), 'Def'], [big(bs[3]), 'Spd'], [big(bs[4]), 'Dex']]) : '<div class="hbs-hint" style="text-align:left">Turn sharing on to track your battle stats here (read once a day).</div>')
                    + tog('bs', sh.bs) + '</div>'
                    + `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">🧰 Work stats</span>${ws ? `<span class="hbs-chip">${big(ws[1] + ws[2] + ws[3])} total</span>` : ''}</div>`
                    + (ws ? tiles([[big(ws[1]), 'Manual'], [big(ws[2]), 'Intel'], [big(ws[3]), 'Endur.']]) : '<div class="hbs-hint" style="text-align:left">Turn sharing on to track your work stats here (read once a day).</div>')
                    + tog('ws', sh.ws) + '</div><div class="hbs-msg" data-htogmsg></div>';
            }
        }
        return out;
    }
    async function alertsHtml() {
        const N = await names();
        let out = '';
        if (me.leader) {
            const [At, P] = await Promise.all([readOpt('l', 'db/attention.json'), readOpt('l', 'db/private.json')]);
            // [HB Suite] Hub API — op "live" what "spawn" (leaders): spawn alerts, OC alerts, Notify list
            const S = await live('spawn').catch(() => null);
            const lines = [];
            await rsSyncSettings();
            { const SN = store.get(K.rsSetNote, null);
              if (SN && Date.now() - SN.at < 48 * 3600e3) lines.push(`⚙ Recruit settings changed by <b>${esc(SN.by)}</b> (${fmtDT(Math.floor(SN.at / 1000))} ${tzTagH()})${(SN.diff || []).length ? ': ' + esc(SN.diff.slice(0, 4).join(', ')) + (SN.diff.length > 4 ? '…' : '') : ''}`); }
            (At ? At.unpaid || [] : []).forEach(w => lines.push(`💰 No payout yet: vs ${esc(w.opponent || '?')} (${fmtD(w.end)})`));
            (At ? At.recruits || [] : []).forEach(r => lines.push(`🧑 Recruit ${esc(r.name)} idle ${r.idle} days`));
            const OA = (S && S.oc_alerts) || {};
            (OA.crimes || []).forEach(x => lines.push(`📉 <b>${esc(x.crime)}</b> #${esc(x.crime_id)} - team success ${esc(x.success)}%, below the ${esc(x.target)}% target`));
            (OA.roles || []).slice(0, 8).forEach(x => lines.push(`🎯 <b>${esc(x.name)}</b> joined ${esc(x.position)} in ${esc(x.crime)} at ${esc(x.rate)}% - ${esc(x.why)}`));
            ((S && S.alerts) || []).slice(0, 6).forEach(a => lines.push(`🧪 Spawn <b>${esc(a.crime)}</b>${a.difficulty != null ? ` D${esc(a.difficulty)}` : ''}${a.pay_day ? ` · $${big(a.pay_day)}/day each` : ''} - pass rates too high for every open crime${(a.names || []).length ? `: ${esc(a.names.filter(Boolean).join(', '))}` : ''}`));
            const bad = P && P.members ? Object.entries(P.members).filter(([id, v]) => v && v.reliability && v.reliability.score != null && v.reliability.score < 55
                && (N.byId[id] || {}).current).sort((a, b) => a[1].reliability.score - b[1].reliability.score) : [];
            const REL_MAX = 12;
            relTrack(bad);
            const relNewList = bad.filter(([id]) => relWhy[id]);
            const relHtml = !bad.length ? '' : sec(`🛡 Low reliability · ${bad.length}`)
                + `<div class="hbs-hint">Score under 55 (grade E or F), worst first. War = wars with ${MIN_HITS}+ hits · Chains = large chains hit · Idle = days since last action.</div>`
                + (relNewList.length ? `<div class="hbs-relnew">🔻 <b>New since you last looked:</b> ${relNewList.map(([id, v]) => `<a href="#" data-prof="${id}">${esc(nameOf(N, id))}</a> ${relWhyText(id)} (${int(v.reliability.score)})`).join(' · ')}</div>` : '')
                + `<div class="hbs-rel">` + relNewList.concat(bad.filter(([id]) => !relWhy[id])).slice(0, REL_MAX).map(([id, v]) => { const R = v.reliability, g = relG(R.score), D = R.detail || {};
                    const why = [D.wars_in ? `War ${int(D.wars_hit)}/${int(D.wars_in)}` : '', D.chains_elig ? `Chains ${int(D.chains_hit)}/${int(D.chains_elig)}` : '',
                        D.idle_days != null && D.idle_days >= 1 ? `Idle ${int(D.idle_days)} d` : ''].filter(Boolean).join(' · ');
                    const W = relWhy[id];
                    return `<div class="hbs-relrow${W ? ' new' : ''}"><b class="g" style="background:${g[1]}">${g[0]}</b>
                        <span class="n"><a href="#" data-prof="${id}">${esc(nameOf(N, id))}</a>${W ? `<em>${W.from == null ? 'NEW' : '▼ ' + GRADES[W.from][1] + '→' + GRADES[W.to][1]}</em>` : ''}<small>${why || 'not enough detail yet'}</small></span>
                        <span class="sc"><b style="color:${g[1]}">${int(R.score)}</b><i><u style="width:${Math.max(0, Math.min(100, num(R.score)))}%;background:${g[1]}"></u></i></span></div>`; }).join('') + '</div>'
                + (bad.length > REL_MAX ? `<div class="hbs-hint">+${bad.length - REL_MAX} more - 👥 Members → sort by Lowest reliability.</div>` : '');
            const NT = (S && S.oc_top) || [];
            notifyList = NT; notifyTplS = (S && S.notify_tpl) || null;
            const todo = ntfTodo(NT).length;
            const n = lines.length + bad.length + todo; alertN = n;
            alertKeys = lines.map(t => String(t).replace(/<[^>]+>/g, '')).concat(ntfTodo(NT)
                .map(x => 'ntf:' + x.pid + ':' + ((x.crimes || [])[0] || {}).crime_id));
            out += `<div class="hbs-card ${n ? 'hbs-red' : 'hbs-green'}"><div class="hbs-r1"><span class="hbs-name">🔔 Leader alerts</span><span class="hbs-chip">${n}</span></div>`
                + (n ? '' : '<div class="hbs-hint">✅ Nothing needs you right now.</div>')
                + lines.map(t => `<div class="hbs-li"><span>${t}</span></div>`).join('')
                + relHtml
                + (NT.length ? sec(`📣 Notify (no Suite) · ${todo} to do`) + `<div class="hbs-hint">Members without the Suite who aren't in a crime - their top 3 open crimes and the roles they qualify for. Each button copies the message and opens Torn - paste and send. 💬 / ✉️ / ✓ log the contact for every leader (here and on the Hub site).</div>`
                    + ntfListHtml(NT, x => esc(x.name), 12)
                    + `<div class="hbs-hint" data-ntfmsg>Full list: OC Management → 📣 Notify on the Hub site.</div>` : '')
                + (lines.length ? '<div class="hbs-hint">Details: OC Management / War reports on the Hub site.</div>' : '') + '</div>';
        }
        return out;
    }

    let lbPeriod = 'month', lbSec = 'war', lbMonth = '';
    const GS = [['gymstrength', 'Strength'], ['gymspeed', 'Speed'], ['gymdefense', 'Defense'], ['gymdexterity', 'Dexterity']];
    async function boardsHtml() {
        const [N, W, C, O, G] = await Promise.all([names(), readFile('m', 'db/wars.json'), readFile('m', 'db/chains.json'),
                                                    readFile('m', 'db/crimes.json'), readFile('m', 'db/gym.json')]);
        const cur = {}; N.list.forEach(m => { if (m.current) cur[m.id] = 1; });
        const ms = new Set(Object.keys(G.history || {}));
        (W.wars || []).forEach(w => w.end && ms.add(monthOf(w.end))); (C.chains || []).forEach(c => c.end && ms.add(monthOf(c.end)));
        (O.crimes || []).forEach(c => c.t && ms.add(monthOf(c.t)));
        const months = [...ms].filter(m => m < thisMonth()).sort().reverse();
        if (!lbMonth || !months.includes(lbMonth)) lbMonth = months[0] || '';
        const period = lbPeriod === 'all' ? { all: true } : { month: lbPeriod === 'past' ? lbMonth : thisMonth() };
        const onlyCur = lbPeriod !== 'past';
        const inP = t => period.all || (t && monthOf(t) === period.month);
        const add = (o, id, v) => { if (v) o[id] = (o[id] || 0) + v; };
        const board = (title, vals, fmt) => {
            fmt = fmt || int;
            const rows = Object.entries(vals).filter(([id, v]) => v > 0 && !(N.byId[id] || {}).nolb && (!onlyCur || cur[id])).sort((a, b) => b[1] - a[1]);
            const tot = rows.reduce((a, r) => a + r[1], 0), top = rows.length ? rows[0][1] : 1;
            const row = ([id, v], i) => `<div class="r r${i + 1}${Number(id) === me.id ? ' me' : ''}" data-prof="${id}"><span class="rk">${i + 1}</span>
                <span class="nm"><span>${esc(nameOf(N, id))}${cur[id] ? '' : ' <small>left</small>'}${Number(id) === me.id ? ' <small>you</small>' : ''}</span><i><em style="width:${Math.max(2, Math.round(100 * v / top))}%"></em></i></span>
                <span class="v">${fmt(v)}</span></div>`;
            const mine = rows.findIndex(([id]) => Number(id) === me.id), fk = 'lbc:' + title, shut = !!open[fk];
            return `<div class="hbs-lb"><div class="h" data-toggle="${esc(fk)}" style="cursor:pointer"><b>${shut ? '▸' : '▾'} ${title}</b><span>${shut && mine >= 0 ? `you #${mine + 1} · ` : ''}${rows.length} member${rows.length === 1 ? '' : 's'} · total ${fmt(tot)}</span></div>` +
                (shut ? '' : rows.length ? rows.slice(0, 10).map(row).join('') + (mine >= 10 ? '<div class="gap">⋯</div>' + row(rows[mine], mine) : '')
                    : '<div class="none">Nothing this period.</div>') + '</div>';
        };
        let out = chips('lbp', [['month', 'This month'], ['all', 'All time'], ['past', 'Past months']], lbPeriod);
        if (lbPeriod === 'past') out += `<div class="hbs-row"><select class="hbs-input" data-lbm>${months.map(m => `<option value="${m}"${m === lbMonth ? ' selected' : ''}>${monthName(m)}</option>`).join('')}</select></div>`;
        out += chips('lbs', [['war', '⚔ War'], ['chain', '⛓ Chain'], ['oc', '🕵 OC'], ['gym', '🏋 Gym']], lbSec);
        out += `<div class="hbs-hint">${period.all ? 'All time on record' : monthName(period.month) + (lbPeriod === 'month' ? ' (so far)' : '')} · ${onlyCur ? 'current members' : 'everyone who took part'} · top 10</div>`;
        if (lbSec === 'war') {
            const wh = {}, wr = {}, wn = {};
            (W.wars || []).filter(w => inP(w.end)).forEach(w => w.m.forEach(x => { add(wh, x[0], x[1]); add(wr, x[0], x[2]); if (x[1] > 0) add(wn, x[0], 1); }));
            out += board('War hits', wh) + board('War respect', wr) + board('Wars hit', wn);
        } else if (lbSec === 'chain') {
            const ch = {}, cr = {}, crt = {};
            (C.chains || []).filter(c => inP(c.end)).forEach(c => c.m.forEach(x => { add(ch, x[0], x[1]); add(cr, x[0], x[2]); add(crt, x[0], x[3]); }));
            out += board('Chain hits', ch) + board('Chain respect', cr) + board('Retaliations', crt);
        } else if (lbSec === 'oc') {
            const op = {}, oe = {};
            (O.crimes || []).filter(c => inP(c.t) && String(c.status).toLowerCase() === 'successful').forEach(c => (c.m || []).forEach(id => { add(op, id, 1); add(oe, id, c.share || 0); }));
            out += board('Crimes passed', op) + board('Crime earnings', oe, shortMoney);
        } else {
            let g = {};
            if (period.all) g = G.all || {};
            else if (period.month === G.month) g = G.month_gain || {};
            else { const h = (G.history || {})[period.month] || {}; Object.entries(h).forEach(([id, arr]) => { g[id] = {}; GS.forEach(([k], j) => { g[id][k] = arr[j] || 0; }); }); }
            const gt = {}, per = {}; GS.forEach(([k]) => { per[k] = {}; });
            Object.entries(g).forEach(([id, st]) => GS.forEach(([k]) => { add(per[k], id, st[k] || 0); add(gt, id, st[k] || 0); }));
            out += board('Total energy', gt) + GS.map(([k, l]) => board(l, per[k])).join('');
        }
        return out;
    }
    function boardsBind() {
        bindChips('lbp', v => { lbPeriod = v; });
        bindChips('lbs', v => { lbSec = v; });
        const s = bodyEl.querySelector('[data-lbm]'); if (s) s.onchange = () => { lbMonth = s.value; render(); };
    }

    let memberFilter = '', memberSort = 'name';
    async function membersHtml() {
        if (profileId) return profileHtml(profileId, false);
        const N = await names();
        const P = me.leader ? await readOpt('l', 'db/private.json') : null;
        const PM = (P && P.members) || {};
        const SH = P ? null : await readOpt('m', 'db/optin_shared.json');
        const statsOf = id => {
            const o = P ? (PM[id] || {}).optin : SH && SH.members ? SH.members[id] : null;
            const last = x => x && x.s && x.s.length ? x.s[x.s.length - 1] : null;
            const b = last(o && o.bs), w = last(o && o.ws);
            const via = P ? ((PM[id] || {}).optin || {}).via || null : null;
            return { bs: b ? { tot: b[1] + b[2] + b[3] + b[4], str: b[1], def: b[2], spd: b[3], dex: b[4], day: b[0] } : null,
                     ws: w ? { tot: w[1] + w[2] + w[3], man: w[1], int: w[2], end: w[3], day: w[0] } : null, via };
        };
        const ST = {}; N.list.forEach(m => { if (m.current) ST[m.id] = statsOf(m.id); });
        let list = N.list.filter(m => m.current);
        if (memberFilter) list = list.filter(m => String(m.name).toLowerCase().includes(memberFilter) || String(m.id) === memberFilter);
        const rel = m => { const r = (PM[m.id] || {}).reliability; return r && r.score != null ? r.score : -1; };
        const S = { name: (a, b) => String(a.name).localeCompare(String(b.name)), days: (a, b) => num(b.days) - num(a.days),
                    level: (a, b) => num(b.level) - num(a.level), hits: (a, b) => num((b.t || {}).war_hits) - num((a.t || {}).war_hits),
                    rel: (a, b) => rel(b) - rel(a), low: (a, b) => rel(a) - rel(b),
                    bs: (a, b) => num((ST[b.id].bs || {}).tot) - num((ST[a.id].bs || {}).tot),
                    ws: (a, b) => num((ST[b.id].ws || {}).tot) - num((ST[a.id].ws || {}).tot) };
        if (!S[memberSort] || (!P && (memberSort === 'rel' || memberSort === 'low'))) memberSort = 'name';
        list.sort(S[memberSort]);
        const opts = [['name', 'Name'], ['days', 'Days in faction'], ['level', 'Level'], ['hits', 'War hits'], ['bs', 'Battle stats'], ['ws', 'Work stats']]
            .concat(P ? [['rel', 'Best reliability'], ['low', 'Lowest reliability']] : []);
        const head = `<div class="hbs-bar" style="padding:7px 0 0">
            <input class="hbs-input" data-mf placeholder="Search members…" value="${esc(memberFilter)}" style="flex:1">
            <select class="hbs-input" data-ms>${opts.map(([v, l]) => `<option value="${v}"${memberSort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
            <div class="hbs-hint">${list.length} current members${P && P.averages ? ` · faction reliability ${relG(P.averages.reliability)[0]} · ${P.averages.reliability}` : ''} · tap a member for their profile</div>`;
        return head + list.map(m => {
            const R = (PM[m.id] || {}).reliability, sc = R ? R.score : null, G = sc == null ? ['', '#33373f'] : relG(sc);
            const chip = P ? (sc == null ? '<span class="hbs-chip" style="color:#9aa0a8">Not enough data</span>' : `<span class="hbs-chip" style="color:${G[1]}">${G[0]} · ${sc}</span>`)
                : `<span class="hbs-chip">${int((m.t || {}).war_hits)} war hits</span>`;
            return `<div class="hbs-card" style="${P ? 'border-left-color:' + G[1] : ''}"><div class="hbs-r1" data-prof="${m.id}"><span class="hbs-name">${esc(m.name)}</span>
                <span style="font-size:10.5px;opacity:.6;white-space:nowrap">${esc(m.position || '')}</span>${chip}</div>
                <div class="hbs-sub">${[m.level != null ? 'Level ' + m.level : '', m.days != null ? m.days + ' days' : '', m.last_action ? 'active ' + ago(m.last_action) : ''].filter(Boolean).join(' · ')}</div>
                ${statRows(ST[m.id])}</div>`;
        }).join('');
    }
    function statRows(st) {
        if (!st || (!st.bs && !st.ws)) return '';
        const row = (ic, lab, tot, parts, src) => `<div class="hbs-msr"><span class="k">${ic} ${lab}${src && src.length ? `<span class="hbs-src">${srcIcons(src)}</span>` : ''}</span>` + (tot == null
            ? '<span class="na">not shared</span>'
            : `<b class="t">${big(tot)}</b>` + [0, 1, 2, 3].map(i => parts[i]
                ? `<span class="p"><i>${parts[i][0]}</i><b>${big(parts[i][1])}</b></span>` : '<span class="p e"></span>').join('')) + '</div>';
        return '<div class="hbs-ms">' +
            row('💪', 'Battle', st.bs ? st.bs.tot : null, st.bs ? [['STR', st.bs.str], ['DEF', st.bs.def], ['SPD', st.bs.spd], ['DEX', st.bs.dex]] : [], st.via && st.via.bs) +
            row('🧰', 'Work', st.ws ? st.ws.tot : null, st.ws ? [['MAN', st.ws.man], ['INT', st.ws.int], ['END', st.ws.end]] : [], st.via && st.via.ws) + '</div>';
    }
    function membersBind() {
        if (profileId) { profileBind(profileId); return; }
        const f = bodyEl.querySelector('[data-mf]'), s = bodyEl.querySelector('[data-ms]');
        if (f) {
            let t = null;
            f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { memberFilter = f.value.trim().toLowerCase(); render().then(() => {
                const n = bodyEl.querySelector('[data-mf]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }); }, 250); });
        }
        if (s) s.addEventListener('change', () => { memberSort = s.value; render(); });
    }

    async function profileHtml(pid, own, H) {
        pid = Number(pid); H = H || {};
        const home = !!H.home, D0 = H.data || {}, E0 = x => x || {};
        const [N, W, C, O, PO, SH] = home ? [await names(), E0(D0.W), E0(D0.C), E0(D0.O), E0(D0.PO), D0.SH || null]
            : await Promise.all([names(), readFile('m', 'db/wars.json'), readFile('m', 'db/chains.json'),
            readFile('m', 'db/crimes.json'), readFile('m', 'db/payouts.json'), readOpt('m', 'db/optin_shared.json')]);
        const m = N.byId[pid];
        if (!m) return '<div class="hbs-empty">That member isn\'t on the Hub.</div>';
        let pv = null, P = null;
        if (home) pv = H.mine || null;
        else if (own) { try { pv = await hub('mine'); } catch (e) { pv = null; } }
        else if (me.leader) { P = await readOpt('l', 'db/private.json'); pv = P && P.members ? P.members[pid] || {} : null; }
        const t = m.t || {}, cur = N.list.filter(x => x.current);
        const avg = f => { const v = cur.map(f).filter(x => x != null && Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
        const hpw = x => x.t && x.t.wars ? x.t.war_hits / x.t.wars : null, hpc = x => x.t && x.t.chains ? x.t.chain_hits / x.t.chains : null;
        const myW = hpw(m), myC = hpc(m), aW = avg(hpw), aC = avg(hpc);
        let out = `${own ? '' : '<div class="hbs-bar" style="padding:7px 0 0"><button type="button" class="hbs-btn hbs-ghost" data-back>← ' + (profileBack && tabOk(profileBack) ? 'Back' : 'Members') + '</button></div>'}
            <div class="hbs-card hbs-gold"><div class="hbs-r1"><span class="hbs-name">${esc(m.name)} <span style="opacity:.5;font-weight:normal">[${pid}]</span></span>
            <span class="hbs-chip">${esc(m.position || (m.current ? '' : 'Former member'))}</span></div>
            <div class="hbs-sub">${[m.level != null ? 'Level ' + m.level : '', m.days != null ? m.days + ' days in the faction' : '', m.last_action ? 'active ' + ago(m.last_action) : ''].filter(Boolean).join(' · ')}</div>
            <div class="hbs-actions"><a class="hbs-btn hbs-ghost" href="https://www.torn.com/profiles.php?XID=${pid}">Torn profile</a>
            <a class="hbs-btn hbs-ghost" href="${HUB_BASE}/m/member.html?id=${pid}" target="_blank" rel="noopener">Hub profile</a>
            ${own ? `<a class="hbs-btn hbs-ghost" href="${HUB_BASE}/m/my-data.html" target="_blank" rel="noopener">My data & sharing</a>` : ''}</div></div>`
            + (H.afterHead || '');
        const part = (key, title, meta, body) => home && CMP() ? cFold('hp' + key, title.split(' ')[0], title.replace(/^\S+\s/, ''), meta, body, false)
            : sec(title) + body;
        const capN = home ? 5 : 10;
        const moreBtn = (n, list, unit) => home && n > capN ? `<div class="hbs-homemore"><span>${capN} of ${int(n)} ${unit}</span>
            <button type="button" class="hbs-btn hbs-ghost hbs-mini" data-histgo="${list}">Show more</button></div>` : '';
        out += part('totals', '📊 Totals', `<small>${int(t.war_hits)} war hits · ${int(t.chain_hits)} chain hits</small>`, tiles([[int(t.war_hits), 'War hits', `${int(t.wars)} wars`], [myW == null ? '-' : myW.toFixed(1), 'Hits / war', vsAvg(myW, aW)],
            [int(t.chain_hits), 'Chain hits', `${int(t.chains)} chains`], [myC == null ? '-' : myC.toFixed(1), 'Hits / chain', vsAvg(myC, aC)],
            [int(t.rets), 'Retaliations'], [`${int(t.crimes_ok)}/${int(t.crimes)}`, 'OCs passed'], [shortMoney(t.crime_money), 'OC earnings'],
            [shortMoney(t.paid), 'War payouts', `${int(t.payouts)} paid`]]));
        const R = pv && pv.reliability;
        if (R) {
            const WT = (P && P.weights) || pv.weights || { war: 55, chains: 25, activity: 20 }, D = R.detail || {};
            const pt = (k, mx) => R.parts && R.parts[k] != null ? `${R.parts[k]} / ${mx}` : 'not enough data';
            const G = R.score == null ? null : relG(R.score);
            out += part('rel', '🛡 Reliability', `<small>${G ? G[0] + ' · ' + R.score + ' / 100' : 'not enough data'}</small>`, `<div class="hbs-card" style="border-left-color:${G ? G[1] : '#33373f'}"><div class="hbs-r1">
                <span class="hbs-name" style="color:${G ? G[1] : '#9aa0a8'};font-size:15px">${G ? G[0] + ' · ' + R.score + ' / 100' : 'Not enough data yet'}</span>
                ${R.trend30 != null && Math.abs(R.trend30) >= 5 ? `<span class="hbs-chip" style="color:${R.trend30 > 0 ? '#8ee6ae' : '#FF7676'}">${R.trend30 > 0 ? '▲ +' : '▼ '}${R.trend30} · 30 d</span>` : ''}</div>
                ${(() => {
                    const RU = Object.assign({ min_chain_hits: 5, chain_min: 1000, recent_days: 90, oc_min_h: 6 }, (P && P.rules) || pv.rules || {});
                    const rc = a => a && a[1] ? ` · ${a[0]}/${a[1]} recent ×2` : '';
                    const B = R.bonus || {}, PN = R.penalty || {}, T = R.tips || [];
                    let h = kv([[`War (${MIN_HITS}+ hits in ${D.wars_hit || 0}/${D.wars_in || 0}${rc(D.wars_recent)})`, pt('war', WT.war)],
                        [`Large chains ${int(RU.chain_min)}+ (${RU.min_chain_hits}+ hits in ${D.chains_hit || 0}/${D.chains_elig || 0}${rc(D.chains_recent)})`, pt('chains', WT.chains)],
                        [`Activity (idle ${D.idle_days != null ? D.idle_days : '-'} d)`, pt('activity', WT.activity)]]);
                    if (R.score != null && R.base != null) h += '<div style="border-top:1px solid var(--edge2);margin-top:5px;padding-top:4px">' + kv([['Base score', String(Math.round(R.base))],
                        [`⛓ Chain Watch shifts kept (${B.chains || 0})`, B.cw ? `<span class="hbs-good">+${B.cw}</span>` : '0'],
                        [`🕵 OC delays over ${RU.oc_min_h} h${(PN.delays || []).length ? ' (' + PN.delays.map(d => esc(d.name) + ' ' + d.hours + ' h').join(', ') + ')' : ''}`, PN.oc ? `<span class="hbs-bad">−${PN.oc}</span>` : '0'],
                        [`🎯 Farmed in wars${(PN.farmed || []).length ? ' (' + PN.farmed.map(f => 'vs ' + esc(f.opponent || '?') + ': ' + f.hits + ' hits, hit ' + f.hit_by + '×').join(', ') + ')' : ''}`, PN.farm ? `<span class="hbs-bad">−${PN.farm}</span>` : '0'],
                        ['Score', String(R.score)]]) + '</div>';
                    if (T.length) h += `<div class="hbs-sec" style="margin-top:8px">How to raise ${own ? 'your' : 'their'} grade${R.next ? ` · ${esc(R.next[0])} at ${R.next[1]}` : ''}</div>`
                        + T.map(t => `<div class="hbs-li"><span>${esc(t.t)}</span>${t.pts ? `<b class="hbs-good">≈ +${t.pts}</b>` : ''}</div>`).join('');
                    return h + `<div class="hbs-hint">Last ${RU.recent_days} days count double · war credit: full at ${MIN_HITS} hits or half the war's average · bonus up to +${RU.cw_bonus_max || 10} · OC penalty up to −${RU.oc_pen_max || 10} · farmed penalty up to −${RU.farm_pen_max || 15} · war-time delays never count</div>`;
                })()}
                <div class="hbs-actions">${R.receipt ? `<button type="button" class="hbs-btn" data-rc="${pid}">🧾 Performance receipt</button>` : ''}
                ${me.leader && !own ? `<button type="button" class="hbs-btn hbs-ghost" data-lv="${pid}">🗓 Excused leave</button>` : ''}</div>
                <div data-rcbox="${pid}"></div><div data-lvbox="${pid}"></div></div>`);
        }
        const op = (pv && pv.optin) || (SH && SH.members && SH.members[pid]) || null;
        if (op && ((op.bs && op.bs.s && op.bs.s.length) || (op.ws && op.ws.s && op.ws.s.length))) {
            let bw = '';
            if (op.bs && op.bs.s.length) { const l = op.bs.s[op.bs.s.length - 1], tot = r => r[1] + r[2] + r[3] + r[4];
                bw += tiles([[big(tot(l)), 'Battle total', gainTxt(op.bs.s, 30, tot)], [big(l[1]), 'Strength'], [big(l[2]), 'Defense'], [big(l[3]), 'Speed'], [big(l[4]), 'Dexterity']]); }
            if (op.ws && op.ws.s.length) { const l = op.ws.s[op.ws.s.length - 1], wt = r => r[1] + r[2] + r[3];
                bw += tiles([[big(wt(l)), 'Work total', gainTxt(op.ws.s, 30, wt)], [big(l[1]), 'Manual labor'], [big(l[2]), 'Intelligence'], [big(l[3]), 'Endurance']]); }
            out += part('bs', '💪 Battle and work stats', '<small>shared stats</small>', bw + `<div class="hbs-hint">Shared ${own ? 'by you' : 'with ' + ((op.bs || op.ws || {}).share === 'faction' ? 'the faction' : 'leaders')}${own ? ' - change it on My data & sharing' : ''}.</div>`);
        }
        const via = pv && pv.optin && pv.optin.via;
        if (via && Object.values(via).some(v => v && v.length)) {
            const K2 = [['bs', '💪 Battle stats'], ['ws', '🧰 Work stats'], ['oc', '🕵️ OC pass rates'], ['cw', '⛓️ Chain timer']];
            out += part('via', '🔗 How ' + (own ? 'you share' : 'they share'), '', K2.filter(([k]) => (via[k] || []).length)
                .map(([k, l]) => `<div class="hbs-li"><span>${l}</span><b style="font-weight:normal">${srcNames(via[k])}</b></div>`).join(''));
        }
        const gm = m.gym_month || {}, ga = m.gym || {}, gsum = o => GS.reduce((a, [k]) => a + num(o[k]), 0);
        if (gsum(ga) || gsum(gm)) out += part('gym', '🏋 Gym energy', `<small>${big(gsum(gm))} this month</small>`, tiles([[big(gsum(gm)), 'This month'], [big(gsum(ga)), 'Since joining']]
            .concat(GS.map(([k, l]) => [big(num(gm[k])), l, 'this month']))));
        const pays = (PO.payouts || []).map(p => { const x = (p.m || []).find(r => r[0] === pid); return x && x[1] ? [p, x] : null; }).filter(Boolean).reverse().slice(0, 10);
        if (pays.length) out += part('pay', '💰 War payouts', `<small>last ${money(pays[0][1][1])}</small>`, pays.map(([p, x]) => `<div class="hbs-li"><span>${fmtD(p.end)} vs ${esc(p.opponent || '?')} · ${x[2]} hits</span><b>${money(x[1])}</b></div>`).join(''));
        const wAll = (W.wars || []).map(w => { const x = (w.m || []).find(r => r[0] === pid); return x ? [w, x] : null; }).filter(Boolean).reverse(), wl = wAll.slice(0, capN);
        const ev = (title, when, stats, low) => `<div class="hbs-ev${low ? ' low' : ''}"><div class="t"><b>${title}</b><span>${when}</span></div>
            <div class="s">${stats.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div></div>`;
        if (wl.length) out += part('wars', home ? '⚔ Wars' : '⚔ Wars (last 10)', `<small>vs ${esc(wl[0][0].opponent || '?')} · ${wl[0][1][1]} hits</small>`, wl.map(([w, x]) => ev('vs ' + esc(w.opponent || '?'), fmtD(w.end),
            [[x[1], 'Hits'], [int(x[2]), 'Respect'], [x[3], 'Assists'], [x[5], 'Outside']], x[1] < MIN_HITS)).join('')
            + `<div class="hbs-hint">Red = under ${MIN_HITS} war hits.</div>` + moreBtn(wAll.length, 'wars', 'wars'));
        const cAll = (C.chains || []).map(c => { const x = (c.m || []).find(r => r[0] === pid); return x ? [c, x] : null; }).filter(Boolean).reverse(), cl = cAll.slice(0, capN);
        if (cl.length) out += part('chains', home ? '⛓ Chains' : '⛓ Chains (last 10)', `<small>${int(cl[0][0].length)} hits · yours ${int(cl[0][1][1])}</small>`, cl.map(([c, x]) => ev(int(c.length) + '-hit chain', fmtD(c.end),
            [[x[1], 'Hits'], [int(x[2]), 'Respect'], [x[3], 'Retals'], [c.length ? (100 * x[1] / c.length).toFixed(1) + '%' : '-', 'Of chain']])).join('')
            + moreBtn(cAll.length, 'chains', 'chains'));
        const oAll = (O.crimes || []).filter(c => (c.m || []).includes(pid)).reverse(), ol = oAll.slice(0, capN);
        if (ol.length) out += part('ocs', home ? '🕵 Organized crimes' : '🕵 Organized crimes (last 10)', `<small>${esc(ol[0].name || '?')} · ${esc(ol[0].status || '')}</small>`, ol.map(c => `<div class="hbs-li"><span>${fmtD(c.t)} · ${esc(c.name || '?')}</span>
            <b class="${String(c.status).toLowerCase() === 'successful' ? 'hbs-good' : 'hbs-bad'}">${esc(c.status || '')}${c.share ? ' · ' + shortMoney(c.share) : ''}</b></div>`).join('')
            + moreBtn(oAll.length, 'ocs', 'crimes'));
        if (me.leader && !own) {
            const A = await readOpt('l', 'db/armory.json'), r = A && A.members && A.members[pid] ? A.members[pid].r || [] : [];
            if (r.length) out += sec('🗄 Armory - latest') + r.slice(0, 8).map(([tm, it, cnt, kind]) =>
                `<div class="hbs-li"><span>${fmtDT(tm)} · ${esc((A.items || [])[it] || it)}${kind === 'r' ? ' · points refill' : ''}</span><b>×${cnt}</b></div>`).join('');
        }
        return out;
    }
    const gainTxt = (s, days, f) => {
        if (!s || s.length < 2) return '';
        const last = s[s.length - 1], want = new Date(Date.parse(last[0]) - days * 864e5).toISOString().slice(0, 10);
        const base = s.filter(x => x[0] <= want).pop() || s[0];
        return base === last ? '' : `<span class="hbs-up">+${big(f(last) - f(base))} / ${days} d</span>`;
    };
    function profileBind() {
        const b = bodyEl.querySelector('[data-back]'); if (b) b.onclick = closeProfile;
    }

    async function showReceipt(pid) {
        const box = bodyEl.querySelector(`[data-rcbox="${pid}"]`);
        if (!box) return;
        if (box.innerHTML) { box.innerHTML = ''; return; }
        const N = await names(), own = pid === me.id && tab === 'home';
        let pv, WT, RU;
        if (own) { const x = await hub('mine'); pv = x; WT = x.weights; RU = x.rules; }
        else { const P = await readFile('l', 'db/private.json'); pv = (P.members || {})[pid] || {}; WT = P.weights; RU = P.rules; }
        WT = WT || { war: 55, chains: 25, activity: 20 }; RU = Object.assign({ min_hits: 10, min_chain_hits: 5, min_wars: 3, min_chains: 2, chain_min: 1000 }, RU || {});
        const m = N.byId[pid] || { id: pid, name: String(pid) }, R = pv.reliability;
        if (!R || !R.receipt) { box.innerHTML = '<div class="hbs-msg">No receipt data yet.</div>'; return; }
        const cv = drawReceipt(m, R, WT, RU);
        box.innerHTML = '';
        box.appendChild(cv);
        const subject = 'Faction Performance ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
        const acts = el('div', 'hbs-actions');
        acts.innerHTML = (me.leader && !own ? `<button type="button" class="hbs-btn" data-a="msg">✉ Create Message</button>` : '') +
            `<button type="button" class="hbs-btn hbs-ghost" data-a="copy">📋 Copy image</button>
            <button type="button" class="hbs-btn hbs-ghost" data-a="dl">⬇ Download PNG</button>` +
            (me.leader && !own ? `<button type="button" class="hbs-btn hbs-ghost" data-a="subj">📋 Copy subject</button>` : '');
        box.appendChild(acts);
        const msg = el('div', 'hbs-msg', me.leader && !own ? 'Subject: ' + subject : ''); box.appendChild(msg);
        const pngP = () => new Promise(ok => cv.toBlob(ok, 'image/png'));
        const copyImg = () => {
            if (!navigator.clipboard || !window.ClipboardItem) return Promise.reject(new Error("Copying images isn't supported here - use Download PNG and attach it."));
            return navigator.clipboard.write([new ClipboardItem({ 'image/png': pngP() })]).catch(() => { throw new Error("Couldn't copy the image - use Download PNG."); });
        };
        const compose = `https://www.torn.com/messages.php#/p=compose&XID=${encodeURIComponent(pid)}`;
        const on = (a, f) => { const b = acts.querySelector(`[data-a="${a}"]`); if (b) b.onclick = f; };
        on('msg', () => {
            const cp = copyImg();
            window.open(compose, '_blank');
            cp.then(() => { msg.innerHTML = `Image copied ✓ - set the subject to <b>${esc(subject)}</b> (Copy subject) and paste the image into the message to <b>${esc(m.name)}</b>.`; },
                e => { msg.textContent = e.message + " Torn's message page was opened."; });
        });
        on('copy', () => copyImg().then(() => { msg.textContent = 'Image copied ✓'; }, e => { msg.textContent = e.message; }));
        on('dl', () => download(`receipt-${pid}-${new Date().toISOString().slice(0, 10)}.png`, cv.toDataURL('image/png')));
        on('subj', () => copyText(subject).then(ok => { msg.textContent = ok ? 'Subject copied ✓' : 'Subject: ' + subject; }));
    }

    async function showLeave(pid, note) {
        const box = bodyEl.querySelector(`[data-lvbox="${pid}"]`);
        if (!box) return;
        if (box.innerHTML && note == null) { box.innerHTML = ''; return; }
        box.innerHTML = '<div class="hbs-msg">Loading…</div>';
        try {
            const list = ((await readConfig()).leave || {})[String(pid)] || [];
            box.innerHTML = `<div class="hbs-sec">🗓 Excused leave</div>
                <div class="hbs-hint">Wars and large chains during these dates don't count for them. Dates are TCT (UTC), whole days.</div>
                ${list.length ? list.map((x, k) => `<div class="hbs-li"><span>${fmtD(x.from)} – ${fmtD(x.to)}${x.note ? ' · ' + esc(x.note) : ''}${x.by ? ' · ' + esc(x.by) : ''}</span>
                    <button type="button" class="hbs-btn hbs-ghost" data-lvdel="${pid}" data-k="${k}">Remove</button></div>`).join('') : '<div class="hbs-hint">No excused leave.</div>'}
                <div class="hbs-lvadd"><label>From<input class="hbs-input" type="date" data-lvf></label><label>To<input class="hbs-input" type="date" data-lvt></label></div>
                <input class="hbs-input" data-lvn maxlength="80" placeholder="Note (optional)" style="width:100%;margin-top:5px">
                <div class="hbs-actions"><button type="button" class="hbs-btn" data-lvadd="${pid}">Add leave</button></div>
                <div class="hbs-msg" data-lvmsg>${note || ''}</div>`;
            box._list = list;
        } catch (e) { box.innerHTML = `<div class="hbs-msg">${esc(e.message)}</div>`; }
    }

    // [HB Suite] leader action — excused leave add / remove (config "leave"), same as the Hub profile's editor.
    async function saveLeave(pid, mutate, what) {
        const box = bodyEl.querySelector(`[data-lvbox="${pid}"]`), msgEl = box && box.querySelector('[data-lvmsg]');
        if (msgEl) msgEl.textContent = 'Saving…';
        try {
            const N = await names(), m = N.byId[pid] || {};
            await editConfig(c => { c.leave = c.leave || {}; mutate(c.leave); if (!(c.leave[pid] || []).length) delete c.leave[pid]; },
                             `Excused leave: ${m.name || pid} [${pid}] ${what} (Hub script)`);
            await showLeave(pid, 'Saved ✓ - reliability and the receipt update in a few minutes.');
        } catch (e) { if (msgEl) msgEl.textContent = e.message; }
    }

    const WT_SLOTS = 10, WT_SLOTS_C = 6;
    const wt = { fid: 0, mem: null, memAt: 0, busy: false, err: '', ffBusy: false, ffErr: '', mineBusy: false, mineAt: 0, mineErr: '' };
    const warRange = () => { const r = store.get(K.warRange, null) || {}; let lo = Number(r.lo), hi = Number(r.hi);
        if (!(lo >= 1)) lo = 2; if (!(hi >= lo)) hi = Math.max(lo, 2.5); return { lo, hi }; };
    const warNow = () => { const w = (nowData && nowData.war) || (store.get(K.annCache, null) || {}).war || null; return w && num(w.opponent_id) ? w : null; };
    const warVisible = () => tab === 'wars' && !collapsed && !showSettings && document.visibilityState === 'visible';
    function warHttp(url) {
        return new Promise((res, rej) => { try {
            if (typeof PDA_httpGet === 'function') { Promise.resolve(PDA_httpGet(url)).then(r => res((r && (r.responseText || r.response || r.body)) || ''), rej); return; }
            GM_xmlhttpRequest({ method: 'GET', url, timeout: 15000, onload: r => res(r.responseText), onerror: () => rej(new Error('no answer')), ontimeout: () => rej(new Error('timed out')) });
        } catch (e) { rej(e); } });
    }
    async function warLoad() {
        const W = warNow(); if (!W || !warVisible() || wt.busy) return;
        const fid = num(W.opponent_id);
        if (wt.fid !== fid) { wt.fid = fid; wt.mem = null; wt.memAt = 0; }
        if (!ffKey()) { warMine(); return; }
        if (Date.now() - wt.memAt < 30000) return;
        wt.busy = true; wt.memAt = Date.now();
        try { wt.mem = await warRosterRead(fid); wt.err = ''; }
        catch (e) { wt.err = e.message || 'Could not read the enemy faction.'; }
        wt.busy = false;
        warFF(); warMine();
        if (warVisible() && !cwBusy()) render(true);
    }
    async function warRosterRead(fid) {
        let r = null, mem;
        // [HB Suite] Hub API — op "war_feed" get: the enemy faction list other Suites (or the Hub) already read (no Torn call)
        try { r = await hub('war_feed', { do: 'get', fid }); } catch (e) { r = null; }
        if (r && r.members && !r.read) mem = r.members;
        else {
            // [HB Suite] Torn API — War tab / war list Last action: the enemy faction's members + status (your key; only
            const d = await tornGet(`https://api.torn.com/faction/${fid}?selections=basic`);
            mem = Object.entries((d && d.members) || {}).map(([pid, m]) => ({ pid: num(pid), name: m.name || '#' + pid, level: num(m.level),
                state: String((m.status || {}).state || ''), until: num((m.status || {}).until), la: String((m.last_action || {}).status || ''), lt: num((m.last_action || {}).timestamp),
                desc: String((m.status || {}).description || '').slice(0, 60) }));
            // [HB Suite] Hub API — op "war_feed" put: that list, for every other Suite (names, levels, status - no key)
            if (r && r.read && mem.length) hub('war_feed', { do: 'put', fid, members: mem }).catch(() => {});
        }
        if (mem && mem.length) { const m = {}; mem.forEach(x => { m[num(x.pid)] = { lt: num(x.lt), la: String(x.la || ''), state: String(x.state || ''), until: num(x.until),
                desc: String(x.desc || ''), dep: num(x.dep), pt: String(x.pt || '') }; });
            laF.fid = fid; laF.m = m; laF.at = Date.now(); }
        if (r && r.ours && Array.isArray(r.ours.members)) { const o = {}; r.ours.members.forEach(x => { o[num(x.pid)] = { state: String(x.state || ''), until: num(x.until),
                desc: String(x.desc || ''), dep: num(x.dep), pt: String(x.pt || '') }; }); laF.o = o; laF.oAt = num(r.ours.at) || Date.now(); }
        return mem;
    }
    const laF = { fid: 0, m: {}, at: 0, busy: false };
    async function laFeed() {
        const W = warNow(); if (!W || laF.busy || !me || !getKey()) return;
        if (document.visibilityState !== 'visible' || !/factions\.php/.test(location.href)) return;
        const fid = num(W.opponent_id); if (!fid) return;
        if (laF.fid === fid && Date.now() - laF.at < 30000) return;
        if (laF.fid === fid && stLiveNow()) return;
        laF.busy = true; laF.at = Date.now();
        try { const mem = await warRosterRead(fid);
            if (mem && mem.length) { if (wt.fid !== fid) wt.fid = fid; wt.mem = mem; wt.memAt = Date.now(); warFF(); } }
        catch (e) {   }
        laF.busy = false;
    }
    function laMap() { laFeed(); const W = warNow(); return W && num(W.opponent_id) === laF.fid ? laF.m : {}; }
    function ourStMap() { laFeed(); return laF.o && (stLiveNow() || Date.now() - num(laF.oAt) < 180e3) ? laF.o : {}; }
    const stLiveNow = () => { try { return !!(HBC && HBC.stLive && HBC.stLive()); } catch (e) { return false; } };
    function stPush(fid, en, ours, full) {
        const row = x => ({ lt: num(x.lt), la: String(x.la || ''), state: String(x.state || ''), until: num(x.until), desc: String(x.desc || ''), dep: num(x.dep), pt: String(x.pt || ''), sp: String(x.sp || '') });
        fid = num(fid);
        if (fid && (full || laF.fid !== fid)) { laF.m = {}; laF.fid = fid; }
        Object.entries(en || {}).forEach(([id, x]) => { laF.m[num(id)] = row(x); });
        if (full) laF.o = {}; laF.o = laF.o || {};
        Object.entries(ours || {}).forEach(([id, x]) => { laF.o[num(id)] = row(x); });
        laF.at = laF.oAt = laF.push = Date.now();
    }
    const wfB = { at: 0, d: null, busy: false };
    async function warFfHub() {
        const W = warNow(); if (!W || wfB.busy || !me || !getKey() || document.visibilityState !== 'visible') return;
        if (!/factions\.php/.test(location.href) && !warVisible()) return;
        if (Date.now() - wfB.at < (wfB.d ? 10 * 60e3 : 2 * 60e3)) return;
        wfB.busy = true; wfB.at = Date.now();
        // [HB Suite] Hub API — op "war_ff": the Hub's FFScouter estimates of the enemy + the FF each gives you (no Torn / FFScouter call)
        try { const r = await hub('war_ff'); if (r && r.ok) wfB.d = r; } catch (e) {   }
        wfB.busy = false;
    }
    const ofx = { busy: false, tried: 0 };
    async function ourFfLoad(ids) {
        const key = ffKey(); if (!key || ofx.busy) return;
        ofx.busy = true; ofx.tried = Date.now();
        try {
            const C = store.get(K.ourFF, null) || {}, m = Object.assign({}, C.m || {}), at = Date.now();
            // [HB Suite] FFScouter API — war list: fair fight + estimate of OUR members (your FFScouter key, this device)
            const rows = JSON.parse(await warHttp(`https://ffscouter.com/api/v1/get-stats?key=${encodeURIComponent(key)}&targets=${ids.slice(0, 200).join(',')}`));
            if (Array.isArray(rows)) { rows.forEach(r => { if (r && r.player_id != null) m[r.player_id] = { ff: r.fair_fight != null ? Number(r.fair_fight) : null, est: r.bs_estimate_human || '' }; });
                ids.slice(0, 200).forEach(p => { if (!m[p]) m[p] = { ff: null, est: '' }; });
                store.set(K.ourFF, { at, m }); }
        } catch (e) {   }
        ofx.busy = false;
    }
    function ourFfMap(ids) {
        const C = store.get(K.ourFF, null) || {}, m = C.m || {};
        if (ffKey() && !ofx.busy && Array.isArray(ids) && ids.length && Date.now() - ofx.tried > 60e3
            && (Date.now() - num(C.at) > 24 * 3600e3 || ids.some(id => !m[id]))) ourFfLoad(ids);
        return m;
    }
    let ffmSig = '', ffmV = {};
    function ffMerged() {
        warFfHub();
        const W = warNow(), fid = W ? num(W.opponent_id) : 0;
        const C = store.get(K.warFF, null) || {}, A = num(C.fid) === fid ? C.m || {} : {}, B = wfB.d && !wfB.d.none && num(wfB.d.enemy_id) === fid ? wfB.d : null;
        const sig = `${fid}|${C.at || 0}|${Object.keys(A).length}|${B ? B.gen + ':' + wfB.at : 0}`;
        if (sig === ffmSig) return ffmV;
        const o = {};
        if (B) { Object.keys(B.est || {}).forEach(id => { o[id] = { ff: null, est: (B.est[id] || [])[0] || '', src: 'b' }; });
            Object.keys(B.ff || {}).forEach(id => { const v = Number(B.ff[id]); if (!isFinite(v)) return; o[id] = Object.assign(o[id] || { est: '' }, { ff: v, src: 'b' }); }); }
        Object.keys(A).forEach(id => { const a = A[id] || {}; const x = o[id] || { ff: null, est: '' };
            o[id] = { ff: a.ff != null ? Number(a.ff) : x.ff, est: a.est || x.est, src: a.ff != null ? 'a' : x.src || 'b' }; });
        ffmSig = sig; ffmV = o; return o;
    }
    async function warFF() {
        const key = ffKey(); if (!key || !wt.mem || !wt.mem.length || wt.ffBusy) return;
        const wst = num((warNow() || {}).start);
        let C = store.get(K.warFF, null) || {}; if (num(C.fid) !== wt.fid || num(C.war) !== wst) C = { fid: wt.fid, war: wst, at: 0, m: {} };
        const need = wt.mem.map(x => x.pid).filter(p => !C.m[p]);
        if (!need.length) return;
        wt.ffBusy = true;
        try {
            for (let i = 0; i < need.length; i += 200) {
                // [HB Suite] FFScouter API — War tab: fair fight + stat estimate for the enemy faction (your FFScouter key, this device)
                const rows = JSON.parse(await warHttp(`https://ffscouter.com/api/v1/get-stats?key=${encodeURIComponent(key)}&targets=${need.slice(i, i + 200).join(',')}`));
                if (!Array.isArray(rows)) throw new Error((rows && (rows.error || rows.message)) || 'FFScouter refused the request');
                rows.forEach(r => { if (r && r.player_id != null) C.m[r.player_id] = { ff: r.fair_fight != null ? Number(r.fair_fight) : null, est: r.bs_estimate_human || '' }; });
                need.slice(i, i + 200).forEach(p => { if (!C.m[p]) C.m[p] = { ff: null, est: '' }; });
            }
            C.at = Date.now(); store.set(K.warFF, C); wt.ffErr = '';
        } catch (e) { wt.ffErr = 'FFScouter: ' + (e.message || 'no answer'); }
        wt.ffBusy = false;
        if (warVisible() && !cwBusy()) render(true);
    }
    async function warMine() {
        const W = warNow(); if (!W || W.kind !== 'ongoing' || !num(W.start) || wt.mineBusy || Date.now() - wt.mineAt < 60000) return;
        const key = wt.fid + ':' + num(W.start);
        let M = store.get(K.warMine, null) || {}; if (M.key !== key) M = { key, hits: 0, resp: 0, last: num(W.start), ids: [] };
        wt.mineBusy = true; wt.mineAt = Date.now();
        try {
            const seen = new Set(M.ids || []), from0 = num(M.last);
            let from = from0, to = 0, maxTs = from0;
            for (let n = 0; n < 6; n++) {
                // [HB Suite] Torn API — War tab "Your war so far": your own attack log since the war began (War tab open, once a minute)
                const d = await tornGet(`https://api.torn.com/user/?selections=attacks&from=${from}${to ? '&to=' + to : ''}`);
                const L = Object.entries((d && d.attacks) || {}).map(([id, a]) => Object.assign({ id: String(id) }, a));
                let lo = Infinity, hi = 0;
                L.forEach(a => { const ts = num(a.timestamp_ended || a.timestamp_started); lo = Math.min(lo, ts); hi = Math.max(hi, ts);
                    if (seen.has(a.id)) return; seen.add(a.id);
                    if (num(a.attacker_id) === me.id && num(a.defender_faction) === wt.fid && num(a.respect_gain != null ? a.respect_gain : a.respect) > 0) { M.hits++; M.resp += num(a.respect_gain != null ? a.respect_gain : a.respect); } });
                maxTs = Math.max(maxTs, hi);
                if (L.length < 100) break;
                if (lo - from > Math.floor(Date.now() / 1000) - hi) to = lo; else from = hi;
            }
            M.last = maxTs; M.ids = [...seen].slice(-300); M.at = Date.now(); store.set(K.warMine, M); wt.mineErr = '';
        } catch (e) { wt.mineErr = e.message || 'Could not read your attacks.'; }
        wt.mineBusy = false;
        if (warVisible() && !cwBusy()) render(true);
    }
    setInterval(() => { if (warVisible()) warLoad(); }, 15000);
    const warStat = x => x.state === 'Okay' ? ['', 'Okay'] : x.state === 'Hospital' ? ['no', `Hosp <span data-until="${x.until}" data-zero="out">-</span>`]
        : x.state === 'Jail' ? ['no', `Jail <span data-until="${x.until}" data-zero="out">-</span>`] : ['aw', esc(x.state || '?')];
    const ffDiff = ff => ff == null || !isFinite(ff) ? null : ff < 2.5 ? ['e', 'Easy', 'Easy'] : ff < 3.5 ? ['m', 'Moderately difficult', 'Mod. difficult']
        : ff < 4.5 ? ['d', 'Difficult', 'Difficult'] : ['i', 'May be impossible', 'May be impossible'];
    const ffTag = (ff, short) => { const d = ffDiff(ff); return d ? `<span class="hbs-fd ${d[0]}">${short ? d[2] : d[1]}</span>` : ''; };
    const estNum = t => { const m = /([\d.,]+)\s*([kmbtq])?/i.exec(String(t || '')); if (!m) return 0;
        return (parseFloat(m[1].replace(/,/g, '')) || 0) * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12, q: 1e15 }[(m[2] || '').toLowerCase()] || 1); };
    const pr = { at: 0, d: null, busy: false };
    let prAll = false, prEdit = null, prDraft = '', prFocus = false;
    async function prLoad() {
        if (pr.busy || Date.now() - pr.at < 60000 || !warNow()) return;
        pr.busy = true; pr.at = Date.now();
        // [HB Suite] Hub API — op "war_prio" get: their hitters / chainers, who's hitting us, leaders' notes (no Torn call here)
        try { const r = await hub('war_prio', { do: 'get' }); const was = JSON.stringify(pr.d); pr.d = r;
            if (JSON.stringify(r) !== was && warVisible() && !cwBusy() && prEdit == null) render(true); } catch (e) {   }
        pr.busy = false;
    }
    function warPrioHtml(all) {
        prLoad();
        const P = pr.d; if (!P || P.none || !P.ok) return '';
        const H = new Set((P.hitters || []).map(Number)), CH = new Set((P.chainers || []).map(Number)), HIT = P.hitting || {}, NOTES = P.notes || {};
        const ests = all.map(x => estNum(x.est)).filter(v => v > 0).sort((a, b) => b - a);
        const cut = ests.length >= 5 ? ests[Math.max(0, Math.ceil(ests.length * 0.2) - 1)] : Infinity;
        const lead = !!(me && me.leader), atk = pid => `https://www.torn.com/page.php?sid=attack&user2ID=${pid}`, TO = termNow();
        const rows = all.map(x => { const tags = []; let sc = 0;
            if (HIT[x.pid]) { tags.push('<span class="fire">🔥 Hitting us</span>'); sc += 3; }
            if (H.has(x.pid)) { tags.push('<span>⚔ Hitter</span>'); sc += 3; }
            if (CH.has(x.pid)) { tags.push('<span>⛓ Chainer</span>'); sc += 2; }
            if (/^(online|idle)$/i.test(x.la || '')) { tags.push('<span>🟢 Online</span>'); sc += 1; }
            if (estNum(x.est) >= cut) { tags.push('<span>💪 Strong</span>'); sc += 1; }
            return Object.assign({ sc, tags }, x); }).filter(x => x.sc > 0 || NOTES[x.pid]);
        if (!rows.length) return '';
        const ok = rows.filter(x => x.state === 'Okay').sort((a, b) => b.sc - a.sc || num(HIT[b.pid]) - num(HIT[a.pid]) || String(a.name).localeCompare(String(b.name)));
        const off = rows.filter(x => x.state !== 'Okay').sort((a, b) => b.sc - a.sc || (a.until || 9e12) - (b.until || 9e12));
        const list = ok.concat(off), show = prAll ? list : list.slice(0, 5);
        const row = x => { const s = warStat(x), note = NOTES[x.pid], ed = lead && prEdit === x.pid;
            return `<div class="hbs-prow${x.state === 'Okay' ? '' : ' off'}"><div class="a"><a href="https://www.torn.com/profiles.php?XID=${x.pid}" class="n" title="Torn profile">${esc(x.name)}</a><span class="hbs-psc" title="Threat score">${x.sc}</span>
                ${lead ? `<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-prnote="${x.pid}" title="Note for every member">✎</button>` : ''}${termAllowed(x, TO) ? `<a class="hbs-btn${x.state === 'Okay' ? '' : ' hbs-ghost'}" href="${atk(x.pid)}" target="_blank" rel="noopener">Attack</a>` : '<span class="hbs-btn hbs-ghost hbs-nallow" title="Termed war: offline / idle targets only">Not allowed</span>'}</div>
                ${x.tags.length ? `<div class="hbs-ptags">${x.tags.join('')}</div>` : ''}
                <div class="hbs-pmeta"><span class="hbs-wst ${s[0]}">${s[1]}</span>${ffTag(x.ff)}${x.ff != null ? `<span>FF ${x.ff.toFixed(2)}</span>` : ''}${x.est ? `<span>est ${esc(x.est)}</span>` : ''}${x.la && !/^online$/i.test(x.la) ? `<span>${esc(x.la.toLowerCase())}</span>` : ''}</div>
                ${ed ? `<input type="text" class="hbs-input hbs-pin" data-prin maxlength="80" placeholder="Short note for every member" value="${esc(prDraft)}">
                        <div class="hbs-pact"><button type="button" class="hbs-btn hbs-ghost hbs-mini" data-prclear="${x.pid}">Clear</button><button type="button" class="hbs-btn hbs-mini" data-prsave="${x.pid}">Save note</button></div>
                        <div class="hbs-hint" style="text-align:left">Shared with every member through the Hub · cleared when the war ends.</div>`
                    : note ? `<div class="hbs-pnote">📌 ${esc(note)}</div>` : ''}</div>`; };
        return `<div class="hbs-card hbs-prio"><div class="hbs-r1"><span class="hbs-name">🚨 High priority</span><span class="hbs-chip">${list.length} · hittable first</span></div>
            ${show.map(row).join('')}
            ${list.length > 5 ? `<button type="button" class="hbs-btn hbs-ghost hbs-mini hbs-pall" data-prall>${prAll ? 'Show top 5 ▴' : `Show all ${list.length} ▾`}</button>` : ''}
            <div class="hbs-hint">🔥 Hitting us +3 · ⚔ Hitter +3 · ⛓ Chainer +2 · 🟢 Online +1 · 💪 Strong +1${P.on ? '' : ' · 🔥 starts when the war does'}</div></div>`;
    }
    function warTargetsHtml(compact) {
        const R = warRange(), key = ffKey(), C = store.get(K.warFF, null) || {}, FM = num(C.fid) === wt.fid ? C.m || {} : {};
        const rng = `FF ${R.lo.toFixed(1)} – ${R.hi.toFixed(1)}`;
        const inputs = `<div class="hbs-wrange"><span>Your FF range</span><input type="number" class="hbs-input" data-wrange="lo" min="1" max="10" step="0.1" value="${R.lo}"><span>to</span>
            <input type="number" class="hbs-input" data-wrange="hi" min="1" max="10" step="0.1" value="${R.hi}"></div>`;
        let head = `<div class="hbs-r1"><span class="hbs-name">🎯 Your targets</span>${compact ? `<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-cfold="warrange">${rng} ✎</button>` : `<span class="hbs-chip">${rng}</span>`}</div>`;
        if (!key) return `<div class="hbs-card">${head}<div class="hbs-hint">Add your <b>FFScouter key</b> in ⚙ Settings to see the enemy members in your fair-fight range - the hits that pay the most respect. The key stays on this device.</div></div>`;
        head += !compact || cfOpen('warrange') ? inputs : '';
        if (!wt.mem) return `<div class="hbs-card">${head}<div class="hbs-hint">${wt.err ? esc(wt.err) : 'Reading the enemy faction…'}</div></div>`;
        const PI = HBC && HBC.pageInfo ? HBC.pageInfo() : {};
        const all = wt.mem.map(x => { const y = Object.assign({ ff: (FM[x.pid] || {}).ff, est: (FM[x.pid] || {}).est || '' }, x), d = PI[x.pid];
            if (d) { if (d.st) { y.state = d.st; if (d.st === 'Hospital' && d.until) y.until = d.until; }
                if (d.on) { const la = d.on[0].toUpperCase() + d.on.slice(1); if (la !== String(y.la || '')) { y.la = la; if (d.on === 'online') y.lt = Math.floor(Date.now() / 1000); } }
                if (y.ff == null && d.ff != null) y.ff = d.ff;
                if (!y.est && d.estTxt) y.est = d.estTxt; }
            return y; });
        const inR = all.filter(x => x.ff != null && x.ff >= R.lo - 1e-9 && x.ff <= R.hi + 1e-9), noFF = all.filter(x => x.ff == null).length;
        const ok = inR.filter(x => x.state === 'Okay').sort((a, b) => b.ff - a.ff);
        const off = inR.filter(x => x.state !== 'Okay').sort((a, b) => (a.until || 9e12) - (b.until || 9e12) || b.ff - a.ff);
        const slots = compact ? WT_SLOTS_C : WT_SLOTS, show = ok.slice(0, slots).concat(off.slice(0, Math.max(0, slots - ok.length)));
        const atk = pid => `https://www.torn.com/page.php?sid=attack&user2ID=${pid}`;
        const TO = termNow();
        let list;
        if (!Object.keys(FM).length && wt.ffBusy) list = '<div class="hbs-hint">Asking FFScouter…</div>';
        else if (!show.length) list = `<div class="hbs-hint">Nobody in ${rng} right now. Widen your range to see more targets.</div>`;
        else if (compact) list = `<div class="hbs-wgrid">${show.map(x => { const s = warStat(x); const fd = ffDiff(x.ff);
            const la = String(x.la || '').toLowerCase(), lt = num(x.lt), lm = lt ? Math.max(0, Math.floor((Date.now() / 1000 - lt) / 60)) : null;
            const laTxt = la === 'online' ? 'now' : lm == null ? '' : lm < 60 ? lm + 'm' : lm < 2880 ? Math.round(lm / 60) + 'h' : Math.round(lm / 1440) + 'd';
            const top = `<span class="hbs-tr"><b>${esc(x.name)}</b>${laTxt ? `<em class="hbs-tla${la === 'online' ? ' on' : la === 'idle' ? ' idle' : ''}">${laTxt}</em>` : ''}</span>`;
            const est = x.est ? `<em class="hbs-test">${esc(String(x.est))}</em>` : '';
            if (!termAllowed(x, TO)) return `<div class="off nallow" data-tid="${x.pid}">${top}<span class="hbs-ts">FF ${x.ff.toFixed(2)} · <i>Not allowed</i>${est}</span>${ffTag(x.ff, true)}</div>`;
            return `<a class="${x.state === 'Okay' ? 'ok' : 'off'}${fd ? ' fd-' + fd[0] : ''}" data-href="${atk(x.pid)}" role="link" tabindex="0">${top}<span class="hbs-ts">FF ${x.ff.toFixed(2)} · <i>${s[1]}</i>${est}</span>${ffTag(x.ff, true)}</a>`; }).join('')}</div>`;
        else list = show.map(x => { const s = warStat(x); return `<div class="hbs-wrow${x.state === 'Okay' ? '' : ' off'}" data-tid="${x.pid}"><span class="n"><a href="https://www.torn.com/profiles.php?XID=${x.pid}" title="Torn profile">${esc(x.name)}</a>
            <small>Lvl ${x.level}${x.est ? ' · est ' + esc(x.est) : ''}${x.la ? ' · ' + esc(x.la.toLowerCase()) : ''}</small>${ffTag(x.ff)}</span>
            <span class="hbs-ff hbs-ffm">FF ${x.ff.toFixed(2)}</span><span class="hbs-wst ${s[0]}">${s[1]}</span>${termAllowed(x, TO) ? `<a class="hbs-btn${x.state === 'Okay' ? '' : ' hbs-ghost'}" href="${atk(x.pid)}" target="_blank" rel="noopener">Attack</a>` : '<span class="hbs-btn hbs-ghost hbs-nallow" title="Termed war: offline / idle targets only">Not allowed</span>'}</div>`; }).join('');
        return `${TO ? '' : warPrioHtml(all)}<div class="hbs-card">${head}${list}
            ${wt.ffErr ? `<div class="hbs-msg">${esc(wt.ffErr)}</div>` : ''}${wt.err ? `<div class="hbs-msg">${esc(wt.err)}</div>` : ''}</div>`;
    }
    const TERM_ENDS = [['mon06', 1, 6], ['mon12', 1, 12], ['mon18', 1, 18], ['tue00', 2, 0], ['tue06', 2, 6]];
    const termTct = k => { const e = TERM_ENDS.find(x => x[0] === k) || TERM_ENDS[1]; return `${e[1] === 1 ? 'Mon' : 'Tue'} ${String(e[2]).padStart(2, '0')}:00 TCT`; };
    const tLoc = t => t ? new Date(t * 1000).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
    function termEndAt(k, start) {
        const e = TERM_ENDS.find(x => x[0] === k) || TERM_ENDS[1], base = num(start) || Math.floor(Date.now() / 1000), d = new Date(base * 1000);
        let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), e[2]) / 1000;
        for (let i = 0; i < 9 && (new Date(t * 1000).getUTCDay() !== e[1] || t <= base); i++) t += 86400;
        return t;
    }
    function warOrig(W) {
        const o = num(W && W.target_orig); if (o > 0) return o;
        const t = num(W && W.target), st = num(W && W.start); if (!t || !st) return t;
        const h = Math.floor((Date.now() / 1000 - st) / 3600);
        return h <= 24 ? t : Math.round(t / Math.max(0.01, 1 - 0.01 * (h - 24)));
    }
    const leadNeed = (orig, start, T) => Math.max(0, Math.ceil(orig * (1 - 0.01 * Math.max(0, Math.floor((T - start) / 3600) - 24))));
    function leadEnds(orig, start, lead, from) {
        if (!(orig > 0) || !start) return null;
        let T = start + Math.max(1, Math.ceil((Math.max(from, start) - start) / 3600)) * 3600;
        for (let i = 0; i < 200; i++, T += 3600) if (lead >= leadNeed(orig, start, T)) return T;
        return null;
    }
    function termState(W) {
        const T = W && W.termed; if (!T || !T.on) return null;
        const nowS = Date.now() / 1000, st = num(W.start), orig = warOrig(W), our = num(W.our), their = num(W.their);
        const win = T.outcome !== 'loss', loser = win ? their : our, lead = (win ? our : their) - loser, agreed = num(T.agreed);
        const endAt = termEndAt(T.endAt, st), needEnd = orig ? leadNeed(orig, st, endAt) : 0, needNow = orig && st ? leadNeed(orig, st, nowS) : 0;
        const o = { T, win, our, their, lead, orig, st, endAt, needEnd, needNow, agreed, decay: T.end !== 'finish', started: !!st && st <= nowS,
            reached: agreed > 0 && loser >= agreed };
        if (o.decay) {
            o.stopW = loser + needEnd;
            o.stop = win ? o.stopW : agreed;
            o.over = lead > needEnd && needEnd > 0;
            o.ends = o.over ? (leadEnds(orig, st, lead, nowS) || endAt) : endAt;
            o.halt = win ? our >= o.stopW && o.reached : o.reached;
        } else {
            o.stop = win ? null : agreed;
            o.halt = !win && o.reached;
            o.finishLeft = Math.max(0, needNow - lead);
        }
        o.toGo = o.stop != null ? Math.max(0, o.stop - our) : null;
        return o;
    }
    function termLine(o) {
        if (!o.started) return `Terms set · the war starts ${tLoc(o.st)}`;
        if (o.decay) {
            if (o.halt) return `Stop hitting · ends ${o.over ? '~' : ''}${tLoc(o.ends)}`;
            if (o.win && !o.reached) return o.toGo > 0 ? `Hit to ${int(o.stop)} · ${int(o.toGo)} to go` : `Hold · they're scoring to ${int(o.agreed)} (${int(o.agreed - o.their)} to go)`;
            return `Hit to ${int(o.stop)} · ${int(o.toGo)} to go`;
        }
        if (o.win) return o.reached ? `Finish it · ${int(o.finishLeft)} to go` : `They score to ${int(o.agreed)} · ${int(Math.max(0, o.agreed - o.their))} to go - then we finish it`;
        return o.halt ? 'Stop hitting · they finish the war' : `Hit to ${int(o.agreed)} · ${int(o.toGo)} to go`;
    }
    function termAllowed(x, o) {
        if (!o || !o.T.offOnly) return true;
        const la = String(x.la || '').toLowerCase();
        if (la === 'offline') return true;
        if (la === 'idle') return num(x.lt) > 0 && Date.now() / 1000 - num(x.lt) >= Math.max(1, num(o.T.idleMin) || 20) * 60;
        return false;
    }
    const termNow = () => { const W = warNow(); return W ? termState(W) : null; };
    function termCardHtml(o) {
        const T = o.T, terms = [];
        if (T.offOnly) terms.push(`🟢 Offline targets only <small>(idle ${int(T.idleMin || 20)}+ min counts as offline)</small>`);
        if (T.noTravel) terms.push('✈ No travelling');
        if (T.noHosp) terms.push('🏥 No self-hospitalizing');
        if (T.custom) terms.push('📝 ' + esc(T.custom));
        const side = o.win ? 'their' : 'our';
        const tl = o.decay
            ? tiles([[`${int(o.win ? o.their : o.our)}`, o.win ? 'Their score' : 'Our score', `agreed ${int(o.agreed)}`],
                     [int(o.win ? o.stop : o.stopW), o.win ? 'Our stop score' : 'Their stop score', `${side} score + ${int(o.needEnd)}`],
                     [tLoc(o.ends), o.over ? 'Ends (new)' : 'Ends', termTct(T.endAt)]])
            : tiles([[`${int(o.win ? o.their : o.our)}`, o.win ? 'Their score' : 'Our score', `agreed ${int(o.agreed)}`],
                     [int(o.needNow), 'Lead needed now', `lead ${o.lead >= 0 ? '+' : '−'}${int(Math.abs(o.lead))}`],
                     [o.win ? 'We finish' : 'They finish', 'How it ends', 'max score']]);
        return `<div class="hbs-card hbs-term${o.halt ? ' stop' : ''}"><div class="hbs-r1"><span class="hbs-name">⚖ Termed war</span><span class="hbs-chip hbs-tbadge ${o.win ? 'w' : 'l'}">${o.win ? 'Termed win' : 'Termed loss'}</span></div>
            <div class="hbs-tnow"><span>Right now</span><b>${esc(termLine(o))}</b></div>
            ${o.decay && o.over && o.started ? `<div class="hbs-tnote">ℹ ${o.win ? 'Our' : 'Their'} lead is ${int(o.lead - o.needEnd)} above the plan - the war now ends ~${tLoc(o.ends)} (was ${tLoc(o.endAt)}).</div>` : ''}
            ${tl}
            ${terms.length ? `<div class="hbs-sec2">Terms</div><div class="hbs-tterms">${terms.map(t => `<div>${t}</div>`).join('')}</div>` : ''}
            <div class="hbs-hint">Set by ${esc(String(T.by || '').replace(/\s*\[\d+\]$/, '') || 'leadership')}${T.at ? ' · ' + ago(Math.floor(T.at / 1000)) : ''} · warnings only - nothing is blocked.</div></div>`;
    }
    let termDraft = null, termDraftId = null, termMsg = '';
    function termSetHtml(W) {
        const cur = W.termed || null, key = `${num(W.id) || num(W.start)}:${cur ? cur.at : 0}`;
        if (!termDraft || termDraftId !== key) {
            termDraftId = key;
            termDraft = Object.assign({ on: false, outcome: 'win', agreed: 0, end: 'decay', endAt: 'mon12', offOnly: true, idleMin: 20, noTravel: true, noHosp: true, custom: '', strip: true }, cur || {});
        }
        const D = termDraft, orig = warOrig(W), st = num(W.start);
        const pct = orig && D.agreed ? Math.round(100 * D.agreed / orig) : null;
        const tog = (k, label, sub) => `<button type="button" class="hbs-tog${D[k] ? ' on' : ''}" data-tmt="${k}"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><i></i></button>`;
        let body = tog('on', '⚖ Termed war mode', 'a negotiated result - members see the terms, a strip and warnings');
        if (D.on) {
            body += `<div class="hbs-sec2">Outcome</div>` + chips('tmo', [['win', 'Termed win <small>(they stop)</small>'], ['loss', 'Termed loss <small>(we stop)</small>']], D.outcome)
                + `<div class="hbs-sec2">Agreed losing score</div>
                <div class="hbs-tmrow"><input type="number" class="hbs-input" data-tmi="agreed" min="0" step="1" value="${num(D.agreed) || ''}" placeholder="e.g. 3600">
                    ${[30, 35, 40].map(p => `<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-tmpct="${p}"${orig ? '' : ' disabled'}>${p}%</button>`).join('')}</div>
                <div class="hbs-hint" style="text-align:left" data-tmpctl>${orig ? `${pct != null ? `<b>${pct}%</b> of the required lead` : 'Required lead'} (${int(orig)})` : 'The required lead shows once Torn sets the target.'}</div>
                <div class="hbs-sec2">How it ends</div>` + chips('tme', [['decay', 'Let it decay'], ['finish', 'Finish it <small>(max score)</small>']], D.end)
                + (D.end === 'decay' ? `<div class="hbs-sec2">End time</div><select class="hbs-input hbs-tmsel" data-tmi="endAt">${TERM_ENDS.map(([k]) => { const t = termEndAt(k, st);
                    return `<option value="${k}"${D.endAt === k ? ' selected' : ''}>${termTct(k)} · ${tLoc(t)} your time${orig ? ' · lead ' + int(leadNeed(orig, st, t)) : ''}</option>`; }).join('')}</select>` : '')
                + `<div class="hbs-sec2">Terms</div>`
                + tog('offOnly', '🟢 Offline targets only', 'online / idle targets show "Not allowed"')
                + (D.offOnly ? `<div class="hbs-tmrow hbs-tmidle"><span>Idle counts as offline after</span><input type="number" class="hbs-input" data-tmi="idleMin" min="1" max="240" step="1" value="${num(D.idleMin) || 20}"><span>min</span></div>` : '')
                + tog('noTravel', '✈ No travelling', 'a warning on the travel page')
                + tog('noHosp', '🏥 No self-hospitalizing')
                + `<input type="text" class="hbs-input hbs-tmcus" data-tmi="custom" maxlength="120" placeholder="Custom term (optional)" value="${esc(D.custom || '')}">`
                + tog('strip', '📣 Strip on Torn pages', 'members can hide it - a new termed war shows it again');
        }
        body += `<div class="hbs-actions"><button type="button" class="hbs-btn" data-tmsave>${D.on ? 'Save terms' : cur ? 'Save (turn off)' : 'Save'}</button></div>${termMsg ? `<div class="hbs-msg">${esc(termMsg)}</div>` : ''}`;
        return cFold('termset', '⚖', 'Termed war · leaders', `<small>${cur ? (cur.outcome === 'loss' ? 'termed loss' : 'termed win') : 'off'}</small>`, body, false, !!cur);
    }
    function termBind() {
        bindChips('tmo', v => { if (termDraft) termDraft.outcome = v; });
        bindChips('tme', v => { if (termDraft) termDraft.end = v; });
        bodyEl.querySelectorAll('[data-tmt]').forEach(b => b.addEventListener('click', () => { if (!termDraft) return; termDraft[b.dataset.tmt] = !termDraft[b.dataset.tmt]; render(true); }));
        bodyEl.querySelectorAll('[data-tmi]').forEach(inp => {
            const k = inp.dataset.tmi, set = () => { if (!termDraft) return; termDraft[k] = k === 'custom' || k === 'endAt' ? inp.value : Math.max(0, Math.round(Number(inp.value) || 0));
                if (k === 'agreed') { const W = warNow(), o = W ? warOrig(W) : 0, l = bodyEl.querySelector('[data-tmpctl]');
                    if (l && o) l.innerHTML = `${termDraft.agreed ? `<b>${Math.round(100 * termDraft.agreed / o)}%</b> of the required lead` : 'Required lead'} (${int(o)})`; } };
            inp.addEventListener('input', set); inp.addEventListener('change', () => { set(); if (k === 'endAt') render(true); });
        });
        bodyEl.querySelectorAll('[data-tmpct]').forEach(b => b.addEventListener('click', () => { const W = warNow(), o = W ? warOrig(W) : 0; if (!o || !termDraft) return;
            termDraft.agreed = Math.round(o * Number(b.dataset.tmpct) / 100); render(true); }));
        const sv = bodyEl.querySelector('[data-tmsave]');
        if (sv) sv.addEventListener('click', async () => {
            if (!termDraft) return;
            if (termDraft.on && !(num(termDraft.agreed) > 0)) { termMsg = 'Set the agreed losing score first.'; render(true); return; }
            sv.disabled = true; termMsg = 'Saving…';
            try {
                // [HB Suite] Hub API — op "termed" set: the leaders' termed-war settings for this war (no key, no Torn call)
                const r = await hub('termed', { do: 'set', t: termDraft });
                if (!r || !r.ok) throw new Error((r && r.error) || 'Not saved.');
                if (nowData && nowData.war) { if (r.termed && r.termed.on) nowData.war.termed = r.termed; else delete nowData.war.termed; }
                termDraft = null; termMsg = 'Saved ✓ - every member sees it now.'; annSave();
            } catch (e) { termMsg = e.message || 'Not saved.'; }
            render(true);
        });
    }
    function warPace(W) {
        const nowS = Math.floor(Date.now() / 1000), key = String(num(W.id) || num(W.start));
        let P = store.get(K.warPace, null) || {}; if (P.key !== key) P = { key, s: [] };
        const last = P.s[P.s.length - 1];
        if (!last || nowS - last[0] >= 60) { P.s.push([nowS, num(W.our), num(W.their)]); P.s = P.s.slice(-90); store.set(K.warPace, P); }
        const lead = num(W.our) - num(W.their), old = P.s.find(x => nowS - x[0] <= 3600 && nowS - x[0] >= 600);
        if (!old) return { wait: true };
        const rate = (lead - (old[1] - old[2])) / (nowS - old[0]), orig = warOrig(W), st = num(W.start);
        if (!(orig > 0) || !st) return { wait: true };
        let T = st + Math.max(1, Math.ceil((nowS - st) / 3600)) * 3600;
        for (let i = 0; i < 200; i++, T += 3600) if (lead + rate * (T - nowS) >= leadNeed(orig, st, T)) return { T, h: Math.max(0, (T - nowS) / 3600) };
        return { none: true };
    }
    let warRulesOpen = false;
    function warRulesRow(W) {
        const TP = W.template && Array.isArray(W.template.info) ? W.template.info : [];
        if (!TP.length) return '';
        return `<div class="hbs-wrules" data-wrules><span>📜 <b>Rules</b> ${TP.map(r => esc(r.name)).join(' · ')}</span><i>${warRulesOpen ? '▴' : '▾'}</i></div>`
            + (warRulesOpen ? `<div class="hbs-card">${TP.map(r => `<div class="hbs-li" style="display:block"><b>${esc(r.name)}</b>${r.kind === 'mode' ? ' <span class="hbs-chip">mode</span>' : ''}
                <div class="hbs-hint" style="margin:2px 0 0;text-align:left">${r.description ? esc(r.description) : 'No description from Torn.'}</div></div>`).join('')}</div>` : '');
    }
    async function warNoneHtml() {
        const [WS, PO, N] = await Promise.all([readOpt('m', 'db/wars.json').catch(() => null), readOpt('m', 'db/payouts.json').catch(() => null), names()]);
        const wars = ((WS && WS.wars) || []).slice().sort((a, b) => num(a.end) - num(b.end)), lw = wars[wars.length - 1];
        const won = wars.filter(w => w.won === true).length, lost = wars.filter(w => w.won === false).length;
        let st = 0; for (let i = wars.length - 1; i >= 0 && wars[i].won === lw.won && wars[i].won != null; i--) st++;
        const R = nowData && nowData.ours, RN = ['', 'I', 'II', 'III', 'IV', 'V'];
        const tier = R && R.name ? (/\b(I|II|III|IV|V)$/.test(R.name) || !R.division ? R.name : `${R.name} ${RN[R.division] || R.division}`) : lw && lw.rank ? lw.rank : '-';
        let out = `<div class="hbs-card hbs-hero"><div class="hbs-r1"><span class="hbs-name">⚔ No war right now</span><span class="hbs-chip">${esc(tier)}</span></div>`
            + tiles([[esc(tier), 'Our tier', R && R.position ? `#${int(R.position)} in the division` : ''], [`${won}–${lost}`, 'W / L', `${wars.length} war${wars.length === 1 ? '' : 's'}`],
                     [lw && st ? `${lw.won ? 'W' : 'L'}${st}` : '-', 'Streak', lw ? (lw.won ? 'wins in a row' : 'losses in a row') : '']])
            + `<div class="hbs-hint">When a ranked war is matched, the countdown and the enemy show here.</div>`
            + (me.leader ? `<div class="hbs-actions"><a class="hbs-btn hbs-ghost" href="${HUB_BASE}/l/builder.html#Pre-War%20Notice" target="_blank" rel="noopener">📣 Pre-War Notice ↗</a></div>` : '') + '</div>';
        if (lw) {
            const M = (lw.m || []).slice().sort((a, b) => num(b[1]) - num(a[1])), x = M.find(r => num(r[0]) === me.id);
            const place = x ? M.filter(r => num(r[1]) > num(x[1])).length + 1 : null;
            const pay = ((PO && PO.payouts) || []).find(p => String(p.war) === String(lw.id)), myPay = pay ? (pay.m || []).find(r => num(r[0]) === me.id) : null;
            out += `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">Last war · vs ${esc(lw.opponent || '?')}</span><span class="hbs-chip ${lw.won ? 'hbs-good' : 'hbs-bad'}">${lw.won ? 'Won' : lw.won === false ? 'Lost' : 'Ended'}${lw.termed ? ' · termed' : ''}</span></div>
                <div class="hbs-sub">${lw.our != null ? `${int(lw.our)} – ${int(lw.their)} · ` : ''}${fmtD(lw.end)}${lw.rank ? ' · ' + esc(lw.rank) : ''}</div>`
                + tiles([[x ? int(x[1]) : '-', 'Your hits', place ? `#${place} of ${M.length}` : 'no hits'], [x ? num(x[2]).toFixed(1) : '-', 'Your respect'],
                         [myPay && num(myPay[1]) ? shortMoney(myPay[1]) : '-', 'Your payout', pay ? (myPay && num(myPay[1]) ? '<span class="hbs-good">paid</span>' : 'not in this payout') : lw.termed ? 'termed war' : '<span class="hbs-bad">not paid yet</span>'],
                         [pay ? shortMoney(pay.paid) : '-', 'Faction paid', pay ? `${(pay.m || []).filter(r => num(r[1])).length} members` : '']])
                + (M.length ? `<div class="hbs-sec2">Top hitters</div>` + M.slice(0, 3).map((r, i) => `<div class="hbs-li"><span>${i + 1}. ${num(r[0]) === me.id ? '<b>' : ''}${esc(nameOf(N, num(r[0])))}${num(r[0]) === me.id ? '</b>' : ''}</span><span>${int(r[1])} hits · ${num(r[2]).toFixed(1)}</span></div>`).join('') : '')
                + '</div>';
        }
        return out;
    }
    async function warTabHtml() {
        if (!nowData) { try { await refreshNow(true); } catch (e) {   } }
        const W = nowData && nowData.war;
        if (!W) return await warNoneHtml();
        warLoad();
        const on = W.kind === 'ongoing', lead = num(W.our) - num(W.their), st = num(W.start), TO = termState(W);
        const tb = TO ? `<span class="hbs-chip hbs-tbadge ${TO.win ? 'w' : 'l'}">${TO.win ? 'Termed win' : 'Termed loss'}</span>` : `<span class="hbs-chip">${on ? 'Live' : 'Matched'}</span>`;
        let out = '';
        if (!on) {
            scoutLoad();
            const D = sc.d && !sc.d.none ? sc.d : null, R = (D && D.record) || [], wins = R.filter(r => r.win).length;
            const C = store.get(K.warFF, null) || {}, FM = num(C.fid) === wt.fid ? C.m || {} : {};
            const est = wt.mem ? wt.mem.reduce((a, x) => a + estNum((FM[x.pid] || {}).est), 0) : 0;
            const onl = wt.mem ? wt.mem.filter(x => /^online$/i.test(x.la || '')).length : null;
            out += `<div class="hbs-card hbs-hero"><div class="hbs-r1"><span class="hbs-name">⚔ vs ${esc(W.opponent || '?')}</span>${tb}</div>
                <div class="hbs-wscore hbs-wcd"><span data-until="${st}" data-zero="now">-</span><small>until the war starts${st ? ' · ' + esc(ocWhen(st)) + ' your time' : ''}</small></div>`
                + tiles([[wt.mem ? int(wt.mem.length) : '…', 'Members', onl != null ? `${onl} online` : ''], [R[0] && R[0].rank ? esc(R[0].rank.after) : '-', 'Tier'],
                         [R.length ? `${wins}–${R.length - wins}` : '-', 'War record', R.length ? `last ${R.length}` : ''], [est ? shortNum(est) : '-', 'Est. stats', est ? 'FFScouter total' : '']]) + '</div>';
        } else {
            const tgt = num(W.target), pct = tgt ? Math.max(0, Math.min(100, Math.round(100 * Math.max(0, lead) / tgt))) : 0, P = warPace(W);
            const pace = P.wait ? 'Pace shows after 10 minutes of scores' : P.none ? 'Not closing at this pace' : `~${P.h < 1 ? '<1' : Math.round(P.h)}h at this pace · ends ~${esc(tLoc(P.T))}`;
            out += `<div class="hbs-card hbs-hero"><div class="hbs-r1"><span class="hbs-name">⚔ vs ${esc(W.opponent || '?')}</span>${tb}</div>
                <div class="hbs-wscore">${int(W.our)} – ${int(W.their)}<small>Lead <b class="${lead >= 0 ? 'up' : 'dn'}">${lead >= 0 ? '+' : '−'}${int(Math.abs(lead))}</b>${tgt ? ` · target ${int(tgt)}` : ''}${st ? ` · started ${ago(st)}` : ''}</small></div>
                ${tgt ? `<div class="hbs-wprog"><i style="width:${pct}%"></i></div><div class="hbs-wpace"><span>${pct}% of the target</span><span>${pace}</span></div>` : ''}</div>`;
        }
        if (TO) out += termCardHtml(TO);
        if (me.leader) out += termSetHtml(W);
        if (on) { const M = store.get(K.warMine, null) || {}, mine = M.key === num(W.opponent_id) + ':' + st ? M : null;
            out += mine ? tiles([[int(mine.hits), 'Your hits', mine.hits >= MIN_HITS ? `<span class="hbs-good">min ${MIN_HITS} met</span>` : `<span class="hbs-bad">${MIN_HITS - mine.hits} more to reach ${MIN_HITS}</span>`],
                                 [num(mine.resp).toFixed(1), 'Your respect'], [mine.hits ? (num(mine.resp) / mine.hits).toFixed(2) : '-', 'Respect / hit']])
                : `<div class="hbs-hint">${wt.mineErr ? esc(wt.mineErr) : 'Reading your attack log…'}</div>`; }
        out += warRulesRow(W);
        const sub = TO ? 'targets' : warSub || (on ? 'targets' : 'scout');
        out += '<div data-hbc-anchor></div>';
        if (!TO) out += chips('ws', on ? [['targets', '🎯 Targets'], ['scout', '🔎 Enemy Scout']] : [['scout', '🔎 Enemy Scout'], ['targets', '🎯 Targets']], sub);
        if (sub === 'scout') out += await scoutHtml(W);
        else if (TO && TO.started && TO.halt) out += `<div class="hbs-card hbs-tstop"><div class="hbs-r1"><span class="hbs-name">✋ Stop attacking</span><span class="hbs-chip">${TO.win ? 'Termed win' : 'Termed loss'}</span></div>
            <div style="text-align:left;line-height:1.45">We've reached our ${TO.win ? 'stop' : 'agreed'} score (${int(TO.our)}). ${TO.decay ? `The war ends ${TO.over ? '~' : ''}${esc(tLoc(TO.ends))} your time.` : 'They finish the war.'}</div></div>`;
        else out += warTargetsHtml(CMP());
        return out;
    }
    let refBusy = false;
    const SITE_TABS = ['members', 'stats', 'history', 'payouts', 'boards', 'news'];
    function refreshInfo() {
        const L = !!(me && me.leader), t = tab;
        if (t === 'home' || t === 'chain') return '↻ refreshes: chain + war score (Hub, at most once a minute).';
        if (t === 'oc') return '↻ refreshes: faction crimes (your key, else the Hub - once a minute)' + (me && (me.leader || me.loans) ? ' + loaned items.' : '.');
        if (t === 'wars') return (warSub === 'scout' || (!warSub && nowData && nowData.war && nowData.war.kind !== 'ongoing'))
            ? '↻ refreshes: an online sample of the enemy (every 10 min, before the war)' + (L ? ' + the war history / chains (every 6 h).' : '.')
            : '↻ refreshes: the enemy member list (every 30 s).';
        if (t === 'armory') return L ? '↻ refreshes: armoury stock + loans (every 10 min).' : '↻ re-reads the Hub.';
        if (SITE_TABS.includes(t)) return L ? '↻ starts a site update (every 15 min, ready in ~4-6 min) and re-reads it.' : '↻ re-reads the Hub\'s latest site data (leaders can start a site update).';
        return '↻ re-reads this tab from the Hub.';
    }
    async function tabRefresh() {
        if (refBusy) return;
        if (document.visibilityState !== 'visible') return;
        refBusy = true; const rb = panel && panel.querySelector('[data-h="reload"]'); if (rb) rb.classList.add('hbs-spin');
        const L = !!(me && me.leader), say = [];
        const ask = async what => { try { return await hub('refresh', { what }); } catch (e) { return { ok: false, error: e.message }; } };
        const note = (r, done, label) => { if (!r) return; if (r.ok === false) say.push(r.error || ('Couldn\'t refresh ' + label));
            else if (r.fresh) say.push(`${label} already updated ${r.at ? ago(Math.floor(r.at / 1000)) : 'just now'}${r.note ? ' - ' + r.note : ''}`); else if (!r.none) say.push(done); };
        const reread = () => { Object.keys(cache).forEach(k => delete cache[k]); liveClear(); Object.keys(optMiss).forEach(k => delete optMiss[k]); };
        try {
            const t = tab;
            if (t === 'home' || t === 'chain') { note(await ask('now'), 'Chain + war score updated', 'Chain + war score'); }
            else if (t === 'oc') {
                let r = null;
                try {
                    // [HB Suite] Torn API — ↻ Refresh (OC tab): the faction's recruiting + planning crimes with your key (1 call)
                    const d = await tornGet('https://api.torn.com/v2/faction/crimes?cat=available&limit=100&sort=ASC');
                    // [HB Suite] Hub API — op "oc_feed" put (refresh): that crime list for everyone (no key) - taken only when the Hub's copy is over a minute old
                    r = await hub('oc_feed', { do: 'put', refresh: true, crimes: Array.isArray(d.crimes) ? d.crimes : [] });
                    if (r && r.fresh) note(r, '', 'Crimes'); else if (r && r.dropped) r = null; else say.push('Crimes updated with your key');
                } catch (e) { r = null; }
                // [HB Suite] Hub API — op "refresh" crimes: your key can't read faction crimes -> the Hub reads them (1 call, shared)
                if (!r) note(await ask('crimes'), 'Crimes updated by the Hub', 'Crimes');
                if (me && (me.leader || me.loans)) { try { await loanRefresh(); say.push('loans checked'); } catch (e) {   } }
            } else if (t === 'wars') {
                const W = nowData && nowData.war, scoutOn = warSub === 'scout' || (!warSub && W && W.kind !== 'ongoing');
                if (!W) say.push('No war right now');
                else if (scoutOn) {
                    note(await ask('scout_sample'), 'Online sample taken', 'Online sample');
                    if (L) note(await ask('scout_rebuild'), 'Scout war history rebuilt', 'Scout war history');
                    sc.at = 0;
                } else { note(await ask('enemy'), 'Enemy list updated', 'Enemy list'); wt.memAt = 0; pr.at = 0; }
            } else if (t === 'armory' && L) note(await ask('armory'), 'Armoury updated', 'Armoury');
            else if (SITE_TABS.includes(t) && L) { const r = await ask('site'); note(r, 'Site update started - ready in about 4-6 minutes', 'Site update'); }
            else say.push('Re-read from the Hub');
        } catch (e) { say.push(e.message || 'Refresh failed'); }
        reread();
        if (rb) rb.classList.remove('hbs-spin');
        refBusy = false;
        toast('↻ ' + (say.filter(Boolean).join(' · ') || 'Refreshed'), false);
        render();
    }
    let warSub = null, scSel = null, scHr = null;
    const scMore = {};
    function scName(id, name) {
        id = num(id);
        const C = store.get(K.warFF, null) || {}, F = num(C.fid) === wt.fid ? (C.m || {})[id] : null;
        const inFac = !wt.mem ? null : wt.mem.some(m => num(m.pid) === id);
        const link = id ? `<a href="https://www.torn.com/profiles.php?XID=${id}" title="Torn profile">${esc(name)}</a>` : esc(name);
        let meta = '';
        if (inFac === false) meta = '<span class="hbs-scest">no longer in their faction</span>';
        else if (F) meta = `${ffTag(F.ff)}${F.est ? `<span class="hbs-scest">est ${esc(F.est)}</span>` : ''}`;
        return `<span class="hbs-scnm">${link}${meta ? `<span class="hbs-scmeta">${meta}</span>` : ''}</span>`;
    }
    function scList(key, list, start, rowFn) {
        const n = Math.min(list.length, scMore[key] || start);
        return list.slice(0, n).map(rowFn).join('') + (list.length > start ? `<div class="hbs-scmore">${n < list.length ? `<button type="button" class="hbs-btn hbs-mini" data-scmore="${key}" data-scstart="${start}">Show more (+5)</button>` : ''}${n > start ? `<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-scless="${key}">Show less</button>` : ''}</div>` : '');
    }
    const sc = { at: 0, d: null, busy: false, err: '' };
    async function scoutLoad() {
        if (sc.busy || Date.now() - sc.at < 5 * 60e3) return;
        sc.busy = true;
        // [HB Suite] Hub API — op "scout": the Enemy Scout the Hub built for this war (no Torn call)
        try { const r = await hub('scout'); sc.d = r; sc.err = ''; } catch (e) { sc.err = e.message || 'Could not reach the Hub.'; }
        sc.at = Date.now(); sc.busy = false;
        if (warVisible() && !cwBusy()) render(true);
    }
    async function scoutHtml(W) {
        scoutLoad();
        const D = sc.d;
        if (!D) return `<div class="hbs-card"><div class="hbs-hint">${sc.err ? esc(sc.err) : 'Loading the scout report…'}</div></div>`;
        if (D.none) return `<div class="hbs-card"><div class="hbs-hint">The Hub is putting together the scout report for this war - check back in a few minutes.</div></div>`;
        const hh = h => String(h).padStart(2, '0') + ':00';
        let out = '';
        {
            const R0 = D.record || [], H = D.hitters || {}, U = D.us, C = D.chains || {}, ph = C.pace || {}, po = C.ours || {}, wins = R0.filter(r => r.win).length;
            const vs = (u, sfx) => u != null ? `us ${int(u)}${sfx || ''}` : '';
            out += `<div class="hbs-card hbs-gold"><div class="hbs-r1"><span class="hbs-name">⚠ Threats</span><span class="hbs-chip">vs ${esc(D.name || W.opponent || '?')}</span>${ffsSeen() ? '<button type="button" class="hbs-btn hbs-mini hbs-ghost" data-ffcmp>⇄ Compare activity</button>' : ''}</div>
                ${D.summary ? `<div style="text-align:left;line-height:1.45">${esc(D.summary)}</div>` : ''}
                <div class="hbs-sct4">${tiles([[R0.length ? `${wins}–${R0.length - wins}` : '-', 'Last ' + (R0.length || 10), 'W–L'],
                    [H.active != null ? int(H.active) : '-', 'Active hitters', vs(U && U.active)],
                    [H.top5 != null ? int(H.top5) + '%' : '-', 'Hits by top 5', vs(U && U.top5, '%')],
                    [ph.perHour != null ? int(ph.perHour) + '/h' : '-', 'Chain pace', vs(po.perHour, '/h')]])}</div>
                <div class="hbs-hint">Active = 10+ hits a war · top 5 = how much rests on 5 players (lower is deeper) · chain pace = hits an hour while chaining in wars.</div></div>`;
            const tot = (H.top || []).reduce((x, m) => x + num(m.hits), 0), T = {};
            const add = (id, name) => { id = num(id); return T[id] = T[id] || { id, name: String(name || '#' + id), hits: 0, share: 0, cpct: 0, bonus: 0 }; };
            (H.top || []).forEach(m => { const t = add(m.id, m.name); t.hits = num(m.hits); t.share = tot ? 100 * num(m.hits) / tot : 0; });
            (C.who || []).forEach(m => { add(m.id, m.name).cpct = num(m.pct); });
            (C.bonus || []).forEach(m => { add(m.id, m.name).bonus = num(m.n); });
            const FC = store.get(K.warFF, null) || {}, FM = num(FC.fid) === wt.fid ? FC.m || {} : {};
            const ests = (wt.mem || []).map(x => estNum((FM[x.pid] || {}).est)).filter(v => v > 0).sort((p, q) => q - p);
            const cut = ests.length >= 5 ? ests[Math.max(0, Math.ceil(ests.length * 0.2) - 1)] : Infinity;
            const inFac = wt.mem ? new Set(wt.mem.map(x => num(x.pid))) : null;
            const L = Object.values(T).filter(t => t.id && (!inFac || inFac.has(t.id))).map(t => {
                const f = FM[t.id] || {}, e = estNum(f.est), strong = e > 0 && e >= cut;
                t.ff = f.ff; t.est = f.est || ''; t.strong = strong;
                t.pts = t.share + t.cpct + 2 * t.bonus + (strong ? 5 : 0);
                t.lv = t.pts >= 12 ? ['h', 'High'] : t.pts >= 5 ? ['m', 'Medium'] : ['l', 'Low'];
                return t; }).filter(t => t.pts > 0).sort((p, q) => q.pts - p.pts);
            if (L.length) {
                const row = t => { const why = [];
                    if (t.hits) why.push(`⚔ ${int(t.hits)} war hits · ${Math.round(t.share)}% of theirs (last ${H.wars || 3} wars)`);
                    if (t.cpct) why.push(`⛓ ${int(t.cpct)}% of their war-chain hits`);
                    if (t.bonus) why.push(`🎯 ${int(t.bonus)} bonus hit${t.bonus === 1 ? '' : 's'} in war chains`);
                    if (t.strong) why.push(`💪 est ${esc(t.est)} - top 20% of their roster`);
                    return `<div class="hbs-thr"><div class="a"><span class="hbs-tlv ${t.lv[0]}">${t.lv[1]}</span><a href="https://www.torn.com/profiles.php?XID=${t.id}" title="Torn profile">${esc(t.name)}</a>
                        ${t.ff != null ? `${ffTag(t.ff, true)}<small>for you</small>` : ''}${t.est && !t.strong ? `<small>est ${esc(t.est)}</small>` : ''}</div>
                        <div class="why">${why.map(w => `<div>${w}</div>`).join('')}</div></div>`; };
                out += `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">Biggest threats</span><span class="hbs-chip">${L.filter(t => t.lv[0] === 'h').length} high · ${L.length} listed</span></div>
                    ${scList('thr', L, 5, row)}
                    <div class="hbs-hint" style="text-align:left">Ranked by their share of war hits + war-chain hits, bonus hits and stat estimate.${Object.keys(FM).length ? '' : ' Add your FFScouter key in ⚙ Settings for the difficulty for you.'}</div></div>`;
            }
        }
        const R = D.record || [];
        if (R.length) { const w = R.filter(r => r.win).length, avgS = Math.round(R.reduce((a, r) => a + r.us, 0) / R.length),
                margin = Math.round(R.reduce((a, r) => a + (r.us - r.them), 0) / R.length), ff = R.filter(r => r.forfeit).length,
                oldest = R[R.length - 1], newest = R[0];
            const best = R.filter(r => r.win).sort((a, b) => (b.us - b.them) - (a.us - a.them))[0], worst = R.filter(r => !r.win).sort((a, b) => (a.us - a.them) - (b.us - b.them))[0];
            const sel = scSel != null && R[scSel] ? R[scSel] : null;
            const dur = r => { const s0 = num(r.end) - num(r.start); if (!(s0 > 0)) return ''; const d = Math.floor(s0 / 86400), h = Math.floor(s0 % 86400 / 3600); return (d ? d + 'd ' : '') + h + 'h'; };
            let det = '';
            if (sel) { const tp = sel.tpl ? [sel.tpl.mode].concat(sel.tpl.rules || []).filter(Boolean) : [];
                det = `<div class="hbs-scdet"><div class="hbs-r1"><span class="hbs-name">vs ${esc(sel.vs)}</span><span class="hbs-chip">${sel.end ? fmtD(sel.end) : ''}${dur(sel) ? ' · ' + dur(sel) : ''}</span></div>
                    <div class="hbs-li"><span>Score</span><b class="${sel.win ? 'hbs-good' : 'hbs-bad'}">${int(sel.us)} – ${int(sel.them)} (${sel.win ? 'won' : 'lost'}${sel.forfeit ? ', forfeit' : ''})</b></div>
                    ${sel.rank ? `<div class="hbs-li"><span>Rank</span><span>${esc(sel.rank.before)} → ${esc(sel.rank.after)}</span></div>` : ''}
                    ${tp.length ? `<div style="text-align:left;margin:3px 0">${tp.map(t => `<span class="hbs-chip" style="margin:2px 3px 0 0">${esc(t)}</span>`).join('')}</div>` : ''}
                    ${tiles([[sel.attacks != null ? int(sel.attacks) : '-', 'Their hits'], [sel.active != null ? int(sel.active) : '-', '10+ hitters'], [sel.respect != null ? int(sel.respect) : '-', 'Respect won']])}
                    ${(sel.top || []).length ? `<div class="hbs-hint" style="text-align:left;margin:4px 0 2px">Their hitters that war</div>` + scList('war' + sel.id, sel.top, 3, (x, i) => `<div class="hbs-li hbs-scrow"><span>${i + 1}. ${scName(x.id, x.name)}</span><span>${int(x.hits)} hits · ${int(x.score)}</span></div>`) : ''}
                    <div class="hbs-hint">Tap the box again to close.</div></div>`; }
            out += `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">Their wars</span><span class="hbs-chip">last ${R.length} · ${w}W · ${R.length - w}L</span></div>
                <div class="hbs-scwl">${R.map((r, i) => `<button type="button" data-scw="${i}" class="${r.win ? 'w' : 'l'}${scSel === i ? ' on' : ''}" title="vs ${esc(r.vs)}: ${int(r.us)}–${int(r.them)}">${r.win ? 'W' : 'L'}</button>`).join('')}</div>
                <div class="hbs-hint" style="margin-top:2px">Newest → oldest · tap a box for that war</div>${det}
                ${tiles([[int(avgS), 'Avg score'], [(margin >= 0 ? '+' : '−') + int(Math.abs(margin)), 'Avg margin'], [int(ff), 'Forfeits']])}
                <div class="hbs-hint">${oldest && oldest.rank && newest && newest.rank ? `${esc(oldest.rank.before)} → ${esc(newest.rank.after)} over these ${R.length}` : ''}${best ? ` · best win ${int(best.us)}–${int(best.them)}` : ''}${worst ? ` · worst loss ${int(worst.us)}–${int(worst.them)}` : ''}</div></div>`; }
        const A = D.act || {}, av = A.avg || [], top = Math.max(10, Math.ceil(Math.max(0, ...av.filter(v => v != null)) / 10) * 10);
        const quiet = h => A.quiet && ((A.quiet[0] <= A.quiet[1]) ? (h >= A.quiet[0] && h < A.quiet[1]) : (h >= A.quiet[0] || h < A.quiet[1]));
        const lines = []; for (let y = 0; y <= top; y += 10) lines.push(y);
        const tipH = scHr != null && av[scHr] != null ? scHr : null;
        out += `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">When they're on <small style="opacity:.6;font-weight:normal">TCT</small></span><span class="hbs-chip">${A.total ? 'of ' + int(A.total) + ' members' : int(A.samples || 0) + ' samples'}</span></div>
            ${A.samples ? `<div class="hbs-scchart">${lines.map(y => `<div class="g" style="bottom:${100 * y / top}%"></div><span class="y" style="bottom:${100 * y / top}%">${y}</span>`).join('')}
                <div class="hbs-scbars">${av.map((v, h) => `<i data-schr="${h}" class="${v == null ? 'na' : quiet(h) ? 'lo' : ''}${tipH === h ? ' sel' : ''}" style="height:${v == null ? 3 : Math.max(2, Math.round(100 * v / top))}%"></i>`).join('')}</div>
                ${tipH != null ? `<div class="hbs-sctip" style="left:${Math.min(70, Math.max(0, tipH / 24 * 100 - 8))}%">${hh(tipH)} · ${av[tipH]} online</div>` : ''}</div>
                <div class="hbs-scax"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
                <div class="hbs-hint">Lines every 10 members · tap a bar for its count. ${A.quiet ? `Grey = their quietest stretch (${hh(A.quiet[0])}–${hh(A.quiet[1])} TCT). ` : 'Quiet hours show once half the day is sampled. '}${A.peak ? `Peak ${hh(A.peak.h)} TCT (~${A.peak.n} online).` : ''} ${int(A.samples)} sample${A.samples === 1 ? '' : 's'} so far.</div>`
                : '<div class="hbs-hint">The Hub checks who\'s online every 30 minutes until the war starts - the chart fills in as it goes.</div>'}</div>`;
        out += `<div class="hbs-hint">Scout built by the Hub ${D.as_of ? ago(Math.floor(D.as_of / 1000)) : ''} · no API calls from your key.</div>`;
        return out;
    }
    function warTabBind() {
        bindChips('ws', v => { warSub = v; });
        const wr = bodyEl.querySelector('[data-wrules]'); if (wr) wr.addEventListener('click', () => { warRulesOpen = !warRulesOpen; render(true); });
        termBind();
        const prAllBtn = bodyEl.querySelector('[data-prall]'); if (prAllBtn) prAllBtn.addEventListener('click', () => { prAll = !prAll; render(true); });
        bodyEl.querySelectorAll('[data-prnote]').forEach(b => b.addEventListener('click', () => { const pid = Number(b.dataset.prnote);
            if (prEdit === pid) prEdit = null; else { prEdit = pid; prDraft = String(((pr.d || {}).notes || {})[pid] || ''); prFocus = true; } render(true); }));
        const prIn = bodyEl.querySelector('[data-prin]'); if (prIn) { prIn.addEventListener('input', () => { prDraft = prIn.value; });
            if (prFocus) { prFocus = false; try { prIn.focus(); } catch (e) {   } } }
        const prSend = async (pid, note) => {
            // [HB Suite] Hub API — op "war_prio" note: a leader's note on one enemy (text only), shared with every member
            try { const r = await hub('war_prio', { do: 'note', pid, note }); if (r && r.ok) { pr.d = r; pr.at = Date.now(); } else toast((r && r.error) || 'The note was not saved.', true); }
            catch (e) { toast(e.message || 'The note was not saved.', true); }
            prEdit = null; prDraft = ''; render(true); };
        bodyEl.querySelectorAll('[data-prsave]').forEach(b => b.addEventListener('click', () => prSend(Number(b.dataset.prsave), prDraft.trim())));
        bodyEl.querySelectorAll('[data-prclear]').forEach(b => b.addEventListener('click', () => prSend(Number(b.dataset.prclear), '')));
        bodyEl.querySelectorAll('[data-scmore]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.scmore; scMore[k] = (scMore[k] || Number(b.dataset.scstart) || 5) + 5; render(true); }));
        bodyEl.querySelectorAll('[data-ffcmp]').forEach(b => b.addEventListener('click', ffCompare));
        bodyEl.querySelectorAll('[data-scless]').forEach(b => b.addEventListener('click', () => { delete scMore[b.dataset.scless]; render(true); }));
        bodyEl.querySelectorAll('[data-scw]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.scw); scSel = scSel === i ? null : i; render(true); }));
        bodyEl.querySelectorAll('[data-schr]').forEach(b => b.addEventListener('click', () => { const h = Number(b.dataset.schr); scHr = scHr === h ? null : h; render(true); }));
        bodyEl.querySelectorAll('[data-wrange]').forEach(i => i.addEventListener('change', () => {
            const R = warRange(), v = Math.round(Number(i.value) * 10) / 10; if (!(v >= 1 && v <= 10)) { i.value = R[i.dataset.wrange]; return; }
            R[i.dataset.wrange] = v; if (R.hi < R.lo) { if (i.dataset.wrange === 'lo') R.hi = R.lo; else R.lo = R.hi; }
            store.set(K.warRange, R); render(true); }));
    }
    let histSec = 'wars';
    async function historyHtml() {
        let out = chips('hs', [['wars', '⚔ Wars'], ['chains', '⛓ Chains'], ['ocs', '🕵 OCs']], histSec);
        if (histSec === 'chains') {
            const C = await readOpt('m', 'db/chains.json');
            const L = ((C && C.chains) || []).slice().sort((a, b) => num(b.end) - num(a.end));
            out += await chainSummaryHtml();
            if (L.length) out += sec('All chains') + L.map(c => { const x = (c.m || []).find(r => num(r[0]) === me.id);
                return `<div class="hbs-li"><span>${c.end ? fmtD(c.end) + ' · ' : ''}<b>${int(c.length)}</b>-hit chain</span><b class="${x ? 'hbs-good' : ''}" style="${x ? '' : 'opacity:.6;font-weight:normal'}">${x ? `your hits ${int(x[1])}` : 'not in it'}</b></div>`; }).join('');
            return out;
        }
        if (histSec === 'ocs') {
            const O = await readOpt('m', 'db/crimes.json');
            const mine = ((O && O.crimes) || []).filter(c => (c.m || []).includes(me.id));
            const okN = mine.filter(c => String(c.status).toLowerCase() === 'successful').length, earned = mine.reduce((a, c) => a + num(c.share), 0);
            const best = mine.reduce((a, c) => num(c.share) > num(a && a.share) ? c : a, null), m30 = mine.filter(c => num(c.t) > Date.now() / 1000 - 30 * 86400);
            out += `<div class="hbs-card hbs-gold"><div class="hbs-r1"><span class="hbs-name">🕵 Your OC summary</span></div>
                ${mine.length ? `<div class="hbs-ctiles">${tiles([[int(mine.length), 'Crimes'], [`${okN}/${mine.length}`, 'Passed'], [Math.round(100 * okN / mine.length) + '%', 'Success rate'],
                    [earned ? shortMoney(earned) : '-', 'OC earnings'], [okN ? shortMoney(earned / okN) : '-', 'Avg payout'], [best && num(best.share) ? shortMoney(best.share) : '-', 'Best payout', best && num(best.share) ? esc(best.name || '') : ''],
                    [int(m30.length), 'Last 30 days']])}</div>` : '<div class="hbs-hint">No organized crimes on record for you yet.</div>'}</div>`;
            if (mine.length) out += sec('All your crimes') + mine.slice().reverse().map(c => `<div class="hbs-li"><span>${fmtD(c.t)} · ${esc(c.name || '?')}</span>
                <b class="${String(c.status).toLowerCase() === 'successful' ? 'hbs-good' : 'hbs-bad'}">${esc(c.status || '')}${c.share ? ' · ' + shortMoney(c.share) : ''}</b></div>`).join('');
            return out;
        }
        return out + await warsHtml();
    }
    async function warsHtml() {
        const [F, N] = await Promise.all([readFile('m', 'db/script_feed.json'), names()]);
        const wars = F.wars || [];
        const summary = await warSummaryHtml();
        if (!wars.length) return summary + '<div class="hbs-empty">No wars on the Hub yet.</div>';
        return summary + wars.map(w => {
            const key = 'w:' + w.id;
            const tags = (w.termed ? '<span class="hbs-tag">🤝 Termed</span> ' : '') +
                (w.payout ? '<span class="hbs-tag hbs-green">Paid</span>' : '<span class="hbs-tag hbs-red">No payout yet</span>');
            let detail = '';
            if (open[key]) {
                const mine = (w.m || []).find(x => x[0] === me.id);
                const ranked = (w.m || []).slice().sort((a, b) => b[1] - a[1]), top = ranked.length ? Math.max(1, ranked[0][1]) : 1;
                const under = ranked.filter(x => x[1] < MIN_HITS).length;
                const myRank = mine ? ranked.findIndex(x => x[0] === me.id) + 1 : 0;
                const avg = ranked.length ? ranked.reduce((a, x) => a + x[1], 0) / ranked.length : 0;
                const avgPct = Math.min(100, Math.round(1000 * avg / top) / 10);
                const avgTxt = avg >= 100 ? int(avg) : avg.toFixed(1);
                const rows = ranked.map(([id, h], i) => `<div class="r r${i + 1}${id === me.id ? ' me' : ''}${h < MIN_HITS ? ' low' : ''}" data-prof="${id}"><span class="rk">${i + 1}</span>
                    <span class="nm"><span>${esc(nameOf(N, id))}${id === me.id ? ' <small>you</small>' : ''}</span><i><em style="width:${Math.max(2, Math.round(100 * h / top))}%"></em><u style="left:${avgPct}%"></u></i></span>
                    <span class="v">${int(h)}</span></div>`).join('');
                detail = `<div class="hbs-detail hbs-wtiles" style="padding:6px 0 0;background:none;border:0">
                    ${tiles([[int(w.hits), 'Total hits'], [`${w.attackers}/${w.members}`, 'Members hit'], [avgTxt, 'Average hits'],
                             [String(under), `Under ${MIN_HITS} hits`], mine ? [int(mine[1]), 'Your hits', `#${myRank} of ${ranked.length}<br>${vsAvg(mine[1], avg)}`] : null])}
                    <div class="hbs-lb hbs-wl"><div class="h" data-toggle="wlc:${w.id}" style="cursor:pointer"><b>${open['wlc:' + w.id] ? '▸' : '▾'} Hits by member</b><span><span class="hbs-avgkey"></span> avg ${avgTxt} · red = under ${MIN_HITS}</span></div>${open['wlc:' + w.id] ? '' : `<div class="hbs-wlist">${rows}</div>`}</div>
                    <div class="hbs-actions">
                        <a class="hbs-btn hbs-ghost" href="${esc(w.report)}" target="_blank" rel="noopener">📄 Report</a>
                        ${w.payout ? `<a class="hbs-btn hbs-ghost" href="${esc(w.payout)}" target="_blank" rel="noopener">💰 Payout receipt</a>` : ''}
                        ${me.leader ? `<button type="button" class="hbs-btn ${w.termed ? '' : 'hbs-ghost'}" data-termed="${w.id}" data-on="${w.termed ? 1 : 0}">
                            ${w.termed ? '🤝 Termed - tap to undo' : '🤝 Mark termed'}</button>` : ''}
                    </div>
                    <div class="hbs-msg" data-msg="${key}"></div></div>`;
            }
            return `<div class="hbs-card ${w.termed ? 'hbs-gold' : w.payout ? 'hbs-green' : ''}">
                <div class="hbs-r1" data-toggle="${key}"><span class="hbs-name">vs ${esc(w.opponent || '?')}</span>
                    <span class="hbs-chip">${int(w.hits)} hits</span></div>
                <div class="hbs-sub">${fmtD(w.end)} · ${tags}</div>${detail}</div>`;
        }).join('');
    }

    // [HB Suite] leader action — Termed on/off (config "termed_wars"), same as the toggle on the war's report page.
    async function toggleTermed(btn) {
        const wid = String(btn.dataset.termed), on = btn.dataset.on !== '1';
        const msg = msgIn('w:' + wid);
        btn.disabled = true; if (msg) msg.textContent = 'Saving…';
        try {
            await editConfig(c => {
                const l = (c.termed_wars || []).map(String).filter(x => x !== wid);
                if (on) l.push(wid);
                c.termed_wars = l;
            }, `War ${wid} ${on ? 'marked termed' : 'no longer termed'} (Hub script)`);
            const F = cache['m:db/script_feed.json'];
            if (F) (F.data.wars || []).forEach(w => { if (String(w.id) === wid) w.termed = on; });
            await render();
            setStatus(`Saved ✓ - war ${on ? 'marked termed' : 'no longer termed'}. Reliability and the Hub pages update in a few minutes.`);
        } catch (e) { if (msg) msg.textContent = e.message; btn.disabled = false; }
    }

    let newsSec = 'latest';
    const NEWS = [['latest', 'Latest', 'latest'], ['news', '📰 Newsletters', 'newsletters'], ['war', '⚔ War reports', 'war_reports'],
                  ['chain', '⛓ Chain reports', 'chain_reports'], ['pay', '💰 Payouts', 'payouts'], ['recap', '🗂 Recaps', 'recap_items']];
    async function newsHtml() {
        const F = await readFile('m', 'db/script_feed.json');
        const S = NEWS.find(x => x[0] === newsSec) || NEWS[0];
        let items = F[S[2]];
        if (!items && S[0] === 'chain') items = (F.chains || []).map(x => ({ url: x.report, img: x.img, title: int(x.length) + '-hit chain', sub: fmtD(x.end), kind: 'chain' }));
        if (!items && S[0] === 'recap') items = (F.recaps || []).map(x => ({ url: x.url, img: x.img, title: x.label + ' recap', sub: 'Monthly recap', kind: 'recap' }));
        items = items || [];
        F._shown = items;
        const ICON = { newsletter: '📰', recap: '🗂', war: '⚔', chain: '⛓', payout: '💰' };
        let out = chips('ns', NEWS.map(([k, l]) => [k, l]), newsSec);
        if (!items.length) return out + '<div class="hbs-empty">Nothing here yet.</div>';
        return out + items.map((x, i) => `<div class="hbs-card hbs-gold">
            <div class="hbs-r1"><a class="hbs-name" href="${esc(x.url)}" target="_blank" rel="noopener">${ICON[x.kind] || '•'} ${esc(x.title)}</a>
                ${S[0] === 'latest' ? `<span class="hbs-chip">${esc(x.kind)}</span>` : ''}</div>
            <div class="hbs-sub">${esc(x.sub || '')}</div>
            <a href="${esc(x.url)}" target="_blank" rel="noopener"><img class="hbs-img" loading="lazy" src="${esc(x.img)}" alt=""></a>
            <div class="hbs-actions">
                <a class="hbs-btn hbs-ghost" href="${esc(x.url)}" target="_blank" rel="noopener">Open</a>
                <button type="button" class="hbs-btn hbs-ghost" data-news="${i}" data-what="link">📋 Image link</button>
                <button type="button" class="hbs-btn hbs-ghost" data-news="${i}" data-what="html">📋 Torn HTML</button>
            </div><div class="hbs-msg" data-msg="n:${i}"></div></div>`).join('');
    }
    async function copyNews(btn) {
        const F = await readFile('m', 'db/script_feed.json'), x = (F._shown || F.latest || [])[Number(btn.dataset.news)];
        if (!x) return;
        const html = `<p style="text-align:center;"><a href="${x.img}" target="_blank"><img src="${x.img}" alt="${esc(x.title)}" style="max-width:100%;height:auto;"></a></p>`;
        const ok = await copyText(btn.dataset.what === 'html' ? html : x.img);
        const m = msgIn('n:' + btn.dataset.news);
        if (m) m.textContent = ok ? (btn.dataset.what === 'html' ? 'Torn HTML copied ✓ - paste it in HTML mode.' : 'Image link copied ✓') : "Couldn't copy.";
    }

    async function payoutsHtml() {
        const [PO, N, F] = await Promise.all([readFile('m', 'db/payouts.json'), names(), readOpt('m', 'db/script_feed.json')]);
        const link = {}; ((F && F.wars) || []).forEach(w => { if (w.payout) link[w.war || w.id] = w.payout; });
        const pays = (PO.payouts || []).slice().sort((a, b) => num(b.end) - num(a.end));
        const unpaid = ((F && F.wars) || []).filter(w => !w.payout && !w.termed).slice(0, 5);
        let top = me.leader ? `<div class="hbs-bar" style="padding:7px 0 0"><a class="hbs-btn" href="${HUB_BASE}/l/payout.html" target="_blank" rel="noopener">🧮 Payout calculator ↗</a></div>` : '';
        const myTot = pays.reduce((a, p) => a + num(((p.m || []).find(x => x[0] === me.id) || [])[1]), 0);
        top += tiles([[shortMoney(pays.reduce((a, p) => a + num(p.paid), 0)), 'Paid out', `${pays.length} wars`], [shortMoney(myTot), 'Paid to you']]);
        if (me.leader && unpaid.length) top += `<div class="hbs-hint" style="color:#FF7676;opacity:1">No payout yet: ${unpaid.map(w => 'vs ' + esc(w.opponent || '?') + ' (' + fmtD(w.end) + ')').join(' · ')}</div>`;
        if (!pays.length) return top + '<div class="hbs-empty">No payouts on the Hub yet.</div>';
        return top + pays.slice(0, 40).map(p => {
            const key = 'p:' + p.war, rows = (p.m || []).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
            const mine = (p.m || []).find(x => x[0] === me.id);
            const detail = open[key] ? `<div class="hbs-detail"><div class="hbs-list">${rows.map(([id, pay, wh]) =>
                `<div class="hbs-li"><span>${id === me.id ? '<b>' : ''}${esc(nameOf(N, id))}${id === me.id ? '</b>' : ''} <span style="opacity:.55">· ${wh} hits</span></span><b>${money(pay)}</b></div>`).join('')}</div>
                ${link[p.war] ? `<div class="hbs-actions"><a class="hbs-btn hbs-ghost" href="${esc(link[p.war])}" target="_blank" rel="noopener">💰 Payout receipt</a></div>` : ''}</div>` : '';
            return `<div class="hbs-card hbs-green"><div class="hbs-r1" data-toggle="${key}"><span class="hbs-name">vs ${esc(p.opponent || '?')}</span>
                <span class="hbs-chip">${shortMoney(p.paid)}</span></div>
                <div class="hbs-sub">${fmtD(p.end)} · ${rows.length} members paid${mine && mine[1] ? ` · <b class="hbs-good">you: ${money(mine[1])}</b>` : ''}</div>${detail}</div>`;
        }).join('');
    }

    const normName = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    function installedScripts() {
        const out = {};
        document.querySelectorAll('meta[name="hb-script"]').forEach(m => { out[normName(m.content)] = m.dataset.version || ''; });
        document.querySelectorAll('.torn-launcher[data-dock-label]').forEach(l => { const k = normName(l.dataset.dockLabel); if (!(k in out)) out[k] = ''; });
        return out;
    }
    const verCmp = (a, b) => { const x = String(a).split(/[.\-]/), y = String(b).split(/[.\-]/);
        for (let i = 0; i < Math.max(x.length, y.length); i++) { const p = parseInt(x[i] || '0', 10) || 0, q = parseInt(y[i] || '0', 10) || 0; if (p !== q) return p > q ? 1 : -1; }
        return 0; };
    async function scriptsHtml() {
        const S = await live('scripts');
        const list = S.scripts || [], inst = installedScripts();
        let out = `<div class="hbs-hint">"Installed" is checked on this page - a script that only runs on other Torn pages may not show here.${me.leader
            ? ` Add, edit or remove listings on the <a href="${HUB_BASE}/m/scripts.html" target="_blank" rel="noopener">Hub's Scripts page</a>.` : ''}</div>`;
        if (!list.length) return out + '<div class="hbs-empty">No scripts listed yet.</div>';
        return out + list.map(x => {
            const key = 's:' + x.id, k = normName(x.name), has = k in inst, iv = inst[k];
            const upd = has && iv && x.version && verCmp(x.version, iv) > 0;
            const state = !has ? '' : upd ? `<span class="hbs-tag hbs-red">v${esc(iv)} installed</span>`
                : `<span class="hbs-tag hbs-green">✓ Installed${iv ? ' v' + esc(iv) : ''}</span>`;
            const btn = !x.install_url ? '' : upd ? `<a class="hbs-btn" href="${esc(abs(x.install_url))}" target="_blank" rel="noopener">⬆ Update to v${esc(x.version)}</a>`
                : has ? `<a class="hbs-btn hbs-ghost" href="${esc(abs(x.install_url))}" target="_blank" rel="noopener">Reinstall</a>`
                : `<a class="hbs-btn" href="${esc(abs(x.install_url))}" target="_blank" rel="noopener">⬇ Install</a>`;
            return `<div class="hbs-card ${upd ? 'hbs-red' : has ? 'hbs-green' : 'hbs-gold'}"><div class="hbs-r1" data-toggle="${key}"><span class="hbs-name">${esc(x.name)}</span>
                ${x.version ? `<span class="hbs-chip">v${esc(x.version)}</span>` : ''}</div>
                <div class="hbs-sub">${esc(x.summary || '')}</div>
                ${state ? `<div class="hbs-sub">${state}</div>` : ''}
                ${open[key] && x.description ? `<div class="hbs-detail" style="white-space:pre-wrap">${esc(x.description)}</div>` : ''}
                <div class="hbs-actions">${btn}
                ${x.gf && x.gf.url ? `<a class="hbs-btn hbs-ghost" href="${esc(x.gf.url)}" target="_blank" rel="noopener">Greasy Fork</a>` : ''}
                ${x.description ? `<button type="button" class="hbs-btn hbs-ghost" data-toggle="${key}">${open[key] ? 'Less' : 'More'}</button>` : ''}</div>
                <div class="hbs-hint">${x.updated ? 'Updated ' + fmtD(x.updated > 1e11 ? Math.floor(x.updated / 1000) : x.updated) + (x.updated_by ? (x.gf ? ' on ' : ' by ') + esc(x.updated_by) : '') : ''}${x.gf && x.gf.installs != null ? ' · ' + int(x.gf.installs) + ' installs' : ''}</div></div>`;
        }).join('');
    }

    let readySort = 'energy';
    async function readyHtml() {
        const D = await live('readiness');
        const rows = (D.members || []).slice(), el_ = Math.max(0, nowS() - num(D.at));
        const okState = r => r.status && String(r.status.state).toLowerCase() === 'okay';
        const en = r => r.energy ? r.energy.cur : -1;
        rows.sort(readySort === 'name' ? (a, b) => String(a.name).localeCompare(String(b.name))
            : readySort === 'ready' ? (a, b) => (okState(b) - okState(a)) || en(b) - en(a) : (a, b) => en(b) - en(a));
        const ok = rows.filter(r => !r.err && okState(r)), stacked = rows.filter(r => r.energy && r.energy.cur >= r.energy.max);
        const noDrug = rows.filter(r => r.cd && (r.cd.drug || 0) - el_ <= 0 && !r.err);
        let out = tiles([[rows.length, 'Opted in'], [ok.length, 'Okay'], [stacked.length, 'Stacked'], [noDrug.length, 'No drug CD'],
            [big(rows.reduce((a, r) => a + (r.energy ? r.energy.cur : 0), 0)), 'Total energy']]);
        out += chips('rs', [['energy', 'Most energy'], ['ready', 'Ready first'], ['name', 'Name']], readySort);
        out += `<div class="hbs-hint">Read ${ago(D.at)} with each member's own key · refreshes every minute while this tab is open</div>`;
        out += rows.map(r => {
            if (r.err) return `<div class="hbs-card hbs-red"><div class="hbs-r1"><a href="#" class="hbs-name" data-prof="${r.id}">${esc(r.name)}</a><span class="hbs-chip hbs-bad">${esc(r.err)}</span></div></div>`;
            const st = r.status || {}, s = String(st.state || '').toLowerCase();
            const cd = k => { const until = num(D.at) + num((r.cd || {})[k]); return `<div><b data-until="${until}">${until > nowS() ? dur(until - nowS()) : 'Ready'}</b><span>${k}</span></div>`; };
            return `<div class="hbs-card ${s === 'okay' ? 'hbs-green' : 'hbs-red'}"><div class="hbs-r1"><a href="#" class="hbs-name" data-prof="${r.id}">${esc(r.name)}</a>
                <span class="hbs-chip ${s === 'okay' ? 'hbs-good' : s === 'traveling' || s === 'abroad' ? '' : 'hbs-bad'}">${esc(st.state || '?')}${st.until && st.until > nowS() ? ' · <span data-until="' + st.until + '">' + dur(st.until - nowS()) + '</span>' : ''}</span></div>
                ${meter('Energy' + (r.energy && r.energy.cur >= r.energy.max ? ' · stacked' : ''), r.energy, '#78c878')}${meter('Happy', r.happy, '#e8be5a')}${meter('Nerve', r.nerve, '#e4382e')}
                <div class="hbs-tiles">${cd('drug')}${cd('booster')}${cd('medical')}</div>
                <div class="hbs-sub">Energy refill: ${r.refill == null ? '-' : r.refill ? 'used today' : '<b class="hbs-good">available</b>'}${r.last ? ' · active ' + ago(r.last) : ''}</div></div>`;
        }).join('') || '<div class="hbs-empty">Nobody has turned war readiness on yet.</div>';
        return out;
    }

    let statsKind = 'bs', statsSort = 'total';
    async function statsHtml() {
        const [P, N] = await Promise.all([readFile('l', 'db/private.json'), names()]);
        const bs = [], ws = [];
        Object.entries(P.members || {}).forEach(([id, x]) => { const o = x.optin; if (!o) return;
            const tot = r => r[1] + r[2] + r[3] + r[4], wt = r => r[1] + r[2] + r[3];
            if (o.bs && o.bs.s.length) { const l = o.bs.s[o.bs.s.length - 1];
                bs.push({ id, name: nameOf(N, id), total: tot(l), a: l[1], b: l[2], c: l[3], d: l[4], g: gainTxt(o.bs.s, 30, tot), share: o.bs.share, on: l[0], via: (o.via || {}).bs }); }
            if (o.ws && o.ws.s.length) { const l = o.ws.s[o.ws.s.length - 1];
                ws.push({ id, name: nameOf(N, id), total: wt(l), a: l[1], b: l[2], c: l[3], g: gainTxt(o.ws.s, 30, wt), share: o.ws.share, on: l[0], via: (o.via || {}).ws }); } });
        const opted = Object.values(P.members || {}).filter(x => x.optin).length;
        const ways = { site: 0, script: 0, ocopt: 0 };
        Object.values(P.members || {}).forEach(x => { const v = x.optin && x.optin.via; if (!v) return;
            new Set([].concat(...Object.values(v))).forEach(k => { if (k in ways) ways[k]++; }); });
        let out = tiles([[opted, 'Sharing'], [bs.length, 'Battle stats'], [ws.length, 'Work stats'],
            [ways.site, '🌐 Hub site'], [ways.script, '🧩 Hub script'], [ways.ocopt, '🕵️ OC script']]);
        out += chips('sk', [['bs', '⚔ Battle'], ['ws', '🛠 Work']], statsKind);
        const L = statsKind === 'bs' ? [['total', 'Total'], ['a', 'Strength'], ['b', 'Defense'], ['c', 'Speed'], ['d', 'Dexterity']]
                                     : [['total', 'Total'], ['a', 'Manual labor'], ['b', 'Intelligence'], ['c', 'Endurance']];
        if (!L.find(x => x[0] === statsSort)) statsSort = 'total';
        out += chips('ss', L.concat([['name', 'Name']]), statsSort);
        const rows = (statsKind === 'bs' ? bs : ws).sort(statsSort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => b[statsSort] - a[statsSort]);
        return out + (rows.map(r => `<div class="hbs-card"><div class="hbs-r1"><a href="#" class="hbs-name" data-prof="${r.id}">${esc(r.name)}</a>
            <span class="hbs-chip">${big(r.total)}</span></div>
            <div class="hbs-sub">${L.slice(1).map(([k, l]) => `${l} <b>${big(r[k])}</b>`).join(' · ')}</div>
            <div class="hbs-sub">${r.g || 'no 30-day gain yet'} · shared with ${r.share === 'faction' ? 'the faction' : 'leaders'} · read ${esc(r.on || '-')}</div>
            ${r.via && r.via.length ? `<div class="hbs-sub">Through ${srcNames(r.via)}</div>` : ''}</div>`).join('')
            || '<div class="hbs-empty">Nobody shares these yet.</div>');
    }

    const ARM_USE = [['Drugs', ['Xanax', 'Drugs']], ['Medical', ['Medical']], ['Boosters', ['Boosters']], ['Consumables', ['Refills', 'Temporary']]];
    const ARM_LOAN = [['Weapons', '🔫'], ['Armor', '🛡'], ['Temporary', '💣'], ['Utilities', '🧰']];
    let armSec = 'stock', armPeriod = 'month', armSort = 'total';
    async function armoryHtml() {
        const A = await readFile('l', 'db/armory.json');
        const nm = id => (A.names[id] || ['[' + id + ']'])[0];
        let out = chips('as', [['stock', '🧰 Stock'], ['loans', '📦 Currently loaned'], ['use', '💊 Armory use']], armSec);
        if (armSec === 'stock') return out + await armHtml();
        if (armSec === 'loans') {
            const L = A.loans || {}, tot = {};
            const rows = Object.entries(L).map(([id, cats]) => {
                let n = 0; ARM_LOAN.forEach(([c]) => { const k = (cats[c] || []).length; n += k; tot[c] = (tot[c] || 0) + k; });
                return { id, name: nm(id), cur: !!(A.names[id] || [])[1], cats, n };
            }).filter(r => r.n).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
            out += tiles(ARM_LOAN.map(([c, ic]) => [int(tot[c] || 0), ic + ' ' + (c === 'Temporary' ? 'Temps' : c)]).concat([[String(rows.length), 'Members']]));
            out += `<div class="hbs-hint">${A.loans_at ? 'As of ' + fmtDT(A.loans_at) + ' ' + tzTagH() + ' (read with each full Hub update)' : 'Not read yet - it starts with the next full Hub update'} · tap a member for their items</div>`;
            out += rows.map(r => {
                const key = 'al:' + r.id;
                const detail = open[key] ? `<div class="hbs-detail">${ARM_LOAN.filter(([c]) => (r.cats[c] || []).length).map(([c, ic]) => {
                    const cnt = {}; r.cats[c].forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
                    return `<div class="hbs-sec" style="margin-top:4px">${ic} ${c === 'Temporary' ? 'Temps' : c} · ${r.cats[c].length}</div>` +
                        Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([n, k]) => `<div class="hbs-li ${k > 1 ? 'hbs-low' : ''}"><span>${esc(n)}</span><b>×${k}</b></div>`).join('');
                }).join('')}</div>` : '';
                return `<div class="hbs-card${r.cur ? '' : ' hbs-red'}"><div class="hbs-r1" data-toggle="${key}"><span class="hbs-name">${esc(r.name)}${r.cur ? '' : ' <span style="opacity:.6">(left the faction)</span>'}</span>
                    <span class="hbs-chip">${r.n} item${r.n === 1 ? '' : 's'}</span></div>
                    <div class="hbs-sub">${ARM_LOAN.filter(([c]) => (r.cats[c] || []).length).map(([c, ic]) => `${ic} ${(r.cats[c] || []).length}`).join(' · ')}</div>${detail}</div>`;
            }).join('') || '<div class="hbs-empty">Nothing on loan right now.</div>';
            return out;
        }
        const months = armPeriod === 'all' ? (A.months || []) : [armPeriod === 'month' ? thisMonth() : lastMonth()];
        const grp = c => { const g = ARM_USE.find(([, cs]) => cs.includes(c)); return g ? g[0] : null; };
        const usage = id => {
            const m = (A.members[id] || {}).m || {}, r = { total: 0, items: {} };
            ARM_USE.forEach(([g]) => { r[g] = 0; r.items[g] = {}; });
            months.forEach(mo => Object.entries(m[mo] || {}).forEach(([it, n]) => {
                const g = grp(A.item_cat[+it]); if (!g) return;
                const name = String(A.items[+it]).replace(/ \(points\)$/, ' · points');
                r[g] += n; r.total += n; r.items[g][name] = (r.items[g][name] || 0) + n; }));
            return r;
        };
        const ids = [...new Set(Object.keys(A.members || {}).concat(Object.keys(A.names || {}).filter(i => A.names[i][1])))];
        const rows = ids.map(id => Object.assign({ id, name: nm(id), cur: !!(A.names[id] || [])[1] }, usage(id)))
            .filter(r => r.cur || r.total)
            .sort(armSort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => (b.total - a.total) || a.name.localeCompare(b.name));
        const fac = {}; rows.forEach(r => ARM_USE.forEach(([g]) => { fac[g] = (fac[g] || 0) + r[g]; }));
        const ICON = { Drugs: '💊', Medical: '🩸', Boosters: '🍺', Consumables: '⚡' };
        out += chips('ap', [['month', 'This month'], ['last', 'Last month'], ['all', 'All time']], armPeriod);
        out += '<div class="hbs-wtiles">' + tiles(ARM_USE.map(([g]) => [int(fac[g]), ICON[g] + ' ' + g])) + '</div>';
        out += chips('ao', [['total', 'Most used'], ['name', 'Name']], armSort);
        out += `<div class="hbs-hint">${armPeriod === 'all' ? 'All time on record' : monthName(months[0])} · items used from the armory · Drugs = Xanax + other drugs ·
            Consumables = points refills + temps used${A.done ? '' : ' · older months still filling in'}</div>`;
        out += rows.map(r => `<div class="hbs-card hbs-arm"><div class="hbs-r1" data-prof="${r.id}"><span class="hbs-name">${esc(r.name)}${r.cur ? '' : ' <span style="opacity:.5">former</span>'}</span>
                <span class="hbs-chip">${int(r.total)} used</span></div>
                ${r.total ? ARM_USE.filter(([g]) => r[g]).map(([g]) => `<div class="hbs-ag"><div class="hbs-agh">${ICON[g]} ${g} <b>${int(r[g])}</b></div>
                    <div class="hbs-agi">${Object.entries(r.items[g]).sort((a, b) => b[1] - a[1]).map(([n, k]) => `<span>${esc(n)} <b>×${int(k)}</b></span>`).join('')}</div></div>`).join('')
                    : '<div class="hbs-sub">Nothing used this period.</div>'}</div>`).join('');
        return out;
    }


    const FACTION_ID = 51384;
    const MOD_DEF = { chain: true, ocpage: true, recruit: true };
    const MOD = Object.assign({}, MOD_DEF, store.get(K.mods, {}) || {});
    const modOn = k => true;

    function postTo(path, body, ms) {
        const url = HUB_BASE + path, payload = JSON.stringify(body);
        return new Promise((resolve, reject) => {
            const done = (status, txt) => { let r = null; try { r = txt ? JSON.parse(txt) : null; } catch (e) {   }
                if (!r) return reject(new HubError(`Hub error (${status || 'no response'}).`));
                if (num(status) >= 400 || r.ok === false) return reject(new HubError(r.error || `Hub error (${status}).`));
                resolve(r); };
            if (typeof PDA_httpPost === 'function') {
                try { Promise.resolve(PDA_httpPost(url, { 'Content-Type': 'application/json' }, payload))
                        .then(r => done(r && r.status, (r && (r.responseText || r.response || r.body || r.text)) || ''))
                        .catch(() => reject(new HubError('Hub unreachable.'))); return; } catch (e) {   }
            }
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({ method: 'POST', url, data: payload, timeout: ms || 20000, headers: { 'Content-Type': 'application/json' },
                    onload: r => done(r.status, r.responseText), onerror: () => reject(new HubError('Hub unreachable.')),
                    ontimeout: () => reject(new HubError('Hub timed out.')) });
                return;
            }
            fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json' } })
                .then(r => r.text().then(t => done(r.status, t))).catch(() => reject(new HubError('Hub unreachable.')));
        });
    }

    let audioCtx = null;
    function alertMe(text, strong) {
        toast(text, strong);
        try { if (navigator.vibrate) navigator.vibrate(strong ? [200, 100, 200] : 150); } catch (e) {   }
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            const o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.frequency.value = strong ? 880 : 660; g.gain.value = 0.08; o.connect(g); g.connect(audioCtx.destination);
            o.start(); o.stop(audioCtx.currentTime + (strong ? 0.35 : 0.18));
        } catch (e) {   }
    }
    function toast(text, strong) {
        let t = document.getElementById('hbs-toast');
        if (!t) { t = el('div'); t.id = 'hbs-toast'; document.body.appendChild(t); }
        t.textContent = text; t.className = strong ? 'hbs-strong' : '';
        t.style.opacity = '1'; clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = '0'; }, strong ? 7000 : 4000);
    }

    let nowData = null, nowAt = 0, chipsEl = null;
    async function refreshNow(force) {
        if (collapsed || document.visibilityState !== 'visible' || !me) return;
        if (!force && Date.now() - nowAt < 30000) return;
        nowAt = Date.now();
        try { nowData = await live('now'); annSave(); } catch (e) {   }   // [HB Suite] Hub API — op live "now"
        drawChips();
    }
    let annEl = null, annMore = false;
    function annList() {
        const now = Date.now();
        let L = nowData ? (Array.isArray(nowData.announces) ? nowData.announces : nowData.announce ? [nowData.announce] : []) : null;
        if (!L) { const c = store.get(K.annCache, null); L = c && Array.isArray(c.list) ? c.list : []; }
        return L.filter(a => a && a.id && !(a.until && a.until <= now));
    }
    const annDismissed = () => { const d = store.get(K.annDismiss, []); return Array.isArray(d) ? d : d ? [String(d)] : []; };
    const annShown = () => { const D = annDismissed(); return annList().filter(a => a.type === 'urgent' || !D.includes(a.id)); };
    function annDismiss(id) { const D = annDismissed().filter(x => x !== id); D.unshift(String(id)); store.set(K.annDismiss, D.slice(0, 20)); drawAnn(); }
    function drawAnn() {
        try { annStripDraw(); } catch (e) {   }
        if (!annEl) return;
        const L = annShown();
        if (!L.length) { annEl.style.display = 'none'; annEl.innerHTML = ''; return; }
        const one = a => { const urgent = a.type === 'urgent';
            return `<div class="hbs-ann${urgent ? ' urgent' : ' dis'}">${urgent ? '🚨' : '📢'} ${esc(a.text)}<small>${esc(String(a.by || '').replace(/\s*\[\d+\]$/, ''))}${a.at ? ' · ' + ago(Math.floor(a.at / 1000)) : ''}${a.until ? ` · until ${ocWhen(Math.floor(a.until / 1000))}` : ''}</small>`
                + (urgent ? '' : `<button type="button" data-anndis="${esc(a.id)}" title="Dismiss">✕</button>`) + '</div>'; };
        const fold = CMP() && L.length > 1 && !annMore;
        annEl.style.display = '';
        annEl.innerHTML = (fold ? one(L[0]) : L.map(one).join(''))
            + (CMP() && L.length > 1 ? `<button type="button" class="hbs-annmore" data-annmore>${annMore ? 'Show less ▴' : `+${L.length - 1} more ▾`}</button>` : '');
    }
    let annStripMore = false;
    function annStripHost() {
        const hb = document.querySelector('.header-wrapper-bottom');
        if (hb && hb.parentNode) return { after: hb };
        const hd = document.querySelector('#header-root, #topHeaderBanner, header, #header');
        if (hd && hd.parentNode) return { after: hd };
        const mc = document.querySelector('#mainContainer, .content-wrapper');
        return mc ? { before: mc } : null;
    }
    function annStripDraw() {
        let box = document.getElementById('hbs-annstrip');
        const L = me ? annShown().filter(a => a.type === 'urgent' || uiOpt('annstrip') !== false) : [];
        const TS = termStripHtml();
        if (!L.length && !TS) { if (box) box.remove(); return; }
        const host = annStripHost(); if (!host) return;
        if (!box) { box = el('div'); box.id = 'hbs-annstrip';
            box.addEventListener('click', e => { const x = e.target.closest('[data-asx]'); if (x) { annDismiss(x.dataset.asx); return; }
                const tx = e.target.closest('[data-tsx]'); if (tx) { store.set(K.termHide, tx.dataset.tsx); box.dataset.sig = ''; annStripDraw(); return; }
                if (e.target.closest('[data-asmore]')) { annStripMore = !annStripMore; box.dataset.sig = ''; annStripDraw(); } }); }
        if (host.after && box.previousElementSibling !== host.after) host.after.after(box);
        else if (host.before && box.nextElementSibling !== host.before) host.before.before(box);
        const newest = A => A.slice().sort((a, b) => num(b.at || b.ts || b.created || 0) - num(a.at || a.ts || a.created || 0));
        const U = newest(L.filter(a => a.type === 'urgent')), Y = newest(L.filter(a => a.type !== 'urgent')), Ys = annStripMore ? Y : Y.slice(0, 1);
        const by = a => esc(String(a.by || '').replace(/\s*\[\d+\]$/, ''));
        const left = a => { if (!a.until) return ''; const h = (a.until - Date.now()) / 3600e3; return h >= 1 ? Math.round(h) + ' h' : Math.max(1, Math.round(h * 60)) + ' min'; };
        const TR = TS ? (TS.match(/<div class="s t[^"]*"[\s\S]*?<\/div>/g) || [TS]) : [];
        const tStop = TR.filter(h => /class="s t[^"]*\bstop\b/.test(h)), tWarn = TR.filter(h => /class="s t[^"]*\bwarn\b/.test(h)), tInfo = TR.filter(h => !tStop.includes(h) && !tWarn.includes(h));
        const html = tStop.join('')
            + U.map(a => `<div class="s u"><span class="p">🚨 URGENT</span>${esc(a.text)}<span class="by">— ${by(a) || 'Leadership'}${a.until ? ' · ' + left(a) + ' left' : ''}</span></div>`).join('')
            + tWarn.join('') + tInfo.join('')
            + Ys.map((a, i) => `<div class="s y hasx">${i === 0 && Y.length > 1 ? `<button type="button" class="l" data-asmore>${annStripMore ? '▴ less' : `+${Y.length - 1} more ▾`}</button>` : ''}<span class="p">📢 HEART BREAKERS</span>${esc(a.text)}<span class="by">— ${by(a) || 'Leadership'}</span><button type="button" class="x" data-asx="${esc(a.id)}" title="Dismiss">✕</button></div>`).join('');
        if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
        stripCol(box);
    }
    function stripCol(box) {
        box = box || document.getElementById('hbs-annstrip'); if (!box || !box.parentElement) return;
        const cw = document.querySelector('.content-wrapper');
        const r = cw && cw.getBoundingClientRect();
        if (!r || !r.width) { if (box.classList.contains('hbs-col')) { box.classList.remove('hbs-col'); box.style.removeProperty('margin-left'); box.style.removeProperty('width'); } return; }
        const pr = box.parentElement.getBoundingClientRect(), ml = Math.round(r.left - pr.left) + 'px', w = Math.round(r.width) + 'px';
        if (!box.classList.contains('hbs-col')) box.classList.add('hbs-col');
        if (box.style.marginLeft !== ml) box.style.marginLeft = ml;
        if (box.style.width !== w) box.style.width = w;
    }
    { let rT = 0; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { try { stripCol(); } catch (e) {   } }, 150); }); }
    async function annPoll() {
        if (!me || document.visibilityState !== 'visible') return;
        if (!collapsed) return;
        if (Date.now() - nowAt < 60000) return;
        const c = store.get(K.annCache, null);
        if (!nowData && c && Date.now() - num(c.at) < 60000) { nowAt = num(c.at); return; }
        nowAt = Date.now();
        try { nowData = await live('now'); annSave(); } catch (e) {   }   // [HB Suite] Hub API — op live "now" (announcement strips, panel closed)
        drawAnn();
    }
    async function annRefresh() {
        if (!me) return;
        nowAt = Date.now(); delete liveMemo.now;
        try { nowData = await live('now'); annSave(); } catch (e) { return; }   // [HB Suite] Hub API — op live "now" (announcement changed - push note)
        drawChips();
    }
    const annSave = () => { if (nowData) { const w = nowData.war;
        store.set(K.annCache, { at: Date.now(), list: Array.isArray(nowData.announces) ? nowData.announces : nowData.announce ? [nowData.announce] : [],
            war: w ? { id: w.id, kind: w.kind, opponent: w.opponent, start: w.start, end: w.end, our: w.our, their: w.their, target: w.target, target_orig: w.target_orig, opponent_id: w.opponent_id, termed: w.termed || null } : null }); } };
    const termWarAny = () => (nowData && nowData.war) || (store.get(K.annCache, null) || {}).war || null;
    const termAtk = { fid: 0, at: 0, m: null, busy: false };
    function termAtkLoad(fid) {
        if (termAtk.busy || (termAtk.fid === fid && Date.now() - termAtk.at < 30000) || document.visibilityState !== 'visible') return;
        if (wt.mem && wt.fid === fid && Date.now() - wt.memAt < 60000) { termAtk.fid = fid; termAtk.at = Date.now(); termAtk.m = wt.mem; return; }
        termAtk.busy = true; termAtk.at = Date.now();
        // [HB Suite] Hub API — op "war_feed" get (attack-page termed warning): the enemy list other Suites already read (no Torn call)
        hub('war_feed', { do: 'get', fid }).then(r => { if (r && Array.isArray(r.members)) { termAtk.fid = fid; termAtk.m = r.members; } })
            .catch(() => {}).then(() => { termAtk.busy = false; });
    }
    const termAtkLA = {};
    function termAtkPeek(pid) {
        const c = termAtkLA[pid];
        if ((!c || (!c.busy && Date.now() - c.at > 30000)) && getKey() && document.visibilityState === 'visible') {
            const n = termAtkLA[pid] = Object.assign({}, c || {}, { busy: true, at: Date.now() });
            // [HB Suite] Torn API — user/{id}?selections=profile (attack-page termed warning): the target's online state now
            tornGet(`https://api.torn.com/user/${pid}?selections=profile`).then(d => {
                const la = d && d.last_action;
                if (la) Object.assign(n, { ok: true, la: String(la.status || '').toLowerCase(), lt: num(la.timestamp), fid: num(d.faction && d.faction.faction_id), name: String(d.name || '') });
            }).catch(() => {}).then(() => { n.busy = false; n.at = Date.now(); try { termAtkDraw(); } catch (e) {   } });
        }
        return c && c.ok ? c : null;
    }
    function termWarn(o) {
        const path = location.pathname, q = new URLSearchParams(location.search);
        if (o.T.noTravel && o.started && (/travelagency\.php/.test(path) || q.get('sid') === 'travel')) return 'No travelling - agreed in the terms.';
        return '';
    }
    const termNowAny = () => { const W = termWarAny(); return W ? termState(W) : null; };
    function termBad(tid, domOn) {
        const W = termWarAny(), o = W ? termState(W) : null; if (!o || !o.T.offOnly) return null;
        const idleMin = Math.max(1, num(o.T.idleMin) || 20);
        if (domOn === 'online') return { kind: 'online', mins: null, idleMin };
        if (domOn === 'offline') return null;
        const fid = num(W.opponent_id); if (fid) termAtkLoad(fid);
        const L = termAtk.fid === fid && termAtk.m ? termAtk.m : wt.fid === fid ? wt.mem : null;
        const x = L ? L.find(m => num(m.pid) === num(tid)) : null;
        if (!x) return domOn === 'idle' ? { kind: 'idle', mins: null, idleMin } : null;
        if (termAllowed(x, o)) return null;
        const la = String(x.la || '').toLowerCase();
        return { kind: la === 'idle' ? 'idle' : 'online', mins: la === 'idle' && num(x.lt) ? Math.floor((Date.now() / 1000 - num(x.lt)) / 60) : null, idleMin };
    }
    let termAtkClosed = '';
    function termAtkCase() {
        const path = location.pathname, q = new URLSearchParams(location.search);
        if (!me || !((q.get('sid') === 'attack' && /page\.php/.test(path)) || /loader\.php/.test(path))) return null;
        const W = termWarAny(), o = W ? termState(W) : null; if (!o) return null;
        const pid = num(q.get('user2ID')), fid = num(W.opponent_id); if (!pid || !fid) return null;
        termAtkLoad(fid);
        const L = termAtk.fid === fid && termAtk.m ? termAtk.m : wt.fid === fid ? wt.mem : null;
        let x = L ? L.find(m => num(m.pid) === pid) : null;
        const F = termAtkPeek(pid);
        if (F && (x || F.fid === fid)) x = Object.assign({ pid, name: F.name }, x || {}, { la: F.la, lt: F.lt });
        if (!x) return null;
        const name = String(x.name || 'This player');
        if (o.started && o.halt) return { o, pid, name, kind: 'stop' };
        if (termAllowed(x, o)) return null;
        const la = String(x.la || '').toLowerCase(), mins = la === 'idle' && num(x.lt) ? Math.floor((Date.now() / 1000 - num(x.lt)) / 60) : null;
        return { o, pid, name, kind: la === 'idle' ? 'idle' : 'online', mins };
    }
    function termMedLeft(o, pid) {
        const d = HBC && HBC.moMine();
        return d && num(d.tid) === num(pid) ? Math.max(0, num(d.until) - Date.now()) : 0;
    }
    function termAtkDraw() {
        let zone = document.getElementById('hbs-tatk');
        const c = termAtkCase();
        if (!c || termAtkClosed === `${c.pid}:${c.kind}`) { if (zone) zone.remove(); return; }
        const boxes = document.querySelectorAll('[class*="player___"]');
        let host = boxes[boxes.length - 1], win = host && host.querySelector('[class*="playerWindow___"]');
        const fixed = !host || !win || win.offsetWidth < 140 || win.offsetHeight < 120;
        if (fixed) { host = document.body; win = null; }
        else if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        if (!zone || zone.parentNode !== host) {
            if (zone) zone.remove();
            zone = document.createElement('div'); zone.id = 'hbs-tatk'; host.appendChild(zone);
            zone.addEventListener('click', e => {
                const b = e.target.closest('[data-tak]'); if (!b) return;
                e.preventDefault(); e.stopPropagation();
                const cc = termAtkCase(); if (!cc) return;
                if (b.dataset.tak === 'close') termAtkClosed = `${cc.pid}:${cc.kind}`;
                if (b.dataset.tak === 'med' || b.dataset.tak === 'show') {
                    if (!HBC) toast('Calling isn\'t connected yet - try again in a moment.', true);
                    else if (b.dataset.tak === 'med') HBC.doMo(cc.pid, cc.name); else HBC.doMoEnd();
                }
                zone.dataset.sig = ''; termAtkDraw();
            });
        }
        zone.classList.toggle('fixed', fixed);
        let wr = { height: 0 };
        if (fixed) { ['left', 'top', 'width', 'height'].forEach(k => zone.style.removeProperty(k)); }
        else { const hr = host.getBoundingClientRect(); wr = win.getBoundingClientRect();
            Object.assign(zone.style, { left: (wr.left - hr.left) + 'px', top: (wr.top - hr.top) + 'px', width: wr.width + 'px', height: wr.height + 'px' }); }
        const o = c.o, left = c.kind === 'stop' ? 0 : termMedLeft(o, c.pid), side = o.win ? 'Termed win' : 'Termed loss';
        let html;
        if (left > 0) {
            zone.className = 'pill' + (fixed ? ' fixed' : '');
            html = `<div class="hbs-tpill"><span>${RX} Your med-out deal with <b>${esc(c.name)}</b> · ${Math.max(1, Math.ceil(left / 60000))}m left</span><button type="button" data-tak="show">End</button></div>`;
        } else {
            zone.className = fixed ? 'fixed' : '';
            zone.style.paddingTop = fixed ? '' : Math.round(wr.height * 0.5) + 'px';
            const idleMin = int(o.T.idleMin || 20);
            const msg = c.kind === 'stop' ? `<b>We've reached our score.</b> ${o.decay ? `The war ends ${o.over ? '~' : ''}${esc(tLoc(o.ends))}.` : 'They finish the war.'}`
                : c.kind === 'idle' ? (c.mins != null ? `<b>${esc(c.name)} has been idle ${c.mins} min.</b> Idle counts as offline after ${idleMin} min - ${Math.max(1, num(idleMin) - c.mins)} more minute${num(idleMin) - c.mins === 1 ? '' : 's'}.`
                                                      : `<b>${esc(c.name)} is idle.</b> The terms allow offline targets only (idle ${idleMin}+ min counts as offline).`)
                : `<b>${esc(c.name)} is ONLINE.</b> The terms allow offline targets only (idle ${idleMin}+ min counts as offline).`;
            const others = c.kind === 'stop' || !HBC ? [] : HBC.moAll().filter(d => num(d.tid) === num(c.pid) && d.pid !== me.id);
            html = `<div class="hbs-tcard"><button type="button" class="x" data-tak="close" title="Close">✕</button>
                <div class="h">${c.kind === 'stop' ? '✋ STOP ATTACKING' : '⛔ DO NOT ATTACK'}</div><div class="m">${msg}</div>
                ${others.length ? `<div class="m">${RX} Med-out deal: <b>${others.map(d => esc(d.name)).join(', ')}</b> - not you.</div>` : ''}
                <div class="b">${c.kind === 'stop' ? '' : '<button type="button" class="mo" data-tak="med">' + RX + ' Med-Out Deal?<small>(Hide for 30m)</small></button>'}<button type="button" data-tak="close">Close</button></div>
                <div class="f">⚖ ${side}${o.started ? '' : ` · the war starts ${esc(tLoc(o.st))}`} · a warning only - Torn still lets you attack</div></div>`;
        }
        if (zone.dataset.sig !== html) { zone.dataset.sig = html; zone.innerHTML = html; }
    }
    function termStripHtml() {
        if (!me) return '';
        const W = termWarAny(), o = W ? termState(W) : null; if (!o) return '';
        let h = '';
        if (o.T.strip !== false && String(store.get(K.termHide, '')) !== String(o.T.id))
            h += `<div class="s t${o.started && o.halt ? ' stop' : ''} hasx"><span class="p">⚖ ${o.win ? 'TERMED WIN' : 'TERMED LOSS'}</span>${esc(termLine(o))}<button type="button" class="x" data-tsx="${esc(String(o.T.id))}" title="Hide until the next termed war">✕</button></div>`;
        const w = termWarn(o);
        if (w) h += `<div class="s t warn"><span class="p">⚠ TERMED WAR</span>${w}</div>`;
        return h;
    }
    const TW_MIN = 'hbs_tcard_min';
    function termFinal(o) {
        const need = o.decay ? o.needEnd : o.needNow; if (!o.orig || !need) return null;
        if (o.win) { const them = Math.max(o.their, o.agreed); return { us: o.decay ? Math.max(o.our, them + need) : them + need, them, approx: !o.decay }; }
        const us = Math.max(o.our, o.agreed); return { us, them: Math.max(o.their, us + need), approx: !o.decay };
    }
    function termWarCardHtml(o, W) {
        const F = termFinal(o), min = !!store.get(TW_MIN, false), en = esc(W.opponent || 'Enemy'), OUR = 'HEART BREAKERS';
        const ap = F && F.approx ? '~' : '';
        const exp = F ? `<span class="them">${en} <b>${ap}${int(F.them)}</b></span><span class="da">–</span><span class="us"><b>${ap}${int(F.us)}</b> ${OUR}</span>` : '<span>shows once Torn sets the target</span>';
        const T = o.T, chips = [];
        if (T.offOnly) chips.push(`🟢 Offline only (idle ${int(T.idleMin || 20)}+ min)`);
        if (T.noTravel) chips.push('✈ No travelling');
        if (T.noHosp) chips.push('🏥 No self-hosp');
        if (T.custom) chips.push('📝 ' + esc(T.custom));
        const tile = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
        const tl = [tile(int(o.win ? o.their : o.our), o.win ? 'Their score' : 'Our score'), tile(int(o.agreed), 'Agreed')].concat(o.decay
            ? [tile(int(o.win ? o.stop : o.stopW), o.win ? 'Our stop score' : 'Their stop score'), tile(esc(tLoc(o.ends)), o.over ? 'Ends (new)' : 'Ends')]
            : [tile(int(o.needNow), 'Lead needed'), tile(o.win ? 'We finish' : 'They finish', 'Max score')]).join('');
        const L = HBC ? HBC.moAll().sort((x, y) => (y.pid === num(me && me.id)) - (x.pid === num(me && me.id)) || num(y.until) - num(x.until)) : [];
        const left = d => HBC && HBC.moLeftMin ? HBC.moLeftMin(d) : Math.max(1, Math.ceil((num(d.until) - Date.now()) / 60000));
        const mo = `<div class="mo"><div class="h"><b>${RX} Med-out deals</b><small>${L.length ? L.length + ' active · ' : ''}30 min each</small></div>${L.length
            ? `<div class="grid">${L.map(d => { const m = left(d); return `<div class="r${d.pid === num(me && me.id) ? ' me' : ''}"><span class="us">${esc(d.name)}</span><span class="ar">↔</span><span class="en">${esc(d.tname)}</span><span class="t${m <= 5 ? ' low' : ''}">${m}m</span></div>`; }).join('')}</div>`
            : '<div class="none">None right now.</div>'}</div>`;
        return `<div class="hbs-tw${min ? ' min' : ''}${o.started && o.halt ? ' stop' : ''}"><div class="r1"><span class="nm"><b>⚖ Termed war</b> <span class="vs">vs ${en}</span></span>
            <span class="ex"><small>Expected final</small>${F ? `<span class="rows"><span class="them">${en}</span><b>${ap}${int(F.them)}</b><span class="us">${OUR}</span><b>${ap}${int(F.us)}</b></span>` : exp}</span>
            <span class="rt"><span class="bd ${o.win ? 'w' : 'l'}">${o.win ? 'TERMED WIN' : 'TERMED LOSS'}</span><button type="button" class="mn" data-twmin>${min ? '▾ Show' : '▴ Hide'}</button></span></div>
            ${ffsSeen() ? '<div class="cmp"><button type="button" class="cp" data-twcmp>⇄ Compare activity</button></div>' : ''}
            <div class="now"><small>Right now</small><b>${esc(termLine(o))}</b><div class="xf">Expected final: ${exp}</div></div>
            <div class="tl">${tl}</div>
            ${chips.length ? `<div class="tm">${chips.map(c => `<span>${c}</span>`).join('')}</div>` : ''}${mo}</div>`;
    }
    let twSeen = { on: false, at: 0 };
    const ffsSeen = () => { if (store.get('hbs_ffs_seen', 0)) return true;
        if (document.querySelector('[class*="_ff-filter-box"], .ff-column, .ffscouter-cell, .ffscouter-header')) { store.set('hbs_ffs_seen', 1); return true; } return false; };
    function ffCompare() {
        const f = [...document.querySelectorAll('button')].find(x => /Compare Activity/i.test(x.textContent) && !x.closest('#hbs-panel, #hbs-twcard, #hbf-panel'));
        // [HB Suite] FFScouter — presses FFScouter's own "Compare Activity" (FFScouter does the rest)
        if (f) f.click(); else toast("FFScouter's Compare activity is on Torn's war page - open the war list, then tap it again.", true);
    }
    const warNorm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
    function warPageOurs() {
        const W = warNow(); if (!W) return nowData || store.get(K.annCache, null) ? false : null;
        const host = twAnchor(), ttl = host && host.querySelector(':scope > [class*="descTitle___"]');
        const t = warNorm(ttl && ttl.textContent), opp = warNorm(W.opponent);
        if (!t || !opp || opp === '?') return null;
        return t.includes(opp);
    }
    const twAnchor = () => { const cat = document.getElementById('cat-war-status-bar'); return cat ? cat.parentNode : document.querySelector('.faction-war-info, [class*="factionWarInfo___"]'); };
    function termWarCardDraw() {
        const host = /factions\.php/.test(location.href) ? twAnchor() : null;
        const ours = host && (warPageOurs() === true || (warPageOurs() == null && HBC && HBC.ourWar && HBC.ourWar()));
        const W = me && ours ? termWarAny() : null, o = W ? termState(W) : null;
        let box = document.getElementById('hbs-twcard');
        twSeen = { on: !!(o && host), at: me && host ? Date.now() : 0 };
        if (!o || !host) { if (box) box.remove(); document.body.classList.remove('hbs-tw-on'); return; }
        if (!document.getElementById('hbs-twcss')) { const st = document.createElement('style'); st.id = 'hbs-twcss'; st.textContent = `
            body.hbs-tw-on #cat-war-status-bar{display:none !important;}
            #hbs-twcard{display:block;width:100%;box-sizing:border-box;margin:6px 0;container-type:inline-size;}
            .hbs-tw{background:linear-gradient(160deg,#14233a,#12161c);border:1px solid #3d7bd1;border-radius:9px;padding:8px 10px;color:#d6e9ff;font:12px/1.35 Arial,sans-serif;text-align:center;box-sizing:border-box;}
            .hbs-tw.stop{border-color:#e0a03a;}
            .hbs-tw b{color:#fff;}
            .hbs-tw .r1{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;}
            .hbs-tw .nm{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} .hbs-tw .vs{color:#9cb4d6;}
            .hbs-tw .rt{display:flex;align-items:center;flex:0 0 auto;}
            .hbs-tw .bd{display:inline-block;font:700 10px/1.7 Arial,sans-serif;border-radius:4px;padding:0 7px;letter-spacing:.04em;background:#2f6fd0;color:#fff;} .hbs-tw .bd.l{background:#8a4fd0;}
            .hbs-tw .mn *{pointer-events:none;} .hbs-tw .mn{display:inline-flex;align-items:center;gap:4px;background:#FFB454;border:0;color:#1a1206;border-radius:6px;padding:2px 9px;font:bold 11px/18px Arial,sans-serif;margin-left:8px;cursor:pointer;touch-action:manipulation;}
            .hbs-tw .ex{display:none;flex-direction:column;align-items:center;gap:3px;font-size:12px;min-width:0;}
            .hbs-tw.min .ex{display:flex;flex:1 1 100%;} .hbs-tw.min .nm{display:none;} .hbs-tw.min > :not(.r1):not(.cmp){display:none !important;}
            .hbs-tw .cmp{display:flex;justify-content:center;margin-top:6px;}   /* (0.3.41) ⇄ Compare activity - under the top line, minimized too */
            .hbs-tw .cmp .cp{background:transparent;color:#8fb0ff;border:1px solid #8fb0ff;border-radius:6px;font:bold 11px/18px Arial,sans-serif;padding:1px 10px;cursor:pointer;touch-action:manipulation;}
            .hbs-tw.min .rt{flex:1 1 100%;justify-content:center;margin-top:4px;}
            /* (0.3.41, user: "Each team and score should have its own row.") minimized: one row per faction - name, then score */
            .hbs-tw .ex .rows{display:grid;grid-template-columns:auto auto;column-gap:14px;row-gap:2px;align-items:baseline;}
            .hbs-tw .ex .rows > span{text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60vw;} .hbs-tw .ex .rows > b{text-align:right;white-space:nowrap;}
            .hbs-tw .them{color:#ff9b9b;} .hbs-tw .us{color:#9be7ad;} .hbs-tw .da{color:#6b86ad;margin:0 4px;} .hbs-tw .ex .da{margin:0;}
            .hbs-tw .ex b{font-size:14px;} .hbs-tw .ex small{color:#9cb4d6;font-size:10px;text-transform:uppercase;letter-spacing:.04em;}
            .hbs-tw .now{margin:5px 0 6px;font-size:13px;}
            .hbs-tw .now small{display:block;font-size:10px;color:#9cb4d6;text-transform:uppercase;letter-spacing:.05em;}
            .hbs-tw .now .xf{font-size:11px;color:#9cb4d6;margin-top:2px;}
            .hbs-tw .tl{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:6px;}
            .hbs-tw .tl div{background:#0f1a2a;border:1px solid #27466f;border-radius:7px;padding:4px;min-width:0;}
            .hbs-tw .tl b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
            .hbs-tw .tl span{display:block;font-size:9px;color:#9cb4d6;text-transform:uppercase;letter-spacing:.04em;}
            .hbs-tw .tm{display:flex;justify-content:center;gap:5px;flex-wrap:wrap;font-size:11px;}
            .hbs-tw .tm span{background:rgba(61,123,209,.18);border:1px solid rgba(61,123,209,.45);border-radius:10px;padding:0 7px;}
            .hbs-tw .mo{margin-top:7px;border-top:1px solid rgba(61,123,209,.35);padding-top:6px;}
            .hbs-tw .mo .h{display:flex;justify-content:center;align-items:center;gap:8px;font-size:11px;color:#c9b6ff;margin-bottom:3px;} .hbs-tw .mo .h b{color:#e4d4ff;} .hbs-tw .mo .h small{color:#9a8cc4;}
            .hbs-tw .mo .grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;}
            .hbs-tw .mo .r{display:flex;justify-content:center;align-items:center;gap:4px;padding:2px 6px;border-radius:6px;background:rgba(180,140,255,.08);font-size:11px;white-space:nowrap;min-width:0;}
            .hbs-tw .mo .r .us,.hbs-tw .mo .r .en{overflow:hidden;text-overflow:ellipsis;min-width:0;font-weight:bold;}
            .hbs-tw .mo .r .en{color:#ff9b9b;} .hbs-tw .mo .r .ar{color:#b48cff;} .hbs-tw .mo .r .t{color:#c9b6ff;font-size:10px;flex:0 0 auto;margin-left:2px;}
            .hbs-tw .mo .r.me{background:rgba(87,217,138,.12);outline:1px solid rgba(87,217,138,.35);} .hbs-tw .mo .r .t.low{color:#FFB454;}
            .hb-rx{display:inline-flex !important;align-items:center;justify-content:center;width:13px;height:13px;color:#e3242b !important;background:#fff;border-radius:3px;font:900 11px/1 Arial,sans-serif !important;vertical-align:-2px;margin:0 1px;flex:0 0 auto;text-decoration:none;pointer-events:none;}
            .hbs-tw .mo .none{font-size:11px;color:#9a8cc4;text-align:center;}
            @container (max-width:560px){ .hbs-tw .mo .grid{grid-template-columns:repeat(2,minmax(0,1fr));} .hbs-tw .tl b{font-size:12px;} .hbs-tw .tl span{font-size:8px;} .hbs-tw .vs{display:none;} }
            @media (max-width:600px){ .hbs-tw .mo .grid{grid-template-columns:repeat(2,minmax(0,1fr));} }`;
            document.head.appendChild(st); }
        if (!box) { box = document.createElement('div'); box.id = 'hbs-twcard';
            const toggle = () => { store.set(TW_MIN, !store.get(TW_MIN, false)); box.dataset.sig = ''; termWarCardDraw(); };
            let dn = null, skip = 0;
            const act = el => el.closest('[data-twmin]') ? toggle : el.closest('[data-twcmp]') ? ffCompare : null;
            box.addEventListener('pointerdown', ev => { dn = ev.pointerType === 'mouse' ? null : { x: ev.clientX, y: ev.clientY, t: Date.now(), on: act(ev.target) }; }, { passive: true });
            box.addEventListener('pointerup', ev => { const d = dn; dn = null; if (!d || !d.on) return;
                if (Math.abs(ev.clientX - d.x) > 12 || Math.abs(ev.clientY - d.y) > 12 || Date.now() - d.t > 900) return;
                skip = Date.now() + 1500; d.on(); });
            box.addEventListener('click', ev => { const f = act(ev.target); if (!f) return; ev.preventDefault(); ev.stopPropagation();
                if (Date.now() < skip) { skip = 0; return; } f(); }); }
        const ttl = host.querySelector(':scope > [class*="descTitle___"]');
        if (ttl ? ttl.nextSibling !== box : host.lastChild !== box) host.insertBefore(box, ttl ? ttl.nextSibling : null);
        if (!document.body.classList.contains('hbs-tw-on')) document.body.classList.add('hbs-tw-on');
        const html = termWarCardHtml(o, W);
        if (box.dataset.sig !== html) { box.dataset.sig = html; box.innerHTML = html; }
    }
    (function termCardWatch() {
        if (!/factions\.php/.test(location.href) || !window.MutationObserver) return;
        let q = false;
        const check = () => { q = false;
            const host = twAnchor(); if (!host) return;
            if (!twSeen.on && Date.now() - twSeen.at < 2000) return;
            const box = document.getElementById('hbs-twcard');
            const ttl = host.querySelector(':scope > [class*="descTitle___"]');
            if (!box || (ttl ? ttl.nextSibling !== box : host.lastChild !== box) || !document.body.classList.contains('hbs-tw-on')) { try { termWarCardDraw(); } catch (e) {   } } };
        const queue = () => { if (!q) { q = true; requestAnimationFrame(() => { check(); attach(); }); } };
        const boxMo = new MutationObserver(queue);
        const findMo = new MutationObserver(() => { if (twAnchor()) queue(); });
        let watched = null, finding = false;
        function attach() {
            const info = twAnchor();
            if (info && info.isConnected) {
                if (watched === info) return;
                boxMo.disconnect(); watched = info;
                boxMo.observe(info, { childList: true });
                if (info.parentNode) boxMo.observe(info.parentNode, { childList: true });
                if (finding) { findMo.disconnect(); finding = false; }
            } else {
                if (watched) { boxMo.disconnect(); watched = null; }
                if (!finding) { findMo.observe(document.body, { childList: true, subtree: true }); finding = true; }
            }
        }
        attach(); check();
    })();
    setInterval(() => { try { annStripDraw(); } catch (e) {   } try { termAtkDraw(); } catch (e) {   } try { termWarCardDraw(); } catch (e) {   } annPoll().catch(() => {}); }, 2000);
    let armS = null, armAt = 0, armMsg = '';
    const armMoney = n => { n = num(n); return '$' + (n >= 1e9 ? (n / 1e9).toFixed(2) + 'b' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'm' : n >= 1e5 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k' : String(Math.round(n))); };
    const armAlertOn = () => store.get(K.armAlert, true) !== false;
    function armHomeLine() {
        const a = nowData && nowData.armory;
        if (!me || !me.leader || !a || !(a.low > 0) || !armAlertOn()) return '';
        return `<div class="hbs-armal" data-armgo title="Open the Armory tab"><span>⚠ <b>Armory: ${int(a.low)} item${a.low === 1 ? '' : 's'} low</b><small>${esc((a.names || []).join(', '))}</small></span><b>${a.cost ? armMoney(a.cost) : ''}</b></div>`;
    }
    document.addEventListener('click', e => {
        if (!(e.target && e.target.closest && e.target.closest('#hbs-panel [data-armgo]'))) return;
        tab = 'armory'; store.set(K.tab, tab); showSettings = false; render();
    });
    async function armHtml() {
        if (!me.leader) return '<div class="hbs-empty">Leaders only.</div>';
        // [HB Suite] Hub API — op live "armory" (leaders: the Hub's armory reading; no Torn call from this script)
        // (0.2.80) [HB Suite] Hub API — op "armory_now" (leaders): the Hub reads the armory now if its reading is over
        if (!armS || Date.now() - armAt > 60000) { try { delete liveMemo.armory;
            let d = await hub('armory_now').catch(() => null); if (!d || !Array.isArray(d.rows)) d = await live('armory');
            armS = d; armAt = Date.now(); } catch (e) { return `<div class="hbs-empty">${esc(e.message)}</div>`; } }
        const R = armS.rows || [], armMsgNow = armMsg; armMsg = '';
        if (!armS.at || !R.length) return '<div class="hbs-empty">No armory reading yet - the Hub checks the armory every few minutes.</div>';
        const lowR = R.filter(r => r.short > 0), okR = R.filter(r => !(r.short > 0));
        const blood = lowR.filter(r => r.group === 'blood'), lines = lowR.filter(r => r.group !== 'blood').map(r => ({ name: r.name, det: `${int(r.qty)} / ${int(r.min)}`, cost: r.cost,
            tip: `Short ${int(r.short)}${r.price != null ? ' · ' + armMoney(r.price) + ' each' : ' · no market value yet'}` }));
        if (blood.length) lines.push({ name: 'Blood bags', det: blood.map(r => `${r.label} ${int(r.qty)}`).join(' · '), cost: blood.some(r => r.cost == null) ? null : blood.reduce((a, r) => a + r.cost, 0),
            tip: `Short ${int(blood.reduce((a, r) => a + r.short, 0))} across ${blood.length} type${blood.length === 1 ? '' : 's'} · minimum ${[...new Set(blood.map(r => int(r.min)))].join(' / ')} each` });
        lines.sort((a, b) => num(b.cost) - num(a.cost));
        const head = lines.length
            ? `<div class="hbs-armhd"><b class="hbs-bad">${lines.length} low</b> · restock about <b style="color:#FFB454">${armMoney(armS.cost)}</b>${armS.unpriced ? ` <small>(+ ${int(armS.unpriced)} without a market value)</small>` : ''}</div>`
            : '<div class="hbs-armhd"><b class="hbs-good">✓ Every key item is stocked</b></div>';
        const row = l => `<div class="hbs-li" title="${esc(l.tip)}"><span>${esc(l.name)} <span class="hbs-bad">${esc(l.det)}</span><small class="hbs-armtip">${esc(l.tip)}</small></span><b style="color:#FFB454;white-space:nowrap">${l.cost == null ? '-' : armMoney(l.cost)}</b></div>`;
        const okList = armCatOrder.filter(c => okR.some(r => (r.cat || 'medical') === c)).map(c => { const L = okR.filter(r => (r.cat || 'medical') === c), k = 'armok:' + c;
            return `<div class="hbs-armcat" data-toggle="${k}"><b>${open[k] ? '▾' : '▸'} ${ARM_CAT_N[c] || c}</b><span>${L.length}</span></div>`
                + (open[k] ? L.map(r => `<div class="hbs-li"><span>${esc(r.group === 'blood' ? 'Blood bag ' + r.label : r.name)}</span><span class="hbs-good" style="white-space:nowrap">${int(r.qty)} / ${int(r.min)}</span></div>`).join('') : ''); }).join('');
        const mins = armMinsHtml();
        return `<div class="hbs-card">${head}${lines.map(row).join('')}
                <div class="hbs-actions"><button type="button" class="hbs-btn hbs-ghost" data-armnow>↻ Check now</button></div>
                <div class="hbs-hint" style="text-align:left">Checked ${ago(Math.floor(armS.at / 1000))}${armS.stale ? ' (the Hub couldn\'t read the armory just now)' : ''} · read when you open this, on Check now, and every 3 minutes in the background · cost = the shortfall × Torn's market value${armS.prices_at ? ' (prices from ' + ago(Math.floor(armS.prices_at / 1000)) + ')' : ''}.</div>
                ${armMsgNow ? `<div class="hbs-hint hbs-good" style="text-align:left">${esc(armMsgNow)}</div>` : ''}</div>`
            + (okR.length ? cFold('armok', '✅', `${okR.length} item${okR.length === 1 ? '' : 's'} stocked`, '', okList, false, false) : '')
            + cFold('armset', '🎯', 'Minimum stock', 'leaders', mins, false, false)
            + `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">🔔 Low-stock line on Home</span><button type="button" class="hbs-btn ${armAlertOn() ? '' : 'hbs-ghost'}" data-armalert>${armAlertOn() ? 'On' : 'Off'}</button></div>
                <div class="hbs-hint" style="text-align:left">Your own choice on this device - other leaders set theirs. ${armAlertOn() ? 'Home shows a line when a key item is under its minimum.' : 'Home stays quiet; this tab still shows everything.'}</div></div>`;
    }
    const armCatOrder = ['drugs', 'medical', 'boosters', 'temporary', 'weapons', 'armor', 'utilities'];
    const ARM_CAT_N = { drugs: '💊 Drugs', medical: '🩸 Medical', boosters: '🍺 Boosters', temporary: '💣 Temporary', weapons: '🔫 Weapons', armor: '🛡 Armor', utilities: '🧰 Utilities' };
    let armEd = null, armCat = null, armCatBusy = false, armAddSel = { cat: 'medical', q: '', id: 0 };
    function armEdInit() {
        if (armEd) return armEd;
        const R = (armS && armS.rows) || [], min = Object.assign({}, (armS && armS.mins) || {});
        R.forEach(r => { min[r.key] = r.min; });
        armEd = { min, removed: ((armS && armS.removed) || []).slice(), custom: R.filter(r => r.custom).map(r => ({ id: r.id, name: r.name, cat: r.cat, price: r.price })), dirty: false };
        return armEd;
    }
    function armEntries() {
        const E = armEdInit(), R = (armS && armS.rows) || [], out = [], rm = new Set(E.removed);
        const BI = (armS && armS.builtins) || R.filter(r => !r.custom), qtyOf = k => { const r = R.find(x => x.key === k); return r && !r.pending ? r.qty : null; };
        const blood = BI.filter(r => r.group === 'blood');
        BI.filter(r => r.group !== 'blood' && !rm.has(r.key)).forEach(r => out.push({ key: r.key, name: r.name, cat: r.cat || 'medical', qty: qtyOf(r.key) }));
        if (blood.length && !rm.has('blood')) out.push({ key: 'blood', name: `Blood bags · ${blood.length} types`, cat: 'medical', qty: null, keys: blood.map(r => r.key), each: true });
        E.custom.forEach(c => { const r = R.find(x => x.key === 'i' + c.id); out.push({ key: 'i' + c.id, name: c.name, cat: c.cat, qty: r && !r.pending ? r.qty : null, custom: true }); });
        return out;
    }
    const armRemovedNames = () => { const E = armEdInit(), R = (armS && armS.builtins) || (armS && armS.rows) || [];
        return E.removed.map(k => k === 'blood' ? { k, n: 'Blood bags' } : { k, n: (R.find(r => r.key === k) || {}).name || k }); };
    function armMinsHtml() {
        const E = armEdInit(), ent = armEntries();
        const minOf = e => e.key === 'blood' ? (E.min[e.keys[0]] != null ? E.min[e.keys[0]] : 250) : (E.min[e.key] != null ? E.min[e.key] : 0);
        let h = `<div class="hbs-hint" style="text-align:left;margin:0 0 4px">The stock level each item should stay above. Saved for every leader - nothing changes until you press Save changes.</div>`;
        Object.keys(ARM_CAT_N).forEach(c => { const L = ent.filter(e => e.cat === c); if (!L.length) return;
            const k = 'armset:' + c;
            h += `<div class="hbs-armcat" data-toggle="${k}"><b>${open[k] ? '▾' : '▸'} ${ARM_CAT_N[c]}</b><span>${L.length}</span></div><div${open[k] ? '' : ' style="display:none"'}>`
                + L.map(e => `<div class="hbs-armrow"><span>${esc(e.name)}${e.qty != null ? `<small>stock ${int(e.qty)}</small>` : e.each ? '<small>each</small>' : '<small>read on save</small>'}</span>
                    <input type="number" class="hbs-input" inputmode="numeric" min="0" max="1000000" step="1" value="${String(minOf(e))}" data-armmin2="${esc(e.key)}">
                    <button type="button" class="hbs-armx" data-armrm="${esc(e.key)}" title="Remove ${esc(e.name)}"><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>`).join('') + '</div>'; });
        if (!ent.length) h += '<div class="hbs-hint">No items tracked - add one below.</div>';
        const rmd = armRemovedNames();
        if (rmd.length) h += `<div class="hbs-hint" style="text-align:left;margin-top:6px">Removed (tap to undo): ${rmd.map(x => `<span class="hbs-armrm" data-armun="${esc(x.k)}">↺ ${esc(x.n)}</span>`).join('')}</div>`;
        h += `<div class="hbs-armadd"><div style="color:var(--acc);font-weight:700">＋ Add item</div>
            <div class="hbs-hint" style="text-align:left;margin:4px 0 0">Category</div>
            <select class="hbs-input" data-armcat>${Object.keys(ARM_CAT_N).map(c => `<option value="${c}"${armAddSel.cat === c ? ' selected' : ''}>${ARM_CAT_N[c].replace(/^\S+\s/, '')}</option>`).join('')}</select>
            <div class="hbs-hint" style="text-align:left;margin:6px 0 0">Item</div>
            <input class="hbs-input" data-armq placeholder="Search ${esc(ARM_CAT_N[armAddSel.cat].replace(/^\S+\s/, ''))} items…" value="${esc(armAddSel.q)}">
            <div class="hbs-armopts" data-armopts><div class="hbs-hint">Loading Torn's item list…</div></div>
            <div class="hbs-row" style="margin-top:6px"><input type="number" class="hbs-input" inputmode="numeric" min="0" max="1000000" step="1" data-armnewmin placeholder="Minimum" style="flex:1">
                <button type="button" class="hbs-btn" data-armadd>Add</button></div></div>
            <div class="hbs-actions"><button type="button" class="hbs-btn" data-armsave>Save changes</button></div>
            ${E.dirty ? '<div class="hbs-hint" style="text-align:left">Unsaved changes.</div>' : ''}`;
        return h;
    }
    function armOptsDraw() {
        const box = bodyEl.querySelector('[data-armopts]'); if (!box) return;
        if (!armCat) {
            if (!armCatBusy) { armCatBusy = true;
                // [HB Suite] Hub API — op "armory_catalog" (leaders: every Torn item of the armoury categories + market value)
                hub('armory_catalog').then(d => { armCat = (d && d.items) || []; }).catch(() => { armCat = []; }).finally(() => { armCatBusy = false; armOptsDraw(); }); }
            return;
        }
        const E = armEdInit(), R = (armS && armS.rows) || [], rm = new Set(E.removed);
        const BI = (armS && armS.builtins) || R.filter(r => !r.custom);
        const tracked = new Set(E.custom.map(c => c.id).concat(BI.filter(r => !rm.has(r.group === 'blood' ? 'blood' : r.key)).map(r => r.id).filter(Boolean)));
        const q = armAddSel.q.trim().toLowerCase();
        const L = armCat.filter(x => x[2] === armAddSel.cat && (!q || x[1].toLowerCase().includes(q)));
        box.innerHTML = L.length ? L.slice(0, 60).map(x => `<button type="button" data-armpick="${x[0]}" class="${armAddSel.id === x[0] ? 'on' : ''}"${tracked.has(x[0]) ? ' disabled' : ''}>
                <span>${esc(x[1])}${tracked.has(x[0]) ? ' · tracked' : ''}</span><small>${x[3] ? armMoney(x[3]) : '-'}</small></button>`).join('')
                + (L.length > 60 ? `<div class="hbs-hint">${L.length - 60} more - type to narrow the list.</div>` : '')
            : `<div class="hbs-hint">${armCat.length ? 'No items match.' : 'Torn\'s item list could not be read - try again later.'}</div>`;
    }
    function armBind() {
        const E = () => armEdInit(), dirty = () => { E().dirty = true; };
        bodyEl.querySelectorAll('[data-armmin2]').forEach(i => i.addEventListener('input', () => { const k = i.dataset.armmin2, v = i.value;
            if (k === 'blood') ((armS && armS.builtins) || (armS && armS.rows) || []).filter(r => r.group === 'blood').forEach(r => { E().min[r.key] = v; }); else E().min[k] = v; dirty(); }));
        bodyEl.querySelectorAll('[data-armrm]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.armrm;
            if (/^i\d+$/.test(k)) E().custom = E().custom.filter(c => 'i' + c.id !== k); else if (!E().removed.includes(k)) E().removed.push(k);
            dirty(); render(true); }));
        bodyEl.querySelectorAll('[data-armun]').forEach(b => b.addEventListener('click', () => { E().removed = E().removed.filter(k => k !== b.dataset.armun); dirty(); render(true); }));
        const cs = bodyEl.querySelector('[data-armcat]');
        if (cs) cs.addEventListener('change', () => { armAddSel = { cat: cs.value, q: '', id: 0 }; render(true); });
        const qi = bodyEl.querySelector('[data-armq]');
        if (qi) qi.addEventListener('input', () => { armAddSel.q = qi.value; armAddSel.id = 0; armOptsDraw(); });
        const ob = bodyEl.querySelector('[data-armopts]');
        if (ob) ob.addEventListener('click', e => { const b = e.target.closest('[data-armpick]'); if (!b || b.disabled) return; armAddSel.id = Number(b.dataset.armpick); armOptsDraw(); });
        const ad = bodyEl.querySelector('[data-armadd]');
        if (ad) ad.addEventListener('click', () => {
            const x = (armCat || []).find(y => y[0] === armAddSel.id), mi = bodyEl.querySelector('[data-armnewmin]'), v = String((mi && mi.value) || '').trim();
            if (!x) { armMsg = 'Pick an item from the list first.'; render(true); return; }
            if (!/^\d+$/.test(v) || +v > 1000000) { armMsg = 'Enter a minimum from 0 to 1,000,000.'; render(true); return; }
            const BI = (armS && armS.builtins) || ((armS && armS.rows) || []).filter(r => !r.custom), bi = BI.find(r => r.id === x[0]);
            if (bi) { const k = bi.group === 'blood' ? 'blood' : bi.key; E().removed = E().removed.filter(y => y !== k); E().min[bi.key] = +v; }
            else if (!E().custom.some(c => c.id === x[0])) { E().custom.push({ id: x[0], name: x[1], cat: x[2], price: x[3] }); E().min['i' + x[0]] = +v; }
            armAddSel.id = 0; armAddSel.q = ''; dirty(); render(true);
        });
        armOptsDraw();
        const nw = bodyEl.querySelector('[data-armnow]');
        if (nw) nw.addEventListener('click', () => { nw.disabled = true; nw.textContent = 'Reading…'; armAt = 0; render(true); });
        const al = bodyEl.querySelector('[data-armalert]');
        if (al) al.addEventListener('click', () => { store.set(K.armAlert, !armAlertOn()); render(true); });
        const sv = bodyEl.querySelector('[data-armsave]');
        if (sv) sv.addEventListener('click', async () => {
            const ed = E(), min = {}; let bad = false;
            Object.entries(ed.min).forEach(([k, v]) => { v = String(v).trim(); if (v === '' || !/^\d+$/.test(v) || +v > 1000000) bad = true; else min[k] = +v; });
            if (bad) { armMsg = 'Enter whole numbers from 0 to 1,000,000.'; render(true); return; }
            sv.disabled = true;
            try {
                // [HB Suite] Hub API — op "armory_cfg" (leaders: the minimum stock per item + (0.3.7) removed built-ins and added items)
                armS = await hub('armory_cfg', { min, removed: ed.removed, custom: ed.custom.map(c => ({ id: c.id })) }); armAt = Date.now(); armEd = null;
                delete liveMemo.armory; delete liveMemo.now; nowAt = 0; refreshNow(true);
                armMsg = 'Changes saved.';
            } catch (e) { armMsg = e.message || 'Could not save.'; }
            render(true);
        });
    }
    let annS = null, annAt = 0, annMsg = '';
    const annAud = a => !a ? '-' : a.all ? 'Everyone' : [a.queue ? 'Chain queue' : '', a.leaders ? 'All leaders' : ''].concat(a.roles || []).filter(Boolean).join(', ');
    async function annHtml() {
        if (!me.leader) return '<div class="hbs-empty">Leaders only.</div>';
        // [HB Suite] Hub API — op "announce" get (leaders: the current announcement, history, positions)
        if (!annS || Date.now() - annAt > 30000) { try { annS = await hub('announce', { do: 'get' }); annAt = Date.now(); } catch (e) { return `<div class="hbs-empty">${esc(e.message)}</div>`; } }
        const max = annS.max || 200, LIM = annS.limit || { urgent: 1, announce: 2 };
        const act = (Array.isArray(annS.list) ? annS.list : annS.cur ? [annS.cur] : []).slice().sort((x, y) => (x.type === 'urgent' ? 0 : 1) - (y.type === 'urgent' ? 0 : 1) || y.at - x.at);
        const hist = (annS.log || []).map(x => `<div class="hbs-li" style="display:block;text-align:left"><span class="hbs-tag ${x.type === 'urgent' ? 'hbs-red' : ''}">${x.type === 'urgent' ? 'Urgent' : 'Announcement'}</span> ${esc(x.text)}
            <div class="hbs-hint" style="text-align:left;margin:2px 0 0">${esc(x.by || '')} · ${fmtD(Math.floor(num(x.at) / 1000))} · ${esc(annAud(x.aud))} · ${esc(x.ended || 'expired')}${x.ended_by ? ' by ' + esc(x.ended_by) : ''}</div></div>`).join('');
        const nU = act.filter(x => x.type === 'urgent').length, nY = act.length - nU;
        return `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">📢 Active now</span><span class="hbs-chip">${nU}/${LIM.urgent} urgent · ${nY}/${LIM.announce} normal</span></div>
                ${act.length ? act.map(c => `<div class="hbs-ann${c.type === 'urgent' ? ' urgent' : ''}" style="margin:6px 0 0">${c.type === 'urgent' ? '🚨' : '📢'} ${esc(c.text)}<small>${esc(c.by || '')} · ${esc(annAud(c.aud))} · ${c.until ? 'expires ' + ocWhen(Math.floor(c.until / 1000)) : 'no expiry'}</small></div>
                    <div class="hbs-actions" style="margin-top:4px"><button type="button" class="hbs-btn hbs-ghost hbs-mini" data-anndel="${esc(c.id)}">Delete</button></div>`).join('') : '<div class="hbs-hint">Nothing is showing right now.</div>'}</div>
            <div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">✍ New announcement</span><span class="hbs-chip" data-anncn>0 / ${max}</span></div>
                <div class="hbs-hint" style="text-align:left">Up to 1 urgent and 2 normal at once - sending another of a kind that's full ends the oldest of that kind. Shown in the Suite and as a strip on every Torn page, within about a minute.</div>
                <textarea class="hbs-input hbs-annbox" data-anntx maxlength="${max}" placeholder="Chain starts at 20:00 TCT - join the queue"></textarea>
                ${sec('Kind')}<div class="hbs-annpick" data-annkind><label class="on"><input type="radio" name="hbs-annk" value="announce" checked> Announcement (yellow, can be dismissed)</label>
                    <label><input type="radio" name="hbs-annk" value="urgent"> Urgent (red, can't be dismissed)</label></div>
                ${sec('Expires')}<select class="hbs-input" data-annhrs></select>
                ${sec('Who sees it')}<div class="hbs-annpick" data-annaud><label class="on"><input type="checkbox" value="all" checked> Everyone</label><label><input type="checkbox" value="queue"> In the chain queue</label>
                    <label><input type="checkbox" value="leaders"> All leaders</label>${(annS.positions || []).map(p => `<label><input type="checkbox" data-role="1" value="${esc(p)}"> ${esc(p)}</label>`).join('')}</div>
                <div class="hbs-actions"><button type="button" class="hbs-btn" data-annsend>Send</button></div>
                <div class="hbs-msg" data-annmsg>${esc(annMsg)}</div></div>
            ${sec('History')}${hist || '<div class="hbs-hint">No past announcements.</div>'}`;
    }
    function annBind() {
        const q = s => bodyEl.querySelector(s), tx = q('[data-anntx]'); if (!tx) return;
        const kind = () => (q('[data-annkind] input:checked') || {}).value || 'announce';
        const marks = () => bodyEl.querySelectorAll('.hbs-annpick label').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
        const hours = () => { const u = kind() === 'urgent', L = u ? [1, 2, 3, 6, 12, 24] : [0, 1, 6, 12, 24, 72, 168];
            q('[data-annhrs]').innerHTML = L.map(h => `<option value="${h}"${h === (u ? 6 : 0) ? ' selected' : ''}>${h === 0 ? 'Stays until replaced or deleted' : h < 48 ? h + ' hour' + (h === 1 ? '' : 's') : (h / 24) + ' days'}</option>`).join(''); };
        hours();
        tx.addEventListener('input', () => { q('[data-anncn]').textContent = `${tx.value.length} / ${annS.max || 200}`; });
        q('[data-annkind]').addEventListener('change', () => { hours(); marks(); });
        q('[data-annaud]').addEventListener('change', e => { const all = q('[data-annaud] input[value=all]');
            if (e.target === all && all.checked) bodyEl.querySelectorAll('[data-annaud] input').forEach(i => { if (i !== all) i.checked = false; });
            else if (e.target !== all && e.target.checked) all.checked = false;
            marks(); });
        const act = async (body, done) => { const m = q('[data-annmsg]'); if (m) m.textContent = 'Saving…';
            // [HB Suite] Hub API — op "announce" send / delete (leaders)
            try { annS = await hub('announce', body); annAt = Date.now(); annMsg = done; delete liveMemo.now; nowAt = 0; refreshNow(true); render(true); }
            catch (e) { if (m) m.textContent = e.message; } };
        q('[data-annsend]').addEventListener('click', () => {
            const text = tx.value.trim(), A = [...bodyEl.querySelectorAll('[data-annaud] input:checked')];
            const aud = { all: A.some(i => i.value === 'all'), queue: A.some(i => i.value === 'queue'), leaders: A.some(i => i.value === 'leaders'), roles: A.filter(i => i.dataset.role).map(i => i.value) };
            if (!text) { q('[data-annmsg]').textContent = 'Write a message first.'; return; }
            const LIM = annS.limit || { urgent: 1, announce: 2 }, same = (Array.isArray(annS.list) ? annS.list : []).filter(x => (x.type === 'urgent') === (kind() === 'urgent')).sort((x, y) => x.at - y.at);
            const full = same.length >= LIM[kind() === 'urgent' ? 'urgent' : 'announce'];
            if (!confirm(`Send this ${kind() === 'urgent' ? 'URGENT ' : ''}announcement to: ${annAud(aud) || 'nobody'}?${full ? `\n\nIt ends the oldest ${kind() === 'urgent' ? 'urgent one' : 'normal one'}: ${same[0].text.slice(0, 60)}` : ''}`)) return;
            act({ do: 'send', text, type: kind(), hours: Number(q('[data-annhrs]').value), aud }, 'Sent ✓');
        });
        bodyEl.querySelectorAll('[data-anndel]').forEach(d => d.addEventListener('click', () => {
            if (confirm("Delete this announcement? It disappears from every member's Suite and Torn pages.")) act({ do: 'delete', id: d.dataset.anndel }, 'Deleted ✓'); }));
    }
    function drawChips() {
        drawAnn();
        if (!chipsEl) return;
        const out = [], S = cw.state, t = Date.now() / 1000;
        const PC = cwChain();
        if (S && PC.current > 0) {
            out.push(`<button type="button" data-gotab="chain" class="hbs-chipb"><i class="hbs-dot ok"></i>⛓ ${int(PC.current)} · <span data-cwexp data-exp="${cwLocal(PC.expires_at)}" data-zero="00:00">-</span></button>`);
        } else if (!(cw.state && !cw.state.restored && cw.state.chain) && nowData && nowData.chain && nowData.chain.current > 0 && nowData.chain.timeout_at > t) {
            out.push(`<button type="button" data-gotab="chain" class="hbs-chipb"><i class="hbs-dot ok"></i>⛓ ${int(nowData.chain.current)} · <span data-until="${nowData.chain.timeout_at}">-</span></button>`);
        } else out.push(`<button type="button" data-gotab="chain" class="hbs-chipb"><i class="hbs-dot"></i>⛓ 00:00</button>`);
        if (cw.queued) out.push(`<button type="button" data-gotab="chain" class="hbs-chipb"><i class="hbs-dot ok"></i>In queue #${cw.queuePos}</button>`);
        const w = nowData && nowData.war;
        if (w) out.push(w.kind === 'ongoing'
            ? `<button type="button" data-gotab="wars" class="hbs-chipb"><i class="hbs-dot warn"></i>⚔ ${int(w.our)}–${int(w.their)} vs ${esc(w.opponent)}</button>`
            : `<button type="button" data-gotab="wars" class="hbs-chipb"><i class="hbs-dot warn"></i>⚔ vs ${esc(w.opponent)} in <span data-until="${w.start}">-</span></button>`);
        chipsEl.innerHTML = out.join('');
        tickEl(chipsEl);
        drawPin();
    }

    const cw = { ws: null, token: null, state: null, offset: 0, fails: 0, retryT: null, pingT: null, readT: null, syncT: null,
                 out: [], useSync: false, queued: false, queuePos: 0, lastTurnUp: null, stage: {}, backupFor: null, statsAt: 0, statsSent: false };
    (function cwRestore() {
        try { const s = store.get(K.cwSnap, null);
            if (!s || !s.chain || Date.now() - num(s.at) > 300000) return;
            cw.offset = num(s.offset);
            if (num(s.chain.current) > 0 && num(s.chain.expires_at) > Date.now() + cw.offset) cw.state = { chain: s.chain, restored: true };
        } catch (e) {   }
    })();
    const cwNow = () => Date.now() + cw.offset;
    const cwLocal = ms => num(ms) - cw.offset;
    const cwWanted = () => modOn('chain') && !!me && !!getKey();
    function cwSend(msg) {
        if (cw.ws && cw.ws.readyState === 1) { try { cw.ws.send(JSON.stringify(msg)); return; } catch (e) {   } }
        cw.out.push(msg); if (cw.out.length > 20) cw.out.shift();
        cwSyncSoon();
    }
    async function cwConnect() {
        if (!cwWanted() || cw.ws || cw.syncT || cw.connecting) return;
        cw.connecting = true;
        try {
            if (!cw.token) { const t = store.get(K.cwTok, null);
                if (t && num(t.pid) === me.id && num(t.exp) > Date.now() + 60000) { cw.token = t.token; cw.tokenExp = num(t.exp); } }
            if (!cw.token || cw.tokenExp < Date.now() + 60000) {
                cw.step = 'Signing in to Chain Watch…'; cwShow();
                // [HB Suite] Hub API — /cw/hello: identity only ({pid, faction, name}); the key never leaves the device
                const h = await postTo('/cw/hello', { pid: me.id, faction: FACTION_ID, name: me.name, ver: VERSION, pda: isPDA() });
                if (!h.token) throw new HubError('Chain Watch sign-in gave no token.');
                cw.token = h.token; cw.tokenExp = num(h.expires) > 1e12 ? num(h.expires) : num(h.expires) > 1e9 ? num(h.expires) * 1000 : Date.now() + 20 * 3600e3;
                store.set(K.cwTok, { token: cw.token, exp: cw.tokenExp, pid: me.id });
            }
            if (typeof WebSocket !== 'function') { cwToSync('this browser has no live connections'); return; }
            cw.step = 'Connecting…';
            cwStartSync();
            cwOpenWs();
        } catch (e) {
            cw.err = e.message || String(e);
            if (/not_member|wrong_faction/.test(cw.err)) cw.denied = cw.err; else { cw.step = 'Retrying…'; cwRetry(); }
            cwShow();
        } finally { cw.connecting = false; }
    }
    const CW_BLOCKED = 'This browser blocks live connections on Torn, so Chain Watch keeps a request open with the Hub instead (changes arrive within about a second while this tab is open; every 15 s in a background tab).';
    function cwOpenWs() {
        if (!cw.syncT) { cw.step = 'Opening the live connection…'; cwShow(); }
        let ws;
        try { ws = new WebSocket(HUB_BASE.replace(/^http/, 'ws') + '/cw/ws?token=' + encodeURIComponent(cw.token) + '&faction=' + FACTION_ID); }
        catch (x) { console.warn(LOG, 'live connection refused', x); cwToSync(null); return; }
        cw.ws = ws; let opened = false, got = false;
        const openT = setTimeout(() => { if (!opened) { ws.onclose = null; try { ws.close(); } catch (x) {   } if (cw.ws === ws) cw.ws = null; cwToSync('the live connection didn\'t open within 8 s'); } }, 8000);
        ws.onopen = () => { opened = true; clearTimeout(openT); cw.fails = 0; cw.err = ''; cw.step = 'Live'; cw.lastMsg = Date.now();
            clearTimeout(cw.syncT); cw.syncT = null; clearTimeout(cw.wsRetryT);
            cwSend({ t: 'hello', ver: VERSION, pda: isPDA() }); cw.out.splice(0).forEach(m => cwSend(m));
            if (store.get(K.cwq, false)) { const st = cwStatsCached(); cwSend(st ? { t: 'join', stats: st } : { t: 'join' }); }
            clearInterval(cw.pingT); cw.pingT = setInterval(() => { try { ws.send('{"t":"ping"}'); } catch (e) {   } }, 25000);
            cwStats(false); cwPresence(); pageSentCount = -1; cwShow(); };
        ws.onmessage = e => { got = true; cw.lastMsg = Date.now(); let m = null; try { m = JSON.parse(e.data); } catch (x) { return; } cwIn(m); };
        ws.onclose = e => { clearTimeout(openT); clearInterval(cw.pingT); if (cw.ws === ws) cw.ws = null;
            if (e && (e.code === 1008 || e.code === 1011 || e.code === 4001 || e.code === 4003)) { cw.token = null; store.set(K.cwTok, null); cwRetry(); return; }
            if (!opened || !got) return cwToSync('the live connection was refused' + (e && e.code ? ' (code ' + e.code + ')' : ''));
            if (e && e.reason === 'replaced') return cwToSync('another Chain Watch connection (the old script, or Torn open in another tab) took the live slot');
            if (++cw.fails >= 3) return cwToSync('the live connection keeps dropping');
            cw.step = 'Reconnecting…'; cwShow(); cwRetry(); };
        ws.onerror = () => {   };
    }
    function cwToSync(why) {
        cw.err = ''; cw.pollWhy = why || 'live connections blocked'; cw.step = 'Connected by polling';
        if (!cw.syncT) cwStartSync();
        clearTimeout(cw.wsRetryT);
        if (typeof WebSocket === 'function') cw.wsRetryT = setTimeout(() => { if (cwWanted() && !cw.ws && cw.token) cwOpenWs(); }, 60000);
        cwShow();
    }
    function cwShow() { if (!collapsed && tab === 'chain' && !cwBusy()) { clearTimeout(cw.drawT); cw.drawT = setTimeout(() => { if (tab === 'chain' && !cwBusy()) render(true); }, 120); } }
    function cwRetry() { clearTimeout(cw.retryT); cw.retryT = null; if (cwWanted()) cw.retryT = setTimeout(() => { cw.retryT = null; cwConnect(); }, Math.min(30000, 2000 * (cw.fails + 1))); }
    function cwDisconnect() {
        clearTimeout(cw.retryT); clearInterval(cw.pingT); clearTimeout(cw.readT); clearTimeout(cw.syncT); cw.syncT = null; clearTimeout(cw.alT); cw.alT = null; clearTimeout(cw.wsRetryT);
        if (cw.ws) { try { cw.ws.onclose = null; cw.ws.close(); } catch (e) {   } cw.ws = null; }
    }
    function cwStartSync() {
        clearTimeout(cw.syncT);
        cw.syncT = -1;
        cwStats(false); cwSyncRun();
    }
    const CW_HOLD_S = 15;
    async function cwSyncRun(quick) {
        clearTimeout(cw.syncT); cw.syncT = -1;
        if (!cwWanted() || (cw.ws && cw.ws.readyState === 1)) { cw.syncT = null; return; }
        if (cw.syncBusy) {
            if (cw.syncHeld && (quick || cw.out.length)) cwSyncQuick();
            else cw.syncAgain = true;
            return;
        }
        cw.syncBusy = true;
        let failed = false;
        const hold = !quick && !cw.out.length && !document.hidden && cw.sv ? CW_HOLD_S : 0;
        cw.syncHeld = !!hold;
        try {
            // [HB Suite] Hub API — /cw/sync (batched messages; token from /cw/hello). (0.3.24) since/wait = long poll
            const r = await postTo('/cw/sync', { token: cw.token, out: cw.out.splice(0, 20), since: cw.sv || 0, wait: hold }, hold ? (hold + 15) * 1000 : 0);
            if (r.v) cw.sv = r.v;
            cw.lastMsg = Date.now();
            (r.in || []).forEach(cwIn);
            cw.err = cw.err && (/^Polling/.test(cw.err) || cw.err === CW_BLOCKED) ? cw.err : '';
        } catch (e) {
            cw.syncBusy = false; cw.syncHeld = false; failed = true;
            if (/bad_token/.test(e.message)) { cw.token = null; store.set(K.cwTok, null); cw.syncT = null; cwConnect(); return; }
            cw.err = 'Chain Watch poll failed: ' + e.message; cwShow();
        }
        cw.syncBusy = false; cw.syncHeld = false;
        if (cw.ws && cw.ws.readyState === 1) { cw.syncT = null; return; }
        if (cw.syncAgain) { cw.syncAgain = false; cw.syncT = setTimeout(cwSyncRun, 50); return; }
        if (!failed && !document.hidden) { cw.syncT = setTimeout(cwSyncRun, 50); cwAlSched(); return; }
        const c = cwChain(), left = c && c.current > 0 ? (num(c.expires_at) - cwNow()) / 1000 : 9e9;
        cw.syncT = setTimeout(cwSyncRun, left < num((cw.state && cw.state.config || {}).topAlertSeconds || 90) ? 5000 : 15000);
        cwAlSched();
    }
    async function cwSyncQuick() {
        if (cw.quickBusy) { cw.quickAgain = true; return; }
        cw.quickBusy = true;
        try {
            // [HB Suite] Hub API — /cw/sync (quick, alongside a held long poll)
            const r = await postTo('/cw/sync', { token: cw.token, out: cw.out.splice(0, 20), since: cw.sv || 0 });
            if (r.v) cw.sv = r.v;
            cw.lastMsg = Date.now();
            (r.in || []).forEach(cwIn);
        } catch (e) {
            if (/bad_token/.test(e.message)) { cw.token = null; store.set(K.cwTok, null); }
            else { cw.err = 'Chain Watch poll failed: ' + e.message; cwShow(); }
        }
        cw.quickBusy = false;
        if (cw.quickAgain || cw.out.length) { cw.quickAgain = false; if (cw.syncHeld) cwSyncQuick(); }
    }
    const cwAlMarks = () => { const g = (cw.state && cw.state.config) || {};
        return [num(g.topAlertSeconds), num(g.restAlertSeconds), num(g.thirdAlertSeconds), 30, 15].filter(x => x > 0); };
    function cwAlSched() {
        clearTimeout(cw.alT); cw.alT = null;
        if (!cw.syncT || (cw.ws && cw.ws.readyState === 1)) return;
        const c = cwChain(), g = (cw.state && cw.state.config) || {};
        if (!c || !(c.current > 0) || !num(c.expires_at) || c.current < num(g.minChain)) return;
        const now = cwNow(), due = [];
        cwAlMarks().forEach(sec => [300, 1500].forEach(d => { const at = num(c.expires_at) - sec * 1000 + d; if (at > now + 50) due.push(at); }));
        if (!due.length) return;
        cw.alT = setTimeout(() => { cw.alT = null;
            if (cw.syncT && cw.syncT !== -1 && !(cw.ws && cw.ws.readyState === 1)) { clearTimeout(cw.syncT); cwSyncRun(); }
            else if (cw.syncBusy) cwSyncRun(true);
            else cwAlSched(); }, Math.min(...due) - now);
    }
    function cwAlTilesHtml(cfg) {
        const st = [num(cfg.topAlertSeconds), num(cfg.restAlertSeconds), num(cfg.thirdAlertSeconds)].filter(x => x > 0).sort((a, b) => b - a);
        const who = i => i === 0 ? (cfg.firstAlertPrimaryOnly ? '#1' : 'All active') : i === 1 ? '#1 + #2' : 'All queued';
        return `<div class="hbs-altiles" data-altiles data-min="${num(cfg.minChain)}">`
            + st.map((x, i) => `<div data-alsec="${x}"${i === st.length - 1 && st.length > 1 ? ' data-allast="1"' : ''}><span data-allab="Alert ${i + 1}">Alert ${i + 1}</span><b>${mSec(x)}</b><i>${who(i)}</i></div>`).join('')
            + `<div data-almin><span>Min chain</span><b>${int(cfg.minChain)}</b><i>hits</i></div></div>`;
    }
    function cwAlTilesTick() {
        const box = bodyEl && bodyEl.querySelector('[data-altiles]'); if (!box) return;
        const c = cwChain(), live = !!(c && c.current > 0 && num(c.expires_at) > cwNow()), min = num(box.dataset.min);
        const left = live ? (num(c.expires_at) - cwNow()) / 1000 : null, ok = live && c.current >= min;
        let next = null;
        box.querySelectorAll('[data-alsec]').forEach(d => { const sec = num(d.dataset.alsec), sent = ok && left <= sec;
            if (ok && !sent && next == null) next = d;
            d.className = sent ? (d.dataset.allast ? 'sent last' : 'sent') : live && !ok ? 'off' : '';
            const l = d.querySelector('[data-allab]'); if (l) l.textContent = l.dataset.allab + (sent ? ' · sent' : ''); });
        if (next) next.classList.add('next');
        const m = box.querySelector('[data-almin]');
        if (m) { m.className = !live || !min ? '' : ok ? 'met' : 'below';
            m.querySelector('b').textContent = live && min && !ok ? `${int(c.current)} / ${int(min)}` : int(min);
            m.querySelector('i').textContent = !live || !min ? 'hits' : ok ? 'met' : 'alerts off'; }
    }
    setInterval(() => { if (!collapsed && tab === 'chain') cwAlTilesTick(); }, 1000);
    setInterval(() => { try { document.querySelectorAll('#hbs-panel input:not([data-lpignore]), #hbs-panel textarea:not([data-lpignore]), #hbs-compact input:not([data-lpignore])').forEach(i => {
        i.setAttribute('data-lpignore', 'true'); i.setAttribute('data-1p-ignore', ''); i.setAttribute('data-bwignore', ''); i.setAttribute('data-form-type', 'other');
        if (!i.hasAttribute('autocomplete')) i.setAttribute('autocomplete', 'off'); }); } catch (e) {   } }, 1200);
    function cwSyncSoon() { if (cw.syncT && !(cw.ws && cw.ws.readyState === 1)) { clearTimeout(cw.syncT); cw.syncT = setTimeout(cwSyncRun, 120); } }
    function cwWatch() { if (cwWanted()) cwConnect(); else if (cw.ws || cw.syncT) cwDisconnect(); }
    setInterval(() => {
        if (!cwWanted()) return;
        if (cw.ws && cw.ws.readyState === 1 && Date.now() - (cw.lastMsg || 0) > 45000) { try { cw.ws.close(); } catch (e) {   } return; }
        if (!cw.ws && !cw.syncT && !cw.connecting && !cw.retryT) cwConnect();
    }, 5000);

    let cwVerifyAt = 0;
    const cwLeft = () => { const c = cwChain(); return c.current > 0 ? num(c.expires_at) - cwNow() : 0; };
    setInterval(() => {
        const c = cwChain();
        if (!(c.current > 0) || !cw.state || cw.state.restored) { cwVerifyAt = 0; return; }
        if (cwLeft() > 0) { cwVerifyAt = 0; return; }
        if (cwVerifyAt && Date.now() - cwVerifyAt < 15000) return;
        if (!cwVerifyAt) { try { alStopAll(); } catch (e) {   } }
        cwVerifyAt = Date.now(); cwSend({ t: 'verify', chain: c.current });
        if (tab === 'chain' && !collapsed && !cwBusy()) render(true);
    }, 1000);
    let cwWasBackup = false;
    function cwNextUp() {
        const S = cw.state || {}, t = S.turn || {}, c = cwChain(), cfg = S.config || {};
        const isB = !!(me && t.backup && num(t.backup) === me.id && num(t.up) !== me.id && c.current > 0 && c.current >= num(cfg.minChain));
        if (isB && !cwWasBackup) toast(`⏭ You're next - backup behind ${esc(((S.queue || []).find(x => num(x.pid) === num(t.up)) || {}).name || 'who\'s up')}. Get ready.`, false);
        cwWasBackup = isB;
    }
    function bonusGuard() {
        const S = cw.state || {}, b = S.bonus || {}, c = cwChain();
        if (!b.pid || !b.next || !me || num(b.pid) === me.id || !(c.current > 0)) return null;
        const left = num(b.next) - c.current;
        return left > 0 && left <= 5 ? { left, name: b.name || '#' + b.pid, next: num(b.next), last: left === 1 } : null;
    }
    function busIn(m) {
        cw.busOk = true;
        const seen = store.get(K.busSeen, null) || {}, ch = [];
        if (m.all && typeof m.all === 'object') Object.keys(m.all).forEach(k => { if (seen[k] !== m.all[k]) { ch.push(k); seen[k] = m.all[k]; } });
        else if (m.k && seen[m.k] !== m.v) { ch.push(m.k); seen[m.k] = m.v; }
        store.set(K.busSeen, seen);
        if (!ch.length || !me) return;
        const later = fn => setTimeout(() => { try { fn(); } catch (e) {   } }, 2000 + Math.random() * 15000);
        if (ch.includes('crimes') || ch.includes('plan')) later(() => {
            const st = store.get(K.share, null) || { oc: true };
            if (st.oc && getKey()) { store.set(K.sharePingAt, 0); shareTick(true); }
            else loadMyOc(true).then(() => { drawOcPin(); drawTabDots(); }, () => {});
            if (tab === 'oc' && !collapsed && !cwBusy()) { liveClear(); render(true); }
        });
        if (ch.includes('loans') && (me.leader || me.loans)) later(() => { liveClear(); if (tab === 'oc' && !collapsed && !cwBusy()) render(true); });
        if (ch.includes('armory') && me.leader) later(() => { liveClear(); if (!collapsed && !cwBusy()) render(true); });
        if (ch.includes('ann')) setTimeout(() => { annRefresh().catch(() => {}); }, 500 + Math.random() * 2500);
        if (ch.includes('termed') && !ch.includes('ann')) setTimeout(() => { annRefresh().then(() => { if (tab === 'wars' && !collapsed && !cwBusy()) render(true); }).catch(() => {}); }, 500 + Math.random() * 2500);
    }
    function cwIn(m) {
        if (!m || !m.t) return;
        if (m.now) cw.offset = num(m.now) - Date.now();
        if (m.t === 'alert') { cwHubAlert(m); return; }
        if (m.t === 'panic') { cwHubPanic(m); return; }
        if (m.t === 'dump') { dmIn(m); return; }
        if (m.t === 'diag') { cw.diag = m; if (tab === 'chain') render(true); return; }
        if (m.t === 'notice') {
            if (m.kind === 'join_refused') { cw.optimistic = null; cw.queued = false; store.set(K.cwq, false); cwShow(); }
            alertMe(m.text || m.kind, false); return; }
        if (m.t === 'mode') { cw.mode = m.mode; return; }
        if (m.t === 'bus') { busIn(m); return; }
        if (m.suite) updFromHub(m.suite);
        if (m.chain) { cw.hubAt = Date.now();
            try { store.set(K.cwSnap, { chain: m.chain, offset: num(m.now) - Date.now(), at: Date.now() }); } catch (e) {   } }
        if (m.t === 'state') cw.state = m;
        else if (m.t === 'sync') cw.state = Object.assign(cw.state || {}, m);
        else return;
        const q = (cw.state.queue || []), i = q.findIndex(x => num(x.pid) === me.id);
        const was = cw.queued; cw.queued = i >= 0; cw.queuePos = i + 1;
        if (cw.optimistic && Date.now() - cw.optimistic.at < 20000 && cw.queued !== cw.optimistic.queued) cw.queued = cw.optimistic.queued;
        else cw.optimistic = null;
        if (was !== cw.queued) { store.set(K.cwq, cw.queued); cwPresence(); }
        alWatch(); cwReadPlan(); drawChips(); rtChime();
        cwNextUp();
        if (m.t === 'state' && m.me && m.me.rejoin && !cw.queued && Date.now() - (cw.rejoinAt || 0) > 60000) {
            cw.rejoinAt = Date.now();
            cwAction('join').then(() => toast("⛓ You were offline 60+ min and left the Chain Watch queue - you've been put back in.", true), () => {});
        }
        cwShow();
    }
    const cwBusy = () => { const a = document.activeElement; return !!(a && panel.contains(a) && /SELECT|INPUT|TEXTAREA/.test(a.tagName)); };
    function cwPresence() {
        clearInterval(cw.presT);
        const beat = () => { if (cw.queued && !document.hidden && cw.ws && cw.ws.readyState === 1) { try { cw.ws.send('{"t":"presence"}'); } catch (e) {   } } };
        if (cw.queued) { beat(); cw.presT = setInterval(beat, 45000); }
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && cw.queued) cwPresence(); });

    const BOOST_BASE = 86400, BOOST_TOP = 48 * 3600;
    const boostCap = () => { const fac = num(cw && cw.state && cw.state.boost_max);
        return fac >= BOOST_BASE && fac <= BOOST_TOP ? fac : BOOST_BASE; };

    function cwStatsCached(maxAge) { const c = store.get(K.cwStats, null); return c && Date.now() - num(c.at) < (maxAge || 600000) ? c.s : null; }
    async function cwStats(force) {
        if (!getKey() || document.hidden) return null;
        const last = store.get(K.cwStats, null), age = last ? Date.now() - num(last.at) : 9e9;
        if (age < 29500) { if (force && last) cwSend(Object.assign({ t: 'stats' }, last.s)); return last && last.s; }
        if (!force && !cw.queued && cw.statsSent) return null;
        cw.statsSent = true;
        try {
            // [HB Suite] Torn API — your energy / cooldowns / refill for the Chain Watch queue (v1 bars,cooldowns,refills)
            const d = await tornGet('https://api.torn.com/user/?selections=bars,cooldowns,refills');
            const e = (d && d.energy) || {}, cd = (d && d.cooldowns) || {}, rf = (d && d.refills) || {};
            const st = { energyCur: num(e.current), energyMax: num(e.maximum), energyInc: num(e.increment), energyInt: num(e.interval),
                         energyTick: num(e.ticktime), drug: num(cd.drug), booster: num(cd.booster), medical: num(cd.medical), refill: rf.energy_refill_used ? 0 : 1 };
            store.set(K.cwStats, { s: st, at: Date.now() });
            cwSend(Object.assign({ t: 'stats' }, st));
            cw.statsErr = '';
            return st;
        } catch (x) {
            const was = cw.statsErr; cw.statsErr = String((x && x.message) || 'Torn did not answer').replace(/^Torn: /, '').replace(/ - this needs a key with Faction API access\.?$/, '');
            if (!was && cw.queued && tab === 'chain' && !cwBusy()) render(true);
            return null;
        }
    }
    setInterval(() => { if ((cw.ws || cw.syncT) && cw.queued) cwStats(false); }, 10000);
    function cwReadPlan() {
        clearTimeout(cw.readT);
        const S = cw.state || {}, c = S.chain || {}, cfg = S.config || {};
        if (!getKey() || !(c.current > 0)) return;
        const left = (num(c.expires_at) - cwNow()) / 1000;
        if (!cw.queued && !(left > 0 && left <= num(cfg.topAlertSeconds || 90))) return;
        const phase = num((S.me || {}).phase_ms) % 30000, wait = (30000 - ((cwNow() - phase) % 30000) + 30000) % 30000 || 30000;
        cw.readT = setTimeout(async () => {
            try {
                // [HB Suite] Torn API — v2 faction/chain (the reading is sent to the Hub; the key stays here)
                const d = await tornGet('https://api.torn.com/v2/faction/chain');
                const ch = (d && d.chain) || {};
                if (num(ch.current) > 0) cwSend({ t: 'chain', current: num(ch.current), max: num(ch.max), timeout: num(ch.timeout), cooldown: num(ch.cooldown),
                                                  modifier: ch.modifier, start: num(ch.start), end: num(ch.end) });
            } catch (x) {   }
            cwReadPlan();
        }, wait);
    }

    const PAGE_CHAIN_MIN_MS = 30000, PAGE_LOCAL_TTL_MS = 10000;
    let pageSentAt = 0, pageSentCount = -1, pageObs = null, pageEl = null;
    const pageScrapeAllowed = () => !document.hidden && (typeof document.hasFocus === 'function' ? document.hasFocus() : true);
    function cwChain() {
        const h = (cw.state && cw.state.chain) || {}, p = cw.page;
        if (p && pageScrapeAllowed() && Date.now() - p.at < PAGE_LOCAL_TTL_MS && p.current >= num(h.current))
            return { current: p.current, max: num(h.max), expires_at: p.expires_at, src: 'page' };
        return h;
    }
    function parseChainCount(text) {
        const cleaned = String(text == null ? '' : text).replace(/\d{1,2}:\d{2}(?::\d{2})?/g, ' ')
            .replace(/bonus[^\d]{0,20}\d[\d,]*/gi, ' ').replace(/[(\[]\s*\d[\d,]*\s*[)\]]/g, ' ');
        const slash = cleaned.match(/(\d[\d,]*)\s*\/\s*\d[\d,]*/);
        if (slash) return parseInt(slash[1].replace(/,/g, ''), 10);
        const m = cleaned.match(/(?:^|[^\d.,])(\d[\d,]{0,7})(?![\d.])/);
        return m ? parseInt(m[1].replace(/,/g, ''), 10) : NaN;
    }
    function parseClockMs(txt) {
        const m = String(txt == null ? '' : txt).match(/(?:(\d+):)?(\d{1,2}):(\d{2})/);
        if (!m) return null;
        const h = m[1] ? Number(m[1]) : 0, mn = Number(m[2]), sc = Number(m[3]);
        if (mn > 59 || sc > 59) return null;
        const ms = (h * 3600 + mn * 60 + sc) * 1000;
        return ms > 300000 ? null : ms;
    }
    function readPageChain() {
        try {
            for (const te of document.querySelectorAll('[class*="bar-timeleft"], [class*="barTimeleft"], [class*="timeleft___"]')) {
                const bar = (te.closest && (te.closest('[class*="bar___"]') || te.closest('[class*="chain"]'))) || te.parentElement;
                if (!bar || bar.closest('#hbs-panel')) continue;
                const label = bar.querySelector && (bar.querySelector('[class*="bar-name"]') || bar.querySelector('[class*="barName"]'));
                const name = ((label && label.textContent) || bar.getAttribute('aria-label') || bar.textContent || '').toLowerCase();
                if (name.indexOf('chain') === -1) continue;
                const remMs = parseClockMs(te.textContent);
                if (remMs == null) continue;
                let count = NaN;
                const valEl = bar.querySelector && (bar.querySelector('[class*="bar-value"]') || bar.querySelector('[class*="barValue"]'));
                if (valEl) count = parseChainCount(valEl.textContent);
                if (!Number.isFinite(count)) count = parseChainCount(bar.textContent || '');
                if (Number.isFinite(count)) return { count, remainingMs: remMs, el: bar };
            }
            for (const box of document.querySelectorAll('[class*="chain-box"], [class*="chainBox"], [class*="chain___"]')) {
                if (box.closest('#hbs-panel')) continue;
                const t = box.textContent || '';
                if (t.toLowerCase().indexOf('chain') === -1) continue;
                const remMs = parseClockMs(t);
                if (remMs == null) continue;
                const count = parseChainCount(t);
                if (Number.isFinite(count)) return { count, remainingMs: remMs, el: box };
            }
        } catch (e) {   }
        return null;
    }
    function pageStop() { if (pageObs) { try { pageObs.disconnect(); } catch (e) {   } } pageObs = null; pageEl = null; }
    function scanPageChain() {
        try {
            if (!modOn('chain') || !(cw.ws || cw.syncT) || !pageScrapeAllowed()) { pageStop(); return; }
            const r = readPageChain();
            if (!r || !(r.count > 0) || r.remainingMs == null) return;
            const hubRef = cw.hubAt && Date.now() - cw.hubAt < 120000 ? num((cw.state && cw.state.chain || {}).current) : 0;
            if (hubRef > 0 && (r.count < hubRef - 5 || r.count > hubRef + 500)) return;
            if (r.el && r.el !== pageEl) {
                pageStop(); pageEl = r.el;
                try { pageObs = new MutationObserver(() => { clearTimeout(scanPageChain._t); scanPageChain._t = setTimeout(scanPageChain, 200); });
                      pageObs.observe(r.el, { subtree: true, childList: true, characterData: true }); } catch (e) {   }
            }
            const prev = cw.page;
            cw.page = { current: r.count, expires_at: cwNow() + Math.min(300000, r.remainingMs), at: Date.now() };
            if (!prev || prev.current !== r.count) { drawChips(); cwShow(); }
            else { const v = cwLocal(cw.page.expires_at); panel && panel.querySelectorAll('[data-cwexp]').forEach(x => { x.dataset.exp = v; }); }
            if (!(cw.ws && cw.ws.readyState === 1)) return;
            const now = Date.now(), changed = r.count !== pageSentCount;
            if (!changed && now - pageSentAt < PAGE_CHAIN_MIN_MS) return;
            pageSentAt = now; pageSentCount = r.count;
            try { cw.ws.send(JSON.stringify({ t: 'chain', src: 'page', current: r.count, end_ms: cwNow() + r.remainingMs, remaining_ms: Math.min(300000, r.remainingMs) })); }
            catch (e) {   }
        } catch (e) {   }
    }
    setInterval(scanPageChain, 1000);
    const pageFocus = () => { if (pageScrapeAllowed()) { pageSentCount = -1; scanPageChain(); } else pageStop(); };
    window.addEventListener('focus', pageFocus); window.addEventListener('blur', pageFocus);
    document.addEventListener('visibilitychange', pageFocus);
    const cwWake = () => { if (document.hidden || !cwWanted()) return;
        if (cw.syncT && !(cw.ws && cw.ws.readyState === 1)) { clearTimeout(cw.syncT); cw.syncT = setTimeout(cwSyncRun, 50); } };
    document.addEventListener('visibilitychange', cwWake); window.addEventListener('focus', cwWake);

    const CMP = () => !!uiOpt('compact');
    const cfOpen = k => !!(store.get(K.cfold, {}) || {})[k];
    let foldFlat = false;
    const flat = fn => { foldFlat = true; try { return fn(); } finally { foldFlat = false; } };
    function cFold(key, icon, title, meta, body, alert, defOpen) {
        if (foldFlat) return `<div class="hbs-foldb hbs-flat">${body}</div>`;
        const M = store.get(K.cfold, {}) || {}, o = key in M ? !!M[key] : !!defOpen;
        return cwFold(`data-cfold="${key}"${defOpen ? ' data-cfdef="1"' : ''}`, icon, title, meta, o, alert) + (o ? `<div class="hbs-foldb">${body}</div>` : '');
    }
    document.addEventListener('click', e => {
        const b = e.target && e.target.closest && e.target.closest('#hbs-panel [data-cfold]'); if (!b) return;
        const m = store.get(K.cfold, {}) || {}, k = b.dataset.cfold; m[k] = !(k in m ? m[k] : b.dataset.cfdef === '1'); store.set(K.cfold, m); render(true);
    });
    function cmCard(key, icon, title, meta, alert, html) {
        if (!CMP()) return html;
        const m = /^\s*<div class="hbs-card[^"]*"><div class="hbs-r1">[\s\S]*?<\/div>/.exec(html), e = html.lastIndexOf('</div>');
        if (!m || e < m[0].length) return html;
        return cFold(key, icon, title, meta, html.slice(m[0].length, e), alert);
    }
    let cwSub = 'queue';
    async function chainCompactHtml(X) {
        const { S, c, cfg, turn, bonus, rw, q, st, nm, live, hubAge } = X, lead = !!(S.me || {}).is_leader;
        let out = hubAge > 75000 ? `<div class="hbs-banner hbs-warnb">⚠ No update from the Hub for <b>${dur(hubAge / 1000)}</b> - may be out of date. Asking again…</div>` : '';
        const go = live && bonus.next ? Math.max(0, num(bonus.next) - c.current) : 0, pc = num(bonus.pace_per_min);
        const conn = cw.ws && cw.ws.readyState === 1 ? ['', 'Live'] : cw.syncT ? [' poll', 'Polling'] : [' off', 'Offline'];
        const sub = !live ? (S.cooldown && S.cooldown.until ? `next chain in <b data-exp="${cwLocal(S.cooldown.until)}">-</b>` : `min chain ${int(cfg.minChain || 0)}`)
            : cwVerifyAt && cwLeft() <= 0 ? 'timer ran out - checking…'
            : bonus.next ? `🎯 bonus ${int(bonus.next)} · <b>${int(go)}</b> to go${pc > 0 ? ` · ~${dur(go / pc * 60)}` : ''}` : 'left on the timer';
        out += `<div class="hbs-card hbs-hero hbs-gold"><div class="hbs-cmtop">
            <div class="hbs-cmt${live ? '' : ' dead'}">${live ? `<span data-cwexp data-exp="${cwLocal(c.expires_at)}" data-zero="00:00">-</span>` : '00:00'}</div>
            <div class="hbs-cmi"><b>⛓ ${live ? int(c.current) + ' / ' + int(c.max) : 'No live chain'}</b><small>${sub}</small></div>
            <span class="hbs-chip hbs-cwbadge${live ? ' on' : ''}" title="${conn[1]}"><span class="hbs-cmdot${conn[0]}">●</span> ${live ? 'Live' : 'Idle'}</span></div>
            ${cw.err ? `<div class="hbs-hint">${esc(cw.err)}</div>` : ''}`;
        if (live && turn.up) out += `<div class="hbs-cmup">Up: ${nm(turn.up)}${num(turn.up) === me.id ? ' <b class="hbs-good">(you)</b>' : ''}${turn.backup ? ` · Backup: ${nm(turn.backup)}${num(turn.backup) === me.id ? ' <b class="hbs-good">(you)</b>' : ''}` : ''}</div>`;
        if (live && bonus.next && c.current >= num(bonus.warn_from))
            out += `<div class="hbs-banner">🎯 Bonus hit <b>${int(bonus.next)}</b> in ${int(bonus.next - c.current)}${bonus.name ? ` · taken by <b>${esc(bonus.name)}</b>` : ''}
                ${bonus.pid && c.current === bonus.next - 1 && num(bonus.pid) !== me.id ? '<br><b>Hold - the bonus is theirs</b>' : ''}</div>`;
        const myIx = q.findIndex(x => num(x.pid) === me.id), mineQ = myIx >= 0 ? q[myIx] : null;
        if (cw.queued && mineQ) out += `<div class="hbs-cwme"><span class="hbs-chip on">You're #${myIx + 1}</span><span class="hbs-cwst">${cwStatsHtml(mineQ)}</span></div>`;
        out += cw.queued ? `<div class="hbs-actions hbs-cmact hbs-cwhit">${hitBtn('chain')}</div>
                <div class="hbs-cwbtns"><button type="button" class="hbs-btn hbs-ghost" data-cw="target" title="Find target - open a weak target's attack page (level 1-3, inactive 60+ days)">🎯<small>Target</small></button>
                <button type="button" class="hbs-btn hbs-ghost" data-cw="away" title="${(mineQ || {}).away ? "I'm back" : 'Away - skip me for now'}">${(mineQ || {}).away ? '↩<small>Back</small>' : '⏸<small>Away</small>'}</button>
                ${dmBtnHtml().replace('💩</button>', '💩<small>Dump</small></button>')}
                <button type="button" class="hbs-btn hbs-ghost hbs-cwlv" data-cw="leave" title="Leave the queue">⎋<small>Leave</small></button></div>`
            : `<div class="hbs-actions hbs-cmact"><button type="button" class="hbs-btn" data-cw="join">Join the queue</button></div>`;
        out += cvChainHtml() + '</div>';
        if (mineQ && !mineQ.stats && (cw.statsErr || !cwStatsCached(600000)))
            out += `<div class="hbs-banner hbs-warnb">⚠ <b>Your energy and cooldowns aren't reaching the queue.</b>
                ${cw.statsErr ? `Torn said: <i>${esc(cw.statsErr)}</i>. ` : ''}Needs a <b>Limited Access</b> key or higher, and Torn open in a visible tab.
                <div class="hbs-actions"><button type="button" class="hbs-btn hbs-mini" data-cw="statsretry">↻ Try again</button></div></div>`;
        out += dmLineHtml();
        const qOk = q.filter(x => !x.away && !x.inactive && (!x.presence || x.presence === 'active'));
        const capHits = qOk.reduce((a, x) => { const e = cwEnergy(x); return a + (e ? Math.floor(e.cur / 25) : 0); }, 0);
        const { visible: rtV } = cw.queued ? rtVisible() : { visible: [] };
        const SUB = [['queue', `👥 Queue · ${q.length}`], ['retals', `↩ Retals${rtV.length ? ' · ' + rtV.length : ''}`], ['sched', '🗓 Schedule'], ['bonus', '★ Bonus'], ['alerts', '⚙ Alerts']];
        if (!SUB.some(x => x[0] === cwSub)) cwSub = 'queue';
        out += chips('cwsub', SUB, cwSub);
        if (cwSub === 'queue') {
            if (rw) {
                const mins = rw.hours != null ? Math.max(0, Math.round(+rw.hours * 60)) : null;
                const canNow = q.filter(x => x.can_hit !== false && !x.away && !x.inactive && (!x.presence || x.presence === 'active') && (() => { const e = cwEnergy(x); return e && e.cur >= 25; })()).length;
                const lvl = mins == null ? 'ok' : mins < 15 ? 'low' : mins < 30 ? 'warn' : 'ok';
                const span = mins == null ? '' : mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ' ' + (mins % 60) + ' min' : ''}`;
                const head = mins == null ? 'Covered - regen keeps pace' : mins === 0 ? "Can't cover" : `Covered ~${span}`, o = cfOpen('cwcov');
                out += `<div class="hbs-cover ${lvl} hbs-cmcov${o ? ' open' : ''}" data-cfold="cwcov" role="button"><b>${lvl === 'low' ? '⚠' : lvl === 'warn' ? '⏳' : '✓'} ${head}</b>
                    <span>· ${int(rw.banked_hits)} hit${num(rw.banked_hits) === 1 ? '' : 's'} · ${canNow}/${q.length} can hit</span><em>${o ? '▾' : '▸'}</em></div>`
                    + (o ? `<div class="hbs-cover ${lvl} hbs-cmcovd"><div class="d">${mins ? `Holds the chain at the slowest safe pace until ~${tzClock(Math.floor(cwNow() / 1000) + mins * 60)} ${tzTagH()}. ` : mins === 0 ? 'No hits ready in the queue right now. ' : ''}
                        ${int(rw.banked_hits)} hits ready · ${canNow} of ${q.length} can hit now${bonus.next ? ` · <span class="${rw.bonus_reachable ? 'y' : 'n'}">bonus ${int(bonus.next)} ${rw.bonus_reachable ? 'in reach ✓' : 'out of reach ✗'}</span>` : ''}</div></div>` : '');
            }
            out += `<div class="hbs-homemore hbs-cwqsum"><span>${q.length} in queue · ${qOk.length} online</span>${q.length ? `<span class="hbs-cap${capHits === 0 ? ' low' : capHits < 5 ? ' warn' : ''}">${qOk.length ? `⚡ ~${int(capHits)} hits ready` : '⚠ no watchers online'}</span>` : ''}</div>`
                + (q.length ? cwQueueHtml(q, st, turn, bonus) : '<div class="hbs-hint">Nobody queued.</div>');
        } else if (cwSub === 'retals') out += flat(() => retalsHtml());
        else if (cwSub === 'sched') out += flat(() => schedHtml());
        else if (cwSub === 'bonus') {
            out += `<div class="hbs-li"><span>★ Bonus hitter</span><b>${bonus.pid ? esc(bonus.name || '#' + bonus.pid) : 'not assigned'}</b></div>`
                + (bonus.next ? `<div class="hbs-li"><span>Next bonus</span><b>hit ${int(bonus.next)}${live ? ` · in ${int(go)}` : ''}</b></div>` : '');
            if (lead && (S.me || {}).members) out += `<div class="hbs-actions"><select class="hbs-input" data-cwbonus><option value="">🎯 Assign bonus…</option><option value="clear">Clear</option>
                ${S.me.members.slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' })).map(m => `<option value="${m.pid}">${esc(m.name)}</option>`).join('')}</select>
                ${bonus.pid ? '<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-cwbonusclr>Clear</button>' : ''}</div>`;
            else out += '<div class="hbs-hint">Leaders assign the bonus hitter.</div>';
        } else {
            const cfgUrl = lead && cfg.edit_url ? String(cfg.edit_url) : '';
            out += `<div class="hbs-cmal">${cwAlTilesHtml(cfg)}</div>`
                + `<div class="hbs-actions"><button type="button" class="hbs-btn${alOpen ? '' : ' hbs-ghost'}" data-alopen>⚙ Configure alerts</button>${alOpen ? '' : '<button type="button" class="hbs-btn hbs-ghost" data-cw="test">🔔 Test my alerts</button><button type="button" class="hbs-btn hbs-ghost" data-nttest title="Only on this device - nothing is sent">🧪 Test notifications</button>'}
                ${lead ? `<button type="button" class="hbs-btn${cwCfg.open ? '' : ' hbs-ghost'}" data-cwcfgopen>🛠 Chain settings ${cwCfg.open ? '▾' : '▸'}</button>` : ''}</div>` + cwCfgHtml(cfg, cfgUrl) + alertsCfgHtml();
        }
        out += `<div class="hbs-hint" style="margin-top:8px">📜 Your chain summary is on the <b>History</b> tab (☰ Menu).</div>`;
        return out;
    }
    function ocCmHero(cur) {
        const p = cur.pay || {}, open = num(cur.filled) < num(cur.seats);
        return `<div class="hbs-card hbs-hero hbs-cm4"><div class="hbs-cmtop">
            <div class="hbs-cmi"><b>${esc(cur.crime)} <span class="hbs-chip">${esc(cur.status)}</span></b>
                <small>${esc(cur.position)}${cur.rate != null ? ` · <b>${cur.rate}%</b> CPR` : ''}${cur.difficulty != null ? ` · difficulty ${esc(String(cur.difficulty))}` : ''}</small></div>
            ${p.pay_day ? `<div class="hbs-cmpay"><b>${shortMoney(p.pay_day)}</b><small>${p.yours ? 'joined at' : 'pay'} / day</small></div>` : ''}</div>
            ${rsTiles([[`${cur.filled}/${cur.seats}`, 'Filled'], [Math.round(cur.progress) + '%', 'Planning'], [cur.success != null ? Math.round(cur.success) + '%' : '-', 'Team'],
                cur.ready_at ? [`<span data-until="${ocEarliest(cur)}">-</span>`, open ? 'Earliest' : 'Ready in'] : null])}
            ${cFold('ocseats', '💺', 'Seats & pay', `<small>${cur.filled}/${cur.seats} filled${p.normal ? ` · normal ${shortMoney(p.normal)}` : ''}</small>`,
                payHero(cur.pay, 0, false, true) + (cur.ready_at ? `<div class="hbs-hint">${open ? 'Earliest ready time' : 'Ready'}: ${ocWhen(ocEarliest(cur))}</div>` : '')
                + slotsHtml(cur).replace(/^<div class="hbs-sec">[^<]*<\/div>/, ''), false)}
            <div class="hbs-actions"><a class="hbs-btn hbs-ghost" href="${OC_LINK(cur.crime_id)}">Open the crime</a></div></div>`;
    }
    async function ocRecentHtml(noFold) {
        let R = null;
        // [HB Suite] Hub API — op live "recent" (OC tab: the last completed crimes and their payout state; no Torn call)
        try { R = await live('recent'); } catch (e) { return ''; }
        const rows = (R && R.rows) || []; if (!rows.length) return '';
        const late = rows.filter(r => r.late).length, unpaid = rows.filter(r => r.unpaid).length;
        const tag = r => r.late ? `<span class="hbs-tag hbs-red">Not paid · ${dur(Math.max(0, Date.now() / 1000 - r.at))}</span>`
            : r.unpaid ? '<span class="hbs-tag">Awaiting payout</span>' : r.paid ? '<span class="hbs-tag hbs-good">Paid</span>' : '<span class="hbs-tag">No payout</span>';
        const list = rows.map(r => `<div class="hbs-li"><span style="min-width:0"><a href="${OC_LINK(r.id)}"><b>${esc(r.name || '?')}</b></a>
            <small style="display:block;opacity:.7;font-size:10.5px">${r.ok ? 'Success' : 'Failed'} · ${ago(r.at)}${r.money ? ' · ' + shortMoney(r.money) : ''}${r.items ? ` · ${r.items} item${r.items === 1 ? '' : 's'}` : ''}</small></span>${tag(r)}</div>`).join('');
        const head = late ? `<span class="hbs-chip" style="background:#5f2f2f;color:#ffbcbc">${late} unpaid</span>` : '';
        if (CMP() && !noFold) return cFold('ocrecent', '✅', 'Recently completed', late ? `<b class="hbs-foldn">${late}</b><small>unpaid</small>` : `<small>${rows.length} crime${rows.length === 1 ? '' : 's'}${unpaid ? ` · ${unpaid} awaiting payout` : ' · all paid'}</small>`, list, late > 0);
        return `<div class="hbs-card${late ? ' hbs-red' : ''}"><div class="hbs-r1"><span class="hbs-name">✅ Recently completed</span>${head}</div>
            ${late ? `<div class="hbs-hint">${late} crime${late === 1 ? " hasn't" : "s haven't"} been paid out after more than an hour.</div>` : ''}${list}</div>`;
    }
    async function chainHtml() {
        if (!modOn('chain')) return `<div class="hbs-empty">The Chain module is off - turn it on in ⚙.</div>`;
        if (cw.denied) return `<div class="hbs-empty">Chain Watch refused this account (${esc(cw.denied)}).</div>`;
        cwWatch();
        const S = cw.state;
        if (!S) return `<div class="hbs-empty">${esc(cw.step || 'Connecting to Chain Watch…')}${cw.err ? `<div class="hbs-msg">${esc(cw.err)}</div>` : ''}
            <div class="hbs-actions" style="justify-content:center"><button type="button" class="hbs-btn hbs-ghost" data-cw="retry">↻ Retry now</button></div></div>`;
        const c = cwChain(), cfg = S.config || {}, turn = S.turn || {}, bonus = S.bonus || {}, rw = S.runway || null;
        let q = S.queue || [];
        const st = S.status || {}, N = await names().catch(() => ({ byId: {} }));
        if (cw.optimistic && Date.now() - cw.optimistic.at < 20000) {
            if (!cw.optimistic.queued) q = q.filter(x => num(x.pid) !== me.id);
            else if (!q.some(x => num(x.pid) === me.id)) q = q.concat([{ pid: me.id, name: me.name, energy: null, can_hit: true }]);
        }
        const nm = pid => `<a href="#" data-prof="${num(pid)}">${esc(((q.find(x => num(x.pid) === num(pid)) || {}).name) || nameOf(N, pid))}</a>`;
        const live = c.current > 0;
        const hubAge = cw.lastMsg ? Date.now() - cw.lastMsg : 0;
        if (hubAge > 75000) cwSyncSoon();
        return await chainCompactHtml({ S, c, cfg, turn, bonus, rw, q, st, nm, live, hubAge });
        let out = (hubAge > 75000 ? `<div class="hbs-banner hbs-warnb">⚠ No update from the Hub for <b>${dur(hubAge / 1000)}</b> - what's below may be out of date. Asking again…</div>` : '')
            + `<div class="hbs-card hbs-hero"><div class="hbs-r1"><span class="hbs-name">⛓ ${live ? int(c.current) + ' / ' + int(c.max) : 'No live chain'}</span>
            <span class="hbs-chip">${cw.ws && cw.ws.readyState === 1 ? '● Live' : cw.syncT ? '● Polling' : '○ Offline'}</span></div>${cw.err ? `<div class="hbs-hint">${esc(cw.err)}</div>` : ''}`;
        if (live) out += `<div class="hbs-big"><span data-cwexp data-exp="${cwLocal(c.expires_at)}" data-zero="00:00">-</span><small>${cwVerifyAt && cwLeft() <= 0 ? 'timer ran out - checking with the Hub…' : 'left on the timer' + (c.src === 'page' ? ' · live from your Torn page' : '')}</small></div>`;
        else out += `<div class="hbs-big hbs-dead">00:00<small>no active chain</small></div>`
            + (S.cooldown && S.cooldown.until ? `<div class="hbs-sub">Next chain can start in <b data-exp="${cwLocal(S.cooldown.until)}">-</b></div>` : '');
        if (live && bonus.next) { const go = Math.max(0, num(bonus.next) - c.current), pc = num(bonus.pace_per_min);
            out += `<div class="hbs-goal"><span>🎯 Next bonus <b>${int(bonus.next)}</b></span><span><b>${int(go)}</b> hits to go</span>
                <span>${pc > 0 ? `~<b>${dur(go / pc * 60)}</b> at ${pc >= 10 ? pc.toFixed(0) : pc.toFixed(1)} hits/min` : 'pace: not enough hits yet'}</span></div>`; }
        if (live && turn.up) out += kv([['Up now', nm(turn.up) + (num(turn.up) === me.id ? ' <b class="hbs-good">(you)</b>' : '')],
                                         turn.backup ? ['Backup', nm(turn.backup) + (num(turn.backup) === me.id ? ' <b class="hbs-good">(you)</b>' : '')] : null]);
        if (live && bonus.next && c.current >= num(bonus.warn_from))
            out += `<div class="hbs-banner">🎯 Bonus hit <b>${int(bonus.next)}</b> in ${int(bonus.next - c.current)}${bonus.name ? ` · taken by <b>${esc(bonus.name)}</b>` : ''}
                ${bonus.pid && c.current === bonus.next - 1 && num(bonus.pid) !== me.id ? '<br><b>Hold - the bonus is theirs</b>' : ''}</div>`;
        else if (bonus.pid) out += `<div class="hbs-bonusline">★ Bonus hit <b>${bonus.next ? int(bonus.next) : ''}</b> assigned to <b>${esc(bonus.name || '#' + bonus.pid)}</b>${bonus.by ? ` <small>· by ${esc(String(bonus.by).replace(/ \[\d+\]$/, ''))}</small>` : ''}
            ${(S.me || {}).is_leader ? ' <button type="button" class="hbs-btn hbs-ghost hbs-mini" data-cwbonusclr>Clear</button>' : ''}</div>`;
        if (rw) {
            const mins = rw.hours != null ? Math.max(0, Math.round(+rw.hours * 60)) : null;
            const canNow = q.filter(x => x.can_hit !== false && !x.away && !x.inactive && (!x.presence || x.presence === 'active') && (() => { const e = cwEnergy(x); return e && e.cur >= 25; })()).length;
            const lvl = mins == null ? 'ok' : mins < 15 ? 'low' : mins < 30 ? 'warn' : 'ok';
            const span = mins == null ? '' : mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ' ' + (mins % 60) + ' min' : ''}`;
            const until = mins == null || !mins ? '' : `until ~${tzClock(Math.floor(cwNow() / 1000) + mins * 60)} ${tzTagH()}`;
            const head = mins == null ? 'Queue covers the chain - regen keeps pace' : mins === 0 ? "Queue can't cover the chain right now" : `Queue covers about ${span}`;
            const bon = bonus.next ? `<span class="${rw.bonus_reachable ? 'y' : 'n'}">bonus ${int(bonus.next)} ${rw.bonus_reachable ? 'in reach ✓' : 'out of reach ✗'}</span>` : '';
            out += `<div class="hbs-cover ${lvl}"><div class="h"><i>${lvl === 'low' ? '⚠' : lvl === 'warn' ? '⏳' : '✓'}</i><b>${head}</b>${until ? `<span>${until}</span>` : ''}</div>
                <div class="d">${int(rw.banked_hits)} hit${num(rw.banked_hits) === 1 ? '' : 's'} ready · ${canNow} of ${q.length} can hit now${bon ? ' · ' + bon : ''}</div></div>`;
        }
        out += `<div class="hbs-actions">${cw.queued ? `<button type="button" class="hbs-btn hbs-ghost" data-cw="leave">Leave queue</button>
                ${hitBtn('chain')}
                <button type="button" class="hbs-btn hbs-ghost" data-cw="target" title="Open a weak target's attack page (level 1-3, inactive 60+ days - same pick as Panic Mode)">🎯 Find target</button>
                <button type="button" class="hbs-btn hbs-ghost" data-cw="away">${(q.find(x => num(x.pid) === me.id) || {}).away ? '↩ Back' : '⏸ Away'}</button>${dmBtnHtml()}`
            : `<button type="button" class="hbs-btn" data-cw="join">Join the queue</button>`}
            ${(S.me || {}).is_leader && (S.me || {}).members ? `<select class="hbs-input" data-cwbonus><option value="">🎯 Assign bonus…</option><option value="clear">Clear</option>
                ${S.me.members.slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }))
                    .map(m => `<option value="${m.pid}">${esc(m.name)}</option>`).join('')}</select>` : ''}</div>${cvChainHtml()}</div>`;
        { const mineQ = q.find(x => num(x.pid) === me.id);
          if (mineQ && !mineQ.stats && (cw.statsErr || !cwStatsCached(600000)))
            out += `<div class="hbs-banner hbs-warnb">⚠ <b>Your energy and cooldowns aren't reaching the queue.</b>
                ${cw.statsErr ? `Torn said: <i>${esc(cw.statsErr)}</i>. ` : ''}Chain Watch reads them with your own key on this device (bars, cooldowns, refills) -
                that needs a <b>Limited Access</b> key or higher, and Torn open in a visible tab. Until then you're listed after members whose energy is known.
                <div class="hbs-actions"><button type="button" class="hbs-btn hbs-mini" data-cw="statsretry">↻ Try again</button></div></div>`; }
        const qOk = q.filter(x => !x.away && !x.inactive && (!x.presence || x.presence === 'active'));
        const capHits = qOk.reduce((a, x) => { const e = cwEnergy(x); return a + (e ? Math.floor(e.cur / 25) : 0); }, 0);
        out += dmLineHtml();
        out += cwAlTilesHtml(cfg);
        out += sec(`Queue · ${q.length}`) + (q.length ? `<div class="hbs-cap${capHits === 0 ? ' low' : capHits < 5 ? ' warn' : ''}">${qOk.length ? `⚡ ~${int(capHits)} hits available · ${qOk.length} online` : '⚠ no watchers online'}</div>`
            + cwQueueHtml(q, st, turn, bonus)
            : '<div class="hbs-hint">Nobody queued.</div>');
        out += retalsHtml();
        out += schedHtml();
        const cfgUrl = (S.me || {}).is_leader && cfg.edit_url ? String(cfg.edit_url) : '';
        out += `<div class="hbs-actions"><button type="button" class="hbs-btn${alOpen ? '' : ' hbs-ghost'}" data-alopen>⚙ Configure alerts</button>${alOpen ? '' : '<button type="button" class="hbs-btn hbs-ghost" data-cw="test">🔔 Test my alerts</button><button type="button" class="hbs-btn hbs-ghost" data-nttest title="Only on this device - nothing is sent">🧪 Test notifications</button>'}
            ${(S.me || {}).is_leader ? `<button type="button" class="hbs-btn${cwCfg.open ? '' : ' hbs-ghost'}" data-cwcfgopen>🛠 Chain settings ${cwCfg.open ? '▾' : '▸'}</button>` : ''}</div>`
            + cwCfgHtml(cfg, cfgUrl)
            + alertsCfgHtml();
        out += `<div class="hbs-hint" style="margin-top:8px">📜 Your chain summary is on the <b>History</b> tab (☰ Menu).</div>`;
        out += `<div class="hbs-hint">Alerts: ${[cfg.topAlertSeconds, cfg.restAlertSeconds, cfg.thirdAlertSeconds].filter(x => num(x) > 0).map(mSec).join(' / ')} left · min chain ${int(cfg.minChain)}</div>`;
        return out;
    }
    const cwCfg = { open: false, draft: null, saving: false, err: '' };
    const CWCFG_F = [
        ['topAlertSeconds', '1st alert', 'seconds left on the timer', 10, 300], ['restAlertSeconds', '2nd alert', 'seconds left', 5, 300],
        ['thirdAlertSeconds', '3rd alert (final)', 'seconds left - also sent while someone is "hitting"', 5, 300],
        ['minChain', 'Minimum chain', 'no alerts (not even "You\'re up") below this count', 0, 100000],
        ['bonusWarnHits', 'Bonus heads-up', 'show the bonus banner this many hits before (0 = off)', 0, 50]];
    function cwCfgHtml(cfg, url) {
        if (!cwCfg.open || !((cw.state || {}).me || {}).is_leader) return '';
        const d = cwCfg.draft || (cwCfg.draft = Object.assign({}, ...CWCFG_F.map(([k]) => ({ [k]: num(cfg[k]) })), { firstAlertPrimaryOnly: !!cfg.firstAlertPrimaryOnly,
            dumpOn: !!cfg.dumpOn, dumpCover: cfg.dumpCover !== false, dumpBuffer: num(cfg.dumpBuffer) || 10 }));
        return `<div class="hbs-card hbs-cwcfg"><div class="hbs-sub"><b>Faction chain settings</b> - for everyone's Chain Watch. Saved on the Hub and sent to every connected script at once.</div>
            ${CWCFG_F.map(([k, l, h, lo, hi]) => `<label class="hbs-cfgrow"><span><b>${l}</b><small>${h}</small></span>
                <span class="hbs-cfgin"><input class="hbs-input" type="number" inputmode="numeric" min="${lo}" max="${hi}" step="1" data-cwcfg="${k}" value="${esc(String(d[k]))}">${/Seconds$/.test(k) ? `<small data-cwcfgm="${k}">${mSec(d[k])}</small>` : ''}</span></label>`).join('')}
            <label class="hbs-ck"><input type="checkbox" data-cwcfg="firstAlertPrimaryOnly"${d.firstAlertPrimaryOnly ? ' checked' : ''}> 1st alert to who's up only <small>(off = everyone active in the queue)</small></label>
            <div class="hbs-sub" style="margin-top:8px"><b>💩 Dumping hits</b> - members burning their energy before going offline; the hits before each bonus stay protected.</div>
            <label class="hbs-ck"><input type="checkbox" data-cwcfg="dumpOn"${d.dumpOn ? ' checked' : ''}> Dumping on <small>(shows the 💩 button to queued members)</small></label>
            <label class="hbs-cfgrow"><span><b>Protected hits before a bonus</b><small>nobody can dump into these</small></span>
                <span class="hbs-cfgin"><input class="hbs-input" type="number" inputmode="numeric" min="1" max="100" step="1" data-cwcfg="dumpBuffer" value="${esc(String(d.dumpBuffer))}"></span></label>
            <label class="hbs-ck"><input type="checkbox" data-cwcfg="dumpCover"${d.dumpCover ? ' checked' : ''}> Cover the attack button <small>(dumpers only, inside the protected hits - one tap uncovers it)</small></label>
            ${cwCfg.err ? `<div class="hbs-hint hbs-bad">⚠ ${esc(cwCfg.err)}</div>` : ''}
            <div class="hbs-actions"><button type="button" class="hbs-btn" data-cwcfgsave${cwCfg.saving ? ' disabled' : ''}>${cwCfg.saving ? 'Saving…' : '💾 Save for everyone'}</button>
                <button type="button" class="hbs-btn hbs-ghost" data-cwcfgundo>Undo changes</button></div>
            <div class="hbs-hint">${cfg.set_by ? `Last changed by ${esc(String(cfg.set_by).replace(/ \[\d+\]$/, ''))}${num(cfg.set_at) ? ' · ' + fmtDT(Math.floor(num(cfg.set_at) / 1000)) + ' ' + tzTagH() : ''}` : 'Defaults - nobody has changed them yet.'}${url ? ` · <a href="${esc(url)}" target="_blank" rel="noopener">open on the Hub</a>` : ''}</div></div>`;
    }
    function cwCfgBind() {
        const o = bodyEl.querySelector('[data-cwcfgopen]');
        if (o) o.addEventListener('click', () => { cwCfg.open = !cwCfg.open; cwCfg.draft = null; cwCfg.err = ''; render(true); });
        bodyEl.querySelectorAll('[data-cwcfg]').forEach(i => i.addEventListener(i.type === 'checkbox' ? 'change' : 'input', () => {
            if (!cwCfg.draft) return; const k = i.dataset.cwcfg;
            cwCfg.draft[k] = i.type === 'checkbox' ? i.checked : i.value === '' ? '' : Number(i.value);
            const m = bodyEl.querySelector(`[data-cwcfgm="${k}"]`); if (m) m.textContent = i.value === '' ? '' : mSec(i.value);
        }));
        const u = bodyEl.querySelector('[data-cwcfgundo]'); if (u) u.addEventListener('click', () => { cwCfg.draft = null; cwCfg.err = ''; render(true); });
        const sv = bodyEl.querySelector('[data-cwcfgsave]'); if (sv) sv.addEventListener('click', async () => {
            const d = cwCfg.draft; if (!d || cwCfg.saving) return;
            const bad = CWCFG_F.find(([k, , , lo, hi]) => d[k] === '' || !Number.isFinite(Number(d[k])) || Number(d[k]) < lo || Number(d[k]) > hi);
            if (bad) { cwCfg.err = `${bad[1]} must be ${bad[3]}-${bad[4]}.`; render(true); return; }
            if (!(d.topAlertSeconds > d.restAlertSeconds && d.restAlertSeconds > d.thirdAlertSeconds)) { cwCfg.err = 'Alerts must go down: 1st > 2nd > 3rd.'; render(true); return; }
            if (!(Number(d.dumpBuffer) >= 1 && Number(d.dumpBuffer) <= 100)) { cwCfg.err = 'Protected hits before a bonus must be 1-100.'; render(true); return; }
            cwCfg.saving = true; cwCfg.err = ''; render(true);
            try {
                const r = await hub('cwcfg', { do: 'put', data: d });   // [HB Suite] Hub API - op "cwcfg" put (leaders: Chain Watch settings)
                if (cw.state && r && r.config) cw.state.config = Object.assign({}, cw.state.config || {}, r.config);
                cwCfg.draft = null; cwCfg.open = false;
                toast(r && r.pushed === false ? '🛠 Chain settings saved - scripts get them on their next update.' : '🛠 Chain settings saved and sent to everyone.', true);
            } catch (e) { cwCfg.err = (e && e.message) || 'Could not save.'; }
            cwCfg.saving = false; render(true);
        });
    }
    function cwEnergy(x) {
        const s = x && x.stats; if (!s || s.energyMax == null) return x && x.energy != null ? { cur: num(x.energy), max: null } : null;
        if (x.energy != null) return { cur: num(x.energy), max: num(s.energyMax) };
        let cur = num(s.energyCur); const max = num(s.energyMax), inc = num(s.energyInc) || 5, iv = num(s.energyInt) || 600, first = num(s.energyTick) || iv, at = num(s.at);
        if (at && cur < max) { const el = (Date.now() - at) / 1000; if (el >= first) cur = Math.min(max, cur + inc * (1 + Math.floor((el - first) / iv))); }
        return { cur, max };
    }
    const cwCd = (secs, at) => secs == null ? 0 : Math.max(0, num(secs) - Math.floor((Date.now() - num(at)) / 1000));
    const cwFmtCd = sec => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}:${String(sec % 60).padStart(2, '0')}`; };
    const CW_WEED = '<svg class="hbs-ic" viewBox="0 0 24 24" aria-label="drug"><g fill="#5fbf6a"><path d="M12 22C11 14 11 6 12 2C13 6 13 14 12 22Z"/><path d="M12 22C9 15 6 10 3 8C7 10 10 15 12 22Z"/><path d="M12 22C15 15 18 10 21 8C17 10 14 15 12 22Z"/><path d="M12 22C8 17 4 15 1 15C5 16 9 18 12 22Z"/><path d="M12 22C16 17 20 15 23 15C19 16 15 18 12 22Z"/></g><path d="M12 21.5V24" stroke="#7a5230" stroke-width="1.2" fill="none"/></svg>';
    const CW_CAN = '<img class="hbs-ic" src="https://www.torn.com/images/items/555/large.png" alt="booster" loading="lazy" onerror="this.replaceWith(\'🥫\')">';
    const CW_ICO = {
        drug: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.6 9.6l4.8 4.8" stroke="currentColor" stroke-width="2"/></svg>',
        booster: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="10" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10h10M10 2.5h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
        medical: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
        refill: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2L4.5 13.5h6L9.5 22l9-12h-6z" fill="currentColor"/></svg>' };
    const cwCdTxt = sec => { sec = num(sec); if (!(sec > 0)) return '';
        if (sec < 3570) return Math.max(1, Math.ceil(sec / 60)) + 'm';
        const h = Math.round(sec / 360) / 10; return (h % 1 ? h.toFixed(1) : String(h)) + 'h'; };
    function boostIco(sT, at) {
        if (sT.booster == null) return `<span class="hbs-ci off" title="Booster: not known">${CW_ICO.booster}</span>`;
        const cap = boostCap(), endMs = at + num(sT.booster) * 1000, left = (endMs - Date.now()) / 1000, capH = Math.round(cap / 360) / 10;
        if (!(left > 0)) return `<span class="hbs-ci free" title="Booster: free (cap ${capH}h)">${CW_ICO.booster}</span>`;
        if (left < cap) return `<span class="hbs-ci cd" title="Booster cooldown ${cwCdTxt(left)} of ${capH}h - still usable" data-cdend="${Math.round(endMs)}">${CW_ICO.booster}<em>${cwCdTxt(left)}</em></span>`;
        return `<span class="hbs-ci blk" title="Booster capped (${capH}h) - usable again in ${cwCdTxt(left - cap)}" data-cdend="${Math.round(endMs - cap * 1000)}">${CW_ICO.booster}<em>${cwCdTxt(left - cap)}</em></span>`;
    }
    function cwIcons(x) {
        const sT = x.stats, one = (k, title, endMs, known, offWhy) => {
            if (!known) return `<span class="hbs-ci off" title="${title}: ${offWhy}">${CW_ICO[k]}</span>`;
            const left = (endMs - Date.now()) / 1000;
            return left > 0 ? `<span class="hbs-ci cd" title="${title} cooldown" data-cdend="${Math.round(endMs)}">${CW_ICO[k]}<em>${cwCdTxt(left)}</em></span>`
                            : `<span class="hbs-ci free" title="${title}: free">${CW_ICO[k]}</span>`; };
        if (!sT) return ['drug', 'booster', 'medical', 'refill'].map(k => `<span class="hbs-ci off" title="not shared">${CW_ICO[k]}</span>`).join('');
        const at = num(sT.at);
        return one('drug', 'Drug', at + num(sT.drug) * 1000, sT.drug != null, 'not known')
            + boostIco(sT, at)
            + one('medical', 'Medical', at + num(sT.medical) * 1000, sT.medical != null, 'not known (their script is older than 0.2.60)')
            + (num(sT.refill) === 1 ? `<span class="hbs-ci free" title="Energy refill available">${CW_ICO.refill}</span>` : `<span class="hbs-ci off" title="Energy refill used">${CW_ICO.refill}</span>`);
    }
    function cwQueueHtml(q, st, turn, bonus) {
        const hitsMode = !!store.get(K.cwHits, false), myIx = me ? q.findIndex(x => num(x.pid) === me.id) : -1;
        const tile = (x, i, pod) => {
            const s0 = st[x.pid] || {}, en = cwEnergy(x), hits = en ? Math.floor(en.cur / 25) : null, mine = !!me && num(x.pid) === me.id;
            const up = num(turn.up) === num(x.pid), bk = num(turn.backup) === num(x.pid), bon = bonus.pid && num(bonus.pid) === num(x.pid);
            const hitting = x.hitting_until && x.hitting_until > cwNow(), cant = x.can_hit === false;
            const pres = x.presence === 'idle' ? 'idle' : ((x.presence && x.presence !== 'active') || x.inactive) ? 'off' : 'on';
            const urgent = cant ? `<span class="hbs-qt cant">${esc(s0.state || "Can't hit")}${s0.until && num(s0.until) * 1000 > Date.now() ? ` <em data-cdend="${num(s0.until) * 1000}">${cwCdTxt(num(s0.until) - Date.now() / 1000)}</em>` : ''}</span>`
                : hitting ? '<span class="hbs-qt hit">HITTING</span>'
                : up ? `<span class="hbs-qt up">${turn.reason === 'bonus' ? '★ UP · BONUS' : 'UP'}</span>` : '';
            const rest = urgent ? [] : [bk ? '<span class="hbs-qt">BACKUP</span>' : '', bon ? '<span class="hbs-qt bon">★ BONUS</span>' : '',
                x.dump ? `<span class="hbs-qt dmp">💩 ${x.dump.st === 'on' ? int(x.dump.left) + ' left' : 'stopped'}</span>` : '',
                x.away ? '<span class="hbs-qt">Away</span>' : '', pres === 'off' && !x.away ? '<span class="hbs-qt">Offline</span>' : '',
                mine ? '<span class="hbs-qt you">you</span>' : ''].filter(Boolean);
            const tag = urgent || (rest.length > 1 ? `<span class="hbs-rot" data-rot="${rest.length}">${rest.map((t, k) => `<span${k ? ' hidden' : ''}>${t}</span>`).join('')}</span>` : rest[0] || '');
            const enTxt = !en ? '<span class="hbs-qe none">no data</span>'
                : `<span class="hbs-qe" data-cwhits title="Tap to switch between energy and hits">${hitsMode ? `${int(hits)} hit${hits === 1 ? '' : 's'}` : int(en.cur) + (pod ? ' E' : '')}</span>`;
            const cls = `${up ? ' up' : ''}${mine ? ' me' : ''}${cant || pres === 'off' ? ' dim' : ''}`, tip = x.hits ? ` title="${int(x.hits)} hit${num(x.hits) === 1 ? '' : 's'} landed this chain"` : '';
            return pod
                ? `<div class="hbs-pt${cls}"${tip}><div class="hd"><span class="ps">#${i + 1}</span>${tag}</div><b><span class="hbs-dot ${pres}"></span>${esc(x.name)}</b>${enTxt}<div class="ic">${cwIcons(x)}</div></div>`
                : `<div class="hbs-ch hbs-chrow${cls}"${tip}><div class="t"><span class="ps">#${i + 1}</span><span class="hbs-dot ${pres}"></span><span class="n">${esc(x.name)}</span>${tag}${cant ? '' : enTxt}</div></div>`;
        };
        return (myIx >= 3 ? `<div class="hbs-qyou">You're #${myIx + 1}</div>` : '')
            + `<div class="hbs-pod">${q.slice(0, 3).map((x, i) => tile(x, i, true)).join('')}</div>`
            + (q.length > 3 ? `<div class="hbs-chg hbs-chrows">${q.slice(3).map((x, i) => tile(x, i + 3, false)).join('')}</div>` : '');
    }
    let cwRotN = 0, cwQT = 0;
    function cwQueueTick(force) {
        if (collapsed || tab !== 'chain' || !bodyEl) return;
        cwQT++;
        if (force || cwQT % 3 === 0) { if (!force) cwRotN++;
            bodyEl.querySelectorAll('[data-rot]').forEach(r => { const n = num(r.dataset.rot), k = cwRotN % n; [...r.children].forEach((c, i) => { c.hidden = i !== k; }); }); }
        if (force || cwQT % 15 === 0) { let done = false;
            bodyEl.querySelectorAll('[data-cdend]').forEach(e => { const left = (num(e.dataset.cdend) - Date.now()) / 1000, em = e.tagName === 'EM' ? e : e.querySelector('em');
                if (left <= 0) done = true; else if (em) em.textContent = cwCdTxt(left); });
            if (done) cwShow(); }
    }
    setInterval(() => { try { cwQueueTick(false); } catch (e) {   } }, 1000);
    function cwStatsHtml(x) {
        const s = x.stats; if (!s) return '<span class="n">no energy / cooldown info shared</span>';
        const en = cwEnergy(x), drug = cwCd(s.drug, s.at), boost = cwCd(s.booster, s.at), ref = num(s.refill) === 1;
        return (en ? `<span class="en"><span class="bolt${ref ? '' : ' off'}" title="${ref ? 'Energy refill available' : 'Energy refill used'}">⚡</span>${int(en.cur)}${en.max ? '/' + int(en.max) : ''}</span>` : '')
            + `<span class="${drug > 0 ? 'cd' : 'ok'}" title="Drug cooldown">${CW_WEED}${drug > 0 ? cwFmtCd(drug) : '✓'}</span>`
            + (() => { const cap = boostCap(), capH = Math.round(cap / 360) / 10;
                return boost <= 0 ? `<span class="ok" title="Booster: free (cap ${capH}h)">${CW_CAN}✓</span>`
                    : boost < cap ? `<span class="cd" title="Booster cooldown ${cwFmtCd(boost)} of ${capH}h - still usable">${CW_CAN}${cwFmtCd(boost)}</span>`
                    : `<span class="blk" title="Booster capped (${capH}h) - usable again in ${cwFmtCd(boost - cap)}">${CW_CAN}${cwFmtCd(boost - cap)}</span>`; })();
    }
    async function cwAction(a, b) {
        if (a === 'target') { const G = bonusGuard();
            if (G && G.last && !confirm(`The next hit is bonus ${G.next} - assigned to ${G.name}. Find a target anyway?`)) return;
            if (G && !G.last) toast(`⚠ Bonus ${G.next} (${G.name}'s) is ${G.left} hits away.`, false);
            if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 4000); }
            const W = warNow();
            if (W && W.kind === 'ongoing') {
                toast('🎯 Finding an easy war target…');
                const t = await warTarget().catch(e => ({ why: e.message || 'the enemy list could not be read' }));
                if (t && t.pid) { toast(`🎯 War target: ${t.name} · FF ${t.ff.toFixed(2)}`, true); openAttack(t.pid); return; }
                toast(`🎯 No war target (${(t && t.why) || 'none available'}) - opening a random target.`, false);
            } else toast('🎯 Finding a weak target…');
            openPanicTarget(); return; }
        if (a === 'statsretry') { store.set(K.cwStats, null); const st = await cwStats(true); toast(st ? '✓ Energy and cooldowns sent to the queue.' : '⚠ Still not readable: ' + (cw.statsErr || 'no answer'), !!st); render(true); return; }
        if (a === 'retry') { cwDisconnect(); cw.fails = 0; cw.err = ''; cw.token = null; store.set(K.cwTok, null); cw.connecting = false; cwConnect(); return; }
        if (a === 'open') { tab = 'chain'; store.set(K.tab, tab); if (collapsed) setCollapsed(false); else render(); return; }
        const S = cw.state || (cw.state = {}), Q = S.queue || (S.queue = []), mine = Q.find(x => num(x.pid) === me.id);
        if (b) b.disabled = true;
        if (a === 'join') {
            onbSet({ join: true });
            let st = cwStatsCached(600000); if (!st) st = await cwStats(true);
            cwSend(st ? { t: 'join', stats: st } : { t: 'join' }); if (st) cwStats(false);
            if (!st) toast("⚠ Joined - but your energy and cooldowns couldn't be read" + (cw.statsErr ? ': ' + cw.statsErr : '') + '. See the note on the Chain tab.', false);
            if (!mine) { const en = st ? num(st.energyCur) : null, row = { pid: me.id, name: me.name, energy: en, can_hit: true, stats: st, hits: 0, presence: 'active' };
                let at = Q.findIndex(q => q.energy == null || (en != null && num(q.energy) < en)); if (at < 0) at = Q.length; Q.splice(at, 0, row); }
            cw.queued = true; cw.optimistic = { queued: true, at: Date.now() }; store.set(K.cwq, true); cwPresence();
        } else if (a === 'leave') {
            cwSend({ t: 'leave' }); S.queue = Q.filter(x => num(x.pid) !== me.id);
            cw.queued = false; cw.optimistic = { queued: false, at: Date.now() }; store.set(K.cwq, false);
            alLeftQueue();
        } else if (a === 'hitting') {
            const on = !(mine && num(mine.hitting_until) > cwNow());
            cwSend({ t: 'hitting', on }); if (mine) mine.hitting_until = on ? cwNow() + 20000 : 0;
            if (on && mine && mine.away) { cwSend({ t: 'away', on: false }); mine.away = false; }
            if (on) alStopAll();
            if (pinEl) pinEl.dataset.sig = '';
        }
        else if (a === 'away') { const on = !(mine || {}).away; cwSend({ t: 'away', on }); if (mine) mine.away = on; }
        else if (a === 'test') { cwSend({ t: 'test_alert' }); onbSet({ test: true }); }
        drawChips(); drawPin(); if (!collapsed && tab === 'chain') render(true);
    }
    function chainBind() {
        cwAlTilesTick(); dmBind();
        bindChips('cwsub', v => { cwSub = v; });
        try { cwQueueTick(true); } catch (e) {   }
        bodyEl.querySelectorAll('[data-cwhits]').forEach(e => e.addEventListener('click', () => { store.set(K.cwHits, !store.get(K.cwHits, false)); render(true); }));
        bodyEl.querySelectorAll('[data-cw]').forEach(b => b.addEventListener('click', () => cwAction(b.dataset.cw, b)));
        bodyEl.querySelectorAll('[data-nttest]').forEach(b => b.addEventListener('click', ntTestStart));
        const sel = bodyEl.querySelector('[data-cwbonus]');
        const setBonus = pid => { cwSend({ t: 'bonus', pid });
            const S = cw.state || {}, b = S.bonus || (S.bonus = {}), m = pid && ((S.me || {}).members || []).find(x => num(x.pid) === pid);
            b.pid = pid || null; b.name = m ? m.name : null; b.by = me.name;
            toast(pid ? `★ Bonus hit assigned to ${m ? m.name : '#' + pid}` : 'Bonus assignment cleared', false); render(true); };
        if (sel) sel.addEventListener('change', () => { if (!sel.value) return; const v = sel.value; sel.value = ''; sel.blur(); setBonus(v === 'clear' ? null : Number(v)); });
        const bc = bodyEl.querySelector('[data-cwbonusclr]'); if (bc) bc.addEventListener('click', () => setBonus(null));
        retalsBind(); schedBind(); alertsCfgBind(); cwCfgBind(); cvChainBind();
    }

    let myOc = null, myOcAt = 0;
    function syncMyOc(d) { store.set(K.myOcSync, { at: Date.now(), d }); applyMyOc(d, Date.now()); }
    function applyMyOc(d, at) {
        myOc = d; myOcAt = at;
        const cs = String((myOc && myOc.current && (myOc.current.crime_id || myOc.current.id)) || 0), was = store.get(K.ocCurSig, null);
        if (cs !== was) { store.set(K.ocCurSig, cs); if (was !== null) { store.set(K.ocShareAt, 0); store.set(K.sharePingAt, 0); } }
        try { drawOcPin(); drawTabDots(); } catch (e) {   }
    }
    async function loadMyOc(force) {
        const S = store.get(K.myOcSync, null);
        if (!force && S && S.d && num(S.at) > myOcAt && Date.now() - num(S.at) < 170000) { myOc = S.d; myOcAt = num(S.at); return myOc; }
        if (!force && myOc && Date.now() - myOcAt < 60000) return myOc;
        try { myOc = await live('myoc'); myOcAt = Date.now();
            const cs = String((myOc && myOc.current && (myOc.current.crime_id || myOc.current.id)) || 0), was = store.get(K.ocCurSig, null);
            if (cs !== was) { store.set(K.ocCurSig, cs); if (was !== null) { store.set(K.ocShareAt, 0); store.set(K.sharePingAt, 0); } }
        } catch (e) {   }   // [HB Suite] Hub API — op live "myoc"
        return myOc;
    }
    const payDay = p => !p || !p.pay_day ? '' : shortMoney(p.pay_day);
    const ocEarliest = c => num(c.ready_at) ? num(c.ready_at) + Math.max(0, num(c.seats) - num(c.filled)) * 86400 : 0;
    function payHero(p, readyAt, open, noWhen) {
        if (!p || !p.pay_day) return '';
        const ra = num(readyAt);
        const when = noWhen ? '' : ra ? (ra > nowS() ? `${open ? 'pays out in at least' : 'pays out in'} ~<span data-until="${ra}">${dur(ra - nowS())}</span>` : 'ready to pay out') : p.days != null ? `pays out in ~${(+p.days).toFixed(1)} days` : '';
        if (p.yours) return `<div class="hbs-pay"><div class="l">💰 Pay per day (est) · per member</div>
            <div class="hbs-pay2"><div><small>Normal</small><b>${p.normal ? shortMoney(p.normal) : '-'}</b></div><div><small>Joined at</small><b>${shortMoney(p.pay_day)}</b></div></div>
            ${when ? `<div class="s">${when}</div>` : ''}</div>`;
        const sub = [p.yours ? 'from when you joined' : '', p.est && p.normal && p.normal !== p.pay_day ? `normal ${shortMoney(p.normal)} / day` : '', when].filter(Boolean);
        return `<div class="hbs-pay${p.join_now ? ' jn' : ''}"><div class="l">${p.join_now ? '⚡ JOIN NOW · ' : '💰 '}${p.yours ? 'Your pay' : 'Pay'} per day (est)</div>
            <div class="v">${payDay(p)}<small> / member / day</small></div>
            ${sub.length ? `<div class="s">${sub.join(' · ')}</div>` : ''}</div>`;
    }
    const ocWhen = t => t ? new Date(t * 1000).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    function slotsHtml(d) {
        if (!d || !(d.slots || []).length) return '';
        return sec(`Seats · ${d.slots.filter(x => x.pid).length}/${d.slots.length} filled`) + d.slots.map(x => `<div class="hbs-seat${x.you ? ' me' : ''}${x.pid ? '' : ' open'}">
            <div class="t"><b>${esc(x.position)}${x.weight != null ? ` <small class="hbs-wt" title="This role's share of the crime's success (tornprobability role weights)">${x.weight}% weight</small>` : ''}</b><span>${x.pid ? `<a href="https://www.torn.com/profiles.php?XID=${x.pid}">${esc(x.name || String(x.pid))}</a>${x.you ? ' <b class="hbs-good">you</b>' : ''}` : '<i>open seat</i>'}</span></div>
            ${x.pid ? `<div class="b"><i><em style="width:${Math.min(100, Math.round(num(x.progress)))}%"></em></i><small>planning ${Math.round(num(x.progress))}%</small>${x.rate != null ? `<small><b>${x.rate}%</b> CPR</small>` : ''}</div>` : ''}</div>`).join('');
    }
    let ocSub = 'loans', ocSubL = null;
    async function ocHtml() {
        const [MY, O] = await Promise.all([loadMyOc(true), readOpt('m', 'db/crimes.json')]);
        const cur = MY && MY.current, as = MY && MY.assignment, sh = store.get(K.share, {}) || {};
        const share = `<button type="button" class="hbs-tog${sh.oc ? ' on' : ''}" data-occpr><span>📊 Share my pass rates<small>with leaders - for Team Builder and assignments</small></span><i></i></button><div class="hbs-msg" data-occprmsg></div>`;
        const dim = x => ` <span style="opacity:.55">· ${x}</span>`;
        let out = '';
        if (cur) {
            const p = cur.pay || {}, open = num(cur.filled) < num(cur.seats);
            const seat = x => `<div class="hbs-li${x.you ? ' hbs-ocyou' : ''}"><span>${x.you ? '<b>' : ''}${esc(x.position)}${x.you ? '</b>' : ''}${dim(x.pid ? `<a href="#" data-prof="${num(x.pid)}">${esc(x.name || '#' + x.pid)}</a>` : '<span class="hbs-ocopen">open seat</span>')}</span>
                <b>${x.pid ? `${x.progress != null ? Math.round(x.progress) + '%' : '-'} · ${x.rate != null ? x.rate + '%' : '-'}` : '—'}</b></div>`;
            out += `<div class="hbs-card hbs-gold"><div class="hbs-r1"><span class="hbs-name">🕵 ${esc(cur.crime)} <span style="opacity:.55;font-weight:normal">· ${esc(cur.position)}</span></span>
                <span class="hbs-chip">${esc(cur.status)}${cur.difficulty != null ? ' · Lvl ' + esc(String(cur.difficulty)) : ''}</span></div>
                <div class="hbs-ocpay"><span class="hbs-sub">${cur.rate != null ? cur.rate + '% your pass rate' : ''}${cur.joined_at ? ' · joined ' + ocWhen(cur.joined_at) : ''}</span>
                ${p.pay_day ? `<span><b>${shortMoney(p.pay_day)}</b><small> / day${p.yours ? ' · joined' : ''}</small></span>` : ''}</div>`
                + tiles([[`${cur.filled}/${cur.seats}`, 'Filled'], [Math.round(num(cur.progress)) + '%', 'Planning'],
                    [cur.success != null ? Math.round(cur.success) + '%' : '-', 'Crime success', open ? 'seats filled' : 'all seats'],
                    [cur.ready_at ? `<span data-until="${ocEarliest(cur)}">-</span>` : '-', open ? 'Earliest' : 'Ready in']])
                + ((cur.slots || []).length ? `<div class="hbs-sec2">Seats · planning · pass rate</div>${cur.slots.map(seat).join('')}` : '')
                + `<div class="hbs-actions"><a class="hbs-btn" href="${OC_LINK(cur.crime_id)}" style="flex:1;text-align:center">Open the crime</a></div>${share}</div>`;
        } else {
            const P = [];
            if (as && !as.joined) P.push({ crime: as.crime, crime_id: as.kind === 'live' ? as.crime_id : null, position: as.position, rate: as.rate, pay: as.pay && as.pay.pay_day,
                success: as.succ, assigned: true, leave: as.leave, spawn: as.kind !== 'live', changed: as.changed, join_now: !!(as.pay && as.pay.join_now) });
            (MY && MY.picks || []).forEach(x => { if (P.length < 3 && !P.some(y => y.crime_id && String(y.crime_id) === String(x.crime_id)))
                P.push({ crime: x.crime, crime_id: x.crime_id, position: x.position, rate: x.rate, pay: x.pay_day, success: x.success, filled: x.filled, seats: x.seats }); });
            out += `<div class="hbs-card hbs-gold"><div class="hbs-r1"><span class="hbs-name">🕵 Not in a crime</span>${P.length ? `<span class="hbs-chip">${P.length} pick${P.length === 1 ? '' : 's'}</span>` : ''}</div>`
                + (P.length ? `<div class="hbs-sub" style="text-align:left">Your best crimes to join now${as && !as.joined ? ' - your assignment first' : ''}.</div>`
                    + P.map((x, i) => `<div class="hbs-ocpick${x.assigned ? ' asg' : ''}"><div class="hbs-r1"><span><b>${i + 1}. ${esc(x.crime)}</b>${dim(esc(x.position || ''))}</span>${x.assigned ? '<span class="hbs-chip on">📌 Assigned</span>' : ''}</div>
                        ${x.changed ? `<div class="hbs-hint" style="text-align:left">↻ Your assignment changed${x.changed.from ? ` from <b>${esc(x.changed.from)}</b>` : ''}.</div>` : ''}
                        <div class="hbs-ocpk"><span>your rate <b>${x.rate != null ? Math.round(x.rate) + '%' : '-'}</b> · success <b>${x.success != null ? Math.round(x.success) + '%' : '-'}</b>${x.seats ? dim(`${x.filled}/${x.seats} filled`) : ''}</span>
                            ${x.pay ? `<span><b>${shortMoney(x.pay)}</b><small> /day</small></span>` : ''}</div>
                        ${x.leave ? `<div class="hbs-banner">↪ Leave <b>${esc(x.leave.crime)}</b> first - your planning there hasn't started.</div>` : ''}
                        ${x.spawn ? '<div class="hbs-hint" style="text-align:left">Waiting for this crime to be spawned.</div>'
                            : x.crime_id ? `<div class="hbs-actions"><a class="hbs-btn${x.assigned ? '' : ' hbs-ghost'}" href="${OC_LINK(x.crime_id)}" style="flex:1;text-align:center">${x.join_now ? '⚡ Join now' : 'Join'}</a></div>` : ''}</div>`).join('')
                    : `<div class="hbs-sub">You're not in a crime and nothing is open for you right now. The Hub re-plans every few minutes.</div>`)
                + share + '</div>';
        }
        const staff = !!(me.leader || me.loans);
        const leadHtml = staff ? await ocLeadersHtml() : '';
        const recent = await ocRecentHtml(true);
        const S1 = (staff ? [['loans', `🧰 Loans${ocParts.n.loans ? ' · ' + ocParts.n.loans : ''}`]] : []).concat([['done', '✅ Completed']]);
        if (!S1.some(x => x[0] === ocSub)) ocSub = S1[0][0];
        out += chips('ocsub', S1, ocSub) + `<div class="hbs-ocpanel">${ocSub === 'loans' ? (ocParts.loans || '') : (recent || '<div class="hbs-hint">No completed crimes yet.</div>')}</div>`;
        if (me.leader && leadHtml) {
            const NN = ocParts.n, nos = ocDep.d && ocDep.d.sharing ? ocDep.d.sharing.filter(x => !x.sharing).length : null;
            const S2 = [['notify', `📣 Notify · ${int(NN.notify || 0)}`], ['delayed', `⏰ Delayed · ${int(NN.delayed || 0)}`], ['paused', `⏸ Paused · ${int(NN.paused || 0)}`],
                ['cpr', `📡 Sharing CPR${nos != null ? ' · ' + nos : ''}`]];
            if (!ocSubL || !S2.some(x => x[0] === ocSubL)) ocSubL = (S2.find(([k]) => k === 'cpr' ? nos > 0 : num(NN[k]) > 0) || S2[0])[0];
            const pane = ocSubL === 'cpr' ? flat(() => { ocDeployedHtml(); return ocSharingHtml(); }) : (ocParts[ocSubL] || '');
            out += `<div class="hbs-sec">Leaders</div>` + chips('ocsubl', S2, ocSubL) + `<div class="hbs-ocpanel">${pane}</div>`;
        }
        out += `<div class="hbs-hint" style="margin-top:8px">📜 Your OC summary and latest crimes are on the <b>History</b> tab (☰ Menu).</div>`;
        return out;
    }
    function ocBind() {
        if (me.leader || me.loans) ocLeadersBind();
        bindChips('ocsub', v => { ocSub = v; }); bindChips('ocsubl', v => { ocSubL = v; });
        const b = bodyEl.querySelector('[data-occpr]'); if (!b) return;
        b.addEventListener('click', async () => {
            const m = bodyEl.querySelector('[data-occprmsg]'); b.disabled = true; if (m) m.textContent = 'Saving…';
            try { await shareOcToggle(); render(true); } catch (e) { b.disabled = false; if (m) m.textContent = e.message; }
        });
    }
    async function shareOcToggle() {
        // [HB Suite] Hub API — op "share_get" then "share_set": flip OC pass rates, keep every other sharing choice
        const g = await hub('share_get'), st = Object.assign({ bs: 'off', ws: 'off', ready: false, oc: false, cw: false }, g.settings || {});
        const v = { bs: st.bs, ws: st.ws, ready: false, oc: !st.oc, cw: false };
        const r = await hub('share_set', v);
        store.set(K.share, r.settings || v);
        if (v.oc) { store.set(K.ocTag, ''); shareTick(true); }
        return v.oc;
    }
    let ocMeT = null, ocMeAt = 0;
    const ocMeAllowed = () => !!me && !!getKey() && (store.get(K.share, null) || { oc: true }).oc !== false;
    function ocMeSoon() {
        if (ocMeT || !ocMeAllowed()) return;
        ocMeT = setTimeout(() => { ocMeT = null; ocMeCheck(false); }, Math.max(3000, 20000 - (Date.now() - ocMeAt)));
    }
    async function ocMeCheck(again) {
        if (!ocMeAllowed()) return;
        ocMeAt = Date.now();
        try {
            // [HB Suite] Torn API — instant join / leave: the member's OWN current crime (v2 user/organizedcrime, 1 call,
            const d = await tornGet('https://api.torn.com/v2/user/organizedcrime');
            const has = d && ('organizedCrime' in d || 'organizedcrime' in d); if (!has) return;
            const c = d.organizedCrime !== undefined ? d.organizedCrime : d.organizedcrime;
            const crime = c && typeof c === 'object' && num(c.id) > 0 ? c : null;
            const seat = crime ? (crime.slots || []).find(sl => sl.user && num(sl.user.id) === num(me.id)) : null;
            const sig = crime && seat ? crime.id + ':' + seat.position : '0';
            if (sig === store.get(K.ocMeSig, null)) {
                if (!again && !ocMeT) ocMeT = setTimeout(() => { ocMeT = null; ocMeCheck(true); }, 32000);
                return;
            }
            // [HB Suite] Hub API — op "oc_feed" me: the member's own crime (or null = in no crime); no key
            const r = await hub('oc_feed', { do: 'me', crime: crime && seat ? crime : null });
            if (r && r.ok && !r.throttled) { store.set(K.ocMeSig, sig); try { liveClear(); } catch (e) {   } myOcAt = 0; ocPinTick();
                store.set(K.ocShareAt, 0); store.set(K.sharePingAt, 0); shareTick(true); }
        } catch (e) {   }
    }
    let ocPageT = null;
    function ocPageWatch() {
        if (!modOn('ocpage') || !/factions\.php/.test(location.href)) return;
        document.addEventListener('click', e => {
            if (!/tab=crimes/.test(location.hash) || !pageScrapeAllowed()) return;
            const b = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
            if (!b || b.closest('#hbs-panel, .torn-launcher')) return;
            ocMeSoon();
        }, true);
        document.addEventListener('click', e => {
            const b = e.target && e.target.closest ? e.target.closest('.hbs-ocdis [class*="joinButton"]') : null;
            if (b) { e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);
        const norm = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
        const cardOf = el => { let box = el; for (let i = 0; i < 12 && box; i++) { if (box.querySelector && box.querySelector('[class*="slotBody___"]')) return box; box = box.parentElement; } return null; };
        const markDisabled = names => {
            const off = new Set((names || []).map(norm)), want = new Set();
            if (off.size) document.querySelectorAll('[class*="panelTitle"]').forEach(t => {
                if (!off.has(norm(t.textContent))) return;
                const card = cardOf(t.parentElement); if (!card || !card.querySelector('[class*="joinButton"]')) return;
                const mine = me && [...card.querySelectorAll('a[href*="XID="]')].some(a => { const m = /XID=(\d+)/.exec(a.getAttribute('href') || ''); return m && num(m[1]) === num(me.id); });
                if (!mine) want.add(card);
            });
            document.querySelectorAll('.hbs-ocdis').forEach(n => { if (!want.has(n)) n.classList.remove('hbs-ocdis'); });
            want.forEach(n => { if (!n.classList.contains('hbs-ocdis')) n.classList.add('hbs-ocdis'); });
        };
        const topRow = inner => { let el = inner; while (el && el.parentElement) { const p = el.parentElement; let n = 0, isRow = false;
            for (const c of p.children) if (c.querySelector && c.querySelector('[class*="panelTitle"]')) { n++; if (c === el) isRow = true; }
            if (n >= 2 && isRow) return el; el = p; } return null; };
        const pinTop = card => { try {
            const keep = card ? topRow(card) : null;
            document.querySelectorAll('[data-hbs-octop]').forEach(el => { if (el !== keep) { el.style.removeProperty('order'); el.removeAttribute('data-hbs-octop'); } });
            document.querySelectorAll('[data-hbs-ocflex]').forEach(c => { if (!keep || c !== keep.parentElement) { c.style.removeProperty('display'); c.style.removeProperty('flex-direction'); c.removeAttribute('data-hbs-ocflex'); } });
            if (!keep) return;
            const box = keep.parentElement, disp = String(getComputedStyle(box).display || '');
            if (!/flex|grid/.test(disp)) { box.style.display = 'flex'; box.style.flexDirection = 'column'; box.setAttribute('data-hbs-ocflex', '1'); }
            if (keep.getAttribute('data-hbs-octop') !== '1') { keep.style.order = '-1'; keep.setAttribute('data-hbs-octop', '1'); }
        } catch (e) {   } };
        const payTags = MY => {
            const P = (MY && MY.crime_pay) || {}, cur = MY && MY.current, want = new Map();
            document.querySelectorAll('[id^="crime-history-root-"]').forEach(root => {
                const id = root.id.slice('crime-history-root-'.length), card = cardOf(root); if (!card) return;
                const t = card.querySelector('[class*="panelTitle"]'); if (!t) return;
                const x = P[id], mine = cur && String(cur.crime_id) === id && cur.pay && cur.pay.pay_day;
                if (mine) want.set(t, { cls: 'you', html: `<b>${shortMoney(cur.pay.pay_day)}</b>/day<small>your pay</small>`, tip: 'Your pay per member per day, from when you joined (est)' });
                else if (x && x.s === 'r' && x.jn) want.set(t, { cls: 'jn', html: `⚡ <b>${shortMoney(x.jn)}</b>/day<small>join now</small>`, tip: 'Pay per member per day if you join now (est)' });
                else if (x && x.s === 'p' && x.n) want.set(t, { cls: '', html: `💰 <b>${shortMoney(x.n)}</b>/day`, tip: 'Normal pay per member per day (est)' });
            });
            const hdrOf = t => { const card = cardOf(t); let h = t; while (h.parentElement && h.parentElement !== card) h = h.parentElement; return h.parentElement === card ? h : t; };
            const W2 = new Map(); want.forEach((w, t) => W2.set(hdrOf(t), w));
            document.querySelectorAll('.hbs-ocpayrow').forEach(r => { const h = r.previousElementSibling; if (!h || !W2.has(h)) r.remove(); });
            W2.forEach((w, h) => {
                let row = h.nextElementSibling; if (!row || !row.classList.contains('hbs-ocpayrow')) { row = el('div', 'hbs-ocpayrow'); h.insertAdjacentElement('afterend', row); }
                let n = row.firstElementChild; if (!n) { n = el('span', 'hbs-ocpay'); row.appendChild(n); }
                const cls = 'hbs-ocpay' + (w.cls ? ' ' + w.cls : '');
                if (n.className !== cls) n.className = cls;
                if (n.innerHTML !== w.html) n.innerHTML = w.html;
                if (n.title !== w.tip) n.title = w.tip;
            });
        };
        const cprRow = () => {
            const btns = document.querySelector('#faction-crimes-root [class*="buttonsContainer"]');
            let row = document.querySelector('.hbs-cprrow');
            if (!btns || !me) { if (row) row.remove(); return; }
            if (!row) {
                row = el('div', 'hbs-cprrow');
                row.addEventListener('click', async e => {
                    const b = e.target.closest('[data-cpr]'); if (!b || b.disabled) return;
                    const m = row.querySelector('.hbs-cprmsg'); b.disabled = true; if (m) m.textContent = 'Saving…';
                    try { const on = await shareOcToggle(); if (m) m.textContent = on ? '✔ Sharing on.' : 'Sharing off.';
                        setTimeout(() => { if (m) m.textContent = ''; }, 4000); try { if (tab === 'oc' && !collapsed) render(true); } catch (x) {   } }
                    catch (x) { if (m) m.textContent = x.message; }
                    b.disabled = false; cprRow();
                });
            }
            if (btns.nextElementSibling !== row) btns.insertAdjacentElement('afterend', row);
            const on = !!(store.get(K.share, {}) || {}).oc, w = row.offsetWidth || btns.offsetWidth;
            const html = `<span class="hbs-cprhb">🕵️ HB</span><span class="hbs-cprtx">${w < 560 ? 'For OC seat planning' : 'Share your pass rate per role, so leaders can seat you in the roles you pass best'}</span>`
                + `<span class="hbs-cprmsg"></span><button type="button" class="hbs-cprbtn${on ? ' on' : ''}" data-cpr><i></i>Share Pass Rates: ${on ? 'On' : 'Off'}</button>`;
            const key = html + (w < 330 ? 'n' : '');
            if (row.dataset.h !== key) { const msg = row.querySelector('.hbs-cprmsg'), keepMsg = msg ? msg.textContent : '';
                row.dataset.h = key; row.innerHTML = html; row.classList.toggle('hbs-cprnarrow', w < 330);
                const m2 = row.querySelector('.hbs-cprmsg'); if (m2 && keepMsg) m2.textContent = keepMsg; }
        };
        const run = async () => {
            if (!/tab=crimes/.test(location.hash)) { markDisabled([]); pinTop(null); try { payTags(null); } catch (e) {   } try { cprRow(); } catch (e) {   } return; }
            try { cprRow(); } catch (e) {   }
            const MY = await loadMyOc(false), as = MY && MY.assignment;
            document.querySelectorAll('.hbs-ocseat,.hbs-occard').forEach(n => n.classList.remove('hbs-ocseat', 'hbs-occard'));
            markDisabled(MY && MY.disabled);
            try { payTags(MY); } catch (e) {   }
            const aRoot = as && as.crime_id ? document.getElementById('crime-history-root-' + as.crime_id) : null;
            pinTop(aRoot ? cardOf(aRoot) : null);
            if (!as || as.joined || !as.crime_id) return;
            const root = aRoot; if (!root) return;
            let card = root; for (let i = 0; i < 10 && card && !card.querySelector('[class*="slotBody___"]'); i++) card = card.parentElement;
            if (!card) return;
            card.classList.add('hbs-occard');
            const clean = t => norm(t).replace(/\s+\d+%?$/, ''), base = t => clean(String(t).replace(/#\s*\d+/g, ''));
            const slots = [...card.querySelectorAll('[class*="slotBody___"]')].map(b => b.closest('[class*="slot___"]') || b.parentElement).filter(Boolean);
            const titled = (slot, f, want) => [...slot.querySelectorAll('*')].some(x => (x.textContent || '').length <= 40 && f(x.textContent) === want);
            let seat = slots.find(sl => titled(sl, clean, clean(as.position)));
            if (!seat) { const same = slots.filter(sl => titled(sl, base, base(as.position))); seat = same.find(sl => sl.querySelector('[class*="joinButton"]')) || same[0]; }
            if (seat) seat.classList.add('hbs-ocseat');
        };
        const sched = () => { clearTimeout(ocPageT); ocPageT = setTimeout(run, 400); };
        new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
        window.addEventListener('hashchange', sched); sched();
    }

    let rcFilter = 'open';
    const rcPg = { filter: null, rows: [], total: 0, counts: null, me: {}, loading: false, at: 0, err: '' };
    async function rcPage(reset) {
        if (rcPg.loading) return;
        rcPg.loading = true;
        try {
            const off = reset ? 0 : rcPg.rows.length;
            const d = await hub('rc', { do: 'page', filter: rcFilter, offset: off, limit: 30 });   // [HB Suite] Hub API — op "rc" page (leaders, 30 rows)
            if (reset) rcPg.rows = [];
            const have = new Set(rcPg.rows.map(r => num(r.pid)));
            rcPg.rows.push(...(d.recruits || []).filter(r => !have.has(num(r.pid))));
            rcPg.total = num(d.total); rcPg.counts = d.counts || rcPg.counts; rcPg.me = d.me || rcPg.me; rcPg.filter = rcFilter; rcPg.at = Date.now(); rcPg.err = '';
        } catch (e) { rcPg.err = e.message || 'Could not load the Hub list.'; if (reset) rcPg.filter = rcFilter; }
        rcPg.loading = false;
    }
    async function rcHubHtml() {
        if (rcPg.filter !== rcFilter || !rcPg.at || Date.now() - rcPg.at > 120000) await rcPage(true);
        const L = rcPg.rows, my = rcPg.me || {}, C = rcPg.counts || {};
        const lab = (k, l) => [k, `${l}${C[k] != null ? ' · ' + int(C[k]) : ''}`];
        return chips('rcf', [lab('open', 'Open'), lab('mine', 'Claimed by me'), lab('unclaimed', 'Unclaimed'), lab('all', 'All')], rcFilter)
            + `<div class="hbs-rstool"><span class="hbs-hint">${int(rcPg.total)} recruits · best score first · shared with every leader</span><button type="button" class="hbs-btn hbs-ghost hbs-mini" data-rcref>↻</button></div>`
            + (rcPg.err ? `<div class="hbs-hint hbs-bad">${esc(rcPg.err)}</div>` : '')
            + (L.length ? L.map(r => { const x = r.data || {}, fit = x.fit || {};
                return `<div class="hbs-card"><div class="hbs-r1"><a class="hbs-name" href="https://www.torn.com/profiles.php?XID=${r.pid}">${esc(r.name)} [${r.pid}]</a>
                    <span class="hbs-chip">${fit.pct != null ? 'score ' + Math.round(fit.pct) : '-'}</span></div>
                    ${rsDataTiles(x)}${x.factionName ? `<div class="hbs-hint">In ${esc(x.factionName)}</div>` : ''}
                    <div class="hbs-sub">Status <b>${esc(r.status)}</b>${r.claim_name ? ` · claimed by <b>${esc(r.claim_name)}</b>` : ''}</div>
                    ${r.note ? `<div class="hbs-detail">📝 ${esc(r.note)}</div>` : ''}
                    <div class="hbs-actions">${num(r.claim_pid) === num(my.id) ? `<button type="button" class="hbs-btn hbs-ghost" data-rc="${r.pid}" data-ra="unclaim">Unclaim</button>`
                        : `<button type="button" class="hbs-btn" data-rc="${r.pid}" data-ra="claim"${r.claim_name ? ` data-take="${esc(r.claim_name)}"` : ''}>Claim</button>`}
                        <select class="hbs-input" data-rcs="${r.pid}">${['new', 'contacted', 'joined', 'declined'].map(s => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
                        <button type="button" class="hbs-btn hbs-ghost" data-rc="${r.pid}" data-ra="note">📝</button>
                        <a class="hbs-btn hbs-ghost" href="https://www.torn.com/messages.php#/p=compose&XID=${r.pid}">✉</a>
                        <button type="button" class="hbs-btn hbs-ghost" data-rc="${r.pid}" data-ra="remove">✕</button></div>
                    <div class="hbs-msg" data-msg="rc${r.pid}"></div></div>`; }).join('') + pgMore('rc', L.length, rcPg.total, rcPg.loading)
                : '<div class="hbs-empty">No recruits here.</div>');
    }
    function rcHubBind() {
        bindChips('rcf', v => { rcFilter = v; });
        const rf = bodyEl.querySelector('[data-rcref]'); if (rf) rf.addEventListener('click', () => { rcPg.at = 0; render(true); });
        pgBind(async () => { await rcPage(false); render(true); });
        const local = (pid, body) => { const i = rcPg.rows.findIndex(r => num(r.pid) === pid); if (i < 0) return; const r = rcPg.rows[i], my = rcPg.me || {};
            if (body.action === 'claim') { r.claim_pid = my.id; r.claim_name = my.name; }
            else if (body.action === 'unclaim') { r.claim_pid = null; r.claim_name = null; }
            else if (body.action === 'status') r.status = body.status;
            else if (body.action === 'note') r.note = body.note;
            else if (body.action === 'remove') { rcPg.rows.splice(i, 1); rcPg.total = Math.max(0, rcPg.total - 1); } };
        const act = async (pid, body) => { const m = msgIn('rc' + pid);
            try { await hub('rc', { do: 'update', body: Object.assign({ pid }, body) }); local(pid, body); render(true); }   // [HB Suite] Hub API — op "rc" update
            catch (e) { if (m) m.textContent = e.message; } };
        bodyEl.querySelectorAll('[data-rc]').forEach(b => b.addEventListener('click', () => {
            const pid = Number(b.dataset.rc), a = b.dataset.ra;
            if (a === 'claim' && b.dataset.take && !confirm(`Take this recruit over from ${b.dataset.take}?`)) return;
            if (a === 'remove' && !confirm('Remove this recruit from the list?')) return;
            if (a === 'note') { const n = prompt('Shared note (everyone in leadership sees it):', ''); if (n == null) return; act(pid, { action: 'note', note: n }); return; }
            if (a === 'remove' && rsPool[pid]) { rsPool[pid][9] = 1; rsPoolSave(); }
            act(pid, { action: a });
        }));
        bodyEl.querySelectorAll('[data-rcs]').forEach(s => s.addEventListener('change', () => {
            const pid = Number(s.dataset.rcs); if (rsPool[pid]) { rsPool[pid][9] = ['declined', 'joined'].includes(s.value) ? 1 : 0; rsPoolSave(); }
            act(pid, { action: 'status', status: s.value }); }));
    }

    function moreHtml() {
        const lead = !!(me && me.leader);
        const grid = list => `<div class="hbs-more">${list.map(t => t.href
            ? `<a class="hbs-morelink" data-gotab="${t.id}" href="${HUB_BASE + t.href}" target="_blank" rel="noopener"><span>${t.icon}</span>${t.label}</a>`
            : `<button type="button" data-gotab="${t.id}"><span>${t.icon}</span>${t.label}</button>`).join('')}</div>`;
        const rest = tabsOrdered().filter(t => !inBar(t.id) && !tabHidden(t.id) && (tabOk(t.id) || (t.href && (!t.lead || lead))));
        return sec('Faction') + grid(rest.filter(t => !t.lead))
            + (lead && rest.some(t => t.lead) ? sec('Leaders') + grid(rest.filter(t => t.lead)) : '')
            + `<div class="hbs-hint">Rearrange or hide tabs: ⚙ → Layout.</div>`;
    }

    const BAR_MAX = 4;
    const LAY_DEF = () => ({ order: [], bar: TABS.filter(t => t.main && t.id !== 'more').map(t => t.id), hide: [] });
    let LAY = null;
    const lay = () => LAY || (LAY = LAY_DEF());
    const laySave = () => { store.set(K.layout, LAY); buildTabs(); markTab(); };
    function tabsOrdered() {
        const ids = TABS.map(t => t.id).filter(id => id !== 'more'), ord = (lay().order || []).filter(id => ids.includes(id));
        ids.forEach(id => { if (!ord.includes(id)) ord.push(id); });
        return ord.map(id => TABS.find(t => t.id === id));
    }
    const inBar = id => id === 'more' || (lay().bar || []).includes(id);
    const tabHidden = id => (lay().hide || []).includes(id);
    const barTabs = () => tabsOrdered().filter(t => inBar(t.id) && (tabOk(t.id) || (t.href && (!t.lead || !!(me && me.leader))))).slice(0, BAR_MAX).concat([TABS.find(t => t.id === 'more')]);
    function layoutBox(box) {
        const L = lay(), lead = !!(me && me.leader);
        const mv = (kind, id, d) => `<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-lmv="${kind}" data-id="${id}" data-d="${d}">${d < 0 ? '↑' : '↓'}</button>`;
        const tabs = tabsOrdered().filter(t => !t.lead || lead).filter(t => !t.mod || modOn(t.mod));
        const nBar = tabs.filter(t => inBar(t.id)).length;
        box.innerHTML = `<div class="hbs-sec">Layout (this device)</div>
            <div class="hbs-hint">Tabs: ↑↓ to reorder · <b>Bar</b> = in the bottom bar (up to ${BAR_MAX}, ☰ Menu is always last) · <b>Show</b> = listed in ☰ Menu.</div>
            ${tabs.map(t => `<div class="hbs-lay"><span>${t.icon} ${esc(t.label)}${t.lead ? ' <small>leaders</small>' : ''}</span>
                <label><input type="checkbox" data-lbar="${t.id}"${inBar(t.id) ? ' checked' : ''}${!inBar(t.id) && nBar >= BAR_MAX ? ' disabled' : ''}> Bar</label>
                <label><input type="checkbox" data-lshow="${t.id}"${tabHidden(t.id) ? '' : ' checked'}${inBar(t.id) ? ' disabled' : ''}> Show</label>
                ${mv('tab', t.id, -1)}${mv('tab', t.id, 1)}</div>`).join('')}
            <div class="hbs-actions"><button type="button" class="hbs-btn hbs-ghost" data-lreset>Reset layout</button></div>`;
        const redraw = () => { laySave(); layoutBox(box); };
        box.querySelectorAll('[data-lmv]').forEach(b => b.addEventListener('click', () => {
            const id = b.dataset.id, d = Number(b.dataset.d);
            const list = tabsOrdered().map(t => t.id), i = list.indexOf(id), j = i + d;
            if (i < 0 || j < 0 || j >= list.length) return;
            [list[i], list[j]] = [list[j], list[i]];
            LAY.order = list;
            redraw();
        }));
        box.querySelectorAll('[data-lbar]').forEach(c => c.addEventListener('change', () => {
            const id = c.dataset.lbar; LAY.bar = (LAY.bar || []).filter(x => x !== id); if (c.checked) LAY.bar.push(id);
            if (c.checked) LAY.hide = (LAY.hide || []).filter(x => x !== id); redraw();
        }));
        box.querySelectorAll('[data-lshow]').forEach(c => c.addEventListener('change', () => {
            const id = c.dataset.lshow; LAY.hide = (LAY.hide || []).filter(x => x !== id); if (!c.checked) LAY.hide.push(id); redraw();
        }));
        box.querySelector('[data-lreset]').addEventListener('click', () => { LAY = LAY_DEF(); redraw(); });
    }


    function showFull(url) {
        let ov = document.getElementById('hbs-full');
        if (!ov) { ov = el('div'); ov.id = 'hbs-full'; document.body.appendChild(ov);
            ov.addEventListener('click', e => { if (!e.target.closest('a')) ov.style.display = 'none'; }); }
        ov.innerHTML = `<div><img src="${esc(url)}" alt=""><a href="${esc(url)}" download="heart-breakers.png" target="_blank" rel="noopener">⬇ Save PNG</a><span>✕ tap to close</span></div>`;
        ov.style.display = 'flex';
    }
    document.addEventListener('click', e => {
        const t = e.target, pic = t && t.closest && t.closest('#hbs-panel img, #hbs-panel canvas');
        if (!pic) return;
        const r = pic.getBoundingClientRect(); if (r.width < 40 && r.height < 40) return;
        e.preventDefault(); e.stopPropagation();
        if (pic.tagName === 'IMG') { const w = window.open(pic.currentSrc || pic.src, '_blank'); if (!w) showFull(pic.currentSrc || pic.src); return; }
        try { pic.toBlob(b => { if (!b) return; const u = URL.createObjectURL(b); const w = window.open(u, '_blank'); if (!w) showFull(u); }, 'image/png'); }
        catch (x) {   }
    }, true);

    function oldScripts() {
        const out = [];
        if (document.querySelector('meta[name="hb-script"][content="Heart Breakers Hub"], #hbx-panel')) out.push('Heart Breakers Hub');
        if (document.getElementById('ocopt-launcher') || document.getElementById('ocopt-panel')) out.push('Torn OC Payout Optimizer');
        if ([...document.querySelectorAll('.torn-launcher')].some(n => /chain watch/i.test(n.dataset.dockLabel || ''))) out.push('Faction Chain Watch');
        if ([...document.querySelectorAll('.torn-launcher')].some(n => /recruit scout/i.test(n.dataset.dockLabel || ''))) out.push('Torn Recruit Scout');
        return out;
    }

    const RETAL_WINDOW_MS = 300000, CALL_TTL_MS = 90000;
    const rtExpiry = r => num(r.expires_at) || (num(r.ts) + RETAL_WINDOW_MS);
    const rtCaller = r => !r || !r.call_by ? null : (r.call_at && cwNow() - num(r.call_at) > CALL_TTL_MS ? null : r.call_by);
    const ffKey = () => String(store.get(K.ffKey, '') || '').trim();
    const ffCache = () => store.get(K.ffCache, {}) || {};
    const groupFF = g => { const c = ffCache()[String(g.attacker_id)]; return c && c.ff != null ? Number(c.ff) : null; };
    function rtGroups() {
        const map = new Map(), now = cwNow();
        ((cw.state || {}).retals || []).forEach(r => {
            if (!r || r.done || rtExpiry(r) <= now) return;
            const k = String(r.attacker_id), exp = rtExpiry(r); let g = map.get(k);
            if (!g) map.set(k, { attacker_id: r.attacker_id, attacker_name: r.attacker_name, faction: r.attacker_faction, rep: r, expiry: exp, ids: [r.id], count: 1, caller: null, callerId: null });
            else { g.ids.push(r.id); g.count++; if (exp > g.expiry) { g.expiry = exp; g.rep = r; } }
        });
        const all = (cw.state.retals || []);
        const groups = [...map.values()];
        groups.forEach(g => { const c = rtCaller(g.rep); if (c) { g.caller = c; g.callerId = g.rep.id; return; }
            for (const id of g.ids) { const cc = rtCaller(all.find(x => String(x.id) === String(id))); if (cc) { g.caller = cc; g.callerId = id; break; } } });
        return groups.sort((a, b) => { const ac = a.caller ? 1 : 0, bc = b.caller ? 1 : 0; if (ac !== bc) return ac - bc;
            return a.expiry - b.expiry; });
    }
    function rtVisible() {
        const hid = store.get(K.rtHide, {}) || {}, now = cwNow(), F = store.get(K.rtFf, {}) || {}, mn = parseFloat(F.min), mx = parseFloat(F.max);
        let changed = false; Object.keys(hid).forEach(k => { if (num(hid[k]) < now) { delete hid[k]; changed = true; } }); if (changed) store.set(K.rtHide, hid);
        let hidden = 0, filtered = 0;
        const visible = rtGroups().filter(g => {
            if (hid[String(g.attacker_id)] != null && g.expiry <= num(hid[String(g.attacker_id)])) { hidden++; return false; }
            const ff = groupFF(g);
            if (ff != null && ((!isNaN(mn) && ff < mn) || (!isNaN(mx) && ff > mx))) { filtered++; return false; }
            return true;
        });
        return { visible, hidden, filtered };
    }
    function ffBadge(id) {
        if (!ffKey()) return '';
        const c = ffCache()[String(id)]; if (!c) return '';
        const cls = c.ff == null ? '' : c.ff < 1.5 ? ' hbs-ffe' : c.ff < 2.5 ? ' hbs-ffm' : ' hbs-ffh';
        return `<span class="hbs-ff${cls}" title="FFScouter fair fight">FF ${c.ff != null ? Number(c.ff).toFixed(2) : '?'}${c.est ? ' · ' + esc(c.est) : ''}</span>`;
    }
    let ffBusy = false, ffAt = 0;
    function refreshFF(ids) {
        const key = ffKey(); if (!key || !ids.length || ffBusy || Date.now() - ffAt < 60000) return;
        const C = ffCache(), now = Date.now(), need = ids.filter(id => { const c = C[String(id)]; return !c || now - num(c.at) > 300000; });
        if (!need.length) return;
        ffBusy = true; ffAt = now;
        // [HB Suite] FFScouter API — fair-fight + stat estimates for the retal targets (your own FFScouter key, this device)
        const url = `https://ffscouter.com/api/v1/get-stats?key=${encodeURIComponent(key)}&targets=${need.slice(0, 205).join(',')}`;
        const done = txt => { ffBusy = false; let rows = null; try { rows = JSON.parse(txt); } catch (e) { return; }
            if (!Array.isArray(rows)) return;
            const F = ffCache(); rows.forEach(r => { if (r && r.player_id != null) F[String(r.player_id)] = { ff: r.fair_fight, est: r.bs_estimate_human || '', at: Date.now() }; });
            const ks = Object.keys(F); if (ks.length > 300) ks.sort((a, b) => num(F[a].at) - num(F[b].at)).slice(0, ks.length - 300).forEach(k => delete F[k]);
            store.set(K.ffCache, F); cwShow(); };
        try {
            if (typeof PDA_httpGet === 'function') { Promise.resolve(PDA_httpGet(url)).then(r => done((r && (r.responseText || r.response || r.body)) || '')).catch(() => { ffBusy = false; }); return; }
            GM_xmlhttpRequest({ method: 'GET', url, timeout: 15000, onload: r => done(r.responseText), onerror: () => { ffBusy = false; }, ontimeout: () => { ffBusy = false; } });
        } catch (e) { ffBusy = false; }
    }
    function pasteIntoChat(text) {
        const box = document.querySelector('[class*="faction"] textarea') || document.querySelector('[class*="chat-app"] textarea, [class*="chatBox"] textarea, [class*="chat_"] textarea')
            || document.querySelector('textarea[class*="textarea___"]') || document.querySelector('#chatRoot textarea');
        if (!box) return false;
        box.focus();
        try { const d = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value'); if (d && d.set) d.set.call(box, text); else box.value = text; } catch (e) { box.value = text; }
        box.dispatchEvent(new Event('input', { bubbles: true })); box.focus();
        return true;
    }
    const cwFold = (attr, icon, title, meta, open, alert) => foldFlat ? '' : `<button type="button" class="hbs-fold${open ? ' open' : ''}${alert ? ' alert' : ''}" ${attr} aria-expanded="${open}">
        <span class="ic">${icon}</span><span class="tt">${title}</span><span class="mt">${meta || ''}</span><span class="cv">▸</span></button>`;
    const rtOpen = () => foldFlat || !!store.get(K.rtOpen, false);
    function retalsHtml() {
        if (!cw.queued) return cwFold('data-rtfold', '↩', 'Retals', '<small>join the queue to see</small>', rtOpen(), false)
            + (rtOpen() ? `<div class="hbs-foldb"><div class="hbs-hint">Join the queue to see retaliation targets (as in Chain Watch).</div></div>` : '');
        const { visible, hidden, filtered } = rtVisible(), F = store.get(K.rtFf, {}) || {}, hasFf = !!ffKey();
        if (ffKey()) refreshFF(rtGroups().map(g => g.attacker_id));
        const soon = visible.length ? Math.min(...visible.map(g => num(g.expiry))) : 0;
        const meta = visible.length ? `<b class="hbs-foldn">${visible.length}</b> ⏱ <span data-exp="${cwLocal(soon)}" data-zero="gone">-</span>` : '<small>none right now</small>';
        let out = cwFold('data-rtfold', '↩', 'Retals', meta, rtOpen(), visible.length > 0);
        if (!rtOpen()) return out;
        const rtAl = alCfg().k.retal.on;
        out += `<div class="hbs-foldb">`
            + `<div class="hbs-rtc">
               <button type="button" class="hbs-btn hbs-ghost hbs-mini${rtAl ? '' : ' hbs-rtaloff'}" data-rtal aria-pressed="${rtAl}" title="New-retal sound / vibration / notification on this device">🔔 Retal alerts: ${rtAl ? 'On' : 'Off'}</button>
               ${hasFf ? `<span class="hbs-rtff">FF range <input class="hbs-input" data-rtff="min" inputmode="decimal" placeholder="min" value="${esc(F.min || '')}"> –
                 <input class="hbs-input" data-rtff="max" inputmode="decimal" placeholder="max" value="${esc(F.max || '')}"></span>` : ''}</div>`;
        const BG = bonusGuard();
        out += visible.length ? visible.map(g => {
            const mineCall = g.caller && String(g.caller) === String(me.name), left = g.expiry - cwNow();
            return `<div class="hbs-rt${left < 60000 ? ' hbs-rtsoon' : ''}${g.caller ? ' hbs-rtcalled' : ''}">
                <div class="hbs-r1"><a class="hbs-name" href="https://www.torn.com/profiles.php?XID=${g.attacker_id}" target="_blank" rel="noopener">${esc(g.attacker_name || 'Unknown')}</a>
                    ${ffBadge(g.attacker_id)}${g.count > 1 ? `<span class="hbs-tag" title="${g.count} attacks from this enemy">×${g.count}</span>` : ''}
                    ${g.caller ? `<span class="hbs-tag">📢 ${mineCall ? 'you' : esc(g.caller)}</span>` : ''}
                    <span class="hbs-chip">⏱ <span data-exp="${cwLocal(g.expiry)}" data-zero="gone">-</span></span></div>
                ${BG ? `<div class="hbs-bguard">⚠ Bonus hit ${int(BG.next)} is ${esc(BG.name)}'s - ${BG.last ? '<b>the next hit is the bonus</b>' : BG.left + ' hits away'}</div>` : ''}
                <div class="hbs-actions"><a class="hbs-btn${BG ? ' hbs-warnbtn' : ''}" href="https://www.torn.com/page.php?sid=attack&user2ID=${g.attacker_id}" target="_blank" rel="noopener"${BG && BG.last ? ' data-bguard="1"' : ''}>⚔ Attack</a>
                    <button type="button" class="hbs-btn hbs-ghost" data-rta="say" data-aid="${g.attacker_id}" title="Paste an alert into faction chat (you press send)">💬</button>
                    <button type="button" class="hbs-btn hbs-ghost" data-rta="${mineCall ? 'release' : 'call'}" data-rid="${esc(mineCall ? (g.callerId || g.rep.id) : g.rep.id)}">${mineCall ? '✋ Release' : g.caller ? '🔒 Take over' : '📢 Call'}</button>
                    <button type="button" class="hbs-btn hbs-ghost" data-rta="hide" data-aid="${g.attacker_id}" data-exp2="${g.expiry}" title="Hide for you only">🙈</button></div></div>`;
        }).join('') : `<div class="hbs-hint">No retaliation targets right now - watching incoming attacks.</div>`;
        if (filtered) out += `<a href="#" class="hbs-hint" data-rta="clearff" style="display:block">${filtered} filtered by FF · clear</a>`;
        if (hidden) out += `<a href="#" class="hbs-hint" data-rta="unhide" style="display:block">${hidden} hidden by you · show</a>`;
        return out + '</div>';
    }
    function retalsBind() {
        bodyEl.querySelectorAll('[data-bguard]').forEach(a => a.addEventListener('click', e => { const G = bonusGuard();
            if (G && G.last && !confirm(`The next hit is bonus ${G.next} - assigned to ${G.name}. Attack anyway?`)) { e.preventDefault(); e.stopPropagation(); } }));
        const fb = bodyEl.querySelector('[data-rtfold]'); if (fb) fb.addEventListener('click', () => { store.set(K.rtOpen, !rtOpen()); render(true); });
        const ra = bodyEl.querySelector('[data-rtal]'); if (ra) ra.addEventListener('click', () => {
            const C = alCfg(); C.k.retal.on = !C.k.retal.on; alSave(C);
            toast(C.k.retal.on ? '🔔 Retal alerts on (this device).' : '🔕 Retal alerts off (this device).'); render(true); });
        bodyEl.querySelectorAll('[data-rtff]').forEach(i => i.addEventListener('change', () => {
            const F = store.get(K.rtFf, {}) || {}; F[i.dataset.rtff] = i.value.trim(); store.set(K.rtFf, F); render(true); }));
        bodyEl.querySelectorAll('[data-rta]').forEach(b => b.addEventListener('click', e => {
            e.preventDefault();
            const a = b.dataset.rta, R = (cw.state || {}).retals || [];
            if (a === 'call' || a === 'release') {
                const r = R.find(x => String(x.id) === b.dataset.rid);
                cwSend({ t: 'retal', id: b.dataset.rid, action: a });
                if (r) { r.call_by = a === 'call' ? me.name : null; r.call_at = a === 'call' ? cwNow() : 0; }
            } else if (a === 'say') {
                const g = rtGroups().find(x => String(x.attacker_id) === b.dataset.aid); if (!g) return;
                const c = ffCache()[String(g.attacker_id)] || {};
                const msg = `⚔ Retaliation Target\n${g.attacker_name} [${g.attacker_id}]\nEst. Battle Stats: ${c.est || 'unknown'}\nAttack: https://www.torn.com/page.php?sid=attack&user2ID=${g.attacker_id}`;
                if (pasteIntoChat(msg)) toast('Retaliation pasted into chat - press Enter to send.');
                else copyText(msg).then(ok => toast(ok ? 'No chat box open - copied instead.' : 'Open faction chat, then try again.'));
                return;
            } else if (a === 'hide') { const h = store.get(K.rtHide, {}) || {}; h[b.dataset.aid] = num(b.dataset.exp2); store.set(K.rtHide, h); }
            else if (a === 'unhide') store.set(K.rtHide, {});
            else if (a === 'clearff') store.set(K.rtFf, {});
            render(true);
        }));
    }
    let rtLastN = null;
    function rtChime() {
        if (!cw.queued) { rtLastN = null; return; }
        const n = rtVisible().visible.length;
        if (rtLastN != null && n > rtLastN && (collapsed || tab !== 'chain' || document.hidden) && isAlertTab()) alEngage('retal', 0, false, { text: `↩ Retaliation target available (${n})` });
        rtLastN = n;
    }

    const TCT = '<span class="hbs-tct" aria-label="TCT"></span>';
    const SCHED_ROLES = [['primary', 'Primary'], ['backup', 'Backup'], ['backup2', '2nd backup']];
    const SLOT_SEC = 1800, SCHED_WINDOW_H = 48, SCHED_MAX_MIN = 360, WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const sch = { open: false, day: 0, slot: null, len: 30, role: 'primary' };
    const schLocal = () => store.get(K.schTz, 'tct') === 'local', sch24 = () => !schLocal() || store.get(K.schHr, '24') !== '12';
    const minutesOf = s => num(s && s.minutes) > 0 ? num(s.minutes) : num(s && s.hours) * 60;
    function clockHM(h, m, compact) { const p = n => String(n).padStart(2, '0'); if (sch24()) return `${p(h)}:${p(m)}`;
        const pm = h >= 12; let hh = h % 12; if (!hh) hh = 12; return `${hh}:${p(m)}${compact ? (pm ? 'p' : 'a') : (pm ? ' PM' : ' AM')}`; }
    const tzClock = (sec, compact) => { const d = new Date(sec * 1000); return clockHM(schLocal() ? d.getHours() : d.getUTCHours(), schLocal() ? d.getMinutes() : d.getUTCMinutes(), compact); };
    const dayStart = i => { const d = new Date(cwNow() + i * 86400000); return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000); };
    const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dayLabel = i => { const d = new Date(dayStart(i) * 1000); return i === 0 ? `Today ${d.getUTCDate()}` : `${WD[d.getUTCDay()]} ${d.getUTCDate()}`; };
    const dayChip = i => { const d = new Date(dayStart(i) * 1000); return `<span class="hbs-day">${i === 0 ? 'Today' : WD[d.getUTCDay()]}<small>${MO[d.getUTCMonth()]} ${d.getUTCDate()}</small></span>`; };
    const curSlot = () => { const n = Math.floor(cwNow() / 1000); return n - (n % SLOT_SEC); };
    const winEnd = () => Math.floor(cwNow() / 1000) + SCHED_WINDOW_H * 3600;
    const inWindow = t => t + SLOT_SEC > Math.floor(cwNow() / 1000) && t <= winEnd();
    const dayCount = () => { let n = 1; while (n < 4 && dayStart(n) <= winEnd()) n++; return n; };
    const shifts = () => { const S = (cw.state || {}).schedule; return S && Array.isArray(S.shifts) ? S.shifts : []; };
    const spans = (s, t) => t >= num(s.start) && t < num(s.start) + minutesOf(s) * 60;
    const myShifts = () => shifts().filter(s => num(s.pid) === me.id).sort((a, b) => num(a.start) - num(b.start));
    const maxShifts = () => num(((cw.state || {}).schedule || {}).max_shifts) || 2;
    const atLimit = () => myShifts().length >= maxShifts();
    const roleTaken = (start, mins, role) => { for (let i = 0; i < Math.max(1, Math.round(mins / 30)); i++) { const t = start + i * SLOT_SEC; if (shifts().some(s => s.role === role && spans(s, t))) return true; } return false; };
    const myOverlap = (start, mins) => { for (let i = 0; i < Math.max(1, Math.round(mins / 30)); i++) { const t = start + i * SLOT_SEC, s = myShifts().find(x => spans(x, t)); if (s) return s.role; } return null; };
    const roleLabel = r => (SCHED_ROLES.find(x => x[0] === r) || [r, r])[1];
    const span = (st, mins) => `${tzClock(st)}–${tzClock(st + mins * 60)}`;
    const fmtLen = m => { const h = Math.floor(m / 60), r = m % 60; return !h ? `${r}m` : r ? `${h}h${r}` : `${h}h`; };
    const dayOf = st => { for (let d = 0; d < 4; d++) if (st >= dayStart(d) && st < dayStart(d) + 86400) return dayLabel(d); const x = new Date(st * 1000); return `${WD[x.getUTCDay()]} ${x.getUTCDate()}`; };
    const coverCls = t => { let p = false, b = false; shifts().forEach(s => { if (spans(s, t)) { if (s.role === 'primary') p = true; else b = true; } }); return p ? 'p' : b ? 'b' : 'o'; };
    function estHits(start, mins) {
        const need = Math.ceil(mins / 5), c = store.get(K.cwStats, null), s = c && c.s;
        if (!s || !s.energyMax) return { est: null, need };
        const inc = num(s.energyInc) || 5, intv = num(s.energyInt) || 600, max = num(s.energyMax), toStart = start - num(c.at) / 1000;
        let e = num(s.energyCur); if (toStart > 0 && e < max) e = Math.min(max, e + inc * Math.floor(toStart / intv));
        const later = Math.floor(start / 86400) > Math.floor(cwNow() / 86400000);
        const total = e + inc * Math.floor(mins * 60 / intv) + (num(s.refill) === 1 || later ? max : 0) + (num(s.drug) - Math.max(0, toStart) <= 0 ? 250 : 0);
        return { est: Math.floor(total / 25), need };
    }
    function nextClaim() {
        const now = curSlot(), end = winEnd();
        for (let t = now; t <= end; t += SLOT_SEC) { if (myShifts().some(x => spans(x, t))) continue;
            const r = SCHED_ROLES.find(([k]) => !shifts().some(s => s.role === k && spans(s, t))); if (r) return { t, role: r[0] }; }
        return null;
    }
    function shiftAdd(start, mins, role) {
        if (atLimit()) { toast(`You already have ${maxShifts()} shifts - cancel one to book another.`); return; }
        const ov = myOverlap(start, mins); if (ov) { toast(`You're already ${roleLabel(ov)} for part of that time - one role per time slot.`); return; }
        cwSend({ t: 'shift_add', start, minutes: mins, role });
        const S = (cw.state.schedule = cw.state.schedule || { shifts: [], max_shifts: 2 }), e = estHits(start, mins);
        (S.shifts = S.shifts || []).push({ id: 'tmp-' + start + '-' + role, pid: me.id, name: me.name, start, minutes: mins, role, est_hits: e.est, need_hits: e.need });
        toast('Shift request sent…');
    }
    function shiftDrop(id, mine) {
        cwSend({ t: mine ? 'shift_cancel' : 'shift_remove', id });
        const S = cw.state.schedule; if (S && S.shifts) S.shifts = S.shifts.filter(s => String(s.id) !== String(id));
    }
    function schedHtml() {
        const S = (cw.state || {}).schedule;
        const mine = myShifts();
        const nB = S ? shifts().length : 0, my1 = mine.slice().sort((a, b) => num(a.start) - num(b.start))[0];
        let out = cwFold('data-sch="toggle"', '🗓', 'Chain watching schedule',
            S ? `${my1 ? `<span class="hbs-foldme">${roleLabel(my1.role)} ${dayOf(my1.start).replace(/^Today \d+$/, 'today')} ${tzClock(my1.start)}</span>` : '<small>you: none booked</small>'} <b class="hbs-foldn">${nB}</b>` : '<small>loading…</small>',
            sch.open, false);
        const schO = foldFlat || sch.open;
        out += '<div class="hbs-foldb' + (schO ? '' : ' shut') + '">';
        if (S) {
            const nx = atLimit() ? null : nextClaim();
            out += `<div class="hbs-actions">${mine.length ? mine.map(m => `<span class="hbs-tag hbs-green">${roleLabel(m.role)} ${dayOf(m.start)} ${span(m.start, minutesOf(m))}</span>`).join(' ') : ''}
                ${nx ? `<button type="button" class="hbs-btn" data-sch="claim" data-t="${nx.t}" data-role="${nx.role}">⚡ Claim ${nx.t === curSlot() ? 'now' : 'next · ' + dayOf(nx.t).replace(/^Today \d+$/, 'today') + ' ' + tzClock(nx.t)} · ${roleLabel(nx.role)}</button>`
                    : atLimit() ? `<span class="hbs-hint">You have ${maxShifts()} shifts booked.</span>` : `<span class="hbs-hint">Every slot is filled for the next 48 hours.</span>`}</div>`;
        } else out += `<div class="hbs-hint">Loading the schedule from the Hub…</div>`;
        if (!schO || !S) return out + '</div>';
        if (mine.length) out += mine.map(m => { const ok = m.est_hits == null || num(m.est_hits) >= num(m.need_hits);
            return `<div class="hbs-li"><span><b>${roleLabel(m.role)}</b> · ${dayOf(m.start)} ${span(m.start, minutesOf(m))}${m.est_hits == null ? '' : ok ? ' · ✓ energy' : ` · ⚠ ${m.est_hits}/${m.need_hits} hits`}</span>
                <button type="button" class="hbs-btn hbs-ghost" data-sch="cancel" data-id="${esc(String(m.id))}">Cancel</button></div>`; }).join('');
        out += `<div class="hbs-rtc">${chips('schtz', [['tct', TCT], ['local', 'Local']], schLocal() ? 'local' : 'tct')}${schLocal() ? chips('schhr', [['12', '12h'], ['24', '24h']], sch24() ? '24' : '12') : '<div class="hbs-chips"><button type="button" class="hbs-on" disabled title="Torn time is always 24 h">24h</button></div>'}</div>`;
        const dc = dayCount(); if (sch.day >= dc) sch.day = 0;
        out += chips('schday', [...Array(dc).keys()].map(d => [String(d), dayChip(d)]), String(sch.day));
        [0, 24].forEach(base => {
            out += `<div class="hbs-hint">${tzClock(dayStart(sch.day) + base * SLOT_SEC)} – ${tzClock(dayStart(sch.day) + (base + 24) * SLOT_SEC)}</div><div class="hbs-slots">`;
            for (let i = 0; i < 24; i++) { const t = dayStart(sch.day) + (base + i) * SLOT_SEC, ok = inWindow(t);
                out += `<button type="button" class="hbs-slot hbs-s${coverCls(t)}${ok ? '' : ' hbs-past'}${sch.slot === t ? ' hbs-on' : ''}"${ok ? ` data-sch="slot" data-t="${t}"` : ' disabled'}>${tzClock(t, true)}</button>`; }
            out += '</div>';
        });
        out += `<div class="hbs-hint"><span class="hbs-key hbs-sp"></span>Primary covered <span class="hbs-key hbs-sb"></span>backup only <span class="hbs-key hbs-so"></span>open</div>`;
        if (sch.slot != null && !atLimit()) {
            const e = estHits(sch.slot, sch.len), ok = e.est == null || e.est >= e.need, ov = myOverlap(sch.slot, sch.len), taken = roleTaken(sch.slot, sch.len, sch.role);
            out += `<div class="hbs-card"><div class="hbs-sub">Booking <b>${dayOf(sch.slot)} ${span(sch.slot, sch.len)}</b> ${schLocal() ? 'Local' : TCT}</div>
                ${chips('schlen', [...Array(SCHED_MAX_MIN / 30).keys()].map(i => [String((i + 1) * 30), fmtLen((i + 1) * 30)]), String(sch.len))}
                <div class="hbs-chips">${SCHED_ROLES.map(([k, l]) => { const tk = roleTaken(sch.slot, sch.len, k);
                    return `<button type="button" data-sch="role" data-role="${k}" class="${sch.role === k ? 'hbs-on' : ''}"${tk ? ' disabled' : ''}>${l}${tk ? ' ✕' : ''}</button>`; }).join('')}</div>
                <div class="hbs-hint ${ok ? 'hbs-good' : 'hbs-bad'}">${e.est == null ? 'Energy estimate needs a stats reading - it comes once Chain Watch connects.' : `${ok ? '✓' : '⚠'} est ~${e.est} hits vs ${e.need} needed - ${ok ? 'covers it' : 'short'} (estimate only)`}</div>
                ${ov ? `<div class="hbs-hint hbs-bad">⚠ You're already ${roleLabel(ov)} for part of that time - one role per time slot.</div>` : ''}
                <div class="hbs-actions"><button type="button" class="hbs-btn" data-sch="book"${ov || taken ? ' disabled' : ''}>Book shift</button>
                    <button type="button" class="hbs-btn hbs-ghost" data-sch="back">Back</button></div></div>`;
        }
        const up = shifts().slice().sort((a, b) => num(a.start) - num(b.start)), lead = !!((cw.state.me || {}).is_leader);
        out += sec(`Booked · ${up.length}`) + (up.length ? up.map(s => { const mineS = num(s.pid) === me.id, ok = s.est_hits == null || num(s.est_hits) >= num(s.need_hits);
            return `<div class="hbs-li${mineS ? ' hbs-me' : ''}"><span><b>${roleLabel(s.role)}</b> ${s.pid ? `<a href="#" data-prof="${num(s.pid)}">${esc(s.name || '')}</a>` : esc(s.name || '')} · ${dayOf(s.start)} ${span(s.start, minutesOf(s))}
                <span class="${ok ? 'hbs-good' : 'hbs-bad'}">${s.est_hits == null ? '' : ok ? '✓' : `⚠ ${s.est_hits}/${s.need_hits}`}</span></span>
                ${mineS || lead ? `<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-sch="${mineS ? 'cancel' : 'remove'}" data-id="${esc(String(s.id))}" title="${mineS ? 'Cancel your shift' : 'Remove this shift'}">✕</button>` : ''}</div>`; }).join('')
            : '<div class="hbs-hint">No shifts booked yet.</div>');
        return out + '</div>';
    }
    function schedBind() {
        bindChips('schtz', v => store.set(K.schTz, v)); bindChips('schhr', v => store.set(K.schHr, v));
        bindChips('schday', v => { sch.day = Number(v); sch.slot = null; });
        bindChips('schlen', v => { sch.len = Number(v); if (roleTaken(sch.slot, sch.len, sch.role)) { const f = SCHED_ROLES.find(r => !roleTaken(sch.slot, sch.len, r[0])); if (f) sch.role = f[0]; } });
        bodyEl.querySelectorAll('[data-sch]').forEach(b => b.addEventListener('click', () => {
            const a = b.dataset.sch;
            if (a === 'toggle') sch.open = !sch.open;
            else if (a === 'claim') shiftAdd(Number(b.dataset.t), 30, b.dataset.role);
            else if (a === 'slot') { if (atLimit()) { toast(`You already have ${maxShifts()} shifts - cancel one to book another.`); return; }
                sch.slot = Number(b.dataset.t); sch.len = 30; sch.role = (SCHED_ROLES.find(r => !roleTaken(sch.slot, 30, r[0])) || SCHED_ROLES[0])[0]; }
            else if (a === 'role') sch.role = b.dataset.role;
            else if (a === 'book') { if (roleTaken(sch.slot, sch.len, sch.role)) { toast('That role is already taken for part of that time.'); return; } shiftAdd(sch.slot, sch.len, sch.role); sch.slot = null; }
            else if (a === 'back') sch.slot = null;
            else if (a === 'cancel') shiftDrop(b.dataset.id, true);
            else if (a === 'remove') { if (!confirm('Remove this member\'s shift?')) return; shiftDrop(b.dataset.id, false); }
            render(true);
        }));
    }

    let pinEl = null;
    const hittingUntil = () => { const q = ((cw.state || {}).queue || []).find(x => num(x.pid) === me.id); return q && num(q.hitting_until) > cwNow() ? num(q.hitting_until) : 0; };
    function hitBtn(where) {
        const u = hittingUntil(), attr = where === 'pin' ? 'data-pin' : 'data-cw';
        return u ? `<button type="button" class="hbs-btn hbs-hitting" ${attr}="hitting" title="Tap to clear">✋ Hitting · <span data-exp="${cwLocal(u)}" data-zero="0s">-</span></button>`
                 : `<button type="button" class="hbs-btn" ${attr}="hitting">⚔ ${where === 'pin' ? 'Hitting' : "I'm hitting now"}</button>`;
    }
    let ocPinEl = null;
    function drawOcPin() {
        if (!ocPinEl) return;
        const M = typeof myOc !== 'undefined' ? myOc : null, as = M && M.assignment;
        const on = me && modOn('oc') && tab !== 'oc' && !showSettings && as && !as.joined && !(M && M.current);
        if (!on) { ocPinEl.style.display = 'none'; ocPinEl.innerHTML = ''; delete ocPinEl.dataset.sig; return; }
        const live = as.kind === 'live' && as.crime_id, p = as.pay || {};
        const sig = [as.crime, as.position, as.crime_id, as.kind, p.pay_day, p.join_now, as.changed && as.changed.from].join('|');
        ocPinEl.style.display = '';
        if (ocPinEl.dataset.sig === sig) return;
        ocPinEl.dataset.sig = sig;
        ocPinEl.innerHTML = `<div class="hbs-pin-l" data-ocpin="open"><b>📌 OC assigned</b>
            <span class="hbs-pin-t">${esc(as.crime)}</span>${as.changed ? `<span class="hbs-pin-s">↻ changed${as.changed.from ? ' from ' + esc(as.changed.from) : ''}</span>` : ''}
            <span class="hbs-pin-s">${esc(as.position)}${as.weight != null ? ` · ${as.weight}% weight` : ''}${p.pay_day ? ` · ${p.join_now ? '⚡ ' : ''}${payDay(p)}/day (est)` : ''}</span></div>
            <div class="hbs-pin-b">${live ? `<a class="hbs-btn" href="${OC_LINK(as.crime_id)}">Join</a>` : '<span class="hbs-hint">waiting to be spawned</span>'}</div>`;
    }
    let ocPinMinAt = 0;
    const ocPinTick = () => { if (!me || document.hidden || !modOn('oc')) return;
        const S = store.get(K.myOcSync, null); if (S && Date.now() - num(S.at) < 170000) { if (num(S.at) > myOcAt) { applyMyOc(S.d, num(S.at)); } return; }
        if (collapsed) { if (Date.now() - ocPinMinAt < 175000) return; ocPinMinAt = Date.now(); }
        loadMyOc(false).then(() => { drawOcPin(); drawTabDots(); }, () => {}); };
    setInterval(ocPinTick, 60000); setTimeout(ocPinTick, 2500);
    function drawTabDots() {
        if (!tabsEl || !me) return;
        const S = cw.state || {}, c = cwChain(), t = S.turn || {};
        const M = typeof myOc !== 'undefined' ? myOc : null, as = M && M.assignment;
        const need = { chain: modOn('chain') && cw.queued && c.current > 0 && num(t.up) === me.id && c.current >= num((S.config || {}).minChain),
                       oc: modOn('oc') && !!(as && !as.joined && !(M && M.current)) };
        const want = {};
        Object.keys(need).forEach(id => { if (!need[id] || (tab === id && !showSettings)) return;
            want[tabsEl.querySelector(`button[data-tab="${id}"]`) ? id : 'more'] = true; });
        tabsEl.querySelectorAll('button[data-tab]').forEach(b => { const on = !!want[b.dataset.tab] && !b.querySelector('.hbs-badge'); let d = b.querySelector('.hbs-tdot');
            if (on && !d) { d = el('i', 'hbs-tdot'); b.appendChild(d); } else if (!on && d) d.remove(); });
    }
    function drawPin() {
        drawOcPin();
        drawTabDots();
        if (!pinEl) return;
        const on = modOn('chain') && uiOpt('pin') && tab !== 'chain' && !showSettings && cw.state && me;
        const c = on ? cwChain() : {}, live = c.current > 0;
        if (!on || (!live && !cw.queued)) { pinEl.style.display = 'none'; pinEl.innerHTML = ''; delete pinEl.dataset.sig; return; }
        const S = cw.state, turn = S.turn || {}, q = S.queue || [], i = q.findIndex(x => num(x.pid) === me.id);
        const who = pid => esc(((q.find(x => num(x.pid) === num(pid)) || {}).name) || '');
        const sig = [live, c.current, Math.round(num(c.expires_at) / 1000), turn.up, turn.backup, i, cw.queued, q.length, hittingUntil()].join('|');
        pinEl.style.display = '';
        if (pinEl.dataset.sig === sig) return;
        pinEl.dataset.sig = sig;
        pinEl.innerHTML = `<div class="hbs-pin-l" data-pin="open"><b>⛓ ${live ? int(c.current) : '-'}</b>
            ${live ? `<span class="hbs-pin-t" data-cwexp data-exp="${cwLocal(c.expires_at)}">-</span>` : '<span class="hbs-hint">no chain</span>'}
            <span class="hbs-pin-s">${turn.up ? `Up: ${num(turn.up) === me.id ? '<b class="hbs-good">you</b>' : who(turn.up)}` : ''}${cw.queued ? ` · you #${i + 1}${num(turn.backup) === me.id ? ' (backup)' : ''}` : ` · ${q.length} queued`}</span></div>
            <div class="hbs-pin-b">${cw.queued ? hitBtn('pin') : `<button type="button" class="hbs-btn" data-pin="join">Join</button>`}</div>`;
        tickEl(pinEl);
    }

    let alertN = 0, alertKeys = [], badgeAt = 0;
    const alertsUnseen = () => { const seen = new Set(store.get(K.alertSeen, []) || []); return alertKeys.filter(k => !seen.has(k)).length + relNewIds().length; };
    function alertsSeen() { store.set(K.alertSeen, alertKeys.slice(0, 300)); relMarkSeen(); drawBadges(); }
    const REL_RANK = sc => { const i = GRADES.findIndex(g => (sc || 0) >= g[0]); return i < 0 ? GRADES.length - 1 : i; };
    let relNow = {}, relWhy = {};
    function relTrack(bad) {
        relNow = {}; bad.forEach(([id, v]) => { relNow[id] = { rank: REL_RANK(v.reliability.score), score: v.reliability.score }; });
        let seen = store.get(K.relSeen, null);
        if (!seen || typeof seen !== 'object') { seen = {}; Object.keys(relNow).forEach(id => { seen[id] = relNow[id].rank; }); store.set(K.relSeen, seen); }
        Object.keys(relNow).forEach(id => { const r = relNow[id].rank;
            if (seen[id] == null) relWhy[id] = { from: null, to: r, score: relNow[id].score };
            else if (r > seen[id]) relWhy[id] = { from: seen[id], to: r, score: relNow[id].score }; });
        Object.keys(relWhy).forEach(id => { if (!relNow[id] || relNow[id].rank < relWhy[id].to) delete relWhy[id]; });
    }
    const relNewIds = () => { const seen = store.get(K.relSeen, null) || {}; return Object.keys(relNow).filter(id => seen[id] == null || relNow[id].rank > seen[id]); };
    function relMarkSeen() { const seen = {}; Object.keys(relNow).forEach(id => { seen[id] = relNow[id].rank; }); store.set(K.relSeen, seen); }
    const relWhyText = id => { const w = relWhy[id]; if (!w) return ''; const L = r => GRADES[r][1];
        return w.from == null ? `new on the list at ${L(w.to)}` : `dropped ${L(w.from)} → ${L(w.to)}`; };
    async function refreshBadges(force) {
        if (!me || !me.leader || document.hidden) return;
        if (!force && Date.now() - badgeAt < (store.get(K.alertsV, '') ? 900000 : 180000)) return;
        badgeAt = Date.now();
        try { await alertsHtml(); } catch (e) { return; }   // [HB Suite] Hub API — op live "spawn" (via the Alerts tab's own reads)
        drawBadges();
    }
    function drawBadges() {
        const n = me && me.leader ? alertsUnseen() : 0, txt = n > 99 ? '99+' : String(n);
        const put = (host, cls) => { if (!host) return; let b = host.querySelector('.hbs-badge');
            if (!n) { if (b) b.remove(); return; }
            if (!b) { b = el('span', 'hbs-badge' + (cls ? ' ' + cls : '')); host.appendChild(b); } b.textContent = txt; };
        if (tabsEl) put(tabsEl.querySelector('button[data-tab="more"]'));
        if (bodyEl) put(bodyEl.querySelector('.hbs-more button[data-gotab="alerts"]'));
        if (launcher) put(launcher, 'hbs-lb');
    }
    setInterval(() => refreshBadges(false), 30000);

    const UI_DEF = { compact: true, pin: true, annstrip: true };
    if (isPDA() && !store.get(K.uiPdaMig, 0)) { store.set(K.uiPdaMig, 1); store.set(K.ui, Object.assign({}, store.get(K.ui, {}) || {}, { compact: true })); }
    const uiOpt = k => Object.assign({}, UI_DEF, store.get(K.ui, {}) || {})[k];
    function applyUi() { if (panel) panel.classList.toggle('hbs-compact', !!uiOpt('compact')); drawPin(); }

    const cmpVer = (a, b) => { const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; } return 0; };
    let updEl = null;
    const TEST_RAW = 'https://raw.githubusercontent.com/S1SEVEN17/HeartBreakersSite/suite-test/suite/';
    const TEST_INSTALL = TEST_RAW + 'Heart%20Breakers%20Suite.user.js';
    const isTestBuild = () => /^\d+\.\d+\.\d+\.\d+$/.test(VERSION);
    function rawGet(url, head) {
        const H = head ? { Range: 'bytes=0-4095' } : undefined;
        return new Promise((resolve, reject) => {
            if (typeof PDA_httpGet === 'function') { Promise.resolve(H ? PDA_httpGet(url, H) : PDA_httpGet(url)).then(r => resolve((r && (r.responseText || r.response || r.body)) || '')).catch(reject); return; }
            if (typeof GM_xmlhttpRequest === 'function') { GM_xmlhttpRequest({ method: 'GET', url, headers: H, timeout: 15000, onload: r => resolve(r.responseText || ''), onerror: reject, ontimeout: reject }); return; }
            reject(new Error('no request'));
        });
    }
    const TEST_EVERY = 60e3;
    let testBusy = false;
    async function testUpdCheck() {
        if (!isTestBuild() || testBusy || document.visibilityState !== 'visible') return;
        if (Date.now() - num(store.get(K.updT, 0)) < TEST_EVERY) return;
        testBusy = true; store.set(K.updT, Date.now());
        try {
            // [HB Suite] GitHub (test channel) — suite-test/suite/test_version.txt: the newest test build's version
            const parts = String(await rawGet(TEST_RAW + 'test_version.txt?t=' + Date.now())).trim().split(/\s+/);
            const v = parts[0] || '';
            if (!/^\d+(\.\d+){2,3}$/.test(v) || cmpVer(v, VERSION) <= 0) return;
            const U = store.get(K.upd, {}) || {};
            const url = TEST_INSTALL;
            if (U.ver && cmpVer(v, U.ver) <= 0 && U.url === url) return;
            const hd = String(await rawGet(TEST_INSTALL, true)), hv = (/@version\s+(\S+)/.exec(hd) || [])[1] || '';
            if (!hv || cmpVer(hv, v) < 0) return;
            Object.assign(U, { at: Date.now(), ver: v, url }); store.set(K.upd, U); drawUpdate();
        } catch (e) { store.set(K.updT, 0);   }
        finally { testBusy = false; }
    }
    if (isTestBuild()) { setTimeout(testUpdCheck, 1000); setInterval(testUpdCheck, TEST_EVERY);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') testUpdCheck(); }); }
    async function checkUpdate() {
        const U = store.get(K.upd, {}) || {};
        if (!U.at || Date.now() - num(U.at) > 30 * 60e3) {
            try { const d = await live('scripts');                     // [HB Suite] Hub API — op live "scripts" (the Scripts directory)
                const x = (d.scripts || []).find(s => /heart breakers suite/i.test(s.name || ''));
                const U2 = store.get(K.upd, {}) || {}, v = x ? String(x.version || '') : '';
                if (isTestBuild()) { U2.at = Date.now(); store.set(K.upd, U2); }
                else Object.assign(U2, { at: Date.now(), ver: U2.ver && (!v || cmpVer(v, U2.ver) < 0) ? U2.ver : v, url: (x && x.install_url) || U2.url || '' }), store.set(K.upd, U2);
            } catch (e) {   }
        }
        drawUpdate();
    }
    const SUITE_INSTALL = 'https://update.greasyfork.org/scripts/605562/Heart%20Breakers%20Suite.user.js';
    function updFromHub(sv) {
        const U = store.get(K.upd, {}) || {}, lat = String(sv.latest || ''), req = String(sv.required || '');
        if (!/^\d+(\.\d+)*$/.test(lat) || (req && !/^\d+(\.\d+)*$/.test(req))) return;
        if (isTestBuild()) { if ((U.req || '') !== req) { U.req = req; store.set(K.upd, U); drawUpdate(); } return; }
        if (U.ver === lat && (U.req || '') === req && U.url) return;
        if (U.ver && cmpVer(lat, U.ver) < 0 && (U.req || '') === req) return;
        Object.assign(U, { at: Date.now(), ver: U.ver && cmpVer(lat, U.ver) < 0 ? U.ver : lat, req, url: U.url || SUITE_INSTALL }); store.set(K.upd, U);
        drawUpdate();
    }
    const verBehind = (mine, latest) => { const a = String(mine).split('.').map(Number), b = String(latest).split('.').map(Number);
        return (a[0] || 0) !== (b[0] || 0) || (a[1] || 0) !== (b[1] || 0) ? 99 : Math.max(0, (b[2] || 0) - (a[2] || 0)); };
    function drawUpdate() {
        if (!updEl) return;
        const U = store.get(K.upd, {}) || {};
        if (isTestBuild()) U.url = TEST_INSTALL;
        const newer = U.ver && cmpVer(U.ver, VERSION) > 0;
        const required = !!(U.req && cmpVer(VERSION, U.req) < 0), strong = newer && verBehind(VERSION, U.ver) >= 3;
        if (required || strong) {
            updEl.style.display = ''; updEl.className = 'hbs-upd hbs-updreq';
            const to = newer ? U.ver : U.req;
            updEl.innerHTML = required
                ? `⛔ <b>Update required</b> - Suite v${esc(to)} has an important fix (you're on v${VERSION}). <a class="hbs-btn hbs-mini" href="${esc(U.url || SUITE_INSTALL)}"${isPDA() ? '' : ' target="_blank" rel="noopener"'}>Update now</a>`
                : `⚠ <b>Your Suite is ${verBehind(VERSION, U.ver) >= 99 ? 'far' : verBehind(VERSION, U.ver) + ' versions'} behind</b> (v${VERSION} → v${esc(U.ver)}) - fixes you're missing. <a class="hbs-btn hbs-mini" href="${esc(U.url || SUITE_INSTALL)}"${isPDA() ? '' : ' target="_blank" rel="noopener"'}>Update now</a>`;
            return;
        }
        updEl.className = 'hbs-upd';
        const show = newer && U.dismissed !== U.ver;
        updEl.style.display = show ? '' : 'none';
        const nt = isPDA() ? '' : ' target="_blank" rel="noopener"';
        if (show) updEl.innerHTML = `⬆ ${isTestBuild() ? '🧪 Test ' : ''}Suite <b>v${esc(U.ver)}</b> is out ${U.url ? `- <a class="hbs-btn hbs-mini" href="${esc(U.url)}"${nt}>Update now</a>` : '- see 🧩 Scripts'} <button type="button" data-upd="x" title="Hide until the next version">✕</button>`;
    }


    const stRow = (label, sub, ctl, cls) => `<div class="hbs-stit${cls ? ' ' + cls : ''}"><div class="hbs-stl"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div>${ctl}</div>`;
    const stSw = (attr, on, label) => `<input type="checkbox" class="hbs-sw" ${attr}${on ? ' checked' : ''} aria-label="${esc(label)}">`;
    const stSeg = (opts, cur, attr) => `<span class="hbs-seg">${opts.map(([v, l]) => `<button type="button" ${attr}="${v}" class="${v === cur ? 'hbs-on' : ''}">${l}</button>`).join('')}</span>`;
    const stCard = (ic, title, sub, inner, tag) => `<div class="hbs-stcard"><div class="hbs-stch"><span class="hbs-stic">${ic}</span><div class="hbs-stl"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${tag ? `<span class="hbs-sttag">${tag}</span>` : ''}</div>${inner}</div>`;
    const stSub = (l, r) => `<div class="hbs-stsub"><span>${l}</span>${r ? `<span>${r}</span>` : ''}</div>`;

    function callsBox(box) {
        if (!HBC) { box.innerHTML = callsTestScript() ? stCard('📞', 'Calls', 'War calling', `<div class="hbs-stnote">⚠ <b>HB Calls (Test)</b> is still installed, so it runs the calling instead of the Suite. Remove it in Tampermonkey / TornPDA - the test is over and the Suite has calling built in now.</div>`) : ''; return; }
        const S2 = HBC.set, sw = (k, label, sub) => stRow(label, sub, stSw(`data-hbc="${k}"`, S2[k], label));
        const C = Object.assign({ idleMin: 10, hospMin: 5, answerSec: 60 }, HBC.cfg() || {}), lead = !!(me && me.leader);
        const fld = (k, label, sub, lo, hi, unit) => stRow(label, sub, lead
            ? `<span class="hbs-stnum"><input type="number" class="hbs-input" data-ct="${k}" min="${lo}" max="${hi}" step="1" value="${num(C[k])}"><small>${unit}</small></span>`
            : `<b class="hbs-stval">${num(C[k])} ${unit}</b>`);
        box.innerHTML = stCard('📞', 'Calls', 'War calling', `
            ${sw('sound', '🔔 Sound', 'Queued target out, help requests, termed warnings')}
            ${sw('vib', '📳 Vibrate', 'Phones / TornPDA')}
            ${sw('hide', '🙈 Hide called', "Hide teammates' calls on the war list and War tab (yours always shows)")}
            ${stSub('⏱ When a caller steps away', lead ? 'leaders edit' : 'set by leaders')}
            ${fld('idleMin', 'Away', 'Offline or idle this long → asked "still on it?"', 1, 120, 'min')}
            ${fld('hospMin', 'In hospital', 'Keeps the call; asked "still on it?" after this long', 1, 60, 'min')}
            ${fld('answerSec', 'Answer time', "Released when there's no Keep within this", 15, 600, 'sec')}
            ${lead || C.by ? `<div class="hbs-stfoot">${lead ? '<button type="button" class="hbs-btn" data-ctsave>Save for everyone</button>' : ''}${C.by ? `<small>Last changed by ${esc(String(C.by).replace(/\s*\[\d+\]$/, ''))}</small>` : ''}</div>` : ''}
            <div class="hbs-msg hbs-stmsg" data-ctmsg style="display:none"></div>
            <div class="hbs-stnote"><span class="hbs-stdot${HBC.live() ? '' : ' w'}"></span>${HBC.live() ? 'Calling live' : 'Calling not live - reconnecting'}</div>`, 'this device');
        box.querySelectorAll('[data-hbc]').forEach(c => c.addEventListener('change', () => HBC.save(c.dataset.hbc, c.checked)));
        const sv = box.querySelector('[data-ctsave]');
        if (sv) sv.addEventListener('click', async () => {
            const data = {}; box.querySelectorAll('[data-ct]').forEach(i => { data[i.dataset.ct] = Number(i.value); });
            const m = box.querySelector('[data-ctmsg]'); sv.disabled = true; m.style.display = ''; m.textContent = 'Saving…';
            // [HB Suite] Hub API — op "callscfg" put (leaders): the caller timers for every member (pushed to the CallRoom)
            try { const r = await hub('callscfg', { do: 'put', data }); m.textContent = r && r.ok ? (r.pushed ? 'Saved - every Suite has the new timers now.' : 'Saved - every Suite gets them within a minute.') : ((r && r.error) || 'Couldn\'t save.'); }
            catch (e) { m.textContent = e.message || 'Couldn\'t save.'; }
            sv.disabled = false;
        });
    }
    function displayBox(box) {
        const U = Object.assign({}, UI_DEF, store.get(K.ui, {}) || {}), dockOn = num(store.get(K.dockOn, 0)) === 1, loc = tzLocal();
        box.innerHTML = stCard('🖥', 'Display', 'Look and layout', `
            ${stRow('🗜 Compact mode', 'Smaller cards and text', stSw('data-ui="compact"', U.compact, 'Compact mode'))}
            ${stRow('📌 Pinned Chain Watch tile', 'On every tab', stSw('data-ui="pin"', U.pin, 'Pinned Chain Watch tile'))}
            ${stRow('📢 Announcement strips', "Leaders' announcements under Torn's news ticker · urgent ones always show", stSw('data-ui="annstrip"', U.annstrip !== false, 'Announcement strips'))}
            ${stRow('🧲 Torn Dock', 'One bar for every minimized script icon - drag and reorder. Keeps your old Torn Dock layout.', stSw('data-dockon', dockOn, 'Torn Dock'))}
            <div class="hbs-dockwarn" data-dockwarn${dockConflict && dockOn ? '' : ' style="display:none"'}><b>⚠ Two docks installed</b><br>The separate Torn Dock script is also running, so the built-in Dock is paused. Turn off the Torn Dock script in Tampermonkey / PDA's userscripts, or switch this off.</div>
            <div data-tzset>
                ${stRow('🕒 Times shown in', 'Every clock time and date in the Suite - same switch as the chain watching schedule', stSeg([['tct', '<span class="hbs-tct" aria-label="TCT"></span>'], ['local', 'Local']], loc ? 'local' : 'tct', 'data-v'))}
                ${loc ? stRow('Clock', null, stSeg([['12', '12h'], ['24', '24h']], store.get(K.schHr, '24') === '12' ? '12' : '24', 'data-hr')) : ''}
            </div>`, 'this device');
        const tz = box.querySelector('[data-tzset]');
        if (tz) tz.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.v) store.set(K.schTz, b.dataset.v); else if (b.dataset.hr) store.set(K.schHr, b.dataset.hr);
            displayBox(box); });
        box.querySelectorAll('[data-ui]').forEach(c => c.addEventListener('change', () => { const u = Object.assign({}, UI_DEF, store.get(K.ui, {}) || {}); u[c.dataset.ui] = c.checked; store.set(K.ui, u); applyUi(); drawAnn(); }));
        const dk = box.querySelector('[data-dockon]');
        if (dk) dk.addEventListener('change', () => { store.set(K.dockOn, dk.checked ? 1 : 0); store.set(K.dockNote, '1');
            if (dk.checked) { dockStart(); toast(dockConflict ? '⚠ The separate Torn Dock script is running - the built-in Dock is paused.' : '🧲 Torn Dock on.', !!dockConflict); }
            else { dockStop(); dockConflict = false; toast('Torn Dock off.'); }
            const w = box.querySelector('[data-dockwarn]'); if (w) w.style.display = dockConflict && dk.checked ? '' : 'none'; });
    }

    setInterval(() => { const u = hittingUntil(); if (cw.lastHit && !u) { cw.lastHit = 0; if (pinEl) pinEl.dataset.sig = ''; drawPin();
        if (!collapsed && tab === 'chain' && !cwBusy()) render(true); } else if (u) cw.lastHit = u; }, 1000);

    const mSec = v => { v = Math.max(0, Math.round(num(v))); const m = Math.floor(v / 60), r = v % 60; return m ? `${m}m${r ? ' ' + r + 's' : ''}` : `${r}s`; };
    const AL_TONES = [['soft', 'Soft'], ['classic', 'Classic'], ['urgent', 'Urgent'], ['chime', 'Chime'], ['pulse', 'Pulse'], ['siren', 'Siren']];
    const AL_REPEAT = [[0, 'Once'], [3, 'Every 3 s'], [5, 'Every 5 s'], [10, 'Every 10 s'], [15, 'Every 15 s'], [30, 'Every 30 s']];
    const AL_KINDS = [
        ['a1', 'Alert 1 · first warning', 'soft', 3, 1], ['a2', 'Alert 2 · second warning', 'classic', 3, 2], ['a3', 'Alert 3 · final warning', 'urgent', 3, 3],
        ['panic', 'Panic · 30s / 15s left', 'siren', 3, 4], ['up', "You're up", 'chime', 0, 1], ['shift', 'Your shift started', 'chime', 0, 0], ['retal', 'New retal target', 'pulse', 0, 0]];
    const AL_DEF = () => ({ vol: 80, desktop: false, pdaNotif: true, pdaAlarm: false, wake: true, panicMode: false,
        k: Object.fromEntries(AL_KINDS.map(([k, , tone, rep]) => [k, { on: true, tone, repeat: rep, vibrate: true, flash: true }])) });
    function alCfg() { const s = store.get(K.alerts, null) || {}, d = AL_DEF(); const o = Object.assign(d, s, { k: Object.assign({}, d.k) });
        Object.keys(d.k).forEach(k => { o.k[k] = Object.assign({}, d.k[k], (s.k || {})[k] || {}); });
        if (!o.upOnce) { o.k.up.repeat = 0; o.upOnce = true; }
        return o; }
    const alSave = c => store.set(K.alerts, c);

    let alCtx = null;
    function alAudio() { try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!alCtx) alCtx = new C();
        if (alCtx.state === 'suspended') alCtx.resume().catch(() => {}); return alCtx; } catch (e) { return null; } }
    ['click', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, function unlock() { alAudio(); window.removeEventListener(ev, unlock, true); }, true));
    function note(ctx, f, at, dur, pk, wave) { try { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = wave || 'triangle'; o.frequency.value = f;
        o.connect(g); g.connect(ctx.destination); const t0 = ctx.currentTime + at, p = Math.max(pk, 0.0002);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(p, t0 + 0.012); g.gain.exponentialRampToValueAtTime(p * 0.55, t0 + dur * 0.5);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.start(t0); o.stop(t0 + dur + 0.04); } catch (e) {   } }
    const voice = (ctx, f, at, dur, pk, w) => { note(ctx, f, at, dur, pk, w); note(ctx, f * 1.004, at, dur, pk * 0.45, w); };
    function alSound(tone, urgent, volPct) {
        const ctx = alAudio(); if (!ctx) return;
        const pk = 0.32 * Math.max(0, Math.min(1, (volPct == null ? alCfg().vol : volPct) / 100)); if (pk <= 0.0005) return;
        if (tone === 'soft') { voice(ctx, 1046.5, 0, 0.28, pk * 0.9, 'sine'); voice(ctx, 783.99, 0.15, 0.34, pk * 0.9, 'sine'); if (urgent) voice(ctx, 1318.5, 0.40, 0.26, pk, 'sine'); }
        else if (tone === 'urgent') { [880, 659.25, 880, 659.25].forEach((f, i) => voice(ctx, f, i * 0.13, 0.11, pk, 'sawtooth')); if (urgent) { voice(ctx, 1046.5, 0.56, 0.12, pk, 'sawtooth'); voice(ctx, 1318.5, 0.70, 0.18, pk, 'sawtooth'); } }
        else if (tone === 'chime') { [659.25, 830.61, 987.77].forEach((f, i) => voice(ctx, f, i * 0.11, 0.17, pk * 0.92, 'triangle')); if (urgent) voice(ctx, 1318.5, 0.36, 0.22, pk, 'triangle'); }
        else if (tone === 'pulse') { [740, 740, 740].forEach((f, i) => voice(ctx, f, i * 0.16, 0.08, pk, 'square')); if (urgent) { voice(ctx, 740, 0.48, 0.08, pk, 'square'); voice(ctx, 740, 0.60, 0.10, pk, 'square'); } }
        else if (tone === 'siren') { [622.25, 932.33, 622.25, 932.33].forEach((f, i) => voice(ctx, f, i * 0.16, 0.15, pk, 'sawtooth')); if (urgent) { voice(ctx, 932.33, 0.64, 0.14, pk, 'sawtooth'); voice(ctx, 1244.5, 0.80, 0.20, pk, 'sawtooth'); } }
        else { voice(ctx, 783.99, 0, 0.14, pk, 'triangle'); voice(ctx, 1046.5, 0.12, 0.14, pk, 'triangle'); voice(ctx, 1318.5, 0.24, 0.22, pk, 'triangle'); if (urgent) voice(ctx, 1568, 0.46, 0.22, pk, 'triangle'); }
    }
    const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {   } };
    const origTitle = document.title; let titleT = null;
    function flashTitle(text, ms) { clearInterval(titleT); let on = false; titleT = setInterval(() => { document.title = on ? origTitle : text; on = !on; }, 900);
        setTimeout(() => { clearInterval(titleT); titleT = null; document.title = origTitle; }, ms || 10000); }
    function flashPanel() { [panel, launcher].forEach(n => { if (!n) return; n.classList.add('hbs-alerting'); setTimeout(() => n.classList.remove('hbs-alerting'), 2600); }); }

    const TAB_ID = Math.random().toString(36).slice(2);
    function tabBeat() { try { const now = Date.now(), cur = JSON.parse(localStorage.getItem('hbs_alert_tab') || 'null');
        const focused = !document.hidden;
        if (focused || !cur || now - cur.at > 4000 || cur.id === TAB_ID) localStorage.setItem('hbs_alert_tab', JSON.stringify({ id: TAB_ID, at: now, f: focused })); } catch (e) {   } }
    setInterval(tabBeat, 1500); ['focus', 'visibilitychange'].forEach(ev => window.addEventListener(ev, tabBeat));
    function isAlertTab() { try { const cur = JSON.parse(localStorage.getItem('hbs_alert_tab') || 'null'); return !cur || Date.now() - cur.at > 4000 || cur.id === TAB_ID || !document.hidden; } catch (e) { return true; } }

    function alText(kind, info) {
        info = info || {};
        if (kind === 'up') return info.reason === 'bonus' ? "★ You're up - take the bonus hit!" : "⚔ You're up - hit now!";
        if (kind === 'shift') return info.text || 'Your chain watch shift has started - join the queue.';
        if (kind === 'retal') return info.text || '↩ Retaliation target available';
        if (kind === 'test') return info.text || "Test alert - this is how you'll be alerted.";
        if (kind === 'panic') return `🚨 PANIC - ${mSec(info.seconds || 0)} left on chain #${int(info.chain || cwChain().current)}!`;
        return `🚨 Chain #${int(info.chain || cwChain().current)} - ${info.seconds ? mSec(info.seconds) + ' left, ' : ''}hit now!`;
    }
    function pdaCall(name, args) { try { if (window.flutter_inappwebview && typeof window.flutter_inappwebview.callHandler === 'function') return window.flutter_inappwebview.callHandler(name, args); } catch (e) {   } return null; }
    function notifyOut(kind, info, urgent) {
        const C = alCfg(), text = alText(kind, info);
        if (C.desktop && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
            try { const n = new Notification('⛓ Chain Watch', { body: text, tag: 'hbs-alert', renotify: true }); n.onclick = () => { try { window.focus(); n.close(); } catch (e) {   } }; } catch (e) {   }
        }
        if (isPDA()) {
            if (C.pdaNotif) { pdaCall('showToast', { text: text.slice(0, 120), seconds: 5, clickClose: true, bgColor: { r: 17, g: 19, b: 24, a: 1 }, textColor: { r: 255, g: 180, b: 84, a: 1 } });
                pdaCall('scheduleNotification', { id: 4820, title: '⛓ Chain Watch', subtitle: text.slice(0, 140), timestamp: Date.now() + 1000, overwriteID: true, launchNativeToast: false }); }
            if (C.pdaAlarm && urgent) pdaCall('setAlarm', { timestamp: Date.now() + 1000, vibrate: true, sound: true, message: text.slice(0, 120), id: 4821 });
        }
    }

    let alLoop = null, alLevel = 0, alStop = null, alKind = null;
    function alStopAll() { clearInterval(alLoop); alLoop = null; clearTimeout(alStop); alStop = null; alLevel = 0; alKind = null; alFlashUntil = 0; }
    let alFlashUntil = 0, alFlashLvl = 0;
    const alNotQueued = () => !cw.queued && !store.get(K.cwq, false);
    function alLeftQueue() { alStopAll(); alUpHeld = null; if (launcher) launcher.classList.remove('hbs-l-flash', 'hbs-l-panic'); }
    setInterval(() => {
        if (!launcher) return;
        let t = launcher.querySelector('.hbs-ltime');
        const c = cwChain(), live = !!(me && modOn('chain') && c.current > 0 && cw.state && num(c.expires_at) > 0);
        const left = live ? Math.max(0, Math.floor((num(c.expires_at) - cwNow()) / 1000)) : 0;
        if (!live) { if (t) t.remove(); launcher.classList.remove('hbs-l-up'); }
        else {
            if (!t) { t = el('span', 'hbs-ltime'); launcher.appendChild(t); }
            const txt = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
            if (t.textContent !== txt) t.textContent = txt;
            t.className = 'hbs-ltime' + (left <= 30 ? ' red' : left <= topAlertS() ? ' amber' : '');
            const up = cw.queued && num(((cw.state || {}).turn || {}).up) === me.id && c.current >= num(((cw.state || {}).config || {}).minChain);
            launcher.classList.toggle('hbs-l-up', !!up);
        }
        const fl = Date.now() < alFlashUntil;
        launcher.classList.toggle('hbs-l-flash', fl); launcher.classList.toggle('hbs-l-panic', fl && alFlashLvl >= 4);
        try { ocIconAlert(); } catch (e) {   }
        try { ntTestApply(); } catch (e) {   }
        try { topMountBadge(); } catch (e) {   }
    }, 1000);
    let ntTest = null;
    function ntTestStage() {
        if (!ntTest) return 0;
        const s = (Date.now() - ntTest.t0) / 1000;
        if (s >= 24) { ntTest = null; toast('🧪 Test notifications finished.'); return 0; }
        return s < 8 ? 1 : s < 16 ? 2 : 3;
    }
    function ntTestStart() {
        ntTest = { t0: Date.now(), last: 0 };
        toast('🧪 Test notifications - 24 s, only on this device. Minimize the Suite (or close the dock) to see the icon / badge.', true);
        ntTestApply();
    }
    function ntTestApply() {
        const T = ntTestStage(); if (!T || !launcher) return;
        const C = alCfg(), sec = (Date.now() - ntTest.t0) / 1000;
        if (T !== ntTest.last) {
            ntTest.last = T;
            if (T === 1) toast('🧪 Test 1/3 - New OC + a Notify item (green).');
            if (T === 2) { const A = C.k.a1; if (A.on) { alSound(A.tone, false); if (A.vibrate) buzz([180, 90, 180]); } toast('🧪 Test 2/3 - chain timer low (amber).'); }
            if (T === 3) { const A = C.k.a3; if (A.on) { alSound(A.tone, true); if (A.vibrate) buzz([200, 100, 200, 100, 200]); }
                toast("🧪 Test 3/3 - you're up (red).", true); try { notifyOut('test', { text: "🧪 Test notification - you're up" }, false); } catch (e) {   } }
        }
        launcher.classList.toggle('hbs-l-oc', T === 1 || T === 2);
        if (T >= 2) {
            let t = launcher.querySelector('.hbs-ltime'); if (!t) { t = el('span', 'hbs-ltime'); launcher.appendChild(t); }
            const left = Math.max(0, T === 2 ? 110 - Math.floor(sec - 8) : 28 - Math.floor(sec - 16));
            const txt = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
            if (t.textContent !== txt) t.textContent = txt;
            t.className = 'hbs-ltime' + (T === 3 ? ' red' : ' amber');
        }
        launcher.classList.toggle('hbs-l-up', T === 3); launcher.classList.toggle('hbs-l-flash', T === 3);
        if (T === 1 || T === 2) {
            let lab = launcher.querySelector('.hbs-loc'); if (!lab) { lab = el('span', 'hbs-loc'); launcher.appendChild(lab); }
            if (lab.textContent !== 'New OC') lab.textContent = 'New OC';
            const side = ocAlSide(); if (!lab.classList.contains(side)) lab.className = 'hbs-loc ' + side;
        } else { const lab = launcher.querySelector('.hbs-loc'); if (lab) lab.remove(); }
    }
    function topMountBadge() {
        const d = launcher.closest('#torn-dock');
        const top = d && d.classList.contains('torn-dock--top');
        const pill = !top ? null : d.dataset.open === 'true' ? launcher : d.querySelector('.torn-dock-pill');
        document.querySelectorAll('.torn-dock-pill .hbs-tmb, #hbs-launcher .hbs-tmb').forEach(n => { if (n.parentNode !== pill) n.remove(); });
        if (!pill) { document.querySelectorAll('#torn-dock .hbs-tmt').forEach(n => { const p = n.parentNode; n.remove();
            if (p && p.classList) p.classList.remove('hbs-tmt-on', 'hbs-tmt-amber', 'hbs-tmt-red', 'hbs-tmt-flash'); }); return; }
        const L = launcher.classList, t = launcher.querySelector('.hbs-ltime');
        const tmt = pill !== launcher && !!(t && t.textContent);
        let tm = pill.querySelector('.hbs-tmt');
        if (tmt) {
            if (!tm) { tm = el('span', 'hbs-tmt'); pill.insertBefore(tm, pill.firstChild); }
            if (tm.textContent !== t.textContent) tm.textContent = t.textContent;
            const tc = t.classList.contains('red') ? 'red' : t.classList.contains('amber') ? 'amber' : '';
            tm.className = 'hbs-tmt' + (tc ? ' ' + tc : '');
            pill.classList.add('hbs-tmt-on'); pill.classList.toggle('hbs-tmt-amber', tc === 'amber'); pill.classList.toggle('hbs-tmt-red', tc === 'red');
            pill.classList.toggle('hbs-tmt-flash', tc === 'red' || L.contains('hbs-l-up') || L.contains('hbs-l-flash'));
        }
        document.querySelectorAll('#torn-dock .hbs-tmt').forEach(n => { if (!tmt || n !== tm) { const p = n.parentNode; n.remove();
            if (p && p.classList) p.classList.remove('hbs-tmt-on', 'hbs-tmt-amber', 'hbs-tmt-red', 'hbs-tmt-flash'); } });
        let red = 0, amber = 0, green = 0;
        const TT = ntTestStage();
        if (TT) { green = 2; amber = TT === 2 ? 1 : 0; red = TT === 3 ? 1 : 0; }
        else if (tmt) {   }
        else if (L.contains('hbs-l-up') || L.contains('hbs-l-flash') || (t && t.classList.contains('red'))) red++;
        else if (t && t.classList.contains('amber')) amber++;
        const k = ocAlKeys(), ack = store.get(K.ntfAlAck, []);
        if (!TT) {
            if (k.join) red++;
            else if (k.oc && k.oc !== store.get(K.ocAlAck, '')) green++;
            green += k.ntf.filter(x => !ack.includes(x)).length;
        }
        const n = red + amber + green;
        let b = pill.querySelector('.hbs-tmb');
        if (!n) { if (b) b.remove(); return; }
        if (!b) { b = el('span', 'hbs-tmb'); pill.appendChild(b); }
        const txt = n > 9 ? '9+' : String(n), cls = 'hbs-tmb ' + (red ? 'r' : amber ? 'a' : 'g');
        if (b.textContent !== txt) b.textContent = txt;
        if (b.className !== cls) b.className = cls;
    }
    let D_ = null;
    let dockConflict = false, dockConflictToast = false;
    const dockForeign = () => [...document.querySelectorAll('#torn-dock')].some(d => d.dataset.hbs !== '1');
    const dockHasStandaloneData = () => { try { return !!(localStorage.getItem('tornDock.registry.v1') || localStorage.getItem('tornDock.order.v1') || localStorage.getItem('tornDock.settings.v2')); } catch (e) { return false; } };
    function dockConflictNote() {
        dockConflict = true;
        document.documentElement.classList.remove('hbs-dock-run');
        if (!dockConflictToast) { dockConflictToast = true; toast('⚠ You have the Torn Dock script installed as well. The Suite\'s built-in Dock is paused.', true); }
        const w = document.querySelector('[data-dockwarn]'); if (w) w.style.display = '';
    }
    function dockStop() {
        if (!D_) return;
        const X = D_; D_ = null;
        document.documentElement.classList.remove('hbs-dock-run');
        try { X.mo.disconnect(); } catch (e) {   }
        try { window.removeEventListener('resize', X.onResize); } catch (e) {   }
        X.strip.querySelectorAll('.torn-dock-item:not(.torn-dock-ghost)').forEach(el => {
            el.classList.remove('torn-dock-item', 'torn-dock-dragging');
            if (el.dataset.tornDockBackup !== undefined) { el.style.cssText = el.dataset.tornDockBackup; delete el.dataset.tornDockBackup; }
            delete el.dataset.tornDockWired; document.body.appendChild(el); });
        X.dock.remove(); if (X.scrim) X.scrim.remove();
        const st = document.getElementById('torn-dock-style'); if (st && st.dataset.hbs === '1') st.remove();
    }
    function dockStart() {
        if (D_ || num(store.get(K.dockOn, 0)) !== 1) return;
        if (dockForeign()) { dockConflictNote(); return; }
        D_ = {};
        if (!document.getElementById('hbs-dock-wait')) { const w = document.createElement('style'); w.id = 'hbs-dock-wait';
            w.textContent = 'html.hbs-dock-run .torn-launcher:not(.torn-dock-item){visibility:hidden !important;}';
            (document.head || document.documentElement).appendChild(w); }
        document.documentElement.classList.add('hbs-dock-run');
        const CFG = {
          accent:  '#FFB454',
          panelBg: 'rgba(27,30,36,0.96)',
          border:  '#33373f',
          fabTop:  '#2a2f38', fabBot: '#1b1e24',

          itemScaleTop: 0.8,
          ghostOpacity: 0.42,
          railOpacity:  0.5,

          ghostTTLDays: 10,

          mobileMaxWidth: 600,
          overlayTopMobile: 50,
          pageAnchors: ['#mainContainer', '.content-wrapper', '#content'],

          hideWhenEmpty: true,
          dragThreshold: 6,
          longPressMs: 550,

          orderKey:    'tornDock.order.v1',
          regKey:      'tornDock.registry.v1',
          settingsKey: 'tornDock.settings.v2',
          openKey:     'tornDock.open.v2',

          maxSnapshotChars: 15000,
          snapshotRetries: 6,
          snapshotRetryMs: 200,
          scanDebounceMs: 90,
        };

        const DEFAULTS = {
          edge: 'left',
          variant: 'column',
          ghosts: true,
          startOpen: false,
          mountMobile: 'edge',
          bgColor: '#1b1e24',
          bgOpacity: 0,
          offsetV: 0,
          gridCols: 2,
          maxRows: 0,
        };

        const LAUNCHER = '.torn-launcher';
        let dock, strip, tab, body, ctrls, gearBtn, minBtn, grip, pill, scrim;
        let S = {}, isOpen = false, suppressClick = false;

        const GLYPH_CHEVRON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3L5 8l5 5"/></svg>';
        const GLYPH_GRID    = '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="2" y="2" width="5" height="5" rx="1.2"/><rect x="9" y="2" width="5" height="5" rx="1.2"/><rect x="2" y="9" width="5" height="5" rx="1.2"/><rect x="9" y="9" width="5" height="5" rx="1.2"/></svg>';
        const GLYPH_GEAR    = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

        const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
        const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

        const loadOrder = () => readJSON(CFG.orderKey, []);
        const saveOrder = () => writeJSON(CFG.orderKey, [...strip.querySelectorAll('.torn-dock-item')].map(getKey));
        const loadReg   = () => readJSON(CFG.regKey, {});
        const saveReg   = (r) => writeJSON(CFG.regKey, r);
        const loadSettings = () => Object.assign({}, DEFAULTS, readJSON(CFG.settingsKey, {}));
        const saveSettings = () => writeJSON(CFG.settingsKey, S);
        const loadOpen  = () => readJSON(CFG.openKey, null);
        const saveOpen  = (v) => writeJSON(CFG.openKey, !!v);

        const isMobileNow = () => window.innerWidth <= CFG.mobileMaxWidth;
        const effMode = () => (isMobileNow() && S.mountMobile === 'top') ? 'top' : 'edge';

        let autoId = 0;
        function getKey(el) {
          if (el.dataset.tornDockKey) return el.dataset.tornDockKey;
          const key =
            el.id || el.dataset.tornLauncher || el.dataset.script ||
            (el.getAttribute('title') || el.getAttribute('aria-label') || el.textContent || '').trim() ||
            ('launcher-' + (++autoId));
          el.dataset.tornDockKey = key;
          return key;
        }
        const labelOf = (el) =>
          (el.dataset.dockLabel || el.getAttribute('title') || el.getAttribute('aria-label') || el.textContent || getKey(el)).trim();
        const normLabel = (s) => (s || '').trim().toLowerCase();
        const iconReady = (el) =>
          !!el && el.isConnected &&
          (el.querySelector('svg,img,canvas,[class*="icon"]') || (el.textContent || '').trim().length > 0);

        function buildDock() {
          if (dock) return;
          S = loadSettings();

          dock = document.createElement('div');
          dock.id = 'torn-dock'; dock.dataset.hbs = '1';

          tab = document.createElement('button');
          tab.className = 'torn-dock-tab';
          tab.type = 'button';
          tab.setAttribute('aria-label', 'Open dock');
          tab.innerHTML = GLYPH_CHEVRON + '<span class="hbs-dock-word">HB SUITE</span>';
          tab.setAttribute('aria-label', 'Open dock - HB Suite');

          body = document.createElement('div');
          body.className = 'torn-dock-body';

          grip = document.createElement('div');
          grip.className = 'torn-dock-grip';
          grip.innerHTML = '<span></span><span></span><span></span>';

          strip = document.createElement('div');
          strip.className = 'torn-dock-strip';

          ctrls = document.createElement('div');
          ctrls.className = 'torn-dock-ctrls';
          gearBtn = document.createElement('button');
          gearBtn.className = 'torn-dock-mini torn-dock-gear'; gearBtn.type = 'button';
          gearBtn.setAttribute('aria-label', 'Customize dock'); gearBtn.innerHTML = GLYPH_GEAR;
          minBtn = document.createElement('button');
          minBtn.className = 'torn-dock-mini torn-dock-min'; minBtn.type = 'button';
          minBtn.setAttribute('aria-label', 'Minimize dock'); minBtn.innerHTML = GLYPH_CHEVRON;
          ctrls.appendChild(gearBtn); ctrls.appendChild(minBtn);

          body.appendChild(grip);
          body.appendChild(strip);
          body.appendChild(ctrls);

          pill = document.createElement('button');
          pill.className = 'torn-dock-pill'; pill.type = 'button';
          pill.setAttribute('aria-label', 'Expand dock'); pill.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 6l4.5 4.5L12.5 6"/></svg>';

          dock.appendChild(tab);
          dock.appendChild(body);
          dock.appendChild(pill);

          injectStyles();
          buildSettings();

          tab.addEventListener('click', () => setOpen(true));
          pill.addEventListener('click', () => { autoMin = false; setOpen(true); });
          minBtn.addEventListener('click', () => { autoMin = false; setOpen(false); });
          gearBtn.addEventListener('click', openSettings);
          strip.addEventListener('pointerdown', beginDrag);
          strip.addEventListener('click', (e) => {
            if (suppressClick) { suppressClick = false; e.stopPropagation(); e.preventDefault(); }
          }, true);
          window.addEventListener('resize', onResize);
          window.addEventListener('scroll', onAutoScroll, { passive: true });

          applyMount();
          applyLayout();
          applyBackground();
          isOpen = (loadOpen() == null) ? !!S.startOpen : !!loadOpen();
          setOpen(isOpen, false);
          updateVisibility();
        }

        let autoMin = false, scrollY0 = window.scrollY || 0, scrollRun = 0, scrollHold = 0;
        const SCROLL_STEP = 30, SCROLL_TOP = 60;
        function onAutoScroll() {
          if (!dock || effMode() !== 'top') return;
          const y = window.scrollY || 0, dy = y - scrollY0; scrollY0 = y;
          if (Date.now() < scrollHold || !dy) return;
          scrollRun = (scrollRun > 0) === (dy > 0) ? scrollRun + dy : dy;
          if (scrollRun > SCROLL_STEP && y > SCROLL_TOP && isOpen) { autoMin = true; setOpen(false, false); scrollRun = 0; scrollHold = Date.now() + 400; }
          else if ((scrollRun < -SCROLL_STEP || y <= 0) && !isOpen && autoMin) { autoMin = false; setOpen(true, false); scrollRun = 0; scrollHold = Date.now() + 400; }
        }

        let lastMode = null;
        function onResize() {
          const m = effMode();
          if (m !== lastMode) { applyMount(); lastMode = m; }
        }

        function applyMount() {
          const mode = effMode();
          lastMode = mode;
          dock.classList.remove('torn-dock--edge', 'torn-dock--top', 'torn-dock--left', 'torn-dock--right', 'torn-dock--overlay');
          dock.style.top = '';
          if (mode === 'edge') {
            dock.classList.add('torn-dock--edge', 'torn-dock--' + S.edge);
            if (dock.parentElement !== document.body) document.body.appendChild(dock);
            applyOffset();
            return;
          }
          dock.classList.add('torn-dock--top');
          for (const sel of CFG.pageAnchors) {
            const a = document.querySelector(sel);
            if (a) { a.insertBefore(dock, a.firstChild); return; }
          }
          dock.classList.add('torn-dock--overlay');
          dock.style.top = CFG.overlayTopMobile + 'px';
          document.body.appendChild(dock);
        }

        function applyLayout() {
          dock.dataset.variant = S.variant;
          dock.dataset.edge = S.edge;
          dock.dataset.ghosts = S.ghosts ? 'show' : 'hide';
          dock.style.setProperty('--dock-cols', String(+S.gridCols || 2));
          const n = +S.maxRows || 0;
          dock.style.setProperty('--dock-strip-maxh', n > 0 ? (n * 52 + (n - 1) * 12 + 8) + 'px' : 'none');
        }

        function hexToRgba(hex, a) {
          hex = String(hex || '#1b1e24').replace('#', '');
          if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
          const n = parseInt(hex, 16);
          if (Number.isNaN(n)) return 'rgba(27,30,36,' + a + ')';
          return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
        }
        function applyBackground() {
          dock.style.setProperty('--dock-bg', hexToRgba(S.bgColor, S.bgOpacity));
        }

        function applyOffset() {
          if (effMode() === 'edge') {
            dock.style.top = S.offsetV ? `calc(50% + ${S.offsetV}px)` : '';
          }
        }

        function setOpen(v, persist = true) {
          isOpen = !!v;
          dock.dataset.open = isOpen ? 'true' : 'false';
          tab.setAttribute('aria-label', isOpen ? 'Dock open' : 'Open dock');
          if (persist) saveOpen(isOpen);
        }

        function updateVisibility() {
          if (!dock) return;
          dock.style.display = (CFG.hideWhenEmpty && strip.children.length === 0) ? 'none' : '';
        }

        function injectStyles() {
          if (document.getElementById('torn-dock-style')) return;
          const s = document.createElement('style');
          s.id = 'torn-dock-style'; s.dataset.hbs = '1';
          s.textContent = `
            #torn-dock{box-sizing:border-box;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;
              z-index:2147481500;}   /* (Suite 0.3.32, user: "The UIs conflict with eachother. The dock should remain behind the Suite panel." + PDA screenshot) was 2147483000 - above the Suite panel (2147482000); now under it, still above the floating launcher and Torn's page */
            #torn-dock *,#torn-dock-settings *{box-sizing:border-box}
            #torn-dock button svg,#torn-dock button svg *,#torn-dock-settings button svg,#torn-dock-settings button svg *{pointer-events:none;}   /* (Suite 0.3.41) taps land on the button, not its icon (PDA) */

            /* ===================== EDGE TAB (both platforms) ===================== */
            /* The tab is the only in-flow child, so the root shrink-wraps to it and stays flush at the
               edge. The body is absolutely positioned beside the tab, so a hidden body can't push it in. */
            #torn-dock.torn-dock--edge{position:fixed;top:50%;transform:translateY(-50%);display:inline-block;}
            #torn-dock.torn-dock--edge.torn-dock--left{left:0;}
            #torn-dock.torn-dock--edge.torn-dock--right{right:0;}

            #torn-dock .torn-dock-tab{appearance:none;border:1px solid ${CFG.border};cursor:pointer;
              width:26px;height:74px;display:none;align-items:center;justify-content:center;
              background:linear-gradient(180deg,${CFG.fabTop},${CFG.fabBot});color:${CFG.accent};
              box-shadow:0 4px 16px rgba(0,0,0,.5);transition:color .15s;touch-action:manipulation;}
            #torn-dock.torn-dock--edge.torn-dock--left  .torn-dock-tab{border-radius:0 10px 10px 0;border-left:0;}
            #torn-dock.torn-dock--edge.torn-dock--right .torn-dock-tab{border-radius:10px 0 0 10px;border-right:0;}
            #torn-dock .torn-dock-tab:hover{color:#fff;}
            #torn-dock .torn-dock-tab svg{width:14px;height:14px;}
            #torn-dock.torn-dock--edge.torn-dock--left .torn-dock-tab svg{transform:rotate(180deg);} /* point outward */
            /* show the tab only when closed (and never in rail, which is always parked) */
            #torn-dock.torn-dock--edge:not([data-open="true"]):not([data-variant="rail"]) .torn-dock-tab{display:flex;}

            /* body as the transparent slide-out tray */
            #torn-dock.torn-dock--edge .torn-dock-body{position:absolute;top:50%;display:flex;flex-direction:column;
              align-items:center;gap:12px;padding:10px;border-radius:14px;background:var(--dock-bg,transparent);
              transition:opacity .24s ease,transform .24s ease,background .12s ease;}
            #torn-dock.torn-dock--edge.torn-dock--left  .torn-dock-body{left:100%;}
            #torn-dock.torn-dock--edge.torn-dock--right .torn-dock-body{right:100%;}
            #torn-dock.torn-dock--edge .torn-dock-grip{display:none;}          /* no grip in edge mode */
            /* closed (column/grid): hidden, nudged toward the edge */
            #torn-dock.torn-dock--edge[data-variant="column"] .torn-dock-body,
            #torn-dock.torn-dock--edge[data-variant="grid"] .torn-dock-body{opacity:0;pointer-events:none;}
            #torn-dock.torn-dock--edge.torn-dock--left[data-variant="column"] .torn-dock-body,
            #torn-dock.torn-dock--edge.torn-dock--left[data-variant="grid"] .torn-dock-body{transform:translateY(-50%) translateX(-18px);}
            #torn-dock.torn-dock--edge.torn-dock--right[data-variant="column"] .torn-dock-body,
            #torn-dock.torn-dock--edge.torn-dock--right[data-variant="grid"] .torn-dock-body{transform:translateY(-50%) translateX(18px);}
            /* open */
            #torn-dock.torn-dock--edge[data-open="true"][data-variant="column"] .torn-dock-body,
            #torn-dock.torn-dock--edge[data-open="true"][data-variant="grid"] .torn-dock-body{opacity:1;pointer-events:auto;transform:translateY(-50%) translateX(0);}
            /* rail: icons always parked beside the edge, faint until touched */
            #torn-dock.torn-dock--edge[data-variant="rail"] .torn-dock-body{opacity:${CFG.railOpacity};transform:translateY(-50%);}
            #torn-dock.torn-dock--edge[data-variant="rail"] .torn-dock-body:hover,
            #torn-dock.torn-dock--edge[data-variant="rail"]:focus-within .torn-dock-body,
            #torn-dock.torn-dock--edge[data-open="true"][data-variant="rail"] .torn-dock-body{opacity:1;}
            #torn-dock.torn-dock--edge .torn-dock-pill{display:none;}          /* pill is Top-Mount only */

            /* icon layouts */
            #torn-dock.torn-dock--edge .torn-dock-strip{display:flex;flex-direction:column;align-items:center;gap:12px;}
            /* Column/Rail: wrap into extra columns once the per-column cap (max-height) is hit */
            #torn-dock.torn-dock--edge[data-variant="column"] .torn-dock-strip,
            #torn-dock.torn-dock--edge[data-variant="rail"] .torn-dock-strip{flex-wrap:wrap;align-content:center;max-height:var(--dock-strip-maxh,none);}
            /* Grid: configurable column count */
            #torn-dock.torn-dock--edge[data-variant="grid"] .torn-dock-strip{display:grid;grid-template-columns:repeat(var(--dock-cols,2),auto);gap:12px;justify-items:center;}

            /* ===================== TOP MOUNT (PDA original bar) ===================== */
            #torn-dock.torn-dock--top{position:sticky;top:4px;margin:5px auto;width:fit-content;}
            #torn-dock.torn-dock--top.torn-dock--overlay{position:fixed;left:50%;transform:translateX(-50%);margin:0;}
            #torn-dock.torn-dock--top .torn-dock-tab{display:none;}
            #torn-dock.torn-dock--top .torn-dock-body{display:flex;align-items:center;gap:8px;
              background:var(--dock-bg,transparent);border:1px solid ${CFG.border};border-radius:10px;padding:3px 6px;
              box-shadow:0 6px 24px rgba(0,0,0,.45);}
            #torn-dock.torn-dock--top:not([data-open="true"]) .torn-dock-body{display:none;}
            #torn-dock.torn-dock--top .torn-dock-strip{display:flex;align-items:center;gap:4px;flex-wrap:nowrap;}
            #torn-dock.torn-dock--top .torn-dock-item{zoom:${CFG.itemScaleTop};}
            #torn-dock.torn-dock--top .torn-dock-grip{display:flex;flex-direction:column;justify-content:center;gap:3px;
              padding:0 5px;border-right:1px solid ${CFG.border};flex:0 0 auto;}
            #torn-dock.torn-dock--top .torn-dock-grip span{display:block;width:9px;height:2px;border-radius:2px;background:${CFG.accent};opacity:.7;}
            #torn-dock.torn-dock--top .torn-dock-pill{display:none;}
            #torn-dock.torn-dock--top:not([data-open="true"]) .torn-dock-pill{display:flex;}

            /* ===================== shared bits ===================== */
            .torn-dock-pill{appearance:none;cursor:pointer;width:38px;height:38px;border-radius:50%;
              align-items:center;justify-content:center;color:#eaeaea;
              background:linear-gradient(180deg,${CFG.fabTop},${CFG.fabBot});border:1px solid ${CFG.border};
              box-shadow:0 4px 16px rgba(0,0,0,.5);touch-action:manipulation;}
            .torn-dock-pill:hover{border-color:${CFG.accent};}
            .torn-dock-pill svg{width:18px;height:18px;}

            #torn-dock .torn-dock-ctrls{display:flex;align-items:center;}
            #torn-dock.torn-dock--edge .torn-dock-ctrls{flex-direction:column;gap:10px;margin-top:4px;padding-top:10px;border-top:1px solid rgba(255,255,255,.07);}
            #torn-dock.torn-dock--edge[data-variant="grid"] .torn-dock-ctrls{flex-direction:row;grid-column:1 / -1;justify-content:center;border-top:1px solid rgba(255,255,255,.07);padding-top:10px;}
            #torn-dock.torn-dock--top .torn-dock-ctrls{flex-direction:row;gap:6px;margin-left:4px;padding-left:6px;border-left:1px solid ${CFG.border};}
            /* rail has nothing to minimize */
            #torn-dock.torn-dock--edge[data-variant="rail"] .torn-dock-min{display:none;}

            .torn-dock-mini{appearance:none;width:34px;height:34px;border-radius:50%;flex:0 0 auto;cursor:pointer;
              background:rgba(27,30,36,.72);border:1px solid ${CFG.border};color:#b7bcc6;
              display:flex;align-items:center;justify-content:center;transition:.12s;touch-action:manipulation;}
            #torn-dock.torn-dock--top .torn-dock-mini{width:28px;height:28px;background:transparent;}
            .torn-dock-mini:hover{color:${CFG.accent};border-color:${CFG.accent};}
            .torn-dock-mini svg{width:16px;height:16px;transition:transform .2s;}
            /* minimize arrow points back toward the edge (edge) / up (top) */
            #torn-dock.torn-dock--edge.torn-dock--right .torn-dock-min svg{transform:rotate(180deg);}
            #torn-dock.torn-dock--top .torn-dock-min svg{transform:rotate(90deg);}

            /* the adopted launcher icons — fixed slots; neutralise each script's own positioning */
            #torn-dock .torn-dock-item{position:relative !important;left:auto !important;top:auto !important;
              right:auto !important;bottom:auto !important;transform:none !important;margin:0 !important;
              cursor:grab;touch-action:none;transition:opacity .12s ease;
              -webkit-touch-callout:none;-webkit-user-select:none;user-select:none;}
            #torn-dock .torn-dock-item.torn-dock-dragging{opacity:.55;cursor:grabbing;}
            #torn-dock .torn-dock-item.torn-dock-forgetting{opacity:.12 !important;}
            #torn-dock .torn-dock-ghost{opacity:${CFG.ghostOpacity};filter:grayscale(.35);cursor:pointer;}
            #torn-dock .torn-dock-ghost:hover{opacity:.85;}
            /* deterministic ghost: the dock draws the suite FAB chrome and drops the script's declared glyph in */
            #torn-dock .torn-dock-declared{width:52px;height:52px;border-radius:50%;
              background:linear-gradient(180deg,${CFG.fabTop},${CFG.fabBot});border:1px solid ${CFG.border};color:#eaeaea;
              display:flex;align-items:center;justify-content:center;overflow:hidden;}
            #torn-dock .torn-dock-declared svg{width:26px;height:26px;}
            #torn-dock .torn-dock-declared .cq-fab-icon,#torn-dock .torn-dock-declared span{font-size:22px;line-height:1;}

            /* ===================== Customize panel ===================== */
            #torn-dock-settings{position:fixed;inset:0;z-index:2147483001;display:none;
              align-items:center;justify-content:center;padding:18px;background:rgba(0,0,0,.5);
              font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;}
            #torn-dock-settings.open{display:flex;}
            #torn-dock-settings .sheet{width:100%;max-width:300px;background:#1b1e24;border:1px solid ${CFG.border};
              border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.6);padding:14px 14px 12px;color:#eaeaea;}
            #torn-dock-settings h2{margin:0 0 10px;font-size:14px;color:${CFG.accent};letter-spacing:.3px;display:flex;align-items:center;gap:7px;}
            #torn-dock-settings h2 svg{width:15px;height:15px;}
            #torn-dock-settings .row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;}
            #torn-dock-settings .row + .row{border-top:1px solid rgba(255,255,255,.05);}
            #torn-dock-settings .name{font-size:12.5px;}
            #torn-dock-settings .name small{display:block;color:#8b909b;font-size:10px;letter-spacing:.3px;}
            #torn-dock-settings .seg{display:flex;gap:3px;background:#14171c;border:1px solid ${CFG.border};border-radius:8px;padding:3px;}
            #torn-dock-settings .seg button{appearance:none;border:0;background:transparent;color:#8b909b;
              font:600 11px/1 inherit;padding:7px 9px;border-radius:5px;cursor:pointer;transition:.12s;}
            #torn-dock-settings .seg button:hover{color:#eaeaea;}
            #torn-dock-settings .seg button[aria-pressed="true"]{background:#2b303a;color:${CFG.accent};}
            #torn-dock-settings[data-mode="top"] .row[data-edgeonly] .seg,
            #torn-dock-settings[data-mode="top"] .row[data-edgeonly] input{opacity:.4;pointer-events:none;}
            /* Grid columns only matter in the Grid layout; Max-per-column only in Column/Rail. Dim the rest. */
            #torn-dock-settings[data-mode="edge"]:not([data-variant="grid"]) .row[data-row="gridcols"] .seg{opacity:.4;pointer-events:none;}
            #torn-dock-settings[data-mode="edge"][data-variant="grid"] .row[data-row="maxrows"] .seg{opacity:.4;pointer-events:none;}
            #torn-dock-settings input[type=color]{width:40px;height:28px;padding:2px;border:1px solid ${CFG.border};
              border-radius:6px;background:#14171c;cursor:pointer;}
            #torn-dock-settings input[type=range]{width:150px;accent-color:${CFG.accent};cursor:pointer;}
            #torn-dock-settings .done{margin-top:12px;width:100%;appearance:none;border:1px solid ${CFG.border};
              background:linear-gradient(180deg,${CFG.fabTop},${CFG.fabBot});color:#eaeaea;font:700 13px/1 inherit;
              padding:11px;border-radius:9px;cursor:pointer;}
            #torn-dock-settings .done:hover{border-color:${CFG.accent};color:#fff;}

            @media (prefers-reduced-motion:reduce){#torn-dock *{transition:none !important;}}
          `;
          (document.head || document.documentElement).appendChild(s);
        }

        function buildSettings() {
          if (scrim) return;
          scrim = document.createElement('div');
          scrim.id = 'torn-dock-settings'; scrim.dataset.hbs = '1';

          const rows = [
            ['mountMobile', 'Mount', '', [['edge', 'Edge Tab'], ['top', 'Top Mount']], false],
            ['variant', 'Layout', '', [['column', 'Column'], ['grid', 'Grid'], ['rail', 'Rail']], true],
            ['edge', 'Edge', '', [['left', 'Left'], ['right', 'Right']], true],
            ['gridCols', 'Grid columns', '', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], true],
            ['maxRows', 'Max per column', '', [['0', 'Off'], ['4', '4'], ['6', '6'], ['8', '8'], ['10', '10']], true],
            ['ghosts', 'Off-page icons', '', [[true, 'Show'], [false, 'Hide']], false],
            ['startOpen', 'Start', '', [[false, 'Minimized'], [true, 'Open']], false],
          ];

          let html = '<div class="sheet" role="dialog" aria-label="Customize dock">' +
            '<h2>' + GLYPH_GEAR + 'Customize dock</h2>';
          for (const [key, label, sub, opts, edgeOnly] of rows) {
            const dataRow = { mountMobile: 'mount', gridCols: 'gridcols', maxRows: 'maxrows' }[key];
            const attrs = (edgeOnly ? ' data-edgeonly' : '') + (dataRow ? ' data-row="' + dataRow + '"' : '');
            html += '<div class="row"' + attrs + '>' +
              '<span class="name">' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
              '<div class="seg" data-opt="' + key + '">' +
              opts.map(([v, t]) => '<button type="button" data-val="' + v + '" aria-pressed="' +
                (String(S[key]) === String(v)) + '">' + t + '</button>').join('') +
              '</div></div>';
          }
          html += '<div class="row" data-edgeonly><span class="name">Vertical offset <small>side tab</small></span>' +
            '<input type="range" class="dock-offset" min="-300" max="300" value="' + (S.offsetV || 0) + '" aria-label="Vertical offset"></div>';
          html += '<div class="row"><span class="name">Background</span>' +
            '<input type="color" class="dock-bgcolor" value="' + S.bgColor + '" aria-label="Background colour"></div>';
          html += '<div class="row"><span class="name">Opacity <small>of background</small></span>' +
            '<input type="range" class="dock-bgopacity" min="0" max="100" value="' + Math.round(S.bgOpacity * 100) + '" aria-label="Background opacity"></div>';
          html += '<button class="done" type="button">Done</button></div>';
          scrim.innerHTML = html;
          document.body.appendChild(scrim);

          scrim.querySelector('.dock-bgcolor').addEventListener('input', (e) => {
            S.bgColor = e.target.value; saveSettings(); applyBackground();
          });
          scrim.querySelector('.dock-bgopacity').addEventListener('input', (e) => {
            S.bgOpacity = (+e.target.value) / 100; saveSettings(); applyBackground();
          });
          scrim.querySelector('.dock-offset').addEventListener('input', (e) => {
            S.offsetV = +e.target.value; saveSettings(); applyOffset();
          });

          scrim.addEventListener('click', (e) => {
            if (e.target === scrim || e.target.classList.contains('done')) { closeSettings(); return; }
            const b = e.target.closest('button[data-val]'); if (!b) return;
            const opt = b.parentElement.dataset.opt;
            let val = b.dataset.val;
            if (val === 'true') val = true; else if (val === 'false') val = false;
            [...b.parentElement.children].forEach((x) => x.setAttribute('aria-pressed', x === b));
            onSetting(opt, val);
          });
        }

        function openSettings() {
          scrim.dataset.mode = effMode();
          scrim.dataset.variant = S.variant;
          const mountRow = scrim.querySelector('[data-row="mount"]');
          if (mountRow) mountRow.style.display = isMobileNow() ? '' : 'none';
          scrim.classList.add('open');
        }
        function closeSettings() { scrim.classList.remove('open'); }

        function onSetting(opt, val) {
          S[opt] = val; saveSettings();
          if (opt === 'mountMobile') { applyMount(); applyLayout(); if (effMode() === 'top') setOpen(true); }
          else if (opt === 'edge') { applyMount(); applyLayout(); }
          else if (opt === 'variant') { applyLayout(); scrim.dataset.variant = S.variant; }
          else if (opt === 'gridCols' || opt === 'maxRows') { applyLayout(); }
          else if (opt === 'ghosts') { applyLayout(); applyGhosts(); }
          else if (opt === 'startOpen') { setOpen(val); }
        }

        function applyGhosts() {
          if (S.ghosts) renderGhosts();
          else strip.querySelectorAll('.torn-dock-ghost').forEach((g) => g.remove());
          updateVisibility();
        }

        function adopt(el) {
          if (!el || !D_ || el.classList.contains('torn-dock-ghost') || el.parentElement === strip) return;
          buildDock();
          if (el.dataset.tornDockBackup === undefined) el.dataset.tornDockBackup = el.style.cssText;
          el.classList.add('torn-dock-item');
          const key = getKey(el);
          insertByOrder(el);
          el.dataset.tornDockWired = '1';
          removeGhost(key);
          remember(el, key);
          updateVisibility();
        }

        function remember(el, key, tries = 0) {
          const label = labelOf(el), nlabel = normLabel(label);
          const reg = loadReg();
          for (const k of Object.keys(reg)) {
            if (k !== key && nlabel && normLabel(reg[k] && reg[k].label) === nlabel) delete reg[k];
          }
          const prev = reg[key] || {};
          const declaredIcon = el.dataset.dockIcon || null;
          const icon = declaredIcon || prev.icon || null;
          const ready = !!declaredIcon || iconReady(el);
          const snap = (!declaredIcon && iconReady(el)) ? snapshotVisual(el) : null;
          const html = (snap && snap.length <= CFG.maxSnapshotChars) ? snap : (prev.html || null);
          reg[key] = { label, url: location.href, icon, html, ts: Date.now() };
          saveReg(reg);
          removeGhostByLabel(nlabel, key);
          if (!ready && tries < CFG.snapshotRetries) {
            setTimeout(() => { if (el.isConnected && D_) remember(el, key, tries + 1); }, CFG.snapshotRetryMs * (tries + 1));
          }
        }

        function insertByOrder(el) {
          const order = loadOrder();
          const mine = order.indexOf(getKey(el));
          if (mine === -1) { strip.appendChild(el); return; }
          const after = [...strip.querySelectorAll('.torn-dock-item')].find((it) => {
            const i = order.indexOf(getKey(it));
            return i === -1 || i > mine;
          });
          strip.insertBefore(el, after || null);
        }

        function snapshotVisual(el) {
          try {
            const props = ['display','box-sizing','width','height','min-width','min-height','max-width','max-height',
              'padding','padding-top','padding-right','padding-bottom','padding-left','border','border-radius',
              'background-color','background-image','background-size','background-position','background-repeat',
              'color','font-family','font-size','font-weight','line-height','letter-spacing','text-align',
              'box-shadow','opacity','object-fit','fill','stroke','align-items','justify-content','flex-direction','gap'];
            const clone = el.cloneNode(true);
            const orig = [el, ...el.querySelectorAll('*')];
            const copy = [clone, ...clone.querySelectorAll('*')];
            const n = Math.min(orig.length, copy.length, 60);
            for (let i = 0; i < n; i++) {
              const cs = getComputedStyle(orig[i]);
              let css = '';
              for (const p of props) {
                let v = cs.getPropertyValue(p);
                if (!v) continue;
                if (p === 'display' && i === 0 && v === 'none') v = 'inline-flex';
                css += p + ':' + v + ';';
              }
              copy[i].setAttribute('style', css);
              copy[i].removeAttribute('id');
              copy[i].removeAttribute('class');
            }
            return clone.outerHTML;
          } catch { return null; }
        }

        function removeGhost(key) {
          strip.querySelectorAll('.torn-dock-ghost').forEach((g) => { if (getKey(g) === key) g.remove(); });
        }
        function removeGhostByLabel(nlabel, exceptKey) {
          if (!nlabel) return;
          strip.querySelectorAll('.torn-dock-ghost').forEach((g) => {
            if (getKey(g) !== exceptKey && normLabel(g.dataset.tornDockLabel) === nlabel) g.remove();
          });
        }
        function forgetGhost(key, node) {
          const reg = loadReg(); delete reg[key]; saveReg(reg);
          node.remove(); updateVisibility();
        }

        function makeGhost(key, entry) {
          let node, declared = false;
          if (entry.icon) {
            node = document.createElement('div');
            node.innerHTML = entry.icon;
            declared = true;
          } else if (entry.html) {
            const tmp = document.createElement('div');
            tmp.innerHTML = entry.html;
            node = tmp.firstElementChild;
          }
          if (!node) {
            node = document.createElement('div');
            node.textContent = (entry.label || '?').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?';
            node.style.cssText = 'display:flex;align-items:center;justify-content:center;width:44px;height:44px;' +
              'border:1px solid ' + CFG.border + ';border-radius:50%;font-size:13px;color:' + CFG.accent +
              ';background:linear-gradient(180deg,' + CFG.fabTop + ',' + CFG.fabBot + ');font-weight:800;';
          }
          node.removeAttribute('id');
          node.className = 'torn-dock-item torn-dock-ghost' + (declared ? ' torn-dock-declared' : '');
          node.dataset.tornDockKey = key;
          node.dataset.tornDockLabel = entry.label || '';
          node.setAttribute('title', (entry.label || 'script') + ' — open where it runs');
          node.addEventListener('click', () => { if (entry.url) location.href = entry.url; });
          node.addEventListener('contextmenu', (e) => { e.preventDefault(); forgetGhost(key, node); });
          return node;
        }

        function pruneRegistry() {
          if (!CFG.ghostTTLDays) return;
          const cutoff = Date.now() - CFG.ghostTTLDays * 86400000;
          const reg = loadReg();
          let changed = false;
          for (const key of Object.keys(reg)) {
            const ts = reg[key] && reg[key].ts;
            if (!ts || ts < cutoff) { delete reg[key]; changed = true; }
          }
          if (changed) saveReg(reg);
        }

        function renderGhosts() {
          pruneRegistry();
          if (!S.ghosts) { updateVisibility(); return; }
          const reg = loadReg();
          const liveItems = [...strip.querySelectorAll('.torn-dock-item:not(.torn-dock-ghost)')];
          const liveKeys = new Set(liveItems.map(getKey));
          const liveLabels = new Set(liveItems.map((el) => normLabel(labelOf(el))));
          const haveGhost = new Set([...strip.querySelectorAll('.torn-dock-ghost')].map(getKey));
          const seenLabels = new Set();
          for (const key of Object.keys(reg)) {
            const nlabel = normLabel(reg[key] && reg[key].label);
            if (liveKeys.has(key) || haveGhost.has(key)) continue;
            if (nlabel && (liveLabels.has(nlabel) || seenLabels.has(nlabel))) continue;
            insertByOrder(makeGhost(key, reg[key]));
            if (nlabel) seenLabels.add(nlabel);
          }
          updateVisibility();
        }

        let drag = null, longPressTimer = null;
        const clearLongPress = () => { if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; } };
        const removeDragListeners = () => {
          document.removeEventListener('pointermove', dragMove, true);
          document.removeEventListener('pointerup', dragEnd, true);
          document.removeEventListener('pointercancel', dragEnd, true);
        };

        function beginDrag(e) {
          const item = e.target.closest?.('.torn-dock-item');
          if (!item || item.parentElement !== strip) return;
          drag = { item, x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId };
          document.addEventListener('pointermove', dragMove, true);
          document.addEventListener('pointerup', dragEnd, true);
          document.addEventListener('pointercancel', dragEnd, true);

          clearLongPress();
          if (item.classList.contains('torn-dock-ghost') && e.pointerType !== 'mouse') {
            longPressTimer = setTimeout(() => {
              longPressTimer = null;
              if (!drag || drag.item !== item || drag.moved) return;
              suppressClick = true; setTimeout(() => { suppressClick = false; }, 500);
              removeDragListeners(); drag = null;
              item.classList.add('torn-dock-forgetting');
              setTimeout(() => forgetGhost(getKey(item), item), 130);
            }, CFG.longPressMs);
          }
        }
        function dragMove(e) {
          if (!drag || e.pointerId !== drag.pid) return;
          if (!drag.moved) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < CFG.dragThreshold) return;
            drag.moved = true;
            clearLongPress();
            try { strip.setPointerCapture?.(drag.pid); } catch (_) {}
            drag.item.classList.add('torn-dock-dragging');
          }
          e.preventDefault();
          e.stopPropagation();
          const t = itemUnderPoint(e.clientX, e.clientY, drag.item);
          if (t) {
            const r = t.getBoundingClientRect();
            const horiz = effMode() === 'top';
            const before = horiz ? (e.clientX < r.left + r.width / 2) : (e.clientY < r.top + r.height / 2);
            strip.insertBefore(drag.item, before ? t : t.nextSibling);
          }
        }
        function dragEnd(e) {
          clearLongPress();
          if (!drag || e.pointerId !== drag.pid) return;
          const { item, moved, pid } = drag;
          removeDragListeners();
          if (moved) {
            item.classList.remove('torn-dock-dragging');
            try { strip.releasePointerCapture?.(pid); } catch (_) {}
            e.stopPropagation();
            suppressClick = true;
            saveOrder();
          }
          drag = null;
        }
        function itemUnderPoint(x, y, self) {
          for (const el of document.elementsFromPoint(x, y)) {
            const it = el.closest?.('.torn-dock-item');
            if (it && it !== self && it.parentElement === strip) return it;
          }
          return null;
        }


        buildDock();
        const pending = new Set(); let scanTimer = null;
        const flushScan = () => { scanTimer = null; const items = [...pending]; pending.clear(); items.forEach(x => { if (x.isConnected) adopt(x); }); updateVisibility(); };
        const queue = node => {
            if (node.nodeType !== 1) return;
            if (node.id === 'torn-dock' && node.dataset.hbs !== '1') { dockStop(); dockConflictNote(); return; }
            if (node.id === 'torn-dock' || node.id === 'torn-dock-settings' || (node.closest && (node.closest('#torn-dock') || node.closest('#torn-dock-settings')))) return;
            if (node.matches && node.matches(LAUNCHER)) pending.add(node);
            if (node.querySelectorAll) node.querySelectorAll(LAUNCHER).forEach(x => pending.add(x));
        };
        const mo = new MutationObserver(muts => {
            for (const m of muts) { if (m.target && m.target.closest && (m.target.closest('#torn-dock[data-hbs="1"]') || m.target.closest('#torn-dock-settings'))) continue;
                for (const n of m.addedNodes) { queue(n); if (!D_) return; } }
            if (pending.size && !scanTimer) scanTimer = setTimeout(flushScan, CFG.scanDebounceMs);
        });
        Object.assign(D_, { dock, strip, scrim, mo, onResize });
        document.querySelectorAll(LAUNCHER).forEach(adopt);
        renderGhosts();
        mo.observe(document.body, { childList: true, subtree: true });
    }

    function ocAlKeys() {
        const M = typeof myOc !== 'undefined' ? myOc : null, as = M && M.assignment, cur = M && M.current;
        const join = !!(modOn('oc') && M && !cur), joinMine = !!(join && as && !as.joined && as.crime_id);
        const oc = modOn('oc') && cur && as && !as.joined && as.crime_id && String(as.crime_id) !== String(cur.crime_id || cur.id) ? String(as.crime_id) + ':' + String(as.position || '') : '';
        const ntf = me && me.leader && Array.isArray(notifyList) ? ntfTodo(notifyList).map(x => x.pid + ':' + (((x.crimes || [])[0] || {}).crime_id || 'inv')) : [];
        return { oc, ntf, join, joinMine };
    }
    let ocAlReadAt = 0;
    function ocIconAlert() {
        if (!me) return;
        if (modOn('oc') && !document.hidden && Date.now() - myOcAt > 600000 && Date.now() - ocAlReadAt > 600000) { ocAlReadAt = Date.now(); loadMyOc(false).then(() => { try { drawOcPin(); drawTabDots(); } catch (e) {   } }).catch(() => {}); }
        const k = ocAlKeys();
        if (!collapsed && tab === 'oc' && !showSettings) {
            if (store.get(K.ocAlAck, '') !== k.oc) store.set(K.ocAlAck, k.oc);
            const seen = store.get(K.ntfAlAck, []);
            if (k.ntf.some(x => !seen.includes(x)) || seen.length > 200) store.set(K.ntfAlAck, k.ntf.slice(0, 200));
        }
        const ack = store.get(K.ntfAlAck, []);
        const kind = k.join ? 'join' : k.oc && k.oc !== store.get(K.ocAlAck, '') ? 'oc' : k.ntf.some(x => !ack.includes(x)) ? 'ntf' : '';
        try { dockTabAlert(kind, kind === 'join' ? (k.joinMine ? 'Join your OC!' : 'Join an OC!') : kind === 'oc' ? 'New OC' : kind === 'ntf' ? 'Notify' : ''); } catch (e) {   }
        let lab = launcher.querySelector('.hbs-loc');
        launcher.classList.toggle('hbs-l-oc', kind === 'oc' || kind === 'ntf');
        launcher.classList.toggle('hbs-l-join', kind === 'join');
        if (!kind) { if (lab) lab.remove(); return; }
        if (kind === 'join') {
            const txt = k.joinMine ? 'Join your OC!' : 'Join an OC!';
            if (!lab) { lab = el('span', 'hbs-loc'); launcher.appendChild(lab); }
            if (lab.textContent !== txt) lab.textContent = txt;
            const side = ocAlSide(); if (!lab.classList.contains(side)) lab.className = 'hbs-loc ' + side;
            if (Date.now() - num(store.get(K.ocJoinToast, 0)) > 6 * 3600e3) { store.set(K.ocJoinToast, Date.now()); toast("You're not in an Organized Crime - join one now!", true); }
            return;
        }
        const txt = kind === 'oc' ? 'New OC' : 'Notify';
        if (!lab) { lab = el('span', 'hbs-loc'); launcher.appendChild(lab); }
        if (lab.textContent !== txt) lab.textContent = txt;
        const side = ocAlSide(); if (!lab.classList.contains(side)) lab.className = 'hbs-loc ' + side;
        const tk = kind === 'oc' ? 'oc:' + k.oc : 'ntf:' + k.ntf.filter(x => !ack.includes(x)).sort().join(',');
        if (store.get(K.ocAlToast, '') !== tk) { store.set(K.ocAlToast, tk); toast(kind === 'oc' ? 'New Organized Crime Assignment!' : 'New Notification Pending.', true); }
    }
    function dockTabAlert(kind, txt) {
        kind = null;
        const d = launcher.closest('#torn-dock');
        document.querySelectorAll('#torn-dock .hbs-dtl').forEach(n => { if (!d || !d.contains(n) || !kind) n.remove(); });
        document.querySelectorAll('#torn-dock.hbs-d-al').forEach(x => { if (x !== d || !kind) x.classList.remove('hbs-d-al', 'hbs-d-join'); });
        if (!d || !kind) return;
        d.classList.add('hbs-d-al'); d.classList.toggle('hbs-d-join', kind === 'join');
        const side = d.classList.contains('torn-dock--right') ? 'l' : d.classList.contains('torn-dock--top') ? 'b' : 'r';
        [d.querySelector('.torn-dock-tab'), d.querySelector('.torn-dock-pill')].forEach(h => { if (!h) return;
            let n = h.querySelector('.hbs-dtl'); if (!n) { n = el('span', 'hbs-dtl'); h.appendChild(n); }
            if (n.textContent !== txt) n.textContent = txt; const c = 'hbs-dtl ' + side; if (n.className !== c) n.className = c; });
    }
    function ocAlSide() {
        const vw = window.innerWidth, vh = window.innerHeight, d = launcher.closest('#torn-dock');
        if (d) { const r = d.getBoundingClientRect();
            if (r.height > r.width * 1.2) return r.left + r.width / 2 > vw / 2 ? 'l' : 'r';
            return r.top + r.height / 2 > vh / 2 ? 't' : 'b'; }
        const r = launcher.getBoundingClientRect();
        return r.left + r.width / 2 > vw / 2 ? 'l' : 'r';
    }
    const chainAlive = () => { const c = cwChain(); return c.current > 0 && !!cw.state && num(c.expires_at) - cwNow() > (cwVerifyAt ? 0 : -3000); };
    const alLog = [];
    function alNote(m, result) {
        alLog.push({ at: Date.now(), t: m.t, kind: m.kind || m.t, stage: num(m.stage), chain: num(m.chain), sec: num(m.seconds), result });
        if (alLog.length > 30) alLog.shift();
        if (alOpen && tab === 'chain' && !cwBusy()) render(true);
    }
    const leftS = () => { const c = cwChain(); return c.current > 0 ? (num(c.expires_at) - cwNow()) / 1000 : null; };
    const topAlertS = () => num(((cw.state || {}).config || {}).topAlertSeconds) || 90;
    function alEngage(kind, level, urgent, info) {
        const C = alCfg(), A = C.k[kind]; if (!A || !A.on) return;
        if (alLoop && level < alLevel) return;
        if (alLoop && level === alLevel && alKind === kind) return;
        alStopAll(); alLevel = level; alKind = kind;
        const ring = () => {
            if (level && !chainAlive()) { alStopAll(); return; }
            if (level && alNotQueued()) { alStopAll(); return; }
            alSound(A.tone, urgent);
            if (A.vibrate) buzz(urgent ? [200, 100, 200, 100, 200] : [180, 90, 180]);
        };
        ring();
        alFlashLvl = level; alFlashUntil = Date.now() + (A.repeat > 0 && level ? 120000 : 10000);
        if (launcher) { launcher.classList.add('hbs-l-flash'); launcher.classList.toggle('hbs-l-panic', level >= 4); }
        try { if (cvGet().on) { cvSig = ''; cvDraw(); } } catch (e) {   }
        if (A.repeat > 0 && level) { alLoop = setInterval(ring, A.repeat * 1000); alStop = setTimeout(alStopAll, 120000); }
        else alLevel = 0;
        if (A.flash) { flashPanel(); flashTitle(level >= 4 ? '🚨 PANIC!' : kind === 'up' ? "⚔ YOU'RE UP!" : level ? '🚨 CHAIN LOW!' : '🔔 ' + alText(kind, info).slice(0, 30), 10000); }
        toast(alText(kind, info), level >= 2 || kind === 'up');
        notifyOut(kind, info, urgent);
    }
    function cwHubAlert(m) {
        const kind = m.kind, stage = num(m.stage);
        if (kind === 'test') { const A = alCfg().k.a1; alSound(A.tone, false); if (A.vibrate) buzz([180, 90, 180]); flashPanel(); toast(alText('test', m), true); notifyOut('test', m, false); return; }
        if (kind !== 'test' && !isAlertTab()) { alNote(m, 'not sounded - another Torn tab is the alert tab'); return; }
        if ((kind === 'timer' || kind === 'up') && alNotQueued()) { alNote(m, "not sounded - you're not in the queue"); return; }
        if (kind === 'shift_start') { alEngage('shift', 0, false, { text: m.text }); alNote(m, 'sounded'); return; }
        if (kind === 'up') { const rem = leftS();
            if (rem != null && rem > topAlertS()) { alUpHeld = m; alNote(m, `held until ${mSec(topAlertS())} left`); return; }
            alUpHeld = null; alEngage('up', 1, false, m); alNote(m, 'sounded'); return; }
        if (kind !== 'timer') { alNote(m, 'ignored (unknown kind)'); return; }
        if (num(m.chain) && cwChain().current > num(m.chain)) { alNote(m, `not sounded - chain already at ${cwChain().current}`); return; }
        if (!chainAlive()) { alNote(m, 'not sounded - the chain timer has run out'); return; }
        cw.state = cw.state || {};
        const stages = [num((cw.state.config || {}).topAlertSeconds), num((cw.state.config || {}).restAlertSeconds), num((cw.state.config || {}).thirdAlertSeconds)].filter(x => x > 0).length || 3;
        const final = stage >= 3 || m.most_urgent || stage >= stages;
        const paused = (cw.state.alerts_paused && num(cw.state.alerts_paused.until) > cwNow()) || (cw.state.queue || []).some(q => num(q.hitting_until) > cwNow());
        if (!final && paused) { alNote(m, "not sounded - someone's hitting"); return; }
        const ak = final ? 'a3' : stage >= 2 ? 'a2' : 'a1';
        alNote(m, alCfg().k[ak].on ? (alLoop && alLevel > (final ? 3 : stage >= 2 ? 2 : 1) ? 'not sounded - a more urgent alert is sounding' : 'sounded') : 'off in your alert settings');
        alEngage(ak, final ? 3 : stage >= 2 ? 2 : 1, final, m);
    }
    let alUpHeld = null;
    setInterval(() => {
        if (!alUpHeld) return;
        const S = cw.state || {}, up = num((S.turn || {}).up);
        if (!chainAlive() || (up && up !== me.id)) { alUpHeld = null; return; }
        const rem = leftS(); if (rem == null || rem > topAlertS()) return;
        const m = alUpHeld; alUpHeld = null;
        if (isAlertTab()) { alEngage('up', 1, false, m); alNote(m, 'sounded (held "You\'re up")'); }
    }, 1000);
    let panicLap = { chain: -1, s1: false, s2: false };
    function cwHubPanic(m) {
        if (!isAlertTab()) { alNote(m, 'not sounded - another Torn tab is the alert tab'); return; }
        if (alNotQueued()) { alNote(m, "not sounded - you're not in the queue"); return; }
        const count = num(m.chain) || cwChain().current;
        if (cwChain().current > count) { alNote(m, `not sounded - chain already at ${cwChain().current}`); return; }
        if (!chainAlive()) { alNote(m, 'not sounded - the chain timer has run out'); return; }
        if (panicLap.chain !== count) panicLap = { chain: count, s1: false, s2: false };
        const first = num(m.seconds) > 15; if (first ? panicLap.s1 : panicLap.s2) { alNote(m, 'duplicate'); return; } if (first) panicLap.s1 = true; else panicLap.s2 = true;
        alNote(m, alCfg().k.panic.on ? 'sounded' + (alCfg().panicMode ? ' + Panic Mode target' : '') : 'off in your alert settings');
        alEngage('panic', 4, true, { seconds: m.seconds, chain: count });
        if (alCfg().panicMode) openPanicTarget();
    }
    const panicId = () => 1000000 + Math.floor(Math.random() * 2400001);
    async function openPanicTarget() {
        let id = null;
        for (let i = 0; i < 10 && !id && getKey(); i++) {
            const x = panicId();
            try {
                // [HB Suite] Torn API — Panic Mode: one random player's profile (alive, level 1-3, inactive 60+ days, not us)
                const d = await tornGet(`https://api.torn.com/user/${x}?selections=profile`);
                const ok = d && d.status && d.status.state === 'Okay', lvl = num(d && d.level) || 999, la = num(d && d.last_action && d.last_action.timestamp);
                if (ok && lvl >= 1 && lvl <= 3 && la && Date.now() / 1000 - la > 60 * 86400 && !(d.faction && num(d.faction.faction_id) === FACTION_ID)) id = x;
            } catch (e) {   }
        }
        openAttack(id || panicId());
    }
    function openAttack(id) {
        const url = `https://www.torn.com/page.php?sid=attack&user2ID=${id}`;
        try { if (typeof GM_openInTab === 'function') { GM_openInTab(url, { active: true, insert: true, setParent: true }); return; } } catch (e) {   }
        try { if (window.open(url, '_blank')) return; } catch (e) {   }
        location.assign(url);
    }
    const WAR_TARGET_FF_MAX = 2.0, WAR_TARGET_POOL = 5;
    async function warTarget() {
        const W = warNow(); if (!W || W.kind !== 'ongoing') return { why: 'no war on' };
        if (!ffKey()) return { why: 'no FFScouter key in ⚙' };
        const fid = num(W.opponent_id);
        if (wt.fid !== fid) { wt.fid = fid; wt.mem = null; wt.memAt = 0; }
        if (!wt.mem || Date.now() - wt.memAt > 30000) {
            let r = null;
            // [HB Suite] Hub API — op "war_feed" get: the enemy faction list other Suites already read (no Torn call)
            try { r = await hub('war_feed', { do: 'get', fid }); } catch (e) { r = null; }
            if (r && r.members && !r.read) wt.mem = r.members;
            else {
                // [HB Suite] Torn API — Chain Watch 🎯 Target in a war: the enemy faction's members + status (your key; only
                const d = await tornGet(`https://api.torn.com/faction/${fid}?selections=basic`);
                wt.mem = Object.entries((d && d.members) || {}).map(([pid, m]) => ({ pid: num(pid), name: m.name || '#' + pid, level: num(m.level),
                    state: String((m.status || {}).state || ''), until: num((m.status || {}).until), la: String((m.last_action || {}).status || ''), lt: num((m.last_action || {}).timestamp) }));
                // [HB Suite] Hub API — op "war_feed" put: that list, for every other Suite (names, levels, status - no key)
                if (r && r.read && wt.mem.length) hub('war_feed', { do: 'put', fid, members: wt.mem }).catch(() => {});
            }
            wt.memAt = Date.now();
        }
        if (!wt.mem || !wt.mem.length) return { why: 'the enemy list is empty' };
        let C = store.get(K.warFF, null) || {};
        const wst = num(W.start);
        if (num(C.fid) !== fid || num(C.war) !== wst || wt.mem.some(x => !(C.m || {})[x.pid])) { await warFF(); C = store.get(K.warFF, null) || {}; }
        const F = (num(C.fid) === fid && C.m) || {};
        const ok = wt.mem.filter(x => x.state === 'Okay').map(x => Object.assign({}, x, { ff: F[x.pid] && F[x.pid].ff != null ? Number(F[x.pid].ff) : null }))
            .filter(x => x.ff != null && x.ff <= WAR_TARGET_FF_MAX).sort((a, b) => a.ff - b.ff).slice(0, WAR_TARGET_POOL);
        if (!ok.length) return { why: wt.ffErr || `nobody available at FF ${WAR_TARGET_FF_MAX.toFixed(1)} or lower` };
        return ok[Math.floor(Math.random() * ok.length)];
    }
    let alLastCount = null;
    function alWatch() { const c = cwChain().current; if (alLastCount != null && c !== alLastCount) { alStopAll(); panicLap = { chain: -1, s1: false, s2: false }; } alLastCount = c; }

    let wakeLock = null;
    function wakeSync() {
        try {
            const want = cw.queued && alCfg().wake && !document.hidden && 'wakeLock' in navigator;
            if (want && !wakeLock) navigator.wakeLock.request('screen').then(w => { wakeLock = w; w.addEventListener('release', () => { wakeLock = null; }); }).catch(() => { wakeLock = null; });
            else if (!want && wakeLock) { wakeLock.release(); wakeLock = null; }
        } catch (e) { wakeLock = null; }
    }
    setInterval(wakeSync, 5000); document.addEventListener('visibilitychange', wakeSync);

    let alOpen = false;
    function alertsCfgHtml() {
        if (!alOpen) return '';
        const C = alCfg(), sel = (attr, opts, v) => `<select class="hbs-input" ${attr}>${opts.map(([o, l]) => `<option value="${o}"${String(o) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
        const perm = typeof Notification === 'undefined' ? 'n/a' : Notification.permission;
        return `<div class="hbs-card hbs-alcfg">
            <div class="hbs-sub"><b>Every alert</b> - turn it on / off, pick its tone (▶ to hear it) and how often it repeats while it stands. Stored on this device.</div>
            ${AL_KINDS.map(([k, label]) => { const A = C.k[k];
                return `<div class="hbs-alrow"><label class="hbs-ck"><input type="checkbox" data-al="${k}.on"${A.on ? ' checked' : ''}> <b>${label}</b></label>
                    <div class="hbs-row">${sel(`data-al="${k}.tone"`, AL_TONES, A.tone)}<button type="button" class="hbs-btn hbs-ghost hbs-mini" data-alplay="${k}">▶</button>
                    ${k === 'shift' || k === 'retal' ? '' : sel(`data-al="${k}.repeat"`, AL_REPEAT, A.repeat)}</div>
                    <div class="hbs-row"><label class="hbs-ck"><input type="checkbox" data-al="${k}.vibrate"${A.vibrate ? ' checked' : ''}> Vibrate</label>
                    <label class="hbs-ck"><input type="checkbox" data-al="${k}.flash"${A.flash ? ' checked' : ''}> Flash</label></div></div>`; }).join('')}
            <div class="hbs-sec">This device</div>
            <div class="hbs-row"><span class="hbs-hint">Volume</span><input type="range" min="0" max="100" step="5" data-alg="vol" value="${C.vol}"><span class="hbs-hint" data-alvol>${C.vol}%</span></div>
            <label class="hbs-ck"><input type="checkbox" data-alg="desktop"${C.desktop ? ' checked' : ''}> Desktop notification (when Torn is in the background)${perm === 'denied' ? ' - blocked in the browser' : ''}</label>
            ${isPDA() ? `<label class="hbs-ck"><input type="checkbox" data-alg="pdaNotif"${C.pdaNotif ? ' checked' : ''}> TornPDA notification</label>
            <label class="hbs-ck"><input type="checkbox" data-alg="pdaAlarm"${C.pdaAlarm ? ' checked' : ''}> TornPDA alarm (final alert + Panic)</label>` : ''}
            <label class="hbs-ck"><input type="checkbox" data-alg="wake"${C.wake ? ' checked' : ''}> Keep the screen awake while queued</label>
            <label class="hbs-ck"><input type="checkbox" data-alg="panicMode"${C.panicMode ? ' checked' : ''}> 🚨 Panic Mode - at Panic, open a weak target's attack page</label>
            <div class="hbs-actions"><button type="button" class="hbs-btn" data-cw="test">🔔 Test my alerts</button><button type="button" class="hbs-btn hbs-ghost" data-nttest title="Only on this device - nothing is sent">🧪 Test notifications</button>
                <button type="button" class="hbs-btn hbs-ghost" data-alpanictest>🚨 Test Panic Mode</button><button type="button" class="hbs-btn hbs-ghost" data-alreset>Reset alerts</button></div>
            ${alCheckHtml()}</div>`;
    }
    const tAgo = ms => { const s = Math.round((Date.now() - ms) / 1000); return s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + 'm ago' : Math.floor(s / 3600) + 'h ago'; };
    const alLabel = x => x.kind === 'panic' || x.t === 'panic' ? `Panic ${mSec(x.sec || (x.stage === 2 ? 15 : 30))}` : x.kind === 'timer' ? `Alert ${x.stage}` : x.kind === 'up' ? "You're up" : x.kind;
    function alCheckHtml() {
        const D = cw.diag, lead = !!((cw.state || {}).me || {}).is_leader;
        let out = `<div class="hbs-sec">🔍 Alert check</div>
            <div class="hbs-hint">Connection: <b>${cw.ws && cw.ws.readyState === 1 ? 'live socket' : cw.syncT ? 'polling (no socket)' : 'not connected'}</b> · ${cw.queued ? 'in the queue' : 'not queued'} · this tab ${isAlertTab() ? '<b>is</b>' : 'is <b>not</b>'} the alert tab</div>
            <div class="hbs-sub"><b>Received on this device</b> (since this page loaded)</div>`
            + (alLog.length ? `<div class="hbs-allog">${alLog.slice().reverse().map(x => `<div><span>${tAgo(x.at)}</span><b>${esc(alLabel(x))}</b> #${int(x.chain)}<em>${esc(x.result)}</em></div>`).join('')}</div>`
                : '<div class="hbs-hint">Nothing yet - no chain alerts have reached this page.</div>');
        if (lead) {
            out += `<div class="hbs-actions"><button type="button" class="hbs-btn hbs-ghost" data-aldiag>${D ? '↻ Ask the Hub again' : 'Ask the Hub what it sent'}</button></div>`;
            if (D) out += `<div class="hbs-sub"><b>The Hub</b> (${tAgo(cwLocal(D.now))}): ${esc(D.why)}</div>
                <div class="hbs-hint">Chain ${int(D.chain)}${D.left != null ? ` · ${mSec(D.left)} left` : ''}${D.src ? ` (from ${esc(D.src)})` : ''} · alerts at ${esc((D.stages || []).map(mSec).join(' / '))} · min chain ${int(D.min_chain)} · ${int(D.sockets)} live + ${int(D.sync_devices)} polling</div>
                <div class="hbs-hint${D.api_err ? ' hbs-bad' : ''}">Torn API (Hub's own read${D.api_read_at ? ', ' + tAgo(cwLocal(D.api_read_at)) : ''}): ${D.api_err ? '⚠ failed - ' + esc(D.api_err)
                    : D.api ? `chain ${int(D.api.cur)}${D.api.cur > 0 ? ' · ' + mSec(D.api.left) + ' left' : ''}` : 'no answer yet'}${D.api_low ? ` · ⚠ ${int(D.api_low)} lower-than-known answer${D.api_low === 1 ? '' : 's'} ignored` : ''}${D.page_at ? ' · last page reading ' + tAgo(cwLocal(D.page_at)) : ''}</div>
                ${(D.queue || []).length ? `<div class="hbs-allog">${D.queue.map(q => `<div><b>${esc(q.name)}</b><em>${q.via === 'ws' ? 'live' : q.via === 'sync' ? 'polling' : '⚠ not connected'}${q.can_hit ? '' : ' · can\'t attack'}${q.away ? ' · away' : ''}${q.presence !== 'active' ? ' · ' + esc(q.presence) : ''}</em></div>`).join('')}</div>` : ''}
                <div class="hbs-sub"><b>Sent by the Hub</b> (last ${(D.log || []).length})</div>
                ${(D.log || []).length ? `<div class="hbs-allog">${D.log.slice().reverse().map(x => `<div><span>${tAgo(cwLocal(x.at))}</span><b>${esc(alLabel(x))}</b> #${int(x.chain)}${x.left != null ? ` · ${x.left}s` : ''}<em>→ ${x.to.map(t => esc(t.name || '#' + t.pid) + (t.via === 'ws' ? '' : t.via === 'held' ? ' (poll)' : ' ⚠')).join(', ') || 'nobody'}</em></div>`).join('')}</div>`
                    : '<div class="hbs-hint">The Hub hasn\'t sent any alerts since it last restarted.</div>'}`;
        }
        return out;
    }
    function alertsCfgBind() {
        const dg = bodyEl.querySelector('[data-aldiag]'); if (dg) dg.addEventListener('click', () => { cwSend({ t: 'diag' }); toast('Asking the Hub…'); });
        const t = bodyEl.querySelector('[data-alopen]'); if (t) t.addEventListener('click', () => { alOpen = !alOpen; render(true); });
        bodyEl.querySelectorAll('[data-al]').forEach(i => i.addEventListener('change', () => {
            const [k, f] = i.dataset.al.split('.'), C = alCfg();
            C.k[k][f] = i.type === 'checkbox' ? i.checked : f === 'repeat' ? Number(i.value) : i.value; alSave(C);
            if (f === 'tone') alSound(i.value, k === 'panic' || k === 'a3');
        }));
        bodyEl.querySelectorAll('[data-alplay]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.alplay; alSound(alCfg().k[k].tone, k === 'panic' || k === 'a3'); }));
        bodyEl.querySelectorAll('[data-alg]').forEach(i => i.addEventListener(i.type === 'range' ? 'input' : 'change', () => {
            const C = alCfg(), k = i.dataset.alg; C[k] = i.type === 'checkbox' ? i.checked : Number(i.value); alSave(C);
            if (k === 'vol') { const v = bodyEl.querySelector('[data-alvol]'); if (v) v.textContent = i.value + '%'; }
            if (k === 'desktop' && i.checked && typeof Notification !== 'undefined' && Notification.permission !== 'granted')
                Notification.requestPermission().then(p => { if (p !== 'granted') { const c2 = alCfg(); c2.desktop = false; alSave(c2); i.checked = false; } });
            if (k === 'wake') wakeSync();
        }));
        const vr = bodyEl.querySelector('[data-alg="vol"]'); if (vr) vr.addEventListener('change', () => alSound(alCfg().k.a1.tone, false));
        const pt = bodyEl.querySelector('[data-alpanictest]'); if (pt) pt.addEventListener('click', () => {
            const A = alCfg().k.panic; alSound(A.tone, true); if (A.vibrate) buzz([200, 100, 200, 100, 200]);
            if (A.flash) { flashPanel(); flashTitle('🚨 PANIC TEST', 5000); }
            toast('🚨 Panic test - opening a target…', true); notifyOut('test', { text: '🚨 Panic Mode test' }, true);
            pt.disabled = true; openPanicTarget().finally(() => { pt.disabled = false; });
        });
        const rs = bodyEl.querySelector('[data-alreset]'); if (rs) rs.addEventListener('click', () => { if (confirm('Put every alert back to the defaults?')) { alSave(AL_DEF()); render(true); } });
    }


    const CV_DEF = { on: false, size: 'l', side: 'right', y: 140, open: true };
    const cvGet = () => Object.assign({}, CV_DEF, store.get(K.cwCompact, {}) || {});
    function cvSet(p) { store.set(K.cwCompact, Object.assign(cvGet(), p)); cvSig = ''; cvDraw(); }
    let cvEl = null, cvSig = '', cvLeaveAsk = 0;
    const cvShown = () => { const C = cvGet(); return !!(C.on && collapsed && me && modOn('chain')); };
    function cvEnsure() {
        if (cvEl) return;
        cvEl = el('div'); cvEl.id = 'hbs-compact'; cvEl.style.touchAction = 'none';
        document.body.appendChild(cvEl);
        let d = null;
        cvEl.addEventListener('pointerdown', e => { if (e.button) return; d = { y: e.clientY, top: cvEl.getBoundingClientRect().top, moved: false, id: e.pointerId, t: e.target };
            try { cvEl.setPointerCapture(e.pointerId); } catch (x) {   } });
        cvEl.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; const dy = e.clientY - d.y;
            if (!d.moved && Math.abs(dy) < DRAG_THRESHOLD) return; d.moved = true; e.preventDefault();
            cvEl.style.top = cvClampY(d.top + dy) + 'px'; });
        const up = e => { if (!d || e.pointerId !== d.id) return; const was = d; d = null;
            try { cvEl.releasePointerCapture(e.pointerId); } catch (x) {   }
            if (was.moved) { store.set(K.cwCompact, Object.assign(cvGet(), { y: Math.round(cvEl.getBoundingClientRect().top) })); return; }
            const b = was.t && was.t.closest ? was.t.closest('[data-cv]') : null, a = b ? b.dataset.cv : '';
            if (a === 'target' || a === 'away') { cwAction(a).then(() => { cvSig = ''; cvDraw(); }, () => {}); cvSig = ''; setTimeout(cvDraw, 60); return; }
            if (a === 'leave') { cvLeaveAsk = Date.now() + 5000; cvSig = ''; cvDraw(); return; }
            if (a === 'leaveno') { cvLeaveAsk = 0; cvSig = ''; cvDraw(); return; }
            if (a === 'leaveyes') { cvLeaveAsk = 0; cwAction('leave').then(() => { cvSig = ''; cvDraw(); }, () => {}); cvSig = ''; setTimeout(cvDraw, 60); return; }
            if (a === 'dump' || a === 'dmstart' || a === 'dmx') { dmDo(a === 'dump' ? 'toggle' : a === 'dmstart' ? 'start' : 'cancel'); cvSig = ''; cvDraw(); cwShow(); return; }
            if (a !== 'hit' && a !== 'join') { setCollapsed(false); tab = 'chain'; store.set(K.tab, tab); render(); cvDraw(); return; }
            if (a === 'hit' || a === 'join') { cwAction(a === 'hit' ? 'hitting' : 'join').then(() => { cvSig = ''; cvDraw(); }, () => {}); cvSig = ''; setTimeout(cvDraw, 60); return; }
            };
        cvEl.addEventListener('pointerup', up); cvEl.addEventListener('pointercancel', () => { d = null; });
        window.addEventListener('resize', () => { if (cvEl && cvShown()) cvEl.style.top = cvClampY(cvGet().y) + 'px'; });
    }
    const cvClampY = y => Math.max(6, Math.min(Math.max(6, window.innerHeight - (cvEl ? cvEl.offsetHeight : 60) - 6), num(y)));
    function cvDraw() {
        const show = cvShown();
        if (launcher) launcher.classList.toggle('hbs-cvhide', show && !launcher.closest('#torn-dock'));
        if (!show) { if (cvEl) cvEl.style.display = 'none'; cvSig = ''; return; }
        cvEnsure();
        const C = cvGet(), S = cw.state || {}, c = cwChain(), live = c.current > 0 && num(c.expires_at) > 0;
        const left = live ? Math.max(0, Math.floor((num(c.expires_at) - cwNow()) / 1000)) : 0;
        const txt = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
        const t = S.turn || {}, upMe = cw.queued && num(t.up) === me.id, bkMe = cw.queued && !upMe && num(t.backup) === me.id;
        const hitU = hittingUntil(), flash = Date.now() < alFlashUntil;
        const tcls = !live ? 'dim' : left <= 30 ? 'red' : left <= topAlertS() ? 'amber' : '';
        const posS = cw.queued ? '#' + (cw.queuePos || '?') : '–';
        const posL = !cw.queued ? 'Not queued' : upMe ? "You're up" : `You're #${cw.queuePos || '?'}${bkMe ? ' · backup' : ''}`;
        const btn = !cw.queued ? `<button type="button" class="b" data-cv="join">Join queue</button>`
            : `<button type="button" class="b${hitU ? ' on' : ''}" data-cv="hit">${hitU ? '✋ Hitting' : "⚔ I'm hitting"}</button>`;
        const size = C.size === 't' && flash ? 'l' : C.size, open = size !== 't';
        if (!cw.queued || Date.now() > cvLeaveAsk) cvLeaveAsk = 0;
        const mineQ = (S.queue || []).find(x => num(x.pid) === me.id) || {}, dmOn = !!dmCfg().dumpOn, dMe = dmOn ? dmMine() : null;
        const dmLit = !!((dMe && dMe.st === 'on') || dm.offer || dm.asking);
        const qb = (a, ic, l, cls) => `<button type="button" class="q${cls ? ' ' + cls : ''}" data-cv="${a}"><i>${ic}</i>${l}</button>`;
        const qbtns = !cw.queued ? ''
            : cvLeaveAsk ? `<div class="cq">Leave the queue?</div><button type="button" class="b red" data-cv="leaveyes">Yes, leave</button>
                <button type="button" class="b gh" data-cv="leaveno">Cancel</button><div class="cs">Cancels itself after 5 s</div>`
            : dmOn && dm.offer ? `<div class="cq">Dump ${int(dm.offer.allow)} hit${num(dm.offer.allow) === 1 ? '' : 's'}</div><div class="cs">stop at ${int(dm.offer.stop_at)}</div>
                <div class="cg">${qb('dmstart', '▶', 'Start')}${qb('dmx', '✕', 'Cancel')}</div>`
            : dmOn && dm.asking ? `<div class="cs">💩 Asking the Hub…</div>`
            : `<div class="cg">${qb('target', '🎯', 'Target')}${mineQ.away ? qb('away', '↩', 'Back', 'on') : qb('away', '⏸', 'Away')}`
                + (dmOn ? qb('dump', '💩', dMe && dMe.st === 'on' ? 'Stop' : 'Dump', 'dm' + (dmLit ? ' on' : '')) : '') + qb('leave', '⎋', 'Leave', 'lv') + `</div>`
                + (dmOn && dm.msg ? `<div class="cs">💩 ${esc(dm.msg)}</div>` : '');
        const sig = [size, C.side, txt, tcls, posL, !!hitU, live ? c.current : 0, flash, upMe, bkMe, qbtns].join('|');
        cvEl.style.display = '';
        cvEl.className = `cv-${open ? size : 'l'} cv-${C.side}${open ? ' open' : ''}${upMe ? ' up' : bkMe ? ' bk' : ''}${flash ? ' flash' : ''}${flash && alFlashLvl >= 4 ? ' panic' : ''}`;
        if (sig === cvSig) return;
        cvSig = sig;
        cvEl.title = 'Open Chain Watch';
        cvEl.innerHTML = !open
            ? `<div class="t ${tcls}">${txt}</div><div class="p">${posS}</div>`
            : size === 'l'
                ? `<div class="s">${live ? 'Chain ' + int(c.current) : 'No live chain'}</div>
                   <div class="t ${tcls}">${txt}</div><div class="pl"><span>${posL}</span></div>${btn}${qbtns}`
                : `<div class="r"><span class="t ${tcls}">${txt}</span><span class="pl"><span>${posS}</span></span></div>${btn}${qbtns}`;
        cvEl.style.top = cvClampY(C.y) + 'px';
    }
    setInterval(() => { if (cvGet().on || cvEl) cvDraw(); }, 1000);
    let cvOptOpen = false;
    function cvChainHtml() {
        const C = cvGet();
        const pick = (k, opts) => `<span class="hbs-chips" data-cvset="${k}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(C[k]) === v ? 'hbs-on' : ''}">${l}</button>`).join('')}</span>`;
        return `<button type="button" class="hbs-btn hbs-cvbtn${cvOptOpen ? ' open' : ''}" data-cvopt>⛶ Compact Chain Watch ${cvOptOpen ? '▾' : '▸'}</button>`
            + (cvOptOpen ? `<div class="hbs-cvbox"><div class="hbs-sub">A small tab on the edge of the screen with the chain timer, your position, I'm hitting and (in the queue) Target / Away / Dump / Leave - shown while the Suite is minimized. Tap it to open Chain Watch, drag it up or down.</div>
                <div class="hbs-cfgrow"><span><b>View</b></span>${pick('size', [['l', 'Original'], ['s', 'Smaller'], ['t', 'Timer only']])}</div>
                <div class="hbs-cfgrow"><span><b>Side</b></span>${pick('side', [['left', 'Left'], ['right', 'Right']])}</div>
                <div class="hbs-actions"><button type="button" class="hbs-btn" data-cvgo>${C.on ? 'Minimize to compact now' : 'Turn on and minimize'}</button>
                    ${C.on ? '<button type="button" class="hbs-btn hbs-ghost" data-cvoff>Turn off</button>' : ''}</div>
                <div class="hbs-hint">${C.on ? 'On - minimizing the Suite shows the compact tab instead of the round icon.' : 'Off - minimizing the Suite shows the round icon.'}</div></div>` : '');
    }
    function cvChainBind() {
        const o = bodyEl.querySelector('[data-cvopt]'); if (o) o.addEventListener('click', () => { cvOptOpen = !cvOptOpen; render(true); });
        bodyEl.querySelectorAll('[data-cvset]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return;
            cvSet({ [g.dataset.cvset]: b.dataset.v }); render(true); }));
        const go = bodyEl.querySelector('[data-cvgo]'); if (go) go.addEventListener('click', () => { cvSet({ on: true, open: true }); setCollapsed(true); cvDraw(); });
        const off = bodyEl.querySelector('[data-cvoff]'); if (off) off.addEventListener('click', () => { cvSet({ on: false }); render(true); });
    }

    const dm = { offer: null, asking: false, msg: '', stop: null, uncovered: false, warnUntil: 0 };
    const dmGet = () => store.get(K.cwDump, null) || {};
    const dmSet = p => store.set(K.cwDump, Object.assign(dmGet(), p));
    const dmCfg = () => (cw.state && cw.state.config) || {};
    const dmMine = () => { const r = me && ((cw.state || {}).queue || []).find(x => num(x.pid) === me.id); return (r && r.dump) || null; };
    const dmOnAttack = () => /[?&]sid=attack\b/.test(location.search) || /loader\.php/.test(location.pathname) && /sid=attack/.test(location.href);
    function dmBtnHtml() {
        if (!cw.queued || !dmCfg().dumpOn) return '';
        const d = dmMine(), lit = (d && d.st === 'on') || dm.offer || dm.asking;
        return `<button type="button" class="hbs-btn hbs-ghost hbs-dmbtn${lit ? ' on' : ''}" data-dm="toggle" title="${d && d.st === 'on' ? 'Stop dumping' : 'Dump energy - burn your hits fast before going offline (bonus hits stay protected)'}">💩</button>`;
    }
    function dmLineHtml() {
        if (!cw.queued || !dmCfg().dumpOn) return '';
        const d = dmMine(), S = dmGet();
        if (d && d.st === 'on') { const done = Math.max(num(d.done), num(S.done));
            return `<div class="hbs-dmline"><span>💩 <b>${int(done)} / ${int(d.allow)}</b></span><i><em style="width:${Math.min(100, Math.round(done / Math.max(1, num(d.allow)) * 100))}%"></em></i><small>stop at ${int(d.stop_at)}</small></div>`; }
        if (d && (d.st === 'stopped' || dm.stop)) return `<div class="hbs-dmstop"><b>STOP · bonus protected</b><span>${esc((dm.stop && dm.stop.text) || S.stopText || `Hits before the bonus at ${int((d || {}).bonus)} are reserved.`)}</span><small>You'll be told when dumping opens again.</small></div>`;
        if (dm.offer) return `<div class="hbs-dmline"><span>Dump <b>${int(dm.offer.allow)} hit${num(dm.offer.allow) === 1 ? '' : 's'}</b> · stop at ${int(dm.offer.stop_at)}</span><button type="button" class="hbs-btn" data-dm="start">Start</button><button type="button" class="hbs-btn hbs-ghost" data-dm="cancel" title="Cancel">✕</button></div>`;
        if (dm.asking) return `<div class="hbs-dmline"><span>Asking the Hub…</span></div>`;
        if (dm.msg) return `<div class="hbs-dmline"><span>💩 ${esc(dm.msg)}</span><button type="button" class="hbs-btn hbs-ghost" data-dm="cancel" title="Dismiss">✕</button></div>`;
        return '';
    }
    function dmDo(a) {
            const d = dmMine();
            if (a === 'toggle') {
                if (d && d.st === 'on') { cwSend({ t: 'dump', do: 'stop' }); store.set(K.cwDump, null); dm.msg = 'Stopped dumping.'; }   // [HB Suite] Hub - Chain Watch message "dump" stop
                else if (dm.offer || dm.asking) { dm.offer = null; dm.asking = false; }
                else { dm.msg = ''; dm.asking = true; cwSend({ t: 'dump', do: 'ask' });                                                // [HB Suite] Hub - Chain Watch message "dump" ask
                    setTimeout(() => { if (dm.asking) { dm.asking = false; dm.msg = 'No answer from the Hub - try again.'; cwShow(); } }, 12000); }
            } else if (a === 'start') { if (!dm.offer) return;
                dmSet({ done: 0, last: num(cwChain().current), st: 'on', stopText: '' }); dm.offer = null; dm.asking = true;
                setTimeout(() => { if (dm.asking) { dm.asking = false; cwShow(); } }, 12000);
                cwSend({ t: 'dump', do: 'start' });                                                                                    // [HB Suite] Hub - Chain Watch message "dump" start
            } else if (a === 'cancel') { dm.offer = null; dm.asking = false; dm.msg = ''; }
    }
    function dmBind() {
        bodyEl.querySelectorAll('[data-dm]').forEach(b => b.addEventListener('click', () => { dmDo(b.dataset.dm); render(true); }));
    }
    function dmIn(m) {
        dm.asking = false;
        if (m.kind === 'offer') { dm.offer = m; dm.msg = ''; }
        else if (m.kind === 'refused') { dm.offer = null; dm.msg = m.text || 'Not right now.'; toast('💩 ' + dm.msg, false); }
        else if (m.kind === 'started') { dm.offer = null; dm.stop = null; dm.msg = '';
            dmSet({ st: 'on', done: 0, last: num(m.chain) || num(cwChain().current), bonus: num(m.bonus), buffer: num(m.buffer), stopText: '' });
            toast(`💩 Dumping - ${int(m.allow)} hit${num(m.allow) === 1 ? '' : 's'}, stop at chain ${int(m.stop_at)}.`, true); }
        else if (m.kind === 'stop') { dm.stop = { text: m.text || 'STOP - bonus protected.' }; dmSet({ st: 'stopped', bonus: num(m.bonus), buffer: num(m.buffer), stopText: dm.stop.text });
            alertMe('🛑 ' + dm.stop.text, true); try { alSound('urgent', true); } catch (e) {   } }
        else if (m.kind === 'done') { dm.stop = null; dm.msg = m.text || 'Dump finished.'; store.set(K.cwDump, null); toast('💩 ' + dm.msg, true);
            if (m.finished && cw.queued) { try { cwAction('leave'); } catch (e) {   } } }
        else if (m.kind === 'reopen') { dm.stop = null; dm.msg = m.text || 'Dumping is open again.'; store.set(K.cwDump, null); alertMe('💩 ' + dm.msg, true); }
        cwShow();
    }
    let dmSyncAt = 0;
    setInterval(() => {
        try {
            if (!me || !modOn('chain')) return;
            const d = dmMine(), S = dmGet();
            if (d && (d.st !== S.st || S.cover !== (dmCfg().dumpCover !== false))) dmSet({ st: d.st, bonus: num(d.bonus), buffer: num(dmCfg().dumpBuffer), cover: dmCfg().dumpCover !== false });
            if (!d && cw.state && !dm.asking) {
                if (S.st) store.set(K.cwDump, null);
                if (dm.stop) { dm.stop = null; cwShow(); }
            }
            if (d && d.st === 'on') {
                const cur = num(cwChain().current), last = num(S.last);
                if (cur > last) {
                    const p = { last: cur };
                    if (last > 0 && dmOnAttack() && !document.hidden) { p.done = Math.max(num(S.done), num(d.done)) + 1;
                        cwSend({ t: 'dump', do: 'hit', done: p.done }); }                           // [HB Suite] Hub - Chain Watch message "dump" hit (your count)
                    dmSet(p); cwShow();
                } else if (!last && cur) dmSet({ last: cur });
                if (Date.now() - dmSyncAt > 3000) { dmSyncAt = Date.now(); cwSyncSoon(); }
            }
            dmCover();
        } catch (e) {   }
    }, 500);
    let dmCovEl = null, dmWarnEl = null;
    function dmCoverWanted() {
        if (dm.uncovered || !dmOnAttack() || !pageScrapeAllowed()) return null;
        const S = dmGet(), d = dmMine(), g = dmCfg(), have = !!cw.state;
        if (!(have ? d : S.st)) return null;
        if (have ? g.dumpCover === false || !g.dumpOn : S.cover === false) return null;
        let cur = num(cwChain().current);
        if (!cur) { const sn = store.get(K.cwSnap, null); if (sn && sn.chain && Date.now() - num(sn.at) < 120000) cur = num(sn.chain.current); }
        if (!(cur > 0)) return null;
        const b = (cw.state || {}).bonus || {}, buf = num(g.dumpBuffer) || num(S.buffer) || 10;
        let next = num(b.next) || num(S.bonus); if (next === 10) next = 25;
        if (!next || next <= cur || next - cur > buf) return null;
        if (b.pid && me && num(b.pid) === me.id) return null;
        return { cur, next, name: b.name || '' };
    }
    function dmFindBtn() {
        const els = document.querySelectorAll('button, [role="button"], input[type="submit"]');
        for (const x of els) { if (x.closest('#hbs-panel, #hbs-compact, #hbs-dmcover')) continue;
            const t = (x.textContent || x.value || '').trim(); if (!/^(start|join) fight$/i.test(t)) continue;
            const r = x.getBoundingClientRect(); if (r.width > 4 && r.height > 4) return r; }
        return null;
    }
    function dmCover() {
        const w = dmCoverWanted(), r = w ? dmFindBtn() : null;
        if (dmWarnEl && Date.now() > dm.warnUntil) { dmWarnEl.remove(); dmWarnEl = null; }
        if (!w || !r) { if (dmCovEl) { dmCovEl.remove(); dmCovEl = null; } return; }
        if (!dmCovEl) {
            dmCovEl = el('div'); dmCovEl.id = 'hbs-dmcover'; document.body.appendChild(dmCovEl);
            dmCovEl.addEventListener('click', e => { e.preventDefault(); e.stopPropagation();
                dm.uncovered = true; if (dmCovEl) { dmCovEl.remove(); dmCovEl = null; }
                const x = dmCoverWanted.last || {};
                dmWarnEl = el('div'); dmWarnEl.id = 'hbs-dmwarn'; dmWarnEl.innerHTML = `<b>Uncovered.</b> Chain ${int(x.cur)} of ${int(x.next)}. Only hit if leaders asked you to. The cover returns on the next attack page.`;
                document.body.appendChild(dmWarnEl); dm.warnUntil = Date.now() + 20000; });
        }
        dmCoverWanted.last = w;
        const W = Math.max(r.width + 16, 230), H = Math.max(r.height + 16, 74), vw = window.innerWidth;
        dmCovEl.style.cssText = `left:${Math.max(4, Math.min(vw - W - 4, r.left + r.width / 2 - W / 2))}px;top:${Math.max(4, r.top + r.height / 2 - H / 2)}px;width:${W}px;min-height:${H}px;`;
        const html = `<b>🛡 Bonus protected · chain ${int(w.cur)} of ${int(w.next)}</b><span>This hit could take the bonus${w.name ? ` - the assigned hitter is ${esc(w.name)}` : ''}.</span><u>Tap to uncover the attack button</u>`;
        if (dmCovEl._h !== html) { dmCovEl.innerHTML = html; dmCovEl._h = html; }
        const hh = dmCovEl.offsetHeight; if (hh > H) dmCovEl.style.top = Math.max(4, r.top + r.height / 2 - hh / 2) + 'px';
    }

    const VIEW0 = (() => { try { return store.get(K.view, null) || {}; } catch (e) { return {}; } })();
    let profileBack = VIEW0.back || null;
    let viewHoldUntil = 0, viewUserScrolled = false;
    const viewKey = () => showSettings ? 'settings' : tab + (tab === 'members' && profileId ? ':' + profileId : '');
    function viewSave() {
        const v = store.get(K.view, null) || {};
        v.pid = profileId || null; v.back = profileBack || null; v.open = Object.assign({}, open); v.set = !!showSettings;
        v.scroll = v.scroll || {};
        store.set(K.view, v);
    }
    let viewScrollT = null;
    function viewOnScroll() {
        if (Date.now() < viewHoldUntil || !bodyEl) return;
        viewUserScrolled = true;
        clearTimeout(viewScrollT);
        viewScrollT = setTimeout(() => { const v = store.get(K.view, null) || {}; v.scroll = v.scroll || {};
            v.scroll[viewKey()] = Math.round(bodyEl.scrollTop); store.set(K.view, v); }, 250);
    }
    const viewHold = () => { viewHoldUntil = Date.now() + 900; viewUserScrolled = false; };
    function viewRestore() {
        viewSave();
        const want = num(((store.get(K.view, null) || {}).scroll || {})[viewKey()]);
        viewHoldUntil = Date.now() + 900;
        if (!want) return;
        bodyEl.scrollTop = want;
        setTimeout(() => { if (!viewUserScrolled && bodyEl.scrollTop < want) { viewHoldUntil = Date.now() + 300; bodyEl.scrollTop = want; } }, 450);
    }

    function isMemberId(id) {
        const c = cache['m:db/members.json'], M = c && c.data;
        return !!(M && (M.members || []).some(m => num(m.id) === num(id)));
    }
    function openProfile(pid) {
        if (!(tab === 'members' && profileId)) profileBack = tab === 'members' ? null : tab;
        profileId = Number(pid); tab = 'members'; store.set(K.tab, tab); showSettings = false;
        viewSave(); render(); bodyEl.scrollTop = 0;
    }
    function closeProfile() {
        profileId = null;
        if (profileBack && tabOk(profileBack)) { tab = profileBack; store.set(K.tab, tab); }
        profileBack = null; viewSave(); render();
    }

    let profBtnT = null, profBtnBusy = false;
    const profPid = () => { const m = location.href.match(/profiles\.php\?(?:[^#]*&)?XID=(\d+)/i); return m ? Number(m[1]) : 0; };
    const profRow = () => { const a = document.querySelector('.profile-buttons a[class*="profile-button"], .buttons-list a[class*="profile-button"], a.profile-button');
        return a ? a.parentElement : null; };
    async function profGrade(pid) {
        let R;
        if (pid === me.id) {
            if (!(mineCache && Date.now() - mineCache.at < 600000)) mineCache = { at: Date.now(), d: await hub('mine') };   // [HB Suite] Hub API — op "mine" (your own reliability)
            R = mineCache.d && mineCache.d.reliability;
        } else if (me.leader) {
            const P = await readOpt('l', 'db/private.json');                       // [HB Suite] Hub API — leaders' private.json (cached)
            if (!P) return null;
            R = ((P.members || {})[pid] || {}).reliability;
        } else return null;
        if (!R || R.score == null) return { none: true };
        const g = relG(R.score); return { g: g[0], col: g[1], sc: R.score };
    }
    async function profBtnRun() {
        if (profBtnBusy || document.visibilityState !== 'visible' || !me) return;
        const pid = profPid(), row = profRow(), old = document.getElementById('hbs-profbtn');
        if (!pid || !row) return;
        if (old && num(old.dataset.pid) === pid && row.contains(old)) return;
        profBtnBusy = true;
        try {
            if (old) old.remove();
            const N = await names().catch(() => null);                                 // [HB Suite] Hub API — db/members.json (cached)
            const m = N && N.byId[pid];
            if (!m || profPid() !== pid) return;
            const G = await profGrade(pid).catch(() => null);
            const r2 = profRow(); if (!r2 || document.getElementById('hbs-profbtn')) return;
            const ref = r2.querySelector('a[class*="profile-button"]'), cs = ref ? getComputedStyle(ref) : null;
            const b = document.createElement('a');
            b.id = 'hbs-profbtn'; b.href = '#'; b.dataset.pid = String(pid); b.setAttribute('role', 'button');
            const who = String(m.name || pid);
            b.title = G && G.g ? `Reliability ${G.g} · ${G.sc} - open ${who}'s profile in the HB Suite`
                : G && G.none ? `Reliability: not enough data yet - open ${who}'s profile in the HB Suite` : `Open ${who}'s profile in the HB Suite`;
            b.setAttribute('aria-label', b.title);
            if (cs) { ['width', 'height', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'cssFloat'].forEach(k => { if (cs[k] && cs[k] !== 'auto') b.style[k] = cs[k]; }); }
            b.innerHTML = G && G.g ? `<b style="color:${G.col}">${esc(G.g)}</b><i>${esc(G.sc)}</i>`
                : G && G.none ? '<b style="color:#98a1ab">–</b><i>HB</i>' : ICON_SVG;
            b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); profBtnOpen(pid); });
            r2.appendChild(b);
        } finally { profBtnBusy = false; }
    }
    function profBtnOpen(pid) {
        showSettings = false;
        if (pid === me.id) { tab = 'home'; }
        else { if (!(tab === 'members' && profileId)) profileBack = tab === 'members' ? null : tab; profileId = pid; tab = 'members'; }
        store.set(K.tab, tab); viewSave();
        if (collapsed) setCollapsed(false); else render();
        bodyEl.scrollTop = 0;
    }
    function profBtnWatch() {
        const sched = () => { clearTimeout(profBtnT); profBtnT = setTimeout(() => { if (/profiles\.php/i.test(location.href)) profBtnRun().catch(() => {}); }, 400); };
        new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
        window.addEventListener('hashchange', sched); document.addEventListener('visibilitychange', sched); sched();
    }

    async function warSummaryHtml() {
        const W = await readOpt('m', 'db/wars.json');
        const mine = ((W && W.wars) || []).map(w => (w.m || []).find(r => num(r[0]) === me.id)).filter(Boolean);
        const n = mine.length, hits = mine.reduce((a, r) => a + num(r[1]), 0), resp = mine.reduce((a, r) => a + num(r[2]), 0);
        return `<div class="hbs-card hbs-gold"><div class="hbs-r1"><span class="hbs-name">⚔ Your war summary</span></div>
            ${n ? '<div class="hbs-ctiles">' + tiles([[int(n), 'Wars involved'], [int(hits), 'Total war hits'], [int(resp), 'Total respect'],
                [(hits / n).toFixed(1), 'Avg hits / war'], [int(resp / n), 'Avg respect / war']]) + '</div>'
                : '<div class="hbs-hint">No ranked wars on record for you yet.</div>'}</div>`;
    }

    let ocLead = null;
    const loanIgnored = () => new Set(store.get(K.loanIgn, []) || []);
    // Leaders change it with [HB Suite] Hub API — op "loan_ignore" {add: {iid, name}} | {remove: name}.
    const facIgnKey = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    const facIgnList = () => { const L = store.get(K.loanFacIgn, []); return Array.isArray(L) ? L : []; };
    function facIgnHit(iid, name) {
        const L = facIgnList(); if (!L.length) return false;
        return L.some(x => x && ((num(x.iid) > 0 && num(x.iid) === num(iid)) || (name && x.name && facIgnKey(x.name) === facIgnKey(name))));
    }
    function facIgnFromHub(S) { if (S && Array.isArray(S.loan_ignore)) store.set(K.loanFacIgn, S.loan_ignore); }
    let facIgnMenu = '', facIgnAsk = null, facIgnBusy = false;
    async function facIgnChange(body, okMsg) {
        if (facIgnBusy) return; facIgnBusy = true;
        try {
            // [HB Suite] Hub API — op "loan_ignore" (leaders): add / remove one item on the faction's ignore list
            const r = await hub('loan_ignore', body);
            if (!r || r.ok === false) throw new Error((r && r.error) || 'not saved');
            facIgnFromHub(r); facIgnAsk = null; facIgnMenu = ''; liveClear(); toast(okMsg);
        } catch (e) { toast('Ignored items not saved: ' + e.message, true); }
        facIgnBusy = false; loanHighlight(); render(true);
    }
    const loanRead = () => store.get(K.loanCache, null) || {};
    function loanWrite(p) { const c = Object.assign(loanRead(), p); store.set(K.loanCache, c); return c; }
    let loanView = 'toloan', loanBusy = false, loanErr = '';
    function loanFromHub(S, N, force) {
        if (S && S.arm_tabs && typeof S.arm_tabs === 'object') store.set(K.armTabs, S.arm_tabs);
        const C = loanRead(), at = num(S.loaned_at), v = num(S.loaned_v);
        if (!at || !Array.isArray(S.loaned)) return false;
        if (!force && C.usrc === 'hub' && v <= num(C.uv)) return false;
        if (!force && C.usrc === 'me' && num(C.uts) > at) return false;
        loanWrite({ unused: S.loaned.filter(e => e && (N.byId[e.pid] || {}).current !== false).map(e => ({ pid: num(e.pid), name: nameOf(N, e.pid), iid: num(e.iid), item: e.item || '#' + e.iid })),
            uts: at, usrc: 'hub', uv: v });
        return true;
    }
    async function ocLeadersHtml() {
        // [HB Suite] Hub API — op "live" what "spawn" (leaders): Notify list, delayed / paused crimes, missing items
        // just the two loan lists (missing / needs) - [HB Suite] Hub API — op "live" what "loans"
        ocLead = await live(me.leader ? 'spawn' : 'loans').catch(() => null);
        const S = ocLead || {}, N = await names().catch(() => ({ byId: {} }));
        const pl = (pid, name) => `<a href="#" data-prof="${pid}">${esc(name || nameOf(N, pid))}</a>`;
        let out = sec('Leaders');
        const NT = S.oc_top || [];
        notifyList = NT; notifyTplS = S.notify_tpl || null;
        const todo = ntfTodo(NT).length;
        const lastAt = c => c && c.at ? ` · last contact ${new Date(c.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : '';
        ocParts.n.notify = todo;
        out += cmCardP('notify', 'ocntf', '📣', 'Notify (no Suite)', `<b class="hbs-foldn">${todo}</b><small>to do</small>`, todo > 0, `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">📣 Notify (no Suite)</span><span class="hbs-chip">${todo} to do</span></div>`
            + (NT.length ? `<div class="hbs-hint">Members without the Suite who aren't in a crime: their top 3 open crimes and the roles they qualify for (nobody is reserved - first to join gets the seat). ✉️ opens the mail with the subject and message filled in; 💬 opens their profile - tap Chat and the message is typed in. You press Send. ✓ just logs it. Every leader sees the contact.</div>`
                + ntfListHtml(NT, x => pl(x.pid, x.name), 0)
                + '<div class="hbs-hint" data-ntfmsg></div>'
            : '<div class="hbs-hint">✅ Nobody to notify.</div>') + '</div>');
        const D = S.delays || [];
        ocParts.n.delayed = D.length;
        out += cmCardP('delayed', 'ocdel', '⏰', 'Delayed crimes', `<b class="hbs-foldn">${D.length}</b>`, D.length > 0, `<div class="hbs-card ${D.length ? 'hbs-red' : ''}"><div class="hbs-r1"><span class="hbs-name">⏰ Delayed crimes</span><span class="hbs-chip">${D.length}</span></div>`
            + (D.length ? D.map(d => `<div class="hbs-li"><span><a href="${OC_LINK(d.crime_id)}"><b>${esc(d.crime)}</b></a> #${esc(d.crime_id)}
                    ${(d.members || []).map(m => `<br>${pl(m.pid, m.name)} · ${esc(m.position)} - <b class="hbs-bad">${esc(m.reason)}</b>`).join('')}</span>
                    <span>${d.since ? `late ${dur((Date.now() - num(d.since)) / 1000)}` : ''}</span></div>`).join('')
                : '<div class="hbs-hint">✅ No ready crime is held up.</div>') + '</div>');
        const P = S.paused || [];
        ocParts.n.paused = P.length;
        out += cmCardP('paused', 'ocpau', '⏸️', 'Paused planning', `<b class="hbs-foldn">${P.length}</b>`, false, `<div class="hbs-card ${P.length ? 'hbs-alert' : ''}"><div class="hbs-r1"><span class="hbs-name">⏸️ Paused planning</span><span class="hbs-chip">${P.length}</span></div>`
            + (P.length ? P.map(c => `<div class="hbs-li"><span><a href="${OC_LINK(c.crime_id)}"><b>${esc(c.crime)}</b></a> #${esc(c.crime_id)} · ${c.filled}/${c.seats} filled
                    <br><span style="opacity:.75">open: ${esc((c.open || []).join(', ') || '?')}${c.expired_at ? ` · expires ${new Date(c.expired_at * 1000).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</span></span></div>`).join('')
                : '<div class="hbs-hint">✅ No crime is waiting on an empty seat.</div>') + '</div>');
        facIgnFromHub(S);
        const missing0 = (Array.isArray(S.missing) ? S.missing : (loanRead().missing || [])).filter(m => !facIgnHit(m.item_id, m.item));
        if (ocLead && Array.isArray(S.needs)) loanWrite({ missing: missing0, needs: S.needs, mts: Date.now() });
        if (ocLead && Array.isArray(S.loaned)) loanFromHub(S, N);
        const heldNow = new Set((loanRead().unused || []).map(e => e.pid + ':' + e.iid));
        const missing = missing0.filter(m => !heldNow.has(m.pid + ':' + m.item_id));
        loanHighlight();
        const C = loanRead(), ig = loanIgnored(), unused = (C.unused || []).filter(e => !ig.has(e.pid + ':' + e.iid) && !(C.needs || []).includes(e.pid + ':' + e.iid) && !facIgnHit(e.iid, e.item));
        const onArm = onArmoury();
        const before = out; out = '';
        out += `<div class="hbs-card"><div class="hbs-r1"><span class="hbs-name">🧰 Loans</span></div>
            ${chips('loanv', [['toloan', `To loan · ${missing.length}`], ['unused', `Unused loans${C.unused ? ' · ' + unused.length : ''}`]], loanView)}
            <div class="hbs-hint">${onArm ? `You're on the Armoury: rows to <b style="color:#7cfc9a">loan</b> / <b style="color:#ff7a70">retrieve</b> are outlined. Loan opens Torn's form with the member filled in, Retrieve opens Torn's confirm - you press Torn's own LOAN / Yes.`
                : `Open your faction <a href="https://www.torn.com/factions.php?step=your&type=1#/tab=armoury&sub=utilities&start=0">Armoury → Utilities</a>, then press Loan / Retrieve here to jump to the row.`}</div>`;
        out += `<div class="hbs-actions"><button type="button" class="hbs-btn hbs-ghost" data-loanref${loanBusy ? ' disabled' : ''}>${loanBusy ? 'Reading…' : '↻ Refresh'}</button>
                ${loanView !== 'toloan' && ig.size ? `<button type="button" class="hbs-btn hbs-ghost" data-loanreset>Reset ignored (${ig.size})</button>` : ''}</div>
                ${C.uts ? `<div class="hbs-hint">Loans checked ${ago(Math.floor(C.uts / 1000))}${C.usrc === 'hub' ? ' by the Hub' : C.usrc === 'me' ? ' with your key' : ''} · utilities only (temporary items ignored)</div>` : ''}
                ${loanErr ? `<div class="hbs-msg">${esc(loanErr)}</div>` : ''}`;
        if (loanView === 'toloan') out += missing.length ? missing.map(m => `<div class="hbs-li"><span><b>${esc(m.item || '#' + m.item_id)}</b> → ${pl(m.pid, m.name)}
                <br><span style="opacity:.75">${esc(m.crime)} #${esc(m.crime_id)} · ${esc(m.position)} · ${esc(m.status)}</span></span>
                <button type="button" class="hbs-btn" data-loan="loan" data-iid="${m.item_id}" data-pid="${m.pid}" data-name="${esc(m.name)}">Loan</button></div>`).join('')
            : '<div class="hbs-hint">✅ Every member in a crime has their item.</div>';
        else {
            out += C.uts ? '' : '<div class="hbs-hint">Press ↻ Refresh to read which utilities are out on loan.</div>';
            out += C.unused ? (unused.length ? unused.map(e => { const k = e.pid + ':' + e.iid;
                let h = `<div class="hbs-li"><span><b>${esc(e.item)}</b> · loaned to ${pl(e.pid, e.name)}<br><span style="opacity:.75">not needed for any OC</span></span>
                <span style="white-space:nowrap"><button type="button" class="hbs-btn" data-loan="retrieve" data-iid="${e.iid}" data-pid="${e.pid}" data-name="${esc(e.name)}">Retrieve</button>
                ${me.leader ? `<button type="button" class="hbs-btn hbs-ghost${facIgnMenu === k ? ' hbs-on' : ''}" data-facigm="${k}">Ignore ▾</button>`
                    : `<button type="button" class="hbs-btn hbs-ghost" data-loanign="${k}">Ignore</button>`}</span></div>`;
                if (me.leader && facIgnMenu === k) h += `<div class="hbs-fimenu"><button type="button" data-loanign="${k}">Just this loan<small>${esc(e.name)}'s ${esc(e.item)}, on this device</small></button>
                    <button type="button" class="hbs-fiall" data-facigask="${e.iid}" data-fname="${esc(e.item)}">🚫 ${esc(e.item)}, for everyone<small>Leaders · the whole faction, every device</small></button></div>`;
                if (me.leader && facIgnAsk && facIgnAsk.k === k) h += `<div class="hbs-ficonf"><b>Always ignore ${esc(facIgnAsk.name)}?</b>
                    <div>Hidden from To loan and Unused loans for the whole faction, and not outlined on the Armoury. You can undo it under Ignored items.</div>
                    <span><button type="button" class="hbs-btn" data-facigyes${facIgnBusy ? ' disabled' : ''}>Ignore for everyone</button> <button type="button" class="hbs-btn hbs-ghost" data-facigno>Cancel</button></span></div>`;
                return h; }).join('')
                : '<div class="hbs-hint">✅ No loaned utilities that nobody needs.</div>') : '';
        }
        if (me.leader) { const FL = facIgnList(), last = FL.reduce((a, x) => num(x.at) > num(a.at) ? x : a, { at: 0 });
            const sug = [...new Set([...(C.unused || []).map(e => e.item), ...(Array.isArray(S.missing) ? S.missing : []).map(m => m.item), ...(loanRead().missing || []).map(m => m.item)].filter(Boolean))]
                .filter(n => !FL.some(x => facIgnKey(x.name) === facIgnKey(n))).sort();
            out += `<details class="hbs-figrp"${store.get('hbs_figrp_open', false) ? ' open' : ''}><summary>🚫 Ignored items · faction <span>${FL.length} item${FL.length === 1 ? '' : 's'}</span></summary>
                <div class="hbs-fitags">${FL.length ? FL.map(x => `<span class="hbs-fitag">${esc(x.name)}<button type="button" data-facigdel="${esc(x.name)}" aria-label="Remove ${esc(x.name)}">✕</button></span>`).join('') : '<span class="hbs-hint">None yet - use Ignore ▾ on an unused loan, or add one here.</span>'}</div>
                <div class="hbs-fiadd"><input type="text" maxlength="60" list="hbs-fisug" placeholder="Add an item, e.g. Large Suitcase" data-facignew><button type="button" class="hbs-btn hbs-ghost" data-facigadd>Add</button>
                <datalist id="hbs-fisug">${sug.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
                <div class="hbs-hint">Every member's Suite hides these, on every device.${last.at ? ` Last change: ${esc(String(last.by || '').replace(/\s*\[\d+\]$/, ''))} · ${ago(Math.floor(num(last.at) / 1000))}` : ''}</div></details>`; }
        ocParts.n.loans = missing.length;
        ocLoansOut = cmCardP('loans', 'ocloan', '🧰', 'Loans', `<b class="hbs-foldn">${missing.length}</b><small>to loan${C.unused ? ' · ' + unused.length + ' unused' : ''}</small>`, missing.length > 0, out + '</div>');
        return before;
    }
    let ocLoansOut = '';
    const ocParts = { n: {} };
    function cmCardP(part, key, icon, title, meta, alert, html) { ocParts[part] = html; return cmCard(key, icon, title, meta, alert, html); }
    function ocChatFill() {
        const P = store.get(K.chatFill, null);
        if (!P || Date.now() - num(P.at) > 180000) return;
        if (!/profiles\.php/.test(location.href) || !new RegExp('XID=' + P.pid + '(\\D|$)').test(location.href)) return;
        const vis = e => !!(e && e.getClientRects().length);
        const before = new Set([...document.querySelectorAll('textarea')]);
        let n = 0;
        const t = setInterval(() => {
            if (++n > 240) { clearInterval(t); return; }
            if (document.hidden) return;
            const ta = [...document.querySelectorAll('textarea')].find(x => !before.has(x) && vis(x) && !x.closest('#hbs-panel') && !x.value);
            if (!ta) return;
            clearInterval(t); store.set(K.chatFill, null);
            rsSetInput(ta, P.text); try { ta.focus(); } catch (e) {   }
            toast('💬 Message typed in for you - check it and press Enter to send.', true);
        }, 750);
    }
    setTimeout(ocChatFill, 0);
    const ocDep = { at: 0, d: null, err: '' };
    const ocDepOpen = () => !!store.get(K.ocDepOpen, false);
    const ocShareOpen = () => foldFlat || !!store.get(K.ocShareOpen, false);
    function ocSharingHtml() {
        if (!(me && me.leader)) return '';
        const open = ocShareOpen(), L = (ocDep.d && ocDep.d.sharing) || null;
        const yes = L ? L.filter(x => x.sharing).sort((a, b) => num(b.last) - num(a.last)) : [], no = L ? L.filter(x => !x.sharing) : [];
        const meta = L ? `<b class="hbs-foldn">${yes.length}</b><small>of ${L.length}</small>` : '<small>tap to load</small>';
        let out = cwFold('data-ocshare', '📡', 'Sharing CPR rates', meta, open, false);
        if (!open) return out;
        if (!L) return out + `<div class="hbs-foldb"><div class="hbs-hint">${ocDep.busy ? 'Loading…' : ocDep.err ? esc(ocDep.err) : 'Not available right now.'}</div></div>`;
        const NT = (ocDep.d && ocDep.d.cpr_notified) || {};
        const noScr = x => !x.sharing && !x.off && !x.script;
        const noteOf = x => { const n = NT[String(x.pid)]; return n && n.ts ? `<small class="nt">notified ${ago(Math.floor(num(n.ts) / 1000))}${n.by ? ' by ' + esc(n.by) : ''}</small>` : ''; };
        const verCmp = (a, b) => { const A = String(a).split('.').map(Number), B = String(b).split('.').map(Number); return (A[0] - B[0]) || (A[1] - B[1]) || (A[2] - B[2]); };
        const verTag = x => x.ver ? ` <small style="color:${verCmp(x.ver, VERSION) < 0 ? '#FFB454' : '#8a93a3'};font-weight:normal" title="Suite version${x.pda ? ' · Torn PDA' : ''}">v${esc(x.ver)}${x.pda ? ' 📱' : ''}</small>` : '';
        const row = (x, ok) => `<div class="hbs-depm"><a href="#" data-prof="${num(x.pid)}">${esc(x.name)}</a>${verTag(x)}${!ok && noScr(x) ? `<button type="button" class="hbs-btn hbs-cprn" data-cprnote="${num(x.pid)}" data-name="${esc(x.name)}" title="Open a Torn mail to ${esc(x.name)} with the Suite's install link filled in - you press Send">✉ Notify</button>` : ''}
            <span class="s ${ok ? 'ok' : 'no'}">${ok ? (x.last ? '✓ ' + ago(Math.floor(num(x.last) / (num(x.last) > 1e12 ? 1000 : 1))) : '✓ sharing')
                : x.off ? '✕ script running · sharing off' : x.script ? '… script running · no rates yet' : '✕ no script'}</span>${!ok && noScr(x) ? noteOf(x) : ''}</div>`;
        return out + `<div class="hbs-foldb"><div class="hbs-hint">Members whose script (or opt-in key) sends their checkpoint pass rates to the Hub, so the planner can seat them in roles they pass. Rates themselves aren't shown. The time is when their script last sent them (when their crime changes, a new crime appears, or once an hour while it runs). The small number is their Suite version.</div>
            <div class="hbs-sec">Sharing · ${yes.length}</div>${yes.length ? yes.map(x => row(x, true)).join('') : '<div class="hbs-hint">Nobody yet.</div>'}
            <div class="hbs-sec">Not sharing · ${no.length}</div>${no.length ? no.map(x => row(x, false)).join('') : '<div class="hbs-hint">✅ Everyone shares.</div>'}</div>`;
    }
    const SUITE_GF = 'https://greasyfork.org/en/scripts/605562-heart-breakers-suite';
    const INVITE_DEFAULT = {
        subject: 'Please install the Heart Breakers Suite',
        mail: 'Hi {name},\n\nHeart Breakers now runs on one script: the **Heart Breakers Suite**. It shows your Organized Crime assignment, Chain Watch and more, and shares your OC pass rates with the Hub so leaders can seat you in the roles you pass best.\n\n'
            + 'Please install it here: [Heart Breakers Suite]({scripts})\n\nThanks! 💗' };
    async function cprNotify(pid, name) {
        const T = (ocDep.d && ocDep.d.invite_tpl) || {};
        const fill = t => String(t).replace(/\{(name|scripts|hub)\}/g, (m, k) => k === 'name' ? String(name || '') : k === 'scripts' ? SUITE_GF : HUB_BASE + '/m/');
        const md = fill(T.mail || INVITE_DEFAULT.mail), subject = mdPlain(fill(T.subject || INVITE_DEFAULT.subject));
        const html = mdHtml(md), text = mdPlain(md);
        store.set(K.mailFill, { pid: Number(pid), subject, html, text, at: Date.now() });
        await copyRichQuick(html, text);
        // [HB Suite] Hub API — op "cprnote": record that you notified this member (leaders; shown to every leader)
        hub('cprnote', { pid: Number(pid) }).then(r => { if (ocDep.d) { ocDep.d.cpr_notified = ocDep.d.cpr_notified || {}; ocDep.d.cpr_notified[String(pid)] = { ts: (r && r.ts) || Date.now(), by: (r && r.by) || (me && me.name) || '' }; }
            if (!collapsed && tab === 'oc') render(true); }, () => {});
        toast('Opening the mail - subject and message are filled in; check it and press Send. (Also copied.)', true);
        const url = mailUrl(pid, subject, html, text);
        const w = window.open(url, '_blank'); if (!w) location.href = url;
    }
    const DEP_ST = { needs_spawn: ['needs spawning', 'hbs-red'], recruiting: ['recruiting', 'hbs-green'], spawned: ['spawned', ''] };
    async function ocDeployedHtml() {
        if (!(me && me.leader)) return '';
        const open = ocDepOpen();
        if ((open || ocShareOpen()) && !ocDep.busy && (!ocDep.d || Date.now() - ocDep.at > 60000)) {
            ocDep.busy = true;
            live('deployed').then(d => { ocDep.d = d; ocDep.err = ''; }, e => { ocDep.err = e.message || 'Could not read the plan.'; })   // [HB Suite] Hub API — op "live" what "deployed" (leaders: the live OC plan's teams)
                .then(() => { ocDep.at = Date.now(); ocDep.busy = false; if (tab === 'oc' && !collapsed && !cwBusy()) render(true); });
        }
        const T = (ocDep.d && ocDep.d.teams) || [], need = T.filter(t => t.status === 'needs_spawn').length;
        const meta = ocDep.d ? `<b class="hbs-foldn">${T.length}</b>${need ? ` <small class="hbs-bad">${need} to spawn</small>` : ''}` : '<small>tap to load</small>';
        let out = cwFold('data-ocdep', '🚀', 'Deployed crimes', meta, open, need > 0);
        if (!open) return out;
        out += '<div class="hbs-foldb">' + (!ocDep.d && ocDep.busy ? '<div class="hbs-hint">Loading the plan…</div>' : '') + (ocDep.err ? `<div class="hbs-hint hbs-bad">${esc(ocDep.err)}</div>` : '')
            + (ocDep.d && ocDep.d.plan_ts ? `<div class="hbs-hint">Plan deployed ${ago(Math.floor(num(ocDep.d.plan_ts) / 1000))} · ${T.length} team${T.length === 1 ? '' : 's'}</div>` : '');
        out += T.length ? T.map(t => { const st = DEP_ST[t.status] || [t.status || '?', ''], M = t.members || [], joined = M.filter(m => m.joined).length, nOpen = (t.open || []).filter(o => !o.taken_by).length;
            
            return `<div class="hbs-card hbs-dep"><div class="hbs-r1"><span class="hbs-name">${t.crime_id ? `<a href="${OC_LINK(t.crime_id)}">${esc(t.crime)}</a> <small>#${esc(String(t.crime_id))}</small>` : esc(t.crime)}</span>
                    <span class="hbs-tag ${st[1]}">${st[0]}</span></div>
                <div class="hbs-sub">${t.difficulty != null ? `Difficulty ${esc(String(t.difficulty))} · ` : ''}${joined}/${M.length} joined${nOpen ? ` · <b class="hbs-bad">${nOpen} unfilled</b>` : ''}${t.success && t.success.chance != null ? ` · 🎲 ${(+t.success.chance).toFixed(1)}% calculated` : ''}${t.success_weighted != null ? ` · ${(+t.success_weighted).toFixed(1)}% weighted` : ''}${t.pay_day_max ? ` · ~$${big(t.pay_day_max)}/day (est)` : ''}</div>
                ${M.map(m => `<div class="hbs-depm t"><span class="r">${esc(m.slot || m.position)}${m.weight != null ? `<small class="hbs-wt">${m.weight}% weight</small>` : ''}</span><span class="n"><a href="#" data-prof="${num(m.pid)}">${esc(m.name)}</a>
                    <span class="s ${m.joined ? 'ok' : m.queued ? 'q' : 'no'}">${m.joined ? '✓ joined' : m.queued ? '⏳ queued' + (m.free_at ? (() => { const f = num(m.free_at) > 1e12 ? num(m.free_at) : num(m.free_at) * 1000; return f > Date.now() ? ' · free in ' + dur((f - Date.now()) / 1000) : ' · free now'; })() : '') : '✕ not joined'}</span></span>
                    ${m.rate != null ? `<span class="p">${Math.round(m.rate)}%</span>` : ''}</div>`).join('')}
                ${(t.open || []).map(o => `<div class="hbs-depm t open"><span class="r">${esc(o.position)}${o.weight != null ? `<small class="hbs-wt">${o.weight}% weight</small>` : ''}</span>
                    <span class="n">${o.taken_by ? `<a href="#" data-prof="${num(o.taken_by.pid)}">${esc(o.taken_by.name)}</a><span class="s q">seated · not on the plan</span>`
                        : `<i>unfilled</i><span class="s no">nobody assigned${o.item && o.item.name ? ' · needs ' + esc(o.item.name) : ''}</span>`}</span><span class="p"></span></div>`).join('')}</div>`; }).join('')
            : (ocDep.d ? '<div class="hbs-hint">No teams in the deployed plan.</div>' : '');
        return out + '</div>';
    }
    function ocLeadersBind() {
        bodyEl.querySelectorAll('[data-chips="loanv"] button').forEach(b => b.addEventListener('click', () => { loanView = b.dataset.v || b.dataset.val || b.value; render(true); }));
        bodyEl.querySelectorAll('[data-loan]').forEach(b => b.addEventListener('click', () => armouryAct(b.dataset.loan, Number(b.dataset.iid), Number(b.dataset.pid), b.dataset.name)));
        bodyEl.querySelectorAll('[data-facigm]').forEach(b => b.addEventListener('click', () => { facIgnMenu = facIgnMenu === b.dataset.facigm ? '' : b.dataset.facigm; facIgnAsk = null; render(true); }));
        bodyEl.querySelectorAll('[data-facigask]').forEach(b => b.addEventListener('click', () => { facIgnAsk = { k: facIgnMenu, iid: num(b.dataset.facigask), name: b.dataset.fname }; facIgnMenu = ''; render(true); }));
        bodyEl.querySelectorAll('[data-facigno]').forEach(b => b.addEventListener('click', () => { facIgnAsk = null; render(true); }));
        bodyEl.querySelectorAll('[data-facigyes]').forEach(b => b.addEventListener('click', () => { const a = facIgnAsk; if (!a) return;
            facIgnChange({ add: { iid: a.iid || null, name: a.name } }, `🚫 ${a.name} is ignored for the whole faction.`); }));
        bodyEl.querySelectorAll('[data-facigdel]').forEach(b => b.addEventListener('click', () => { const n = b.dataset.facigdel;
            if (confirm(`List ${n} to loan / retrieve again, for everyone?`)) facIgnChange({ remove: n }, `${n} is listed to loan / retrieve again.`); }));
        { const inp = bodyEl.querySelector('[data-facignew]'), add = () => { const n = String((inp && inp.value) || '').trim(); if (!n) return;
              if (facIgnList().some(x => facIgnKey(x.name) === facIgnKey(n))) { toast(n + ' is already ignored.'); return; }
              facIgnChange({ add: { iid: null, name: n } }, `🚫 ${n} is ignored for the whole faction.`); };
          const ab = bodyEl.querySelector('[data-facigadd]'); if (ab) ab.addEventListener('click', add);
          if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') add(); }); }
        { const g = bodyEl.querySelector('details.hbs-figrp'); if (g) g.addEventListener('toggle', () => store.set('hbs_figrp_open', g.open)); }
        bodyEl.querySelectorAll('[data-loanign]').forEach(b => b.addEventListener('click', () => { const s = loanIgnored(); s.add(b.dataset.loanign); store.set(K.loanIgn, [...s]); render(true); }));
        const rs = bodyEl.querySelector('[data-loanreset]'); if (rs) rs.addEventListener('click', () => { if (confirm('Show every ignored loan again?')) { store.set(K.loanIgn, []); render(true); } });
        const rf = bodyEl.querySelector('[data-loanref]'); if (rf) rf.addEventListener('click', loanRefresh);
        const dp = bodyEl.querySelector('[data-ocdep]'); if (dp) dp.addEventListener('click', () => { const o = !ocDepOpen(); store.set(K.ocDepOpen, o); if (o) ocDep.at = 0; render(true); });
        bodyEl.querySelectorAll('[data-cprnote]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); cprNotify(b.dataset.cprnote, b.dataset.name); }));
        const sh = bodyEl.querySelector('[data-ocshare]'); if (sh) sh.addEventListener('click', () => { const o = !ocShareOpen(); store.set(K.ocShareOpen, o); if (o && !ocDep.d) ocDep.at = 0; render(true); });
    }
    async function loanRefresh() {
        if (loanBusy) return; loanBusy = true; loanErr = ''; render(true);
        try {
            liveClear();
            // [HB Suite] Hub API — op live "spawn" / "loans": the Hub's loaned-utilities list (+ its age)
            const S = await live(me.leader ? 'spawn' : 'loans').catch(() => null), N0 = await names().catch(() => ({ byId: {} }));
            facIgnFromHub(S);
            if (S && num(S.loaned_at) && Date.now() - num(S.loaned_at) < 30000) { loanFromHub(S, N0, true); loanBusy = false; liveClear(); loanHighlight(); render(true); return; }
            const [d, N] = await Promise.all([
                // [HB Suite] Torn API — Loans: faction utilities with loaned_to (leaders, on Refresh only)
                tornGet('https://api.torn.com/faction/?selections=utilities'), names()]);
            const out = [];
            Object.keys(d || {}).forEach(k => { const arr = d[k]; if (!Array.isArray(arr)) return;
                arr.forEach(it => {
                    if (!it || it.loaned_to == null || it.loaned_to === 0 || it.loaned_to === '0' || it.loaned_to === '') return;
                    const iid = num(it.ID != null ? it.ID : it.id != null ? it.id : it.item_id);
                    String(it.loaned_to).split(',').forEach(tok => { const pid = parseInt(String(tok).trim(), 10);
                        if (!pid || !(N.byId[pid] || {}).current) return;
                        out.push({ pid, name: nameOf(N, pid), iid, item: it.name || '#' + iid }); });
                }); });
            loanWrite({ unused: out, uts: Date.now(), usrc: 'me' });
            // [HB Suite] Hub API — op "loans_put": the loaned utilities [{pid, iid, item}] (ids + item names only)
            await hub('loans_put', { rows: out.map(e => ({ pid: e.pid, iid: e.iid, item: e.item })) }).catch(() => {});
        } catch (e) { loanErr = 'Couldn\'t read the armoury: ' + e.message; }
        liveClear(); loanBusy = false; loanHighlight(); render(true);
    }
    const onArmoury = () => /factions\.php/.test(location.href) && /tab=armou?ry/i.test(location.hash + location.href);
    const armPanel = () => document.querySelector('div[role="tabpanel"].armoury-tabs[aria-hidden="false"]');
    const armActiveSub = () => { const p = armPanel(); const m = p && String(p.id).match(/sub=(\w+)/); return m ? m[1] : ((location.hash.match(/sub=(\w+)/) || [])[1] || ''); };
    const ARM_TAB_LABEL = { weapons: 'Weapons', armour: 'Armor', temporary: 'Temporary', medical: 'Medical', consumables: 'Consumables', drugs: 'Drugs', boosters: 'Boosters', utilities: 'Utilities' };
    const armTabOf = iid => { const t = (store.get(K.armTabs, null) || {})[iid]; return ARM_TAB_LABEL[t] ? t : 'utilities'; };
    function armRows() { const root = armPanel() || document;
        return [...root.querySelectorAll('.img-wrap[data-itemid]')].map(iw => ({ el: iw.parentElement, iid: parseInt(iw.dataset.itemid, 10) })).filter(r => r.el && r.iid); }
    function rowPid(r) {
        const h = r.el.querySelector('.retrieve-cont input[name="user"]'); if (h && h.value) { const m = h.value.match(/\[(\d+)\]/); if (m) return +m[1]; }
        const a = r.el.querySelector('.loaned a[href*="XID="]'); if (a) { const m = a.href.match(/XID=(\d+)/); if (m) return +m[1]; }
        return null;
    }
    const rowAvail = r => { const l = r.el.querySelector('.loaned'); return !!l && /available/i.test(l.textContent) && !r.el.querySelector('.loaned a[href*="XID="]'); };
    function loanHighlight() {
        try {
            document.querySelectorAll('.hbs-arm-loan,.hbs-arm-retr').forEach(n => n.classList.remove('hbs-arm-loan', 'hbs-arm-retr'));
            if (!onArmoury() || !pageScrapeAllowed()) return;
            const C = loanRead(), ig = loanIgnored(), retr = {};
            const inUse = new Set(C.needs || []);
            (C.unused || []).filter(e => !ig.has(e.pid + ':' + e.iid) && !inUse.has(e.pid + ':' + e.iid) && !facIgnHit(e.iid, e.item)).forEach(e => { (retr[e.iid] = retr[e.iid] || new Set()).add(e.pid); });
            const need = new Set((C.missing || []).filter(m => !facIgnHit(m.item_id, m.item)).map(m => m.item_id));
            armRows().forEach(r => { const pid = rowPid(r);
                if (pid != null) { if (retr[r.iid] && retr[r.iid].has(pid)) r.el.classList.add('hbs-arm-retr'); }
                else if (rowAvail(r) && need.has(r.iid)) r.el.classList.add('hbs-arm-loan'); });
            loanSeenScan();
        } catch (e) {   }
    }
    // Sent at most every 3 s and each pair once per page visit. [HB Suite] Hub API — op "loans_seen"
    let loanSeenPrev = null, loanSeenPage = '', loanSeenAt = 0, loanSeenBusy = false;
    const loanSeenSent = new Set();
    function loanSeenScan() {
        if (!me || !(me.leader || me.loans)) return;
        if (armActiveSub() !== 'utilities') { loanSeenPrev = null; return; }
        const rows = armRows(); if (!rows.length) return;
        const C = loanRead(); if (C.usrc !== 'hub' && !C.uv) return;
        const now = new Set(), ids = new Set();
        rows.forEach(r => { ids.add(r.iid); const pid = rowPid(r); if (pid) now.add(pid + ':' + r.iid); });
        const page = (location.hash.match(/start=\d+/) || [''])[0];
        const known = new Set((C.unused || []).map(e => e.pid + ':' + e.iid));
        const seen = [...now].filter(k => !known.has(k) && !loanSeenSent.has('s' + k));
        const gone = (loanSeenPrev && loanSeenPage === page) ? [...loanSeenPrev].filter(k => !now.has(k) && ids.has(+k.split(':')[1]) && !loanSeenSent.has('g' + k)) : [];
        loanSeenPrev = now; loanSeenPage = page;
        if ((!seen.length && !gone.length) || loanSeenBusy || Date.now() - loanSeenAt < 3000) { if (gone.length) gone.forEach(k => loanSeenPrev.add(k)); return; }
        loanSeenBusy = true; loanSeenAt = Date.now();
        seen.forEach(k => loanSeenSent.add('s' + k)); gone.forEach(k => { loanSeenSent.add('g' + k); loanSeenSent.delete('s' + k); });
        seen.forEach(k => loanSeenSent.delete('g' + k));
        const pair = k => ({ pid: +k.split(':')[0], iid: +k.split(':')[1] });
        hub('loans_seen', { seen: seen.slice(0, 200).map(pair), gone: gone.slice(0, 200).map(pair) })
            .then(async d => { if (d && Array.isArray(d.loaned)) { const N = await names().catch(() => ({ byId: {} }));
                if (loanFromHub(d, N, true) && !collapsed && tab === 'oc') render(true); } })
            .catch(() => {   })
            .then(() => { loanSeenBusy = false; });
    }
    function setNative(input, v) {
        try { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, v); } catch (e) { input.value = v; }
        ['input', 'keydown', 'keyup', 'change'].forEach(t => { try { input.dispatchEvent(new Event(t, { bubbles: true })); } catch (e) {   } });
    }
    const ARM_UTIL = '#/tab=armoury&sub=utilities&start=0';
    const armHash = sub => '#/tab=armoury&sub=' + sub + '&start=0';
    function armGoRetrieve(iid, pid, mode) {
        mode = mode === 'loan' ? 'loan' : 'retrieve';
        const sub = armTabOf(iid);
        toast(`Opening Armoury → ${ARM_TAB_LABEL[sub]} - tap ${mode === 'loan' ? 'Loan' : 'Retrieve'} again once the item is highlighted.`, true);
        if (/factions\.php/.test(location.pathname) && /step=your/.test(location.search)) location.hash = armHash(sub);
        else { try { sessionStorage.setItem('hbs_arm_go', JSON.stringify({ iid, pid, mode, at: Date.now() })); } catch (e) {   }
            location.href = 'https://www.torn.com/factions.php?step=your&type=1' + armHash(sub); return; }
        armFindLoaned(iid, pid, 0, mode);
    }
    let armTabTried = false;
    function armOpenTab(sub) {
        const a = document.querySelector(`#faction-armoury-tabs a[href="#tab=armoury&sub=${sub}"], ul.armory-main-tab a[href="#tab=armoury&sub=${sub}"]`);
        const li = a && a.closest('li');
        if (!li) return false;
        if (li.classList.contains('ui-tabs-active') && armActiveSub() === sub) return true;
        if (!armTabTried) { armTabTried = true; a.click(); }
        return false;
    }
    const armOpenUtilTab = () => armOpenTab('utilities');
    function armFindLoaned(iid, pid, n, mode) {
        const loan = mode === 'loan';
        if (!n) armTabTried = false;
        const sub = armTabOf(iid);
        if (pageScrapeAllowed() && /factions\.php/.test(location.pathname)) { try { armOpenTab(sub); } catch (e) {   } }
        if (n > 60) { toast(loan ? `Couldn't find a free copy of that item on Armoury → ${ARM_TAB_LABEL[sub]} - every copy may be out on loan.` : `Couldn't find that loaned copy on Armoury → ${ARM_TAB_LABEL[sub]} - it may already be back.`, true); return; }
        setTimeout(() => {
            const row = onArmoury() && pageScrapeAllowed() && armActiveSub() === sub ? armRows().filter(r => r.iid === iid).find(r => loan ? !rowPid(r) : rowPid(r) === pid) : null;
            if (!row) return armFindLoaned(iid, pid, n + 1, mode);
            try { armFilterApply(); } catch (e) {   }
            row.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.el.classList.add('hbs-arm-pulse'); setTimeout(() => row.el.classList.remove('hbs-arm-pulse'), 2400);
            loanHighlight(); toast(loan ? 'Item highlighted - tap Loan again to fill in the member.' : 'Item highlighted - tap Retrieve again to open Torn\'s confirm.');
        }, 300);
    }
    try { const g = JSON.parse(sessionStorage.getItem('hbs_arm_go') || 'null'); sessionStorage.removeItem('hbs_arm_go');
        if (g && Date.now() - g.at < 30000) setTimeout(() => armFindLoaned(Number(g.iid), Number(g.pid), 0, g.mode), 1200); } catch (e) {   }
    function armRowAction(rowEl, role, cb, n = 0) {
        const b = rowEl.querySelector(`.item-action [data-role="${role}"]`);
        if (b && b.offsetParent !== null) { cb(b); return; }
        if (n === 0) { const o = rowEl.querySelector('.options-wrap .show-option-icon, .options-wrap .options');
            if (o && o.offsetParent !== null) o.click(); else { cb(null); return; } }
        if (n < 10) { setTimeout(() => armRowAction(rowEl, role, cb, n + 1), 150); return; }
        cb(null);
    }
    function armouryAct(mode, iid, pid, name) {
        if (mode === 'retrieve') {
            if (store.get(K.armHide, false)) { store.set(K.armHide, false); try { armFilterApply(); } catch (e) {   } }
            if (!onArmoury() || !armRows().some(r => r.iid === iid && rowPid(r) === pid)) {
                if (!(onArmoury() && armActiveSub() === armTabOf(iid))) { armGoRetrieve(iid, pid); return; }
            }
        }
        if (mode === 'loan' && (!onArmoury() || !armRows().some(r => r.iid === iid)) && !(onArmoury() && armActiveSub() === armTabOf(iid))) { armGoRetrieve(iid, pid, 'loan'); return; }
        if (!onArmoury()) { toast(`Open your faction Armoury → ${ARM_TAB_LABEL[armTabOf(iid)]} first, then tap this again.`, true); return; }
        const rows = armRows().filter(r => r.iid === iid);
        if (!rows.length) { toast(`That item isn't on this Armoury tab - open ${ARM_TAB_LABEL[armTabOf(iid)]} and try again.`, true); return; }
        const label = String(name || '').replace(/\s*\[\d+\]$/, '') + ' [' + pid + ']';
        if (mode === 'retrieve') {
            const row = rows.find(r => rowPid(r) === pid); if (!row) { toast('That loaned copy isn\'t on this tab.', true); return; }
            row.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.el.classList.add('hbs-arm-pulse'); setTimeout(() => row.el.classList.remove('hbs-arm-pulse'), 2400);
            armRowAction(row.el, 'retrieve', b => {
                if (b) { b.click(); toast('Confirm in Torn\'s pop-up (Yes).'); } else toast('Row found - tap Torn\'s Retrieve, then Yes.', true); });
            loanWatch('retrieve', iid, pid, 0); return;
        }
        const row = rows.find(rowAvail) || rows.find(r => rowPid(r) == null) || rows[0];
        row.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.el.classList.add('hbs-arm-pulse'); setTimeout(() => row.el.classList.remove('hbs-arm-pulse'), 2400);
        armRowAction(row.el, 'loan', b => {
            if (!b) { toast('Row found - tap Torn\'s Loan; member: ' + label, true); return; }
            b.click();
            let n = 0; const fill = () => { const f = row.el.querySelector('.loan-cont input[name="user"], .loan-cont input.ac-search');
                if (!f || f.offsetParent === null) { if (++n < 10) setTimeout(fill, 180); else toast('Type the member yourself: ' + label, true); return; }
                f.focus(); setNative(f, label); toast('Member filled (' + label + ') - pick them if a list shows, then press LOAN.'); };
            fill(); loanWatch('loan', iid, pid, 0);
        });
    }
    function loanWatch(mode, iid, pid, t) {
        if (t > 25) return;
        setTimeout(() => {
            if (onArmoury() && pageScrapeAllowed()) {
                const has = armRows().filter(r => r.iid === iid).some(r => rowPid(r) === pid);
                if ((mode === 'retrieve' && !has) || (mode === 'loan' && has)) {
                    const C = loanRead();
                    if (mode === 'loan') loanWrite({ missing: (C.missing || []).filter(m => !(m.item_id === iid && m.pid === pid)) });
                    else loanWrite({ unused: (C.unused || []).filter(e => !(e.iid === iid && e.pid === pid)) });
                    loanHighlight(); if (!collapsed && tab === 'oc') render(true); return;
                }
            }
            loanWatch(mode, iid, pid, t + 1);
        }, 1000);
    }
    let loanPageT = null;
    function loanPageWatch() {
        if (!/factions\.php/.test(location.href)) return;
        const sched = () => { clearTimeout(loanPageT); loanPageT = setTimeout(() => { if (me && (me.leader || me.loans)) loanHighlight(); }, 500); };
        new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
        window.addEventListener('hashchange', sched); window.addEventListener('focus', sched); sched();
    }

    async function chainSummaryHtml() {
        const C = await readOpt('m', 'db/chains.json');
        const L = ((C && C.chains) || []).map(c => [c, (c.m || []).find(r => num(r[0]) === me.id)]).filter(x => x[1]);
        if (!L.length) return sec('⛓ Your chain summary') + '<div class="hbs-hint">No chains on record for you yet.</div>';
        const hits = L.reduce((a, [, r]) => a + num(r[1]), 0), resp = L.reduce((a, [, r]) => a + num(r[2]), 0), rets = L.reduce((a, [, r]) => a + num(r[3]), 0);
        const most = L.reduce((a, x) => num(x[1][1]) > num(a[1][1]) ? x : a, L[0]);
        const bon = ((C && C.chains) || []).flatMap(c => (c.b || []).filter(b => num(b[1]) === me.id));
        const top = bon.reduce((a, b) => num(b[0]) > num(a) ? num(b[0]) : a, 0);
        const hasB = ((C && C.chains) || []).some(c => Array.isArray(c.b));
        return sec('⛓ Your chain summary') + `<div class="hbs-card"><div class="hbs-ctiles">${tiles([
            [int(hits), 'Chain hits', `${int(L.length)} chains`], [(hits / L.length).toFixed(1), 'Avg hits / chain'], [int(resp), 'Respect'],
            [int(rets), 'Retaliations'], [int(most[1][1]), 'Most in a chain', `${int(most[0].length)}-hit chain`],
            hasB ? [top ? int(top) : '-', 'Highest bonus', bon.length ? `${int(bon.length)} bonus hit${bon.length === 1 ? '' : 's'}` : 'none yet'] : null])}</div></div>`;
    }

    const RS_POOL_MAX = 25000, RS_DETAIL_MAX = 1000, RS_SHARED_FRESH = 24, RS_QUICK_V = 3;
    const RS_TTL = { quick: 6 * 3600e3, ff: 24 * 3600e3, ffNone: 6 * 3600e3 };
    const RS_NEAR = 0.15;
    const RS_CRIT0 = { minLevel: 15, minBs: 500000, maxBs: 0, minRwHits: 1, maxLastActionHrs: 24, requireNoFaction: true,
        minXanPerDay: 0, minRespect: 0, skipHospHrs: 0, must: { fac: true }, enemyFlag: 50,
        minStreak: 0, minAvgHrs: 0, minRespDay: 0, minAtkDay: 0, minRefDay: 0, fitScore: 75, nearScore: 50,
        w: { lvl: 1, bs: 3, rw: 2, la: 2, fac: 2, xpd: 1, resp: 1, stk: 1, avg: 1, rpd: 1, apd: 1, fpd: 1 } };
    const RS_CHECKS = [['lvl', 'Level', 'minLevel', 0, 'at least'], ['bs', 'Battle stats (est.)', 'minBs', 50000, ''], ['rw', 'Ranked war hits', 'minRwHits', 0, 'at least'],
        ['la', 'Last seen', 'maxLastActionHrs', 0, 'within (hours)'], ['fac', 'No faction', 'requireNoFaction', 0, ''], ['stk', 'Current streak', 'minStreak', 0, 'at least (days)'],
        ['avg', 'Play time / day', 'minAvgHrs', 0.5, 'at least (hours)'], ['xpd', 'Xanax / day', 'minXanPerDay', 0.1, 'at least'], ['resp', 'Respect earned', 'minRespect', 1000, 'at least'],
        ['rpd', 'Respect / day', 'minRespDay', 0.5, 'at least'], ['apd', 'Attacks won / day', 'minAtkDay', 0.1, 'at least'], ['fpd', 'Refills / day', 'minRefDay', 0.05, 'at least']];
    const RS_TPL0 = "Hi {name}! I'm recruiting for Heart Breakers. We're an active ranked-war faction and you look like a great fit. Interested in joining? Happy to answer any questions.";
    const rsCrit = () => { const s = store.get(K.rsCrit, {}) || {}; return Object.assign({}, RS_CRIT0, s, { w: Object.assign({}, RS_CRIT0.w, s.w || {}) }); };
    const perDay = (q, k) => (q && q[k] != null && q.age > 0) ? q[k] / q.age : null;
    const rsTpl = () => store.get(K.rsTpl, '') || RS_TPL0;
    const RS_SUBJ0 = 'Heart Breakers is recruiting';
    const rsSubj = () => store.get(K.rsSubj, '') || RS_SUBJ0;
    const rsRate = () => Math.max(10, Math.min(90, num(store.get(K.rsRate, 50)) || 50));
    const rsHubAuto = () => store.get(K.rsHubAuto, true) !== false;
    const rsHubPct = () => Math.max(0, Math.min(100, num(store.get(K.rsHubPct, 75))));
    const rsFf = () => String(store.get(K.ffKey, '') || '').trim();

    let rsDb = { v: 1, candidates: {} }, rsLoaded = false;
    const RS_BIG = (typeof PDA_httpGet === 'function' || typeof GM_setValue !== 'function') && typeof indexedDB !== 'undefined';
    let rsBigReady = !RS_BIG, rsBigWant = false, rsStoreErr = '';
    let rsIdbP = null;
    const rsIdb = () => rsIdbP || (rsIdbP = new Promise((res, rej) => {
        const q = indexedDB.open('hbs', 1);
        q.onupgradeneeded = () => { try { q.result.createObjectStore('kv'); } catch (e) {   } };
        q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error || new Error('database not available')); q.onblocked = () => rej(new Error('database blocked'));
    }));
    const rsIdbGetAll = keys => rsIdb().then(db => new Promise((res, rej) => {
        const out = {}, tx = db.transaction('kv', 'readonly'), st = tx.objectStore('kv');
        keys.forEach(k => { const g = st.get(k); g.onsuccess = () => { out[k] = g.result; }; });
        tx.oncomplete = () => res(out); tx.onerror = tx.onabort = () => rej(tx.error || new Error('read failed'));
    }));
    const rsIdbPut = pairs => rsIdb().then(db => new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite'), st = tx.objectStore('kv');
        Object.keys(pairs).forEach(k => { if (pairs[k] === undefined) st.delete(k); else st.put(pairs[k], k); });
        tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => rej(tx.error || new Error('save failed'));
    }));
    const rsStoreFail = e => { rsStoreErr = String((e && (e.name === 'QuotaExceededError' ? 'this device is out of storage space' : e.message || e.name)) || 'save failed'); console.warn(LOG, 'recruit storage:', rsStoreErr); };
    const rsSmallSet = (k, v) => { try { if (typeof GM_setValue === 'function') { GM_setValue(k, v); return true; } localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { rsStoreFail(e); return false; } };
    function rsLeaderLoad() {
        if (rsLoaded) return; rsLoaded = true;
        const d = store.get(K.rsDb, null); if (d && d.candidates) rsDb = d;
        rsPoolLoad();
        if (RS_BIG) rsBigLoad();
    }
    async function rsBigLoad() {
        try {
            const keys = [K.rsDb].concat(Array.from({ length: RS_SHARDS }, (_, i) => rsShardKey(i)));
            const got = await rsIdbGetAll(keys);
            const legacyDb = Object.keys(rsDb.candidates || {}).length, legacyPool = Object.keys(rsPool).length;
            const bd = got[K.rsDb];
            if (bd && bd.candidates) rsDb = Object.assign({}, bd, rsDb, { candidates: Object.assign({}, bd.candidates, rsDb.candidates || {}) });
            const merged = {};
            for (let i = 0; i < RS_SHARDS; i++) { const sh = got[rsShardKey(i)]; if (sh && typeof sh === 'object') Object.assign(merged, sh); }
            rsPool = Object.assign(merged, rsPool);
            rsShardSaved.fill('');
            rsBigReady = true;
            await rsBigWrite(true);
            if (legacyDb || legacyPool) { try { localStorage.removeItem(K.rsDb); localStorage.removeItem(K.rsPool); for (let i = 0; i < RS_SHARDS; i++) localStorage.removeItem(rsShardKey(i)); } catch (e) {   } }
            rsStoreErr = '';
        } catch (e) { rsBigReady = true; rsStoreFail(e); }
        if (!collapsed && tab === 'recruit' && rsView !== 'set') render(true);
    }
    let rsBigBusy = null;
    function rsBigWrite(withDb) {
        if (!rsBigReady) { rsBigWant = true; return Promise.resolve(false); }
        const pairs = {}, parts = Array.from({ length: RS_SHARDS }, () => ({})), js = [];
        for (const id in rsPool) parts[rsShardOf(id)][id] = rsPool[id];
        parts.forEach((p, i) => { const j = JSON.stringify(p); js[i] = j; if (j !== rsShardSaved[i]) pairs[rsShardKey(i)] = p; });
        if (withDb) pairs[K.rsDb] = rsDb;
        if (!Object.keys(pairs).length) return Promise.resolve(true);
        const run = () => rsIdbPut(pairs).then(() => { parts.forEach((p, i) => { if (rsShardKey(i) in pairs) rsShardSaved[i] = js[i]; }); rsStoreErr = ''; return true; }, e => { rsStoreFail(e); return false; });
        rsBigBusy = (rsBigBusy || Promise.resolve()).then(run, run);
        return rsBigBusy;
    }
    const RS_SHARDS = 16, rsShardKey = i => K.rsPool + '_' + i, rsShardOf = id => Number(id) % RS_SHARDS;
    const rsShardSaved = new Array(RS_SHARDS).fill('');
    let rsPool = {};
    function rsPoolLoad() {
        const old = store.get(K.rsPool, null);
        for (let i = 0; i < RS_SHARDS; i++) { const sh = store.get(rsShardKey(i), null); if (sh && typeof sh === 'object') { Object.assign(rsPool, sh); rsShardSaved[i] = JSON.stringify(sh); } }
        if (old && typeof old === 'object' && Object.keys(old).length) { Object.assign(rsPool, old); setTimeout(() => { rsPoolWrite(); store.set(K.rsPool, null); }, 0); }
    }
    function rsPoolWrite() {
        if (!rsLoaded) return;
        if (RS_BIG) { rsBigWrite(false); return; }
        const parts = Array.from({ length: RS_SHARDS }, () => ({}));
        for (const id in rsPool) parts[rsShardOf(id)][id] = rsPool[id];
        let ok = true;
        parts.forEach((p, i) => { const j = JSON.stringify(p); if (j !== rsShardSaved[i]) { if (rsSmallSet(rsShardKey(i), p)) rsShardSaved[i] = j; else ok = false; } });
        if (ok) rsStoreErr = '';
    }
    let rsSaveT = null, rsPoolT = null;
    const rsDbWrite = () => { if (!rsLoaded) return; if (RS_BIG) { rsBigWrite(true); return; } if (rsSmallSet(K.rsDb, rsDb)) rsStoreErr = ''; };
    const rsSave = () => { if (!rsLoaded) return; clearTimeout(rsSaveT); rsSaveT = setTimeout(() => { rsSaveT = null; rsDbWrite(); }, RS_BIG ? 200 : 500); };
    const rsPoolSave = () => { clearTimeout(rsPoolT); rsPoolT = setTimeout(() => { rsPoolT = null; rsPoolWrite(); }, RS_BIG ? 200 : 800); };
    const rsFlush = () => { if (!rsLoaded) return; if (rsPoolT) { clearTimeout(rsPoolT); rsPoolT = null; rsPoolWrite(); } if (rsSaveT) { clearTimeout(rsSaveT); rsSaveT = null; rsDbWrite(); } };
    window.addEventListener('pagehide', rsFlush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') rsFlush(); });
    const VCODE = { fit: 'f', near: 'n', fail: 'x', excl: 'e', '': '' }, VNAME = { f: 'fit', n: 'near', x: 'fail', e: 'excl', '': '' };
    const poolN = () => Object.keys(rsPool).length;
    function poolPut(pid, name, level) {
        pid = String(pid);
        const r = rsPool[pid];
        if (r) { if (name && !r[0]) r[0] = name; if (level != null && r[1] == null) r[1] = level; return false; }
        if (poolN() >= RS_POOL_MAX) {
            const old = Object.keys(rsPool).filter(k => !rsPool[k][4]).sort((a, b) => rsPool[a][7] - rsPool[b][7]).slice(0, 500);
            if (!old.length) return false;
            old.forEach(k => { delete rsPool[k]; });
        }
        rsPool[pid] = [name || '', level == null ? null : level, null, 0, 0, null, '', Date.now(), 0, 0];
        return true;
    }

    const xanPerDay = q => (q && q.xan != null && q.age > 0) ? q.xan / q.age : null;
    function rsEvaluate(c) {
        const cr = rsCrit(), q = c.quick, out = [];
        const nearMin = (v, min) => v >= min ? 'pass' : (v >= min * (1 - RS_NEAR) ? 'near' : 'fail');
        if (cr.minLevel > 0) out.push({ key: 'lvl', label: 'Lvl', value: q ? q.level : '?', state: q ? nearMin(q.level, cr.minLevel) : 'unknown' });
        if (cr.minBs > 0 || cr.maxBs > 0) { const bs = c.ff && c.ff.bs != null ? c.ff.bs : null;
            let st = 'unknown';
            if (bs != null) { st = cr.minBs > 0 ? nearMin(bs, cr.minBs) : 'pass';
                if (st === 'pass' && cr.maxBs > 0 && bs > cr.maxBs) st = bs <= cr.maxBs * (1 + RS_NEAR) ? 'near' : 'fail'; }
            out.push({ key: 'bs', label: 'BS', value: bs == null ? (c.ff ? 'no est.' : (rsFf() ? '?' : 'no key')) : ((c.ff.bsHuman || big(bs)) + ' est'), state: st }); }
        if (cr.minRwHits > 0) { const rw = q ? q.rwHits : null; out.push({ key: 'rw', label: 'RW hits', value: rw == null ? '?' : big(rw), state: rw == null ? 'unknown' : nearMin(rw, cr.minRwHits) }); }
        if (cr.maxLastActionHrs > 0) { let st = 'unknown', val = '?';
            if (q && q.lastActionTs) { const h = (Date.now() / 1000 - q.lastActionTs) / 3600; st = h <= cr.maxLastActionHrs ? 'pass' : (h <= cr.maxLastActionHrs * 2 ? 'near' : 'fail'); val = ago(q.lastActionTs); }
            out.push({ key: 'la', label: 'Seen', value: val, state: st }); }
        if (cr.requireNoFaction) out.push({ key: 'fac', label: 'Faction', value: q ? (q.factionId ? q.factionName || ('#' + q.factionId) : 'none') : '?', state: q ? (q.factionId ? 'fail' : 'pass') : 'unknown' });
        if (cr.minXanPerDay > 0) { const x = xanPerDay(q); out.push({ key: 'xpd', label: 'Xan/day', value: x == null ? '?' : x.toFixed(2), state: x == null ? 'unknown' : nearMin(x, cr.minXanPerDay) }); }
        if (cr.minRespect > 0) { const r = q ? q.respect : null; out.push({ key: 'resp', label: 'Respect', value: r == null ? '?' : big(r), state: r == null ? 'unknown' : nearMin(r, cr.minRespect) }); }
        if (cr.minStreak > 0) { const v = q ? q.streak : null; out.push({ key: 'stk', label: 'Streak', value: v == null ? '?' : int(v) + 'd', state: v == null ? 'unknown' : nearMin(v, cr.minStreak) }); }
        if (cr.minAvgHrs > 0) { const v = perDay(q, 'activity'); out.push({ key: 'avg', label: 'Play/day', value: v == null ? '?' : dur(v), state: v == null ? 'unknown' : nearMin(v / 3600, cr.minAvgHrs) }); }
        if (cr.minRespDay > 0) { const v = perDay(q, 'respect'); out.push({ key: 'rpd', label: 'Resp/day', value: v == null ? '?' : v.toFixed(1), state: v == null ? 'unknown' : nearMin(v, cr.minRespDay) }); }
        if (cr.minAtkDay > 0) { const v = perDay(q, 'attacksWon'); out.push({ key: 'apd', label: 'Wins/day', value: v == null ? '?' : v.toFixed(2), state: v == null ? 'unknown' : nearMin(v, cr.minAtkDay) }); }
        if (cr.minRefDay > 0) { const v = perDay(q, 'refills'); out.push({ key: 'fpd', label: 'Refills/day', value: v == null ? '?' : v.toFixed(2), state: v == null ? 'unknown' : nearMin(v, cr.minRefDay) }); }
        out.forEach(e => { e.w = Math.max(0, num(cr.w[e.key] != null ? cr.w[e.key] : 1)); });
        const must = cr.must || {}; out.forEach(e => { e.must = !!must[e.key]; });
        return out;
    }
    function rsExclusion(c, ev) {
        const q = c.quick; if (q && /federal/i.test(q.state || '')) return 'Federal jail';
        const cr = rsCrit();
        if (false && q && cr.skipHospHrs > 0 && /hospital/i.test(q.state || '') && q.stateUntil) { const h = (q.stateUntil - Date.now() / 1000) / 3600; if (h > cr.skipHospHrs) return `In hospital ${Math.round(h)}h`; }
        const bad = (ev || rsEvaluate(c)).filter(e => e.must && (e.state === 'fail' || e.state === 'near'));
        return bad.length ? 'Must-have: ' + bad.map(e => e.label).join(', ') : '';
    }
    function rsFit(c) {
        const ev = rsEvaluate(c), n = s => ev.filter(e => e.state === s).length;
        return { ev, pass: n('pass'), near: n('near'), fail: n('fail'), total: ev.length, excluded: c.quick ? rsExclusion(c, ev) : '', mustPending: ev.some(e => e.must && e.state === 'unknown') };
    }
    const rsPct = c => { const f = rsFit(c), W = f.ev.reduce((a, e) => a + e.w, 0);
        return W ? Math.round(1000 * f.ev.reduce((a, e) => a + e.w * (e.state === 'pass' ? 1 : e.state === 'near' ? 0.5 : 0), 0) / W) / 10 : 0; };
    const rsVerdict = c => { if (!c.quick) return ''; const f = rsFit(c); if (f.excluded) return 'excl';
        const sc = rsPct(c), cr = rsCrit(); return sc >= num(cr.fitScore) ? 'fit' : sc >= num(cr.nearScore) ? 'near' : 'fail'; };

    let rsLast = 0, rsBlocked = 0, rsStop = false;
    async function rsTorn(url) {
        for (let attempt = 0; attempt < 4; attempt++) {
            for (;;) { if (rsStop) throw new Error('stopped'); const at = Math.max(rsLast + 60000 / rsRate(), rsBlocked); if (Date.now() >= at) break; await sleep(Math.min(at - Date.now(), 1000)); }
            rsLast = Date.now();
            try { return await tornGet(url); }
            catch (e) { if (/too many/i.test(e.message || '')) { rsBlocked = Date.now() + 60000; rsSay('Torn rate limit hit - pausing 60s…'); continue; } throw e; }
        }
        throw new Error('Torn rate limit - try again later.');
    }
    async function rsQuick(id) {
        // [HB Suite] Torn API — Recruit Scout quick check: one player's profile + personal stats (v1, 1 call)
        const d = await rsTorn(`https://api.torn.com/user/${id}?selections=profile,personalstats`);
        const ps = d.personalstats || {}, fac = d.faction || {}, la = d.last_action || {}, st = d.status || {};
        const g = k => ps[k] == null ? null : num(ps[k]);
        return { name: d.name || '', level: num(d.level), age: num(d.age), factionId: num(fac.faction_id), factionName: fac.faction_name || '',
            lastActionTs: num(la.timestamp), state: st.state || '', stateUntil: num(st.until), respect: g('respectforfaction'),
            friends: d.friends == null ? null : num(d.friends), enemies: d.enemies == null ? null : num(d.enemies),
            rwHits: g('rankedwarhits'), xan: g('xantaken'), refills: g('refills'), attacksWon: g('attackswon'), activity: g('useractivity'),
            streak: g('activestreak'), bestStreak: g('bestactivestreak'), v: RS_QUICK_V, at: Date.now() };
    }
    const rsFfNeeded = c => !!(c && c.quick) && (!c.ff || Date.now() - c.ff.at > (c.ff.bs == null ? RS_TTL.ffNone : RS_TTL.ff));
    let rsFfNote = '';
    async function rsFlushFf(ids) {
        const key = rsFf(); if (!key) { rsFfNote = 'Battle stats: add your FFScouter key in ⚙ (Suite settings).'; return; }
        ids = ids.filter(id => rsFfNeeded(rsDb.candidates[id]));
        let found = 0, none = 0;
        for (let i = 0; i < ids.length; i += 200) {
            const chunk = ids.slice(i, i + 200);
            try {
                // [HB Suite] FFScouter API — Recruit Scout: battle-stat estimates for up to 200 scouted players (your FFScouter key)
                const rows = await new Promise((res, rej) => { const u = `https://ffscouter.com/api/v1/get-stats?key=${encodeURIComponent(key)}&targets=${chunk.join(',')}`;
                    const done = t => { try { res(JSON.parse(t)); } catch (e) { rej(new Error('FFScouter: bad response')); } };
                    if (typeof PDA_httpGet === 'function') { Promise.resolve(PDA_httpGet(u)).then(r => done((r && (r.responseText || r.response || r.body)) || '')).catch(() => rej(new Error('FFScouter unreachable'))); return; }
                    if (typeof GM_xmlhttpRequest === 'function') { GM_xmlhttpRequest({ method: 'GET', url: u, timeout: 20000, onload: r => done(r.responseText), onerror: () => rej(new Error('FFScouter unreachable')) }); return; }
                    fetch(u).then(r => r.text()).then(done).catch(() => rej(new Error('FFScouter unreachable'))); });
                if (!Array.isArray(rows)) throw new Error('FFScouter: ' + ((rows && (rows.error && (rows.error.message || rows.error))) || rows.message || 'unexpected answer'));
                const got = new Set();
                rows.forEach(r => { const c = r && rsDb.candidates[String(r.player_id)]; if (!c) return; got.add(String(r.player_id));
                    if (r.bs_estimate == null) none++; else found++;
                    c.ff = { bs: r.bs_estimate == null ? null : num(r.bs_estimate), bsHuman: r.bs_estimate_human || '', ff: r.fair_fight == null ? null : num(r.fair_fight), at: Date.now() }; });
                chunk.forEach(id => { if (!got.has(id) && rsDb.candidates[id]) { rsDb.candidates[id].ff = { bs: null, at: Date.now() }; none++; } });
            } catch (e) { rsFfNote = 'Battle stats: ' + e.message; return; }
            if (i + 200 < ids.length) await sleep(10000);
        }
        if (ids.length) rsFfNote = `Battle stats: ${found} found${none ? `, ${none} with no estimate` : ''}.`;
        rsSave();
    }

    // [HB Suite] Hub API — op "rcpool": the shared recruit pool (add scans / check results, look up, search)
    const rsHub = (b) => hub('rcpool', b);
    async function rsHubAdd(list) { for (let i = 0; i < list.length; i += 500) await rsHub({ do: 'add', players: list.slice(i, i + 500) }).catch(() => {}); }
    let rsHubOut = [], rsHubOutT = null;
    function rsMergeRow(c) {
        const q = c.quick || {};
        return { pid: Number(c.id), name: c.name || q.name || '', level: q.level, fac: q.factionId, la: q.lastActionTs, state: q.state,
            bs: c.ff && c.ff.bs != null ? Math.round(c.ff.bs) : null, pct: rsPct(c), verdict: rsVerdict(c), checked: q.at || null,
            contacted: c.contactedAt || (rsPool[c.id] && rsPool[c.id][8]) || null, data: c.quick ? rsPayload(c, false).data : null };
    }
    function rsHubResult(c) {
        rsHubOut.push(rsMergeRow(c));
        clearTimeout(rsHubOutT); rsHubOutT = setTimeout(rsHubFlush, rsHubOut.length >= 100 ? 0 : 4000);
    }
    async function rsHubFlush() { const l = rsHubOut.splice(0, 200); if (l.length) await rsHub({ do: 'merge', players: l }).catch(() => {}); if (rsHubOut.length) rsHubFlush(); }
    function rsAdopt(r) {
        const pid = String(r.pid); if (!rsPool[pid] && !poolPut(pid, r.name, r.level)) return;
        const p = rsPool[pid]; p[0] = r.name || p[0]; if (r.level != null) p[1] = num(r.level);
        if (r.contacted && num(r.contacted) > num(p[8])) p[8] = num(r.contacted);
        if (r.dnc != null) p[9] = r.dnc ? 1 : 0;
        if (r.checked && num(r.checked) > num(p[4])) { p[2] = r.fac == null ? null : num(r.fac); p[3] = num(r.la); p[4] = num(r.checked); p[5] = r.pct == null ? null : num(r.pct); p[6] = VCODE[r.verdict || ''] || ''; }
    }

    const rsN = () => Object.keys(rsDb.candidates).length;
    function rsNew(id, name) { return { _new: true, id: String(id), name: name || '', addedAt: Date.now(), quick: null, ff: null, deep: null, shortlisted: false, contacted: false, contactedAt: 0, note: '', error: '' }; }
    function rsFromHub(r) {
        const d = r && r.data; if (!d || d.level == null) return null;
        const c = rsDb.candidates[String(r.pid)] || rsNew(r.pid, r.name);
        const at = num(d.checkedAt) || num(r.checked) || Date.now();
        c.name = r.name || c.name;
        c.quick = { name: r.name || '', level: num(d.level), age: num(d.age), factionId: num(d.factionId), factionName: d.factionName || '', lastActionTs: num(d.lastActionTs),
            state: r.state || '', stateUntil: 0, respect: d.respect, friends: d.friends, enemies: d.enemies, rwHits: d.rwHits, xan: d.xan, refills: d.refills,
            attacksWon: d.attacksWon, activity: d.lifeAvgSec != null && d.age ? d.lifeAvgSec * d.age : null, streak: d.streak, bestStreak: d.bestStreak, v: RS_QUICK_V, at };
        if (d.bs != null || d.bsHuman) c.ff = { bs: d.bs == null ? null : num(d.bs), bsHuman: d.bsHuman || '', ff: d.ff == null ? null : num(d.ff), at };
        return c;
    }
    async function rsRescore(pids, say) {
        let n = 0, fit = 0, near = 0, nodata = 0;
        for (let i = 0; i < pids.length; i += 500) {
            let rows = [];
            try { rows = (await rsHub({ do: 'get', pids: pids.slice(i, i + 500).map(Number) })).rows || []; } catch (e) { break; }
            rows.forEach(r => { if (r.contacted || r.dnc != null) rsAdopt(Object.assign({}, r, { checked: null }));
                const c = rsFromHub(r); if (!c) { nodata++; return; }
                rsSettle(c, true); n++; const v = rsVerdict(c); if (v === 'fit') fit++; else if (v === 'near') near++; });
            if (say) rsSay(`Re-scoring with the new criteria… ${int(Math.min(i + 500, pids.length))} / ${int(pids.length)}`);
        }
        rsPoolSave(); rsSave();
        return { n, fit, near, nodata };
    }
    function rsSettle(c, noHub) {
        const v = rsVerdict(c), p = rsPool[c.id] || (poolPut(c.id, c.name, c.quick && c.quick.level), rsPool[c.id]);
        if (p) { const q = c.quick; p[0] = c.name || p[0]; p[1] = q.level; p[2] = q.factionId; p[3] = q.lastActionTs; p[4] = q.at; p[5] = rsPct(c); p[6] = VCODE[v]; }
        const keep = c.shortlisted || v === 'fit' || v === 'near';
        if (keep && c._new && rsN() > RS_DETAIL_MAX) { delete rsDb.candidates[c.id]; rsSay(`Scout list full (${RS_DETAIL_MAX}) - ${c.name || c.id} kept in the pool only.`); }
        else if (keep) { delete c._new; rsDb.candidates[c.id] = c; } else delete rsDb.candidates[c.id];
        if (!noHub) rsHubResult(c);
        rsPoolSave(); rsSave();
    }

    const rsQ = []; let rsRunning = false, rsProg = { done: 0, total: 0 }, rsStatus = '', rsErr = false;
    function rsSay(t, err) { rsStatus = t || ''; rsErr = !!err; const n = bodyEl && bodyEl.querySelector('[data-rsstatus]'); if (n) { n.textContent = rsStatus; n.classList.toggle('hbs-bad', rsErr); } }
    let rsDrawT = null; const rsRedraw = () => { if (rsDrawT) return; rsDrawT = setTimeout(() => { rsDrawT = null; if (!collapsed && tab === 'recruit' && rsView !== 'hub' && rsView !== 'set' && !cwBusy()) render(true); }, 1500); };
    function rsEnqueue(type, id) { id = String(id); if (rsQ.some(t => t.type === type && t.id === id)) return false; rsQ.push({ type, id }); rsProg.total++; return true; }
    async function rsRun() {
        if (rsRunning || !rsQ.length) return;
        if (!getKey()) { rsSay('Add your Torn API key in ⚙ first.', true); return; }
        rsRunning = true; rsStop = false; if (rsView !== 'set') render(true);
        const ffIds = [], runIds = new Set();
        try {
            while (rsQ.length && !rsStop) {
                const t = rsQ.shift();
                const c = rsDb.candidates[t.id] || rsNew(t.id, (rsPool[t.id] || [])[0]);
                rsSay(`Checking ${rsProg.done + 1}/${rsProg.total}…`);
                try {
                    if (t.type === 'quick' || !(c.quick && c.quick.v === RS_QUICK_V && Date.now() - c.quick.at < RS_TTL.quick)) {
                        c.quick = await rsQuick(c.id); if (c.quick.name) c.name = c.quick.name; c.error = '';
                        if (rsFfNeeded(c)) ffIds.push(c.id);
                    }
                    rsDb.candidates[c.id] = c; runIds.add(c.id);
                } catch (e) {
                    if (e.message === 'stopped') break;
                    if (/key|access/i.test(e.message || '')) { rsSay(e.message, true); rsQ.length = 0; break; }
                    c.error = e.message || 'Check failed.'; if (rsDb.candidates[c.id]) rsDb.candidates[c.id] = c;
                }
                rsProg.done++;
                if (ffIds.length >= 200) { const ids = ffIds.splice(0); await rsFlushFf(ids); ids.forEach(id => { const x = rsDb.candidates[id]; if (x && x.quick && x.id !== c.id) rsSettle(x); }); }
                if (c.quick && !c.error) rsSettle(c);
                rsRedraw();
            }
            if (ffIds.length) { const ids = ffIds.splice(0); await rsFlushFf(ids); ids.forEach(id => { const x = rsDb.candidates[id]; if (x && x.quick && runIds.has(id)) rsSettle(x); }); }
            if (!rsStop && !rsErr) rsSay(`Done - ${rsProg.done} checked.`);
            if (!rsStop) await rsAutoHub();
            if (rsStop) rsSay('Stopped.');
        } finally { rsRunning = false; rsQ.length = 0; rsProg = { done: 0, total: 0 }; rsSave(); rsPoolSave(); rsHubFlush(); if (rsView !== 'set') render(true); }
    }

    function rsCollect(passive) {
        rsLeaderLoad();
        const found = new Map();
        const cur = (() => { const c = cache['m:db/members.json'], M = c && c.data; return new Set(((M && M.members) || []).filter(m => m.current).map(m => String(m.id))); })();
        document.querySelectorAll('a[href*="profiles.php?XID="]').forEach(a => {
            if (a.closest('#hbs-panel')) return;
            if (passive && a.closest('#chatRoot, [id*="chat" i], [class*="chat" i]')) return;
            const m = a.href.match(/XID=(\d+)/); if (!m) return;
            const name = (a.textContent || '').trim().replace(/\s*\[\d+\]\s*$/, '');
            let lvl = null, fac = null;
            const row = a.closest('li, tr, [class*="row"], [class*="user-info"]');
            if (row && row.textContent.length < 600) {
                const lv = row.querySelector('[class*="level"] .value, [class*="level"]');
                const t = (lv && lv.textContent) || row.textContent, mm = t.match(/(?:Level|Lvl\.?|LV)\s*:?\s*(\d{1,3})\b/i) || (lv && t.match(/\b(\d{1,3})\b/));
                if (mm && num(mm[1]) >= 1 && num(mm[1]) <= 100) lvl = num(mm[1]);
                const fl = row.querySelector('a[href*="factions.php?step=profile"]'), fm = fl && fl.href.match(/ID=(\d+)/i);
                if (fm) fac = num(fm[1]);
            }
            if (passive && (fac || cur.has(m[1]))) return;
            const was = found.get(m[1]);
            if (!was || (!was.name && name) || (was.level == null && lvl != null) || (was.fac == null && fac))
                found.set(m[1], { name: name || (was && was.name) || '', level: lvl != null ? lvl : (was && was.level), fac: fac || (was && was.fac) || null });
        });
        if (me) found.delete(String(me.id));
        return found;
    }
    function rsPoolAdd(found, onlyNew) {
        let added = 0; const up = [];
        found.forEach((v, id) => {
            const isNew = poolPut(id, v.name, v.level); if (isNew) added++;
            const p = rsPool[id]; if (p && v.fac && p[2] == null) p[2] = v.fac;
            if (p && (isNew || !onlyNew)) up.push({ pid: Number(id), name: v.name, level: v.level });
        });
        if (found.size) { rsPoolSave(); rsDncAt = 0; }
        if (up.length) rsHubAdd(up);
        return added;
    }
    function rsScan() {
        const found = rsCollect(false), added = rsPoolAdd(found, false);
        rsSay(found.size ? `Found ${found.size} players - ${added} new in the pool (${int(poolN())} / ${int(RS_POOL_MAX)}), sent to the Hub pool.` : 'No player links on this page.', !found.size);
        render(true);
    }

    let rsPassT = null, rsPassN = 0, rsPassUp = [], rsPassSentAt = 0, rsPassUrl = '', rsPassSig = '';
    const rsPassOn = () => !!store.get(K.rsPassive, false) && !!me && !!me.leader && modOn('recruit');
    function rsPassRun() {
        rsPassT = null;
        if (!rsPassOn() || !pageScrapeAllowed() || /factions\.php/.test(location.href)) return;
        const found = rsCollect(true);
        const sig = [...found.keys()].join(','); if (sig === rsPassSig && !rsPassUp.length) return;
        rsPassSig = sig;
        let added = 0;
        found.forEach((v, id) => {
            if (rsPool[id]) { const p = rsPool[id]; if (v.level != null && p[1] == null) p[1] = v.level; return; }
            if (poolPut(id, v.name, v.level)) { added++; rsPassUp.push({ pid: Number(id), name: v.name, level: v.level }); }
        });
        if (added) { rsPassN += added; rsPoolSave(); rsDncAt = 0; if (!collapsed && tab === 'recruit' && rsView === 'pool') render(true); }
        if (rsPassUp.length && Date.now() - rsPassSentAt >= 60000) { rsPassSentAt = Date.now(); rsHubAdd(rsPassUp.splice(0)); }
        else if (rsPassUp.length) setTimeout(rsPassSoon, 60000 - (Date.now() - rsPassSentAt) + 50);
    }
    function rsPassSoon() { if (!rsPassT) rsPassT = setTimeout(rsPassRun, 1500); }
    function rsPassWatch() {
        if (rsPassWatch.on) return; rsPassWatch.on = true;
        new MutationObserver(() => { if (rsPassOn()) rsPassSoon(); })
            .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href'] });
        ['hashchange', 'popstate', 'focus', 'visibilitychange'].forEach(ev => window.addEventListener(ev, () => { if (rsPassOn()) rsPassSoon(); }));
        setInterval(() => { if (!rsPassOn()) return; if (location.href !== rsPassUrl) { rsPassUrl = location.href; rsPassSoon(); } }, 2000);
        setInterval(() => { if (rsPassOn()) rsPassSoon(); }, 5000);
        rsPassSoon();
    }

    const RS_ATK_PAGES = 10;
    async function rsPullAttacks() {
        if (rsRunning) return;
        const st = store.get(K.rsAtk, null) || {};
        let from = num(st.to) ? num(st.to) + 1 : Math.floor(Date.now() / 1000) - 7 * 86400, last = num(st.to) || 0, pages = 0, attacks = 0, more = false;
        const found = new Map(), seen = new Set();
        rsRunning = true; rsStop = false; rsSay('Reading the faction attack log…'); render(true);
        try {
            for (; pages < RS_ATK_PAGES; ) {
                // [HB Suite] Torn API — Recruit: one page of the faction attack log (v2 faction/attacks, 100 attacks, oldest first)
                const d = await rsTorn(`https://api.torn.com/v2/faction/attacks?limit=100&sort=ASC&from=${from}`);
                const L = (d && d.attacks) || []; pages++;
                let fresh = 0;
                L.forEach(a => {
                    if (!a || seen.has(a.id)) return; seen.add(a.id); fresh++; attacks++;
                    last = Math.max(last, num(a.ended || a.started));
                    [a.attacker, a.defender].forEach(p => {
                        if (!p || !p.id) return;
                        const fid = p.faction && p.faction.id ? num(p.faction.id) : 0;
                        if (fid === FACTION_ID || (me && num(p.id) === me.id)) return;
                        found.set(String(p.id), { name: p.name || '', level: p.level != null ? num(p.level) : null, fac: fid });
                    });
                });
                rsSay(`Reading the faction attack log… ${int(attacks)} attacks`);
                if (L.length < 100 || !fresh) break;
                from = last;
                if (pages >= RS_ATK_PAGES) more = true;
            }
            let added = 0;
            found.forEach((v, id) => { if (poolPut(id, v.name, v.level)) added++; const p = rsPool[id]; if (p) { if (v.level != null) p[1] = v.level; if (!p[4]) p[2] = v.fac; } });
            if (found.size) { rsPoolSave(); rsDncAt = 0; rsHubAdd([...found].map(([id, v]) => ({ pid: Number(id), name: v.name, level: v.level }))); }
            store.set(K.rsAtk, { to: last || num(st.to), at: Date.now(), n: num(st.n) + attacks });
            rsSay(`Attack log: ${int(attacks)} new attacks read, ${int(found.size)} outside players (${int(added)} new in the pool, ${int([...found.values()].filter(v => !v.fac).length)} with no faction).${more ? ' More waiting - tap again.' : ''}`);
        } catch (e) { rsSay('Attack log: ' + e.message, true); }
        finally { rsRunning = false; render(true); }
    }

    let rsPf = Object.assign({ lmin: '', lmax: '', nofac: true, todo: true, nocont: true }, store.get(K.rsPf, {}) || {});
    const rsContacted = id => { const p = rsPool[id], c = rsDb.candidates[id]; return !!((p && p[8]) || (c && c.contactedAt)); };
    const rsDnc = id => !!(rsPool[id] && rsPool[id][9]);
    let rsDncAt = 0;
    async function rsDncSync() {
        if (Date.now() - rsDncAt < 300000) return; rsDncAt = Date.now();
        try { const r = await rsHub({ do: 'dnc' }); const set = new Set((r.pids || []).map(String));
            Object.keys(rsPool).forEach(id => { rsPool[id][9] = set.has(id) ? 1 : 0; }); rsPoolSave(); } catch (e) { rsDncAt = 0; }
    }
    const rsPoolRows = () => Object.entries(rsPool).filter(([, p]) => {
        if (rsPf.lmin !== '' && (p[1] == null || p[1] < num(rsPf.lmin))) return false;
        if (rsPf.lmax !== '' && (p[1] == null || p[1] > num(rsPf.lmax))) return false;
        if (rsPf.nofac && p[2] != null && p[2] !== 0) return false;
        if (rsPf.todo && p[4] && Date.now() - p[4] < RS_TTL.quick) return false;
        if (rsPf.nocont && p[8]) return false;
        if (p[9]) return false;
        return true; });
    async function rsRecheckFailed() {
        const keep = rsPf.todo; rsPf.todo = false; const rows = rsPoolRows(); rsPf.todo = keep;
        const todo = rows.filter(([id, p]) => p[4] && ['x', 'n', 'e'].includes(p[6]) && !rsDnc(id) && !(rsPf.nocont && rsContacted(id))).map(([id]) => id);
        if (!todo.length) { rsSay('No failed players in the pool match the filters.'); return; }
        if (!confirm(`Re-check ${todo.length} players who didn't fit?\nUses ${todo.length} Torn API calls (~${Math.ceil(todo.length / rsRate())} min at ${rsRate()}/min).`)) return;
        todo.forEach(id => rsEnqueue('quick', id)); rsRun();
    }
    async function rsCheckNext(n) {
        const pick = rsPoolRows().sort((a, b) => num(b[1][1]) - num(a[1][1]) || b[1][7] - a[1][7]).slice(0, n).map(([id]) => id);
        if (!pick.length) { rsSay('Nobody in the pool matches - scan a page or load from the Hub.'); return; }
        rsSay('Asking the Hub who was checked already…');
        let shared = 0;
        try {
            const rows = [];
            for (let i = 0; i < pick.length; i += 500) rows.push(...((await rsHub({ do: 'get', pids: pick.slice(i, i + 500).map(Number) })).rows || []));
            rows.forEach(x => { if (x.contacted || x.dnc) rsAdopt(x);
                if (x.checked && Date.now() - num(x.checked) < RS_SHARED_FRESH * 3600e3) {
                    const c = rsFromHub(x); if (c) rsSettle(c, true); else rsAdopt(x); shared++; } });
        } catch (e) {   }
        const todo = pick.filter(id => !(rsPool[id] && rsPool[id][4] && Date.now() - rsPool[id][4] < RS_SHARED_FRESH * 3600e3) && !(rsPf.nocont && rsContacted(id)) && !rsDnc(id));
        rsPoolSave();
        if (!todo.length) { rsSay(`All ${pick.length} were checked by a leader in the last ${RS_SHARED_FRESH} h - taken from the Hub (no Torn calls).`); render(true); return; }
        if (!confirm(`Check ${todo.length} players?${shared ? `\n(${shared} more were already checked by a leader - taken from the Hub.)` : ''}\nUses ${todo.length} Torn API calls (~${Math.ceil(todo.length / rsRate())} min at ${rsRate()}/min).`)) { render(true); return; }
        todo.forEach(id => rsEnqueue('quick', id)); rsRun();
    }
    async function rsExport(which) {
        const rows = which === 'scout' ? Object.values(rsDb.candidates).filter(c => c.quick).map(rsMergeRow)
            : Object.entries(rsPool).map(([id, p]) => ({ pid: Number(id), name: p[0], level: p[1], fac: p[4] ? p[2] : null, la: p[4] ? p[3] : null,
                checked: p[4] || null, pct: p[4] ? p[5] : null, verdict: VNAME[p[6]] || '', contacted: p[8] || null }));
        if (!rows.length) { rsSay('Nothing to export.'); return; }
        if (!confirm(`Export ${rows.length} players from your ${which === 'scout' ? 'scout list' : 'pool'} to the Hub pool?\nNo Torn API calls.`)) return;
        let done = 0;
        try { for (let i = 0; i < rows.length; i += 200) { await rsHub({ do: 'merge', players: rows.slice(i, i + 200) }); done += Math.min(200, rows.length - i); rsSay(`Exporting… ${int(done)} / ${int(rows.length)}`); } }
        catch (e) { rsSay(`Export stopped at ${int(done)}: ${e.message}`, true); return; }
        rsHubStatsAt = 0; rsSay(`Exported ${int(done)} players to the Hub pool.`); render(true);
    }
    let rsHubOff = 0, rsHubTot = null;
    async function rsLoadHub(more) {
        rsHubOff = more ? rsHubOff : 0;
        rsSay('Searching the Hub pool…');
        try {
            const r = await rsHub({ do: 'search', lvl_min: rsPf.lmin === '' ? null : num(rsPf.lmin), lvl_max: rsPf.lmax === '' ? null : num(rsPf.lmax),
                fac: rsPf.nofac ? 'none' : 'any', checked: rsPf.todo ? 'stale' : 'any', stale_days: 1, uncontacted: !!rsPf.nocont, sort: 'level', limit: 500, offset: rsHubOff });
            (r.rows || []).forEach(rsAdopt); rsHubOff += (r.rows || []).length; rsHubTot = r.total; rsPoolSave();
            rsSay(`Loaded ${int((r.rows || []).length)} from the Hub pool (${int(rsHubOff)} of ${int(r.total)} matching).`);
        } catch (e) { rsSay(e.message, true); }
        render(true);
    }

    function rsPayload(c, manual) {
        const q = c.quick || {}, f = rsFit(c);
        return { pid: Number(c.id), name: c.name || '', manual: !!manual, data: {
            level: q.level, age: q.age, factionId: q.factionId, factionName: q.factionName, lastActionTs: q.lastActionTs, rwHits: q.rwHits, xan: q.xan, refills: q.refills,
            attacksWon: q.attacksWon, streak: q.streak, bestStreak: q.bestStreak, lifeAvgSec: q.activity != null && q.age > 0 ? Math.round(q.activity / q.age) : null,
            bs: c.ff ? c.ff.bs : null, bsHuman: c.ff ? (c.ff.bsHuman || '') : '', ff: c.ff ? c.ff.ff : null,
            activity: null, respect: q.respect, friends: q.friends, enemies: q.enemies, xpd: xanPerDay(q),
            fit: { pass: f.pass, total: f.total, pct: rsPct(c), checks: f.ev.map(e => ({ key: e.key, label: e.label, value: String(e.value), state: e.state })) },
            checkedAt: q.at || null, ver: 'Suite ' + VERSION } };
    }
    const rsDataTs = c => Math.max(c.quick ? c.quick.at : 0, c.ff ? c.ff.at : 0);
    async function rsSendHub(list, manual) {
        list = list.filter(c => c && c.quick); let sent = 0, removed = 0;
        for (let i = 0; i < list.length; i += 100) {
            const chunk = list.slice(i, i + 100);
            // [HB Suite] Hub API — POST /rc/push: scouted recruits to the leaders' Recruitment list (your pid + faction, no key)
            const r = await postTo('/rc/push', { pid: me.id, faction: FACTION_ID, recruits: chunk.map(c => rsPayload(c, manual)) });
            const gone = new Set((r.removed || []).map(String));
            chunk.forEach(c => { if (gone.has(c.id)) { c.hubRemoved = true; removed++; } else { c.hubAt = Date.now(); c.hubRemoved = false; sent++; } });
        }
        rsSave(); return { sent, removed };
    }
    async function rsAutoHub() {
        if (!rsHubAuto()) return;
        const due = Object.values(rsDb.candidates).filter(c => { if (!c.quick || c.hubRemoved || rsPct(c) < rsHubPct() || (c.hubAt && c.hubAt >= rsDataTs(c))) return false;
            const f = rsFit(c); return !f.excluded && !f.mustPending; });
        if (!due.length) return;
        try { const r = await rsSendHub(due, false); rsSay(`Done - ${r.sent} sent to the Hub's Recruitment list (score ${rsHubPct()}+)${r.removed ? `, ${r.removed} skipped (removed on the Hub)` : ''}.`); }
        catch (e) { rsSay(e.message, true); }
    }

    function rsMsg(c) {
        const q = c.quick || {}, bs = c.ff && c.ff.bs != null ? (c.ff.bsHuman || big(c.ff.bs)) : '';
        const fill = t => t.replace(/\{name\}/g, c.name || 'there').replace(/\{level\}/g, q.level || '').replace(/\{id\}/g, c.id).replace(/\{bs\}/g, bs);
        const text = fill(rsTpl()), subject = fill(rsSubj());
        const html = String(text).replace(/\r\n?/g, '\n').split('\n').map(l => esc(l).replace(/https?:\/\/[^\s<]+/g, u => { const tail = (u.match(/[).,!?;:]+$/) || [''])[0], url = tail ? u.slice(0, -tail.length) : u; return `<a href="${url}">${url}</a>${tail}`; })).join('<br>');
        const p = rsPool[c.id] || (poolPut(c.id, c.name, c.quick && c.quick.level), rsPool[c.id]); if (p) p[8] = Date.now();
        c.contacted = true; c.contactedAt = Date.now();
        clearTimeout(rsPoolT); clearTimeout(rsSaveT); rsPoolT = rsSaveT = null; rsPoolWrite(); rsDbWrite();
        rsHub({ do: 'contact', pid: Number(c.id), name: c.name || '' }).catch(() => {});
        store.set(K.mailFill, { pid: Number(c.id), subject, html, text, at: Date.now() });
        copyRich(html, text).then(ok => { rsSay(`Opening the mail to ${c.name || c.id} - subject and message are filled in for you; check it and press Send yourself.${ok ? ' (Also copied, in case the page needs a paste.)' : ''}`); });
        const mu = mailUrl(c.id, subject, html, text);
        const w = window.open(mu, '_blank'); if (!w) location.href = mu;
    }

    const RS_SHARED_KEYS = [[K.rsCrit, 'crit'], [K.rsTpl, 'tpl'], [K.rsSubj, 'subj'], [K.rsHubAuto, 'hubAuto'], [K.rsHubPct, 'hubPct']];
    const rsSetLocal = () => Object.fromEntries(RS_SHARED_KEYS.map(([k, n]) => [n, store.get(k, null)]));
    function rsSetDiff(a, b) {
        a = a || {}; b = b || {}; const out = [], A = a.crit || {}, B = b.crit || {};
        const name = Object.fromEntries(RS_CHECKS.map(c => [c[2], c[1]]));
        Object.assign(name, { maxBs: 'Max battle stats', fitScore: 'Fit score', nearScore: 'Near score', enemyFlag: 'Enemy flag', skipHospHrs: 'Skip hospital (h)', minBs: 'Min battle stats' });
        Object.keys(Object.assign({}, A, B)).forEach(k => {
            if (k === 'w' || k === 'must') return;
            if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) out.push(`${name[k] || k} ${A[k] == null ? '-' : A[k]} → ${B[k] == null ? '-' : B[k]}`); });
        const lab = Object.fromEntries(RS_CHECKS.map(c => [c[0], c[1]]));
        Object.keys(Object.assign({}, A.w, B.w)).forEach(k => { const x = (A.w || {})[k], y = (B.w || {})[k]; if (x !== y) out.push(`weight ${lab[k] || k} ${x == null ? '-' : x} → ${y == null ? '-' : y}`); });
        Object.keys(Object.assign({}, A.must, B.must)).forEach(k => { const x = !!(A.must || {})[k], y = !!(B.must || {})[k]; if (x !== y) out.push(`${lab[k] || k} ${y ? 'now a must' : 'no longer a must'}`); });
        if ((a.tpl || '') !== (b.tpl || '')) out.push('message text'); if ((a.subj || '') !== (b.subj || '')) out.push('mail subject');
        if (a.hubAuto !== b.hubAuto || a.hubPct !== b.hubPct) out.push('Hub-list auto-send');
        return out;
    }
    let rsSetAtTry = 0;
    async function rsSyncSettings(force) {
        if (!me || !me.leader || (!force && Date.now() - rsSetAtTry < 60000)) return;
        rsSetAtTry = Date.now();
        let r; try { r = await hub('rcset', { do: 'get' }); } catch (e) { return; }      // [HB Suite] Hub API — op "rcset" get (leaders)
        if (!r || !r.data || num(r.updated) <= num(store.get(K.rsSetAt, 0))) return;
        const before = rsSetLocal();
        RS_SHARED_KEYS.forEach(([k, n]) => store.set(k, r.data[n] == null ? (k === K.rsCrit ? {} : k === K.rsHubAuto ? true : k === K.rsHubPct ? 75 : '') : r.data[n]));
        store.set(K.rsSetAt, num(r.updated));
        Object.values(rsDb.candidates).forEach(c => { if (c.quick && rsPool[c.id]) { rsPool[c.id][5] = rsPct(c); rsPool[c.id][6] = VCODE[rsVerdict(c)]; } }); rsPoolSave();
        if (num(r.by_pid) !== me.id && store.get(K.rsSetAt0, 0)) {
            const diff = rsSetDiff(before, r.data);
            store.set(K.rsSetNote, { by: r.by || 'A leader', at: num(r.updated), diff: diff.slice(0, 12) });
            toast(`⚙ Recruit settings changed by ${r.by || 'a leader'}${diff.length ? ': ' + diff.slice(0, 3).join(', ') + (diff.length > 3 ? '…' : '') : ''}`, true);
        }
        store.set(K.rsSetAt0, 1);
        if (!collapsed && tab === 'recruit' && rsView !== 'set') render(true);
    }
    async function rsUploadSettings(force) {
        const r = await hub('rcset', { do: 'put', data: rsSetLocal(), base: num(store.get(K.rsSetAt, 0)), force: !!force });   // [HB Suite] Hub API — op "rcset" put
        if (r && r.conflict) {
            if (!confirm(`${r.by || 'Another leader'} changed the shared recruit settings after you opened them (${fmtDT(Math.floor(num(r.updated) / 1000))} ${tzTag()}).\nSave yours over theirs?`)) {
                store.set(K.rsSetAt, 0); await rsSyncSettings(true); return false; }
            return rsUploadSettings(true);
        }
        store.set(K.rsSetAt, num(r.updated)); store.set(K.rsSetAt0, 1); return true;
    }

    function mailUrl(pid, subject, html, text) {
        let q = '';
        try { q = btoa(unescape(encodeURIComponent(JSON.stringify({ s: subject || '', h: html || '', t: text || '' })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { q = ''; }
        return 'https://www.torn.com/messages.php' + (q ? '?hbm=' + q : '') + '#/p=compose&XID=' + Number(pid);
    }
    function mailFromUrl() {
        const m = /[?&]hbm=([A-Za-z0-9_-]+)/.exec(location.search); if (!m) return null;
        try { const b = m[1].replace(/-/g, '+').replace(/_/g, '/'); const o = JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))));
            const x = /XID=(\d+)/.exec(location.hash); return x ? { pid: num(x[1]), subject: String(o.s || ''), html: String(o.h || ''), text: String(o.t || ''), at: Date.now(), url: 1 } : null; } catch (e) { return null; }
    }
    const copyRichQuick = (h, t) => Promise.race([copyRich(h, t).catch(() => false), new Promise(r => setTimeout(() => r(false), 1200))]);
    function rsSetInput(el, v) {
        try { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
              Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); } catch (e) { el.value = v; }
        ['input', 'keyup', 'change'].forEach(t => { try { el.dispatchEvent(new Event(t, { bubbles: true })); } catch (e) {   } });
    }
    let mailUrlDone = '';
    function rsMailFill() {
        const U = mailUrlDone === location.href ? null : mailFromUrl();
        const P = U || store.get(K.mailFill, null);
        if (U) mailUrlDone = location.href;
        if (!P || Date.now() - num(P.at) > 600000) return;
        if (!/messages\.php/.test(location.href) || !/compose/i.test(location.hash) || !new RegExp('XID=' + P.pid + '(\\D|$)').test(location.hash)) return;
        let tries = 0, okAt = 0, refills = 0;
        const vis = e => !!(e && e.getClientRects().length);
        const plainTxt = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
        const want = plainTxt(P.html || P.text).slice(0, 20);
        const run = () => {
            if (document.hidden) { setTimeout(run, 800); return; }
            const subj = [...document.querySelectorAll('input[type="text"], input:not([type])')].find(i => vis(i) && !i.closest('#hbs-panel')
                && /subject/i.test((i.name || '') + ' ' + (i.id || '') + ' ' + (i.placeholder || '') + ' ' + (i.getAttribute('aria-label') || '') + ' ' + (i.className || '')));
            const ed = [...document.querySelectorAll('.mce-content-body[contenteditable="true"]')].find(e => vis(e) && !e.closest('#hbs-panel') && !e.closest('[class*="chat"]'));
            const ifr = [...document.querySelectorAll('iframe')].find(f => { try { return vis(f) && f.contentDocument && f.contentDocument.body && f.contentDocument.body.isContentEditable; } catch (e) { return false; } });
            const ta = !ed && !ifr && tries > 10 && !document.querySelector('.mce-content-body, [class*="editorContent"]')
                ? [...document.querySelectorAll('textarea')].find(t => vis(t) && !t.closest('#hbs-panel') && !t.closest('[class*="chat"]') && !/source|hidden/i.test(t.className || '')) : null;
            const subjOk = !P.subject || (subj && subj.value === P.subject);
            const bodyNow = ed ? ed.textContent : ifr ? ifr.contentDocument.body.textContent : ta ? ta.value : '';
            const bodyOk = !want || plainTxt(bodyNow).indexOf(want) === 0 || plainTxt(bodyNow).includes(want);
            if (subj && !subjOk) { rsSetInput(subj, P.subject); if (okAt) refills++; }
            if (!bodyOk) {
                if (ed) { ed.focus(); ed.innerHTML = P.html || esc(P.text).replace(/\n/g, '<br>'); ed.dispatchEvent(new Event('input', { bubbles: true })); if (okAt) refills++; }
                else if (ifr) { const bd = ifr.contentDocument.body; bd.innerHTML = P.html; bd.dispatchEvent(new Event('input', { bubbles: true })); if (okAt) refills++; }
                else if (ta) { rsSetInput(ta, P.text); if (okAt) refills++; }
            }
            const gotS = !!subj, gotB = !!(ed || ifr || ta);
            if (gotS && gotB && !okAt) {
                okAt = Date.now();
                toast('✉ Subject and message filled in - check it and press Send.');
            }
            if (okAt && Date.now() - okAt > 4000) { store.set(K.mailFill, null); return; }
            if (!okAt && ++tries > 30) {
                store.set(K.mailFill, null);
                toast(gotS || gotB ? `✉ ${gotS ? 'Subject' : 'Message'} filled in - paste the rest (it was copied).` : '✉ Couldn\'t find the mail form - paste the copied message.', true);
                return;
            }
            setTimeout(run, okAt ? 500 : 700);
        };
        setTimeout(run, 400);
    }
    let hbFillDone = '';
    async function hbFillPull() {
        if (!/[?&]hbfill=1/.test(location.search)) return;
        const chat = /profiles\.php/.test(location.pathname), mail = /messages\.php/.test(location.pathname);
        const pid = Number(((chat ? location.search : location.hash).match(/XID=(\d+)/) || [])[1]);
        if (!pid || !(chat || mail) || hbFillDone === location.href) return;
        hbFillDone = location.href;
        // [HB Suite] Hub API — op "notify_fill": the message OC Management saved for you + this member (read once)
        const r = await hub('notify_fill', { pid }).catch(() => null), F = r && r.fill;
        if (!F) return;
        if (chat) { store.set(K.chatFill, { pid, text: F.chat || '', at: Date.now() }); ocChatFill(); }
        else { store.set(K.mailFill, { pid, subject: F.subject || '', html: F.html || '', text: F.mail || '', at: Date.now() }); rsMailFill(); }
    }
    setTimeout(() => { hbFillPull().catch(() => {}); }, 300);
    window.addEventListener('hashchange', () => { hbFillPull().catch(() => {}); });
    window.addEventListener('hashchange', rsMailFill);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', rsMailFill); else setTimeout(rsMailFill, 0);

    let rsView = store.get(K.rsView, 'pool'), rsList = 'all', rsSort = store.get(K.rsSort, 'fit');
    const RS_PAGE = 30;
    const rsShow = { pool: RS_PAGE, scout: RS_PAGE };
    const rsShowReset = () => { rsShow.pool = RS_PAGE; rsShow.scout = RS_PAGE; };
    const pgMore = (key, shown, total, loading) => shown < total
        ? `<div class="hbs-pgmore" data-pgmore="${key}"><button type="button" class="hbs-btn hbs-ghost"${loading ? ' disabled' : ''}>${loading ? 'Loading…' : `Show ${Math.min(RS_PAGE, total - shown)} more`}</button><small>${int(shown)} of ${int(total)} · scroll for more</small></div>`
        : (total > RS_PAGE ? `<div class="hbs-pgend">All ${int(total)} shown</div>` : '');
    let pgIO = null;
    function pgBind(onMore) {
        if (pgIO) { try { pgIO.disconnect(); } catch (e) {   } pgIO = null; }
        const el = bodyEl.querySelector('[data-pgmore]'); if (!el) return;
        let fired = false; const go = () => { if (fired) return; fired = true; if (pgIO) { pgIO.disconnect(); pgIO = null; } onMore(el.dataset.pgmore); };
        const b = el.querySelector('button'); if (b) b.addEventListener('click', go);
        if ('IntersectionObserver' in window) {
            try { pgIO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) go(); }, { root: bodyEl, rootMargin: '0px 0px 400px 0px' }); pgIO.observe(el); } catch (e) { pgIO = null; }
        }
    }
    async function recruitHtml() {
        rsLeaderLoad();
        if (!modOn('recruit')) return `<div class="hbs-empty">The Recruit module is off - turn it on in ⚙.</div>`;
        rsSyncSettings();
        const head = chips('rsv', [['pool', `🗃 Pool · ${int(poolN())}`], ['scout', `🔎 Scout · ${int(rsN())}`], ['hub', '📋 Hub list'], ['set', '⚙ Criteria']], rsView)
            + `<div class="hbs-actions"><button type="button" class="hbs-btn" data-rs="scan">Scan page</button>
                ${rsRunning ? `<button type="button" class="hbs-btn hbs-ghost" data-rs="stop">■ Stop</button>` : ''}</div>
            <div class="hbs-hint${rsErr ? ' hbs-bad' : ''}" data-rsstatus>${esc(rsStatus)}</div>${rsFfNote ? `<div class="hbs-hint">${esc(rsFfNote)}</div>` : ''}
            ${rsStoreErr ? `<div class="hbs-hint hbs-bad">⚠ The pool / scout list couldn't be saved on this device (${esc(rsStoreErr)}) - what you see may be gone after leaving this page.</div>` : ''}
            ${RS_BIG && !rsBigReady ? '<div class="hbs-hint">Loading your saved pool and scout list…</div>' : ''}`;
        if (rsView === 'hub') return head + await rcHubHtml();
        if (rsView === 'set') return head + rsSetHtml();
        if (rsView === 'scout') return head + rsScoutHtml();
        return head + await rsPoolHtml();
    }
    function recruitBind() {
        bindChips('rsv', v => { rsView = v; store.set(K.rsView, v); rsShowReset(); });
        const on = (sel, fn) => { const b = bodyEl.querySelector(sel); if (b) b.addEventListener('click', fn); };
        on('[data-rs="scan"]', rsScan); on('[data-rs="stop"]', () => { rsStop = true; rsQ.length = 0; rsSay('Stopping…'); });
        if (rsView === 'hub') { rcHubBind(); return; }
        if (rsView === 'set') { rsSetBind(); return; }
        if (rsView === 'scout') { rsScoutBind(); return; }
        rsPoolBind();
    }

    const rsTiles = rows => `<div class="hbs-rsg">${rows.filter(Boolean).map(([v, l, cls]) => `<div${cls ? ` class="${cls}"` : ''}><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
    function rsDataTiles(x) {
        if (!x) return '';
        if (x.compact) return `<div class="hbs-hint">Older entry - only the level was kept (Lvl ${x.level != null ? int(x.level) : '?'}).</div>`;
        const b2 = v => v == null ? '-' : esc(big(v));
        return rsTiles([[x.level != null ? int(x.level) : '-', 'Level'], [x.bsHuman ? esc(x.bsHuman) : x.bs != null ? b2(x.bs) : '-', 'Battle stats'],
            [b2(x.rwHits), 'RW hits'], [x.lastActionTs ? ago(x.lastActionTs) : '-', 'Last seen'], [b2(x.respect), 'Respect'], [b2(x.attacksWon), 'Attacks won'],
            [x.xpd != null ? (+x.xpd).toFixed(2) : '-', 'Xanax / day'], [x.streak != null ? int(x.streak) + 'd' : '-', 'Streak'], [x.age != null ? int(x.age) + 'd' : '-', 'Account age'],
            [x.lifeAvgSec != null ? dur(x.lifeAvgSec) : '-', 'Avg / day'], [b2(x.refills), 'Refills'], [x.enemies != null ? `${b2(x.friends)} / ${b2(x.enemies)}` : '-', 'Friends / enemies']]);
    }

    let rsHubStats = null, rsHubStatsAt = 0;
    async function rsPoolHtml() {
        await rsDncSync();
        if (Date.now() - rsHubStatsAt > 60000) { rsHubStatsAt = Date.now(); rsHubStats = await rsHub({ do: 'stats' }).catch(() => rsHubStats); }
        const rows = rsPoolRows(), all = Object.values(rsPool), H = rsHubStats || {};
        const V = { f: '<span class="hbs-tag hbs-green">fit</span>', n: '<span class="hbs-tag">near</span>', x: '<span class="hbs-tag hbs-red">no fit</span>', e: '<span class="hbs-tag hbs-red">excluded</span>' };
        const mins = n => Math.ceil(n / rsRate());
        return `<div class="hbs-card">${rsTiles([[int(all.length), `on device / ${big(RS_POOL_MAX)}`], [int(all.filter(p => p[4]).length), 'checked'],
                [int(all.filter(p => p[6] === 'f' || p[6] === 'n').length), 'fit / near'], [H.total != null ? int(H.total) : '-', 'Hub pool'],
                [H.total != null ? int(H.checked) : '-', 'Hub checked'], [H.total != null ? int(H.contacted) : '-', 'contacted']])}
            <label class="hbs-ck hbs-rspass"><input type="checkbox" data-rspass${store.get(K.rsPassive, false) ? ' checked' : ''}> 🛰 Collect players from pages I visit${store.get(K.rsPassive, false) ? ` · ${int(rsPassN)} this session` : ''}</label>
            <div class="hbs-hint">Background, no API calls: only the page you're on while Torn is focused. Skips faction pages, chat, players showing a faction icon and our members.</div>
            <div class="hbs-row"><span class="hbs-hint">Level</span><input class="hbs-input" style="width:64px" inputmode="numeric" data-rspf="lmin" placeholder="min" value="${esc(rsPf.lmin)}">
                <input class="hbs-input" style="width:64px" inputmode="numeric" data-rspf="lmax" placeholder="max" value="${esc(rsPf.lmax)}"></div>
            <label class="hbs-ck"><input type="checkbox" data-rspf="nofac"${rsPf.nofac ? ' checked' : ''}> No faction (or not checked yet)</label>
            <label class="hbs-ck"><input type="checkbox" data-rspf="todo"${rsPf.todo ? ' checked' : ''}> Not checked in the last 6 h</label>
            <label class="hbs-ck"><input type="checkbox" data-rspf="nocont"${rsPf.nocont ? ' checked' : ''}> Hide anyone a leader already contacted</label>
            <div class="hbs-hint"><b>${int(rows.length)}</b> match on this device.</div>
            <div class="hbs-rsbtns">${[25, 50, 100, 250].map(n => `<button type="button" class="hbs-btn${n === 50 ? '' : ' hbs-ghost'}" data-rsnext="${n}"${rsRunning ? ' disabled' : ''}>Check ${n}</button>`).join('')}
                <button type="button" class="hbs-btn hbs-ghost" data-rsnext="all"${rsRunning || !rows.length ? ' disabled' : ''}>Check all · ${int(rows.length)}${rows.length ? ` (~${mins(rows.length)} min)` : ''}</button>
                <button type="button" class="hbs-btn hbs-ghost" data-rs="refail"${rsRunning ? ' disabled' : ''} title="Re-read players who didn't fit from Torn (1 call each)">↻ Re-check failed</button></div>
            ${(() => { const A = store.get(K.rsAtk, null); return `<div class="hbs-rsbtns"><button type="button" class="hbs-btn hbs-ghost" data-rs="atk"${rsRunning ? ' disabled' : ''}>⚔ Pull from attack logs</button></div>
                <div class="hbs-hint">${A && A.to ? `Read up to ${fmtDT(A.to)} ${tzTagH()} (${int(A.n)} attacks so far) - the next pull continues from there.` : 'Players who attacked us or we attacked (not our members), with their level and faction. Uses your key (faction API access), up to 10 calls a tap; first pull = the last 7 days.'}</div>`; })()}
            <div class="hbs-rsbtns"><button type="button" class="hbs-btn hbs-ghost" data-rs="hubload">⇩ Load from Hub</button>
                ${rsHubTot != null && rsHubOff < rsHubTot ? `<button type="button" class="hbs-btn hbs-ghost" data-rs="hubmore">⇩ Next 500 (${int(rsHubOff)}/${int(rsHubTot)})</button>` : ''}
                <button type="button" class="hbs-btn hbs-ghost" data-rs="exppool">⇪ Export pool to Hub</button>
                <button type="button" class="hbs-btn hbs-ghost" data-rs="poolclear">Clear device pool</button></div>
            <div class="hbs-hint">Scan page adds players (ID, name, level when the page shows it) - no Torn call. Scans and check results also go to the shared Hub pool: a player any leader checked in the last ${RS_SHARED_FRESH} h isn't read again, and anyone a leader messaged is marked contacted for everyone.</div></div>`
            + rows.sort((a, b) => num(b[1][1]) - num(a[1][1]) || b[1][7] - a[1][7]).slice(0, rsShow.pool).map(([id, p]) => `<div class="hbs-rsrow">
                <div class="t"><a href="https://www.torn.com/profiles.php?XID=${id}" target="_blank" rel="noopener">${esc(p[0] || '#' + id)}</a> <small>[${id}]</small>${V[p[6]] ? ' ' + V[p[6]] : ''}</div>
                <div class="s">${p[1] != null ? `<b>Lvl ${p[1]}</b>` : 'Lvl ?'}${p[2] ? ' · in a faction' : p[4] ? ' · no faction' : ''}${p[5] != null ? ` · ${Math.round(p[5])}% of checks` : ''}
                    · ${p[4] ? 'checked ' + ago(Math.floor(p[4] / 1000)) : 'not checked'}${p[8] ? ` · <span class="hbs-bad">✉ contacted ${ago(Math.floor(p[8] / 1000))}</span>` : ''}</div></div>`).join('')
            + pgMore('pool', Math.min(rsShow.pool, rows.length), rows.length);
    }
    function rsPoolBind() {
        bodyEl.querySelectorAll('[data-rspf]').forEach(i => i.addEventListener('change', () => { rsPf[i.dataset.rspf] = i.type === 'checkbox' ? i.checked : i.value.replace(/\D/g, ''); store.set(K.rsPf, rsPf); rsHubTot = null; rsShowReset(); render(true); }));
        pgBind(k => { rsShow[k] += RS_PAGE; render(true); });
        const ps = bodyEl.querySelector('[data-rspass]'); if (ps) ps.addEventListener('change', () => { store.set(K.rsPassive, ps.checked); if (ps.checked) { rsPassWatch(); rsPassSoon(); } render(true); });
        bodyEl.querySelectorAll('[data-rsnext]').forEach(b => b.addEventListener('click', () => rsCheckNext(b.dataset.rsnext === 'all' ? Infinity : Number(b.dataset.rsnext))));
        { const rf = bodyEl.querySelector('[data-rs="refail"]'); if (rf) rf.addEventListener('click', () => rsRecheckFailed()); }
        const on = (sel, fn) => { const b = bodyEl.querySelector(sel); if (b) b.addEventListener('click', fn); };
        on('[data-rs="atk"]', rsPullAttacks);
        on('[data-rs="hubload"]', () => rsLoadHub(false)); on('[data-rs="hubmore"]', () => rsLoadHub(true)); on('[data-rs="exppool"]', () => rsExport('pool'));
        on('[data-rs="poolclear"]', () => { if (!confirm(`Clear the ${int(poolN())} players in this device's pool? The Hub pool and your scout list stay.`)) return; rsPool = {}; rsPoolWrite(); rsSay('Device pool cleared.'); render(true); });
    }

    const RS_SORTS = { fit: 'Best score', bs: 'Battle stats', rw: 'RW hits', xpd: 'Xanax / day', resp: 'Respect', lvl: 'Level', added: 'Newest' };
    function rsScoutHtml() {
        let L = Object.values(rsDb.candidates);
        const tot = L.length;
        if (rsList === 'fits') L = L.filter(c => c.quick && rsVerdict(c) === 'fit');
        else if (rsList === 'short') L = L.filter(c => c.shortlisted);
        if (rsPf.nocont) L = L.filter(c => !rsContacted(c.id) || c.shortlisted);
        L = L.filter(c => !rsDnc(c.id) || c.shortlisted);
        const key = c => { if (!c.quick) return [2, 0]; const f = rsFit(c), q = c.quick, sc = rsPct(c);
            const k = { bs: -(c.ff && c.ff.bs || 0), rw: -(q.rwHits || 0), xpd: -(xanPerDay(q) || 0), resp: -(q.respect || 0), lvl: -(q.level || 0), added: -(c.addedAt || 0) }[rsSort];
            return [f.excluded ? 1 : 0].concat(k == null ? [-sc, f.fail] : [k, -sc]); };
        L.sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; });
        return chips('rsl', [['all', `All · ${tot}`], ['fits', 'Fits'], ['short', '★ Shortlist']], rsList)
            + `<div class="hbs-rstool"><label class="hbs-rsfld"><span>Sort by</span><select class="hbs-input" data-rssort>${Object.keys(RS_SORTS).map(k => `<option value="${k}"${k === rsSort ? ' selected' : ''}>${RS_SORTS[k]}</option>`).join('')}</select></label>
                <button type="button" class="hbs-btn hbs-ghost" data-rs="ffall">↻ Update battle stats</button>
                <button type="button" class="hbs-btn hbs-ghost" data-rs="expscout">⇪ Export list to Hub</button></div>
            <label class="hbs-ck"><input type="checkbox" data-rsnocont${rsPf.nocont ? ' checked' : ''}> Hide contacted players</label>
            <div class="hbs-hint">Fits and near fits from your checks (up to ${int(RS_DETAIL_MAX)}). Players who don't fit stay in 🗃 Pool only.</div>`
            + (L.length ? L.slice(0, rsShow.scout).map(rsCard).join('') + pgMore('scout', Math.min(rsShow.scout, L.length), L.length)
                : `<div class="hbs-empty">${tot ? 'Nobody in this view.' : 'Open a page with players (e.g. Advanced Search, no faction), tap <b>Scan page</b>, then 🗃 Pool → <b>Check</b>.'}</div>`);
    }
    function rsCard(c) {
        const q = c.quick, f = rsFit(c), cr = rsCrit(), MARK = { pass: '✓', near: '~', fail: '✕', unknown: '?' };
        const enemies = q && q.enemies != null && num(cr.enemyFlag) > 0 && q.enemies >= num(cr.enemyFlag);
        const pct = q ? Math.round(rsPct(c)) : 0;
        const ct = c.contactedAt || (rsPool[c.id] && rsPool[c.id][8]) || 0;
        const vd = rsVerdict(c);
        return `<div class="hbs-card hbs-rscard ${!q ? '' : vd === 'fit' ? 'hbs-green' : vd === 'near' ? 'hbs-alert' : 'hbs-red'}" data-rsid="${esc(c.id)}">
            <div class="hbs-rshd"><a class="hbs-name" href="https://www.torn.com/profiles.php?XID=${esc(c.id)}" target="_blank" rel="noopener">${esc(c.name || 'Player ' + c.id)}</a>
                <small>[${esc(c.id)}]</small>${c.shortlisted ? ' <span class="hbs-tag">★</span>' : ''}
                <div class="hbs-rsfit"><i style="width:${pct}%"></i></div><small>${q ? `score <b>${pct}</b> · ${f.pass} / ${f.total} checks passed` : 'not checked'}</small></div>
            ${enemies ? `<div class="hbs-banner">⚠ ${esc(big(q.enemies))} enemies</div>` : ''}${f.excluded ? `<div class="hbs-banner">⛔ ${esc(f.excluded)}</div>` : ''}
            ${f.ev.length ? `<div class="hbs-rsck">${f.ev.map(e => `<span class="${e.state}${e.must ? ' must' : ''}" title="weight ${e.w}">${MARK[e.state]} ${esc(e.label)} ${esc(e.value)}</span>`).join('')}</div>` : ''}
            ${q ? rsDataTiles(rsPayload(c, false).data) : ''}
            ${c.shortlisted ? `<input class="hbs-input" data-rsnote maxlength="300" placeholder="Note…" value="${esc(c.note || '')}" style="width:100%;margin-top:6px">` : ''}
            <div class="hbs-rsact"><button type="button" class="hbs-btn" data-rsa="msg">✉ Message</button>
                <button type="button" class="hbs-btn hbs-ghost" data-rsa="star">${c.shortlisted ? '★ Listed' : '☆ Shortlist'}</button>
                ${q ? '<button type="button" class="hbs-btn hbs-ghost" data-rsa="hub">⇪ Hub list</button>' : ''}
                <button type="button" class="hbs-btn hbs-ghost" data-rsa="${c.error ? 'retry' : 'del'}">${c.error ? '↻ Retry' : '✕ Remove'}</button></div>
            <div class="hbs-hint">${[c.hubRemoved ? '<span class="hbs-bad">Removed on the Hub list - ⇪ adds them back</span>' : c.hubAt ? `<span class="hbs-good">✓ On the Hub list · ${ago(Math.floor(c.hubAt / 1000))}</span>` : '',
                ct ? `<span class="hbs-bad">✉ Contacted ${ago(Math.floor(ct / 1000))}</span>` : '', c.error ? `<span class="hbs-bad">${esc(c.error)}</span>` : ''].filter(Boolean).join(' · ')}</div></div>`;
    }
    function rsScoutBind() {
        bindChips('rsl', v => { rsList = v; rsShowReset(); });
        pgBind(k => { rsShow[k] += RS_PAGE; render(true); });
        const ss = bodyEl.querySelector('[data-rssort]'); if (ss) ss.addEventListener('change', () => { rsSort = ss.value; store.set(K.rsSort, rsSort); rsShowReset(); render(true); });
        const nc = bodyEl.querySelector('[data-rsnocont]'); if (nc) nc.addEventListener('change', () => { rsPf.nocont = nc.checked; store.set(K.rsPf, rsPf); render(true); });
        const on = (sel, fn) => { const b = bodyEl.querySelector(sel); if (b) b.addEventListener('click', fn); };
        on('[data-rs="expscout"]', () => rsExport('scout'));
        on('[data-rs="ffall"]', async () => { rsSay('Fetching battle stats…'); const ids = Object.keys(rsDb.candidates); await rsFlushFf(ids);
            ids.forEach(id => { const c = rsDb.candidates[id]; if (c && c.quick) rsSettle(c); }); rsSay(rsFfNote); render(true); });
        bodyEl.querySelectorAll('[data-rsa]').forEach(b => b.addEventListener('click', () => {
            const c = rsDb.candidates[b.closest('[data-rsid]').dataset.rsid]; if (!c) return;
            const a = b.dataset.rsa;
            if (a === 'retry') { if (rsEnqueue('quick', c.id)) rsRun(); }
            else if (a === 'star') { c.shortlisted = !c.shortlisted; rsSave(); render(true); }
            else if (a === 'msg') { rsMsg(c); render(true); }
            else if (a === 'hub') rsSendHub([c], true).then(r => { rsSay(r.sent ? `${c.name || c.id} is on the Hub's Recruitment list.` : 'Not sent.', !r.sent); render(true); }).catch(e => rsSay(e.message, true));
            else if (a === 'del') { delete rsDb.candidates[c.id]; rsSave(); render(true); }
        }));
        bodyEl.querySelectorAll('[data-rsnote]').forEach(i => i.addEventListener('change', () => { const c = rsDb.candidates[i.closest('[data-rsid]').dataset.rsid]; if (c) { c.note = i.value.slice(0, 300); rsSave(); } }));
    }

    const RS_LVLS = [['bas', 'Basic', 1], ['imp', 'Important', 2], ['req', 'Required', 3]];
    const RS_DEC = { minAvgHrs: 1, minXanPerDay: 1, minRespDay: 1, minAtkDay: 1, minRefDay: 1 };
    const rsNum = v => Math.max(0, Number(String(v == null ? '' : v).replace(/,/g, '')) || 0);
    const rsComma = v => { const d = String(v == null ? '' : v).replace(/[^\d]/g, '').replace(/^0+(?=\d)/, ''); return d ? Number(d).toLocaleString('en-US') : ''; };
    const rsOn = (cr, key, field) => key === 'fac' ? !!cr.requireNoFaction : key === 'bs' ? (num(cr.minBs) > 0 || num(cr.maxBs) > 0) : num(cr[field]) > 0;
    function rsSetHtml() {
        const cr = rsCrit(), m = cr.must || {}, ov = cr.offVals || {};
        const val = (key, f) => { const on = rsOn(cr, key, RS_CHECKS.find(x => x[0] === key)[2]); const v = on ? cr[f] : (ov[f] != null ? ov[f] : RS_CRIT0[f]); return v; };
        const numIn = (f, v, wpx, ph) => RS_DEC[f]
            ? `<input class="hbs-input hbs-rsn" type="text" inputmode="decimal" data-rsc="${f}" style="width:${wpx}px" value="${v || v === 0 ? v : ''}"${ph ? ` placeholder="${ph}"` : ''}>`
            : `<input class="hbs-input hbs-rsn" type="text" inputmode="numeric" data-rsint data-rsc="${f}" style="width:${wpx}px" value="${num(v) ? rsComma(v) : (ph ? '' : '0')}"${ph ? ` placeholder="${ph}"` : ''}>`;
        const lvlOf = key => m[key] ? 'req' : num(cr.w[key] != null ? cr.w[key] : 1) >= 2 ? 'imp' : 'bas';
        const seg = key => { const L = lvlOf(key); return `<div class="hbs-rsseg" data-rsseg="${key}" data-lvl="${L}">${RS_LVLS.map(([k, n]) => `<button type="button" data-rslvl="${k}"${k === L ? ' class="on"' : ''}>${n}</button>`).join('')}</div>`; };
        const line = (lab, input) => `<div class="hbs-rsline"><span>${lab}</span>${input}</div>`;
        const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
        const X = '<svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
        const row = ([key, label, field, step, unit]) => {
            const on = rsOn(cr, key, field);
            const rm = `<button type="button" class="hbs-rsrm" data-rsoff="${key}" title="Remove ${label}">${X}</button>`;
            const fields = key === 'fac' ? ''
                : key === 'bs' ? line('Minimum', numIn('minBs', val(key, 'minBs'), 118)) + line('Maximum', numIn('maxBs', val(key, 'maxBs'), 118, 'none'))
                : line(cap(unit), numIn(field, val(key, field), 118));
            return `<div class="hbs-rscrit" data-rsrow="${key}"${on ? '' : ' hidden'}><div class="hbs-rstop"><span class="hbs-rsname" title="${label}">${label}</span>
                <span class="hbs-rspct" data-rspctof="${key}"></span>${rm}</div>${fields}${seg(key)}</div>`;
        };
        const off = RS_CHECKS.filter(([key, , field]) => !rsOn(cr, key, field));
        const addRow = `<div class="hbs-rsadd" data-rsaddrow${off.length ? '' : ' hidden'}><select class="hbs-input" data-rsaddsel>${off.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
            <button type="button" class="hbs-btn hbs-ghost" data-rsadd>＋ Add check</button></div>`;
        const plain = (label, input) => `<div class="hbs-rsline hbs-rsplain"><span>${label}</span>${input}</div>`;
        const N = store.get(K.rsSetNote, null), at = num(store.get(K.rsSetAt, 0));
        const shared = `<div class="hbs-hint">🔗 Shared with every leader${at ? ` · last saved ${fmtDT(Math.floor(at / 1000))} ${tzTagH()}` : ' · not saved to the Hub yet'}.${N && Date.now() - N.at < 48 * 3600e3 ? `<br><b>${esc(N.by)}</b> changed: ${esc((N.diff || []).join(', ') || 'settings')}` : ''}</div>`;
        const moreOpen = !!open['rsset:more'];
        return `<div class="hbs-card hbs-rsform">${shared}${sec('Recruit checks')}
            ${RS_CHECKS.map(row).join('')}${addRow}
            <div class="hbs-hint"><b>Basic</b> counts 1×, <b>Important</b> 2× toward the score (pass = full, near miss = half).
                <b>Required</b> = must pass - failing it excludes the player - and counts 3×. <b>✕</b> removes a check (it isn't scored); ＋ Add brings it back with its last values.
                Federal jail is always skipped. Per-day numbers = lifetime total ÷ account age (no extra API calls).</div>
            ${sec('Score')}${plain('Fit at score ≥', numIn('fitScore', cr.fitScore, 118))}${plain('Near fit at score ≥', numIn('nearScore', cr.nearScore, 118))}
            <div class="hbs-hint">Fits and near fits stay in 🔎 Scout; below that they stay in 🗃 Pool only. The list sorts by score.</div>
            ${sec('Other')}${plain('Flag enemies at (info only)', numIn('enemyFlag', cr.enemyFlag, 118))}
            <div class="hbs-armcat hbs-rsmore" data-rsmore><b>${moreOpen ? '▾' : '▸'} Message · Hub · API usage</b><span></span></div>
            <div data-rsmorebox${moreOpen ? '' : ' style="display:none"'}>
            ${sec('Message template')}<label class="hbs-rsfld"><span>Subject</span><input class="hbs-input" data-rssubj maxlength="80" style="text-align:left" value="${esc(rsSubj())}"></label>
            <label class="hbs-rsfld" style="margin-top:6px"><span>Message</span><textarea class="hbs-input" data-rstpl style="width:100%;min-height:90px;text-align:left">${esc(rsTpl())}</textarea></label>
            <div class="hbs-hint">Placeholders (subject and message): {name} {level} {bs} {id}. ✉ Message opens the mail with both filled in - you press Send.</div>
            ${sec("Hub's Recruitment list")}
            <label class="hbs-ck"><input type="checkbox" data-rshub${rsHubAuto() ? ' checked' : ''}> Send players to the Hub list after checks</label>
            ${plain('…when the score is at least', `<input class="hbs-input hbs-rsn" type="text" inputmode="numeric" style="width:118px" data-rspct value="${rsHubPct()}">`)}
            <div class="hbs-hint">Players declined, joined or removed on the Hub list are hidden from every leader's pool.</div>
            ${sec('API usage')}${plain('Recruit Torn calls per minute', `<input class="hbs-input hbs-rsn" type="text" inputmode="numeric" style="width:118px" data-rsrate value="${rsRate()}">`)}
            <div class="hbs-hint">Your key allows 100 calls a minute shared by every script. Each check = 1 call.</div></div>
            <div class="hbs-actions"><button type="button" class="hbs-btn" data-rs="setsave">Save</button></div></div>`;
    }
    function rsSetBind() {
        const b = bodyEl.querySelector('[data-rs="setsave"]'); if (!b) return;
        const form = bodyEl.querySelector('.hbs-rsform');
        form.querySelectorAll('[data-rsint]').forEach(i => i.addEventListener('input', () => {
            const pos = i.selectionStart == null ? i.value.length : i.selectionStart, digitsLeft = i.value.slice(0, pos).replace(/[^\d]/g, '').length;
            const f = rsComma(i.value); if (f === i.value) return; i.value = f;
            let p = 0, seen = 0; while (p < f.length && seen < digitsLeft) { if (/\d/.test(f[p])) seen++; p++; }
            try { i.setSelectionRange(p, p); } catch (_) {}
        }));
        const addRow = form.querySelector('[data-rsaddrow]'), sel = form.querySelector('[data-rsaddsel]');
        const pctSync = () => { const act = RS_CHECKS.map(([k]) => k).filter(k => !form.querySelector(`[data-rsrow="${k}"]`).hidden);
            const wOf = k => (RS_LVLS.find(x => x[0] === form.querySelector(`[data-rsseg="${k}"]`).dataset.lvl) || [0, 0, 1])[2];
            const W = act.reduce((a, k) => a + wOf(k), 0);
            RS_CHECKS.forEach(([k]) => { const el = form.querySelector(`[data-rspctof="${k}"]`), lv = form.querySelector(`[data-rsseg="${k}"]`).dataset.lvl;
                el.textContent = act.includes(k) && W ? `${lv === 'req' ? 'required · ' : ''}${Math.round(100 * wOf(k) / W)}% of score` : ''; el.classList.toggle('req', lv === 'req'); }); };
        const syncAdd = () => { const offKeys = RS_CHECKS.filter(([k]) => form.querySelector(`[data-rsrow="${k}"]`).hidden);
            sel.innerHTML = offKeys.map(([k, l]) => `<option value="${k}">${l}</option>`).join(''); addRow.hidden = !offKeys.length; pctSync(); };
        pctSync();
        form.addEventListener('click', e => {
            const lv = e.target.closest('[data-rslvl]');
            if (lv) { e.preventDefault(); e.stopPropagation(); const sg = lv.parentNode; sg.dataset.lvl = lv.dataset.rslvl;
                sg.querySelectorAll('[data-rslvl]').forEach(x => x.classList.toggle('on', x === lv)); pctSync(); return; }
            const rm = e.target.closest('[data-rsoff]'), ad = e.target.closest('[data-rsadd]'), mo = e.target.closest('[data-rsmore]');
            if (rm) { e.preventDefault(); e.stopPropagation(); const r = form.querySelector(`[data-rsrow="${rm.dataset.rsoff}"]`); r.hidden = true; syncAdd(); return; }
            if (ad) { e.preventDefault(); e.stopPropagation(); const k = sel.value; if (!k) return; const r = form.querySelector(`[data-rsrow="${k}"]`); r.hidden = false;
                r.querySelectorAll('[data-rsc]').forEach(i => { if (!rsNum(i.value) && i.dataset.rsc !== 'maxBs') { const d = RS_CRIT0[i.dataset.rsc] || 1; i.value = i.dataset.rsint != null ? rsComma(d) : d; } });
                syncAdd(); return; }
            if (mo) { e.preventDefault(); e.stopPropagation(); open['rsset:more'] = !open['rsset:more']; viewSave();
                form.querySelector('[data-rsmorebox]').style.display = open['rsset:more'] ? '' : 'none';
                mo.querySelector('b').textContent = (open['rsset:more'] ? '▾' : '▸') + ' Message · Hub · API usage'; }
        });
        b.addEventListener('click', () => {
            const next = { must: {}, w: {}, offVals: Object.assign({}, rsCrit().offVals || {}) };
            RS_CHECKS.forEach(([key, , field]) => {
                const r = form.querySelector(`[data-rsrow="${key}"]`), on = !r.hidden;
                const lv = r.querySelector('[data-rsseg]').dataset.lvl; next.w[key] = (RS_LVLS.find(x => x[0] === lv) || [0, 0, 1])[2];
                if (key === 'fac') { next.requireNoFaction = on; }
                else r.querySelectorAll('[data-rsc]').forEach(i => { const f = i.dataset.rsc, v = rsNum(i.value);
                    if (on) { next[f] = v; delete next.offVals[f]; } else { next[f] = 0; if (v || f === 'maxBs') next.offVals[f] = v; } });
                if (on && lv === 'req') next.must[key] = true;
            });
            ['fitScore', 'nearScore', 'enemyFlag'].forEach(f => { const i = form.querySelector(`[data-rsc="${f}"]`); if (i) next[f] = rsNum(i.value); });
            store.set(K.rsCrit, next);
            const t = bodyEl.querySelector('[data-rstpl]').value.trim(); store.set(K.rsTpl, t === RS_TPL0 ? '' : t);
            const sj = bodyEl.querySelector('[data-rssubj]').value.trim(); store.set(K.rsSubj, sj === RS_SUBJ0 ? '' : sj);
            store.set(K.rsHubAuto, bodyEl.querySelector('[data-rshub]').checked);
            store.set(K.rsHubPct, Math.max(0, Math.min(100, rsNum(bodyEl.querySelector('[data-rspct]').value))));
            store.set(K.rsRate, Math.max(10, Math.min(90, rsNum(bodyEl.querySelector('[data-rsrate]').value) || 50)));
            Object.values(rsDb.candidates).forEach(c => { if (c.quick && rsPool[c.id]) { rsPool[c.id][5] = rsPct(c); rsPool[c.id][6] = VCODE[rsVerdict(c)]; } });
            rsPoolSave();
            const redo = Object.keys(rsPool).filter(id => rsPool[id][4] && ['x', 'n', 'e'].includes(rsPool[id][6]) && !rsDb.candidates[id]);
            if (redo.length) rsRescore(redo, true).then(r => { rsSay(`Re-scored ${int(r.n)} checked players with the new criteria: ${int(r.fit)} now fit, ${int(r.near)} near${r.nodata ? ` · ${int(r.nodata)} have no saved stats - use ↻ Re-check failed` : ''}.`); render(true); })
                .catch(() => {});
            rsSay('Saving to the Hub for every leader…');
            rsUploadSettings(false).then(ok => { rsSay(ok ? 'Criteria saved - shared with every leader.' : 'Not saved - you now have the other leader\'s settings.', !ok); if (ok) { rsView = 'scout'; store.set(K.rsView, rsView); } render(true); })
                .catch(e => { rsSay('Saved on this device, but not on the Hub: ' + e.message, true); render(true); });
        });
    }

    const onArmouryTab = () => /factions\.php/.test(location.href) && /tab=armou?ry/i.test(location.hash);
    let armFT = null;
    function armFilterApply() {
        armFT = null;
        const on = !!store.get(K.armHide, false);
        document.querySelectorAll('.hbs-armhide').forEach(li => { if (!on) li.classList.remove('hbs-armhide'); });
        if (!onArmouryTab()) { document.querySelectorAll('.hbs-armbar').forEach(b => b.remove()); return; }
        const lists = [...document.querySelectorAll('ul.item-list')].filter(ul => ul.querySelector(':scope > li .loaned'));
        lists.forEach(ul => {
            let hidden = 0;
            ul.querySelectorAll(':scope > li').forEach(li => {
                const cell = li.querySelector('.loaned'); if (!cell) return;
                const loaned = !/\bavailable\b/i.test(cell.textContent || '');
                li.classList.toggle('hbs-armhide', on && loaned);
                if (on && loaned) hidden++;
            });
            let bar = ul.previousElementSibling && ul.previousElementSibling.classList.contains('hbs-armbar') ? ul.previousElementSibling : null;
            if (!bar) {
                bar = document.createElement('div'); bar.className = 'hbs-armbar';
                bar.innerHTML = `<label><input type="checkbox" data-armhide> Hide loaned items</label><span data-armn></span>`;
                ul.parentNode.insertBefore(bar, ul);
                bar.querySelector('[data-armhide]').addEventListener('change', e => { store.set(K.armHide, e.target.checked); armFilterApply(); });
            }
            bar.querySelector('[data-armhide]').checked = on;
            bar.querySelector('[data-armn]').textContent = on ? `${hidden} loaned item${hidden === 1 ? '' : 's'} hidden` : '';
        });
    }
    function armFilterWatch() {
        if (!/factions\.php/.test(location.href) || armFilterWatch.on) return; armFilterWatch.on = true;
        const soon = () => { if (!armFT) armFT = setTimeout(armFilterApply, 300); };
        new MutationObserver(muts => { if (muts.some(m => !(m.target.closest && m.target.closest('.hbs-armbar, #hbs-panel')))) soon(); })
            .observe(document.body, { childList: true, subtree: true });
        window.addEventListener('hashchange', soon); soon();
    }
    armFilterWatch();

    const VIEWS = {
        chain: { html: chainHtml, bind: chainBind }, oc: { html: ocHtml, bind: ocBind }, recruit: { html: recruitHtml, bind: recruitBind },
        more: { html: moreHtml }, alerts: { html: alertsHtml, bind: alertsSeen },
        announce: { html: async () => { const h = await annHtml(); annMsg = ''; return h; }, bind: annBind },
        home: { html: async () => armHomeLine() + await homeHtml(), bind: homeBind },
        members: { html: membersHtml, bind: membersBind }, wars: { html: warTabHtml, bind: warTabBind },
        history: { html: historyHtml, bind: () => bindChips('hs', v => { histSec = v; }) },
        news: { html: newsHtml, bind: () => bindChips('ns', v => { newsSec = v; }) },
        payouts: { html: payoutsHtml }, scripts: { html: scriptsHtml },

        stats: { html: statsHtml, bind: () => { bindChips('sk', v => { statsKind = v; }); bindChips('ss', v => { statsSort = v; }); } },
        armory: { html: armoryHtml, bind: () => { bindChips('as', v => { armSec = v; }); bindChips('ap', v => { armPeriod = v; }); bindChips('ao', v => { armSort = v; }); armBind(); } },
    };

    function renderSettings() {
        const pda = isPDA(), key = pda ? '' : String(store.get(K.key, '') || ''), ff = ffKey(), signed = !!getKey();
        const TABS = [['account', 'Account'], ['display', 'Display']];
        if (HBC || callsTestScript()) TABS.push(['calls', 'Calls']);
        if (signed) TABS.push(['sharing', 'Sharing']);
        let st = String(store.get(K.setTab, 'account') || 'account');
        if (!signed || !TABS.some(([v]) => v === st)) st = 'account';
        const old = oldScripts();
        bodyEl.innerHTML = `<div class="hbs-set">
            ${old.length ? `<div class="hbs-banner">⚠ <b>Old scripts still installed:</b> ${old.map(esc).join(', ')}.<br>
                The Suite replaces them - uninstall them in Tampermonkey (or TornPDA → Userscripts) so the same features don't run twice.</div>` : ''}
            <div class="hbs-stbar" data-stbar>${TABS.map(([v, l]) => `<button type="button" data-st="${v}" class="${v === st ? 'hbs-on' : ''}">${l}</button>`).join('')}</div>
            <div data-stbody></div></div>`;
        const sb = bodyEl.querySelector('[data-stbody]');
        bodyEl.querySelector('[data-stbar]').addEventListener('click', e => { const b = e.target.closest('button[data-st]'); if (!b || b.dataset.st === st) return;
            store.set(K.setTab, b.dataset.st); renderSettings(); });
        if (st === 'display') { const d = document.createElement('div'); sb.appendChild(d); displayBox(d); }
        else if (st === 'calls') { const d = document.createElement('div'); sb.appendChild(d); callsBox(d); }
        else if (st === 'sharing') { sb.innerHTML = '<div data-sharebox></div>'; shareSettingsBox(); }
        else {
            const keyFld = (attr, ph, val, max) => `<input class="hbs-input hbs-secret" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore data-bwignore data-form-type="other" ${attr}${max ? ` maxlength="${max}"` : ''} placeholder="${ph}" value="${esc(val)}">`;
            const keyRow = (label, sub, has, which, fld) => `${stRow(label, sub, has ? `<span class="hbs-stkey"><span class="hbs-stpill">● Saved</span><button type="button" class="hbs-btn hbs-ghost hbs-mini" data-kedit="${which}">Change</button></span>` : '')}
                <div class="hbs-stfld" data-kfld="${which}"${has ? ' style="display:none"' : ''}>${fld}</div>`;
            sb.innerHTML = stCard('👤', 'Account', 'Who you are and your keys', `
                ${me ? `<div class="hbs-stwho"><span class="hbs-stav">${esc(String(me.name || '?').charAt(0).toUpperCase())}</span><div class="hbs-stl"><b>${esc(me.name)} <span class="hbs-stpill">Signed in</span></b><small>${esc(me.position)}${me.leader ? ' · leader tools on' : ''}</small></div></div>` : ''}
                ${stSub('API keys · stay on this device')}
                ${pda ? stRow('Torn API key', 'Using TornPDA\'s API key - nothing to enter', '<span class="hbs-stpill">● TornPDA</span>')
                    : keyRow('Torn API key <b class="hbs-stacc">· Limited Access</b>', "A Public key can't read your energy, cooldowns or OC pass rates", !!key, 'key', keyFld('data-key', 'Limited Access API key (16 characters)', key, 16))}
                ${keyRow('FFScouter key <small class="hbs-stopt">optional</small>', 'Fair-fight on retals, battle stats for recruiting', !!ff, 'ff', keyFld('data-ffkey', 'FFScouter key', ff))}
                <div class="hbs-stnote">The script asks Torn who you are and sends the Hub only your name, ID and faction. Neither key is ever sent to the Hub.</div>
                <div class="hbs-stfoot"><button type="button" class="hbs-btn" data-x="save">${pda ? 'Sign in' : 'Save & sign in'}</button>
                    ${key ? '<button type="button" class="hbs-btn hbs-ghost hbs-stred" data-x="forget">Remove key</button>' : ''}</div>
                <div class="hbs-msg hbs-stmsg" data-xmsg></div>`);
            sb.querySelectorAll('[data-kedit]').forEach(b => b.addEventListener('click', () => { const f = sb.querySelector(`[data-kfld="${b.dataset.kedit}"]`);
                if (!f) return; f.style.display = ''; b.closest('.hbs-stkey').style.display = 'none'; const i = f.querySelector('input'); if (i) { i.focus(); i.select(); } }));
            const msgEl = sb.querySelector('[data-xmsg]');
            sb.querySelector('[data-x="save"]').onclick = async () => {
                const inp = sb.querySelector('[data-key]');
                const ffi = sb.querySelector('[data-ffkey]');
                if (ffi && ffi.value.trim() !== ffKey()) { store.set(K.ffKey, ffi.value.trim()); store.set(K.ffCache, {}); ffAt = 0; rsFfNote = ''; }
                if (inp) {
                    const v = inp.value.trim();
                    if (!/^[A-Za-z0-9]{16}$/.test(v)) { msgEl.textContent = 'An API key is 16 letters and numbers.'; return; }
                    store.set(K.key, v);
                }
                store.set(K.session, null); setMe(null);
                Object.keys(cache).forEach(k => delete cache[k]);
                msgEl.textContent = 'Signing in…';
                try {
                    await signIn();
                    setStatus('');
                    renderSettings();
                    toast(`Signed in ✓ as ${me.name}`);
                } catch (e) { msgEl.textContent = e.message; }
            };
            const fg = sb.querySelector('[data-x="forget"]');
            if (fg) fg.onclick = () => { store.set(K.key, ''); store.set(K.session, null); store.set(K.share, null); setMe(null); renderSettings(); setStatus('Key removed from this device.'); };
        }
        drawPin();
    }

    async function shareSettingsBox() {
        const box = bodyEl.querySelector('[data-sharebox]'); if (!box) return;
        const shCard = inner => stCard('📤', 'Sharing', 'What this script sends to leaders / faction', inner);
        if (!box.innerHTML.trim()) box.innerHTML = shCard('');
        let g;
        // [HB Suite] Hub API — op "share_get": this member's script-sharing settings
        try { g = await hub('share_get'); } catch (e) { box.innerHTML = shCard(`<div class="hbs-msg hbs-stmsg">${esc(e.message)}</div>`); return; }
        const st = Object.assign({ bs: 'off', ws: 'off', ready: false, oc: false, cw: false }, g.settings || {});
        store.set(K.share, st);
        const who = [['off', 'Off'], ['leaders', 'Leaders'], ['faction', 'Faction']];
        box.innerHTML = shCard(`
            ${stRow('🕵️ OC pass rates', 'Your pass rate per OC role - checked every few minutes while the script runs, so leaders can put you in the roles you pass best', stSeg([['0', 'Off'], ['1', 'On']], st.oc ? '1' : '0', 'data-sh-oc'))}
            ${stRow('💪 Battle stats', 'Read once a day (first run after 00:00 TCT) so your gains are tracked', stSeg(who, st.bs, 'data-sh-bs'))}
            ${stRow('🧰 Work stats', 'Read once a day', stSeg(who, st.ws, 'data-sh-ws'))}
            <div class="hbs-stfoot"><button type="button" class="hbs-btn" data-shsave>Save sharing</button>${g.last && (g.last.bs || g.last.ws) ? `<small><span class="hbs-stdot"></span>Last sent: stats ${esc(g.last.bs || g.last.ws)}</small>` : ''}</div>
            <div class="hbs-msg hbs-stmsg" data-shmsg style="display:none"></div>
            <div class="hbs-stnote">Your key is never uploaded: this script reads Torn on this device and sends only the results, while it runs. Also sharing on the Hub's <a href="${HUB_BASE}/m/my-data.html" target="_blank" rel="noopener">My data & sharing</a>? The two are combined.</div>`);
        box.querySelectorAll('.hbs-seg').forEach(sg => sg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
            sg.querySelectorAll('button').forEach(x => x.classList.toggle('hbs-on', x === b)); }));
        box.querySelector('[data-shsave]').onclick = async () => {
            const m = box.querySelector('[data-shmsg]'); m.style.display = '';
            const val = k => { const b = box.querySelector(`[data-sh-${k}].hbs-on`); return b ? b.getAttribute(`data-sh-${k}`) : (k === 'oc' ? '0' : 'off'); };
            const v = { bs: val('bs'), ws: val('ws'), ready: false, oc: val('oc') === '1', cw: false };
            m.textContent = 'Saving…';
            try {
                // [HB Suite] Hub API — op "share_set": save what to share from the script (all off = the Hub deletes it)
                const r = await hub('share_set', v);
                store.set(K.share, r.settings);
                const was = store.get(K.shareDay, '');
                if (v.bs !== 'off' || v.ws !== 'off') store.set(K.shareDay, '');
                if (v.oc) store.set(K.ocTag, '');
                m.textContent = (v.bs === 'off' && v.ws === 'off' && !v.oc) ? 'Saved ✓ - nothing is shared from this script; what it sent was deleted.'
                    : 'Saved ✓ - sharing runs while the script is active.';
                if (!was || v.bs !== 'off' || v.ws !== 'off' || v.oc) shareTick(true);
            } catch (e) { m.textContent = e.message; }
        };
    }

    let shareTimer = null, shareBusy = false;
    const pingEvery = () => (cw && cw.ws && cw.ws.readyState === 1 && cw.busOk) ? 300000 : SHARE_PING_MS;
    const tctDay = () => new Date().toISOString().slice(0, 10);
    async function shareTick(now) {
        clearTimeout(shareTimer); shareTimer = null;
        if (!store.get(K.shareMig, 0)) { store.set(K.shareMig, 1); store.set(K.share, null); }
        const st = store.get(K.share, null) || { bs: 'off', ws: 'off', ready: false, oc: true, cw: false };
        if (st && st.ready && getKey()) {
            try { const r = await hub('share_set', { bs: st.bs || 'off', ws: st.ws || 'off', ready: false, oc: !!st.oc, cw: false });   // [HB Suite] Hub API — op "share_set" (turns off the removed War readiness share)
                store.set(K.share, r.settings || Object.assign({}, st, { ready: false })); } catch (e) {   }
            st.ready = false;
        }
        if (!st || !getKey() || (st.bs === 'off' && st.ws === 'off' && !st.oc)) return;
        let next = SHARE_PING_MS;
        if (!shareBusy) {
            shareBusy = true;
            try {
                if ((st.bs !== 'off' || st.ws !== 'off') && store.get(K.shareDay, '') !== tctDay()) {
                    // [HB Suite] Torn API — sharing: own battle + work stats (once a day)
                    const d = await tornGet('https://api.torn.com/user/?selections=battlestats,workstats');
                    const day = tctDay(), body = {};
                    if (st.bs !== 'off') body.bs = [day, d.strength, d.defense, d.speed, d.dexterity].map((x, i) => i ? Math.round(num(x)) : x);
                    if (st.ws !== 'off') body.ws = [day, d.manual_labor, d.intelligence, d.endurance].map((x, i) => i ? Math.round(num(x)) : x);
                    // [HB Suite] Hub API — op "share_push": today's stats (numbers only)
                    await hub('share_push', body);
                    store.set(K.shareDay, day);
                }
                if (st.oc && Date.now() - num(store.get(K.sharePingAt, 0)) > pingEvery() - 20000) {
                    store.set(K.sharePingAt, Date.now());
                    // [HB Suite] Hub API — op "share_ping": is a leader watching War Readiness? a new crime? (also refreshes the
                    // [HB Suite] Hub API — op "share_ping": the regular check-in; (0.2.77) + this Suite's version / PDA flag
                    const tc = Object.assign({}, tornCount); Object.keys(tornCount).forEach(k => delete tornCount[k]);
                    const p = await hub('share_ping', { v: VERSION, pda: isPDA(), sync: 1, torn: tc });
                    if (p.myoc) syncMyOc(p.myoc);
                    if (p.alerts_v != null && me && me.leader && p.alerts_v !== store.get(K.alertsV, '')) { store.set(K.alertsV, p.alerts_v); refreshBadges(true); }
                    const ps = p.settings || st;
                    if (p.settings) store.set(K.share, p.settings);
                    if (p.feed_free) feedAsk();
                    if (ps.oc && ((p.oc_tag && p.oc_tag !== store.get(K.ocTag, '')) || Date.now() - num(store.get(K.ocShareAt, 0)) > OC_SHARE_MS - 20000)) {
                        store.set(K.ocShareAt, Date.now());
                        // [HB Suite] Torn API — sharing: own OC pass rates (v2 user/organizedcrimes - every 5 min while the script runs, 1 call)
                        const d = await tornGet('https://api.torn.com/v2/user/organizedcrimes');
                        const rows = [];
                        (d.organizedcrimes || []).forEach(c => (c.slots || []).forEach(sl => {
                            if (sl.user || typeof sl.checkpoint_pass_rate !== 'number') return;
                            rows.push([c.name, (sl.position_info && sl.position_info.label) || sl.position, Math.round(sl.checkpoint_pass_rate)]);
                        }));
                        // [HB Suite] Hub API — op "share_push": the pass rates [[crime, role, rate], ...]
                        await hub('share_push', { oc: rows });
                        if (p.oc_tag) store.set(K.ocTag, p.oc_tag);
                    }
                }
            } catch (e) { console.warn(LOG, 'sharing:', e.message); }
            shareBusy = false;
        }
        shareTimer = setTimeout(shareTick, next);
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !shareTimer) shareTick(); });

    const FEED_MS = 60000, FEED_LEASE_MS = 150000, FEED_NO_MS = 6 * 3600e3;
    let feedBusy = false;
    const feedAllowed = () => !!getKey() && (store.get(K.share, null) || { oc: true }).oc !== false && num(store.get(K.feedNo, 0)) < Date.now();
    const feedMine = () => num(store.get(K.feedOn, 0)) > Date.now();
    async function feedAsk() {
        if (feedMine() || !feedAllowed()) return;
        try {
            // [HB Suite] Hub API — op "oc_feed" ask: may this script be the crime feeder? (no data sent)
            const r = await hub('oc_feed', { do: 'ask' });
            if (r && r.feed) { store.set(K.feedOn, Date.now() + FEED_LEASE_MS); feedTick(); }
        } catch (e) {   }
    }
    async function feedTick() {
        if (feedBusy || !feedMine()) return;
        if (!feedAllowed()) { store.set(K.feedOn, 0); hub('oc_feed', { do: 'stop' }).catch(() => {}); return; }
        if (Date.now() - num(store.get(K.feedAt, 0)) < FEED_MS - 2000) return;
        feedBusy = true; store.set(K.feedAt, Date.now());
        try {
            // [HB Suite] Hub API — op "oc_feed" beat: keep the feeder job + when the Hub last read each list itself
            const hb = await hub('oc_feed', { do: 'beat' }).catch(() => null);
            if (hb && hb.feed === false) { store.set(K.feedOn, 0); feedBusy = false; return; }
            const ha = (hb && hb.hub_at) || {}, fresh = (k, ms) => num(ha[k]) && Date.now() - num(ha[k]) < ms;
            if (hb) store.set(K.feedOn, Date.now() + FEED_LEASE_MS);
            if (fresh('crimes', 60000)) { feedBusy = false; return; }
            // [HB Suite] Torn API — crime feed: the faction's recruiting + planning crimes (v2 faction/crimes, 1 call a
            const d = await tornGet('https://api.torn.com/v2/faction/crimes?cat=available&limit=100&sort=ASC');
            // [HB Suite] Hub API — op "oc_feed" put: the crime list (no key; the Hub blanks this member's own open-slot rates)
            const body = { do: 'put', crimes: Array.isArray(d.crimes) ? d.crimes : [] };
            if (!fresh('now', 60000)) try {
                // [HB Suite] Torn API — crime feed extra: the faction's chain + wars (v2 faction, 1 call a minute, feeder only)
                const n = await tornGet('https://api.torn.com/v2/faction?selections=chain,wars');
                if (n && (n.chain !== undefined || n.wars !== undefined)) body.now = { chain: n.chain || null, wars: n.wars || null };
            } catch (e) {   }
            if (Date.now() - num(store.get(K.feedDoneAt, 0)) > 170000 && !fresh('recent', 170000)) {
                try {
                    // [HB Suite] Torn API — crime feed extra: the newest completed crimes (v2 faction/crimes, 1 call every 3 min, feeder only)
                    const c = await tornGet('https://api.torn.com/v2/faction/crimes?cat=completed&limit=100&sort=DESC');
                    if (Array.isArray(c.crimes)) { store.set(K.feedDoneAt, Date.now());
                        body.completed = c.crimes.map(x => ({ id: x.id, name: x.name, status: x.status, executed_at: x.executed_at,
                            rewards: x.rewards ? { money: x.rewards.money, items: Array.isArray(x.rewards.items) ? x.rewards.items.map(() => 0) : [], payout: x.rewards.payout || null } : null })); }
                } catch (e) {   }
            }
            const r = await hub('oc_feed', body);
            store.set(K.feedOn, r && r.feed ? Date.now() + FEED_LEASE_MS : 0);
            if (r && (r.changed || (r.extra && r.extra.length))) { try { liveClear(); } catch (e) {   } }
        } catch (e) {
            const m = String((e && e.message) || '');
            if (/^Torn: /.test(m)) {
                if (/Faction API access|Access level|Incorrect ID/i.test(m)) store.set(K.feedNo, Date.now() + FEED_NO_MS);
                store.set(K.feedOn, 0); hub('oc_feed', { do: 'stop' }).catch(() => {});
            }
        }
        feedBusy = false;
    }
    setInterval(feedTick, 15000);

    function bindBody() {
        bodyEl.addEventListener('scroll', viewOnScroll, { passive: true });
        bodyEl.addEventListener('click', e => {
            const t = e.target;
            const pr = t.closest('[data-prof]');
            if (pr) { e.preventDefault(); const id = pr.dataset.prof;
                const ML = cache['m:db/members.json'] && cache['m:db/members.json'].data;
                if (ML && !isMemberId(id)) location.href = 'https://www.torn.com/profiles.php?XID=' + encodeURIComponent(id); else openProfile(id); return; }
            const pa = t.closest('a[href*="profiles.php?XID="]');
            if (pa && !pa.classList.contains('hbs-btn')) { const id = (pa.href.match(/XID=(\d+)/) || [])[1]; if (id && isMemberId(id)) { e.preventDefault(); openProfile(id); return; } }
            if (t.closest('a')) return;
            const tg = t.closest('[data-toggle]');
            if (tg) { const k = tg.dataset.toggle; open[k] = !open[k]; viewSave(); render(true); return; }
            const b = t.closest('button');
            if (!b) return;
            if (b.dataset.gotab && hrefTab(b.dataset.gotab)) return;
            if (b.dataset.gotab) { tab = b.dataset.gotab; store.set(K.tab, tab); render(); return; }
            if (b.dataset.termed) { toggleTermed(b); return; }
            if (b.dataset.rc) { showReceipt(Number(b.dataset.rc)); return; }
            if (b.dataset.ntf) { notifyClick(b); return; }
            if (b.dataset.lv) { showLeave(Number(b.dataset.lv)); return; }
            if (b.dataset.news != null && b.dataset.what) { copyNews(b); return; }
            if (b.dataset.lvdel) {
                const pid = Number(b.dataset.lvdel), box = bodyEl.querySelector(`[data-lvbox="${pid}"]`), x = box && box._list && box._list[Number(b.dataset.k)];
                if (!x) return;
                saveLeave(pid, L => { L[pid] = (L[pid] || []).filter(y => !(y.from === x.from && y.to === x.to)); }, 'removed');
                return;
            }
            if (b.dataset.lvadd) {
                const pid = Number(b.dataset.lvadd), box = bodyEl.querySelector(`[data-lvbox="${pid}"]`);
                const f = box.querySelector('[data-lvf]').value, to = box.querySelector('[data-lvt]').value, msgEl = box.querySelector('[data-lvmsg]');
                if (!f || !to) { msgEl.textContent = 'Pick both dates.'; return; }
                const from = Date.parse(f + 'T00:00:00Z') / 1000, end = Date.parse(to + 'T23:59:59Z') / 1000;
                if (!(end >= from)) { msgEl.textContent = 'The end date is before the start.'; return; }
                const note = box.querySelector('[data-lvn]').value.trim().slice(0, 80);
                saveLeave(pid, L => { (L[pid] = L[pid] || []).push({ from, to: end, note, by: me ? me.name : '', at: nowS() }); }, 'added');
            }
        });
    }

    function drawReceipt(m, R, WT, RU) {
        const X = R.receipt, W = X.wars || {}, C = X.chains || {}, sc = R.score, G = sc == null ? null : relG(sc);
        const S = 2, Wd = 640, pad = 28, last = W.last || [];
        const H = 640 + last.length * 26 + (X.leave && X.leave.length ? 40 : 0);
        const cv = document.createElement('canvas'); cv.width = Wd * S; cv.height = H * S;
        const g = cv.getContext('2d'); g.scale(S, S);
        g.fillStyle = '#100a0b'; g.fillRect(0, 0, Wd, H);
        g.strokeStyle = '#5c1c1a'; g.lineWidth = 2; g.strokeRect(6, 6, Wd - 12, H - 12);
        g.strokeStyle = '#2a1416'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(pad, 92); g.lineTo(Wd - pad, 92); g.stroke(); g.setLineDash([]);
        const T = (txt, x, y, size, col, weight, align) => { g.font = `${weight || 400} ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;
            g.fillStyle = col || '#ddd'; g.textAlign = align || 'left'; g.fillText(String(txt), x, y); };
        T('HEART BREAKERS', Wd / 2, 40, 13, '#e4382e', 800, 'center');
        T('PERFORMANCE RECEIPT', Wd / 2, 66, 22, '#e8be5a', 800, 'center');
        T('Generated ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) + ' (TCT)', Wd / 2, 84, 11, '#9a9a9c', 400, 'center');
        let y = 124;
        T(m.name, pad, y, 24, '#fff', 800); T(`[${m.id}]`, Wd - pad, y, 13, '#9a9a9c', 400, 'right'); y += 24;
        T([X.level != null ? 'Level ' + X.level : '', m.position || '', X.days != null ? X.days + ' days in the faction' : ''].filter(Boolean).join('  ·  '), pad, y, 14, '#cfcfd1'); y += 20;
        T('Last active: ' + (X.last_action ? fmtD(X.last_action) : '-'), pad, y, 12, '#9a9a9c'); y += 30;
        g.fillStyle = '#170d0e'; g.strokeStyle = '#5c1c1a'; g.lineWidth = 1; g.fillRect(pad, y, Wd - 2 * pad, 74); g.strokeRect(pad, y, Wd - 2 * pad, 74);
        T('RELIABILITY RATING', pad + 14, y + 22, 11, '#9a9a9c', 700);
        if (sc == null) T('Not enough data', pad + 14, y + 56, 24, '#9a9a9c', 800);
        else { T(G[0], pad + 14, y + 60, 38, G[1], 800); T(sc + ' / 100', pad + 64, y + 58, 20, '#fff', 700); }
        const pt = (k, mx) => R.parts[k] == null ? 'n/a' : `${R.parts[k]}/${mx}`;
        T(`War ${pt('war', WT.war)}   ·   Chains ${pt('chains', WT.chains)}   ·   Activity ${pt('activity', WT.activity)}`, Wd - pad - 14, y + 56, 13, '#cfcfd1', 400, 'right');
        y += 104;
        const row = (label, val, cmp) => { T(label, pad + 8, y, 14, '#cfcfd1'); T(val, Wd - pad - 8, y, 14, '#fff', 700, 'right'); y += 24;
            if (cmp) { T(cmp, Wd - pad - 8, y - 6, 11, '#9a9a9c', 400, 'right'); y += 10; } };
        const head = txt => { T(txt, pad, y, 15, '#e8be5a', 800); g.fillStyle = '#5c1c1a'; g.fillRect(pad, y + 7, Wd - 2 * pad, 1); y += 30; };
        const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
        const vs = (a, f) => a == null || f == null ? '' : `faction avg ${f}  (${f ? (a >= f ? '▲ ' : '▼ ') + Math.abs(Math.round((a / f - 1) * 100)) + '%' + (a >= f ? ' above' : ' below') : '-'})`;
        head('⚔  WARS');
        row('Wars while a member', String(W.in || 0));
        row(`Wars participated (${RU.min_hits}+ hits)`, `${W.part || 0}  (${pct(W.part || 0, W.in)})`);
        row('Total war hits', (W.hits || 0).toLocaleString('en-US'));
        row('Hits per war', W.avg == null ? '-' : String(W.avg), vs(W.avg, W.fac_avg));
        if (last.length) {
            y += 4; T('LAST ' + last.length + ' WARS', pad + 8, y, 11, '#9a9a9c', 700); T('HITS', Wd - pad - 120, y, 11, '#9a9a9c', 700, 'right'); T('FACTION AVG', Wd - pad - 8, y, 11, '#9a9a9c', 700, 'right'); y += 20;
            last.forEach(w => { T(`${w.ok ? '✓' : '✗'}  ${fmtD(w.end)}  vs ${String(w.opponent || '?').slice(0, 26)}`, pad + 8, y, 13, w.ok ? '#cfcfd1' : '#f08a84');
                T(String(w.hits), Wd - pad - 120, y, 13, w.ok ? '#fff' : '#f08a84', 700, 'right'); T(String(w.fac_avg), Wd - pad - 8, y, 13, '#9a9a9c', 400, 'right'); y += 26; });
        }
        y += 12; head(`⛓  LARGE CHAINS (${RU.chain_min}+ HITS)`);
        row('Large chains while a member', String(C.in || 0));
        row(`Large chains participated (${RU.min_chain_hits || 5}+ hits)`, `${C.part || 0}  (${pct(C.part || 0, C.in)})`);
        row('Large chain hits', (C.hits || 0).toLocaleString('en-US'));
        row('Hits per chain (when hitting)', C.avg == null ? '-' : String(C.avg), C.avg == null ? '' : vs(C.avg, C.fac_avg).replace('faction avg', 'faction avg per hitter'));
        y += 6;
        if (X.leave && X.leave.length) { T('Excused leave (not counted): ' + X.leave.map(l => fmtD(l.from) + ' – ' + fmtD(l.to)).join(', '), pad, y, 11, '#e8be5a'); y += 20; }
        T(`Whole time in the faction · taking part = ${RU.min_hits}+ war / ${RU.min_chain_hits || 5}+ chain hits · last 3 months count double · termed wars count only when you took part · excused leave isn't counted · crimes aren't rated.`, Wd / 2, H - 22, 10, '#6f6f72', 400, 'center');
        return cv;
    }

    function restorePanelPos() {
        const pos = store.get(K.panelPos, null);
        if (pos && Number.isFinite(pos.left) && Number.isFinite(pos.top)) { panel.style.left = pos.left + 'px'; panel.style.top = pos.top + 'px'; }
        else { panel.style.left = Math.max(8, window.innerWidth - 450) + 'px'; panel.style.top = '70px'; }
    }
    const MIN_W = 300, MIN_H = 260;
    const maxW = () => Math.max(MIN_W, window.innerWidth - 8), maxH = () => Math.max(MIN_H, window.innerHeight - 8);
    function applySize(w, h) {
        panel.style.width = clamp(Math.round(w), MIN_W, maxW()) + 'px';
        panel.style.height = clamp(Math.round(h), MIN_H, maxH()) + 'px';
    }
    function restorePanelSize() {
        const sz = store.get(K.panelSize, null);
        if (sz && Number.isFinite(sz.w) && Number.isFinite(sz.h)) applySize(sz.w, sz.h);
    }
    function makePanelResizable() {
        const grip = el('div', 'hbs-grip', '◢');
        grip.title = 'Drag to resize · double-tap for the default size';
        panel.appendChild(grip);
        let rs = null, lastTap = 0;
        grip.addEventListener('pointerdown', e => {
            const r = panel.getBoundingClientRect();
            rs = { id: e.pointerId, x: e.clientX, y: e.clientY, w: r.width, h: r.height, left: r.left, top: r.top };
            try { grip.setPointerCapture(e.pointerId); } catch (_) {}
            grip.classList.add('hbs-on'); panel.classList.add('hbs-resizing');
            e.preventDefault(); e.stopPropagation();
        });
        grip.addEventListener('pointermove', e => {
            if (!rs || e.pointerId !== rs.id) return;
            const w = Math.min(rs.w + (e.clientX - rs.x), window.innerWidth - rs.left - 4);
            const h = Math.min(rs.h + (e.clientY - rs.y), window.innerHeight - rs.top - 4);
            applySize(w, h);
        });
        const end = e => {
            if (!rs || e.pointerId !== rs.id) return;
            rs = null;
            try { grip.releasePointerCapture(e.pointerId); } catch (_) {}
            grip.classList.remove('hbs-on'); panel.classList.remove('hbs-resizing');
            store.set(K.panelSize, { w: parseInt(panel.style.width, 10) || panel.offsetWidth, h: parseInt(panel.style.height, 10) || panel.offsetHeight });
            clampPanel();
        };
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', end);
        grip.addEventListener('click', () => {
            const now = Date.now();
            if (now - lastTap < 350) { panel.style.width = ''; panel.style.height = ''; store.set(K.panelSize, null); clampPanel(); }
            lastTap = now;
        });
    }
    function clampPanel() {
        if (!panel.classList.contains('hbs-open')) return;
        const sz = store.get(K.panelSize, null);
        if (sz && Number.isFinite(sz.w)) applySize(sz.w, sz.h);
        const w = panel.offsetWidth, h = panel.offsetHeight;
        panel.style.left = clamp(parseInt(panel.style.left, 10) || 0, 0, Math.max(0, window.innerWidth - w)) + 'px';
        panel.style.top = clamp(parseInt(panel.style.top, 10) || 0, 0, Math.max(0, window.innerHeight - h)) + 'px';
    }
    function makePanelDraggable(handle, ctrls) {
        let drag = null;
        handle.addEventListener('pointerdown', e => {
            if (ctrls.contains(e.target)) return;
            const r = panel.getBoundingClientRect();
            drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top };
            try { handle.setPointerCapture(e.pointerId); } catch (_) {}
            e.preventDefault();
        });
        handle.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            panel.style.left = clamp(e.clientX - drag.dx, 0, window.innerWidth - panel.offsetWidth) + 'px';
            panel.style.top = clamp(e.clientY - drag.dy, 0, window.innerHeight - panel.offsetHeight) + 'px';
        });
        const end = e => {
            if (!drag || e.pointerId !== drag.id) return;
            drag = null;
            try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
            store.set(K.panelPos, { left: parseInt(panel.style.left, 10), top: parseInt(panel.style.top, 10) });
        };
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
    }

    function setCollapsed(state) {
        collapsed = state;
        store.set(K.collapsed, state);
        panel.classList.toggle('hbs-open', !state);
        launcher.classList.toggle('hbs-show', state);
        if (!state) { clampPanel(); render(); } else { clampLauncher(); stopTimers(); }
        if (me) cwWatch();
        try { cvDraw(); } catch (e) {   }
    }

    const DRAG_THRESHOLD = 6;
    const launcherDragged = () => { const p = store.get(K.launchPos, null); return !!(p && Number.isFinite(p.left) && Number.isFinite(p.top)); };
    const isDocked = () => launcher && launcher.parentElement !== document.body;
    const isVisible = n => !!(n && n.isConnected && n.getClientRects().length);

    function buildLauncher() {
        launcher = el('div', 'torn-launcher');
        launcher.id = 'hbs-launcher';
        launcher.innerHTML = ICON_SVG;
        launcher.dataset.dockIcon = ICON_SVG;
        launcher.dataset.dockLabel = 'Heart Breakers Suite';
        launcher.setAttribute('aria-label', 'Heart Breakers Suite');
        launcher.setAttribute('role', 'button');
        document.body.appendChild(launcher);
        if (launcherDragged()) { const p = store.get(K.launchPos, null); launcher.style.left = p.left + 'px'; launcher.style.top = p.top + 'px'; }
        let drag = null, suppressClick = false;
        launcher.addEventListener('pointerdown', e => {
            if (isDocked()) return;
            const r = launcher.getBoundingClientRect();
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
        });
        launcher.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            if (!drag.moved) {
                if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_THRESHOLD) return;
                drag.moved = true;
                try { launcher.setPointerCapture(e.pointerId); } catch (_) {}
            }
            e.preventDefault();
            const s = launcher.offsetWidth;
            launcher.style.left = clamp(e.clientX - drag.dx, 0, window.innerWidth - s) + 'px';
            launcher.style.top = clamp(e.clientY - drag.dy, 0, window.innerHeight - s) + 'px';
        });
        const end = e => {
            if (!drag || e.pointerId !== drag.id) return;
            if (drag.moved) {
                suppressClick = true;
                store.set(K.launchPos, { left: parseInt(launcher.style.left, 10), top: parseInt(launcher.style.top, 10) });
                try { launcher.releasePointerCapture(e.pointerId); } catch (_) {}
            }
            drag = null;
        };
        launcher.addEventListener('pointerup', end);
        launcher.addEventListener('pointercancel', end);
        launcher.addEventListener('click', e => { if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
            if (!collapsed && launcher.closest('#torn-dock.torn-dock--top')) { setCollapsed(true); return; }
            setCollapsed(false); });
    }

    function placeLauncherAuto() {
        if (!launcher || isDocked() || !launcher.classList.contains('hbs-show')) return;
        const size = launcher.offsetWidth || 52, gap = 10, margin = 12, bottomStart = 90;
        const others = [...document.querySelectorAll('.torn-launcher')]
            .filter(n => n !== launcher && n.parentElement === document.body && isVisible(n)).map(n => n.getBoundingClientRect());
        const x = window.innerWidth - size - margin;
        for (let i = 0; i < 30; i++) {
            const y = window.innerHeight - size - bottomStart - i * (size + gap);
            if (y < 0) break;
            const hit = others.some(r => !(x + size <= r.left || x >= r.right || y + size <= r.top || y >= r.bottom));
            if (!hit) { launcher.style.left = x + 'px'; launcher.style.top = y + 'px'; return; }
        }
        launcher.style.left = x + 'px';
        launcher.style.top = Math.max(0, window.innerHeight - size - bottomStart) + 'px';
    }
    function clampLauncher() {
        if (!launcher || isDocked()) return;
        if (!launcherDragged()) { placeLauncherAuto(); return; }
        const s = launcher.offsetWidth || 52;
        launcher.style.left = clamp(parseInt(launcher.style.left, 10) || 0, 0, Math.max(0, window.innerWidth - s)) + 'px';
        launcher.style.top = clamp(parseInt(launcher.style.top, 10) || 0, 0, Math.max(0, window.innerHeight - s)) + 'px';
    }


    function hbCallsModule(SU) {
    const VERSION = SU.ver;
    const HUB = 'https://hb-gate.heartbreakers.workers.dev';
    const FACTION_ID = 51384;
    const LOG = '[HB Calls]';

    function tapify(el) {
        if (!el || el._hbTap) return el; el._hbTap = 1;
        let down = null;
        el.addEventListener('pointerdown', ev => {
            if (ev.pointerType === 'mouse' || ev.button > 0) { down = null; return; }
            down = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: Date.now(), tg: ev.target };
            const up = e => {
                if (!down || e.pointerId !== down.id) return;
                document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', cancel, true);
                const d = down; down = null;
                if (Math.abs(e.clientX - d.x) > 12 || Math.abs(e.clientY - d.y) > 12 || Date.now() - d.t > 900) return;
                let tg = document.elementFromPoint(e.clientX, e.clientY), host = el;
                if (!el.isConnected) { const n = tg && tg.closest('.hbc-cb, .hbc-ra, .hbc-mo, .hbc-hl');
                    if (!n || !n._hbTap || String(n.className).split(' ')[0] !== String(el.className).split(' ')[0]) return; host = n; }
                if (!tg || !host.contains(tg)) tg = d.tg && d.tg.isConnected && host.contains(d.tg) ? d.tg : null;
                if (!tg) return;
                if (tg.closest('input, select, textarea, label')) return;
                const b = host === el ? (tg.closest('button, a, [role="button"], [data-a], [data-b], [data-i]') || tg) : host;
                if (b.disabled || !host.contains(b)) return;
                host._hbSkip = Date.now() + 2000;
                try { if (typeof b.click === 'function') b.click(); else b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } catch (x) {   }
            };
            const cancel = e => { if (down && e.pointerId === down.id) { down = null; document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', cancel, true); } };
            document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', cancel, true);
        }, { passive: true });
        el.addEventListener('click', ev => {
            if (ev.isTrusted && el._hbSkip && Date.now() < el._hbSkip) { el._hbSkip = 0; ev.preventDefault(); ev.stopImmediatePropagation(); }
        }, true);
        return el;
    }

    const store = {
        get(k, d) { try { if (typeof GM_getValue === 'function') { const v = GM_getValue('hbc_' + k); return v === undefined ? d : v; } } catch (e) {   }
            try { const v = localStorage.getItem('hbc_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
        set(k, v) { try { if (typeof GM_setValue === 'function') { GM_setValue('hbc_' + k, v); return; } } catch (e) {   }
            try { localStorage.setItem('hbc_' + k, JSON.stringify(v)); } catch (e) {   } },
    };
    const num = v => Number(v) || 0;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const visible = () => document.visibilityState === 'visible';
    const hhmmss = t => new Date(t).toTimeString().slice(0, 8);

    function post(path, body) {
        const url = HUB + path, payload = JSON.stringify(body);
        return new Promise((resolve, reject) => {
            const done = (status, txt) => { let r = null; try { r = txt ? JSON.parse(txt) : null; } catch (e) {   }
                if (!r) return reject(new Error('Hub error (' + (status || 'no response') + ')'));
                if (num(status) >= 400 || r.ok === false) return reject(new Error(r.error || 'Hub error (' + status + ')'));
                resolve(r); };
            if (typeof PDA_httpPost === 'function') {
                try { Promise.resolve(PDA_httpPost(url, { 'Content-Type': 'application/json' }, payload))
                    .then(r => done(r && r.status, (r && (r.responseText || r.response || r.body || r.text)) || ''))
                    .catch(() => reject(new Error('Hub unreachable'))); return; } catch (e) {   }
            }
            if (typeof GM_xmlhttpRequest === 'function') {
                GM_xmlhttpRequest({ method: 'POST', url, data: payload, timeout: 25000, redirect: 'manual', headers: { 'Content-Type': 'application/json' },
                    onload: r => done(r.status, r.responseText), onerror: () => reject(new Error('Hub unreachable')),
                    ontimeout: () => reject(new Error('Hub timed out')) });
                return;
            }
            fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json' } })
                .then(r => r.text().then(t => done(r.status, t))).catch(() => reject(new Error('Hub unreachable')));
        });
    }

    function pagePid() {
        try { const n = document.getElementById('websocketConnectionData');
              const m = n && /"?userID"?\s*[:=]\s*"?(\d{1,9})/.exec(n.textContent || n.value || '');
              if (m) return num(m[1]); } catch (e) {   }
        const c = /(?:^|;\s*)uid=(\d{1,9})/.exec(document.cookie || ''); return c ? num(c[1]) : 0;
    }
    let me = { pid: 0, name: '', lead: false }, token = null, tokenExp = 0;
    async function session() {
        if (token && tokenExp - Date.now() > 60e3) return token;
        const c = store.get('ses', null);
        if (c && c.pid === me.pid && num(c.exp) - Date.now() > 60e3) { token = c.token; tokenExp = c.exp; me.name = c.name || me.name; me.lead = !!c.lead; return token; }
        // [HB Suite] Hub API — /cw/hello (calling): client-reported identity {pid, faction} -> session token (no key is ever sent)
        const r = await post('/cw/hello', { pid: me.pid, faction: FACTION_ID, name: '', ver: 'suite-calls-' + VERSION });
        token = r.token; tokenExp = num(r.expires) || Date.now() + 12 * 3600e3; me.name = r.name || me.name; me.lead = !!r.is_leader;
        store.set('ses', { pid: me.pid, token, exp: tokenExp, name: me.name, lead: me.lead });
        return token;
    }

    const S = { seq: 0, wid: 0, fid: 0, start: 0, calls: {}, cat: {}, en: {}, ours: {}, testers: 0, offset: 0, chain: null, mo: {}, cfg: null };
    const DOMEN = {};
    const srvNow = () => Math.floor((Date.now() + S.offset) / 1000);
    const logList = [];
    const set = { sound: store.get('sound', true), vib: store.get('vib', true), hide: store.get('hide', false),
        catShow: store.get('catShow', true), catMirror: store.get('catMirror', true), catOne: store.get('catOne', false) };
    const myCall = () => { const k = Object.keys(S.calls).find(t => num(S.calls[t].pid) === me.pid); return k ? num(k) : 0; };
    const myLoc = () => { const o = S.ours[me.pid]; return o ? o[1] : 'Torn'; };
    const mySt = () => { const o = S.ours[me.pid]; return o ? o[0] : 'Okay'; };
    const enOf = tid => { const e = S.en[tid], d = DOMEN[tid], fresh = d && Date.now() - d.at < 60000;
        if (!e && !fresh) return null;
        return { st: (fresh && d.st) || (e ? e[0] : 'Okay'), loc: e ? e[1] : 'Torn', until: (fresh && d.st === 'Hospital' && d.until) || (e ? e[2] : 0),
                 name: (e && e[3]) || (d && d.name) || '', on: fresh ? d.on : '' }; };
    const myJoin = () => { const k = Object.keys(S.calls).find(t => S.calls[t].j && S.calls[t].j[me.pid]); return k ? num(k) : 0; };
    function callable(tid, domSt) {
        const e = enOf(tid), st = domSt || (e && e.st) || 'Okay', loc = e ? e.loc : 'Torn';
        if (st === 'Traveling') return { ok: false, label: '—' };
        if (st === 'Federal' || st === 'Fallen') return { ok: false, label: '—' };
        if (loc !== myLoc()) return { ok: false, label: (loc === 'Torn' ? 'Torn' : loc) + ' only' };
        return { ok: true, queued: st === 'Hospital' || st === 'Jail' };
    }

    let wsFails = 0;
    let ws = null, live = false, lastMsg = 0, polling = false, pollT = 0, hbT = 0, connecting = false, outQ = [];
    let rid = 0; const waiting = {};
    let lastErr = '';
    function wsUrl() { return HUB.replace(/^http/, 'ws') + '/calls/ws?token=' + encodeURIComponent(token); }
    let wsRetryT = 0, wsBlocked = false;
    async function connect() {
        if (connecting || (ws && ws.readyState <= 1)) return;
        connecting = true;
        try { await session(); } catch (e) { connecting = false; lastErr = 'Sign-in failed: ' + e.message; setLive(false); setTimeout(connect, 15000); return; }
        if (typeof WebSocket !== 'function') { connecting = false; addLog('Live connection not available here - polling', null); startPolling(); return; }
        let opened = false;
        try { if (!connect._said && !/\[native code\]/.test(Function.prototype.toString.call(WebSocket))) { connect._said = true; addLog('Note: another script has replaced the page\'s WebSocket', null, 'HB may not connect live - long poll if it fails'); } } catch (e) {   }
        const failed = why => { ws = null; connecting = false; token = null; store.set('ses', null);
            if (++wsFails >= 2) { wsFails = 0; addLog(`Live connection failed: ${why}`, null, wsBlocked ? 'long polling instead (this page never allows it)' : polling ? 'still long polling · next try in 3 min' : 'long polling instead · next try in 3 min'); startPolling(); }
            else setTimeout(connect, 1000); };
        try { ws = new WebSocket(wsUrl()); } catch (e) { connecting = false; ws = null; wsFails = 1; wsBlocked = true; failed('blocked by the page (' + (e && e.message || e) + ')'); return; }
        const wsT0 = Date.now();
        const openT = setTimeout(() => { if (!opened) { const w = ws; ws = null; try { w && w.close(); } catch (e) {   } failed("didn't open within 8 s"); } }, 8000);
        ws.onopen = () => { opened = true; wsFails = 0; clearTimeout(openT); connecting = false; lastErr = '';
            if (polling) { polling = false; clearTimeout(pollT); clearTimeout(wsRetryT); addLog('Live connection up - polling stopped', null); }
            helloT0 = Date.now(); send({ t: 'hello' }); heartbeat(); };
        ws.onmessage = e => { lastMsg = Date.now(); if (e.data === 'pong') { if (pingAt) { pingMs = Date.now() - pingAt; pingAt = 0; drawPanel(); } return; } let m; try { m = JSON.parse(e.data); } catch (x) { return; } onIn(m); };
        ws.onclose = ev => { if (ws && ws !== sock) return;
            clearTimeout(openT); const was = ws; connecting = false; setLive(false);
            if (!opened && Date.now() - wsT0 < 150) { wsBlocked = true; wsFails = 1; if (was) failed('blocked by the page (Torn only allows torn.com connections)'); return; }
            if (!opened) { if (was) failed(`closed before opening (code ${ev && ev.code}${ev && ev.reason ? ', ' + ev.reason : ''})`); return; }
            ws = null;
            if (ev && ev.code === 4000) { lastErr = 'Connected in another tab.'; return; }
            setTimeout(connect, 2000); };
        const sock = ws;
        ws.onerror = () => { lastErr = 'Live connection error.';
            if (opened || ws !== sock) return;
            clearTimeout(openT); sock.onclose = null;
            const ms = Date.now() - wsT0;
            if (!connect._world) { connect._world = true; addLog('How HB runs here: ' + hbWorld(), null, 'for troubleshooting the live connection'); }
            if (ms < 150) { wsBlocked = true; wsFails = 1; failed('blocked by the page (Torn only allows torn.com connections)'); }
            else failed(`error before opening (after ${ms} ms)`); };
    }
    function hbWorld() {
        try { const g = typeof GM_info !== 'undefined' ? GM_info : null; if (!g) return 'no GM_info (TornPDA / other)';
            return [(g.scriptHandler || '?') + ' ' + (g.version || ''), 'sandbox: ' + (g.sandboxMode || '?'), g.injectInto ? 'inject: ' + g.injectInto : '',
                    'page WebSocket ' + (/\[native code\]/.test(Function.prototype.toString.call(WebSocket)) ? 'native' : 'replaced')].filter(Boolean).join(' · ');
        } catch (e) { return 'unknown'; } }
    let pingAt = 0, pingMs = null;
    function ping() { if (!ws || ws.readyState !== 1) return; pingAt = Date.now(); try { ws.send('ping'); } catch (e) {   } }
    function heartbeat() {
        clearInterval(hbT); setTimeout(ping, 500);
        hbT = setInterval(() => {
            if (!ws || ws.readyState !== 1) return;
            ping();
            if (Date.now() - lastMsg > 45000) { setLive(false); try { ws.close(); } catch (e) {   } }
        }, 20000);
    }
    function startPolling() {
        if (!polling) { polling = true; setLive(false); pollRun(); }
        clearTimeout(wsRetryT);
        if (wsBlocked) return;
        const retry = () => { if (!polling) return; if (visible()) connect(); else wsRetryT = setTimeout(retry, 30000); };
        wsRetryT = setTimeout(retry, 180e3);
    }
    let lpBusy = false, flushT = 0, flushing = false;
    async function pollRun() {
        if (!polling || lpBusy) return;
        lpBusy = true; clearTimeout(pollT);
        let ok = true;
        try {
            await session();
            const out = S.seq && live ? [] : [{ t: 'hello' }];
            if (out.length) helloT0 = Date.now();
            // [HB Suite] Hub API (calling) — /calls/sync long poll: held by the Hub until the calls change (no-WebSocket fallback)
            const r = await post('/calls/sync', { token, out, since: S.seq, wait: visible() ? 15 : 0 });
            lastMsg = Date.now();
            (r.in || []).forEach(onIn);
            if (!live) setLive(true);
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
            // [HB Suite] Hub API (calling) — /calls/sync: send your calls / cancels / reports now (answered right away)
            const r = await post('/calls/sync', { token, out, since: S.seq });
            lastMsg = Date.now();
            (r.in || []).forEach(onIn);
            if (!live) setLive(true);
        } catch (e) { lastErr = e.message; if (/bad_token/.test(e.message)) { token = null; store.set('ses', null); }
            out.forEach(m => { const w = m.rid && waiting[m.rid]; if (w) { delete waiting[m.rid]; w.resolve({ ok: false, why: 'offline' }); } }); }
        flushing = false;
        if (outQ.length) flushOut();
    }
    function send(m) {
        if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(m)); return true; } catch (e) {   } }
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
    async function ensureLive(ms) {
        if (live || polling || (ws && ws.readyState === 1)) return true;
        connect();
        const t0 = Date.now();
        while (Date.now() - t0 < ms) { await new Promise(r => setTimeout(r, 150)); if (live || polling || (ws && ws.readyState === 1)) return true; }
        return false;
    }

    function onIn(m) {
        if (!m || !m.t) return;
        if (m.t === 'snap') {
            const t1 = Date.now(); if (helloT0 && t1 - helloT0 < 3000) S.offset = num(m.now) - (helloT0 + t1) / 2; helloT0 = 0;
            if (num(m.seq) >= S.seq || !S.seq) {
                Object.assign(S, { seq: num(m.seq), wid: num(m.wid), fid: num(m.fid), start: num(m.start), calls: m.calls || {}, cat: m.cat || {}, en: m.en || {}, ours: m.ours || {}, testers: num(m.testers), mo: m.mo || {} });
                if ('chain' in m) { S.chain = m.chain; bonusCheck(); }
                if (m.latest) { S.latest = String(m.latest); updCheck(); }
                if (m.cfg) S.cfg = m.cfg;
                if (m.me) { if (m.me.lead != null) me.lead = !!m.me.lead; if (m.me.name) me.name = m.me.name; }
            }
            if (m.stx) { S.sseq = num(m.stx.sseq); S.stxAt = Date.now(); try { SU.stPush && SU.stPush(m.stx.fid, m.stx.en, m.stx.ours, true); } catch (e) {   } }
            setLive(true); return;
        }
        if (m.t === 'stx') {
            const q = num(m.sseq); if (q <= num(S.sseq)) return;
            const gap = S.sseq && q > num(S.sseq) + 1; S.sseq = q; S.stxAt = Date.now();
            try { SU.stPush && SU.stPush(m.fid, m.en, m.ours, false); } catch (e) {   }
            if (gap) { helloT0 = Date.now(); send({ t: 'hello' }); }
            drawAll(); return;
        }
        if (m.t === 'up') {
            if (num(m.seq) <= S.seq) return;
            const gap = num(m.seq) > S.seq + 1 && S.seq;
            S.seq = num(m.seq); S.calls = m.calls || {}; if (m.cat) S.cat = m.cat; if (m.mo) S.mo = m.mo; if (m.cfg) S.cfg = m.cfg;
            if ('chain' in m) { S.chain = m.chain; bonusCheck(); }
            (m.ev || []).forEach(onEvent);
            if (gap) { helloT0 = Date.now(); send({ t: 'hello' }); }
            drawAll(); return;
        }
        if (m.t === 'res') { const w = waiting[m.rid]; if (w) { delete waiting[m.rid]; m.rtt = Date.now() - w.sent; w.resolve(m); } return; }
    }
    const lat = at => Math.max(0, Math.round(Date.now() + S.offset - num(at)));
    const WHY = { t_hospital: 'went to hospital', t_jail: 'went to jail', t_federal: 'went to federal jail', t_traveling: 'started travelling',
        t_fallen: 'is no longer available', t_moved: 'moved country', hit: 'hit by a teammate (win)', win: 'hit (win)', cancel: 'cancelled', switch: 'switched target',
        leader: 'cleared by a leader', c_hospital: 'no answer to "still on it?" (in hospital)', c_jail: 'caller jailed', c_federal: 'caller in federal jail',
        c_traveling: 'caller travelling', c_offline: 'caller offline 5+ min', c_fallen: 'caller unavailable',
        c_idle: 'no answer to "still on it?" (away)' };
    function onEvent(e) {
        if (!e) return;
        const ms = lat(e.at);
        if (e.k === 'cat') {
            if (num(e.rp) !== me.pid) addLog(e.stale ? `CAT call on ${e.tname} dropped (no CAT report for 2 min)` : `${e.by} ${e.on ? 'called' : 'released'} ${e.tname} in CAT`, e.stale ? null : ms, e.stale ? '' : 'CAT → a tester → Hub → you');
            return;
        }
        if (e.k === 'mo') {
            if (e.leader && num(e.ownerPid) === me.pid) toast(`✚ Your med-out deal with ${e.tname} was ended by leader ${e.by}.`, 'inf', 8000);
            return; }
        if (e.k === 'call') { if (num(e.byPid) !== me.pid) addLog(`${e.by} ${e.q ? 'queued' : 'called'} ${e.tname}`, ms, 'Hub → you'); return; }
        if (e.k === 'join') {
            if (num(e.byPid) !== me.pid) addLog(`${e.by} ${e.on ? 'joined' : 'left'} ${e.owner}'s call on ${e.tname}${e.n ? ` (+${e.n})` : ''}`, ms, 'Hub → you');
            if (e.on && num(e.ownerPid) === me.pid && num(e.byPid) !== me.pid) toast(`🤝 ${e.by} joined your call on ${e.tname} (+${e.n}).`, 'inf');
            if (e.auto && num(e.byPid) === me.pid) toast(`You left the rally on ${e.tname} (you're unavailable).`, 'inf');
            return;
        }
        if (e.k === 'bonus') {
            addLog(e.on ? `${e.by} took bonus hit ${e.next}` : `Bonus hit ${e.next || ''} is free again`, ms, 'Chain Watch → Hub → you');
            return;
        }
        if (e.k === 'ask') {
            if (num(e.ownerPid) === me.pid) askStill(e); else addLog(`${e.owner} idle ${e.idle}m on ${e.tname} - asked`, ms, 'Hub → you');
            return;
        }
        if (e.k === 'help') {
            if (num(e.byPid) === me.pid) return;
            addLog(`${e.by} asked for help on ${e.tname}`, ms, 'Hub → you');
            const c = S.calls[e.tid], where = e.st ? ` (${e.st}${e.loc && e.loc !== 'Torn' ? ' · ' + e.loc : ''})` : '';
            const atk = () => { const u = 'https://www.torn.com/page.php?sid=attack&user2ID=' + num(e.tid), w = window.open(u, '_blank'); if (w) { try { w.opener = null; } catch (er) {   } } else location.href = u; };
            if (c && num(c.pid) === me.pid) toast(`🆘 ${e.by} needs help on ${e.tname}, your call.`, 'err', 12000);
            else if (c && !(c.j && c.j[me.pid])) toastAct(`🆘 <b>${esc(e.by)}</b> needs help on <b>${esc(e.tname)}</b>${esc(where)}`, 'Join', () => doJoin(num(e.tid), e.tname), 'err', 15000);
            else toastAct(`🆘 <b>${esc(e.by)}</b> needs help on <b>${esc(e.tname)}</b>${esc(where)}`, 'Attack', atk, 'err', 15000);
            alertMe(); return;
        }
        if (e.k === 'keep') { if (num(e.ownerPid) !== me.pid) addLog(`${e.owner} kept ${e.tname}`, ms, 'Hub → you'); else closeAsk(); return; }
        if (e.k === 'live') {
            addLog(`${e.tname} ${e.why === 'revived' ? 'was revived' : 'is out of hospital'} (${e.owner}'s queued call is live)`, ms, 'Hub → you');
            if (num(e.ownerPid) === me.pid) { toast(`🔔 ${e.tname} ${e.why === 'revived' ? 'was revived' : 'is out of hospital'}. Your queued call is live, hit now!`, 'q', 9000); alertMe(); }
            return;
        }
        if (e.k === 'rel') {
            addLog(`${e.tname} released: ${WHY[e.why] || e.why}${e.owner ? ` (${e.owner}'s call)` : ''}`, ms, 'Hub → you');
            const own = num(e.ownerPid) === me.pid;
            if (e.why === 'leader') toast(`${e.tname}'s call was cleared by leader ${e.by || ''}.`, 'inf');
            else if (own && e.why === 'win') {   }
            else if (own && /^c_/.test(e.why)) toast(`Your call on ${e.tname} was released: ${e.why === 'c_offline' ? 'you were offline 5+ min' : e.why === 'c_idle' ? 'no answer to "still on it?"' : e.why === 'c_hospital' ? 'no answer to "still on it?" while in hospital' : 'you\'re ' + (WHY[e.why] || '').replace('caller ', '')}.`, 'inf');
            else if (own && /^t_|^hit$/.test(e.why)) toast(`${e.tname} released: ${WHY[e.why]}.`, 'inf');
            if (own) closeAsk();
            if ((e.j || []).map(num).includes(me.pid) && !own) toast(`🤝 The rally on ${e.tname} ended: ${WHY[e.why] || e.why}.`, 'inf');
            if (own && (e.why === 'win' || e.why === 'hit')) setTimeout(() => offerNext(e.tname), 400);
        }
    }
    function addLog(text, ms, det) { logList.unshift({ at: Date.now(), text, ms, det }); logList.length = Math.min(logList.length, 30); }

    const pending = {};
    const pendUndo = {};
    let armed = { tid: 0, until: 0 };
    async function doCall(tid, tname, domSt) {
        tid = num(tid); if (!tid) return;
        if (pending[tid] === 'call') { pendUndo[tid] = !pendUndo[tid]; drawAll(); return; }
        if (pending[tid]) return;
        const md = moOn(tid);
        if (md) {
            if (md.pid === me.pid) return toastAct(`${RX} Your med-out deal with <b>${esc(md.tname)}</b> · ${moLeftMin(md)}m left.`, 'End deal', () => doMoEnd(), 'inf', 9000);
            if (me.lead) return toastAct(`${RX} <b>${esc(md.name)}</b> has a med-out deal with <b>${esc(md.tname)}</b> · ${moLeftMin(md)}m left.`, 'End deal (leader)', () => doMoEnd(md.pid), 'inf', 9000);
            return toast(`✚ ${md.name} has a med-out deal with ${md.tname} · ${moLeftMin(md)}m left.`, 'inf');
        }
        if (!live && !(await ensureLive(4000))) return toast('Reconnecting to the Hub - tap Call again in a moment.', 'err');
        const c = callOf(tid, catRaw());
        if (c && c.mine) return c.src === 'HB' ? doCancel() : catCancelOwn(tid, tname);
        if (c && c.src === 'HB') return doJoin(tid, tname);
        if (c) return toast(`${tname} is called by ${c.name}${c.src === 'CAT' ? ' in CAT' : ''}.`, 'err');
        const can = callable(tid, domSt);
        if (!can.ok) return toast(can.label === '—' ? `Can't call ${tname}: travelling.` : `Can't call ${tname}: they're ${can.label.replace(' only', '') === 'Torn' ? 'in Torn' : 'in ' + can.label.replace(' only', '')} and you're ${myLoc() === 'Torn' ? 'in Torn' : 'in ' + myLoc()}.`, 'err');
        const sw = armed.tid === tid && Date.now() < armed.until; armed = { tid: 0, until: 0 };
        pending[tid] = 'call'; delete pendUndo[tid]; drawAll();
        const t0 = Date.now();
        // [HB Suite] Hub API (calling) — CallRoom "call": first tap wins (the Hub decides)
        const r = await ask({ t: 'call', tid, tname, tst: domSt || '', sw, name: me.name });
        delete pending[tid];
        const undo = pendUndo[tid]; delete pendUndo[tid];
        if (r.ok) {
            Object.keys(S.calls).forEach(k => { if (num(S.calls[k].pid) === me.pid && num(k) !== tid) delete S.calls[k]; });
            if (!S.calls[tid]) S.calls[tid] = { pid: me.pid, name: me.name, tname, at: Date.now() + S.offset, q: !!r.q };
            if (undo) { drawAll(); return doCancel(false, tid); }
        }
        if (r.ok) { const total = r.rtt != null ? r.rtt : Date.now() - t0, hubMs = num(r.pt);
            addLog(`Your call on ${tname} confirmed${r.q ? ' (queued)' : ''}`, total, `network ${Math.max(0, total - hubMs)}ms · Hub ${hubMs}ms`);
            if (!r.same) catMirror(tid, tname);
            if (!r.same) termOnCall(tid, tname); }
        else {
            const MSG = { taken: `Couldn't call ${tname}: ${r.by} called them first.`, travel: `Can't call ${tname}: travelling.`,
                loc: `Can't call ${tname}: they're ${r.tloc === 'Torn' ? 'in Torn' : 'in ' + r.tloc} and you're ${r.cloc === 'Torn' ? 'in Torn' : 'in ' + r.cloc}.`,
                you: `You can't call while you're ${String(r.st || '').toLowerCase()}.`, cat: `Couldn't call ${tname}: called in CAT by ${r.by}.`, nowar: 'No ranked war right now.', gone: `Can't call ${tname}.`,
                mo: `${tname} has a ✚ med-out deal with ${r.by}.`,
                offline: 'Not live - try again in a moment.', timeout: 'The Hub didn\'t answer - try again.' };
            if (r.why === 'have') { armed = { tid, until: Date.now() + 6000 }; toast(`You already have a call (${r.curName}). Tap Call on ${tname} again to switch.`, 'inf', 6000); }
            else toast(MSG[r.why] || 'Couldn\'t call - try again.', 'err');
            if (r.why === 'taken') addLog(`You failed to call ${tname} (${r.by} first)`, r.rtt);
        }
        drawAll();
    }
    async function doCancel(quiet, tidHint) {
        const t = myCall() || num(tidHint), tn = t && S.calls[t] ? S.calls[t].tname : '';
        if (t && pending[t]) return;
        if (!live && !(await ensureLive(4000))) { if (!quiet) toast('Reconnecting to the Hub - tap again in a moment.', 'err'); return; }
        if (t) { pending[t] = 'cancel'; drawAll(); }
        // [HB Suite] Hub API (calling) — CallRoom "cancel": release your call
        const r = await ask({ t: 'cancel' });
        if (t) delete pending[t];
        if (r.ok && t && S.calls[t] && num(S.calls[t].pid) === me.pid) delete S.calls[t];
        if (!r.ok && !quiet) toast(r.why === 'timeout' ? 'The Hub didn\'t answer - tap again to cancel.' : r.why === 'offline' ? 'Not live - tap again in a moment.' : 'Couldn\'t cancel - try again.', 'err');
        drawAll();
        if (!quiet && r.ok && t && set.catMirror && catPress(t, 'my-call')) toast(`You cancelled ${tn}: cancelled in HB and CAT.`, 'inf');
        if (r.ok && t) { setTimeout(() => { try { catMirSync(); } catch (e) {   } }, 1500); setTimeout(() => { try { catMirSync(); } catch (e) {   } }, 4500); }
    }
    function catCancelOwn(tid, tname) {
        if (set.catMirror && catPress(tid, 'my-call')) return toast(`Cancelled your CAT call on ${tname}.`, 'inf');
        toast(`That call on ${tname} was made in CAT - cancel it with CAT's button.`, 'inf');
    }
    async function doJoin(tid, tname) {
        const c = S.calls[tid]; if (!c) return;
        // [HB Suite] Hub API (calling) — CallRoom "join": join / leave a teammate's call (rally)
        const r = await ask({ t: 'join', tid, name: me.name });
        if (r.ok) toast(r.on ? `🤝 Joined ${c.name} on ${tname} (+${r.n}). Tap again to leave.` : `Left the rally on ${tname}.`, r.on ? 'ok' : 'inf');
        else toast({ you: `You can't join while you're ${String(r.st || '').toLowerCase()}.`, loc: `Can't join: ${tname} is ${r.tloc === 'Torn' ? 'in Torn' : 'in ' + r.tloc} and you're ${r.cloc === 'Torn' ? 'in Torn' : 'in ' + r.cloc}.`,
            nocall: `${tname} isn't called any more.`, offline: 'Not live - try again in a moment.', timeout: 'The Hub didn\'t answer - try again.' }[r.why] || 'Couldn\'t join - try again.', 'err');
        drawAll();
    }
    async function doBonus(what) {
        // [HB Suite] Hub API (calling) — CallRoom "bonus": claim / drop the next chain bonus hit (passed to Chain Watch)
        const r = await ask({ t: 'bonus', do: what, name: me.name });
        if (r.ok) toast(what === 'drop' ? 'Bonus hit released.' : `🏅 Bonus hit ${r.next || ''} is yours.`, 'ok');
        else toast({ taken: `Bonus hit ${r.next || ''} is already taken by ${r.by}.`, notyours: `Only ${r.by} or a leader can remove that bonus.`,
            nobonus: 'No bonus to claim right now.', chain: 'Chain Watch didn\'t answer - try again.', offline: 'Not live - try again in a moment.',
            timeout: 'The Hub didn\'t answer - try again.' }[r.why] || 'Couldn\'t do that - try again.', 'err');
    }
    function bonusInfo() {
        const B = S.chain; if (!B || !B.next || !B.cur) return null;
        const inWarn = B.cur >= (B.warn || B.next), holder = num(B.pid), mine = holder && holder === me.pid, left = B.next - B.cur;
        return { B, inWarn, holder, mine, left, last: left === 1 };
    }
    function bonusHtml(compact) {
        const I = bonusInfo(); if (!I) return '';
        const { B, inWarn, holder, mine, left, last } = I;
        const btn = !holder ? '<button type="button" class="hbc-bb" data-bonus="claim">Claim</button>'
            : mine ? '<button type="button" class="hbc-bb g" data-bonus="drop">Release</button>'
            : me.lead ? '<button type="button" class="hbc-bb r" data-bonus="drop">Remove</button>' : '';
        let t;
        if (inWarn) t = `🎯 Bonus hit <b>${B.next}</b> in <b>${left}</b>${holder ? ` · taken by <b>${esc(mine ? 'you' : B.name)}</b>` : ''}${last && holder && !mine ? ' · <b>Hold - the bonus is theirs</b>' : ''}${last && mine ? ' · <b>Your hit is next!</b>' : ''}`;
        else if (holder) t = `★ Bonus hit <b>${B.next}</b> → <b>${esc(mine ? 'you' : B.name)}</b>${compact ? '' : ` <span class="hbc-dim">(chain ${B.cur})</span>`}`;
        else if (compact) return '';
        else t = `🏅 Next bonus hit: <b>${B.next}</b> <span class="hbc-dim">(chain ${B.cur})</span>`;
        return `<div class="hbc-bonus${inWarn ? ' warn' : ''}${last && holder && !mine ? ' hold' : ''}"><span>${t}</span>${btn}</div>`;
    }
    let bonusSaid = '';
    function bonusCheck() {
        const I = bonusInfo(); if (!I || !I.holder) return;
        const key = I.B.next + ':' + I.B.cur;
        if (I.last && bonusSaid !== key) { bonusSaid = key;
            if (I.mine) { toast(`🏅 Bonus hit ${I.B.next} is NEXT - it's yours, hit now!`, 'q', 9000); alertMe(); }
            else toast(`✋ Hold - bonus hit ${I.B.next} is ${I.B.name}'s.`, 'inf', 7000); }
        else if (I.mine && I.inWarn && I.B.cur === I.B.warn && bonusSaid !== key) { bonusSaid = key; toast(`🏅 Your bonus hit ${I.B.next} is ${I.left} hits away.`, 'q', 6000); }
    }
    function nextTarget() {
        const b = bestTarget(); if (b) return { tid: b.tid, name: b.name, st: 'Okay' };
        const cr = catRaw(), ids = new Set([...Object.keys(S.en), ...Object.keys(DOMEN)].map(num));
        const free = [...ids].filter(t => t && !S.calls[t] && !cr[t]).map(t => ({ tid: t, e: enOf(t) })).filter(x => x.e && (x.e.loc || 'Torn') === myLoc());
        const ok = free.filter(x => x.e.st === 'Okay' || x.e.st === 'Abroad');
        if (ok.length) { ok.sort((a, b) => (num((DOMEN[a.tid] || {}).est) || 9e15) - (num((DOMEN[b.tid] || {}).est) || 9e15)); return { tid: ok[0].tid, name: ok[0].e.name || ('#' + ok[0].tid), st: 'Okay' }; }
        const hosp = free.filter(x => (x.e.st === 'Hospital' || x.e.st === 'Jail') && x.e.until).sort((a, b) => a.e.until - b.e.until);
        if (hosp.length) return { tid: hosp[0].tid, name: hosp[0].e.name || ('#' + hosp[0].tid), st: hosp[0].e.st, until: hosp[0].e.until };
        return null;
    }
    function offerNext(wonOn) {
        const n = nextTarget();
        if (!n) return toast(`✔ Win on ${wonOn}, call released. No free target right now.`, 'ok', 7000);
        const when = n.until ? ` <span class="hbc-dim">out in ${mmss(n.until - srvNow())}</span>` : '';
        toastAct(`✔ Win on ${esc(wonOn)}, call released. Next: <b>${esc(n.name)}</b>${when}`, n.until ? 'Queue' : 'Call', () => doCall(n.tid, n.name, n.st), 'ok', 12000);
    }
    let askEl = null, askT = 0;
    function askStill(e) {
        closeAsk(); alertMe();
        let left = num(e.ans) || num(S.cfg && S.cfg.answerSec) || 60;
        const why = e.hosp ? `You've been in hospital ${e.idle} min.` : `Your last action was ${e.idle} min ago.`;
        askEl = toastAct(`⏱ Still on <b>${esc(e.tname)}</b>? ${why} Released in <b data-left>${left}</b>s if you don't answer.`,
            'Keep', () => { closeAsk(); ask({ t: 'keep' }).then(r => { if (r.ok) toast(`Kept ${e.tname}.`, 'ok'); }); }, 'q', left * 1000 + 1000,     // [HB Suite] Hub API (calling) — CallRoom "keep"
            'Release', () => { closeAsk(); doCancel(); });
        askT = setInterval(() => { left--; const b = askEl && askEl.querySelector('[data-left]'); if (b) b.textContent = Math.max(0, left); if (left <= 0) closeAsk(); }, 1000);
    }
    function closeAsk() { clearInterval(askT); if (askEl) { askEl.remove(); askEl = null; } }
    let lcSel = 0;
    function leadCallsHtml() {
        if (!me.lead) return '';
        const L = Object.entries(S.calls || {}).map(([k, c]) => Object.assign({ tid: num(k) }, c)).sort((a, b) => num(a.at) - num(b.at));
        const min = !!store.get('lcMin', false);
        const ago = c => { const m = Math.max(0, Math.floor((Date.now() + S.offset - num(c.at)) / 60000)); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; };
        if (lcSel && !L.some(c => c.tid === lcSel)) lcSel = 0;
        const rows = L.map(c => `<div class="lc-r${c.tid === lcSel ? ' sel' : ''}" data-lc="${c.tid}" role="button"><span class="lc-w"><b>${esc(c.name || '?')}</b> → ${esc(c.tname || '#' + c.tid)}</span>
            <span class="lc-t">${c.q ? '⏳ queued · ' : ''}${c.idle ? '⏱ idle ' + c.idle + 'm · ' : ''}${Object.keys(c.j || {}).length ? '🤝' + Object.keys(c.j).length + ' · ' : ''}${ago(c)}</span>
            ${c.tid === lcSel ? `<button type="button" data-lcclr="${c.tid}">Clear call</button>` : ''}</div>`).join('');
        return `<div class="hbc-lc${min ? ' min' : ''}"><div class="lc-h"><b>📋 Active calls</b><span class="lc-n">${L.length}</span><span class="lc-sp"></span><button type="button" class="lc-mn" data-lcmin>${min ? '▾ Show' : '▴ Hide'}</button></div>
            ${min ? '' : (L.length ? `<div class="lc-l">${rows}</div><div class="lc-note">Tap a call, then Clear call. Leaders only.</div>` : '<div class="lc-note">No active calls.</div>')}</div>`;
    }
    function leadCallsBind(el) {
        el.addEventListener('click', e => { const t = e.target;
            const clr = t.closest('[data-lcclr]'); if (clr) { e.preventDefault(); e.stopPropagation(); const tid = num(clr.dataset.lcclr); lcSel = 0; doClear(tid); drawAll(); return; }
            if (t.closest('[data-lcmin]')) { e.preventDefault(); store.set('lcMin', !store.get('lcMin', false)); drawAll(); return; }
            const r = t.closest('[data-lc]'); if (r) { const tid = num(r.dataset.lc); lcSel = lcSel === tid ? 0 : tid; drawAll(); } });
        tapify(el);
    }
    function leadCallsDraw(host, before) {
        let el = document.getElementById(host === 'war' ? 'hbc-lcw' : 'hbc-lcs');
        const html = leadCallsHtml();
        if (!html || !before) { if (el) el.remove(); return; }
        if (!el) { el = document.createElement('div'); el.id = host === 'war' ? 'hbc-lcw' : 'hbc-lcs'; leadCallsBind(el); }
        if (el.parentNode !== before.parentNode || el.nextSibling !== before) before.parentNode.insertBefore(el, before);
        if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
    }
    async function doClear(tid) {
        // [HB Suite] Hub API (calling) — CallRoom "clear": a leader releases someone's call
        const r = await ask({ t: 'clear', tid: num(tid) });
        if (!r.ok) toast(r.why === 'leaders' ? 'Leaders only.' : r.why === 'notyet' ? 'The Hub is still reading the member list - try again in a few seconds.' : 'Couldn\'t clear that call.', 'err');
    }

    function bestTarget() {
        const L = store.get('yt', null); if (!L || !Array.isArray(L.ids)) return null;
        const cr = catRaw();
        for (const x of L.ids) {
            const tid = num(x[0]); if (!tid || S.calls[tid] || cr[tid]) continue;
            const e = enOf(tid), st = (e && e.st) || x[2] || 'Okay';
            if (st !== 'Okay' && st !== 'Abroad') continue;
            if (((e && e.loc) || 'Torn') !== myLoc()) continue;
            return { tid, name: x[1], ff: x[3] };
        }
        return null;
    }

    const CAT = { on: false, since: 0, at: 0, local: {}, sent: '', sentAt: 0, everSeen: store.get('catSeen', false) };
    const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const catBtn = li => li && li.querySelector('.call-button');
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
    function catNarrow(ul, li) {
        const w = li.clientWidth; if (!w) return ul.classList.contains('hbc-compact');
        if (!ul.classList.contains('hbc-compact')) {
            let need = 0;
            [...li.children].forEach(ch => { const cs = getComputedStyle(ch); if (cs.position === 'absolute' || cs.display === 'none') return;
                const m = (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0);
                need += (/member/.test(ch.className) ? 90 : ch.getBoundingClientRect().width) + m; });
            if (li.querySelector(':scope > .cat-la-col') && WF.cols.la !== 0) need += 40;
            CAT.need = Math.ceil(need);
        }
        return !!CAT.need && w < CAT.need;
    }
    const WAR_ROWS = 'ul[class*="members-list"] > li.hbc-en';
    let owC = { at: 0, v: false };
    function ourWarHere() {
        if (Date.now() - owC.at < (owC.v ? 5000 : 1000)) return owC.v;
        if (SU.ourWarUrl && SU.ourWarUrl()) { owC = { at: Date.now(), v: true }; return true; }
        let v = !!(SU.ourWarPage && SU.ourWarPage() === true);
        if (!v && (Object.keys(S.ours || {}).length || Object.keys(S.en || {}).length)) {
            document.querySelectorAll('ul[class*="members-list"]').forEach(ul => { if (v) return;
                [...ul.children].slice(0, 15).forEach(li => { const a = li.querySelector('a[href*="XID="]'); const m = a && /XID=(\d+)/.exec(a.getAttribute('href') || '');
                    if (m && ((S.ours && S.ours[m[1]]) || (S.en && S.en[m[1]]))) v = true; }); }); }
        owC = { at: Date.now(), v }; return v;
    }
    function ulSide(ul) {
        if (!ourWarHere()) return 'none';
        const c = ul.__hbcSide; if (c && Date.now() - c.at < 10000 && c.n === ul.children.length) return c.v;
        let en = 0, ou = 0;
        [...ul.children].slice(0, 15).forEach(li => { const a = li.querySelector('a[href*="XID="]'); const m = a && /XID=(\d+)/.exec(a.getAttribute('href') || ''); if (!m) return;
            if (S.ours && S.ours[m[1]]) ou++; else if (S.en && S.en[m[1]]) en++; });
        let v = ou > en ? 'ours' : en > ou ? 'en' : '';
        if (!v) v = ul.querySelector(':scope > li.enemy') ? 'en' : 'ours';
        ul.__hbcSide = { at: Date.now(), n: ul.children.length, v }; return v;
    }
    function warRows(extra) {
        if (/war\/chain/.test(location.hash)) return [];
        document.querySelectorAll('ul[class*="members-list"]').forEach(ul => { const en = ulSide(ul) === 'en';
            [...ul.children].forEach(li => { if (li.tagName !== 'LI') return;
                if (li.classList.contains('hbc-en') !== en) li.classList.toggle('hbc-en', en);
                if (!en && li.classList.contains('hbc-row')) { li.querySelectorAll('.hbc-col, .hbc-incell, .hbc-ra, .hbc-lac, .hbc-ffc').forEach(x => x.remove());
                    li.classList.remove('hbc-row', 'hbc-cat', 'hbc-best', 'hbc-mine', 'hbc-hide', 'hbf-hide'); li.removeAttribute('data-hbo'); } }); });
        return [...document.querySelectorAll(extra ? WAR_ROWS + extra : WAR_ROWS)];
    }
    function catRow(tid) { return warRows().find(li => { const r = rowInfo(li); return r && r.tid === tid; }) || null; }
    function catRaw() {
        if (CAT.on && Date.now() - CAT.at < 15000) return CAT.local;
        const o = {}; Object.entries(S.cat || {}).forEach(([t, v]) => { const a = Array.isArray(v) ? v : [v, '']; o[t] = { name: a[0], tname: a[1], mine: same(a[0], me.name) }; });
        return o;
    }
    const catMap = () => set.catShow ? catRaw() : {};
    const showTags = () => set.catShow && (CAT.on || CAT.everSeen || Object.keys(S.cat || {}).length > 0);
    function callOf(tid, cm) {
        const h = S.calls[tid], c = (cm || catMap())[tid];
        if (h) return { src: 'HB', name: h.name, pid: num(h.pid), mine: num(h.pid) === me.pid, q: h.q, also: c && !same(c.name, h.name) ? c.name : '',
                        n: Object.keys(h.j || {}).length, joined: !!(h.j && h.j[me.pid]), idle: num(h.idle),
                        gold: !!(S.chain && num(S.chain.pid) && num(S.chain.pid) === num(h.pid)) };
        if (c) return { src: 'CAT', name: c.name, mine: !!c.mine, q: false, tname: c.tname };
        return null;
    }
    function catPress(tid, need) { const b = catBtn(catRow(tid)); if (b && b.classList.contains(need)) { b.click(); return true; } return false; }
    async function catMirror(tid, tname) {
        if (!set.catMirror) return;
        const b0 = catBtn(catRow(tid));
        if (!b0) { if (CAT.on || CAT.everSeen) toast(`Called ${tname} in HB. CAT isn't on this page, so CAT-only members won't see it.`, 'inf'); return; }
        let s0 = catRead(b0);
        if (s0.mine) { catMirAdd(tid); toast(`✔ Called ${tname} in HB and CAT.`, 'ok'); return; }
        if (!s0.free) { await catConflict(tid, tname, s0.name); return; }
        const old = warRows(' .call-button.my-call').find(x => { const r = rowInfo(x.closest('li.hbc-en')); return r && r.tid !== tid; });
        if (old) old.click();                                                    // [HB Suite] CAT (calling) — uncall your old CAT call
        if (old || s0.locked) {
            const t1 = Date.now();
            while (Date.now() - t1 < 3000) { await sleep(40); s0 = catRead(catBtn(catRow(tid))) || s0; if (!s0.free || !s0.locked) break; }
            if (s0.mine) { catMirAdd(tid); toast(`✔ Called ${tname} in HB and CAT.`, 'ok'); return; }
            if (!s0.free) { await catConflict(tid, tname, s0.name); return; }
            if (s0.locked) { toast(`Called ${tname} in HB. CAT still shows your other call, so it wasn't called in CAT.`, 'inf'); return; }
        }
        // [HB Suite] CAT (calling) — presses CAT's own Call button (CAT sends the call with its own login; HB never sees it)
        const b1 = catBtn(catRow(tid)); if (!b1) return;
        b1.click(); catMirAdd(tid);
        const t0 = Date.now();
        while (Date.now() - t0 < 4000) {
            await sleep(40);
            const s = catRead(catBtn(catRow(tid))); if (!s || s.free) continue;
            if (s.mine) { toast(`✔ Called ${tname} in HB and CAT.`, 'ok'); addLog(`CAT confirmed your call on ${tname}`, Date.now() - t0, 'CAT button → CAT'); return; }
            await catConflict(tid, tname, s.name); return;
        }
        toast(`Called ${tname} in HB. CAT didn't confirm in time - check CAT's button.`, 'inf');
    }

    const catMir = store.get('catMir', null) || {};
    const catMirSave = () => store.set('catMir', catMir);
    function catMirAdd(tid) { catMir[tid] = Date.now(); catMirSave(); }
    const catMirAt = {};
    function catMirSync() {
        if (!set.catMirror || !CAT.on || !visible()) return;
        let ch = false;
        Object.keys(catMir).forEach(k => {
            const tid = num(k);
            if (Date.now() - num(catMir[k]) > 6 * 3600e3) { delete catMir[k]; ch = true; return; }
            const b = catBtn(catRow(tid)); if (!b) return;
            const c = catRead(b);
            if (!c) return;
            if (!c.mine) { if (myCall() !== tid && Date.now() - num(catMir[k]) > 5000) { delete catMir[k]; ch = true; } return; }
            if (myCall() === tid || pending[tid]) return;
            if (Date.now() - num(catMirAt[tid]) < 3000) return;
            catMirAt[tid] = Date.now();
            b.click();                                                                  // [HB Suite] CAT (calling) — uncall the CAT copy of an ended Suite call
            addLog(`Uncalled ${(S.calls[tid] && S.calls[tid].tname) || '#' + tid} in CAT (your Suite call had ended)`, null);
        });
        if (ch) catMirSave();
    }
    async function catConflict(tid, tname, by) {
        if (myCall() === tid) await doCancel(true);
        toast(`Couldn't call ${tname}: called in CAT by ${by}. Your HB call was cancelled.`, 'err', 6000);
        addLog(`Your HB call on ${tname} lost to ${by} in CAT`, null);
    }

    const ST_OF = cl => /\bhospital\b/.test(cl) ? 'Hospital' : /\btraveling\b/.test(cl) ? 'Traveling' : /\babroad\b/.test(cl) ? 'Abroad'
        : /\bfederal\b/.test(cl) ? 'Federal' : /\bjail\b/.test(cl) ? 'Jail' : /\bokay\b/.test(cl) ? 'Okay' : '';
    const seen = {};
    let repT = 0, repQ = {}, repO = {};
    const seenO = {};
    let rowPass = 0; const rowMemo = new WeakMap();
    function rowInfo(li) {
        const mm = rowMemo.get(li); if (mm && mm.p === rowPass) return mm.r;
        const r = rowInfoRead(li); rowMemo.set(li, { p: rowPass, r }); return r;
    }
    function rowInfoRead(li) {
        const a = li.querySelector('a[href*="user2ID="]') || li.querySelector('a[href*="profiles.php?XID="]');
        const m = a && /(?:user2ID|XID)=(\d+)/.exec(a.getAttribute('href') || ''); if (!m) return null;
        const sc = li.querySelector('[class*="status"]');
        const nameA = li.querySelector('a[href*="profiles.php?XID="]');
        const nm = (nameA && (nameA.getAttribute('aria-label') || '').replace(/^View profile of /, '')) || (nameA && nameA.textContent.trim()) || ('#' + m[1]);
        let stx = ''; if (sc) sc.childNodes.forEach(n => { if (!(n.nodeType === 1 && n.classList.contains('hbc-st'))) stx += n.textContent || ''; });
        const tm = sc && /(\d{1,2}):(\d{2}):(\d{2})/.exec(stx);
        const left = tm ? num(tm[1]) * 3600 + num(tm[2]) * 60 + num(tm[3]) : 0;
        const onEl = li.querySelector('[aria-label$=" is online"], [aria-label$=" is idle"], [aria-label$=" is offline"]');
        const on = onEl ? (/ is (online|idle|offline)$/.exec(onEl.getAttribute('aria-label') || '') || [])[1] || '' : '';
        return { tid: num(m[1]), name: nm, st: sc ? ST_OF(sc.className) : '', left, on, est: num(li.getAttribute('data-est-value')) };
    }
    const laTxt = m => m == null ? '–' : m < 1 ? 'Now' : m < 60 ? m + 'm' : m < 2880 ? Math.floor(m / 60) + 'h' : Math.floor(m / 1440) + 'd';
    function laCell(li, r, LAM) {
        let c = li.querySelector(':scope > .hbc-lac');
        if (li.querySelector(':scope > .cat-la-col')) { if (c) c.remove(); return; }
        if (!c) { c = document.createElement('div'); c.className = 'hbc-lac'; li.insertBefore(c, li.querySelector(':scope > .clear')); }
        const x = LAM[r.tid], m = r.on === 'online' ? 0 : x && x.lt ? Math.max(0, Math.floor((Date.now() / 1000 - x.lt) / 60)) : null;
        const t = laTxt(m), k = r.on || (x && x.la ? x.la.toLowerCase() : '');
        if (c.textContent !== t) c.textContent = t;
        if (c.dataset.m !== String(m == null ? '' : m)) c.dataset.m = m == null ? '' : String(m);
        if (c.dataset.on !== k) c.dataset.on = k;
    }
    function ffCell(li, r, FM) {
        let c = li.querySelector(':scope > .hbc-ffc');
        if (!c) { c = document.createElement('div'); c.className = 'hbc-ffc'; c.innerHTML = '<b class="f"><i class="fl">FF</i><span class="v"></span></b><i class="e"></i>';
            li.insertBefore(c, li.querySelector(':scope > [class*="points"]') || li.querySelector(':scope > [class*="status"]') || li.querySelector(':scope > .hbc-col') || li.querySelector(':scope > .clear')); }
        else if (c.nextElementSibling && !/points/.test(c.nextElementSibling.className) && li.querySelector(':scope > [class*="points"]')) li.insertBefore(c, li.querySelector(':scope > [class*="points"]'));
        const f = FM[r.tid] || {}, ff = f.ff != null && isFinite(f.ff) ? Number(f.ff) : null;
        const ft = ff == null ? '–' : ff >= 10 ? '9.9+' : ff.toFixed(2), d = ff == null ? '' : ff < 2.5 ? 'e' : ff < 3.5 ? 'm' : ff < 4.5 ? 'd' : 'i';
        if (!c.querySelector('.v')) c.innerHTML = '<b class="f"><i class="fl">FF</i><span class="v"></span></b><i class="e"></i>';
        const F = c.querySelector('.v'), E = c.lastChild, et = f.est || '–';
        if (F.textContent !== ft) F.textContent = ft;
        if (E.textContent !== et) E.textContent = et;
        if (c.dataset.d !== d) c.dataset.d = d;
        if (c.dataset.src !== (f.src || '')) c.dataset.src = f.src || '';
    }
    function warOff() {
        const P = document.getElementById('hbf-panel');
        if (!P && !document.body.classList.contains('hbf-on') && !document.getElementById('hbc-lcw')) return;
        if (P) P.remove(); const lc = document.getElementById('hbc-lcw'); if (lc) lc.remove();
        document.body.classList.remove('hbf-on');
        document.querySelectorAll('.hbc-hl, .hbc-colh, .hbc-lach, .hbc-ffh').forEach(x => x.remove());
        document.querySelectorAll('.hbc-row:not(li)').forEach(h => h.classList.remove('hbc-row', 'hbc-cat', 'hbc-compact', 'hbc-fit'));
        document.querySelectorAll('ul.hbc-compact, ul.hbc-fit, ul.hbc-ordl').forEach(u => u.classList.remove('hbc-compact', 'hbc-fit', 'hbc-ordl'));
        document.querySelectorAll('li.hbc-ou').forEach(li => { li.classList.remove('hbc-ou', 'hbf-hide'); li.removeAttribute('data-hbo'); });
        document.querySelectorAll('.hbc-ngrip').forEach(g => g.remove()); ['hbc-namew', 'hbc-namew-ou'].forEach(id => { const nw = document.getElementById(id); if (nw) nw.textContent = ''; }); nameSig = { en: '', ou: '' };
        document.querySelectorAll('li.hbc-ou > .hbc-ffc, .hbc-ouh > .hbc-ffh, .hbc-nm, .hbc-st').forEach(x => x.remove());
        document.querySelectorAll('.hbc-stx').forEach(x => x.classList.remove('hbc-stx'));
        document.querySelectorAll('ul[class*="members-list"]').forEach(u => { if (u.__hbcStMO) { u.__hbcStMO.disconnect(); u.__hbcStMO = null; } });
        document.documentElement.classList.remove('hbc-fitted'); const ft = document.getElementById('hbc-fit'); if (ft) ft.textContent = '';
        fitSig = ''; fitOn = false; wfSig = '';
    }
    const ffBand = f => f <= 1 ? 0 : f <= 2 ? (f - 1) * 33 : f <= 4 ? 33 + (f - 2) * 16.5 : Math.min(100, 66 + (f - 4) * 8.5);
    function ffHue(f) {
        const h = ((231.7 - 24 * Math.min(10, Math.max(0, Math.floor((f - 1) / 0.4)))) % 360 + 360) % 360, x = 1 - Math.abs((h / 60) % 2 - 1);
        const [r, g, b] = h < 60 ? [1, x, 0] : h < 120 ? [x, 1, 0] : h < 180 ? [0, 1, x] : h < 240 ? [0, x, 1] : h < 300 ? [x, 0, 1] : [1, 0, x];
        return 'rgb(' + [r, g, b].map(v => Math.round(23 + v * 209)).join(',') + ')';
    }
    function nameCell(li, r, FM) {
        const hw = li.querySelector(':scope > [class*="member"] [class*="honorWrap"]'), a = hw && hw.querySelector('a');
        if (!a) return;
        let n = a.querySelector(':scope > .hbc-nm');
        if (!n) { n = document.createElement('span'); n.className = 'hbc-nm';
            n.innerHTML = '<i class="mk"><svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1h10L6 7z"/></svg></i><b><i class="nt"></i></b><small><span class="lv"></span><span class="rv"></span></small>'; a.appendChild(n); }
        const B = n.querySelector('b'), Lv = n.querySelector('.lv'), lv = wfLevel(li), lt = lv ? 'Lvl ' + lv : '';
        let NT = B.querySelector(':scope > .nt'); if (!NT) { B.textContent = ''; NT = document.createElement('i'); NT.className = 'nt'; B.appendChild(NT); }
        if (NT.textContent !== r.name) { NT.textContent = r.name; fitDirty = true; }
        if (Lv.textContent !== lt) Lv.textContent = lt;
        const f = (FM && FM[r.tid]) || {}, ff = f.ff != null && isFinite(f.ff) ? Number(f.ff) : null, Mk = n.querySelector('.mk');
        const mk = ff == null ? '' : ffBand(ff).toFixed(1) + '|' + ffHue(ff);
        if (Mk.dataset.k !== mk) { Mk.dataset.k = mk; Mk.hidden = !mk;
            if (mk) { Mk.style.setProperty('--b', ffBand(ff).toFixed(1)); Mk.style.setProperty('--c', ffHue(ff)); Mk.title = 'Fair fight ' + (ff >= 10 ? '9.9+' : ff.toFixed(2)); } }
        const cr = li.querySelector('.cat-level-indicator .cat-rv-indicator-icon'), Rv = n.querySelector('.rv'), rk = cr ? (cr.getAttribute('data-cat-rv') || '') + cr.innerHTML.length : '';
        if (Rv.dataset.k !== rk) { Rv.dataset.k = rk; Rv.innerHTML = cr ? cr.innerHTML : ''; Rv.title = cr ? 'Revives: ' + (cr.getAttribute('data-cat-rv') || '') : ''; }
        const on = r.on || '';
        if (n.dataset.on !== on) n.dataset.on = on;
    }
    const STP = [[/mexic/i, 'Mexico', 'MEX', [26, 18, 13, 8]], [/cayman/i, 'Cayman', 'CAY', [35, 25, 18, 11]], [/canad/i, 'Canada', 'CAN', [41, 29, 20, 12]],
        [/hawai/i, 'Hawaii', 'HAW', [134, 94, 67, 40]], [/united kingdom|\bUK\b|british/i, 'UK', 'UK', [159, 111, 80, 48]], [/argentin/i, 'Argentina', 'ARG', [167, 117, 83, 50]],
        [/switzerland|swiss/i, 'Switzerland', 'SWI', [175, 123, 88, 53]], [/japan/i, 'Japan', 'JPN', [225, 158, 113, 68]], [/china|chinese/i, 'China', 'CHN', [242, 169, 121, 72]],
        [/\bUAE\b|emirat/i, 'UAE', 'UAE', [271, 190, 135, 81]], [/south africa/i, 'South Africa', 'SAF', [297, 208, 149, 89]]];
    const stPlace = t => STP.find(p => p[0].test(t || '')) || null;
    const stFlight = (p, pt, sp) => p[3][/private/i.test(pt || '') ? 2 : /light/i.test(pt || '') ? 1 : sp === 'biz' ? 3 : 0] * 60;
    const stPlane = (pt, sp) => /private/i.test(pt || '') ? 'private jet' : /light/i.test(pt || '') ? 'airstrip plane'
        : sp === 'biz' ? 'BUSINESS CLASS (learnt: their last airliner flight landed that fast)' : 'airliner (standard times - business class would land sooner)';
    let stOff = 0, stOffN = 0;
    function stInfo(r, X) {
        const now = Date.now() / 1000, st = (r && r.st) || (X && X.state) || '', same = !!(X && X.state === st);
        if (st === 'Hospital' && r && r.left > 0 && same && X.until > now - 3600) { const o = (now + r.left) - X.until;
            if (Math.abs(o) < 3600) { stOff = stOffN ? stOff + (o - stOff) / Math.min(10, stOffN + 1) : o; stOffN++; } }
        const off = S.offset ? -S.offset / 1000 : stOff;
        if (X && off) X = Object.assign({}, X, { until: X.until ? X.until + off : 0, dep: X.dep ? X.dep + off : 0 });
        if (st === 'Okay') return { k: 'ok', l1: 'Okay', g: 0, v: 0, tip: 'Available now' };
        if (st === 'Hospital' || st === 'Jail') {
            const end = st === 'Hospital' && r && r.left > 0 ? now + r.left : same && X.until > now - 60 ? X.until : 0;
            return { k: st === 'Hospital' ? 'hosp' : 'jail', l1: st, end, g: 1, v: end ? Math.max(0, end - now) : 9e6,
                tip: end ? (st === 'Hospital' ? 'Out of hospital' : 'Out of jail') + ' when this reaches 0:00 (exact)' : st + ' - release time not known yet' };
        }
        if (st === 'Traveling') {
            const d = same ? X.desc : '', home = /\breturning\b|\bto torn\b/i.test(d);
            const pm = home ? /\bfrom (?:the )?(.+?)\s*$/i.exec(d) : /\bto (?:the )?(.+?)(?:\s+from\b.*)?\s*$/i.exec(d);
            const p = stPlace(pm ? pm[1] : ''), fl = p ? stFlight(p, X.pt, X.sp) : 0;
            const end = same && X.dep && fl ? X.dep + fl : 0;
            return { k: 'trav', l1: '✈ ' + (home ? 'Torn' : p ? p[1] : 'Traveling'), l1s: '✈ ' + (home ? 'Torn' : p ? p[2] : 'Trav'), end, est: 1, g: end ? 1 : 3, biz: same && X.sp === 'biz',
                back: home ? 0 : fl, v: end ? Math.max(0, end - now) + (home ? 0 : fl) : 9e6,
                tip: (home ? 'Flying home' + (p ? ' from ' + p[1] : '') : p ? 'Flying to ' + p[1] : 'Traveling') + (end ? ' - ESTIMATED landing: the flight start the Hub saw (give or take 15 s) + the flight time by ' + stPlane(X.pt, X.sp) : ' - no ETA (the flight start wasn\'t seen)') };
        }
        if (st === 'Abroad') { const p = stPlace(same ? X.desc : '');
            return { k: 'abr', l1: '📍 ' + (p ? p[1] : 'Abroad'), l1s: '📍 ' + (p ? p[2] : 'Abr'), pl: !!p, g: 2, v: p ? p[3][0] * 60 : 9e6, tip: p ? 'Abroad in ' + p[1] : 'Abroad - where isn\'t known yet' }; }
        return { k: 'oth', l1: st || '–', g: 4, v: 0, tip: st };
    }
    const stClock = sec => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60;
        return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') : m + ':' + String(x).padStart(2, '0'); };
    const stHM = sec => { sec = Math.max(0, sec); const t = Math.ceil(sec / 60); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    function stChars(T, t) {
        if (T.childNodes.length !== t.length || T.dataset.c !== '1') { T.textContent = ''; for (const ch of t) { const x = document.createElement('span'); x.textContent = ch; T.appendChild(x); } T.dataset.c = '1'; return; }
        for (let i = 0; i < t.length; i++) if (T.childNodes[i].textContent !== t[i]) T.childNodes[i].textContent = t[i];
    }
    function stLine2(d) {
        const T = d.querySelector('.t'), end = num(d.dataset.end), now = Date.now() / 1000, k = d.dataset.k;
        const t = k === 'hosp' || k === 'jail' ? (end ? stClock(end - now) : '') : k === 'trav' ? (end ? '~' + stHM(end - now) : 'ETA ?') : k === 'abr' && d.dataset.pl === '1' ? 'abroad' : '';
        stChars(T, t);
        const e = k === 'trav' && end ? '1' : ''; if (d.dataset.e !== e) d.dataset.e = e;
        const two = t ? '1' : ''; if (d.dataset.two !== two) d.dataset.two = two;
    }
    function statusCell(li, r, X) {
        const SC = li.querySelector(':scope > [class*="status"]'); if (!SC) return;
        const s = stInfo(r, X); li.__hbst = s;
        if (!SC.classList.contains('hbc-stx')) SC.classList.add('hbc-stx');
        let d = SC.querySelector(':scope > .hbc-st');
        if (!d) { d = document.createElement('div'); d.innerHTML = '<span class="l1"><i class="pf"></i></span><span class="l2"><span class="t"></span><span class="est">est</span><span class="bz">biz</span></span>'; SC.appendChild(d); }
        if (!d.querySelector('.bz')) { const bz = document.createElement('span'); bz.className = 'bz'; bz.textContent = 'biz'; d.querySelector('.l2').appendChild(bz); }
        const bzv = s.biz && s.end ? '1' : ''; if (d.dataset.bz !== bzv) d.dataset.bz = bzv;
        const cls = 'hbc-st ' + s.k; if (d.className !== cls) d.className = cls;
        const old = num(d.dataset.end), sameK = d.dataset.k === s.k, nowS = Date.now() / 1000;
        let endN = s.end ? Math.round(s.end) : 0;
        if (sameK && old && (endN ? Math.abs(endN - old) <= 2 : old > nowS - 5)) endN = old;
        if (d.dataset.k !== s.k) d.dataset.k = s.k;
        const end = endN ? String(endN) : ''; if (d.dataset.end !== end) d.dataset.end = end;
        const pl = s.pl ? '1' : ''; if (d.dataset.pl !== pl) d.dataset.pl = pl;
        const sst = (r && r.st) || ''; if (d.dataset.st !== sst) d.dataset.st = sst;
        li.__hbX = X;
        if (d.title) d.title = '';
        const L1 = d.firstChild; let PF = L1.querySelector(':scope > .pf');
        if (!PF) { L1.textContent = ''; PF = document.createElement('i'); PF.className = 'pf'; L1.appendChild(PF); L1.dataset.full = ''; }
        if (L1.dataset.full !== s.l1) { L1.dataset.full = s.l1; L1.dataset.short = s.l1s || ''; L1.dataset.sh = ''; L1.dataset.fw = ''; PF.textContent = s.l1; fitDirty = true; }
        stLine2(d);
    }
    let fitDirty = true;
    function fitFlush() {
        const N = [...document.querySelectorAll('li.hbc-en .hbc-nm b > .nt, li.hbc-ou .hbc-nm b > .nt')];
        const P = [...document.querySelectorAll('li.hbc-en .hbc-st .l1 > .pf, li.hbc-ou .hbc-st .l1 > .pf')];
        const RN = N.map(t => { const B = t.parentElement; return [B, B.clientWidth, t.offsetWidth]; });
        const RP = P.map(t => { const L = t.parentElement; return [L, t, L.clientWidth, t.offsetWidth]; });
        RN.forEach(([B, cw, iw]) => { if (!cw || !iw) return;
            const fs = parseFloat(B.style.fontSize) || 13, want = Math.max(9, Math.min(13, Math.floor(fs * (cw - 1) / iw * 2) / 2));
            if (Math.abs(want - fs) >= 0.5 || !B.style.fontSize) B.style.setProperty('font-size', want + 'px', 'important'); });
        RP.forEach(([L, t, cw, iw]) => { if (!cw) return; const full = L.dataset.full || '', short = L.dataset.short || '';
            if (L.dataset.sh === '1') { if (L.dataset.fw && num(L.dataset.fw) <= cw) { t.textContent = full; L.dataset.sh = ''; } return; }
            if (iw) L.dataset.fw = String(Math.ceil(iw));
            if (short && iw > cw + 0.5) { t.textContent = short; L.dataset.sh = '1'; } });
        fitDirty = false;
    }
    const ownNode = n => { const t = n && (n.nodeType === 1 ? n : n.parentElement); return !!(t && t.closest && t.closest('.hbc-st, .hbc-nm, .hbc-ffc, .hbc-lac')); };
    setInterval(() => {
        document.querySelectorAll('li.hbc-en > .hbc-stx > .hbc-st[data-end], li.hbc-ou > .hbc-stx > .hbc-st[data-end]').forEach(d => { if (d.dataset.end) stLine2(d); }); }, 1000);
    function stWatch(ul) {
        if (ul.__hbcStMO) return;
        ul.__hbcStMO = new MutationObserver(muts => {
            const L = new Set();
            muts.forEach(m => { if (ownNode(m.target)) return;
                const t = m.target.nodeType === 1 ? m.target : m.target.parentElement; const li = t && t.closest && t.closest('li.hbc-en, li.hbc-ou');
                if (li && li.parentElement === ul) L.add(li); });
            L.forEach(li => { const SC = li.querySelector(':scope > [class*="status"]'); if (!SC) return;
                const lost = !SC.classList.contains('hbc-stx') || !SC.querySelector(':scope > .hbc-st'), d = SC.querySelector(':scope > .hbc-st');
                const r = rowInfoRead(li); if (!r) return;
                if (lost || (d && d.dataset.st !== r.st)) { try { statusCell(li, r, li.__hbX); } catch (e) {   } } });
            if (fitDirty) { try { fitFlush(); } catch (e) {   } }
        });
        ul.__hbcStMO.observe(ul, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    }
    function warListTick() {
        warListPass();
        if (document.querySelector('.hbc-nm, .hbc-st')) { try { fitFlush(); } catch (e) {   } }
    }
    function warListPass() {
        if (!/factions\.php/.test(location.href)) return;
        { const fw = document.querySelector('.faction-war');
            if (fw) { const T = [...fw.querySelectorAll(':scope > .tab-menu-cont')];
                const two = ourWarHere() && !!(window.matchMedia && window.matchMedia('(min-width: 785px)').matches) && T.length === 2
                    && T.every(t => t.offsetWidth > 0 && getComputedStyle(t).display !== 'none');
                if (fw.classList.contains('hbc-two') !== two) fw.classList.toggle('hbc-two', two); } }
        rowPass++;
        const rows = warRows();
        if (!rows.length) { warOff(); return; }
        const best = bestTarget();
        const cLocal = {}; let cFound = 0;
        rows.forEach(li => { const cb = catBtn(li); if (!cb) return; cFound++; const r = rowInfo(li); const c = r && catRead(cb);
            if (c && !c.free) cLocal[r.tid] = { name: c.name, mine: c.mine, tname: r.name }; });
        if (cFound && visible()) { if (!CAT.on) { CAT.on = true; CAT.since = Date.now();
                setTimeout(() => { try { warListTick(); } catch (e) {   } }, 3200); }
            CAT.at = Date.now(); CAT.local = cLocal;
            if (!CAT.everSeen) { CAT.everSeen = true; store.set('catSeen', true); } }
        else if (!cFound) CAT.on = false;
        const cm = catMap(), cnt = { online: 0, idle: 0, offline: 0 }, LAM = SU.laMap ? SU.laMap() : {}, FMX = SU.ffMap ? SU.ffMap() : {};
        rows.forEach(li => {
            const r = rowInfo(li); if (!r) return;
            if (visible() && r.st) { const prevU = DOMEN[r.tid] && DOMEN[r.tid].st === r.st ? DOMEN[r.tid].until : 0;
                DOMEN[r.tid] = { st: r.st, until: r.left ? srvNow() + r.left : (r.st === 'Hospital' ? prevU : 0), on: r.on, name: r.name, est: r.est, at: Date.now(),
                    ff: wfFF(li, r.tid, FMX),
                    estTxt: (FMX[r.tid] || {}).est || '' }; }
            if (r.on) { cnt[r.on]++; }
            ['online', 'idle', 'offline'].forEach(k => li.classList.toggle('hbc-la-' + k, r.on === k));
            if (r.st && visible() && seen[r.tid] !== r.st) { const was = seen[r.tid]; seen[r.tid] = r.st;
                const e = S.en[r.tid]; if (was !== undefined || (e && e[0] !== r.st)) repQ[r.tid] = [r.st, r.left ? srvNow() + r.left : 0, was || '']; }
            let col = li.querySelector(':scope > .hbc-col'), b = col && col.querySelector('.hbc-cb');
            if (!col) { col = document.createElement('div'); col.className = 'hbc-col';
                b = document.createElement('button'); b.type = 'button'; b.className = 'hbc-cb'; col.appendChild(b);
                const atk = li.querySelector(':scope > [class*="attack"]'); if (atk) li.insertBefore(col, atk); else { const cl = li.querySelector(':scope > .clear'); li.insertBefore(col, cl || null); }
                li.classList.add('hbc-row');
                b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); const i = rowInfo(li); if (i) doCall(i.tid, i.name, i.st); }); tapify(b); }
            paintBtn(b, r.tid, r.st, cm);
            { const old = col.querySelector('.hbc-mo'); if (old) old.remove(); }
            rallyBtn(col, r.tid, r.name, b, li);
            laCell(li, r, LAM);
            ffCell(li, r, FMX);
            nameCell(li, r, FMX);
            statusCell(li, r, LAM[r.tid]);
            if (li.parentElement) stWatch(li.parentElement);
            { const ta = li.querySelector(':scope > [class*="attack"] > a[href*="sid=attack"]'); if (ta && ta.getAttribute('target') !== '_blank') { ta.setAttribute('target', '_blank'); ta.setAttribute('rel', 'noopener'); } }
            const c = callOf(r.tid, cm), other = c && !c.mine;
            li.classList.toggle('hbc-hide', !!(set.hide && other && !(c && c.joined)));
            li.classList.toggle('hbc-best', !!(best && best.tid === r.tid));
            li.classList.toggle('hbc-mine', !!(c && !other));
            const atk = li.querySelector(':scope > [class*="attack"]'), cbtn = atk && atk.querySelector('.call-button');
            { const al = atk && atk.querySelector(':scope > a[href]'); if (al && !al._hbTap) tapify(al); }
            li.classList.toggle('hbc-cat', !!cbtn);
            let bi = atk && atk.querySelector(':scope > .hbc-incell');
            if ((cbtn || !cFound) && !bi && atk) { bi = document.createElement('button'); bi.type = 'button'; bi.dataset.k = ' hbc-incell'; bi.className = 'hbc-cb hbc-incell';
                atk.insertBefore(bi, cbtn);
                bi.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); const i = rowInfo(li); if (i) doCall(i.tid, i.name, i.st); }); tapify(bi); }
            if (bi) paintBtn(bi, r.tid, r.st, cm);
            if (bi) rallyBtn(atk, r.tid, r.name, bi, li);
        });
        const ul0 = rows[0].closest('ul');
        const compact = !!(ul0 && (!cFound || set.catOne || catNarrow(ul0, [...rows].find(li => li.offsetWidth) || rows[0])));
        if (ul0) ul0.classList.toggle('hbc-compact', compact);
        const fitOn = !!ul0;
        if (ul0) ul0.classList.toggle('hbc-fit', fitOn);
        if (ul0 && cFound && !ul0.__hbcRO && window.ResizeObserver) { let rT = 0; ul0.__hbcRO = new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(() => { try { warListTick(); } catch (e) {   } }, 150); }); ul0.__hbcRO.observe(ul0); }
        if (cFound) {
            let w = 0;
            warRows('.hbc-cat > [class*="attack"]').slice(0, 6).forEach(a => {
                let sum = 0, n = 0; [...a.children].forEach(ch => { const cw = ch.offsetWidth; if (cw) { sum += cw; n++; } });
                w = Math.max(w, sum + Math.max(0, n - 1) * 4 + 6); });
            if (w > 30) { w = Math.min(140, Math.ceil(w)); if (CAT.atkW !== w) { CAT.atkW = w; document.documentElement.style.setProperty('--hbc-atk', w + 'px'); } }
        }
        const list = rows[0].closest('ul');
        const head = list && list.previousElementSibling && !list.previousElementSibling.classList.contains('hbc-bar') ? list.previousElementSibling
            : list && list.previousElementSibling && list.previousElementSibling.previousElementSibling;
        if (head && !head.querySelector(':scope > .hbc-col') && head.querySelector(':scope > [class*="attack"]')) {
            const hc = document.createElement('div'); hc.className = 'hbc-col hbc-colh'; hc.textContent = 'Call';
            head.insertBefore(hc, head.querySelector(':scope > [class*="attack"]')); head.classList.add('hbc-row');
        }
        if (head && head.classList.contains('hbc-row')) {
            const ours = !!rows[0].querySelector(':scope > .hbc-ffc'); let fh = head.querySelector(':scope > .hbc-ffh');
            if (ours && !fh) { fh = document.createElement('div'); fh.className = 'hbc-ffc hbc-ffh'; fh.innerHTML = '<b class="f">FF</b><i class="e">Est</i>'; fh.setAttribute('role', 'button'); tapify(fh);
                fh.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); fh.classList.add('hbc-hit'); setTimeout(() => fh.classList.remove('hbc-hit'), 250); wfHeadSort('ff'); });
                head.insertBefore(fh, head.querySelector(':scope > [class*="points"]') || head.querySelector(':scope > [class*="status"]') || head.querySelector(':scope > .hbc-col') || null); }
            if (!ours && fh) fh.remove();
        }
        if (head && head.classList.contains('hbc-row')) {
            const ours = !!rows[0].querySelector(':scope > .hbc-lac'); let lh = head.querySelector(':scope > .hbc-lach');
            if (ours && !lh) { lh = document.createElement('div'); lh.className = 'hbc-lac hbc-lach'; lh.textContent = 'LAct'; lh.setAttribute('role', 'button'); tapify(lh);
                lh.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); lh.classList.add('hbc-hit'); setTimeout(() => lh.classList.remove('hbc-hit'), 250); wfHeadSort('la'); });
                head.insertBefore(lh, head.querySelector(':scope > .clear')); }
            if (!ours && lh) lh.remove();
        }
        if (head && head.classList.contains('hbc-row')) {
            head.classList.toggle('hbc-cat', cFound > 0);
            head.classList.toggle('hbc-compact', compact);
            head.classList.toggle('hbc-fit', !!list);
        }
        {
            const bl = (() => { const I = bonusInfo(); return I && (I.inWarn || I.mine) ? bonusHtml(false) : ''; })();
            let bar = list && list.previousElementSibling && list.previousElementSibling.classList.contains('hbc-bar') ? list.previousElementSibling : null;
            if (bl && list && !bar) { bar = document.createElement('div'); bar.className = 'hbc-bar';
                list.parentNode.insertBefore(bar, list);
                bar.addEventListener('click', e => { const b = e.target.closest('[data-bonus]'); if (b) doBonus(b.dataset.bonus); }); tapify(bar); }
            if (bar) { if (!bl) bar.remove(); else if (bar.dataset.h !== bl) { bar.dataset.h = bl; bar.innerHTML = bl; } }
        }
        try { wfTick(rows, head); } catch (e) { console.warn(LOG, e); }
        try { fitWarList(rows.filter(li => !li.classList.contains('hbf-hide') && !li.classList.contains('hbc-hide')), list, head, compact, !!list); } catch (e) {   }
        try { nameGrip(head, list, 'en'); nameFit(rows.filter(li => !li.classList.contains('hbf-hide') && !li.classList.contains('hbc-hide')), list, head, 'en'); } catch (e) {   }
        if ((Object.keys(repQ).length || Object.keys(repO).length) && live) { clearTimeout(repT); repT = setTimeout(() => {
            const list2 = Object.entries(repQ).map(([t, v]) => [num(t), v[0], v[1] || 0, v[2] || '']); repQ = {};
            const listO = Object.entries(repO).map(([t, v]) => [num(t), v[0], v[1] || 0, v[2] || '']); repO = {};
            // [HB Suite] Hub API (calling) — CallRoom "st": statuses this war list just showed (only changes)
            send({ t: 'st', list: list2, ours: listO }); }, 300); }
        try { catMirSync(); } catch (e) {   }
        if (CAT.on && visible() && live && Date.now() - CAT.since > 3000) {
            const list3 = Object.entries(cLocal).map(([t, c]) => [num(t), c.mine ? '' : c.name, c.mine ? 1 : 0, c.tname]).sort((a, b) => a[0] - b[0]);
            const key = JSON.stringify(list3);
            if (key !== CAT.sent || (list3.length && Date.now() - CAT.sentAt > 30000)) { CAT.sent = key; CAT.sentAt = Date.now();
                // [HB Suite] Hub API (calling) — CallRoom "cat": the calls CAT's buttons show on this war list
                send({ t: 'cat', list: list3, name: me.name }); }
        }
    }


    const catRally = li => li ? li.querySelector('.rally-button') : null;
    const catRallyOn = b => !!b && (b.getAttribute('aria-pressed') === 'true' || b.classList.contains('active') || b.classList.contains('rallied'));
    function rallyBtn(host, tid, tname, after, li) {
        if (!host) return;
        let b = host.querySelector(':scope > .hbc-ra');
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'hbc-ra';
            b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); doRally(num(b.dataset.tid), b.dataset.tn || '', b.closest('li')); }); tapify(b);
            if (after && after.parentNode === host) host.insertBefore(b, after.nextSibling); else host.appendChild(b); }
        if (b.dataset.tid !== String(tid)) b.dataset.tid = tid; if (b.dataset.tn !== String(tname)) b.dataset.tn = tname;
        const h = S.calls[tid], mine = !!(h && num(h.pid) === me.pid), joined = !!(h && h.j && h.j[me.pid]);
        const cb = catRally(li), on = joined || catRallyOn(cb), n = h ? Object.keys(h.j || {}).length : 0;
        const dis = mine || (!h && !cb);
        const cls = 'hbc-ra' + (on ? ' on' : '') + (dis ? ' off' : '');
        if (b.className !== cls) b.className = cls;
        const t = '🤝' + (n ? n : '');
        if (b.textContent !== t) b.textContent = t;
        if (b.disabled !== dis) b.disabled = dis;
        const al = on ? 'Leave the rally' : 'Rally'; if (b.getAttribute('aria-label') !== al) b.setAttribute('aria-label', al);
    }
    async function doRally(tid, tname, li) {
        tid = num(tid); if (!tid) return;
        const h = S.calls[tid], cb = catRally(li);
        if (h && num(h.pid) !== me.pid) {
            const was = !!(h.j && h.j[me.pid]);
            await doJoin(tid, tname);
            const now = !!(S.calls[tid] && S.calls[tid].j && S.calls[tid].j[me.pid]);
            // [HB Suite] CAT (calling) — presses CAT's rally on this row so CAT-only members see you rallying too
            if (cb && set.catMirror && now !== was && catRallyOn(cb) !== now) cb.click();
            drawAll(); return;
        }
        if (h && num(h.pid) === me.pid) return toast(`${tname} is your call - teammates rally on you.`, 'inf');
        // [HB Suite] CAT (calling) — CAT's own rally on an enemy nobody has called in the Suite
        if (cb) { cb.click(); setTimeout(drawAll, 300); return; }
        toast(`Nobody has called ${tname} yet - rally once a teammate calls them.`, 'inf');
    }
    const FIT_STD = /^(member|level|left|points|status|attack|clear|hbc-col|hbc-colh|cat-la-col|cat-la-header|cat-lo-col|cat-lo-header|hbc-hl|hbc-lac)$/;
    const FX = ':not(#hbcx0):not(#hbcx1)';
    const HB_GONE = 'position:absolute !important;visibility:hidden !important;pointer-events:none !important;left:0 !important;top:0 !important;height:0 !important;overflow:hidden !important;clip-path:inset(50%) !important;';
    const colKey = el => { const c = String(el.className || '').split(/\s+/)[0] || ''; return c.replace(/___.*$/, ''); };
    const WF_DEF = () => ({ preset: 'all', act: { online: 1, idle: 1, offline: 1 }, st: { Okay: 1, Hospital: 1, Traveling: 1, Abroad: 1, Jail: 1, Federal: 1 },
        ffMin: '', ffMax: '', sMin: '', sMax: '', sort: 'torn', show: 'both', cols: { level: 0 }, min: false, lvDef: 1 });
    let WF = (() => { const d = WF_DEF(), v = store.get('wf', null) || {};
        const o = Object.assign(d, v, { act: Object.assign(d.act, v.act || {}), st: Object.assign(d.st, v.st || {}), cols: Object.assign({}, v.cols || {}) });
        if (!v.lvDef) { o.cols.level = 0; o.lvDef = 1; try { store.set('wf', o); } catch (e) {   } }
        return o; })();
    const wfSave = () => store.set('wf', WF);
    if (WF.preset === 'hit') { WF.ffMin = ''; WF.ffMax = ''; WF.st.Abroad = 1; }
    const WF_PRE = [['hit', '🎯 Hittable now'], ['ff', '📏 My FF range'], ['hosp5', '⏱ Out of hosp <5m'], ['terms', '⚖ Allowed by terms'], ['all', '👥 All']];
    const WF_SORT = [['torn', 'Torn default'], ['ff_d', 'FF high → low'], ['ff_a', 'FF low → high'], ['st_d', 'Stats high → low'], ['st_a', 'Stats low → high'],
        ['lv_d', 'Level high → low'], ['lv_a', 'Level low → high'], ['sc_d', 'Score high → low'], ['stat', 'Status (okay, then hosp time)'], ['la', 'Last action (recent first)']];
    const WF_SHOW = [['both', 'FF + stats'], ['ff', 'FF only'], ['stats', 'Stats only'], ['none', 'None']];
    const WF_ACT = [['online', 'Online'], ['idle', 'Idle'], ['offline', 'Offline']];
    const WF_ST = [['Okay', 'Okay'], ['Hospital', 'Hosp'], ['Traveling', 'Travel'], ['Abroad', 'Abroad'], ['Jail', 'Jail'], ['Federal', 'Fed']];
    const WF_COLS = [['level', 'Level', '[class*="level___"]', '[class*="level___"]'], ['points', 'Score', '[class*="points___"]', '[class*="points___"], .hbc-hl[data-k="points"]'],
        ['status', 'Status', '[class*="status___"]', '[class*="status___"], .hbc-hl[data-k="status"]'], ['est', 'FF / Est', '.hbc-ffc', '.hbc-ffh, .hbc-hl[data-k="hbc-ffc"]'],
        ['la', 'Last action', '.cat-la-col, .hbc-lac', '.cat-la-header, .hbc-hl[data-k="la"], .hbc-lach']];
    const wfNum = v => { const m = /([\d.]+)\s*([kmbt]?)/i.exec(String(v || '').replace(/,/g, '')); if (!m) return null;
        return Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[2].toLowerCase()] || 1); };
    const wfFF = (li, tid, FM) => { const f = FM[tid]; if (f && f.src === 'a' && f.ff != null) return Number(f.ff);
        const b = li.querySelector('.ff-column'), n = b && /fair fight\s*([\d.]+)/i.exec(b.textContent); if (n) return Number(n[1]);
        return f && f.ff != null ? Number(f.ff) : null; };
    const wfStats = (li, tid, FM) => { const f = FM[tid]; const v = f && f.est ? wfNum(f.est) : null; if (v) return v;
        const e = num(li.getAttribute('data-est-value')); return e > 0 ? e : null; };
    const wfLevel = li => { const a = li.querySelector('[class*="level___"]'); const m = a ? /(\d+)/.exec(a.textContent) : /Lvl\s*(\d+)/.exec((li.querySelector('[class*="member"]') || li).textContent); return m ? num(m[1]) : null; };
    const wfLA = li => { const o = li.querySelector(':scope > .hbc-lac'); if (o) return o.dataset.m === '' || o.dataset.m == null ? null : num(o.dataset.m);
        const a = li.querySelector('.cat-la-col'); if (!a) return null; const t = a.textContent.toLowerCase();
        if (/now|online/.test(t)) return 0; const m = /(\d+)\s*(m|h|d)/.exec(t); return m ? num(m[1]) * ({ m: 1, h: 60, d: 1440 }[m[2]]) : null; };
    const wfFFS = () => !!document.querySelector('[class*="_ff-filter-box"], .ff-column, .ffscouter-cell');
    const wfVal = (k, lo) => { const v = String(WF[k] || '').trim(); if (!v) return null; return /s/.test(k) ? wfNum(v) : Number(v) || (v === '0' ? 0 : null); };
    function wfPreset(k) {
        const d = WF_DEF(), R = SU.ffRange ? SU.ffRange() : null;
        Object.assign(WF, { preset: k, act: d.act, st: d.st, ffMin: '', ffMax: '', sMin: '', sMax: '' });
        if (k === 'ff' && R) { WF.ffMin = Number(R.lo).toFixed(2); WF.ffMax = Number(R.hi).toFixed(2); }
        if (k === 'hit') WF.st = { Okay: 1, Hospital: 0, Traveling: 0, Abroad: 1, Jail: 0, Federal: 0 };
        if (k === 'hosp5') WF.st = { Okay: 1, Hospital: 1, Traveling: 0, Abroad: 0, Jail: 0, Federal: 0 };
        wfSave();
    }
    function wfMatch(li, r, FM) {
        if (r.on && !WF.act[r.on]) return false;
        const st = r.st || 'Okay'; if (WF.st[st] === 0) return false;
        if (WF.preset === 'hosp5' && st === 'Hospital' && !(r.left > 0 && r.left <= 300)) return false;
        if (WF.preset === 'hit') { const e = enOf(r.tid), loc = e && e.loc ? e.loc : (st === 'Abroad' ? '?' : 'Torn');
            if ((st === 'Okay' || st === 'Abroad') && loc !== myLoc()) return false; }
        if (WF.preset === 'terms' && SU.termOn() && SU.termBad(r.tid, r.on)) return false;
        const f0 = wfVal('ffMin'), f1 = wfVal('ffMax');
        if (f0 != null || f1 != null) { const v = wfFF(li, r.tid, FM); if (v == null || (f0 != null && v < f0) || (f1 != null && v > f1)) return false; }
        const s0 = wfVal('sMin'), s1 = wfVal('sMax');
        if (s0 != null || s1 != null) { const v = wfStats(li, r.tid, FM); if (v == null || (s0 != null && v < s0) || (s1 != null && v > s1)) return false; }
        return true;
    }
    function wfKey(li, r, FM, i) {
        const k = WF.sort.replace(/_[ad]$/, ''), d = /_d$/.test(WF.sort) ? -1 : 1;
        let v = null;
        if (k === 'ff') v = wfFF(li, r.tid, FM); else if (k === 'st') v = wfStats(li, r.tid, FM); else if (k === 'lv') v = wfLevel(li);
        else if (k === 'sc') v = wfNum((li.querySelector('[class*="points___"]') || {}).textContent);
        else if (k === 'stat') { const s0 = li.__hbst || stInfo(r, null), now = Date.now() / 1000;
            const left = s0.g === 1 && s0.end ? Math.max(0, s0.end - now) + (s0.back || 0) : (s0.v || 0);
            v = s0.g * 1e7 + Math.min(9.99e6, left); }
        else if (k === 'la') { const a = { online: 0, idle: 1, offline: 2 }[r.on]; const m = wfLA(li); v = (a == null ? 3 : a) * 1e6 + (m == null ? 9e5 : m); }
        return v == null ? null : v * d;
    }
    let hsLast = { k: '', at: 0 };
    function wfHeadSort(k) {
        k = String(k || '');
        const base = /points|^\s*sc(ore)?\b/i.test(k) ? 'sc' : /status/i.test(k) ? 'stat' : /level|^\s*lvl\b/i.test(k) ? 'lv' : /^la$|cat-la|lact|l\.act|last/i.test(k) ? 'la'
            : /^\s*ff\b|ff-|ffscout/i.test(k) ? 'ff' : /ti-|est|bs\b|bsp|ts-|^\s*ts\b|ips|stat/i.test(k) ? 'st' : /member/i.test(k) ? 'torn' : '';
        if (!base) return false;
        if (hsLast.k === base && Date.now() - hsLast.at < 800) return true;
        hsLast = { k: base, at: Date.now() };
        if (base === 'torn' || base === 'stat' || base === 'la') WF.sort = base;
        else WF.sort = WF.sort === base + '_d' ? base + '_a' : base + '_d';
        wfSave(); wfSig = ''; drawAll(); return true;
    }
    function wfKeyOfCell(c) {
        const cl = String(c.className || ''), t = (c.textContent || '').trim();
        if (/member/.test(cl)) return 'member'; if (/points/.test(cl)) return 'points'; if (/status/.test(cl)) return 'status';
        if (/level/.test(cl) && !/ffscouter/.test(cl)) return 'level'; if (/cat-la|lact/i.test(cl) || /^L\.?Act/i.test(t)) return 'la';
        if (/ff-/.test(cl) || /^FF/.test(t)) return 'ff'; if (/ti-|ts-|est|bs/.test(cl) || /EST|IPS/.test(t)) return 'ti-column';
        return '';
    }
    let wfSig = '', wfOrdN = 0;
    function wfTick(rows, head) {
        const FM = SU.ffMap ? SU.ffMap() : {};
        const termOn = !!SU.termOn();
        if (WF.preset === 'terms' && !termOn) wfPreset('all');
        if (!document.body.classList.contains('hbf-on')) document.body.classList.add('hbf-on');
        wfCss();
        if (head && !head.__hbfH) { head.__hbfH = true;
            head.addEventListener('click', ev => { if (ev.target.closest('.hbc-hl, .hbc-ffh, .hbc-lach, .hbc-colh, .hbc-ngrip')) return;
                const c = [...head.children].find(x => x.contains(ev.target)); if (!c) return;
                const k = wfKeyOfCell(c); if (!k) return;
                ev.preventDefault(); ev.stopImmediatePropagation(); wfHeadSort(k); }, true); }
        if (head) [...head.children].forEach(c => { if (!c._hbTap && !c.classList.contains('hbc-hl') && wfKeyOfCell(c) && wfKeyOfCell(c) !== 'member') tapify(c); });
        let shown = 0; const keyed = [];
        rows.forEach((li, i) => {
            const r = rowInfo(li); if (!r) return;
            const ok = wfMatch(li, r, FM);
            li.classList.toggle('hbf-hide', !ok);
            if (ok && li.style.display === 'none') li.style.removeProperty('display');
            if (ok && !li.classList.contains('hbc-hide')) shown++;
            keyed.push([li, WF.sort === 'torn' ? i : wfKey(li, r, FM, i), i]);
        });
        if (WF.sort !== 'torn') keyed.sort((a, b) => a[1] == null ? (b[1] == null ? a[2] - b[2] : 1) : b[1] == null ? -1 : a[1] - b[1] || a[2] - b[2]);
        keyed.forEach(([li], n) => { const v = String(n + 1); if (li.dataset.hbo !== v) li.dataset.hbo = v; });
        { const eu = rows.length && rows[0].parentElement; if (eu && !eu.classList.contains('hbc-ordl')) eu.classList.add('hbc-ordl'); }
        if (Math.max(keyed.length, document.querySelectorAll('li.hbc-ou').length) > wfOrdN) { wfOrdN = keyed.length + 20; const o = document.getElementById('hbf-ord') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'hbf-ord' }));
            let t = ''; for (let n = 1; n <= wfOrdN; n++) t += `ul[class*="members-list"] > li.hbc-en[data-hbo="${n}"]${FX}, ul[class*="members-list"] > li.hbc-ou[data-hbo="${n}"]${FX}{order:${n} !important;}\n`; o.textContent = t; }
        try {
            const ours = [...document.querySelectorAll('ul[class*="members-list"]')].filter(u => ulSide(u) === 'ours');
            const kO = [];
            const OLi = []; ours.forEach(u => [...u.children].forEach(li => { if (li.tagName === 'LI') OLi.push(li); }));
            const OIDS = OLi.map(li => { const r = rowInfo(li); return r ? r.tid : 0; }).filter(Boolean);
            const OM0 = SU.ourFfMap ? SU.ourFfMap(OIDS) : {};
            const humO = n => { n = num(n); return !n ? '' : n >= 1e12 ? (n / 1e12).toFixed(2) + 't' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'b' : n >= 1e6 ? Math.round(n / 1e6) + 'm' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n); };
            const OF = {};
            OLi.forEach(li => { const r = rowInfo(li); if (!r) return; const o = OM0[r.tid] || {}, fv = li.getAttribute('data-ff-value'), ev = li.getAttribute('data-est-value');
                OF[r.tid] = { ff: o.ff != null ? o.ff : (fv && isFinite(Number(fv)) ? Number(fv) : null), est: o.est || humO(ev), src: 'a' }; });
            ours.forEach(u => { if (!u.classList.contains('hbc-ordl')) u.classList.add('hbc-ordl'); });
            const OST = SU.ourStMap ? SU.ourStMap() : {};
            ours.forEach(u => [...u.children].forEach((li, i) => { if (li.tagName !== 'LI') return; const r = rowInfo(li); if (!r) return;
                if (!li.classList.contains('hbc-ou')) li.classList.add('hbc-ou');
                statusCell(li, r, OST[r.tid]);
                if (r.st && visible() && seenO[r.tid] !== r.st) { const was = seenO[r.tid]; seenO[r.tid] = r.st; const o = OST[r.tid];
                    if (was !== undefined || (o && o.state && o.state !== r.st)) repO[r.tid] = [r.st, r.left ? srvNow() + r.left : 0, was || '']; }
                stWatch(u);
                const st = r.st || 'Okay', ok = !(r.on && !WF.act[r.on]) && WF.st[st] !== 0;
                li.classList.toggle('hbf-hide', !ok);
                kO.push([li, WF.sort === 'torn' ? i : wfKey(li, r, OF, i), i]); }));
            if (WF.sort !== 'torn') kO.sort((a, b) => a[1] == null ? (b[1] == null ? a[2] - b[2] : 1) : b[1] == null ? -1 : a[1] - b[1] || a[2] - b[2]);
            kO.forEach(([li], n) => { const v = String(n + 1); if (li.dataset.hbo !== v) li.dataset.hbo = v; });
            kO.forEach(([li]) => { const r = rowInfo(li); if (!r) return;
                const FMo = {}; FMo[r.tid] = OF[r.tid] || {}; ffCell(li, r, FMo);
                nameCell(li, r, FMo);
                });
            ours.forEach(u => { const h = u.previousElementSibling; if (!h || h.tagName === 'UL') return;
                if (!h.classList.contains('hbc-ouh')) h.classList.add('hbc-ouh');
                if (!h.querySelector(':scope > .hbc-ffh')) { const fh = document.createElement('div'); fh.className = 'hbc-ffc hbc-ffh'; fh.innerHTML = '<b class="f">FF</b><i class="e">Est</i>';
                    fh.setAttribute('role', 'button'); tapify(fh);
                    fh.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); wfHeadSort('ff'); });
                    h.insertBefore(fh, h.querySelector(':scope > [class*="points"]') || null); }
                [...h.children].forEach(c => { if (!c._hbTap && !c.classList.contains('hbc-ffh') && wfKeyOfCell(c) && wfKeyOfCell(c) !== 'member') tapify(c); });
                if (!h.__hbfH) { h.__hbfH = true;
                    h.addEventListener('click', ev => { if (ev.target.closest('.hbc-ffh, .hbc-ngrip')) return;
                        const c = [...h.children].find(x => x.contains(ev.target)); if (!c) return;
                        const k = wfKeyOfCell(c); if (!k) return;
                        ev.preventDefault(); ev.stopImmediatePropagation(); wfHeadSort(k); }, true); }
                nameGrip(h, u, 'ou'); nameFit([...u.querySelectorAll(':scope > li.hbc-ou')].filter(li => !li.classList.contains('hbf-hide')), u, h, 'ou');
                const r0 = [...u.querySelectorAll(':scope > li.hbc-ou')].find(li => li.offsetWidth && !li.classList.contains('hbf-hide'));
                if (r0) [...h.children].forEach(hc => { if (!hc.offsetWidth) return;
                    const k = colKey(hc), rk = k === 'cat-la-header' ? 'cat-la-col' : k;
                    const rc = [...r0.children].find(c => colKey(c) === rk && c.offsetWidth); if (!rc) return;
                    if (getComputedStyle(rc).position === 'absolute') return;
                    const w = Math.round(rc.getBoundingClientRect().width) + 'px';
                    if (hc.style.width !== w) { ['flex-basis', 'width', 'max-width', 'min-width'].forEach(p => hc.style.setProperty(p, w, 'important')); hc.style.setProperty('flex-grow', '0', 'important'); hc.style.setProperty('flex-shrink', '0', 'important'); hc.style.setProperty('box-sizing', 'border-box', 'important'); }
                    const ml = getComputedStyle(rc).marginLeft;
                    if (hc.style.marginLeft !== ml || hc.style.getPropertyPriority('margin-left') !== 'important') hc.style.setProperty('margin-left', ml, 'important'); }); });
        } catch (e) {   }
        wfColsInline(rows, head);
        wfPanel(rows, shown, termOn);
        { const wrap = rows[0] && rows[0].closest('.faction-war'); leadCallsDraw('war', wrap); }
    }
    let dupAt = 0, dupCatTried = false, dupBusy = false;
    async function dupOff(rows) {
        if (dupBusy || !visible() || Date.now() - dupAt < 10000) return;
        dupAt = Date.now(); dupBusy = true;
        try {
            // [HB Suite] FFScouter — presses its own "Turn off filtering" (the Suite filters the war list)
            const ff = document.querySelector('[class*="_ff-filter-box__header"] button[title="Turn off filtering"]');
            if (ff) { ff.click(); toast('🔕 FFScouter filtering turned off - the Suite filters the war list.', 'inf', 6000); }
            // [HB Suite] CAT — its own "Sort the list automatically" switch (the Suite sorts the war list)
            let sw = document.getElementById('tab-setting-auto-sort');
            const catSorts = rows.some(li => li.style && li.style.order !== '');
            const CD = ['tab-setting-cd-energy', 'tab-setting-cd-drug', 'tab-setting-cd-med'];
            const cdOn = () => CD.map(id => document.getElementById(id)).filter(x => x && x.checked);
            const cdCells = !!document.querySelector('ul[class*="members-list"] > li > .cd-column');
            if ((!sw || (cdCells && !document.getElementById(CD[0]))) && (catSorts || cdCells) && !dupCatTried) {
                dupCatTried = true;
                const tb = [...document.querySelectorAll('#custom-tabs-menu button')].find(x => /^settings$/i.test(x.textContent.trim()));
                if (tb) { const wasOpen = tb.classList.contains('active'); if (!wasOpen) tb.click();
                    for (let i = 0; i < 20 && !(sw = document.getElementById('tab-setting-auto-sort')); i++) await new Promise(r => setTimeout(r, 100));
                    if (sw && sw.checked) { sw.click(); toast('🔕 CAT "Sort the list automatically" turned off - the Suite sorts the war list.', 'inf', 6000); sw = null; }
                    { const on = cdOn(); if (on.length) { on.forEach(x => x.click()); toast('🔕 CAT\'s energy / drug / med cooldown icons turned off on the war list.', 'inf', 6000); } }
                    if (!wasOpen && tb.classList.contains('active')) tb.click(); }
            }
            { const on = cdOn(); if (on.length) { on.forEach(x => x.click()); toast('🔕 CAT\'s energy / drug / med cooldown icons turned off on the war list.', 'inf', 6000); } }
            if (sw && sw.checked) { sw.click(); toast('🔕 CAT "Sort the list automatically" turned off - the Suite sorts the war list.', 'inf', 6000); }
        } catch (e) {   }
        dupBusy = false;
    }
    const WF_KEEP_ROW = [':scope > [class*="member"]', '[class*="level___"]', '[class*="points"]', '[class*="status"]', '[class*="attack"]', '.hbc-col', '.hbc-ffc', '.hbc-lac', '.clear', '.cat-la-col'];
    const WF_KEEP_HEAD = ['[class*="member"]', '[class*="level___"]', '[class*="points"]', '[class*="status"]', '[class*="attack"]', '.hbc-col', '.hbc-ffc', '.hbc-lac', '.clear', '.cat-la-header', '.hbc-hl'];
    const wfKeep = (el, L) => L.some(q => { try { return el.matches(q.replace(':scope > ', '')); } catch (e) { return false; } });
    function wfHideInline(x, off) {
        if (off) { if (x.style.getPropertyPriority('display') === 'important' && x.style.display !== 'none') { x.dataset.hbfD = x.style.display; x.style.setProperty('display', 'none', 'important'); }
            else if (x.style.display !== 'none') { x.dataset.hbfD = x.dataset.hbfD || ''; x.style.setProperty('display', 'none', 'important'); } }
        else if (x.dataset.hbfD != null) { const d = x.dataset.hbfD; delete x.dataset.hbfD; if (x.style.display === 'none') { if (d) x.style.setProperty('display', d, 'important'); else x.style.removeProperty('display'); } }
    }
    function wfColsInline(rows, head) {
        const cells = [];
        WF_COLS.forEach(c => { const off = WF.cols[c[0]] === 0;
            rows.forEach(li => li.querySelectorAll(':scope > ' + c[2].split(',').join(', :scope > ')).forEach(x => cells.push([x, off])));
            if (head) head.querySelectorAll(':scope > ' + c[3].split(',').join(', :scope > ')).forEach(x => cells.push([x, off])); });
        cells.forEach(([x, off]) => {
            if (off) { if (x.style.getPropertyPriority('display') === 'important' && x.style.display !== 'none') { x.dataset.hbfD = x.style.display; x.style.setProperty('display', 'none', 'important'); }
                else if (!x.style.display) x.style.setProperty('display', 'none', 'important'), x.dataset.hbfD = x.dataset.hbfD || ''; }
            else if (x.dataset.hbfD != null) { const d = x.dataset.hbfD; delete x.dataset.hbfD;
                if (x.style.display === 'none') { if (d) x.style.setProperty('display', d, 'important'); else x.style.removeProperty('display'); } }
        });
    }
    function wfCss() {
        let st = document.getElementById('hbf-css');
        const off = WF_COLS.filter(c => WF.cols[c[0]] === 0);
        const sig = JSON.stringify([off.map(c => c[0]), WF.show]);
        if (st && st.dataset.sig === sig) return;
        if (!st) { st = document.createElement('style'); st.id = 'hbf-css'; document.head.appendChild(st); }
        st.dataset.sig = sig;
        const L = `body.hbf-on ul[class*="members-list"] > li.hbc-en`, LO = `body.hbf-on ul[class*="members-list"] > li.hbc-ou`;
        st.textContent = `
body.hbf-on #cat-war-filter, body.hbf-on #rankedWarFilter, body.hbf-on .tt-container.tt-filter, body.hbf-on [class*="_ff-filter-box"]{display:none !important;}
${L}.hbf-hide${FX}, body.hbf-on ul[class*="members-list"] > li.hbc-ou.hbf-hide${FX}{display:none !important;}   /* (0.3.41) + our list */
${L}:not(.hbf-hide):not(.hbc-hide){display:flex !important;}
body.hbf-on ul.hbc-ordl[class*="members-list"]${FX}{display:flex !important;flex-direction:column !important;}   /* (0.3.44) the sort ("order") works without CAT */
${off.map(c => c[2].split(',').map(x => `${L} > ${x.trim()}${FX}`).join(',') + ',' + c[3].split(',').map(x => `body.hbf-on .hbc-row > ${x.trim()}${FX}`).join(',') + '{display:none !important;}').join('\n')}
${L} > ${WF_KEEP_ROW.map(q => `:not(${q.replace(':scope > ', '')})`).join('')}${FX}, ${L} .cat-loadout-btn${FX}, body.hbf-on .hbc-row:not(li) > ${WF_KEEP_HEAD.map(q => `:not(${q})`).join('')}${FX}{${HB_GONE}}
html.hbc-fitted .hbc-row.hbc-fit > .hbc-ffh${FX}, html.hbc-fitted .hbc-row.hbc-fit > .hbc-lach${FX}{display:none !important;}
${WF.show === 'ff' || WF.show === 'none' ? `${L} > .hbc-ffc .e${FX}, ${LO} > .hbc-ffc .e${FX}, body.hbf-on .hbc-row > .hbc-ffh .e${FX}, .hbc-ouh > .hbc-ffh .e${FX}{display:none !important;}` : ''}
${WF.show === 'stats' || WF.show === 'none' ? `${L} > .hbc-ffc .f${FX}, ${LO} > .hbc-ffc .f${FX}, body.hbf-on .hbc-row > .hbc-ffh .f${FX}, .hbc-ouh > .hbc-ffh .f${FX}{display:none !important;}` : ''}
${WF.show === 'none' ? `${L} > .hbc-ffc${FX}, ${LO} > .hbc-ffc${FX}, body.hbf-on .hbc-row > .hbc-ffh${FX}, .hbc-ouh > .hbc-ffh${FX}{display:none !important;}` : ''}
${WF.show === 'ff' ? [['e', '#57d98a'], ['m', '#ffd454'], ['d', '#ff9646'], ['i', '#ff5a5a']].map(([d, c]) => `${L} > .hbc-ffc[data-d="${d}"] .f${FX}, ${LO} > .hbc-ffc[data-d="${d}"] .f${FX}{color:${c} !important;}`).join('') : ''}
#hbf-panel{display:block;width:100%;box-sizing:border-box;margin:6px 0;container-type:inline-size;}
.hbf{background:#1b1d21;border:1px solid #3a3326;border-radius:9px;padding:7px 9px;color:#e6e6e6;font:12px/1.35 Arial,sans-serif;text-align:center;box-sizing:border-box;}
.hbf .hd{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;} .hbf .nm{font-weight:bold;color:#fff;font-size:13px;}
.hbf .ct{color:#9aa0a8;font-size:11px;white-space:nowrap;} .hbf .ct b{color:#FFB454;}
.hbf .btn{background:#FFB454;color:#2a1c00;border:0;border-radius:6px;font:bold 11px/18px Arial,sans-serif;padding:1px 8px;cursor:pointer;white-space:nowrap;touch-action:manipulation;}
.hbf .gh{background:transparent;color:#FFB454;border:1px solid #FFB454;} .hbf .bl{background:transparent;color:#8fb0ff;border:1px solid #8fb0ff;}
.hbf .row{display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:wrap;}
.hbf .ch{display:inline-flex;align-items:center;gap:4px;border:1px solid #444;background:#26292e;color:#cfd3d8;border-radius:12px;padding:2px 8px;font:11px/16px Arial,sans-serif;cursor:pointer;white-space:nowrap;touch-action:manipulation;}
.hbf .ch.on{background:rgba(255,180,84,.16);border-color:#FFB454;color:#ffd9a6;} .hbf .ch.off{opacity:.45;text-decoration:line-through;}
.hbf .ps .ch{border-radius:7px;padding:3px 9px;font-weight:bold;}
.hbf .sec{background:#16181b;border:1px solid #2c3036;border-radius:7px;padding:5px 6px;min-width:0;}
.hbf .t{font:bold 10px Arial,sans-serif;color:#9aa0a8;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px;}
.hbf .qs{margin-top:7px;} .hbf .g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:7px;} .hbf .wide{grid-column:span 2;}
.hbf select,.hbf input{background:#121417;border:1px solid #3a3f47;color:#e6e6e6;border-radius:5px;font:12px Arial,sans-serif;padding:2px 4px;text-align:center;max-width:100%;}
.hbf input{width:58px;}
.hbf.min .bd{display:none;}
@container (max-width:560px){ .hbf .g{grid-template-columns:repeat(2,minmax(0,1fr));} }
@media (max-width:600px){ .hbf .g{grid-template-columns:repeat(2,minmax(0,1fr));} }`;
    }
    function wfHtml(shown, all, termOn, cols, ffs) {
        const pl = WF.preset === 'custom' ? '⚙ Custom' : (WF_PRE.find(x => x[0] === WF.preset) || WF_PRE[4])[1];
        const ch = (grp, k, l, on) => `<button type="button" class="ch ${on ? 'on' : 'off'}" data-wf="${grp}:${k}">${esc(l)}</button>`;
        const opt = (L, v) => L.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
        const inp = (k, ph) => `<input type="text" inputmode="decimal" autocomplete="off" data-wfi="${k}" placeholder="${ph}" value="${esc(WF[k] || '')}">`;
        const pre = WF_PRE.filter(x => x[0] !== 'terms' || termOn);
        return `<div class="hbf${WF.min ? ' min' : ''}"><div class="hd"><span class="nm">🔎 Filters</span><span class="ct"><b class="hbf-n">${shown}</b> / ${all} shown · ${esc(pl)}</span>
            <button type="button" class="btn gh" data-wfa="reset">Reset</button><button type="button" class="btn" data-wfa="min">${WF.min ? '▾ Show' : '▴ Hide'}</button></div>
            <div class="bd"><div class="sec qs"><div class="t">Quick select</div><div class="row ps">${pre.map(([k, l]) => `<button type="button" class="ch${WF.preset === k ? ' on' : ''}" data-wfp="${k}">${esc(l)}</button>`).join('')}</div></div>
            <div class="g">
              <div class="sec"><div class="t">Activity</div><div class="row">${WF_ACT.map(([k, l]) => ch('act', k, l, WF.act[k] !== 0)).join('')}</div></div>
              <div class="sec"><div class="t">Status</div><div class="row">${WF_ST.map(([k, l]) => ch('st', k, l, WF.st[k] !== 0)).join('')}</div></div>
              <div class="sec"><div class="t">FF score</div><div class="row">${inp('ffMin', 'Min')} – ${inp('ffMax', 'Max')}</div></div>
              <div class="sec"><div class="t">Stats (est.)</div><div class="row">${inp('sMin', 'Min')} – ${inp('sMax', 'Max')}</div></div>
              <div class="sec"><div class="t">Sort</div><select data-wfs="sort">${opt(WF_SORT, WF.sort)}</select></div>
              <div class="sec"><div class="t">Show</div><select data-wfs="show">${opt(WF_SHOW, WF.show)}</select></div>
              ${cols.length ? `<div class="sec wide"><div class="t">Columns</div><div class="row">${cols.map(c => ch('col', c[0], c[1] + (WF.cols[c[0]] !== 0 && nameStep.has(c[0] === 'la' ? 'hbc-lac' : c[0]) ? ' · no room' : ''), WF.cols[c[0]] !== 0)).join('')}</div></div>` : ''}
            </div></div></div>`;
    }
    function wfPanel(rows, shown, termOn) {
        const wrap = rows[0] && rows[0].closest('.faction-war'), host = wrap && wrap.parentNode; if (!host) return;
        let P = document.getElementById('hbf-panel');
        if (!P) { P = document.createElement('div'); P.id = 'hbf-panel';
            P.addEventListener('click', ev => {
                const b = ev.target.closest('[data-wf], [data-wfp], [data-wfa]'); if (!b) return; ev.preventDefault(); ev.stopPropagation();
                if (b.dataset.wfp) wfPreset(b.dataset.wfp);
                else if (b.dataset.wfa === 'min') WF.min = !WF.min;
                else if (b.dataset.wfa === 'reset') { const keep = { sort: WF.sort, show: WF.show, cols: WF.cols, min: WF.min }; WF = Object.assign(WF_DEF(), keep); }
                else if (b.dataset.wfa === 'cmp') { const f = [...document.querySelectorAll('button')].find(x => /Compare Activity/i.test(x.textContent) && !x.closest('#hbf-panel'));
                    // [HB Suite] FFScouter — presses FFScouter's own "Compare Activity" (it opens its comparison page)
                    if (f) f.click(); else toast('FFScouter\'s Compare activity isn\'t on this page.', 'inf'); return; }
                else { const [g, k] = b.dataset.wf.split(':'); const o = g === 'act' ? WF.act : g === 'st' ? WF.st : WF.cols;
                    o[k] = o[k] === 0 ? 1 : 0; if (g !== 'col') WF.preset = 'custom'; }
                wfSave(); wfSig = ''; drawAll(); });
            P.addEventListener('change', ev => { const t = ev.target;
                if (t.dataset.wfi) { WF[t.dataset.wfi] = t.value.trim(); WF.preset = 'custom'; }
                else if (t.dataset.wfs) WF[t.dataset.wfs] = t.value; else return;
                wfSave(); wfSig = ''; drawAll(); });
            tapify(P); }
        const lcw = document.getElementById('hbc-lcw'), before = lcw && lcw.parentNode === host ? lcw : wrap;
        if (P.parentNode !== host || P.nextSibling !== before) host.insertBefore(P, before);
        const r0 = rows.find(li => li.offsetWidth) || rows[0];
        const cols = WF_COLS.filter(c => WF.cols[c[0]] === 0 || nameStep.has(c[0] === 'la' ? 'hbc-lac' : c[0]) || [...r0.querySelectorAll(':scope > ' + c[2].split(',').join(', :scope > '))].some(x => x.offsetWidth > 0));
        const ffs = wfFFS();
        const sig = JSON.stringify([WF, rows.length, termOn, cols.map(c => c[0]), ffs, [...nameStep]]);
        const act = document.activeElement;
        if (sig !== wfSig && !(act && P.contains(act) && /INPUT|SELECT/.test(act.tagName))) { wfSig = sig; P.innerHTML = wfHtml(shown, rows.length, termOn, cols, ffs); }
        const n = P.querySelector('.hbf-n'); if (n && n.textContent !== String(shown)) n.textContent = shown;
    }
    let fitSig = '', fitOn = false, fitTxt = '', fitWidths = null, fitCols = '', fitAt = 0;
    const NAME_SIDE = {
        en: { key: 'nameW', css: 'hbc-namew', L: 'ul[class*="members-list"] > li.hbc-en', H: '.hbc-row:not(li)', step: ['points', 'hbc-lac'] },
        ou: { key: 'nameWOurs', css: 'hbc-namew-ou', L: 'ul[class*="members-list"] > li.hbc-ou', H: '.hbc-ouh', step: ['points'] } };
    let nameStep = new Set(), nameColW = { en: {}, ou: {} }, nameSig = { en: '', ou: '' }, nameDrag = null;
    const NAME_MIN = 90;
    function nameFit(rows, ul, head, side) {
        side = side || 'en'; const D = NAME_SIDE[side];
        const want0 = isPDA() ? 0 : nameDrag && nameDrag.side === side ? nameDrag.w : num(store.get(D.key, 0));
        const auto = !want0 && side === 'en', want = want0 || (auto ? NAME_MIN : 0);
        let st = document.getElementById(D.css);
        if (!want || !ul || !rows.length) { if (st && st.textContent) st.textContent = ''; if (side === 'en' && nameStep.size) { nameStep = new Set(); wfSig = ''; } nameSig[side] = ''; return; }
        if (!st) { st = document.createElement('style'); st.id = D.css; document.head.appendChild(st); }
        const r0 = rows.find(li => li.offsetWidth) || rows[0]; if (!r0 || !r0.offsetWidth) return;
        const CW = nameColW[side], was0 = side === 'en' ? nameStep : new Set((nameSig[side].split('|')[1] || '').split(',').filter(Boolean));
        let total = 0; const have = new Set();
        [...r0.children].forEach(c => { const k = colKey(c); if (!k || /member/.test(k) || k === 'clear') return;
            const vis = c.offsetWidth > 0 && getComputedStyle(c).position !== 'absolute';
            if (vis) CW[k] = c.offsetWidth;
            if (vis || was0.has(k)) { have.add(k); total += CW[k] || 0; } });
        let free = ul.clientWidth - total; const step = [];
        for (const k of D.step) { if (want <= free) break; if (have.has(k) && (side !== 'en' || WF.cols[k === 'hbc-lac' ? 'la' : k] !== 0)) { free += CW[k] || 0; step.push(k); } }
        if (auto && !step.length && free >= NAME_MIN) { if (st.textContent) st.textContent = ''; if (nameStep.size) { nameStep = new Set(); wfSig = ''; } nameSig[side] = ''; return; }
        const w = Math.max(60, Math.min(want, free));
        const sig = (auto ? 'a' : w) + '|' + step.join(',');
        if (sig === nameSig[side]) return; nameSig[side] = sig;
        if (side === 'en') { const was = [...nameStep].join(','); nameStep = new Set(step); if (was !== step.join(',')) wfSig = ''; }
        const L = D.L, H = D.H;
        st.textContent = (auto ? '' : `${L} > [class*="member"]${FX}{flex:0 0 ${w}px !important;width:${w}px !important;max-width:${w}px !important;min-width:0 !important;}
${H} > [class*="member"]${FX}{flex:0 0 ${w}px !important;width:${w}px !important;max-width:${w}px !important;}`) + `
${step.map(k => `${L} > [class^="${k}"]${FX}, ${L} > [class*=" ${k}"]${FX}, ${H} > [class^="${k}"]${FX}, ${H} > [class*=" ${k}"]${FX}, ${H} > .hbc-hl[data-k="${k}"]${FX}`).join(', ')}${step.length ? `{display:none !important;}` : ''}
${step.includes('hbc-lac') ? `${H} > .hbc-lach${FX}{display:none !important;}` : ''}`;
    }
    function nameGrip(head, ul, side) {
        side = side || 'en'; const D = NAME_SIDE[side];
        const hm = head && [...head.children].find(c => /member/.test(colKey(c))); if (!hm) return;
        if (isPDA()) { const og = hm.querySelector(':scope > .hbc-ngrip'); if (og) og.remove(); return; }
        if (hm.querySelector(':scope > .hbc-ngrip')) return;
        if (getComputedStyle(hm).position === 'static') hm.style.position = 'relative';
        const g = document.createElement('div'); g.className = 'hbc-ngrip'; g.setAttribute('role', 'separator'); g.title = 'Drag to widen the names · double-tap = automatic';
        hm.appendChild(g);
        const rowsOf = () => [...ul.querySelectorAll(side === 'en' ? ':scope > li.hbc-en' : ':scope > li.hbc-ou')].filter(li => !li.classList.contains('hbf-hide') && !li.classList.contains('hbc-hide'));
        let lastTap = 0;
        g.addEventListener('pointerdown', ev => {
            ev.preventDefault(); ev.stopPropagation();
            const li = rowsOf()[0], m = li && li.querySelector(':scope > [class*="member"]');
            const w0 = m ? m.getBoundingClientRect().width : hm.getBoundingClientRect().width;
            nameDrag = { side, x: ev.clientX, w: Math.round(w0), w0, id: ev.pointerId, moved: false };
            try { g.setPointerCapture(ev.pointerId); } catch (e) {   }
            g.classList.add('on');
        });
        g.addEventListener('pointermove', ev => { if (!nameDrag || ev.pointerId !== nameDrag.id) return;
            const dx = ev.clientX - nameDrag.x; if (Math.abs(dx) > 3) nameDrag.moved = true;
            nameDrag.w = Math.round(Math.max(60, Math.min(420, nameDrag.w0 + dx)));
            try { nameFit(rowsOf(), ul, head, side); } catch (e) {   } });
        const end = ev => { if (!nameDrag || ev.pointerId !== nameDrag.id) return;
            const d = nameDrag; nameDrag = null; g.classList.remove('on');
            if (d.moved) store.set(D.key, d.w);
            else { const now = Date.now(); if (now - lastTap < 450) { store.set(D.key, 0); toast('Names back to automatic width.', 'inf'); } lastTap = now; }
            nameSig[side] = ''; drawAll(); };
        g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
        g.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); }, true);
    }
    function fitWarList(rows, ul, head, compact, fit) {
        let st = document.getElementById('hbc-fit');
        if (!fit || !ul || !rows.length) { if (st) st.textContent = ''; fitSig = '';
            if (fitOn) { fitOn = false; document.documentElement.classList.remove('hbc-fitted');
                if (head) { head.querySelectorAll(':scope > .hbc-hl').forEach(x => x.remove());
                    const hm = [...head.children].find(c => /member/.test(colKey(c)));
                    if (hm && hm.dataset.fw) { delete hm.dataset.fw; ['flex', 'width', 'max-width', 'min-width', 'box-sizing', 'margin'].forEach(p => hm.style.removeProperty(p)); } } }
            return; }
        fitOn = true; document.documentElement.classList.add('hbc-fitted');
        if (!st) { st = document.createElement('style'); st.id = 'hbc-fit'; document.head.appendChild(st); }
        const vis = rows.slice(0, 30); if (!vis.length || !rows[0].offsetWidth) return;
        const r0 = rows[0];
        const colsAll = [...r0.children].filter(c => !/display:\s*none/.test(c.getAttribute('style') || '') && c.offsetWidth > 0);
        const cols = colsAll.map(c => colKey(c)).filter(k => k && !/^(member|level|left|clear|hbc-col|cat-la-col|cat-lo-col)$/.test(k));
        const meas = cols.filter(k => k !== 'attack' || !compact);
        const txtSig = meas.join('|') + '#' + vis.map(li => meas.map(k => { const c = [...li.children].find(x => colKey(x) === k); return c ? (c.textContent || '').length : 0; }).join(',')).join(';');
        let W = fitWidths;
        const colSig = meas.join('|');
        if (!W || colSig !== fitCols || (txtSig !== fitTxt && Date.now() - fitAt > 30000)) {
            fitCols = colSig; fitAt = Date.now();
            fitTxt = txtSig; W = {};
            const cells = [];
            vis.forEach(li => meas.forEach(k => { const c = [...li.children].find(x => colKey(x) === k); if (c) cells.push([k, c, c.style.cssText]); }));
            cells.forEach(([, c]) => { c.style.setProperty('width', 'max-content', 'important'); c.style.setProperty('max-width', 'none', 'important'); c.style.setProperty('flex', '0 0 auto', 'important'); });
            const ws = cells.map(([, c]) => c.scrollWidth);
            cells.forEach(([, c, o]) => { c.style.cssText = o; });
            cells.forEach(([k], n) => { W[k] = Math.max(W[k] || 0, ws[n]); });
            Object.keys(W).forEach(k => { let mx = W[k];
                if (k === 'points') mx = Math.max(34, Math.min(mx, 48));
                else if (k === 'status') mx = Math.max(62, Math.min(mx, 72));
                else if (k === 'hbc-ffc') mx = Math.max(44, Math.min(mx, 56));
                else if (k === 'hbc-lac') mx = Math.max(34, Math.min(mx, 40));
                else if (k === 'attack') mx = Math.max(60, Math.min(mx, 150));
                else mx = Math.min(mx, 64);
                W[k] = Math.ceil(mx); });
            fitWidths = W;
        }
        W = Object.assign({}, W);
        if (compact) W.attack = 46 + 4 + 22 + 4 + 26 + 6;
        const la = !!r0.querySelector(':scope > .cat-la-col') && WF.cols.la !== 0;
        const sig = JSON.stringify([W, la, cols, compact]);
        if (sig !== fitSig) {
            fitSig = sig;
            const R = (k, css) => `ul.hbc-fit > li.hbc-en > [class^="${k}"]${FX}, ul.hbc-fit > li.hbc-en > [class*=" ${k}"]${FX}{${css}}`;
            const fix = w => `flex:0 0 ${w}px !important;width:${w}px !important;min-width:0 !important;max-width:${w}px !important;overflow:hidden !important;white-space:nowrap;text-overflow:ellipsis;box-sizing:border-box !important;margin-left:0 !important;`;
            let css = Object.entries(W).map(([k, w]) => R(k, fix(w) + (k === 'attack' ? `display:flex !important;align-items:center !important;justify-content:flex-start !important;gap:4px !important;padding:0 3px !important;overflow:visible !important;${la ? 'margin-right:40px !important;' : ''}` : ''))).join('\n');
            css += `\nul.hbc-fit > li.hbc-en > [class*="member"]${FX}{flex:1 1 0 !important;width:0 !important;min-width:0 !important;max-width:none !important;}
ul.hbc-fit:not(.hbc-compact) > li.hbc-en > .hbc-col${FX}{flex:0 0 94px !important;width:94px !important;max-width:94px !important;}   /* (0.3.41) wide: HB's Call + 🤝 column */
ul.hbc-compact > li.hbc-en .rally-button${FX}{display:none !important;}   /* CAT's own - our 🤝 presses it for you */
ul.hbc-compact > li.hbc-en > [class*="attack"] > .hbc-cb.hbc-incell${FX}{flex:0 0 46px !important;width:46px !important;max-width:46px !important;height:22px;order:1 !important;}
/* (0.3.42, user: "Swap these 2 buttons") Call · ⚔ · 🤝 - the attack button next to Call, Rally last */
ul.hbc-compact > li.hbc-en > [class*="attack"] > a${FX}, ul.hbc-compact > li.hbc-en > [class*="attack"] > span:not(.hbc-mo)${FX}{order:2 !important;}
ul.hbc-compact > li.hbc-en > [class*="attack"] > .hbc-ra${FX}{order:3 !important;}
ul.hbc-compact > li.hbc-en > [class*="attack"] > .hbc-mo${FX}{order:4 !important;}
ul.hbc-compact > li.hbc-en > [class*="attack"] > a${FX}{flex:0 0 26px !important;width:26px !important;min-width:26px !important;max-width:26px !important;height:22px !important;align-self:center !important;margin:0 !important;
  display:inline-flex !important;align-items:center;justify-content:center;border:1px solid #3b6fb0;border-radius:3px;background:#1d2a3a;font-size:0 !important;color:transparent !important;overflow:hidden;box-sizing:border-box;text-decoration:none;position:relative !important;padding:0 !important;}
ul.hbc-compact > li.hbc-en > [class*="attack"] > a${FX}::before{content:'⚔';font-size:13px;color:#9cc4ff;position:absolute !important;left:0;top:0;right:0;bottom:0;display:flex !important;align-items:center;justify-content:center;line-height:1;}  /* (0.3.41) centred over the whole button - Torn's hidden "Attack" text no longer shifts it */
ul.hbc-compact > li.hbc-en > [class*="attack"] > span:not(.hbc-mo)${FX}{flex:0 0 26px !important;width:26px !important;min-width:26px !important;max-width:26px !important;height:22px !important;align-self:center !important;margin:0 !important;
  display:inline-flex !important;align-items:center;justify-content:center;border:1px solid #444;border-radius:3px;background:transparent;font-size:0 !important;color:transparent !important;overflow:hidden;box-sizing:border-box;opacity:.5;position:relative !important;padding:0 !important;}
ul.hbc-compact > li.hbc-en > [class*="attack"] > span:not(.hbc-mo)${FX}::before{content:'⚔';font-size:13px;color:#888;position:absolute !important;left:0;top:0;right:0;bottom:0;display:flex !important;align-items:center;justify-content:center;line-height:1;}
.hbc-row.hbc-fit${FX}{display:flex !important;flex-wrap:nowrap !important;align-items:center !important;padding-right:0 !important;}
.hbc-row.hbc-fit > *:not([class*="member"]):not(.hbc-hl)${FX}{display:none !important;}
.hbc-row.hbc-fit > .hbc-hl${FX}{display:flex !important;}`;
            st.textContent = css;
        }
        if (!head) return;
        const hcells = [...head.children].filter(c => !c.classList.contains('hbc-hl') && !/display:\s*none/.test(c.getAttribute('style') || ''));
        const hm = hcells.find(c => /member/.test(colKey(c)));
        const extrasH = hcells.filter(c => { const k = colKey(c); return k && !FIT_STD.test(k); });
        const labKeys = colsAll.map(c => colKey(c)).filter(k => k && !/^(member|level|left|clear|cat-la-col|cat-lo-col)$/.test(k));
        const extrasR = labKeys.filter(k => !/^(points|status|attack|hbc-ffc|hbc-lac|hbc-col)$/.test(k));
        const lab = labKeys.map(k => ({ k, text: k === 'points' ? 'Sc' : k === 'status' ? 'Status' : k === 'attack' ? 'Attack' : k === 'hbc-ffc' ? 'FF/Est' : k === 'hbc-lac' ? 'LAct' : k === 'hbc-col' ? 'Call' : '', idx: extrasR.indexOf(k) }));
        let L = [...head.querySelectorAll(':scope > .hbc-hl')];
        if (L.length !== lab.length || L.some((d, i) => d.dataset.k !== lab[i].k)) {
            L.forEach(d => d.remove());
            L = lab.map(x => { const d = document.createElement('div'); d.className = 'hbc-hl'; d.dataset.k = x.k; d.setAttribute('role', 'button'); tapify(d);
                d.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation();
                    const hc = [...head.children].filter(c => !c.classList.contains('hbc-hl') && !/display:\s*none/.test(c.getAttribute('style') || ''));
                    let o = null;
                    if (x.k === 'points' || x.k === 'status' || x.k === 'attack') o = hc.find(c => colKey(c) === x.k);
                    else o = hc.filter(c => { const k = colKey(c); return k && !FIT_STD.test(k); })[x.idx] || null;
                    d.classList.add('hbc-hit'); setTimeout(() => d.classList.remove('hbc-hit'), 250);
                    if (wfHeadSort(x.k) || wfHeadSort(d.textContent || '')) return;
                    if (o) o.click(); });
                head.appendChild(d); return d; });
        }
        if (hm) { const mw = Math.round(([...r0.children].find(c => /member/.test(colKey(c))) || r0).getBoundingClientRect().width);
            if (hm.dataset.fw !== String(mw)) { hm.dataset.fw = String(mw); ['flex', 'width', 'max-width', 'min-width'].forEach(p => hm.style.setProperty(p, p === 'flex' ? `0 0 ${mw}px` : mw + 'px', 'important'));
                hm.style.setProperty('box-sizing', 'border-box', 'important'); hm.style.setProperty('margin', '0', 'important'); } }
        L.forEach((d, i) => {
            const x = lab[i], cell = [...r0.children].find(c => colKey(c) === x.k);
            const w = cell ? Math.round(cell.getBoundingClientRect().width) : 0;
            let t = x.text;
            if (!t) { const o = extrasH[x.idx]; t = o ? String(o.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 8) : ''; }
            if (d.textContent !== t) d.textContent = t;
            if (d.dataset.w !== String(w)) { d.dataset.w = String(w); ['flex', 'width', 'max-width'].forEach(p => d.style.setProperty(p, p === 'flex' ? `0 0 ${w}px` : w + 'px', 'important')); }
        });
        L.forEach((d, i) => { const cell = [...r0.children].find(c => colKey(c) === lab[i].k); if (!cell) return;
            const cur = parseFloat(d.style.marginLeft) || 0, diff = cell.getBoundingClientRect().left - d.getBoundingClientRect().left;
            if (Math.abs(diff) >= 0.5) d.style.setProperty('margin-left', Math.round(cur + diff) + 'px', 'important'); });
        let lh = head.querySelector(':scope > .hbc-lah');
        if (la && !lh) { lh = document.createElement('div'); lh.className = 'hbc-hl hbc-lah'; lh.dataset.k = 'la'; lh.textContent = 'LAct'; lh.setAttribute('role', 'button'); tapify(lh);
            lh.addEventListener('click', ev => { ev.preventDefault(); if (wfHeadSort('la')) return; const o = head.querySelector(':scope > .cat-la-header'); if (o) o.click(); }); head.appendChild(lh); }
        if (!la && lh) lh.remove();
        if (la && lh) { const c = r0.querySelector(':scope > .cat-la-col'), hr = head.getBoundingClientRect(), cr = c.getBoundingClientRect();
            const r = Math.round(hr.right - cr.right) + 'px', w = Math.round(cr.width) + 'px';
            if (lh.style.right !== r) lh.style.right = r; if (lh.style.width !== w) lh.style.width = w; }
    }
    function fitName(b) {
        const n = b.querySelector('.hbc-cn'); if (!n) return;
        let fs = 9; n.style.fontSize = fs + 'px';
        while (fs > 7 && n.scrollWidth > n.clientWidth + 0.5) { fs -= 0.5; n.style.fontSize = fs + 'px'; }
        b.dataset.fit = '1';
    }
    function paintBtn(b, tid, domSt, cm) {
        const md = !pending[tid] && moOn(tid);
        if (md) {
            const mine = md.pid === me.pid, two = (b.dataset.k || '').includes('incell');
            const cls = 'hbc-cb' + (b.dataset.k || '') + ' hbc-modeal' + (mine ? ' me' : '') + (two ? ' hbc-two' : '');
            const who = mine ? 'You' : md.name, html = two ? `<span class="hbc-cn">${RX} ${esc(who)}</span><i class="hbc-src2">${moLeftMin(md)}m</i>`
                : `<span class="hbc-cn">${RX} ${esc(who)} · ${moLeftMin(md)}m</span>`;
            if (b.className !== cls) b.className = cls;
            if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; b.dataset.fit = ''; }
            if (two && b.dataset.fit !== '1' && b.offsetWidth) fitName(b);
            b.disabled = false; if (b.hasAttribute('title')) b.removeAttribute('title');
            return;
        }
        const c = callOf(tid, cm), can = callable(tid, domSt);
        let cls = 'hbc-cb' + (b.dataset.k || ''), txt = 'Call', dis = false, src = '';
        if (pending[tid]) { cls += ' hbc-pend'; txt = pending[tid] === 'cancel' || pendUndo[tid] ? 'Cancelling…' : 'Calling…'; }
        else if (c && c.mine) { cls += ' hbc-me'; txt = c.name || me.name || 'You'; src = c.src; }
        else if (c) { cls += ' hbc-them'; txt = c.name; src = c.src; }
        else if (!can.ok) { cls += ' hbc-no'; txt = can.label; dis = true; }
        const two = !!(src && (showTags() || (c && (c.n || c.idle || c.gold))) && (b.dataset.k || '').includes('incell'));
        if (two) cls += ' hbc-two';
        if (c && c.joined) cls += ' hbc-joined';
        if (c && c.idle) cls += ' hbc-idle';
        if (c && c.gold) cls += ' hbc-gold';
        const tt = c && c.src === 'HB' ? termTag(tid, c.pid) : '';
        if (tt) cls += tt === RX ? ' hbc-tmo' : ' hbc-tbad';
        const extra = c ? `${c.gold ? '🏅' : ''}${c.n ? ' +' + c.n : ''}${c.idle ? ' ⏱' + c.idle + 'm' : ''}${tt ? ' ' + tt : ''}` : '';
        if (b.className !== cls) b.className = cls;
        const html = two ? `<span class="hbc-cn">${esc(txt)}</span><i class="hbc-src2">${src}${extra ? ' ·' + extra : ''}</i>`
            : `<span class="hbc-cn">${esc(txt)}</span>${src && showTags() ? `<b class="hbc-src hbc-s-${src.toLowerCase()}">${src}${extra}</b>` : extra ? `<b class="hbc-src hbc-s-hb">${extra.trim()}</b>` : ''}`;
        if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; b.dataset.fit = ''; }
        if (two && b.dataset.fit !== '1' && b.offsetWidth) fitName(b);
        if (b.disabled !== dis) b.disabled = dis;
        if (b.hasAttribute('title')) b.removeAttribute('title');
    }

    let tileActAt = 0;
    document.addEventListener('pointerdown', e => { const t = e.target; if (t && t.closest && t.closest('#hbs-panel .hbc-tact') && !t.closest('.hbc-tatk2')) tileActAt = Date.now(); }, true);
    document.addEventListener('click', e => {
        const t = e.target, a = t && t.closest && t.closest('#hbs-panel .hbs-wgrid a'); if (!a) return;
        if ((t.closest('.hbc-tact') && !t.closest('.hbc-tatk2')) || Date.now() - tileActAt < 1200) e.preventDefault();
    }, true);
    function suiteTick() {
        const P = document.getElementById('hbs-panel'); if (!P) return;
        const yt = [];
        P.querySelectorAll('.hbs-wrow, .hbs-wgrid a').forEach(n => {
            const a = n.matches('a') ? n : n.querySelector('a[href*="user2ID="]'); const m = a && /user2ID=(\d+)/.exec(a.getAttribute('href') || a.getAttribute('data-href') || ''); if (!m) return;
            const nm = (n.querySelector('.n a, b') || {}).textContent || ('#' + m[1]);
            const ff = /FF\s*([\d.]+)/.exec(n.textContent || ''); const st = /Hosp|Hospital/.test(n.textContent) ? 'Hospital' : /Travel/.test(n.textContent) ? 'Traveling' : 'Okay';
            yt.push([num(m[1]), nm.trim(), st, ff ? ff[1] : '']);
        });
        if (yt.length) { const old = store.get('yt', null); if (!old || JSON.stringify(old.ids) !== JSON.stringify(yt)) store.set('yt', { at: Date.now(), ids: yt }); }
        const chipsWs = P.querySelector('[data-hbc-anchor]');
        if (chipsWs) {
            let ml = P.querySelector('.hbc-molist');
            const mh = moListHtml();
            if (mh) { if (!ml || ml.nextElementSibling !== chipsWs) { if (ml) ml.remove(); ml = document.createElement('div'); ml.className = 'hbc-molist';
                    chipsWs.parentNode.insertBefore(ml, chipsWs);
                    ml.addEventListener('click', e => { const b = e.target.closest('[data-moend]'); if (b) { e.preventDefault(); e.stopPropagation(); doMoEnd(num(b.dataset.moend)); } }); tapify(ml); }
                if (ml.dataset.h !== mh) { ml.dataset.h = mh; ml.innerHTML = mh; } }
            else if (ml) ml.remove();
            let card = P.querySelector('.hbc-suitecall');
            const at = P.querySelector('.hbc-molist') || chipsWs;
            if (!card || card.nextElementSibling !== at) { if (card) card.remove(); card = document.createElement('div'); card.className = 'hbc-suitecall';
                at.parentNode.insertBefore(card, at);
                tapify(card); card.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation();
                    if (b.dataset.sc != null) doCancel(); else if (b.dataset.sl) doJoin(num(b.dataset.sl), b.dataset.sn || ''); else if (b.dataset.cc) catCancelOwn(num(b.dataset.cc), b.dataset.sn || ''); else if (b.dataset.bonus) doBonus(b.dataset.bonus); }); }
            const html = suiteCallHtml();
            if (card.dataset.h !== html) { card.dataset.h = html; card.innerHTML = html; }
            card.style.display = html ? '' : 'none';
            leadCallsDraw('suite', card);
        }
        const best = bestTarget(), cm = catMap();
        P.querySelectorAll('.hbs-wrow, .hbs-prow, .hbs-wgrid a, .hbs-wgrid div[data-tid]').forEach(n => {
            const a = n.matches('a') ? n : n.querySelector('a[href*="user2ID="]'); const m = a && /user2ID=(\d+)/.exec(a.getAttribute('href') || a.getAttribute('data-href') || '');
            const tid = m ? num(m[1]) : num(n.dataset.tid); if (!tid) return;
            let b = n.querySelector('.hbc-cb');
            if (!b) {
                b = document.createElement(n.matches('a') ? 'span' : 'button'); if (b.tagName === 'BUTTON') b.type = 'button';
                const nmEl = n.querySelector('.n a, .a .n, b');
                b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); doCall(tid, (nmEl && nmEl.textContent.trim()) || ('#' + tid), ''); }); tapify(b);
                if (n.matches('a, .hbs-wgrid div[data-tid]')) { const row = document.createElement('span'); row.className = 'hbc-tact'; row.appendChild(b); n.appendChild(row);
                    if (n.matches('a')) { const at = document.createElement('span'); at.className = 'hbc-tatk2'; at.textContent = '⚔'; at.setAttribute('aria-label', 'Attack'); row.appendChild(at); } }
                else { const atk = n.querySelector('a.hbs-btn[href*="user2ID="], .hbs-nallow') || a; atk.parentNode.insertBefore(b, atk); }
            }
            paintBtn(b, tid, '', cm);
            if (b.parentNode && b.parentNode.classList.contains('hbc-tact')) { const nmEl = n.querySelector('.n a, .a .n, b'); rallyBtn(b.parentNode, tid, (nmEl && nmEl.textContent.trim()) || ('#' + tid), b, null); }
            { const nmEl = n.querySelector('.n a, .a .n, b'); moBtn(b.parentNode, tid, (nmEl && nmEl.textContent.trim()) || ('#' + tid), b.parentNode.querySelector(':scope > .hbc-ra') || b); }
            n.classList.toggle('hbc-best', !!(best && best.tid === tid));
            const c = callOf(tid, cm); n.classList.toggle('hbc-hide', !!(set.hide && c && !c.mine && !c.joined));
            if (n.matches('.hbs-wgrid a, .hbs-wgrid div[data-tid]')) { const md = moOn(tid);
                n.classList.toggle('hbc-tmo', !!md); n.classList.toggle('hbc-tmine', !md && !!(c && c.mine)); n.classList.toggle('hbc-tthem', !md && !!(c && !c.mine)); }
        });
    }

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
                // [HB Suite] Hub API (calling) — CallRoom "win": your fight against this target ended in a win
                send({ t: 'win', tid }); addLog('Fight result read: win', 0);
            } else if (/\b(stalemate|you lost|escaped|took too long)\b/i.test(txt)) { fightDone = true; addLog('Fight result read: not a win - call kept', 0); }
        };
        new MutationObserver(() => { if (lookT) return; lookT = setTimeout(() => { lookT = 0; look(); }, 250); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    let audioCtx = null;
    function alertMe() {
        if (set.sound) { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.25); } catch (e) {   } }
        if (set.vib) { try { navigator.vibrate && navigator.vibrate([150, 80, 150]); } catch (e) {   } }
    }
    let toastBox = null;
    function updCheck() {   }
    function toast(text, kind, ms) {
        if (!toastBox) { toastBox = document.createElement('div'); toastBox.id = 'hbc-toasts'; document.body.appendChild(toastBox); }
        const t = document.createElement('div'); t.className = 'hbc-toast hbc-' + (kind || 'inf'); t.textContent = text;
        toastBox.appendChild(tapify(t)); setTimeout(() => t.remove(), ms || 4500);
        while (toastBox.children.length > 4) toastBox.firstChild.remove();
    }
    function toastAct(html, label, fn, kind, ms, label2, fn2) {
        if (!toastBox) { toastBox = document.createElement('div'); toastBox.id = 'hbc-toasts'; document.body.appendChild(toastBox); }
        const t = document.createElement('div'); t.className = 'hbc-toast hbc-act hbc-' + (kind || 'inf');
        t.innerHTML = `<span>${html}</span><span class="hbc-tb"><button type="button" data-a>${esc(label)}</button>${label2 ? `<button type="button" class="g" data-b>${esc(label2)}</button>` : ''}</span>`;
        t.querySelector('[data-a]').addEventListener('click', () => { t.remove(); fn(); });
        if (label2) t.querySelector('[data-b]').addEventListener('click', () => { t.remove(); fn2(); });
        toastBox.appendChild(tapify(t)); setTimeout(() => t.remove(), ms || 9000);
        while (toastBox.children.length > 4) toastBox.firstChild.remove();
        return t;
    }

    let strip = null;
    function buildStrip() {
        strip = document.createElement('div'); strip.id = 'hbc-strip';
        document.body.appendChild(strip);
        const y = store.get('stripY', 0); strip.style.top = clamp(num(y), 0, Math.max(0, window.innerHeight - 40)) + 'px';
        let d = null;
        strip.addEventListener('pointerdown', e => { if (!e.target.closest('[data-grip]')) return; d = { id: e.pointerId, dy: e.clientY - strip.getBoundingClientRect().top };
            try { strip.setPointerCapture(e.pointerId); } catch (x) {   } e.preventDefault(); });
        strip.addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; e.preventDefault();
            strip.style.top = clamp(e.clientY - d.dy, 0, window.innerHeight - strip.offsetHeight) + 'px'; });
        const end = e => { if (!d || e.pointerId !== d.id) return; d = null; store.set('stripY', parseInt(strip.style.top, 10) || 0); };
        strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end);
        tapify(strip); strip.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.sc != null) doCancel();
            else if (b.dataset.sl) doJoin(num(b.dataset.sl), b.dataset.sn || '');
            else if (b.dataset.cc) catCancelOwn(num(b.dataset.cc), b.dataset.sn || '');
            else if (b.dataset.bonus) doBonus(b.dataset.bonus);
        });
    }
    function suiteCallHtml() {
        const mt = myCall(), jt = mt ? 0 : myJoin(), cr = catRaw();
        const ct = mt || jt ? 0 : num(Object.keys(cr).find(t => cr[t].mine) || 0), tid = mt || jt || ct;
        const bonus = bonusInfo(), bl = bonus && (bonus.inWarn || bonus.mine) ? bonusHtml(true) : '';
        if (!tid) return bl ? `<div class="hbc-sc0">${bl}</div>` : '';
        const c = S.calls[tid], tname = (c && c.tname) || (cr[tid] && cr[tid].tname) || (enOf(tid) || {}).name || ('#' + tid);
        const st = stripStatus(tid), okNow = /^(Okay|Abroad)/.test(st);
        const since = c && c.at ? Math.max(0, Math.floor((Date.now() + S.offset - num(c.at)) / 1000)) : 0;
        const what = mt ? `📞 <b>${esc(tname)}</b>` : jt ? `🤝 <b>${esc(tname)}</b> <span class="hbc-dim">rally · ${esc(c.name)}</span>` : `📞 <b>${esc(tname)}</b> <b class="hbc-src hbc-s-cat">CAT</b>`;
        const info = `<span class="${okNow ? 'hbc-ok' : 'hbc-hos'}">${esc(st)}</span>${c && c.q ? ' <span class="hbc-dim">queued</span>' : ''}${since ? ` <span class="hbc-dim">· ${mmss(since)}</span>` : ''}${c && c.n ? ` <span class="hbc-dim">· +${c.n}</span>` : ''}`;
        const btns = `<a class="hbc-sa" href="https://www.torn.com/page.php?sid=attack&user2ID=${tid}" target="_blank" rel="noopener">Attack</a>${mt ? '<button type="button" class="hbc-sb" data-sc>Cancel</button>' : jt ? `<button type="button" class="hbc-sb" data-sl="${tid}" data-sn="${esc(tname)}">Leave</button>` : CAT.on ? `<button type="button" class="hbc-sb" data-cc="${tid}" data-sn="${esc(tname)}">Cancel</button>` : ''}`;
        return `<div class="hbc-sc"><span class="hbc-sw">${what} ${info}</span><span class="hbc-sbtn">${btns}</span></div>${bl}`;
    }
    function stripStatus(tid) {
        const e = enOf(tid); if (!e) return 'Okay';
        if ((e.st === 'Hospital' || e.st === 'Jail') && e.until) return `${e.st === 'Jail' ? 'Jail' : 'Hosp'} ${mmss(e.until - srvNow())}`;
        return e.st === 'Abroad' ? 'Abroad · ' + e.loc : e.st;
    }
    function drawStrip() {
        if (!strip) return;
        const mt = myCall(), jt = mt ? 0 : myJoin(), cr = catRaw();
        const ct = mt || jt ? 0 : num(Object.keys(cr).find(t => cr[t].mine) || 0);
        const tid = mt || jt || ct;
        if (!tid) { if (strip.dataset.h !== '' || strip.style.display !== 'none') { strip.dataset.h = ''; strip.innerHTML = ''; strip.style.display = 'none'; } return; }
        const c = S.calls[tid], tname = (c && c.tname) || (cr[tid] && cr[tid].tname) || (enOf(tid) || {}).name || ('#' + tid);
        const st = stripStatus(tid), okNow = /^(Okay|Abroad)/.test(st);
        const since = c && c.at ? Math.max(0, Math.floor((Date.now() + S.offset - num(c.at)) / 1000)) : 0;
        const onAtk = new RegExp('sid=attack.*user2ID=' + tid + '(\\D|$)').test(location.href);
        const what = mt ? `📞 <b>${esc(tname)}</b>` : jt ? `🤝 <b>${esc(tname)}</b> <span class="hbc-dim">rally · ${esc(c.name)}</span>` : `📞 <b>${esc(tname)}</b> <b class="hbc-src hbc-s-cat">CAT</b>`;
        const info = `<span class="${okNow ? 'hbc-ok' : 'hbc-hos'}">${esc(st)}</span>${c && c.q ? ' <span class="hbc-dim">queued</span>' : ''}${since ? ` <span class="hbc-dim">· ${mmss(since)}</span>` : ''}${c && c.n ? ` <span class="hbc-dim">· +${c.n}</span>` : ''}${c && c.idle ? ` <span class="hbc-hos">· ⏱${c.idle}m</span>` : ''}`;
        const btns = `${onAtk ? '' : `<a class="hbc-sa" href="https://www.torn.com/page.php?sid=attack&user2ID=${tid}" target="_blank" rel="noopener">Attack</a>`}${mt ? '<button type="button" class="hbc-sb" data-sc>Cancel</button>' : jt ? `<button type="button" class="hbc-sb" data-sl="${tid}" data-sn="${esc(tname)}">Leave</button>` : CAT.on ? `<button type="button" class="hbc-sb" data-cc="${tid}" data-sn="${esc(tname)}">Cancel</button>` : ''}`;
        const bonus = bonusInfo(); const bl = bonus && (bonus.inWarn || bonus.mine) ? bonusHtml(true) : '';
        const inl = stripInline();
        const btnsI = `${onAtk ? '' : `<a class="hbc-sa" href="https://www.torn.com/page.php?sid=attack&user2ID=${tid}" target="_blank" rel="noopener">Atk</a>`}${mt ? '<button type="button" class="hbc-sb hbc-sx" data-sc aria-label="Cancel">✕</button>' : jt ? `<button type="button" class="hbc-sb hbc-sx" data-sl="${tid}" data-sn="${esc(tname)}" aria-label="Leave">✕</button>` : CAT.on ? `<button type="button" class="hbc-sb hbc-sx" data-cc="${tid}" data-sn="${esc(tname)}" aria-label="Cancel">✕</button>` : ''}`;
        const h = inl ? `<div class="hbc-srow"><span class="hbc-sw">${what} ${info}</span><span class="hbc-sbtn">${btnsI}</span></div>${bl}`
            : `<div class="hbc-srow"><span class="hbc-grip" data-grip aria-label="Drag">☰</span><span class="hbc-sw">${what} ${info}</span><span class="hbc-sbtn">${btns}</span></div>${bl}`;
        placeStrip(inl);
        const tb = mt && termBadFor(mt);
        strip.classList.toggle('hbc-sbad', !!tb);
        const h2 = tb ? h.replace('<span class="hbc-sw">', '<span class="hbc-sw"><b class="hbc-ttag">⚖ ' + (tb.kind === 'idle' ? 'idle' : 'online') + ' · outside the terms</b> ') : h;
        if (strip.dataset.h !== h2) { strip.dataset.h = h2; strip.innerHTML = h2; }
        strip.style.display = 'block';
        if (!inl) strip.style.top = clamp(parseInt(strip.style.top, 10) || 0, 0, Math.max(0, window.innerHeight - strip.offsetHeight)) + 'px';
    }
    const stripInline = () => typeof PDA_httpPost === 'function' || window.innerWidth < 600;
    function ensurePin() {
        const host = document.querySelector('.content-wrapper') || document.getElementById('mainContainer') || document.body;
        let pin = document.getElementById('hbc-pin');
        if (!pin) { pin = document.createElement('div'); pin.id = 'hbc-pin';
            tapify(pin); pin.addEventListener('click', e => { const b = e.target.closest('button, a[data-back]'); if (!b) return;
                if (b.dataset.back != null) { e.preventDefault(); if (history.length > 1) history.back(); else location.href = 'https://www.torn.com/factions.php?step=your#/war/rank'; }
                else if (b.dataset.aj) doJoin(num(b.dataset.aj), b.dataset.an || '');
                else if (b.dataset.help) doHelp(num(b.dataset.help), b.dataset.an || '');
                else if (b.dataset.aclr) doClear(num(b.dataset.aclr)); }); }
        if (pin.parentElement !== host || host.firstElementChild !== pin) host.insertBefore(pin, host.firstElementChild);
        return pin;
    }
    function placeStrip(inl) {
        strip.classList.toggle('hbc-inline', inl);
        if (!inl) { if (strip.parentElement !== document.body) document.body.appendChild(strip); return; }
        const pin = ensurePin();
        if (strip.parentElement !== pin || pin.lastElementChild !== strip) pin.appendChild(strip);
    }

    const atkTid = () => { const m = /sid=attack.*user2ID=(\d+)/.exec(location.href); return m ? num(m[1]) : 0; };
    let atkEl = null;
    function drawAtk() {
        const tid = atkTid(); if (!tid) return;
        const pin = ensurePin();
        if (!atkEl) { atkEl = document.createElement('div'); atkEl.id = 'hbc-atk'; }
        if (atkEl.parentElement !== pin || pin.firstElementChild !== atkEl) pin.insertBefore(atkEl, pin.firstElementChild);
        const cr = catRaw(), c = callOf(tid, set.catShow ? cr : cr), h = S.calls[tid];
        const tname = (h && h.tname) || (cr[tid] && cr[tid].tname) || (enOf(tid) || {}).name || ('#' + tid);
        let warn = '';
        if (c && !c.mine) {
            if (c.src === 'HB' && c.joined) warn = `<div class="hbc-aw j">🤝 <span>You're in <b>${esc(c.name)}</b>'s rally on <b>${esc(tname)}</b>${c.n ? ` (+${c.n})` : ''}</span><span class="hbc-ab"><button type="button" class="o" data-aj="${tid}" data-an="${esc(tname)}">Leave rally</button></span></div>`;
            else if (c.src === 'HB') warn = `<div class="hbc-aw">⚠ <span><b>${esc(c.name)}</b> called ${esc(tname)} (HB${c.n ? ' · +' + c.n : ''}${c.q ? ' · queued' : ''})</span><span class="hbc-ab">${me.lead ? `<button type="button" class="o" data-aclr="${tid}">Clear</button>` : ''}<button type="button" class="g" data-aj="${tid}" data-an="${esc(tname)}">Join rally</button><a href="#" class="o" data-back>Leave page</a></span></div>`;
            else warn = `<div class="hbc-aw cat">⚠ <span><b>${esc(c.name)}</b> called ${esc(tname)} in CAT</span><span class="hbc-ab"><a href="#" class="o" data-back>Leave page</a></span></div>`;
        }
        const help = `<div class="hbc-ah"><span>${c && c.mine ? `📞 Your call on <b>${esc(tname)}</b>` : `Attacking <b>${esc(tname)}</b>`}</span><button type="button" class="hbc-help" data-help="${tid}" data-an="${esc(tname)}">🆘 Need help</button></div>`;
        const html = live ? warn + help : warn;
        if (atkEl.dataset.h !== html) { atkEl.dataset.h = html; atkEl.innerHTML = html; }
    }
    async function doHelp(tid, tname) {
        // [HB Suite] Hub API (calling) — CallRoom "help": ask every tester to help on this target (once every 2 min)
        const r = await ask({ t: 'help', tid, tname, name: me.name });
        if (r.ok) toast(`🆘 Help request on ${tname} sent to everyone.`, 'ok');
        else toast(r.why === 'wait' ? `You can ask for help again in ${r.s}s.` : r.why === 'offline' ? 'Not live - try again in a moment.' : 'Couldn\'t send that - try again.', 'err');
    }


    const moAll = () => { const now = Date.now() + S.offset; return Object.entries(S.mo || {}).map(([p, d]) => Object.assign({ pid: num(p) }, d)).filter(d => num(d.until) > now); };
    const moMine = () => moAll().find(d => d.pid === me.pid) || null;
    const moOn = tid => moAll().find(d => num(d.tid) === num(tid)) || null;
    const moLeftMin = d => Math.max(1, Math.ceil((num(d.until) - Date.now() - S.offset) / 60000));
    function termBadFor(tid) {
        if (!SU.termOn()) return null;
        const mine = moMine(); if (mine && num(mine.tid) === num(tid)) return null;
        return SU.termBad(tid, (DOMEN[tid] && Date.now() - DOMEN[tid].at < 60000) ? DOMEN[tid].on : '');
    }
    function termTag(tid, callerPid) {
        if (!SU.termOn()) return '';
        const d = moAll().find(x => x.pid === num(callerPid));
        if (d && num(d.tid) === num(tid)) return RX;
        return SU.termBad(tid, (DOMEN[tid] && Date.now() - DOMEN[tid].at < 60000) ? DOMEN[tid].on : '') ? '⚖ online' : '';
    }
    let moArmed = { tid: 0, until: 0 };
    async function doMo(tid, tname) {
        tid = num(tid); if (!tid) return;
        const mine = moMine();
        if (mine && num(mine.tid) === tid) return doMoEnd();
        if (!live) return toast('Not live - try again in a moment.', 'err');
        if (mine && !(moArmed.tid === tid && Date.now() < moArmed.until)) {
            moArmed = { tid, until: Date.now() + 6000 }; drawAll();
            return toast(`You already have a med-out deal (${mine.tname}). Tap ✚ on ${tname} again to switch.`, 'inf', 6000);
        }
        moArmed = { tid: 0, until: 0 };
        // [HB Suite] Hub API (calling) — CallRoom "mo": set YOUR med-out deal (one per member, 30 min)
        const r = await ask({ t: 'mo', do: 'set', tid, tname, name: me.name });
        if (r.ok) toast(`✚ Med-out deal with ${tname} for 30 min${r.replaced ? ` (replaces ${r.replaced})` : ''} - no termed warnings for you on them.`, 'ok', 6000);
        else toast(r.why === 'nowar' ? 'No ranked war right now.' : r.why === 'offline' ? 'Not live - try again in a moment.'
            : r.why === 'mo' ? `${tname} already has a med-out deal with ${r.by}.` : r.why === 'taken' ? `${tname} is called by ${r.by}.` : 'Couldn\'t set that - try again.', 'err');
        drawAll();
    }
    async function doMoEnd(pid) {
        pid = num(pid); const other = !!(pid && pid !== me.pid);
        const d = other ? moAll().find(x => x.pid === pid) : moMine(); if (!d) return;
        // [HB Suite] Hub API (calling) — CallRoom "mo": end your med-out deal (or, leaders, a member's)
        const r = await ask(other ? { t: 'mo', do: 'end', pid } : { t: 'mo', do: 'end' });
        if (r.ok) toast(other ? `✚ Ended ${d.name}'s med-out deal with ${d.tname}.` : `✚ Med-out deal with ${d.tname} ended.`, 'inf');
        else toast(r.why === 'leaders' ? 'Only leaders can end another member\'s deal.' : r.why === 'notyet' ? 'The Hub hasn\'t read the member list yet - try again in a moment.' : 'Couldn\'t end it - try again.', 'err');
        drawAll();
    }
    function moBtn(host, tid, tname, after) {
        let b = host && host.querySelector(':scope > .hbc-mo');
        if (!SU.termOn()) { if (b) b.remove(); return; }
        if (!host) return;
        if (!b) { b = document.createElement(host.matches && host.matches('a') ? 'span' : 'button'); if (b.tagName === 'BUTTON') b.type = 'button'; b.className = 'hbc-mo';
            b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); doMo(num(b.dataset.tid), b.dataset.tn || ''); }); tapify(b);
            if (after && after.parentNode === host) host.insertBefore(b, after.nextSibling); else host.appendChild(b); }
        b.dataset.tid = tid; b.dataset.tn = tname;
        const L = moAll().filter(d => num(d.tid) === num(tid)), mine = L.find(d => d.pid === me.pid);
        const cls = 'hbc-mo' + (mine ? ' mine' : L.length ? ' on' : '') + (moArmed.tid === num(tid) && Date.now() < moArmed.until ? ' arm' : '');
        if (b.className !== cls) b.className = cls;
        const t = RX + (L.length > 1 || (L.length && !mine) ? (L.length > 1 ? L.length : '') : '');
        if (b.dataset.h !== t) { b.dataset.h = t; b.innerHTML = t; }
        b.setAttribute('aria-label', mine ? 'End your med-out deal' : 'Med-out deal');
    }
    function moBarHtml() {
        if (!SU.termOn()) return '';
        const L = moAll(); if (!L.length) return '';
        return `<div class="hbc-mobar">${RX} <b>Med-out deals</b> ${L.map(d => `<span>${esc(d.tname)} ↔ <b>${d.pid === me.pid ? 'you' : esc(d.name)}</b> · ${moLeftMin(d)}m${d.pid === me.pid || me.lead ? ` <button type="button" data-moend="${d.pid}">End</button>` : ''}</span>`).join('')}</div>`;
    }
    function moListHtml() {
        if (!SU.termOn()) return '';
        const L = moAll().sort((x, y) => (y.pid === me.pid) - (x.pid === me.pid) || num(x.until) - num(y.until));
        return `<div class="hbc-mh">${RX} Med-out deals<small>30 min · one per member</small></div>${L.length ? L.map(d => `<div class="hbc-mr"><span><b>${esc(d.tname)}</b> ↔ ${d.pid === me.pid ? '<b class="hbc-me2">you</b>' : `<b>${esc(d.name)}</b>`}</span>
            <span class="hbc-mt" style="flex:0 0 auto">${moLeftMin(d)}m left</span>${d.pid === me.pid || me.lead ? `<button type="button" data-moend="${d.pid}"${d.pid === me.pid ? '' : ' title="Leader: end this deal"'}>End</button>` : ''}</div>`).join('')
            : '<div class="hbc-mt">None. Tap ' + RX + ' on a target to record your deal - your termed warnings for that enemy stop for 30 min.</div>'}`;
    }
    function toastBtns(html, btns, kind, ms) {
        if (!toastBox) { toastBox = document.createElement('div'); toastBox.id = 'hbc-toasts'; document.body.appendChild(toastBox); }
        const t = document.createElement('div'); t.className = 'hbc-toast hbc-act hbc-' + (kind || 'inf');
        t.innerHTML = `<span>${html}</span><span class="hbc-tb n3">${btns.map((b, i) => `<button type="button" class="${b[2] || ''}" data-i="${i}">${esc(b[0])}</button>`).join('')}</span>`;
        t.querySelectorAll('[data-i]').forEach(x => x.addEventListener('click', () => { t.remove(); btns[num(x.dataset.i)][1](); }));
        toastBox.appendChild(tapify(t)); setTimeout(() => t.remove(), ms || 30000);
        while (toastBox.children.length > 4) toastBox.firstChild.remove();
        return t;
    }
    let tState = { tid: 0, bad: false };
    function termWarnToast(tid, tname, bad, mid) {
        const why = bad.kind === 'idle' ? `has only been idle ${bad.mins != null ? bad.mins + ' min' : 'a short time'} (offline after ${num(bad.idleMin) || 20} min)` : 'is ONLINE';
        alertMe();
        toastBtns(`⚖ <b>${esc(tname)}</b> ${mid ? 'just came online - ' : ''}${why} - outside the termed agreement. Only attack them if they agreed to it or with a med-out deal.`, [
            ['Keep call', () => {   }],
            ['✚ Med-out deal', () => doMo(tid, tname), 'p'],
            [mid ? 'Release' : 'Cancel call', async () => { await doCancel(); offerAfterCancel(tid); }, 'r']], 'err', 45000);
    }
    function offerAfterCancel(was) {
        const n = nextTarget();
        if (!n || n.tid === num(was)) return toast('Call cancelled - pick a new target on the war list or the War tab.', 'inf', 6000);
        const when = n.until ? ` <span class="hbc-dim">out in ${mmss(n.until - srvNow())}</span>` : '';
        toastAct(`Call cancelled. Next: <b>${esc(n.name)}</b>${when}`, n.until ? 'Queue' : 'Call', () => doCall(n.tid, n.name, n.st), 'inf', 12000);
    }
    function termOnCall(tid, tname) {
        const bad = termBadFor(tid);
        tState = { tid: num(tid), bad: !!bad };
        if (bad) termWarnToast(tid, tname, bad, false);
    }
    function termWatch() {
        const mt = myCall();
        if (!mt) { tState = { tid: 0, bad: false }; return; }
        if (tState.tid !== mt) tState = { tid: mt, bad: false };
        const bad = termBadFor(mt);
        if (!bad) { tState.bad = false; return; }
        if (tState.bad) return;
        tState.bad = true;
        termWarnToast(mt, (S.calls[mt] && S.calls[mt].tname) || ('#' + mt), bad, true);
    }
    function css() {
        const s = document.createElement('style'); s.id = 'hbc-css';
        s.textContent = `
            border:1px solid #2a2f37;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.5);font:12px/1.4 Arial,Helvetica,sans-serif;}
        .hbc-ok{color:#57d98a;} .hbc-bad{color:#ff7676;}
            justify-content:center;cursor:pointer;touch-action:none;box-shadow:0 2px 8px rgba(0,0,0,.5);}
        #hbc-toasts{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:999995;display:flex;flex-direction:column;gap:6px;width:min(340px,calc(100vw - 20px));pointer-events:none;}
        .hbc-toast{background:#1b2130;border-left:3px solid #7fb3ff;color:#cfe0ff;padding:7px 9px;border-radius:0 7px 7px 0;font:12px/1.35 Arial,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.45);}
        .hbc-toast.hbc-err{background:#241b1b;border-color:#ff7676;color:#f2c2c2;} .hbc-toast.hbc-ok{background:#1b2420;border-color:#57d98a;color:#bfe8cf;}
        .hbc-toast.hbc-q{background:#221b2c;border-color:#c9a6ff;color:#e4d4ff;}
        /* Torn's war list + the Suite's rows */
        /* (0.1.1) Torn's war list: own Call column. The row is a flex row; fixed widths for Level / Score / Status /
           Call / Attack, the member column shrinks; anything else other scripts add (TornTools' "Stats Estimate"
           line etc.) wraps onto its own full-width line below, as before. */
        /* (0.3.41, user: "Can we remove CATs divider? Not needed.") CAT's split handle between the two war lists is hidden and
           its split value (--cat-war-split on <html>, which moves width from one list to the other) is held at 0 - the
           lists keep Torn's own widths, whatever was dragged before */
        /* (0.3.46, user: "Our overrides should only work on our war page.") only while body.hbf-on (= a war confirmed as ours;
           warOff takes it away) - other factions' wars keep CAT's divider */
        @media (min-width:785px){ body.hbf-on .cat-war-split-handle, body.hbf-on .cat-war-split-grip{display:none !important;} html.cat-war-split body.hbf-on{--cat-war-split:0px !important;} }
        /* (0.3.41, user: "CAT keeps resizing our teams panel because of the icons with drug cooldowns etc.") the two war
           lists are floated side by side and each was only as wide as its content - CAT's energy / cooldown icons on our
           list grew it and squeezed the enemy's. Now each list is always half of the war box.
           (0.3.41, user: "remove CATs icons for drug cooldown/etc. We have our own to replace it with if we want too at a
           later date.") CAT's energy / drug / cooldown icons column (.cd-column) is hidden on every war list */
        /* (0.3.41, user on PDA: "Only one side at a time displays on PDA") ONLY when both lists really sit side by side
           (.hbc-two, set by warListTick) - on phones Torn shows one list at a time, full width, and halving it broke the view */
        /* (0.3.41, still broken on PDA) + only on screens 785 px and wider - the breakpoint where Torn (and CAT's split) show
           both lists side by side; below it Torn's own one-list view is untouched */
        @media (min-width:785px){ .faction-war.hbc-two > .tab-menu-cont:not(#hbcx0):not(#hbcx1){width:calc(50% - 2px) !important;min-width:0 !important;max-width:none !important;box-sizing:border-box !important;} }
        /* (0.3.41, user: "IPS still pops up constantly") CAT re-sets ITS cells' inline display / width / flex (all !important)
           every second or so, and the Suite hid them again on its next pass - so they flashed. Now the other scripts' cells
           are taken OUT OF THE LAYOUT and made invisible with properties CAT never sets inline (position / visibility /
           clip) - CAT can rewrite its display all it likes, nothing moves or shows. Same for their headers, and for every
           column the Suite doesn't keep on the enemy rows (wfCss) */
        /* (0.3.46, user: "Hiding CATs IPS column is happening on other wars" / "For other wars, no columns or info should be
           hidden") all of these only while body.hbf-on - a war confirmed as ours; other factions' wars show them as usual */
        body.hbf-on ul[class*="members-list"] > li > .ti-column:not(#hbcx0):not(#hbcx1), body.hbf-on ul[class*="members-list"] > li > .ffscouter-cell:not(#hbcx0):not(#hbcx1),
        body.hbf-on ul[class*="members-list"] > li > .ff-column:not(#hbcx0):not(#hbcx1), body.hbf-on ul[class*="members-list"] > li > .cd-column:not(#hbcx0):not(#hbcx1),
        body.hbf-on .faction-war .bsp-header:not(#hbcx0):not(#hbcx1), body.hbf-on .faction-war .ffscouter-header:not(#hbcx0):not(#hbcx1), body.hbf-on .faction-war [class*="ti-header"]:not(#hbcx0):not(#hbcx1),
        body.hbf-on .faction-war .ff-header:not(#hbcx0):not(#hbcx1), body.hbf-on .faction-war [class*="cd-header"]:not(#hbcx0):not(#hbcx1), body.hbf-on ul[class*="members-list"] .cat-loadout-btn:not(#hbcx0):not(#hbcx1){${HB_GONE}}
        /* (0.3.44, user: "Hide the enemy faction icon also, that's not needed.") the faction badge in each enemy row's name cell */
        ul[class*="members-list"] > li.hbc-en [class*="factionWrap"]:not(#hbcx0):not(#hbcx1){display:none !important;}
        /* (0.3.44) plain-text names (enemy list + our list, user: "same name bar for our faction" - option A): Torn's honor
           bar, the online icon on the left (the enemy side's dot by the status stays) and CAT's level tag are hidden; the
           honor area takes the whole name cell */
        ul[class*="members-list"] > li.hbc-en [class*="userStatusWrap"]:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou [class*="userStatusWrap"]:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-en [class*="honorWrap"] .honor-text-wrap:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou [class*="honorWrap"] .honor-text-wrap:not(#hbcx0):not(#hbcx1){display:none !important;}
        /* CAT sets its level tag to display:block !important inline, so it's removed the HB_GONE way */
        ul[class*="members-list"] > li.hbc-en .cat-level-indicator:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou .cat-level-indicator:not(#hbcx0):not(#hbcx1){${HB_GONE}}
        ul[class*="members-list"] > li.hbc-en > [class*="member"] [class*="userInfoBox"]:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou > [class*="member"] [class*="userInfoBox"]:not(#hbcx0):not(#hbcx1){width:100% !important;min-width:0 !important;}
        ul[class*="members-list"] > li.hbc-en [class*="honorWrap"]:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou [class*="honorWrap"]:not(#hbcx0):not(#hbcx1){flex:1 1 auto !important;min-width:0 !important;width:auto !important;max-width:none !important;justify-content:flex-start !important;}
        ul[class*="members-list"] > li.hbc-en [class*="honorWrap"] > a:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou [class*="honorWrap"] > a:not(#hbcx0):not(#hbcx1){width:100% !important;min-width:0 !important;justify-content:flex-start !important;text-decoration:none !important;}
        .hbc-nm{position:relative;display:flex;flex-direction:column;min-width:0;width:100%;line-height:1.15;text-align:left;padding-top:5px;box-sizing:border-box;}
        /* (0.3.44) the FFScouter-style FF marker along the top of the name (--b = 0-100, --c = its colour, per player) */
        .hbc-nm .mk{position:absolute;top:0;left:calc(6px + var(--b,0) * (100% - 12px) / 100);transform:translateX(-50%);line-height:0;pointer-events:auto;z-index:1;}
        .hbc-nm .mk[hidden]{display:none;}
        .hbc-nm .mk svg{display:block;width:12px;height:8px;}
        li.hbc-en .hbc-nm .mk path:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm .mk path:not(#hbcx0):not(#hbcx1){fill:var(--c,#888) !important;stroke:#111 !important;stroke-width:1 !important;stroke-linejoin:round;}
        .hbc-nm .rv{display:inline-block;vertical-align:middle;margin-left:3px;line-height:0;} .hbc-nm .rv:empty{display:none;}
        .hbc-nm .rv svg{display:block;}
        .hbc-nm b{display:block;min-width:0;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;font-weight:bold;}
        .hbc-nm small{display:block;font-size:9.5px;white-space:nowrap;}
        /* colours beat Torn's own link colour (white) - grey offline, green online, yellow idle */
        /* (other war scripts force white 11px text on everything in the honor area with !important - these win) */
        li.hbc-en .hbc-nm b:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm b:not(#hbcx0):not(#hbcx1){color:#80868e !important;font-weight:bold !important;line-height:1.15 !important;}
        li.hbc-en .hbc-nm small:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm small:not(#hbcx0):not(#hbcx1), li.hbc-en .hbc-nm small .lv:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm small .lv:not(#hbcx0):not(#hbcx1){color:#7d848c !important;font-size:9.5px !important;font-weight:normal !important;line-height:1.15 !important;}
        li.hbc-en .hbc-nm[data-on="online"] b:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm[data-on="online"] b:not(#hbcx0):not(#hbcx1){color:#57d98a !important;} li.hbc-en .hbc-nm[data-on="idle"] b:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm[data-on="idle"] b:not(#hbcx0):not(#hbcx1){color:#e8c547 !important;}
        /* (0.3.44, user: "Ensure the status indicator next to their status is always visible.") the dot never gets cut off:
           the status cell lays the dot and the text side by side, the dot never shrinks */
        ul[class*="members-list"] > li.hbc-en > [class*="status"]:not(#hbcx0):not(#hbcx1){display:flex !important;align-items:center;white-space:nowrap;overflow:hidden;}
        li.hbc-en > [class*="status"]::before{flex:none;}
        /* (0.3.47) the Suite's Status text (style A, both lists): Torn's / CAT's own status text in the cell is hidden */
        ul[class*="members-list"] > li.hbc-en > .hbc-stx:not(#hbcx0):not(#hbcx1), ul[class*="members-list"] > li.hbc-ou > .hbc-stx:not(#hbcx0):not(#hbcx1){display:flex !important;align-items:center !important;justify-content:center !important;font-size:0 !important;color:transparent !important;overflow:hidden !important;white-space:nowrap;}
        li.hbc-en > .hbc-stx > :not(.hbc-st):not(#hbcx0):not(#hbcx1), li.hbc-ou > .hbc-stx > :not(.hbc-st):not(#hbcx0):not(#hbcx1){display:none !important;}
        .hbc-st{display:flex;flex-direction:column;align-items:center;justify-content:center;flex:0 1 auto;min-width:0;max-width:100%;line-height:1.15;font:bold 11px/1.15 Arial,sans-serif;text-transform:none;letter-spacing:0;text-align:center;}
        .hbc-st .l1{display:block;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;} .hbc-st .l1 > .pf, .hbc-nm b > .nt{font-style:normal;font:inherit;}
        /* (0.3.48, user: "Names of users should also match their online/idle/offline status.") the name text inside <b> takes
           its colour and size from the <b> - other war scripts force white 11 px on everything in Torn's name area
           (!important), which turned the inner text white and fixed its size (the fitting measures it) */
        li.hbc-en .hbc-nm b > .nt:not(#hbcx0):not(#hbcx1), li.hbc-ou .hbc-nm b > .nt:not(#hbcx0):not(#hbcx1){color:inherit !important;font-size:inherit !important;font-weight:inherit !important;line-height:inherit !important;font-family:inherit !important;}
        .hbc-st .l2{display:block;font:10px/1.15 Consolas,Menlo,monospace;white-space:nowrap;} .hbc-st:not([data-two="1"]) .l2{display:none;}
        .hbc-st .est{display:none;font:italic 8.5px Arial,sans-serif;opacity:.75;margin-left:2px;} .hbc-st[data-e="1"] .est{display:inline;}
        .hbc-st .bz{display:none;font:bold 8px Arial,sans-serif;color:#ffd58a;margin-left:2px;letter-spacing:.2px;} .hbc-st[data-bz="1"] .bz{display:inline;}   /* (0.3.48) business class (learnt) */
        li.hbc-en .hbc-st.ok:not(#hbcx0), li.hbc-ou .hbc-st.ok:not(#hbcx0){color:#57d98a !important;}
        li.hbc-en .hbc-st.hosp:not(#hbcx0), li.hbc-ou .hbc-st.hosp:not(#hbcx0){color:#ff6b6b !important;}
        li.hbc-en .hbc-st.jail:not(#hbcx0), li.hbc-ou .hbc-st.jail:not(#hbcx0){color:#d9a35a !important;}
        li.hbc-en .hbc-st.trav:not(#hbcx0), li.hbc-ou .hbc-st.trav:not(#hbcx0){color:#6fb7ff !important;}
        li.hbc-en .hbc-st.abr:not(#hbcx0), li.hbc-ou .hbc-st.abr:not(#hbcx0){color:#b99cff !important;}
        li.hbc-en .hbc-st.oth:not(#hbcx0), li.hbc-ou .hbc-st.oth:not(#hbcx0){color:#9aa0a8 !important;}
        .hbc-row{display:flex !important;flex-wrap:wrap;align-items:center;}
        /* (0.3.41, Chrome check) a row grew to its contents' width (min-width:auto) and ran 10 px past the list's edge,
           clipping LAct - rows are never wider than the list; the member column gives up the space */
        ul[class*="members-list"] > li.hbc-row{min-width:0 !important;max-width:100% !important;box-sizing:border-box !important;}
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
        ul.hbc-compact > li.hbc-en .hbc-cb.hbc-incell{display:inline-flex !important;flex:0 0 52px;width:52px;max-width:52px;height:22px;margin:0;}
        ul.hbc-compact > li.hbc-en .hbc-cb.hbc-incell.hbc-two{flex-direction:column;justify-content:center;gap:0;height:28px;padding:0 2px;line-height:1.1;}
        .hbc-cb.hbc-two .hbc-cn{display:block;width:100%;text-align:center;white-space:nowrap;font-size:9px;}
        .hbc-cb.hbc-two .hbc-src2{font-style:normal;font-size:7.5px;font-weight:bold;opacity:.85;}
        ul.hbc-compact > li.hbc-en > .hbc-col, .hbc-row.hbc-compact > .hbc-col{display:none !important;}
        .desc-wrap ul.hbc-compact > li.hbc-en .call-button, ul.hbc-compact > li.hbc-en .call-button{display:none !important;}
        .hbc-row > :not([class*="member"]):not([class*="level"]):not([class*="points"]):not([class*="status"]):not([class*="attack"]):not(.hbc-col):not(.clear):not([style*="flex: 0 0"]):not(.cat-la-col):not(.cat-la-header):not(.hbc-lac):not(.hbc-ffc){flex:0 0 100% !important;}
        /* (0.3.41) ↔ the Members header's drag grip (16 px to grab, a thin amber line to see) */
        /* (0.3.41, Chrome check: the grip straddled the column edge - its outer half was clipped and the next header label
           sat on top, so a real mouse / finger hit the label) the grip now sits fully INSIDE the Members header, at its
           right edge, above everything around it */
        .hbc-ngrip{position:absolute;top:0;bottom:0;right:0;width:16px;cursor:col-resize;touch-action:none;z-index:20;}
        .hbc-ngrip::after{content:"";position:absolute;top:20%;bottom:20%;right:2px;width:2px;border-radius:2px;background:#FFB454;opacity:.55;}
        .hbc-ngrip:hover::after, .hbc-ngrip.on::after{opacity:1;top:5%;bottom:5%;}
        /* (0.3.41) Last action without CAT - our own cell at the row's end */
        .hbc-row > .hbc-lac{flex:0 0 38px !important;width:38px !important;box-sizing:border-box;padding:0 2px;text-align:center;font-size:11px;white-space:nowrap;overflow:hidden;color:#8a929c;align-self:center;}
        .hbc-row > .hbc-lac[data-on="online"]{color:#5fd38a;font-weight:bold;} .hbc-row > .hbc-lac[data-on="idle"]{color:#e3a948;}
        .hbc-row > .hbc-lach{font-weight:bold;color:inherit;cursor:pointer;touch-action:manipulation;} .hbc-row > .hbc-lach.hbc-hit{opacity:.5;}
        /* (0.3.41) FF / Est from FFScouter (replaces CAT's EST/IPS) - two short lines */
        .hbc-row > .hbc-ffc{flex:0 0 46px !important;width:46px !important;box-sizing:border-box;padding:0 2px;display:flex !important;flex-direction:column;justify-content:center;align-items:center;
          line-height:1.15;font-size:10.5px;white-space:nowrap;overflow:hidden;align-self:center;}
        /* (0.3.41, user: "Estimated Stats/FF Score should follow the color code when shown by themselves. When both shown,
           FF Score can be Grey/White, while Stats follow the color code.") the colour (FFScouter's difficulty for you, from
           the FF) goes on the stats line; FF is white-grey - unless Show = FF only, then FF takes the colour (wfCss) */
        .hbc-ffc .f{font-weight:bold;color:#d6d9de;} .hbc-ffc .f .fl{font-style:normal;font-weight:normal;font-size:7.5px;opacity:.75;margin-right:2px;vertical-align:1px;} .hbc-ffc .e{font-style:normal;font-size:9.5px;font-weight:bold;color:#8a929c;}
        .hbc-ffc[data-d="e"] .e{color:#57d98a;} .hbc-ffc[data-d="m"] .e{color:#ffd454;} .hbc-ffc[data-d="d"] .e{color:#ff9646;} .hbc-ffc[data-d="i"] .e{color:#ff5a5a;}
        ul[class*="members-list"] > li.hbc-ou > .hbc-ffc:not(#hbcx0):not(#hbcx1), .hbc-ouh > .hbc-ffh:not(#hbcx0):not(#hbcx1){flex:0 0 46px !important;width:46px !important;max-width:46px !important;box-sizing:border-box;padding:0 2px;
          display:flex !important;flex-direction:column;justify-content:center;align-items:center;line-height:1.15;font-size:10.5px;white-space:nowrap;overflow:hidden;align-self:center;}
        .hbc-ouh > .hbc-ffh{cursor:pointer;touch-action:manipulation;} .hbc-ouh > .hbc-ffh .f, .hbc-ouh > .hbc-ffh .e{color:inherit;font-weight:bold;font-size:10.5px;}
        .hbc-row > .hbc-ffh{cursor:pointer;touch-action:manipulation;} .hbc-row > .hbc-ffh .f, .hbc-row > .hbc-ffh .e{color:inherit;font-weight:bold;font-size:10.5px;} .hbc-row > .hbc-ffh.hbc-hit{opacity:.5;}
        .hbc-col .hbc-cb{width:100%;max-width:100%;padding:0 3px;font-size:10px;}
        .hbc-cb{display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 1 auto;min-width:0;max-width:86px;height:20px;padding:0 6px;margin:0;border-radius:3px;font:bold 10.5px/18px Arial,sans-serif;cursor:pointer;white-space:nowrap;overflow:hidden;
            text-overflow:ellipsis;background:#444;border:1px solid #777;color:#eee;touch-action:manipulation;box-sizing:border-box;}
        .hbc-cb .hbc-cn{overflow:hidden;text-overflow:ellipsis;min-width:0;}
        .hbc-cb > *{pointer-events:none;}
        .hbc-src{flex:0 0 auto;font:bold 8.5px/12px Arial,sans-serif;border-radius:3px;padding:0 3px;}
        .hbc-s-hb{background:#FFB454;color:#2a1a00;} .hbc-s-cat{background:#8fb0ff;color:#0d1a3a;}
        .hbc-cb.hbc-me{background:#2f7d32;border-color:#4caf50;color:#fff;} .hbc-cb.hbc-them{background:#9a2a2a;border-color:#c44;color:#fff;}
        .hbc-cb.hbc-modeal{background:#4a3270 !important;border-color:#b48cff !important;color:#fff !important;} .hbc-cb.hbc-modeal.me{background:#1f5a36 !important;border-color:#57d98a !important;}
        .hbc-cb.hbc-pend{border-style:dashed;color:#cfd8e6;background:#3a3f47;} .hbc-cb.hbc-no{background:transparent;border-color:#555;color:#777;font-weight:normal;cursor:default;}
        li.hbc-en.hbc-hide,.hbc-hide{display:none !important;}
        li.hbc-en.hbc-best{box-shadow:inset 3px 0 0 #FFB454;}
        .hbc-bar{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:4px 8px;font:11px Arial,sans-serif;color:#bbb;background:#262626;border-bottom:1px solid #3a3a3a;}
        .hbc-bar label{display:flex;align-items:center;gap:4px;cursor:pointer;}
        #hbs-panel .hbs-wgrid a .hbc-cb{display:flex;margin-top:3px;max-width:100%;}
        #hbs-panel .hbc-best{box-shadow:inset 3px 0 0 #FFB454;}
        /* (0.3.41, user picked #7 ★ Best + #3 called tint) War tab tiles */
        #hbs-panel .hbs-wgrid .hbc-best{position:relative;box-shadow:0 0 0 2px #FFB454 inset !important;overflow:visible !important;}
        #hbs-panel .hbs-wgrid .hbc-best::after{content:'★ Best';position:absolute;top:-6px;right:-4px;background:#FFB454;color:#2a1c00;border-radius:8px;font:bold 9.5px/14px Arial,sans-serif;padding:0 5px;pointer-events:none;z-index:2;}
        #hbs-panel .hbs-wgrid .hbc-tmine{background:linear-gradient(135deg,rgba(47,125,50,.35),var(--well) 70%) !important;border-color:#4caf50 !important;}
        #hbs-panel .hbs-wgrid .hbc-tthem{background:linear-gradient(135deg,rgba(154,42,42,.35),var(--well) 70%) !important;border-color:#c44 !important;}
        #hbs-panel .hbs-wgrid .hbc-tmo{background:linear-gradient(135deg,rgba(120,80,200,.35),var(--well) 70%) !important;border-color:#b48cff !important;}
        #hbs-panel .hbs-wrow .hbc-cb,#hbs-panel .hbs-prow .hbc-cb{flex:0 0 auto;margin-right:4px;height:24px;line-height:22px;}
        /* (0.3.0) rally / idle / bonus on the buttons */
        .hbc-cb.hbc-joined{box-shadow:0 0 0 2px #57d98a;} .hbc-cb.hbc-idle{opacity:.55;} .hbc-cb.hbc-gold{box-shadow:0 0 0 2px #FFD54A;}
        .hbc-cb.hbc-joined.hbc-gold{box-shadow:0 0 0 2px #FFD54A,0 0 0 4px #57d98a;}
        /* (0.3.0) online dot from Torn's own marker, in the status cell */
        li.hbc-en.hbc-la-online > [class*="status"]::before, li.hbc-en.hbc-la-idle > [class*="status"]::before, li.hbc-en.hbc-la-offline > [class*="status"]::before{
            content:'';display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:3px;vertical-align:middle;}
        li.hbc-en.hbc-la-online > [class*="status"]::before{background:#57d98a;} li.hbc-en.hbc-la-idle > [class*="status"]::before{background:#e8c547;}
        li.hbc-en.hbc-la-offline > [class*="status"]::before{background:#666;}
        .hbc-cnt{display:inline-flex;align-items:center;gap:3px;} .hbc-d{display:inline-block;width:7px;height:7px;border-radius:50%;margin-left:4px;}
        .hbc-d.on{background:#57d98a;} .hbc-d.idle{background:#e8c547;} .hbc-d.off{background:#666;}
        .hbc-dim{color:#98a1ab;font-weight:normal;} .hbc-hos{color:#ff8a8a;}
        /* (0.3.0) chain bonus line (war list bar, strip, panel) - Chain Watch's colours */
        .hbc-bonus{flex:1 1 100%;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:4px 8px;border-radius:6px;background:#2a2440;border:1px solid #4a3f6e;color:#d9ccff;font:11.5px Arial,sans-serif;}
        .hbc-bonus.warn{background:#3a3215;border-color:#6b5a1f;color:#ffe9a8;} .hbc-bonus.hold{background:#4a1f1f;border-color:#a55;color:#ffd0d0;}
        .hbc-bonus b{color:#fff;} .hbc-bb{margin-left:auto;background:none;border:1px solid #FFD54A;color:#FFD54A;border-radius:5px;padding:1px 8px;font:11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        .hbc-bb.g{border-color:#7a8b7d;color:#cfd8d0;} .hbc-bb.r{border-color:#a55;color:#ff9b9b;}
        /* (0.3.0) toasts with buttons */
        .hbc-toast.hbc-act{display:flex;align-items:center;gap:8px;pointer-events:auto;} .hbc-toast .hbc-tb{margin-left:auto;display:flex;gap:6px;flex:0 0 auto;}
        .hbc-toast .hbc-tb button{background:#2a6fbf;border:1px solid #4d94e6;color:#fff;border-radius:5px;padding:4px 10px;font:bold 11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        .hbc-toast .hbc-tb button.g{background:transparent;border-color:#7a8b7d;color:#cfd8d0;}
        /* (0.3.0) my call strip - every page while you have a call */
        #hbc-strip{position:fixed;left:50%;transform:translateX(-50%);z-index:999986;width:min(520px,calc(100vw - 8px));background:#173a1e;border:1px solid #2e6b38;border-bottom:2px solid #4caf50;
            border-radius:0 0 9px 9px;box-shadow:0 3px 10px rgba(0,0,0,.45);font:12px/1.3 Arial,sans-serif;color:#e8f5e9;display:none;}
        #hbc-strip .hbc-srow{display:flex;align-items:center;gap:6px;padding:5px 6px;}
        #hbc-strip .hbc-grip{cursor:ns-resize;touch-action:none;color:#9fd5a8;padding:0 4px;user-select:none;font-size:14px;}
        #hbc-strip .hbc-sw{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} #hbc-strip .hbc-sw b{color:#fff;}
        #hbc-strip .hbc-sbtn{display:flex;gap:5px;flex:0 0 auto;}
        #hbc-strip .hbc-sa{background:#2a6fbf;border:1px solid #4d94e6;color:#fff;border-radius:5px;padding:4px 11px;font:bold 11.5px Arial,sans-serif;text-decoration:none;}
        #hbc-strip .hbc-sb{background:transparent;border:1px solid #7a8b7d;color:#cfd8d0;border-radius:5px;padding:4px 8px;font:11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        #hbc-strip .hbc-ok{color:#9be7ad;} #hbc-strip .hbc-bonus{margin:0 6px 6px;}
        /* (0.3.1, user picked "D") PDA / narrow: one slim line inside the page, under Torn's top navigation */
        #hbc-strip.hbc-inline{position:static;transform:none;left:auto;top:auto;width:auto;margin:4px 6px 6px;border:1px solid #4caf50;border-radius:6px;box-shadow:none;font-size:11px;z-index:auto;}
        #hbc-strip.hbc-inline .hbc-srow{padding:2px 3px 2px 7px;gap:5px;min-height:22px;}
        #hbc-strip.hbc-inline .hbc-sa{padding:2px 8px;font-size:11px;}
        #hbc-strip.hbc-inline .hbc-sx{padding:1px 7px;font-size:12px;line-height:16px;}
        #hbc-strip.hbc-inline .hbc-bonus{margin:0 3px 3px;padding:2px 6px;font-size:10.5px;}
        #hbc-strip.hbc-inline .hbc-bb{padding:0 6px;font-size:10px;}
        /* (0.3.2) the pin (top of Torn's content): attack page warning + Need help, then the inline strip */
        #hbc-pin{display:block;margin:0;} #hbc-pin:empty{display:none;}
        #hbc-atk .hbc-aw{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 6px;padding:5px 8px;border-radius:6px;background:#4a1f1f;border:1px solid #a55;color:#ffd0d0;font:12px/1.3 Arial,sans-serif;}
        #hbc-atk .hbc-aw.cat{background:#1b2130;border-color:#5b7fc4;color:#cfe0ff;} #hbc-atk .hbc-aw.j{background:#173a1e;border-color:#4caf50;color:#e8f5e9;}
        #hbc-atk .hbc-aw b,#hbc-atk .hbc-ah b{color:#fff;}
        #hbc-atk .hbc-ab{margin-left:auto;display:flex;gap:5px;}
        #hbc-atk .hbc-ab button,#hbc-atk .hbc-ab a{padding:3px 9px;border-radius:5px;font:bold 11px Arial,sans-serif;cursor:pointer;text-decoration:none;touch-action:manipulation;border:1px solid;}
        #hbc-atk .hbc-ab .g{background:#2f7d32;border-color:#4caf50;color:#fff;} #hbc-atk .hbc-ab .o{background:transparent;border-color:#7a8b7d;color:#cfd8d0;}
        #hbc-atk .hbc-ah{display:flex;align-items:center;gap:6px;margin:4px 6px;padding:4px 8px;border-radius:6px;background:#14171c;border:1px solid #2a2f37;color:#c9ced4;font:11.5px Arial,sans-serif;}
        #hbc-atk .hbc-help{margin-left:auto;padding:3px 10px;border-radius:5px;background:#5a1f1f;border:1px solid #c44;color:#fff;font:bold 11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        /* (0.3.2) the Suite War tab card */
        #hbs-panel .hbc-suitecall{margin:6px 0;border:1px solid #2e6b38;background:#173a1e;border-radius:9px;padding:6px 8px;color:#e8f5e9;font:12px/1.3 Arial,sans-serif;}
        #hbs-panel .hbc-suitecall .hbc-sc{display:flex;align-items:center;gap:6px;flex-wrap:wrap;} #hbs-panel .hbc-suitecall .hbc-sw{flex:1;min-width:0;} #hbs-panel .hbc-suitecall b{color:#fff;}
        #hbs-panel .hbc-suitecall .hbc-sbtn{display:flex;gap:5px;margin-left:auto;}
        #hbs-panel .hbc-suitecall .hbc-sa{background:#2a6fbf;border:1px solid #4d94e6;color:#fff;border-radius:5px;padding:3px 10px;font:bold 11px Arial,sans-serif;text-decoration:none;}
        #hbs-panel .hbc-suitecall .hbc-sb{background:transparent;border:1px solid #7a8b7d;color:#cfd8d0;border-radius:5px;padding:3px 8px;font:11px Arial,sans-serif;cursor:pointer;}
        #hbs-panel .hbc-suitecall .hbc-ok{color:#9be7ad;} #hbs-panel .hbc-suitecall .hbc-bonus{margin-top:5px;}
        #hbs-panel .hbc-suitecall:has(.hbc-sc0){background:none;border:0;padding:0;}
        /* (Suite 0.3.41) termed war: ⚖ online / 🩹 med-out tags on calls, the 🩹 buttons, the med-out list, the red strip */
        .hbc-cb.hbc-tbad{box-shadow:0 0 0 2px #ff3b3b;} .hbc-cb.hbc-tmo{box-shadow:0 0 0 2px #b48cff;}
        .hbc-mo{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-width:22px;height:20px;padding:0 3px;margin:0 0 0 3px;border-radius:3px;border:1px solid #555;
            background:transparent;color:#ccc;font:11px/18px Arial,sans-serif;cursor:pointer;touch-action:manipulation;box-sizing:border-box;filter:grayscale(.6);opacity:.75;}
        .hbc-mo.on{filter:none;opacity:1;background:#3a2a5a;border-color:#b48cff;color:#fff;} .hbc-mo.mine{filter:none;opacity:1;background:#2f7d32;border-color:#4caf50;color:#fff;}
        .hbc-mo.arm{border-style:dashed;border-color:#FFB454;}
        .hbc-col .hbc-mo{min-width:20px;} .hbc-row > .hbc-col:has(.hbc-mo){flex-basis:92px !important;width:92px !important;}
        .hbc-row > [class*="attack"] > .hbc-mo{display:none !important;} ul.hbc-compact > li.hbc-en > [class*="attack"] > .hbc-mo{display:inline-flex !important;}
        /* (0.3.41 test) the Suite's tile spans are display:block - keep 🩹 a small square next to Call */
        #hbs-panel .hbs-wgrid a .hbc-mo,#hbs-panel .hbs-wgrid div[data-tid] .hbc-mo{display:inline-flex !important;width:auto !important;min-width:24px;height:22px;margin:3px 0 0 3px;vertical-align:top;font-size:12px;}
        #hbs-panel .hbs-wgrid div[data-tid] .hbc-cb{display:flex;margin-top:3px;max-width:100%;}
        #hbs-panel .hbs-wgrid a:has(.hbc-mo) .hbc-cb,#hbs-panel .hbs-wgrid div[data-tid]:has(.hbc-mo) .hbc-cb{display:inline-flex;max-width:calc(100% - 28px);}
        /* (0.3.41) fitted war list: our header labels (see fitWarList) */
        .hbc-hl{flex:0 0 auto;align-items:center;justify-content:center;font:bold 10.5px Arial,sans-serif;color:#ddd;cursor:pointer;white-space:nowrap;overflow:hidden;box-sizing:border-box;
            align-self:stretch;min-height:26px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;border-radius:4px;}   /* (0.3.41) the full header height is the tap area */
        .hbc-hl:active,.hbc-hl.hbc-hit{background:rgba(255,180,84,.22);color:#fff;}
        .hbc-hl.hbc-sorted{color:#FFB454;}
        .hbc-hl.hbc-lah{position:absolute;right:0;top:0;bottom:0;width:40px;}
        /* (0.3.41) 🤝 Rally - same square as ⚔, green while you're in a rally (Suite or CAT) */
        .hb-rx{display:inline-flex !important;align-items:center;justify-content:center;width:13px;height:13px;color:#e3242b !important;background:#fff;border-radius:3px;font:900 11px/1 Arial,sans-serif !important;vertical-align:-2px;margin:0 1px;flex:0 0 auto;text-decoration:none;pointer-events:none;}
        /* (0.3.41) 📋 leaders' active calls */
        .hbc-lc{margin:6px 0;background:#1b1d21;border:1px solid #3a3326;border-radius:9px;padding:7px 9px;color:#e6e6e6;font:12px/1.35 Arial,sans-serif;text-align:center;box-sizing:border-box;}
        .hbc-lc .lc-h{display:flex;align-items:center;justify-content:center;gap:8px;} .hbc-lc .lc-h b{color:#fff;font-size:13px;} .hbc-lc .lc-sp{display:none;}
        .hbc-lc .lc-n{background:#FFB454;color:#2a1c00;border-radius:8px;font:bold 10px/15px Arial,sans-serif;padding:0 6px;}
        .hbc-lc .lc-mn{background:#FFB454;color:#2a1c00;border:0;border-radius:6px;font:bold 11px/18px Arial,sans-serif;padding:1px 8px;cursor:pointer;touch-action:manipulation;}
        .hbc-lc .lc-l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin-top:6px;}
        .hbc-lc .lc-r{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 8px;background:#16181b;border:1px solid #2c3036;border-radius:7px;padding:5px 7px;cursor:pointer;min-width:0;touch-action:manipulation;}
        .hbc-lc .lc-r.sel{border-color:#ff6b6b;background:#2a1416;} .hbc-lc .lc-w{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;} .hbc-lc .lc-w b{color:#9be7ad;}
        .hbc-lc .lc-t{font-size:10.5px;color:#9aa0a8;white-space:nowrap;}
        .hbc-lc .lc-r button{flex:1 1 100%;margin-top:4px;background:#c0392b;color:#fff;border:0;border-radius:6px;font:bold 12px/24px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        .hbc-lc .lc-note{font-size:10.5px;color:#8a9099;margin-top:5px;}
        @media (max-width:600px){ .hbc-lc .lc-l{grid-template-columns:minmax(0,1fr);} }
        #hbs-panel .hbc-tact{display:flex !important;align-items:center;gap:3px;margin-top:4px;}
        #hbs-panel .hbc-tact > .hbc-cb{flex:1 1 auto !important;max-width:none !important;margin:0 !important;min-width:0;}
        #hbs-panel .hbc-tact > .hbc-ra,#hbs-panel .hbc-tact > .hbc-mo{flex:0 0 26px !important;width:26px !important;min-width:26px !important;height:22px !important;margin:0 !important;}
        #hbs-panel .hbc-tact > .hbc-tatk2{display:inline-flex !important;align-items:center;justify-content:center;flex:0 0 26px;width:26px;height:22px;border-radius:3px;border:1px solid #3d6fb8;background:#1b2a40;color:#9cc4ff;font-size:13px;line-height:1;box-sizing:border-box;}
        #hbs-panel .hbs-wgrid a.off .hbc-tatk2{border-color:#555;background:transparent;color:#888;}
        .hbc-ra{display:inline-flex;align-items:center;justify-content:center;flex:0 0 22px;width:22px;min-width:22px;height:22px;padding:0;margin:0;border-radius:3px;border:1px solid #4a5568;
            background:#22262c;color:#ddd;font:10px/1 Arial,sans-serif;cursor:pointer;touch-action:manipulation;box-sizing:border-box;white-space:nowrap;overflow:hidden;}
        .hbc-ra.on{background:#2f7d32;border-color:#4caf50;color:#fff;} .hbc-ra.off{opacity:.35;cursor:default;filter:grayscale(1);}
        .hbc-col .hbc-ra{margin-left:3px;} .hbc-row > .hbc-col:has(.hbc-ra){flex-basis:94px !important;width:94px !important;}
        .hbc-mobar{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;padding:3px 8px;border-radius:6px;background:#2a2440;border:1px solid #4a3f6e;color:#e4d4ff;font:11px Arial,sans-serif;}
        .hbc-mobar b{color:#fff;} .hbc-mobar button{background:none;border:1px solid #b48cff;color:#e4d4ff;border-radius:5px;padding:0 7px;font:10.5px Arial,sans-serif;cursor:pointer;}
        #hbs-panel .hbc-molist{margin:6px 0;border:1px solid #4a3f6e;background:#211c33;border-radius:9px;padding:6px 8px;color:#e4d4ff;font:12px/1.35 Arial,sans-serif;}
        #hbs-panel .hbc-molist .hbc-mh{display:flex;justify-content:space-between;align-items:center;font-weight:bold;color:#fff;margin-bottom:3px;} #hbs-panel .hbc-molist .hbc-mh small{font-weight:normal;color:#b9a9e0;}
        #hbs-panel .hbc-molist .hbc-mr{display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid rgba(180,140,255,.18);} #hbs-panel .hbc-molist .hbc-mr:first-of-type{border-top:0;}
        #hbs-panel .hbc-molist .hbc-mr span{flex:1;min-width:0;} #hbs-panel .hbc-molist b{color:#fff;} #hbs-panel .hbc-molist .hbc-me2{color:#9be7ad;}
        #hbs-panel .hbc-molist button{background:none;border:1px solid #b48cff;color:#e4d4ff;border-radius:5px;padding:2px 8px;font:11px Arial,sans-serif;cursor:pointer;touch-action:manipulation;}
        #hbs-panel .hbc-molist .hbc-mt{color:#b9a9e0;font-size:11px;}
        #hbc-strip.hbc-sbad{background:#4a1616;border-color:#a33;border-bottom-color:#ff3b3b;} #hbc-strip.hbc-sbad.hbc-inline{border-color:#ff3b3b;}
        #hbc-strip .hbc-ttag{color:#ff9b9b;margin-right:4px;}
        .hbc-toast .hbc-tb.n3{flex-wrap:wrap;justify-content:flex-end;} .hbc-toast .hbc-tb button.r{background:#7a1f1f;border-color:#c44;}
        .hbc-toast .hbc-tb button.p{background:#3a2a5a;border-color:#b48cff;}`;
        document.head.appendChild(s);
    }
    let drawT = 0;
    function drawAll() { clearTimeout(drawT); drawT = setTimeout(() => { try { warListTick(); } catch (e) { console.warn(LOG, e); } try { suiteTick(); } catch (e) { console.warn(LOG, e); } drawPanel(); drawLauncher(); try { drawStrip(); drawAtk(); } catch (e) { console.warn(LOG, e); } }, 30); }
    function drawLauncher() {   }
    function drawPanel() {   }
    const mmss = s => { s = Math.max(0, num(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

    function start() {
        css(); buildStrip();
        window.addEventListener('resize', () => { try { drawStrip(); } catch (e) {   } fitSig = ''; setTimeout(() => { try { warListTick(); } catch (e) {   } }, 150); });
        let obsT = 0, obsLast = 0;
        const obsRun = () => { obsT = 0; if (!visible()) return; obsLast = Date.now(); try { warListTick(); } catch (e) {   } try { suiteTick(); } catch (e) {   } };
        new MutationObserver(ms => { if (obsT) return; for (const m of ms) { if (ownNode(m.target)) continue; obsT = setTimeout(obsRun, Math.max(150, 500 - (Date.now() - obsLast))); return; } })
            .observe(document.body, { childList: true, subtree: true });
        document.addEventListener('visibilitychange', () => { if (visible() && (ws && ws.readyState === 1)) { helloT0 = Date.now(); send({ t: 'hello' }); }
            if (visible() && polling && !lpBusy) { clearTimeout(pollT); pollRun(); }
            drawAll(); });
        setInterval(() => { if (visible() && (ws && ws.readyState === 1 || polling)) { helloT0 = Date.now(); send({ t: 'hello' }); } }, 5 * 60e3);
        setInterval(() => { try { drawStrip(); drawAtk(); termWatch(); } catch (e) {   } }, 1000);
        setInterval(() => { if (visible()) { try { warListTick(); suiteTick(); } catch (e) {   } } }, 10000);
        setInterval(() => { if (visible() && document.documentElement.classList.contains('hbc-fitted')) { try { warListTick(); } catch (e) {   } } }, 2000);
        attackWatch();
        let tries = 0;
        (function findMe() {
            me.pid = pagePid();
            if (!me.pid) { if (++tries < 30) setTimeout(findMe, 2000); return; }
            connect();
        })();
    }
    start();
    return {
        live: () => live,
        set, save: (k, v) => { set[k] = v; store.set(k, v); if (k === 'catOne') CAT.atkW = 0; drawAll(); },
        catState: () => (CAT.on ? 'found on this page' : CAT.everSeen ? 'not on this page' : 'not seen yet'),
        ourWar: () => ourWarHere(),
        stLive: () => !!(ws && ws.readyState === 1 && !polling && S.stxAt),
        ourWarUrl: () => { const W = warNow(); if (!W) return false; const u = location.href;
            if (/factions\.php\?step=your/i.test(u)) return true;
            const m = /factions\.php\?step=profile&ID=(\d+)/i.exec(u); return !!(m && (num(m[1]) === num(W.opponent_id) || num(m[1]) === FACTION_ID)); },
        moMine, moAll, moLeftMin, doMo, doMoEnd, redraw: () => drawAll(),
        cfg: () => S.cfg, lead: () => !!me.lead,
        pageInfo: () => { const o = {}, t = Date.now(); Object.keys(DOMEN).forEach(k => { const d = DOMEN[k]; if (d && t - d.at < 90000) o[k] = d; }); return o; },
    };
    }

    let HBC = null;
    function callsTestScript() { const p = document.getElementById('hbc-panel'); return !!((p && !p.dataset.suite) || document.querySelector('meta[name="hb-script"][content="HB Calls (Test)"]')); }
    function callsStart() {
        if (HBC) return;
        setTimeout(() => {
            if (HBC || callsTestScript()) return;
            try { HBC = hbCallsModule({ ver: VERSION, termOn: () => !!termNowAny(), termBad: termBad,
                    ffRange: () => warRange(), ffMap: () => ffMerged(),
                    laMap: () => laMap(),
                    ourStMap: () => ourStMap(),
                    stPush: (fid, en, ours, full) => stPush(fid, en, ours, full),
                    ourWarPage: () => warPageOurs(),
                    ourFfMap: ids => ourFfMap(ids) });
                const g = document.createElement('div'); g.id = 'hbc-panel'; g.hidden = true; g.dataset.suite = '1'; document.body.appendChild(g);
            } catch (e) { console.warn(LOG, 'calls:', e.message); }
        }, 150);
    }
    function suiteTaps() {
        const ROOTS = '#hbs-panel, #hbs-launcher, #torn-dock, #torn-dock-settings, #hbs-compact, #hbs-annstrip, #hbs-toast, #hbs-full, #hbs-dmcover, #hbs-dmwarn, #hbs-tatk, '
            + '#hbs-profbtn, #hbs-twcard, #hbf-panel, #hbc-lcw, #hbc-lcs, .hbc-hl, .hbc-tact, .hbc-col, .hbc-bar, .hbc-suitecall, .hbc-molist, .hbc-mobar';
        let dn = null, last = null, skipUntil = 0, skipRoot = null;
        const own = el => { for (let x = el; x && x !== document.body; x = x.parentElement) if (x._hbTap || x.id === 'hbs-twcard') return true; return false; };
        document.addEventListener('pointerdown', e => {
            if (e.pointerType === 'mouse' || e.button > 0) { dn = null; return; }
            let root = e.target && e.target.closest && e.target.closest(ROOTS);
            if (root === document.body || root === document.documentElement) root = null;
            dn = root && !own(e.target) ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), root, clicked: false } : null;
        }, true);
        document.addEventListener('pointerup', e => {
            const d = dn; if (!d || e.pointerId !== d.id) return; dn = null;
            if (Math.abs(e.clientX - d.x) > 12 || Math.abs(e.clientY - d.y) > 12 || Date.now() - d.t > 900) return;
            last = d;
            const x = e.clientX, y = e.clientY;
            setTimeout(() => {
                if (d.clicked) return;
                let tg = document.elementFromPoint(x, y);
                if (!tg || !d.root.isConnected || !d.root.contains(tg)) return;
                if (tg.closest('input, select, textarea, label, option') || own(tg)) return;
                tg = tg.closest('button, a, [role="button"], summary') || tg;
                skipUntil = Date.now() + 1500; skipRoot = d.root;
                try { if (typeof tg.click === 'function') tg.click(); else tg.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } catch (_) {   }
            }, 0);
        }, true);
        document.addEventListener('click', e => {
            if (!e.isTrusted) return;
            if (last && last.root.contains(e.target)) last.clicked = true;
            if (Date.now() < skipUntil && skipRoot && skipRoot.contains(e.target)) { skipUntil = 0; skipRoot = null; e.preventDefault(); e.stopImmediatePropagation(); }
        }, true);
    }
    function tileGo() {
        document.addEventListener('click', e => {
            const t = e.target, a = t && t.closest && t.closest('#hbs-panel .hbs-wgrid a[data-href]'); if (!a) return;
            if (t.closest('.hbc-tact') && !t.closest('.hbc-tatk2')) return;
            if (e.defaultPrevented) return;
            e.preventDefault(); const u = a.getAttribute('data-href'), w = window.open(u, '_blank'); if (w) { try { w.opener = null; } catch (er) {   } } else location.href = u;
        });
    }
    function init() {
        if (document.getElementById('hbs-panel')) return;
    try { if (window.top !== window.self) return; } catch (e) { return; }
        suiteTaps();
        tileGo();
        try { const mt = document.createElement('meta'); mt.name = 'hb-script'; mt.content = 'Heart Breakers Suite'; mt.dataset.version = VERSION;
              (document.head || document.documentElement).appendChild(mt); } catch (e) {   }
        injectStyles();
        buildPanel();
        bindBody();
        buildLauncher();
        try { if (num(store.get(K.dockOn, 0)) === 1) dockStart(); } catch (e) { document.documentElement.classList.remove('hbs-dock-run'); console.warn(LOG, 'dock:', e.message); }
        setCollapsed(store.get(K.collapsed, true) !== false);
        window.addEventListener('resize', () => { clampPanel(); clampLauncher(); });
        let slotTimer = null;
        new MutationObserver(() => {
            if (launcherDragged() || slotTimer) return;
            slotTimer = setTimeout(() => { slotTimer = null; placeLauncherAuto(); }, 200);
        }).observe(document.body, { childList: true });
        setTimeout(() => shareTick(), 5000);
        (async () => {
            if (!keyOk()) return;
            const mc = store.get(K.meC, null);
            if (!me && mc && mc.me && num(mc.exp) > Date.now() + 60000) setMe(mc.me);
            if (store.get(K.cwq, false)) cw.queued = true;
            applyUi();
            try { if (!me) setMe((await hub('whoami')).me); } catch (e) { return; }
            refreshBadges(true); checkUpdate();
            if (modOn('chain')) cwWatch();
            callsStart();
            if (modOn('ocpage') && /factions\.php/.test(location.href)) ocPageWatch();
            if (/profiles\.php/i.test(location.href)) profBtnWatch();
            if (me.leader) loanPageWatch();
            if (me.leader) { names().catch(() => {}); rsPassWatch(); }
        })();
        console.log(LOG, 'loaded', VERSION, typeof PDA_httpPost === 'function' ? '(TornPDA)' : '(desktop)');
    }

    if (document.body) init();
    else document.addEventListener('DOMContentLoaded', init);
})();
