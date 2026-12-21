/* MUA-TUM : défilement narratif (scrollytelling) piloté par la position de défilement. */
(function () {
  const body = document.body;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  body.classList.remove('no-anim');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const MT = window.MT = { p: { hero: 0, mani: 0, feat: 0, steps: 0, list: 0 }, mx: 0, my: 0, sceneReady: false };

  /* ---------- chargement ---------- */
  const loader = $('#loader'), bar = $('#loaderBar');
  let barV = 0, hidden = false;
  const setBar = v => { barV = Math.max(barV, v); bar.style.width = (barV * 100) + '%'; };
  setBar(.25);
  const hide = () => {
    if (hidden) return; hidden = true; setBar(1);
    setTimeout(() => { loader.classList.add('out'); body.classList.remove('is-loading'); }, 260);
  };
  window.addEventListener('load', () => {
    setBar(.7);
    const t0 = performance.now();
    (function wait() { if (MT.sceneReady || performance.now() - t0 > 3000) hide(); else requestAnimationFrame(wait); })();
  });
  setTimeout(hide, 5500);

  /* ---------- défilement doux ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) { try { lenis = new window.Lenis({ duration: 1.15, smoothWheel: true }); } catch (e) { lenis = null; } }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'), t = id.length > 1 ? $(id) : null;
    if (!t) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(t, { duration: 1.6 }); else t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }));


  /* ---------- livreur : vraie photo détourée (Pexels, Kindel Media), sac aux couleurs MUA-TUM ---------- */
  const RIDER = (dir) => `<div class="rider-wrap"><span class="rider-shadow"></span>
    <img class="rider-photo rp-right" src="img/livreur-right.webp" alt="" width="382" height="560" decoding="async"${dir === 'left' ? ' hidden' : ''}>
    <img class="rider-photo rp-left" src="img/livreur-left.webp" alt="" width="382" height="560" decoding="async"${dir === 'left' ? '' : ' hidden'}></div>`;
  document.querySelectorAll('[data-rider]').forEach(el => { el.innerHTML = RIDER(el.dataset.rider || 'right'); });


  /* ---------- barre de navigation ---------- */
  const top = $('#top'), menuBtn = $('#menuBtn'), menu = $('#menu');
  const setMenu = open => {
    menu.hidden = !open; body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
  const navLinks = $$('.nav a').map(a => [a, $(a.getAttribute('href'))]);

  /* ---------- éléments ---------- */
  const secs = { hero: $('.s-hero'), mani: $('.s-mani'), feat: $('.s-feat'), steps: $('.s-steps'), route: $('.s-route'), list: $('.s-list') };
  const heroRider = $('#heroRider'), routeRider = $('#routeRider'), roads = $$('.road'), pinA = $('#pinA'), pinB = $('#pinB');
  const etaLabel = $('#etaLabel'), etaTime = $('#etaTime'), etaBar = $('#etaBar'), routeSticky = $('.s-route .sticky');
  let road = null, roadLen = 1;
  const w1 = $('#w1'), w2 = $('#w2'), sideL = $('#sideL'), sideR = $('#sideR'), sheet = $('#sheet'), sheetIn = $('.sheet-in');
  const ghost = $('.ghost');
  const maniText = $('#maniText');
  maniText.innerHTML = maniText.textContent.trim().split(/\s+/).map(w => '<span class="wd">' + w + '</span>').join(' ');
  const words = $$('.wd', maniText), maniIn = $('.mani-in');
  const featHead = $('#featHead'), apps = $$('.app');
  const reveal = $('#reveal'), revealImg = $('#revealImg'), shade = $('#revealShade'), stepsHead = $('#stepsHead'), mark = $('#stepsMark');
  const cards = $$('.card');
  const slides = $$('.slide'), dots = $$('#dots i');
  const endWord = $('#endWord');

  const revealChip = document.getElementById('revealChip');
  const ROT = [-3, 2.5, -1.5, 1.2];

  let vh = innerHeight, geo = {}, last = -1, sheetH0 = 0;
  function measure() {
    vh = innerHeight;
    for (const k in secs) {
      const el = secs[k], r = el.getBoundingClientRect();
      geo[k] = { top: r.top + window.scrollY, len: Math.max(1, el.offsetHeight - vh) };
    }
    sheet.style.height = ''; sheetH0 = sheet.offsetHeight;
    heroRider.style.bottom = (sheetH0 - 8) + 'px';
    road = roads.find(r => getComputedStyle(r).display !== 'none') || roads[0];
    roadLen = road.querySelector('.road-bed').getTotalLength();
    roads.forEach(r => { const t = r.querySelector('.road-trail'), L = r.querySelector('.road-bed').getTotalLength(); t.style.strokeDasharray = L; t.style.strokeDashoffset = L; });
    last = -1;
  }
  measure();
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);

  addEventListener('pointermove', e => {
    MT.mx = (e.clientX / innerWidth) * 2 - 1;
    MT.my = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  function frame(t) {
    if (lenis) lenis.raf(t);
    const y = window.scrollY;
    if (y !== last) { last = y; update(y); }
    requestAnimationFrame(frame);
  }

  function update(y) {
    const P = MT.p, vw = innerWidth, mob = vw < 761;
    for (const k in geo) P[k] = clamp((y - geo[k].top) / geo[k].len, 0, 1);

    top.classList.toggle('is-scrolled', y > 30);
    let curLink = null;
    navLinks.forEach(([a, t]) => { if (t) { const r = t.getBoundingClientRect(); if (r.top <= vh * .5 && r.bottom > vh * .5) curLink = a; } });
    navLinks.forEach(([a]) => a.classList.toggle("on", a === curLink));
    // 1. Accueil : les mots s'écartent, la feuille blanche monte et couvre l'écran
    const eh = ease(seg(P.hero, 0, .7));
    w1.style.transform = `translate3d(${-eh * vw * .45}px,0,0)`;
    w2.style.transform = `translate3d(${eh * vw * .45}px,0,0)`;
    ghost.style.transform = `translate(-50%,-50%) scale(${1 + eh * .25})`;
    const sf = 1 - seg(P.hero, 0, .3);
    sideL.style.opacity = sf; sideR.style.opacity = sf;
    heroRider.style.opacity = 1 - seg(P.hero, .3, .48);
    sheetIn.style.opacity = 1 - seg(P.hero, .35, .75);
    sheet.style.transform = `translate3d(0,${ease(seg(P.hero, .35, 1)) * 100}%,0)`;

    // 2. Promesse : les mots s'allument un à un
    const lit = Math.round(seg(P.mani, 0, .7) * words.length);
    words.forEach((w, i) => w.classList.toggle('on', i < lit));

    // 3. Les deux apps
    featHead.style.opacity = seg(P.feat, .05, .2) * (1 - seg(P.feat, .9, 1));
    featHead.style.transform = `translate3d(0,${(1 - seg(P.feat, .05, .25)) * 40}px,0)`;
    apps.forEach((a, i) => a.classList.toggle('on', P.feat > .28 + i * .08 && P.feat < .95));

    // 4. Étapes : photo révélée par une forme, puis cartes empilées
    const er = ease(seg(P.steps, 0, .3));
    const narrowV = innerWidth < 760;
    const ix = lerp(narrowV ? 8 : 29, 0, er), iy = lerp(narrowV ? 22 : 16, 0, er), rad = lerp(narrowV ? 24 : 32, 0, er);
    const clip = `inset(${iy.toFixed(2)}% ${ix.toFixed(2)}% ${iy.toFixed(2)}% ${ix.toFixed(2)}% round ${rad.toFixed(1)}px)`;
    reveal.style.clipPath = clip; reveal.style.webkitClipPath = clip;
    revealImg.style.transform = `scale(${lerp(1.18, 1, er)})`;
    if (revealChip) { const co = 1 - seg(P.steps, .16, .28); revealChip.style.opacity = co; revealChip.style.transform = `translate3d(0,${(1 - co) * -20}px,0)`; }
    shade.style.opacity = seg(P.steps, .3, .42);
    const hd = seg(P.steps, .3, .4);
    stepsHead.style.opacity = hd; stepsHead.style.transform = `translate3d(0,${(1 - hd) * 30}px,0)`;
    mark.style.opacity = seg(P.steps, .3, .4) * .9;
    const ts = cards.map((c, i) => ease(seg(P.steps, .4 + i * .13, .5 + i * .13)));
    cards.forEach((c, i) => {
      let k = 0; for (let j = i + 1; j < ts.length; j++) k += ts[j];
      const t = ts[i];
      c.style.transform = `translate3d(${-k * 10}px,${(1 - t) * vh * 1.15 - k * 18}px,0) rotate(${lerp(-12, ROT[i], t)}deg) scale(${1 - k * .04})`;
      c.style.filter = k > .5 ? `brightness(${1 - Math.min(k, 3) * .06})` : '';
    });


    // 5. Le trajet : le livreur suit la route au fil du défilement
    if (road) {
      const pr = seg(P.route, .06, .94);
      const bed = road.querySelector('.road-bed');
      const m = road.getScreenCTM(), box = routeSticky.getBoundingClientRect();
      const toScreen = l => { const q = bed.getPointAtLength(l); return new DOMPoint(q.x, q.y).matrixTransform(m); };
      const p0 = toScreen(pr * roadLen), p1 = toScreen(Math.min(roadLen, pr * roadLen + 6)), pb = toScreen(Math.max(0, pr * roadLen - 6));
      const dx = p1.x - pb.x, dy = p1.y - pb.y;
      const flip = dx < 0 ? -1 : 1;
      if (routeRider.dataset.dir !== String(flip)) {
        routeRider.dataset.dir = String(flip);
        routeRider.querySelector('.rp-right').hidden = flip < 0; routeRider.querySelector('.rp-left').hidden = flip > 0;
      }
      const rw = routeRider.offsetWidth, rh = routeRider.offsetHeight;
      routeRider.style.transform = `translate3d(${p0.x - box.left - rw / 2}px,${p0.y - box.top - rh * .97}px,0)`;
      const a0 = toScreen(0), a1 = toScreen(roadLen);
      pinA.style.left = (a0.x - box.left) + 'px'; pinA.style.top = (a0.y - box.top) + 'px';
      pinB.style.left = (a1.x - box.left) + 'px'; pinB.style.top = (a1.y - box.top) + 'px';
      road.querySelector('.road-trail').style.strokeDashoffset = roadLen * (1 - pr);
      const mins = Math.max(1, Math.ceil(15 * (1 - pr)));
      etaLabel.textContent = pr < .06 ? 'Le livreur arrive' : pr < .3 ? 'Colis récupéré' : pr < .75 ? 'En route' : pr < .97 ? 'Presque arrivé' : 'Colis livré';
      etaTime.textContent = pr >= .97 ? 'Remis à la porte' : `Arrivée dans ${mins} min`;
      etaBar.style.width = (pr * 100) + '%';
    }
    // 5. Carrousel 3D : les photos tournent avec le défilement
    const n = slides.length, cur = seg(P.list, .08, .92) * (n - 1);
    const sw = slides[0].offsetWidth;
    slides.forEach((s, i) => {
      const d = i - cur, ad = Math.abs(d);
      const x = d * sw * (mob ? .62 : .78);
      const z = -ad * (mob ? 160 : 220);
      const ry = clamp(-d * 32, -70, 70);
      s.style.transform = `translate3d(calc(-50% + ${x}px),-50%,${z}px) rotateY(${ry}deg)`;
      s.style.opacity = clamp(1.4 - ad * .45, 0, 1);
      s.style.zIndex = 100 - Math.round(ad * 10);
      s.classList.toggle('on', ad < .5);
    });
    const ci = Math.round(cur);
    dots.forEach((d, i) => d.classList.toggle('on', i === ci));

    // 6. Grand mot final
    const r = endWord.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) {
      const q = clamp((vh - r.top) / (vh + r.height), 0, 1);
      endWord.style.transform = `translate3d(0,${(1 - q) * 30}%,0)`;
    }
  }


  /* ---------- apparition douce des blocs au défilement ---------- */
  if ('IntersectionObserver' in window) {
    const groups = ['.s-types .sec-head', '.ty', '.s-faq .sec-head', '.faq details', '.pro-copy > *', '.pro-scene', '.wave', '.foot-top'];
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    groups.forEach(sel => $$(sel).forEach((el, i) => { el.classList.add('rv'); el.style.setProperty('--rd', (i % 6) * .08 + 's'); io.observe(el); }));
  }
  update(window.scrollY);
  requestAnimationFrame(frame);
})();
