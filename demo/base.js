// Shared by the five case pages: language, links back to the shelf, live ads, films that play only while seen.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = new URLSearchParams(location.search).has('still'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// English is the page; Italian sits beside each text: data-it for the words, data-it-<attribute> for alt, aria-label, src, poster…
if (IT) for (const e of $$('*')) for (const a of [...e.attributes]) if (a.name === 'data-it') e.innerHTML = a.value; else if (a.name.startsWith('data-it-')) e.setAttribute(a.name.slice(8), a.value);
document.documentElement.classList.remove('wait');
$$('[data-src]').forEach(e => { e.src = e.dataset.src; });   // media with words: chosen after the language, so only one version is fetched
const work = document.body.dataset.work, back = `/?work=${work}#selected-work`;
if (work) try { sessionStorage.setItem('nlab-work', work); } catch { /* nothing to remember */ }
$$('[data-back]').forEach(a => { a.href = back; });
{ const b = document.createElement('button'), s = `<span${IT ? '' : ' class="on"'}>EN</span><i aria-hidden="true">/</i><span${IT ? ' class="on"' : ''}>IT</span>`;
  Object.assign(b, { type: 'button', className: 'lg', innerHTML: s, lang: IT ? 'en' : 'it' }); b.dataset.lang = IT ? 'it' : 'en'; b.setAttribute('aria-label', IT ? 'EN IT: switch to English' : 'EN IT: passa all’italiano');
  b.onclick = () => { const l = IT ? 'en' : 'it'; try { localStorage.setItem('nlab-lang', l); sessionStorage.setItem('nlab-y', String(scrollY / document.documentElement.scrollHeight)); } catch { /* starts from the top */ }
    const u = new URL(location.href); if (IT) u.searchParams.delete('lang'); else u.searchParams.set('lang', 'it'); u.hash = ''; history.replaceState(history.state, '', u); location.reload(); };
  $('.bar span').prepend(b); }
{ let y = null; try { y = sessionStorage.getItem('nlab-y'); sessionStorage.removeItem('nlab-y'); } catch { /* none */ }
  if (y !== null) requestAnimationFrame(() => scrollTo({ top: +y * document.documentElement.scrollHeight, behavior: 'instant' })); }

// Real exported ads: one iframe each, scaled to its slot, in the page's language, driven by the clock of its group. They run only while on screen.
const clocks = {}, FIX = { zesta: 2300 };
const seen = new IntersectionObserver(es => es.forEach(e => { e.target.live = e.isIntersecting; if (e.isIntersecting && !e.target.firstElementChild) mount(e.target); }), { rootMargin: '300px' });
$$('[data-ad]').forEach(el => { const [w, h] = el.dataset.ad.split('/')[1].split('x').map(Number); el.classList.add('ad'); if (!el.dataset.fill) el.style.aspectRatio = `${w}/${h}`; seen.observe(el); });
function mount(el) {
  const [c, s] = el.dataset.ad.split('/'), [w, h] = s.split('x').map(Number), f = document.createElement('iframe'), g = el.dataset.g || c;
  Object.assign(f, { src: `/cases/ads/${c}/${s}/${IT ? 'index' : 'en'}.html`, width: w, height: h, tabIndex: -1, title: T(`${c[0].toUpperCase() + c.slice(1)} banner, ${w} by ${h}`, `Banner ${c[0].toUpperCase() + c.slice(1)}, ${w} per ${h}`) }); el.append(f);
  new ResizeObserver(() => { f.style.transform = `scale(${el.clientWidth / w},${el.dataset.fill ? el.clientHeight / h : el.clientWidth / w})`; }).observe(el);
  f.onload = () => { const d = f.contentDocument, st = d.createElement('style'); st.textContent = '#replay{display:none!important}'; d.head.append(st);
    const a = d.getAnimations(), k = clocks[g] ??= { t: 0, len: FIX[g] ?? 0, el: [] }; a.forEach(x => x.pause()); k.el.push([el, a]);
    if (!FIX[g]) k.len = Math.min(9000, Math.max(k.len, ...a.map(x => x.effect.getComputedTiming().endTime).filter(isFinite)));
    $$(`[data-scrub=${g}]`).forEach(r => { r.max = k.len; }); at(g, still || calm ? k.len : k.t); };
}
function at(g, ms) { const k = clocks[g]; if (!k) return; k.t = ms; k.el.forEach(([el, a]) => { if (el.live !== false) a.forEach(x => { x.currentTime = ms; }); }); $$(`[data-scrub=${g}]`).forEach(r => { r.value = Math.min(ms, k.len); }); }
{ const held = {}; $$('[data-scrub]').forEach(r => { r.oninput = () => { held[r.dataset.scrub] = 1; at(r.dataset.scrub, +r.value); }; });
  let last = performance.now(); if (!still && !calm && $('[data-ad]')) requestAnimationFrame(function go(n) { const dt = Math.min(50, n - last); last = n; for (const g in clocks) if (!held[g] && clocks[g].el.some(([e]) => e.live)) at(g, (clocks[g].t + dt) % (clocks[g].len + 2600)); requestAnimationFrame(go); }); }

const io = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => { if (isIntersecting && !still && !calm) v.play().catch(() => {}); else v.pause(); }), { threshold: 0.2 });
$$('video[data-auto]').forEach(v => { v.muted = v.loop = v.playsInline = true; v.preload = 'metadata'; io.observe(v); });
