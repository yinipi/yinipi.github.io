/* Portfolio — Jospen Ngalamou Yinipi
   Immersion : la carte sous tension.
   Démarrage, bus de cuivre, sonde, cartes vivantes, oscilloscopes, visionneuse photo, console série.
   Tout ce qui bouge seul est coupé ou simplifié si l'on préfère réduire les animations. */
(() => {
  'use strict';
  const D = document, H = D.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const IS_PROJECT = !!D.body.dataset.page;
  const IS_HOME = !IS_PROJECT && !!D.querySelector('.hero');
  const ROOT = IS_PROJECT ? '../' : '';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* idem */ } },
  };
  if (!store.get('pwr-on')) store.set('pwr-on', String(Date.now()));

  H.classList.add('fx');

  const PROJECTS = [
    ['001', 'HaptiPointer Studio', 'télécommande haptique, radio 2,4 GHz, appli Python'],
    ['002', 'ECG portable', 'chaîne d’instrumentation biomédicale, notch 50 Hz'],
    ['003', 'Véhicule à commande gestuelle', 'centrale inertielle, Bluetooth, moteurs'],
    ['004', 'Radar à ultrasons', 'HC-SR04 sur servomoteur, affichage Processing'],
    ['005', 'Space Invaders et manette USB', 'jeu en C (SDL2), manette HID avec LUFA'],
    ['006', 'Déshydrateur alimentaire hybride', 'solaire / secteur, prix GETEC 2025'],
    ['007', 'Générateur de mots croisés', 'backtracking en C'],
    ['008', 'Pico-ordinateur modulaire', 'cinq cartes KiCad sur bus SPI'],
    ['009', 'Détecteur de fumée analogique', 'logique et sirène 800 Hz en AOP'],
    ['010', 'Identité Yini', 'nom, logo animé et charte de ma marque'],
    ['011', 'Braise', 'appli sociale de musculation, avatar 3D (en cours)'],
    ['012', 'Mboasso', 'gestion des associations et des tontines (en cours)'],
  ];

  /* ---------------------------------------------------------------
     1. Démarrage : la carte est flashée puis mise sous tension
     --------------------------------------------------------------- */
  function bootSequence() {
    if (!H.classList.contains('boot')) return;
    const scr = D.createElement('div');
    scr.className = 'boot-screen';
    scr.setAttribute('aria-hidden', 'true');
    scr.innerHTML = '<div class="boot-log"></div><p class="boot-skip">Une touche ou un clic pour passer</p>';
    D.body.appendChild(scr);
    const log = scr.querySelector('.boot-log');
    const timers = [];
    const evs = ['keydown', 'pointerdown', 'wheel', 'touchstart'];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      evs.forEach((ev) => removeEventListener(ev, finish, true));
      store.set('booted', '1');
      H.classList.remove('boot');
      H.classList.add('powering');
      scr.classList.add('off');
      setTimeout(() => scr.remove(), 650);
      setTimeout(() => H.classList.remove('powering'), 1500);
    };
    evs.forEach((ev) => addEventListener(ev, finish, { capture: true, passive: true }));
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const line = (cls, text) => {
      const d = D.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      log.appendChild(d);
      return d;
    };
    const cmdText = 'make flash';
    const cmd = line('cmd', '');
    for (let i = 1; i <= cmdText.length; i++) at(i * 24, () => { cmd.textContent = cmdText.slice(0, i); });
    at(310, () => { cmd.classList.add('done'); line('', 'avrdude : ATmega32U4 détecté, signature 0x1E9587'); });
    const bar = (label, start) => {
      let d = null;
      for (let k = 0; k <= 10; k++) {
        at(start + k * 24, () => {
          if (!d) d = line('bar', '');
          const n = k * 3;
          d.textContent = label.padEnd(10) + '| ' + '#'.repeat(n) + ' '.repeat(30 - n) + ' | ' + String(k * 10).padStart(3) + ' %';
        });
      }
    };
    bar('Lecture', 420);
    bar('Écriture', 720);
    bar('Vérif.', 1020);
    at(1310, () => line('ok', '32 768 octets écrits et vérifiés.'));
    at(1440, () => line('pwr', 'Mise sous tension…'));
    // Sous tension : l'écran s'efface et le logo Yini se trace, puis sa pastille s'allume
    at(1580, () => {
      const y = D.createElement('div');
      y.className = 'boot-yini';
      const d = (path, delay, dur) => `<path class="yb-d" pathLength="1" d="${path}" style="animation-delay:${delay}s;animation-duration:${dur}s"/>`;
      y.innerHTML = '<svg viewBox="0 0 204 136" aria-hidden="true"><g fill="none" stroke="#ECE7DA" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">'
        + d('M8 36L38 96', .08, .26) + d('M60 36L38 96', .19, .26) + d('M86 36V96', .34, .22) + d('M112 96V36', .41, .22)
        + d('M112 62A24 24 0 0 1 160 62V96', .52, .26) + d('M186 36V96', .6, .22) + d('M38 96Q31 118 54 118H174', .9, .45)
        + '</g><circle class="yb-p" cx="86" cy="14" r="8" fill="#ECE7DA" style="animation-delay:.75s"/>'
        + '<circle class="yb-p" cx="186" cy="14" r="8" fill="#ECE7DA" style="animation-delay:.82s"/>'
        + '<circle class="yb-g" cx="188" cy="118" r="15" fill="#12C27A" style="animation-delay:1.35s,2s"/>'
        + '<circle class="yb-p" cx="188" cy="118" r="9" fill="#12C27A" style="animation-delay:1.31s"/></svg>';
      scr.classList.add('yini');
      scr.appendChild(y);
    });
    at(3480, finish);
  }

  /* ---------------------------------------------------------------
     2. Bus de cuivre : une piste suit la lecture, un point de test par section
     --------------------------------------------------------------- */
  function copperBus() {
    let targets;
    if (IS_HOME) targets = [D.querySelector('.hero'), ...D.querySelectorAll('main > section')];
    else if (IS_PROJECT) targets = [D.querySelector('.proj-header'), D.querySelector('.proj-header + .wrap'), D.querySelector('.proj-atelier'), ...D.querySelectorAll('.proj-main > h2'), D.querySelector('.prevnext')];
    else return;
    targets = targets.filter(Boolean);
    if (targets.length < 3) return;
    const nameOf = (t) => {
      if (t.matches('.hero')) return 'Accueil';
      if (t.matches('.prevnext')) return 'Projets voisins';
      if (t.matches('.proj-header + .wrap')) return 'Démonstration';
      if (t.matches('.proj-atelier')) return 'Assemblage en 3D';
      const h = t.matches('h1, h2') ? t : t.querySelector('h1, h2');
      return h ? (h.getAttribute('aria-label') || h.textContent).trim().replace(/\s+/g, ' ') : '';
    };

    // Balayage de la piste supérieure de chaque section quand la sonde l'atteint (toutes largeurs)
    const sweepables = targets.filter((t) => !t.matches('.hero, .proj-header, .proj-header + .wrap'));
    if (!RM && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('swept'); io.unobserve(e.target); }
      }), { rootMargin: '0px 0px -50% 0px' });
      sweepables.forEach((t) => io.observe(t));
    }

    const bus = D.createElement('div');
    bus.className = 'cu-bus';
    bus.setAttribute('aria-hidden', 'true');
    bus.innerHTML = '<i class="rail"></i><i class="fill"></i>' +
      targets.map((t, i) => `<span class="tp"><b>TP${i + 1}</b><em>${esc(nameOf(t))}</em></span>`).join('') +
      '<i class="head idle"></i>';
    D.body.appendChild(bus);
    const fill = bus.querySelector('.fill');
    const head = bus.querySelector('.head');
    const tps = [...bus.querySelectorAll('.tp')];
    tps.forEach((tp, i) => tp.addEventListener('click', () => targets[i].scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' })));

    let ys = [], y0 = 0, len = 1, on = false, ticking = false;
    const ref = D.querySelector(IS_HOME ? 'main .wrap' : '.proj-header .wrap');
    function layout() {
      const cs = getComputedStyle(ref);
      const contentLeft = ref.getBoundingClientRect().left + parseFloat(cs.paddingLeft);
      on = innerWidth >= 1000 && contentLeft >= 40;
      bus.classList.toggle('on', on);
      if (!on) return;
      const x = Math.max(12, Math.round(contentLeft - 46));
      const sy = scrollY;
      ys = targets.map((t) => t.getBoundingClientRect().top + sy);
      y0 = ys[0];
      len = Math.max(1, ys[ys.length - 1] - y0);
      bus.style.transform = `translate(${x}px, ${y0}px)`;
      bus.style.height = len + 'px';
      bus.style.setProperty('--stub', Math.max(8, contentLeft - x - 14) + 'px');
      tps.forEach((tp, i) => { tp.style.top = (ys[i] - y0) + 'px'; });
      update();
    }
    function update() {
      ticking = false;
      if (!on) return;
      const atEnd = scrollY + innerHeight >= H.scrollHeight - 4;
      const probe = atEnd ? len : scrollY + innerHeight * 0.5 - y0;
      const f = Math.max(0, Math.min(len, probe));
      fill.style.transform = `scaleY(${(f / len).toFixed(4)})`;
      head.style.transform = `translateY(${f.toFixed(1)}px)`;
      head.classList.toggle('idle', probe <= 0 || (probe >= len && !atEnd));
      tps.forEach((tp, i) => tp.classList.toggle('lit', ys[i] - y0 <= f + 1));
    }
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    let lt = 0;
    const relayout = () => { clearTimeout(lt); lt = setTimeout(layout, 120); };
    addEventListener('resize', relayout);
    addEventListener('load', layout);
    if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(D.body);
    layout();
  }

  /* ---------------------------------------------------------------
     3. Sonde : le curseur éclaire le circuit
     --------------------------------------------------------------- */
  function probeLight() {
    if (!FINE || RM) return;
    const p = D.createElement('div');
    p.className = 'probe';
    p.setAttribute('aria-hidden', 'true');
    D.body.prepend(p);
    let mx = -999, my = -999, raf = 0;
    const apply = () => {
      raf = 0;
      p.style.setProperty('--mx', mx + 'px');
      p.style.setProperty('--my', my + 'px');
      p.style.setProperty('--gy', -(scrollY % 40) + 'px');
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      p.classList.add('on');
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    addEventListener('scroll', () => { if (p.classList.contains('on') && !raf) raf = requestAnimationFrame(apply); }, { passive: true });
    H.addEventListener('mouseleave', () => p.classList.remove('on'));
  }

  /* ---------------------------------------------------------------
     4. LED d'état PWR / TX / RX et bulle d'aide
     --------------------------------------------------------------- */
  let hud = null, ledTx = null, ledRx = null;
  function blink(el, ms = 60) {
    if (!el) return;
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('on'), ms);
  }
  function statusLeds() {
    hud = D.createElement('button');
    hud.type = 'button';
    hud.className = 'uart-hud';
    hud.setAttribute('aria-label', 'Ouvrir la console série');
    hud.setAttribute('aria-expanded', 'false');
    hud.title = 'Console série (touche ² ou `)';
    hud.innerHTML = '<span class="pwr"><i></i>PWR</span><span class="tx"><i></i>TX</span><span class="rx"><i></i>RX</span>';
    D.body.appendChild(hud);
    ledTx = hud.querySelector('.tx');
    ledRx = hud.querySelector('.rx');
    let lastRx = 0;
    addEventListener('scroll', () => {
      const now = performance.now();
      if (now - lastRx > 110) { lastRx = now; blink(ledRx); }
    }, { passive: true });
    addEventListener('pointerdown', () => blink(ledTx, 90), { passive: true });
    addEventListener('keydown', () => blink(ledTx, 70));

    // Une seule fois par session : signaler la console quand on arrive en bas de page
    if (store.get('uart-tip')) return;
    const end = D.querySelector('#contact, .prevnext');
    if (!end || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => {
      if (!es[es.length - 1].isIntersecting) return;
      io.disconnect();
      store.set('uart-tip', '1');
      const tip = D.createElement('p');
      tip.className = 'uart-tip';
      tip.setAttribute('role', 'status');
      tip.innerHTML = 'Une console série est cachée ici : cliquez sur les LED ou appuyez sur <kbd>²</kbd>.';
      D.body.appendChild(tip);
      requestAnimationFrame(() => requestAnimationFrame(() => tip.classList.add('show')));
      setTimeout(() => { tip.classList.remove('show'); setTimeout(() => tip.remove(), 400); }, 6500);
    }, { threshold: 0.3 });
    io.observe(end);
  }

  /* ---------------------------------------------------------------
     5. Console série cachée
     --------------------------------------------------------------- */
  function serialConsole() {
    let box = null, out = null, input = null, lastFocus = null;
    const hist = [];
    let hpos = 0;
    const COMMANDS = ['aide', 'whoami', 'projets', 'ouvrir', 'competences', 'parcours', 'stage', 'cv', 'contact', 'flash', 'uptime', 'date', 'ping', 'reboot', 'clear', 'exit'];

    const print = (html, cls) => {
      const d = D.createElement('div');
      if (cls) d.className = cls;
      d.innerHTML = html;
      out.appendChild(d);
      out.scrollTop = out.scrollHeight;
      blink(ledRx, 50);
      return d;
    };
    const uptimeText = () => {
      const s = Math.max(0, Math.floor((Date.now() - Number(store.get('pwr-on') || Date.now())) / 1000));
      const m = Math.floor(s / 60);
      return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
    };
    const go = (url) => { setTimeout(() => { location.href = url; }, 380); };

    const run = (raw) => {
      const line = raw.trim();
      print(esc(line), 'in');
      if (!line) return;
      hist.push(line); hpos = hist.length;
      const [c0, ...args] = line.split(/\s+/);
      const c = c0.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const arg = args.join(' ');
      switch (c) {
        case 'aide': case 'help': case '?':
          print([
            'Commandes disponibles :',
            '  <span class="hl">whoami</span>         qui je suis',
            '  <span class="hl">projets</span>        la liste des projets (ou <span class="hl">ls</span>)',
            '  <span class="hl">ouvrir</span> &lt;n&gt;     ouvre le projet n, par exemple : ouvrir 8',
            '  <span class="hl">competences</span>    ce que je sais faire',
            '  <span class="hl">parcours</span>       formation et expériences',
            '  <span class="hl">stage</span>          ce que je recherche',
            '  <span class="hl">cv</span>             ouvre le CV en PDF',
            '  <span class="hl">contact</span>        mes coordonnées',
            '  <span class="hl">flash</span>          reprogramme la carte',
            '  <span class="hl">reboot</span>         relance la séquence de démarrage',
            '  <span class="hl">uptime</span>, <span class="hl">date</span>, <span class="hl">ping</span>, <span class="hl">clear</span>, <span class="hl">exit</span>',
          ].join('\n'));
          break;
        case 'whoami':
          print('Jospen Ngalamou Yinipi, élève-ingénieur en systèmes embarqués à Polytech Lille.\nJe conçois des cartes sous KiCad, j’écris leur firmware en C,\npuis je cherche comment les faire tomber en panne (sécurité matérielle, CTF).');
          break;
        case 'projets': case 'ls': case 'projects':
          print(PROJECTS.map(([n, t, d]) => `  <span class="hl">${Number(n)}</span>  <a href="${ROOT}projects/proj-${n}.html">${esc(t)}</a>  <span class="dim">${esc(d)}</span>`).join('\n') + '\n<span class="dim">Tapez « ouvrir 8 » pour ouvrir un projet.</span>');
          break;
        case 'ouvrir': case 'open': case 'cd': {
          const n = parseInt(arg.replace(/\D/g, ''), 10);
          const p = PROJECTS[n - 1];
          if (!p) { print(`ouvrir : donnez un numéro de projet entre 1 et ${PROJECTS.length}.`, 'err'); break; }
          print(`Ouverture de PROJ-${p[0]} : ${esc(p[1])}…`, 'ok');
          go(`${ROOT}projects/proj-${p[0]}.html`);
          break;
        }
        case 'competences': case 'skills':
          print([
            '<span class="hl">Électronique</span>  KiCad, Altium, LTspice, routage USB différentiel, antennes RF, filtrage actif',
            '<span class="hl">Firmware</span>      C / C++, assembleur, AVR (ATmega32U4), STM32, ESP32, LUFA, I2C / SPI / UART',
            '<span class="hl">Réseau, sécu</span>  TCP/IP, Wireshark, forge de trames, injection de fautes RF, CTF',
            '<span class="hl">Logiciel</span>      Python (Tkinter, pySerial), C (SDL2), Processing, Linux, Git',
          ].join('\n'));
          break;
        case 'parcours': case 'cv-texte':
          print([
            '<span class="hl">2025 – 2028</span>   Polytech Lille, cycle ingénieur Systèmes embarqués',
            '<span class="hl">2026</span>          Stage au laboratoire IRCICA : injection de fautes RF sur microcontrôleurs',
            '<span class="hl">2025</span>          Concours GETEC : 1<sup>er</sup> prix régional, 2<sup>e</sup> prix national',
            '<span class="hl">2024 – 2025</span>   Responsable informatique et projets embarqués, centre de recherche de l’IUGET',
            '<span class="hl">2021 – 2025</span>   IUGET Douala : classe préparatoire et DUT Informatique industrielle, mention Bien',
          ].join('\n'));
          break;
        case 'stage': case 'internship':
          print('Je recherche un stage de <span class="hl">4 mois minimum à partir d’avril 2027</span>,\nen conception électronique, développement firmware ou sécurité des systèmes embarqués.\nTapez « contact » pour m’écrire.');
          break;
        case 'cv': case 'resume':
          print(`Ouverture de <a href="${ROOT}main.pdf" target="_blank" rel="noopener">main.pdf</a>…`, 'ok');
          window.open(ROOT + 'main.pdf', '_blank', 'noopener');
          break;
        case 'contact': case 'mail':
          print([
            '  E-mail     <a href="mailto:jospenngalamou@gmail.com">jospenngalamou@gmail.com</a>',
            '  Téléphone  <a href="tel:+33753326020">+33 7 53 32 60 20</a>',
            '  LinkedIn   <a href="https://www.linkedin.com/in/jospen-ngalamou-8a8695231/" target="_blank" rel="noopener">jospen-ngalamou</a>',
            '  GitHub     <a href="https://github.com/yinipi" target="_blank" rel="noopener">github.com/yinipi</a>',
          ].join('\n'));
          break;
        case 'flash': case 'make': {
          if (c === 'make' && arg && !/flash/i.test(arg)) { print(`make : *** Aucune règle pour fabriquer la cible « ${esc(arg)} ». Arrêt.`, 'err'); break; }
          const d = print('', 'hl');
          let k = 0;
          const iv = setInterval(() => {
            k++;
            const n = Math.min(30, k * 2);
            d.textContent = 'Écriture | ' + '#'.repeat(n) + ' '.repeat(30 - n) + ' | ' + String(Math.round(n / 30 * 100)).padStart(3) + ' %';
            blink(ledTx, 40);
            if (n >= 30) {
              clearInterval(iv);
              print('32 768 octets écrits et vérifiés. Le portfolio redémarre… sans rien perdre.', 'ok');
            }
          }, 45);
          break;
        }
        case 'uptime':
          print(`Sous tension depuis ${uptimeText()}. Charge : 1 visiteur, 0 bug connu.`);
          break;
        case 'date':
          print(new Date().toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'medium' }));
          break;
        case 'ping':
          print('PING jospenngalamou@gmail.com : 64 octets, icmp_seq=1, temps de réponse = 48 h\n1 paquet transmis, 1 reçu, 0 % de perte.');
          break;
        case 'sudo':
          print('jospen n’apparaît pas dans le fichier sudoers. Cet incident sera signalé.', 'err');
          break;
        case 'rm':
          print('rm : impossible, le portfolio est flashé en ROM.', 'err');
          break;
        case 'reboot': case 'reset':
          print('Redémarrage…', 'ok');
          store.del('booted');
          go(ROOT + 'index.html');
          break;
        case 'clear': case 'cls':
          out.innerHTML = '';
          break;
        case 'exit': case 'quit': case 'q':
          close();
          break;
        default:
          print(`${esc(c0)} : commande introuvable. Tapez « aide ».`, 'err');
      }
    };

    function build() {
      box = D.createElement('div');
      box.className = 'uart';
      box.hidden = true;
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', 'Console série');
      box.innerHTML =
        '<div class="uart-bar"><span class="dot"></span><b>/dev/ttyACM0</b><span>115200 bauds, 8N1</span>' +
        '<button type="button" class="uart-close" aria-label="Fermer la console">×</button></div>' +
        '<div class="uart-out" role="log" aria-live="polite"></div>' +
        '<div class="uart-chips">' + ['aide', 'whoami', 'projets', 'stage', 'cv', 'contact', 'flash'].map((c) => `<button type="button" data-cmd="${c}">${c}</button>`).join('') + '</div>' +
        '<form class="uart-in" autocomplete="off"><label for="uart-input">jospen@pico:~$</label>' +
        '<input id="uart-input" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Commande"></form>';
      D.body.appendChild(box);
      out = box.querySelector('.uart-out');
      input = box.querySelector('input');
      box.querySelector('.uart-close').addEventListener('click', close);
      box.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); run(input.value); input.value = ''; });
      box.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => { run(b.dataset.cmd); input.focus(); }));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp') { e.preventDefault(); if (hpos > 0) input.value = hist[--hpos] || ''; }
        else if (e.key === 'ArrowDown') { e.preventDefault(); if (hpos < hist.length) input.value = hist[++hpos] || ''; }
        else if (e.key === 'Tab') {
          e.preventDefault();
          const v = input.value.toLowerCase();
          const m = COMMANDS.filter((c) => c.startsWith(v));
          if (m.length === 1) input.value = m[0] + (m[0] === 'ouvrir' ? ' ' : '');
          else if (m.length > 1) print(m.join('   '), 'dim');
        } else if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
      });
      out.addEventListener('click', () => { if (!getSelection().toString()) input.focus(); });
      print('Pico-ordinateur ATmega32U4, firmware portfolio v3\nConnecté à /dev/ttyACM0 (115200 bauds, 8N1).\nTapez « aide » pour voir les commandes, Tab pour compléter, Échap pour fermer.', 'dim');
    }
    function open() {
      if (!box) build();
      lastFocus = D.activeElement;
      box.hidden = false;
      hud.setAttribute('aria-expanded', 'true');
      setTimeout(() => input.focus({ preventScroll: true }), 30);
    }
    function close() {
      if (!box || box.hidden) return;
      box.hidden = true;
      hud.setAttribute('aria-expanded', 'false');
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    const toggle = () => (box && !box.hidden ? close() : open());
    hud.addEventListener('click', toggle);
    D.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (typing && t !== input) return;
      if (D.querySelector('.lb.open')) return;
      if ((e.key === '²' || e.key === '`' || e.key === '~') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); toggle(); }
    });
  }

  /* ---------------------------------------------------------------
     6. Cartes projets : inclinaison, vidéo au survol, oscilloscope
     --------------------------------------------------------------- */
  const frac = (v) => v - Math.floor(v);
  const gauss = (p, c, w) => Math.exp(-(((p - c) / w) ** 2));
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const SEARCH = (() => { const a = []; let d = 0, r = 7; for (let i = 0; i < 64; i++) { r = (r * 16807) % 2147483647; const u = r / 2147483647; if (u < 0.62 && d < 7) d++; else d = Math.max(0, d - 1 - Math.floor(u * 3)); a.push(d); } return a; })();
  const SCOPES = {
    '001': ['CH1  NRF24L01  trames 2,4 GHz', (x, t) => { const p = frac(x * 3 - t * 0.6); const env = p < 0.32 ? Math.sin(Math.PI * p / 0.32) : 0; return env * Math.sin(2 * Math.PI * 90 * x) * 0.9; }],
    '002': ['CH1  ECG  dérivation I', (x, t) => { const p = frac(x * 2.2 - t * 0.9); return -0.55 + 1.5 * (0.12 * gauss(p, 0.16, 0.035) - 0.14 * gauss(p, 0.355, 0.012) + gauss(p, 0.38, 0.012) - 0.32 * gauss(p, 0.405, 0.014) + 0.28 * gauss(p, 0.62, 0.05)); }],
    '003': ['CH1  MPU6050  inclinaison X', (x, t) => 0.55 * Math.sin(2 * Math.PI * (x * 1.3 - t * 0.35)) + 0.18 * Math.sin(2 * Math.PI * (x * 5.7 + t * 0.9)) + 0.08 * (hash(Math.floor(x * 300) + Math.floor(t * 20) * 7) - 0.5)],
    '004': ['CH1  HC-SR04  émission et écho', (x, t) => { const p = frac(x * 1.6 - t * 0.45); const b = p < 0.07 ? Math.sin(2 * Math.PI * p * 110) * Math.sin(Math.PI * p / 0.07) : 0; const ec = 0.5 + 0.08 * Math.sin(t * 0.8); const e = p > ec && p < ec + 0.07 ? 0.45 * Math.sin(2 * Math.PI * (p - ec) * 110) * Math.sin(Math.PI * (p - ec) / 0.07) : 0; return 0.9 * b + e; }],
    '005': ['CH1  USB D+  rapport HID', (x, t) => (hash(Math.floor((x - t * 0.5) * 26)) > 0.5 ? 0.65 : -0.65)],
    '006': ['CH1  bascule solaire / secteur', (x, t) => ((Math.floor((x - t * 0.18) * 2.5) & 1) ? 0.62 * Math.sin(2 * Math.PI * x * 14) : 0.42 + 0.03 * Math.sin(2 * Math.PI * x * 60))],
    '007': ['CH1  profondeur du backtracking', (x, t) => { const k = Math.floor((x - t * 0.3) * 30); return -0.78 + (SEARCH[((k % 64) + 64) % 64] / 7) * 1.56; }],
    '008': ['CH1  SCK   CH2  MOSI', (x, t) => { const k = Math.floor((x - t * 0.25) * 48); const sck = k & 1; const bit = (Math.floor(hash(Math.floor(k / 16) + 77) * 256) >> ((k >> 1) & 7)) & 1; return [0.22 + 0.55 * sck, -0.88 + 0.55 * bit]; }],
    '011': ['CH1  séries de la séance', (x, t) => { const p = frac(x * 4 - t * 0.5); const k = Math.floor(x * 4 - t * 0.5); const h = 0.35 + 0.35 * hash(k + 3); return p < 0.55 ? -0.7 + (h + 0.7) * Math.abs(Math.sin(Math.PI * p / 0.11)) * (p < 0.55 ? 1 : 0) : -0.7; }],
    '012': ['CH1  caisse de la tontine', (x, t) => { const p = frac(x * 0.9 - t * 0.12); return -0.75 + Math.floor(p * 9) * 0.17; }],
    '010': ['CH1  LED pastille  mise sous tension', (x, t) => { const p = frac(x * 1.2 - t * 0.25); return p < 0.35 ? -0.7 : 0.5 + 0.22 * Math.exp(-(p - 0.35) * 16) * Math.sin((p - 0.35) * 80); }],
    '009': ['CH1  sirène 800 Hz modulée', (x, t) => (Math.sin(2 * Math.PI * (x * (9 + 5 * Math.sin(t * 2.2)) - t * 3)) > 0 ? 0.6 : -0.6)],
  };

  function attachScope(card, thumb, label, gen) {
    const cv = D.createElement('canvas');
    cv.className = 'card-scope';
    cv.setAttribute('aria-hidden', 'true');
    thumb.appendChild(cv);
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const color = getComputedStyle(card).getPropertyValue('--card-accent').trim() || '#e6b36e';
    let W = 0, Hh = 0, running = false, raf = 0, last = 0;
    const t0 = performance.now();
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; Hh = cv.clientHeight;
      if (!W || !Hh) return false;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, W, Hh);
      const top = 17, bot = Hh - 4, mid = (top + bot) / 2, amp = (bot - top) / 2 * 0.92;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(236,231,218,.08)';
      ctx.beginPath();
      for (let i = 1; i < 10; i++) { const x = Math.round(W * i / 10) + 0.5; ctx.moveTo(x, top); ctx.lineTo(x, bot); }
      ctx.moveTo(0, Math.round(mid) + 0.5); ctx.lineTo(W, Math.round(mid) + 0.5);
      ctx.stroke();
      ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.fillText(label, 10, 12);
      ctx.globalAlpha = 1;
      const N = Math.max(60, Math.floor(W / 2));
      const pts = [];
      for (let i = 0; i <= N; i++) pts.push(gen(i / N, t));
      const lanes = Array.isArray(pts[0]) ? pts[0].length : 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      for (let l = 0; l < lanes; l++) {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const v = lanes > 1 ? pts[i][l] : pts[i];
          const x = (i / N) * W, y = mid - v * amp;
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    };
    const loop = (now) => {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now;
      draw((now - t0) / 1000);
    };
    const start = () => {
      if (running || !size()) return;
      if (RM) { draw(1.2); return; }
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    if (FINE) {
      card.addEventListener('pointerenter', start);
      card.addEventListener('focus', start);
      card.addEventListener('pointerleave', () => setTimeout(() => { if (!card.matches(':hover, :focus-visible')) stop(); }, 450));
      card.addEventListener('blur', () => setTimeout(() => { if (!card.matches(':hover')) stop(); }, 450));
    } else if ('IntersectionObserver' in window) {
      cv.classList.add('live');
      new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting && !card.classList.contains('is-hidden') ? start() : stop())), { threshold: 0.6 }).observe(card);
    }
  }

  function projectCards() {
    const cards = [...D.querySelectorAll('a.ic-card')];
    if (!cards.length) return;
    cards.forEach((card) => {
      const m = (card.getAttribute('href') || '').match(/proj-(\d{3})/);
      const thumb = card.querySelector('.thumb');
      const vid = thumb && thumb.querySelector('video');
      if (FINE && !RM) {
        let raf = 0, ex = 0.5, ey = 0.5;
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          ex = (e.clientX - r.left) / r.width; ey = (e.clientY - r.top) / r.height;
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            card.classList.add('tilting');
            card.style.setProperty('--ry', ((ex - 0.5) * 7).toFixed(2) + 'deg');
            card.style.setProperty('--rx', ((0.5 - ey) * 6).toFixed(2) + 'deg');
            card.style.setProperty('--gx', (ex * 100).toFixed(1) + '%');
            card.style.setProperty('--gy', (ey * 100).toFixed(1) + '%');
          });
        });
        card.addEventListener('pointerleave', () => {
          card.classList.remove('tilting');
          card.style.setProperty('--rx', '0deg');
          card.style.setProperty('--ry', '0deg');
        });
      }
      if (vid && FINE && !RM) {
        vid.loop = true;
        card.addEventListener('pointerenter', () => { const p = vid.play(); if (p && p.catch) p.catch(() => {}); });
        card.addEventListener('pointerleave', () => vid.pause());
      }
      if (m && SCOPES[m[1]] && thumb) attachScope(card, thumb, SCOPES[m[1]][0], SCOPES[m[1]][1]);
    });

    // Filtre : les cartes retenues se rallument une à une
    D.querySelectorAll('.filter-btn').forEach((b) => b.addEventListener('click', () => {
      if (RM) return;
      let k = 0;
      cards.forEach((c) => {
        c.classList.remove('pop');
        if (c.classList.contains('is-hidden')) return;
        void c.offsetWidth;
        c.style.setProperty('--k', k++);
        c.classList.add('pop');
      });
    }));
    cards.forEach((c) => c.addEventListener('animationend', (e) => { if (e.animationName === 'card-pop') c.classList.remove('pop'); }));
  }

  /* ---------------------------------------------------------------
     7. Accueil : brochage en relief, compétences qui s'allument, durée de mise sous tension
     --------------------------------------------------------------- */
  function heroParallax() {
    const hero = D.querySelector('.hero');
    const svg = hero && hero.querySelector('.pinout svg');
    if (!svg || !FINE || RM) return;
    let raf = 0, tx = 0, ty = 0;
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        svg.style.setProperty('--py', (tx * 12).toFixed(2) + 'deg');
        svg.style.setProperty('--px', (-ty * 9).toFixed(2) + 'deg');
      });
    });
    hero.addEventListener('pointerleave', () => { svg.style.setProperty('--px', '0deg'); svg.style.setProperty('--py', '0deg'); });
  }

  function skillChips() {
    const rows = D.querySelectorAll('.skill-row');
    if (!rows.length || RM || !('IntersectionObserver' in window)) return;
    rows.forEach((r) => r.querySelectorAll('.tools li').forEach((li, i) => li.style.setProperty('--i', i)));
    H.classList.add('fx-chips');
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('lit'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -22% 0px' });
    rows.forEach((r) => io.observe(r));
  }

  function uptime() {
    const f = D.querySelector('footer .wrap');
    if (!f) return;
    const s = D.createElement('span');
    s.className = 'uptime';
    s.title = 'Temps passé sur le site pendant cette visite';
    f.insertBefore(s, f.querySelector('.wd-line'));
    const t0 = Number(store.get('pwr-on')) || Date.now();
    const tick = () => {
      const sec = Math.max(0, Math.floor((Date.now() - t0) / 1000));
      const hh = String(Math.floor(sec / 3600)).padStart(2, '0');
      const mm = String(Math.floor(sec / 60) % 60).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      s.textContent = `Sous tension depuis ${hh}:${mm}:${ss}`;
    };
    tick();
    let iv = 0;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => {
        clearInterval(iv);
        if (es[es.length - 1].isIntersecting) { tick(); iv = setInterval(tick, 1000); }
      }).observe(s);
    }
  }

  function contactTx() {
    const form = D.querySelector('.contact-form');
    if (!form) return;
    form.addEventListener('submit', () => {
      let n = 0;
      const iv = setInterval(() => { blink(ledTx, 45); if (++n > 24) clearInterval(iv); }, 90);
    });
  }

  /* ---------------------------------------------------------------
     8. Pages projet : valeurs qui se stabilisent comme sur un multimètre
     --------------------------------------------------------------- */
  function settleDigits() {
    const els = D.querySelectorAll('.stat-card .v');
    if (!els.length || RM || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, txt = el.textContent;
      if (!/\d/.test(txt)) return;
      const t0 = performance.now(), dur = 850;
      let last = 0;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur);
        if (k < 1) requestAnimationFrame(step);
        if (k < 1 && now - last < 55) return;
        last = now;
        const fixed = Math.floor(k * txt.length);
        el.textContent = k >= 1 ? txt : txt.replace(/\d/g, (d, i) => (i < fixed ? d : String((Math.random() * 10) | 0)));
      };
      requestAnimationFrame(step);
    }), { threshold: 0.7 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------------------------------------------------------------
     9. Révélation « balayage d'écran » des photos
     --------------------------------------------------------------- */
  function scanReveal() {
    if (RM || !('IntersectionObserver' in window)) return;
    const els = [...D.querySelectorAll('.portrait, .hardware-img-card, .gallery > img, .gallery > video')];
    if (!els.length) return;
    const vh = innerHeight;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) return; // déjà à l'écran : on ne cache rien
      el.classList.add('rv');
      io.observe(el);
    });
  }

  /* ---------------------------------------------------------------
     10. Visionneuse photo
     --------------------------------------------------------------- */
  function lightbox() {
    const imgs = [...D.querySelectorAll('.proj-main img, .gallery img, .portrait img, .hardware-showcase img, .module-panel img')]
      .filter((i) => !i.closest('a, button, .pcb-viewer, .scrolly') && (!i.closest('.sig-panel') || i.closest('.module-panel')));
    if (!imgs.length) return;
    let lb = null, stage, big, cap, prev, next, closeBtn, idx = 0, lastFocus = null;
    const captionOf = (img) => {
      const card = img.closest('.hardware-img-card');
      const c = card && card.querySelector('.hardware-img-caption span');
      return (c && c.textContent.trim()) || img.alt || '';
    };
    imgs.forEach((img, i) => {
      img.classList.add('zoomable');
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', 'Agrandir l’image : ' + (captionOf(img) || 'photo'));
      img.addEventListener('click', () => open(i));
      img.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
    });
    function build() {
      lb = D.createElement('div');
      lb.className = 'lb';
      lb.hidden = true;
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', 'Visionneuse d’images');
      lb.innerHTML = '<div class="lb-stage"><img class="lb-img" alt=""></div><p class="lb-cap"></p>' +
        '<button type="button" class="lb-btn lb-prev" aria-label="Image précédente">←</button>' +
        '<button type="button" class="lb-btn lb-next" aria-label="Image suivante">→</button>' +
        '<button type="button" class="lb-btn lb-close" aria-label="Fermer la visionneuse">×</button>';
      D.body.appendChild(lb);
      stage = lb.querySelector('.lb-stage');
      big = lb.querySelector('.lb-img');
      cap = lb.querySelector('.lb-cap');
      prev = lb.querySelector('.lb-prev');
      next = lb.querySelector('.lb-next');
      closeBtn = lb.querySelector('.lb-close');
      prev.addEventListener('click', () => show(idx - 1));
      next.addEventListener('click', () => show(idx + 1));
      closeBtn.addEventListener('click', close);
      lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
      big.addEventListener('click', (e) => {
        if (lb.classList.contains('zoomed')) { lb.classList.remove('zoomed', 'panning'); return; }
        pan(e);
        lb.classList.add('zoomed');
      });
      big.addEventListener('pointermove', (e) => { if (lb.classList.contains('zoomed')) { lb.classList.add('panning'); pan(e); } });
      D.addEventListener('keydown', (e) => {
        if (lb.hidden || !lb.classList.contains('open')) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowLeft') show(idx - 1);
        else if (e.key === 'ArrowRight') show(idx + 1);
        else if (e.key === 'Tab') {
          const f = [prev, next, closeBtn].filter((b) => !b.hidden);
          const i = f.indexOf(D.activeElement);
          e.preventDefault();
          f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
        }
      });
    }
    function pan(e) {
      const r = big.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
      big.style.transformOrigin = `${Math.max(0, Math.min(100, x)).toFixed(1)}% ${Math.max(0, Math.min(100, y)).toFixed(1)}%`;
    }
    function show(i, fromThumb) {
      idx = (i + imgs.length) % imgs.length;
      const img = imgs[idx];
      lb.classList.remove('zoomed', 'panning');
      big.style.transformOrigin = '';
      big.src = img.currentSrc || img.src;
      big.alt = img.alt || '';
      cap.innerHTML = (imgs.length > 1 ? `<b>${idx + 1} / ${imgs.length}</b>` : '') + esc(captionOf(img));
      prev.hidden = next.hidden = imgs.length < 2;
      big.style.width = '';
      const fit = () => {
        const nw = big.naturalWidth, nh = big.naturalHeight;
        if (!nw || !nh) return;
        const small = innerWidth <= 640;
        const maxW = Math.min(1400, innerWidth - (small ? 16 : 140)), maxH = innerHeight - 140;
        big.style.width = Math.round(nw * Math.min(maxW / nw, maxH / nh, 1.6)) + 'px';
      };
      if (big.decode) big.decode().then(fit, fit); else fit();
      if (fromThumb && !RM && big.animate) {
        const go = () => {
          const r0 = img.getBoundingClientRect(), r1 = big.getBoundingClientRect();
          if (!r1.width || !r0.width) return;
          const s = r0.width / r1.width;
          const dx = (r0.left + r0.width / 2) - (r1.left + r1.width / 2);
          const dy = (r0.top + r0.height / 2) - (r1.top + r1.height / 2);
          stage.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }],
            { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
        };
        if (big.decode) big.decode().then(() => { fit(); go(); }, go); else go();
      }
    }
    function open(i) {
      if (!lb) build();
      lastFocus = D.activeElement;
      lb.hidden = false;
      D.body.style.overflow = 'hidden';
      show(i, true);
      requestAnimationFrame(() => lb.classList.add('open'));
      closeBtn.focus({ preventScroll: true });
    }
    function close() {
      lb.classList.remove('open', 'zoomed', 'panning');
      D.body.style.overflow = '';
      setTimeout(() => { lb.hidden = true; }, RM ? 0 : 220);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------------
     Démarrage de l'ensemble
     --------------------------------------------------------------- */
  // Après main.js (ses gestionnaires, comme le filtre des projets, doivent passer en premier)
  const steps = [bootSequence, statusLeds, serialConsole, copperBus, probeLight, projectCards, heroParallax, skillChips, uptime, contactTx, settleDigits, scanReveal, lightbox];
  const init = () => steps.forEach((fn) => { try { fn(); } catch (err) { if (window.console) console.warn('immersion :', fn.name, err); } });
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})();
