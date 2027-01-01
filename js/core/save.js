import { SIDEP } from './data.js';
import { startFin, startKit } from './finance.js';
import { byId, fwdSide, me, msg, scoutW, secondPos, staffW } from './model.js';
import { clearKC } from './team.js';
import { SM, fillPost, initScouts, initStaff, market } from './staff.js';
import { money, now, wkDate } from './util.js';
import { S } from './state.js';
import { inGame, initSpells, sackMe } from './jobs.js';
import { endY, genMgrs, mgOf, mgW, oldRep, repWord } from './manager.js';

export const KEY = 'dugout9798.save.v2',
  OLDKEY = 'dugout9798.save.v1';
// Why the last save failed ('' = it worked; 'full' = the browser's storage is full; 'off' = the
// browser won't store anything, as in some private windows), and the game date of the last one
// that worked. The screens warn while it fails: never lose a career silently.
export const SV = { err: '', at: 0 };
export function save() {
  if (!S || !inGame()) return true;
  // Stopped at half-time (season.js advance): the saved career stays at the start of the week.
  if (S.htp) return true;
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    SV.err = '';
    SV.at = now();
    return true;
  } catch (e) {
    SV.err = e && (e.name === 'QuotaExceededError' || e.code === 22) ? 'full' : 'off';
    return false;
  }
}
export function oldSave() {
  try {
    return !!localStorage.getItem(OLDKEY);
  } catch (e) {
    return false;
  }
}
export function migrate() {
  if (!inGame()) return;
  delete S.htp; // a career is never loaded mid-match
  // Inbox tabs moved: rises and scouting to Club, the season review and welcome to News.
  for (const m of S.msg || []) {
    if (m.g === 't' && ((m.act && m.act.k === 'rise') || /^Scout(ing)? re/.test(m.t))) m.g = 'c';
    if (m.g === 'c' && /^Season review|^Welcome to the |^The \d{4}\/\d\d season/.test(m.t)) m.g = 'n';
  }
  // Hidden gems used to carry g, how far the world under-rated them; that is now reputation.
  for (const p of S.pl)
    if (p.g) {
      p.pr = p.r - p.g;
      delete p.g;
    }
  // Every player carries his reputation now; before, a missing one meant his true ability.
  for (const p of S.pl) if (p.pr == null) p.pr = p.r;
  // Managers (manager.js) are new: every club's, a pool out of work, and your reputation from
  // your record so far. Before anything below can open a vacancy.
  if (!S.mg) {
    genMgrs();
    const m0 = mgOf(S.hc);
    if (m0) m0.c = -1;
    oldRep();
    msg(
      'New: managers and the job market',
      `Every club now has a manager, and their boards sack them when results go badly. Vacancies are on the Jobs list (Game screen), where you can apply for any job you're considered for, and bigger clubs may approach you. If you're sacked you're out of work, not out of the game: offers come in, or you can apply. Your reputation as a manager: ${repWord(S.mrep)} (${S.mrep.toFixed(1)} out of 20), from the level of club you manage and what you've won.`,
      null,
      'c'
    );
  }
  // Manager contracts (manager.js) are new: yours from now for two seasons at the going rate, and
  // every AI manager's (mgWeek gives them). Earnings count from now.
  if (S.ern == null && S.mg) {
    S.ern = 0;
    if (S.hc >= 0 && !S.over) {
      S.mc = { w: mgW(me(), S.mrep), ce: S.yr + 2 };
      msg(
        'New: manager contracts',
        `You now have a contract: to ${endY(S.mc.ce)} at ${money(S.mc.w)} a week. In its final season the board offer a new one if they are pleased with you; without one you leave in the summer. Sacked, you are paid the rest of it. Your earnings from today are on the Jobs screen.`,
        null,
        'c'
      );
    }
  }
  // A career sacked before you could be out of work (S.over) carries on, out of work.
  if (S.over && S.hc >= 0) sackMe(S.overT || `The board of ${me().nm} have relieved you of your duties.`);
  delete S.overT;
  initSpells();
  // Kit deals are new: every club signs one (finance.js). Commercial income is split at the same
  // time, so the club's money is about as before. Yours: offers in pre-season, else the board
  // sign the fixed fee for the rest of this season.
  if (S.cl.length && !S.cl.some(c => c.kd)) {
    startKit();
    if (S.hc >= 0)
      msg(
        'New: kit deals, merchandise and a commercial manager',
        `Every club now has a kit supplier. ${S.ko ? 'Three offers are waiting on the Finances screen.' : `The board have signed a deal with ${me().kd.nm} for the rest of the season; new offers come in the summer.`}\n\nPart of your commercial income now rises and falls with the club: your best-known players, your league place and cup ties won. The Finances screen shows how it stands. You can also hire a commercial manager on the Staff screen to raise it further.`,
        null,
        'c'
      );
  }
  // Out of work: no club of yours to upgrade (every step below is about your club).
  if (S.hc < 0) return;
  // Careers from before the assistant manager: the post starts vacant, with a full list of
  // candidates (saves upgraded before this fix had none, or one every eight weeks). Once (S.asv).
  if (!S.asv && S.sm) {
    if ((S.sm.as || []).length < SM.n) fillPost('as');
    S.asv = 1;
  }
  if (S.st && !('cm' in S.st)) {
    S.st.cm = null;
    if (S.sm && !(S.sm.cm || []).length) fillPost('cm');
  }
  if (S.st && !('as' in S.st)) {
    S.st.as = null;
    msg(
      'New: assistant manager',
      'You can now hire an assistant manager on the Staff screen. Before each match he reports on the opponent: their danger man, a suggested mentality, and a better idea of their players the better he is. The post is vacant until you hire someone; his wage counts in the wage bill.',
      null,
      'c'
    );
  }
  // History (history.js) is new: it starts from this season; tell an older career once.
  if (S.hc >= 0 && !S.hi && !S.hin) {
    S.hin = 1;
    msg(
      'New: history and awards',
      'Each season is now kept on the History screen (Table, then History): the champions, who went up and down, the cup winners and the awards (player of the season, young player of the season and top scorer in each division). Your club records and your career are there too. Records begin with this season, so the first entry is written when it ends.',
      null,
      'c'
    );
  }
  // Forwards had no side; now wide forward slots want a left or right-sided one.
  const nf = S.pl.filter(p => p.p === 'F' && !p.s);
  for (const p of nf) fwdSide(p);
  if (nf.length && S.hc >= 0)
    msg(
      'New: wide forwards',
      `Forwards now have a side: most play through the middle, some are left or right-sided (FL, FR). Any forward can play striker or centre forward, but 4-3-3's wide forwards and 4-2-4's wingers cost a centre forward ${SIDEP.CW} of his rating out on the flank. Check your shape on the Squad screen.`,
      null,
      'c'
    );
  // Ground work used to be yours (S.gr, S.bld); now it belongs to the club (finance.js).
  if ((S.gr || S.bld) && S.hc >= 0) {
    if (S.gr) me().gr = S.gr;
    if (S.bld) me().bld = S.bld;
  }
  delete S.gr;
  delete S.bld;
  // Careers from before backroom staff: staff of your club's standard, paid out of the running
  // costs as before. The wage bill now includes them, so the wage budget rises by the same.
  if (!S.st) {
    initStaff();
    delete S.sc; // scouts come next, with their own message
    me().wb += staffW();
    msg(
      'New: backroom staff',
      `You now have a coach, a physio and a youth coach, on the Staff screen. Their wages (${money(staffW())} a week) used to be part of the running costs; they now count in your wage bill, and the board have raised your wage budget to match. Better staff help players develop, recover from injury and come through the youth team.`,
      null,
      'c'
    );
  }
  // Careers from before scouts: one scout of your club's standard, watching your own division.
  // His wage counts in the wage bill, and the typical scouting cost left the running costs, so the
  // wage budget rises by the same.
  if (!S.sc) {
    initScouts();
    market();
    me().wb += scoutW();
    msg(
      'New: scouts',
      `You now have a scout, ${S.sc[0].f} ${S.sc[0].l}, on the Staff screen (${money(scoutW())} a week, and the board have raised your wage budget to match). You know your own players fully, your own division's partly, and others little: their skills show as ranges. Scouts narrow them. Send one to watch a division, the free agents or a single player, and he will report in the inbox, with recommendations every four weeks.`,
      null,
      'c'
    );
  }
  // Careers from before sponsorship: every AI club signs a deal and you get three offers.
  // Second positions (POS in data.js): every player gets his at once, the same each time.
  if (!S.xv) {
    S.xv = 1;
    for (const p of S.pl) secondPos(p);
    clearKC();
    msg(
      'New: second positions',
      "Most players can now play a second position, and some two: a right back who can play centre back, say, shown as DR/DC. There they lose a little (0.2), far less than out of position. On the Squad screen an amber ! means a player can do a job where he is, a red one that he's out of position. Wing-backs suit full-backs and wide midfielders alike.",
      null,
      'c'
    );
  }
  if (!S.fv) {
    S.fv = 1;
    startFin();
    msg(
      'New: sponsorship and ground improvements',
      "Every club now has a shirt sponsor. Three offers are waiting for you on the Finances screen; if you haven't chosen by the first league match of a season, the board sign the steady deal. You can also build executive boxes, better catering or a new stand there, paid for in weekly instalments.",
      null,
      'c'
    );
  }
  // Careers from before the cups: they start with next season's draws (null = none this season).
  if (S.cup === undefined) {
    S.cup = null;
    msg(
      'New: cup competitions',
      'From next season there are two cups for every club: the League Cup, settled on the night with extra time and penalties, and the Cup, with replays. Ties are played midweek, each club keeps 45% of the gate and every round won brings prize money. The draws are made at the start of next season.',
      null,
      'c'
    );
  }
  // Careers from before Division Two: it is formed at the next summer (see rollover). d2n: told.
  if (!S.d2n && !S.cl.some(c => c.d === 2)) {
    S.d2n = 1;
    msg(
      'New: Division Two',
      'The league grows to three divisions at the end of this season. Twenty new clubs will form Division Two: the bottom three in Division One drop into it, and its three strongest clubs are elected to Division One. From then on three clubs go up and three come down between each division. Your club, players and money carry on as they are.',
      null,
      'c'
    );
  }
  if (S.hv) return;
  S.hv = 1;
  const pm = t => {
    const m = t.match(/£([\d.,]+)(m|k)?/);
    if (!m) return 0;
    const v = +m[1].replace(/,/g, '');
    return m[2] === 'm' ? v * 1e6 : m[2] === 'k' ? v * 1e3 : v;
  };
  for (const m of S.msg.slice().reverse()) {
    if (!(m.act && m.act.k === 'pl' && / signs$/.test(m.t))) continue;
    const p = byId(m.act.pid);
    if (!p || p.c !== S.hc || (p.h && p.h.length)) continue;
    const fr = m.b.match(/joined from (.+?) for (£[\d.,]+[mk]?)/);
    p.h = [fr ? { d: m.d, f: fr[1], to: me().nm, fee: pm(fr[2]) } : { d: m.d, f: '', to: me().nm, fee: 0 }];
  }
}
export function loadSave() {
  let s = null;
  try {
    const t = localStorage.getItem(KEY);
    if (t) s = JSON.parse(t);
  } catch (e) {}
  if (!(s && s.v === 2 && Array.isArray(s.pl))) return null;
  SV.at = wkDate(s.yr, s.wk);
  return s;
}
export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
}
// A career as a file (the Game screen's Download and Load). readSave checks a file or pasted code
// is a Dugout career (null if not); saveInfo is what it holds; saveName the file's name, from the
// club and the game date, so two careers or two dates never share a name.
export function readSave(t) {
  let s = null;
  try {
    s = JSON.parse(t);
  } catch (e) {
    return null;
  }
  return s && s.v === 2 && Array.isArray(s.pl) && Array.isArray(s.cl) && s.hc >= 0 ? s : null;
}
export function saveInfo(s) {
  const c = s.cl.find(x => x.id === s.hc);
  return { club: c ? c.nm : 'Unknown club', mgr: s.mgr || 'The Gaffer', at: wkDate(s.yr, s.wk) };
}
export function saveName(s) {
  const i = saveInfo(s),
    d = new Date(i.at),
    two = n => String(n).padStart(2, '0'),
    club = i.club
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  return `dugout-${club}-${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}.json`;
}
