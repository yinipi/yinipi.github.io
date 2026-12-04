/* Portfolio — Jospen Ngalamou Yinipi
   Scripts communs à l'accueil et aux pages projet. */

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.addEventListener('DOMContentLoaded', () => {
  initMobileMenu();
  initBackToTop();
  initProgressBar();
  initScrollspy();
  initProjectFilter();
  initThumbs();
  initContactForm();
  initHexDecrypt();
  initPcbRouter();
  initGlobe();
  initWatchdog();
  initTimelineTrace();
  initFileProtocolNotice();
});

/* ---------- Menu mobile ---------- */
function initMobileMenu() {
  const toggle = document.querySelector('.menu-toggle');
  const panel = document.querySelector('.mobile-menu');
  if (!toggle || !panel) return;
  const setOpen = (open) => {
    panel.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  };
  toggle.addEventListener('click', () => setOpen(!panel.classList.contains('open')));
  panel.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
}

/* ---------- Retour en haut ---------- */
function initBackToTop() {
  const btn = document.querySelector('.back-to-top');
  if (!btn) return;
  window.addEventListener('scroll', () => btn.classList.toggle('visible', window.scrollY > 600), { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }));
}

/* ---------- Barre de progression de lecture ---------- */
function initProgressBar() {
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
  };
  window.addEventListener('scroll', update, { passive: true });
  update();
}

/* ---------- Lien de navigation actif ---------- */
function initScrollspy() {
  const links = document.querySelectorAll('nav.links a[href^="#"]');
  if (!links.length) return;
  const map = new Map();
  links.forEach((a) => {
    const el = document.getElementById(a.getAttribute('href').slice(1));
    if (el) map.set(el, a);
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((l) => l.classList.remove('active'));
      const a = map.get(entry.target);
      if (a) a.classList.add('active');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, el) => io.observe(el));
}

/* ---------- Filtre des projets ---------- */
function initProjectFilter() {
  const btns = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('a.ic-card[data-cat]');
  if (!btns.length || !cards.length) return;
  btns.forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.filter;
    btns.forEach((x) => {
      const on = x === b;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', String(on));
    });
    cards.forEach((c) => {
      const show = f === 'all' || c.dataset.cat.split(' ').includes(f);
      c.classList.toggle('is-hidden', !show);
    });
  }));
}

/* ---------- Vignettes : repli propre si un média manque ---------- */
function initThumbs() {
  document.querySelectorAll('.thumb img, .thumb video').forEach((m) => {
    const fail = () => m.closest('.thumb').classList.add('broken');
    m.addEventListener('error', fail);
    if (m.tagName === 'IMG' && m.complete && m.naturalWidth === 0 && m.getAttribute('src')) fail();
  });
}

/* ---------- Formulaire de contact (Formspree, AJAX) ---------- */
function initContactForm() {
  const form = document.querySelector('.contact-form');
  if (!form) return;
  let status = form.querySelector('.form-status');
  if (!status) {
    status = document.createElement('p');
    status.className = 'form-status';
    form.appendChild(status);
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Envoi en cours…';
    status.textContent = '';
    status.className = 'form-status';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(String(res.status));
      status.textContent = 'Message envoyé. Je vous réponds sous 48 h.';
      status.classList.add('success');
      form.reset();
    } catch (err) {
      status.textContent = "Le message n'est pas parti. Vérifiez votre connexion ou écrivez directement à l'adresse e-mail indiquée.";
      status.classList.add('error');
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });
}

/* ---------- Titres « décryptés » à leur apparition ---------- */
function initHexDecrypt() {
  const titles = document.querySelectorAll('h2.sec-title');
  if (!titles.length || REDUCED) return;
  const chars = '0123456789ABCDEF';
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const el = entry.target;
      if (!entry.isIntersecting || el.dataset.decrypted) return;
      el.dataset.decrypted = '1';
      const text = el.textContent;
      el.setAttribute('aria-label', text);
      // On fige la largeur pour éviter que la mise en page tressaute
      el.style.minWidth = el.getBoundingClientRect().width + 'px';
      let i = 0;
      const timer = setInterval(() => {
        el.textContent = text.split('').map((c, k) => (k < i || c === ' ') ? c : chars[(Math.random() * chars.length) | 0]).join('');
        if (i >= text.length) { clearInterval(timer); el.textContent = text; el.style.minWidth = ''; }
        i += 0.5;
      }, 28);
    });
  }, { threshold: 0.6 });
  titles.forEach((t) => io.observe(t));
}

/* ---------- Auto-routeur PCB en arrière-plan (accueil, grand écran) ---------- */
function initPcbRouter() {
  const canvas = document.getElementById('pcb-canvas');
  if (!canvas || REDUCED || window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900) return;
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, visible = !document.hidden;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  const resize = () => { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; };
  window.addEventListener('resize', resize);
  resize();

  const color = '#c98a4b';
  class Trace {
    constructor() { this.reset(); }
    reset() {
      const edge = (Math.random() * 4) | 0;
      this.x = edge === 0 ? 0 : edge === 1 ? w : Math.random() * w;
      this.y = edge === 2 ? 0 : edge === 3 ? h : Math.random() * h;
      this.pts = [{ x: this.x, y: this.y }];
      this.len = 0;
      this.max = 160 + Math.random() * 260;
      this.dir = (Math.random() * 8) | 0;
      this.dead = false;
      this.via = 0;
      this.fade = 1;
    }
    step() {
      if (this.dead) return;
      if (Math.random() < 0.06) this.dir = (this.dir + (Math.random() < 0.5 ? 1 : 7)) % 8; // virages à 45°
      const a = (this.dir * Math.PI) / 4;
      this.x += Math.cos(a) * 3; this.y += Math.sin(a) * 3;
      this.len += 3;
      this.pts.push({ x: this.x, y: this.y });
      if (this.len > this.max || this.x < 0 || this.x > w || this.y < 0 || this.y > h) this.dead = true;
    }
    draw() {
      if (this.pts.length < 2) return;
      ctx.globalAlpha = 0.32 * this.fade;
      ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.pts[0].x, this.pts[0].y);
      for (let i = 1; i < this.pts.length; i++) ctx.lineTo(this.pts[i].x, this.pts[i].y);
      ctx.stroke();
      if (this.dead) {
        if (this.via < 3.5) this.via += 0.35;
        ctx.beginPath(); ctx.arc(this.x, this.y, this.via, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill();
        this.fade -= 0.004;
        if (this.fade <= 0) this.reset();
      }
    }
  }
  const traces = [];
  for (let i = 0; i < 5; i++) setTimeout(() => traces.push(new Trace()), i * 1400);
  // Le routeur ne travaille que lorsque le haut de page est visible, à 30 images/s
  const hero = document.querySelector('.hero');
  let heroOn = true, running = false, last = 0;
  const loop = (now) => {
    if (!visible || !heroOn) { running = false; return; }
    requestAnimationFrame(loop);
    if (now - last < 33) return;
    last = now;
    ctx.clearRect(0, 0, w, h);
    traces.forEach((t) => { t.step(); t.draw(); });
    ctx.globalAlpha = 1;
  };
  const start = () => { if (!running && visible && heroOn) { running = true; requestAnimationFrame(loop); } };
  document.addEventListener('visibilitychange', start);
  if (hero) new IntersectionObserver((e) => { heroOn = e[e.length - 1].isIntersecting; canvas.style.opacity = heroOn ? '' : '0'; start(); }).observe(hero);
  start();
}

/* ---------- Globe filaire : Douala → Lille ---------- */
function initGlobe() {
  const canvas = document.getElementById('globe-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let size = 0, R = 0, cx = 0, cy = 0;
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = rect.width || 320;
    canvas.width = size * dpr; canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = size * 0.42; cx = size / 2; cy = size / 2;
  };
  resize();
  window.addEventListener('resize', resize);

  const cities = [
    { lat: 4.05, lon: 9.70, color: '#f2a65a' },   // Douala
    { lat: 50.63, lon: 3.06, color: '#e6b36e' },  // Lille
  ];
  const project = (lat, lon, rot) => {
    const phi = (lat * Math.PI) / 180, lam = ((lon + rot) * Math.PI) / 180;
    const x = Math.cos(phi) * Math.sin(lam), y = Math.sin(phi), z = Math.cos(phi) * Math.cos(lam);
    return { sx: cx + x * R, sy: cy - y * R, z };
  };

  function draw(rot, t) {
    ctx.clearRect(0, 0, size, size);
    const g = ctx.createRadialGradient(cx - R * .35, cy - R * .35, R * .1, cx, cy, R);
    g.addColorStop(0, 'rgba(236,231,218,.09)'); g.addColorStop(1, 'rgba(236,231,218,0)');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(236,231,218,.24)'; ctx.lineWidth = 1; ctx.stroke();

    ctx.strokeStyle = 'rgba(236,231,218,.11)';
    for (let i = 0; i < 6; i++) {
      const rx = Math.abs(Math.sin(((i * 30 + rot) * Math.PI) / 180)) * R;
      if (rx < 1) continue;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, R, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const phi = (lat * Math.PI) / 180, ry = Math.sin(phi) * R, rw = Math.cos(phi) * R;
      ctx.beginPath(); ctx.moveTo(cx - rw, cy - ry); ctx.lineTo(cx + rw, cy - ry); ctx.stroke();
    }

    const [a, b] = cities.map((c) => ({ ...c, ...project(c.lat, c.lon, rot) }));
    if (a.z > 0 && b.z > 0) {
      const mx = (a.sx + b.sx) / 2 + R * 0.22, my = (a.sy + b.sy) / 2;
      const op = Math.min(a.z, b.z);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.quadraticCurveTo(mx, my, b.sx, b.sy);
      ctx.strokeStyle = `rgba(230,179,110,${(op * .85).toFixed(2)})`; ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([]);
      // un paquet voyage le long de la liaison
      const k = (t / 2600) % 1, u = 1 - k;
      const px = u * u * a.sx + 2 * u * k * mx + k * k * b.sx, py = u * u * a.sy + 2 * u * k * my + k * k * b.sy;
      ctx.beginPath(); ctx.arc(px, py, 2.4, 0, Math.PI * 2); ctx.fillStyle = `rgba(236,231,218,${op.toFixed(2)})`; ctx.fill();
    }
    [a, b].forEach((p) => {
      if (p.z < -0.1) return;
      const al = Math.max(.15, Math.min(1, p.z + .5));
      ctx.globalAlpha = al;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, 4, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill();
      ctx.globalAlpha = al * .45;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, 8, 0, Math.PI * 2); ctx.strokeStyle = p.color; ctx.stroke();
      ctx.globalAlpha = 1;
    });
  }

  if (REDUCED) { draw(-6, 1300); return; }
  draw(-6, 1300);
  let visible = !document.hidden, onScreen = false, running = false;
  const frame = (t) => {
    if (!visible || !onScreen) { running = false; return; }
    // balancement lent autour de l'axe Afrique–Europe, sans saut
    draw(-6 + 50 * Math.sin(t / 9000), t);
    requestAnimationFrame(frame);
  };
  const start = () => { if (!running && visible && onScreen) { running = true; requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; start(); });
  new IntersectionObserver((e) => { onScreen = e[e.length - 1].isIntersecting; start(); }).observe(canvas);
}

/* ---------- Easter egg : watchdog / kernel panic ---------- */
function initWatchdog() {
  const btn = document.getElementById('wdt-trigger');
  const screen = document.getElementById('kernel-panic');
  const action = document.getElementById('panic-action');
  if (!btn || !screen) return;
  btn.addEventListener('click', () => {
    screen.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => { action.textContent = '[ Watchdog timer expired. Hardware reset… ]'; action.style.color = '#6cc6ee'; }, 2500);
    setTimeout(() => { action.textContent = '[ Rebooting… ]'; action.style.color = '#7fd3a1'; }, 4000);
    setTimeout(() => window.location.reload(), 5000);
  });
}

/* ---------- Frise du parcours : la piste de cuivre se trace au fil de la lecture ---------- */
function initTimelineTrace() {
  const tl = document.querySelector('.timeline');
  if (!tl) return;
  const items = [...tl.querySelectorAll('.tl-item')];
  if (REDUCED) { tl.style.setProperty('--trace', 1); items.forEach((i) => i.classList.add('lit')); return; }
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight, r = tl.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (vh * 0.62 - r.top) / r.height));
    tl.style.setProperty('--trace', p.toFixed(4));
    items.forEach((it) => it.classList.toggle('lit', it.getBoundingClientRect().top + 34 < vh * 0.62));
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener('resize', update);
  update();
}

/* ---------- Ouverture en fichier local : la 3D ne peut pas se charger, on le dit clairement ---------- */
function initFileProtocolNotice() {
  if (location.protocol !== 'file:') return;
  document.querySelectorAll('[data-pcb-scene], [data-pcb-viewer]').forEach((el) => {
    el.classList.add('no-webgl');
    const s = el.querySelector('.pv-status');
    if (s) { s.hidden = false; s.textContent = "La 3D ne peut pas s'afficher quand la page est ouverte comme un fichier local (adresse en file://). Ouvrez le site en ligne, ou lancez un petit serveur dans le dossier du site : python3 -m http.server, puis http://localhost:8000."; }
  });
}
