import { DIV, START } from '../../core/data.js';
import { classicTb } from '../../core/season.js';
import { SV, oldSave } from '../../core/save.js';
import { S } from '../../core/state.js';
import { xi } from '../../core/team.js';
import { money } from '../../core/util.js';
import { esc, stars } from '../dom.js';

export const POSTER = `<svg class="pst" viewBox="0 0 800 380" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A floodlit football ground at night, seen from the dugout"><defs><linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060a1c"/><stop offset="1" stop-color="#1f3478"/></linearGradient><radialGradient id="g-glow"><stop offset="0" stop-color="#fffbe2" stop-opacity=".95"/><stop offset=".22" stop-color="#fff2a8" stop-opacity=".42"/><stop offset="1" stop-color="#fff2a8" stop-opacity="0"/></radialGradient><linearGradient id="g-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8a3a"/><stop offset="1" stop-color="#17521f"/></linearGradient><pattern id="g-crowd" width="9" height="7" patternUnits="userSpaceOnUse"><rect width="9" height="7" fill="#141a33"/><circle cx="2.5" cy="3.5" r="1.6" fill="#38447a"/><circle cx="7" cy="2.5" r="1.4" fill="#6a4558"/></pattern><linearGradient id="g-perspex" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fc3ff" stop-opacity=".28"/><stop offset="1" stop-color="#9fc3ff" stop-opacity=".05"/></linearGradient></defs>
<rect width="800" height="380" fill="url(#g-sky)"/>
<g fill="#0b0f22"><path d="M84 44h12l14 196h-40z"/><path d="M704 44h12l14 196h-40z"/></g>
<g fill="#20263f"><rect x="58" y="18" width="64" height="30" rx="2"/><rect x="678" y="18" width="64" height="30" rx="2"/></g>
<g fill="#fff6c4">${[0, 1, 2, 3].map(i => [0, 1].map(j => `<rect x="${63 + i * 15}" y="${22 + j * 12}" width="10" height="8"/><rect x="${683 + i * 15}" y="${22 + j * 12}" width="10" height="8"/>`).join('')).join('')}</g>
<circle cx="90" cy="33" r="170" fill="url(#g-glow)"/><circle cx="710" cy="33" r="170" fill="url(#g-glow)"/>
<path d="M-10 128 L810 128 L810 146 L-10 146Z" fill="#0d1226"/><path d="M-10 146 L810 146 L810 230 L-10 230Z" fill="url(#g-crowd)"/>
<rect x="300" y="131" width="200" height="12" fill="#c9261e"/><text x="400" y="141" text-anchor="middle" font-family="Arimo,Arial,sans-serif" font-weight="700" font-size="10" fill="#fff">DUGOUT 97/98</text>
<g>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${i * 100}" y="228" width="100" height="12" fill="${['#f4f4f2', '#1d40bf', '#f6da4f', '#c9261e'][i % 4]}"/>`).join('')}</g>
<path d="M0 240H800V380H0Z" fill="url(#g-grass)"/>
<g fill="#ffffff" opacity=".07"><path d="M0 252H800V268H0Z"/><path d="M0 286H800V308H0Z"/><path d="M0 332H800V362H0Z"/></g>
<g fill="none" stroke="#e9f5ea" stroke-opacity=".75" stroke-width="2"><path d="M0 247H800"/><path d="M400 247V380"/><ellipse cx="400" cy="300" rx="130" ry="36"/></g>
<g><ellipse cx="455" cy="291" rx="9" ry="2.5" fill="#000" opacity=".3"/><g transform="translate(455 290)"><rect x="-3.5" y="-15" width="7" height="10" fill="#c9261e"/><rect x="-3.5" y="-5" width="3" height="6" fill="#f4f4f2"/><rect x=".5" y="-5" width="3" height="6" fill="#f4f4f2"/><circle cy="-18.5" r="3.2" fill="#d9a77d"/></g>
<ellipse cx="520" cy="276" rx="8" ry="2.2" fill="#000" opacity=".3"/><g transform="translate(520 275) scale(.85)"><rect x="-3.5" y="-15" width="7" height="10" fill="#1d40bf"/><rect x="-3.5" y="-5" width="3" height="6" fill="#f4f4f2"/><rect x=".5" y="-5" width="3" height="6" fill="#f4f4f2"/><circle cy="-18.5" r="3.2" fill="#8a5a3c"/></g>
<ellipse cx="610" cy="318" rx="10" ry="2.8" fill="#000" opacity=".3"/><g transform="translate(610 317) scale(1.15)"><rect x="-3.5" y="-15" width="7" height="10" fill="#c9261e"/><rect x="-3.5" y="-5" width="3" height="6" fill="#f4f4f2"/><rect x=".5" y="-5" width="3" height="6" fill="#f4f4f2"/><circle cy="-18.5" r="3.2" fill="#e2b48e"/></g>
<circle cx="476" cy="289" r="3" fill="#fff"/></g>
<path d="M-20 392 L-20 300 Q110 236 290 292 L290 392Z" fill="#0a0d1b"/><path d="M-20 300 Q110 236 290 292 L290 306 Q110 252 -20 314Z" fill="url(#g-perspex)" stroke="#c8d8ff" stroke-opacity=".35"/>
<rect x="10" y="338" width="250" height="8" fill="#1d40bf"/><g fill="#141933"><circle cx="70" cy="324" r="11"/><path d="M54 338q16-22 32 0z"/><circle cx="150" cy="320" r="11"/><path d="M134 338q16-24 32 0z"/></g></svg>`;
export function vNew() {
  const low = DIV.length - 1,
    cands = S.cl
      .filter(c => c.d === low)
      .sort((a, b) => a.rep - b.rep)
      .slice(0, START.classic.n),
    td = S.ui.ngd ?? 0,
    all = S.cl.filter(c => c.d === td).sort((a, b) => b.rep - a.rep);
  return `<section class="hero">${POSTER}<div class="ht"><h1>Dugout 97/98</h1><p>Take over a club and build it into something. A fictional league with real 90s rules: Bosman frees, no transfer windows and a board watching every penny.</p></div></section>
<section class="pad ng"><label for="mg">Your name</label><input id="mg" maxlength="24" autocomplete="off" placeholder="The Gaffer"><p class="mut small">Leave it blank to be The Gaffer. You can change it later on the Game screen.</p><p class="row">Carrying on a career? <button class="bt" data-a="upl">Load a save file</button></p><input type="file" id="upf" accept=".json,application/json" hidden><p id="upr" class="resp" aria-live="polite"></p><h2>Classic start: a small club</h2><p class="mut">The ${START.classic.n} smallest clubs in ${DIV[low]}, the lowest of the three divisions. All of them are expected to struggle.</p>${oldSave() ? '<p class="note">Version 0.2 adds the full attribute set, so careers from version 0.1 start afresh.</p>' : ''}<div class="cards">${cands.map(c => `<button class="card" data-a="startc" data-m="classic" data-id="${c.id}"><span class="kit" style="--k1:${c.kit[0]};--k2:${c.kit[1]}"></span><b>${esc(c.nm)}</b><span>Ground capacity ${c.cap.toLocaleString('en-GB')}</span><span>Transfer budget ${money(classicTb(c))}</span><span>Squad rating ${xi(c.id).str.toFixed(1)}</span></button>`).join('')}</div>
<h2>Or take over any club</h2><p class="mut">Every club in the three divisions, on its own budget. A bigger club has more money, a stronger squad and a board expecting more.</p><div class="row" role="group" aria-label="Division">${DIV.map((n, d) => `<button class="bt${d === td ? ' on' : ''}" data-a="ngd" data-d="${d}" aria-pressed="${d === td}">${n}</button>`).join('')}</div><div class="scroll"><table class="pick"><thead><tr><th>Club</th><th>Reputation</th><th class="n">Budget</th><th class="n">Ground</th><th class="n">Squad</th></tr></thead><tbody>${all.map(c => `<tr><td><button class="lk" data-a="startc" data-m="club" data-id="${c.id}"><span class="kit sm" style="--k1:${c.kit[0]};--k2:${c.kit[1]}"></span>${esc(c.nm)}</button></td><td>${stars(5 + c.rep * 0.75)}</td><td class="n">${money(c.tb)}</td><td class="n">${c.cap.toLocaleString('en-GB')}</td><td class="n">${xi(c.id).str.toFixed(1)}</td></tr>`).join('')}</tbody></table></div><p class="mut small">All clubs and players are fictional and randomly generated. Any resemblance to real people is coincidental.</p></section>`;
}
export function vOver() {
  return `<section class="hero sk">${POSTER}<div class="ht"><h1>Sacked</h1><p>${esc(S.overT || '')}</p></div></section><div class="pad"><div class="row"><button class="bt go" data-a="newgame">Start a new career</button></div></div>`;
}
// A real date (the copy you downloaded), not a game date: Mon 21 Dec.
const dayOf = t =>
  new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
// What the browser says about keeping this site's data (app.js asks it once).
const store = () =>
  SV.kept === true
    ? "This browser has agreed to keep the game's data."
    : SV.kept === false
      ? "This browser may clear the game's data if the site goes unused for a while, so keep a copy."
      : '';
export function vGame() {
  return `<h2 class="hb">Game</h2><div class="pad"><form id="f-mgr"><label for="mgn">Your name</label><input id="mgn" maxlength="24" autocomplete="off" value="${esc(S.mgr || '')}"><div class="row"><button class="bt" type="submit">Change name</button></div><p id="mgr-r" class="resp" aria-live="polite"></p></form><p>Match day screen before each of your matches: ${['On', 'Off'].map((l, i) => `<button class="bt${!!S.pmo === !!i ? ' on' : ''}" data-a="pmo" data-o="${i}" aria-pressed="${!!S.pmo === !!i}">${l}</button>`).join(' ')}</p><p class="small mut hlp">It shows your next opponent and lets you change the team before kick-off. Off: Continue plays the week straight away.</p><p>Help text on screens: ${['On', 'Off'].map((l, i) => `<button class="bt${!!S.nhl === !!i ? ' on' : ''}" data-a="nhl" data-o="${i}" aria-pressed="${!!S.nhl === !!i}">${l}</button>`).join(' ')}</p><p class="small mut">The explanations of how things work under each screen's controls. Off once you know your way round.</p><h3>Save files</h3><p class="small">${S.dk && S.dk.t ? `Last copy downloaded: <b class="v">${dayOf(S.dk.t)}</b>.` : '<b>No copy of this career has been downloaded yet.</b>'} ${store()}</p><p class="hlp">The game saves itself in this browser after every action, but a browser keeps only one career. Download a save file to keep a copy, to play two careers on one computer, or to move to another device, then load it here.</p><div class="row"><button class="bt go" data-a="dl">Download save file</button><button class="bt" data-a="upl">Load a save file</button></div><input type="file" id="upf" accept=".json,application/json" hidden><p class="resp dlr" aria-live="polite"></p><p id="upr" class="resp" aria-live="polite"></p><h3>Save code</h3><p class="small mut hlp">The same career as text, to copy and paste instead of a file.</p><div class="row"><button class="bt" data-a="copy">Copy save code</button></div><p id="cpr" class="resp" aria-live="polite"></p><label for="imp">Paste a save code</label><textarea id="imp" spellcheck="false"></textarea><div class="row"><button class="bt" data-a="imp">Load this save</button><button class="bt" data-a="newq">Start a new career</button></div><p id="ipr" class="resp" aria-live="polite"></p><p class="small mut">Version 0.5. All clubs and players are fictional and randomly generated; any resemblance to real people is coincidental. Not affiliated with any real game or league.</p></div>`;
}
