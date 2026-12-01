/* ═══════════════════════════════════════════════════════════════
   PSICOLOGÍA HUMANIZADA — script.js
   Interacciones, animaciones y sliders
═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ─────────────────────────────────────────
     0. WAIT FOR GSAP
  ───────────────────────────────────────── */
  function waitForGSAP(callback) {
    // All vendor scripts precede this deferred script.
    if (window.gsap && window.ScrollTrigger) callback();
    else document.documentElement.classList.add('motion-fallback');
  }

  /* ─────────────────────────────────────────
     1. AÑO FOOTER
  ───────────────────────────────────────── */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ─────────────────────────────────────────
     2. DARK / LIGHT TOGGLE + LUCECITA
  ───────────────────────────────────────── */
  (function initTheme() {
    const root   = document.documentElement;
    const btn    = document.getElementById('themeToggle');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    let stored;
    try { stored = localStorage.getItem('ph-theme'); } catch { /* Storage is optional. */ }
    if (stored) root.setAttribute('data-theme', stored);

    function applyTheme(theme) {
      root.setAttribute('data-theme', theme);
      if (themeColor) themeColor.content = getComputedStyle(root).getPropertyValue('--bg').trim();
      try { localStorage.setItem('ph-theme', theme); } catch { /* Keep the theme for this visit. */ }
      btn?.setAttribute('aria-pressed', String(theme === 'light'));
      btn?.setAttribute('aria-label', 'Modo claro');

      const brainSvg = document.querySelector('.logo-brain-svg');
      if (brainSvg) {
        brainSvg.style.transition = 'transform 0.3s cubic-bezier(0.16,1,0.3,1)';
        brainSvg.style.transform  = 'scale(1.2) rotate(-8deg)';
        setTimeout(() => { brainSvg.style.transform = 'scale(1) rotate(0deg)'; }, 320);
      }
    }

    applyTheme(root.getAttribute('data-theme') || 'dark');
    if (btn) btn.addEventListener('click', () => {
      applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  })();

  /* ─────────────────────────────────────────
     5. NAV
  ───────────────────────────────────────── */
  function initNav() {
    const header    = document.getElementById('siteHeader');
    const about     = document.getElementById('sobre-mi');
    const hamburger = document.getElementById('navHamburger');
    const mobile    = document.getElementById('navMobile');

    if (header) {
      const syncHeader = () => {
        const navOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        header.hidden = Boolean(about && document.querySelector('.hero-transition').getBoundingClientRect().bottom > (document.querySelector('.hero-transition.is-tearing .hero-stage')?.offsetHeight || 0) + Math.ceil(navOffset));
        header.classList.toggle('is-scrolled', window.scrollY > 40);
      };

      syncHeader();
      window.addEventListener('scroll', syncHeader, { passive: true });
      window.addEventListener('resize', syncHeader);
      window.addEventListener('pageshow', syncHeader);
    }

    if (hamburger && mobile) {
      function setMenu(open) {
        hamburger.classList.toggle('is-open', open);
        mobile.classList.toggle('is-open', open);
        hamburger.setAttribute('aria-expanded', String(open));
        hamburger.setAttribute('aria-label',open ? 'Cerrar menú' : 'Abrir menú');
        mobile.setAttribute('aria-hidden',String(!open));
        mobile.inert = !open;
      }
      setMenu(false);
      hamburger.addEventListener('click',()=>setMenu(!mobile.classList.contains('is-open')));
      mobile.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});
      document.addEventListener('pointerdown',e=>{if(!header.contains(e.target))setMenu(false);});
      document.addEventListener('keydown',e=>{
        if(e.key==='Escape' && mobile.classList.contains('is-open')) {setMenu(false); hamburger.focus();}
      });
    }
  }

  function initHeroTear() {
    const intro = document.getElementById('inicio');
    const about = document.getElementById('sobre-mi');
    const left = document.getElementById('hero-tear-left');
    const right = document.getElementById('hero-tear-right');
    const seam = document.getElementById('hero-tear-seam');
    const loader = document.querySelector('.coffee-intro');
    if (!intro || !about || !left || !right || !seam || !CSS.supports('clip-path', 'url(#hero-tear-clip)')) return;

    const edge = [
      [0.512, 0], [0.519, 0.09], [0.502, 0.19], [0.515, 0.24],
      [0.492, 0.37], [0.505, 0.42], [0.487, 0.52], [0.507, 0.61],
      [0.495, 0.69], [0.522, 0.81], [0.51, 0.9], [0.53, 1],
    ];
    seam.setAttribute('points', edge.map(point => point.join(',')).join(' '));

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame;
    let lastProgress;
    let drawn = 0;
    let drawingStarted;

    function render(now) {
      frame = undefined;
      if (reducedMotion.matches) return;

      const top = intro.getBoundingClientRect().top;
      const travel = intro.offsetHeight - intro.querySelector('.hero-stage').offsetHeight;
      const progress = Math.min(1, Math.max(0, -top / Math.max(1, travel)));
      const previousDrawn = drawn;
      if (progress > .02) drawn = 1;
      else if (drawingStarted !== undefined && drawn < 1) {
        const elapsed = Math.min(1, Math.max(0, (now - drawingStarted) / 1050));
        drawn = elapsed * elapsed * (3 - 2 * elapsed);
      }
      if (drawn < 1 && drawingStarted !== undefined) scheduleRender();
      if (progress === lastProgress && drawn === previousDrawn) return;
      lastProgress = progress;
      seam.style.clipPath = 'inset(0 0 ' + ((1 - drawn) * 100) + '% 0)';
      const crackWidth = y => .002 * Math.min(1, Math.max(0, (drawn - y) / .08));

      // Add vertices at the tip and at the start of its taper.
      const crackEdge = drawn === 0 || drawn === 1 ? edge : edge.flatMap(([x, y], index) => {
        const next = edge[index + 1];
        if (!next) return [[x, y]];
        const [nextX, nextY] = next;
        const taper = [drawn - .08, drawn]
          .filter(point => point > y && point < nextY)
          .map(point => [x + (nextX - x) * (point - y) / (nextY - y), point]);
        return [[x, y], ...taper];
      });
      const closed = 1 - progress ** 1.8;
      const leftEdge = crackEdge.map(([x, y]) => `${((x - crackWidth(y)) * closed).toFixed(5)},${y}`).join(' ');
      const rightEdge = crackEdge.map(([x, y]) => `${(1 - (1 - x - crackWidth(y)) * closed).toFixed(5)},${y}`).join(' ');
      left.setAttribute('points', `0,0 ${leftEdge} 0,1`);
      right.setAttribute('points', `1,0 ${rightEdge} 1,1`);
      intro.style.setProperty('--hero-seam-opacity', Math.max(0, 1 - progress * 5));
      intro.style.setProperty('--hero-title-opacity', Math.min(1, progress * 7, (1 - progress) * 3));
    }

    const scheduleRender = () => { frame ??= requestAnimationFrame(render); };
    function syncMotionPreference() {
      intro.classList.toggle('is-tearing', !reducedMotion.matches);
      lastProgress = undefined;
      scheduleRender();
    }

    function startDrawing() {
      if (reducedMotion.matches) drawn = 1;
      drawingStarted = performance.now();
      scheduleRender();
    }

    syncMotionPreference();
    if (loader?.open) loader.addEventListener('close', startDrawing, {once:true});
    else startDrawing();
    window.addEventListener('scroll', scheduleRender, { passive: true });
    window.addEventListener('resize', scheduleRender);
    window.addEventListener('pageshow', scheduleRender);
    reducedMotion.addEventListener('change', syncMotionPreference);
  }

  /* ─────────────────────────────────────────
     6. TESTIMONIOS SLIDER
  ───────────────────────────────────────── */
  function initTestimonios() {
    const track       = document.getElementById('testimoniosTrack');
    const prevBtn     = document.getElementById('testimoniosPrev');
    const nextBtn     = document.getElementById('testimoniosNext');
    const progressBar = document.getElementById('testimoniosProgressBar');
    if (!track || track.closest('[hidden]')) return;

    const items = Array.from(track.querySelectorAll('.testimonio'));
    if (!items.length) return;
    const total   = items.length;
    let current   = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    function goTo(idx, animate = true) {
      current = (idx + total) % total;
      track.style.transform = `translateX(-${current * 100}%)`;
      items.forEach((item, index) => item.setAttribute('aria-hidden', String(current !== index)));
      if (progressBar) progressBar.style.width = ((current + 1) / total * 100) + '%';
      if (animate && !reduced.matches) {
        const quote = items[current].querySelector('.testimonio-text');
        quote.getAnimations().forEach(animation => animation.cancel());
        quote.animate([{opacity:0, transform:'translateY(.35em)'},{opacity:1, transform:'none'}],
          { duration:520, easing:'cubic-bezier(.22,1,.36,1)' });
      }
    }
    prevBtn?.addEventListener('click', () => goTo(current - 1));
    nextBtn?.addEventListener('click', () => goTo(current + 1));

    let tx = 0;
    track.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend',   e => {
      const d = tx - e.changedTouches[0].clientX;
      if (Math.abs(d) > 50) { goTo(d > 0 ? current + 1 : current - 1); }
    }, { passive: true });

    goTo(0, false);
  }

  /* ─────────────────────────────────────────
     7. GSAP ANIMACIONES
  ───────────────────────────────────────── */
  function initGSAP() {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);

    /* Evita que ScrollTrigger recalcule (y "salten" las animaciones)
       cuando en mobile aparece/desaparece la barra de direcciones */
    ScrollTrigger.config({ ignoreMobileResize: true });

    /* ── Reveals genéricos ── */
    gsap.utils.toArray('[data-gsap-reveal]').forEach(el => {
      gsap.to(el, {
        opacity: 1, y: 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' },
      });
    });

    /* ── Section titles ── */
    gsap.utils.toArray('.section-title').forEach(el => {
      gsap.fromTo(el, { opacity: 0, y: 30 }, {
        opacity: 1, y: 0, duration: 1, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' },
      });
    });

    /* ── Proceso steps ── */
    gsap.utils.toArray('[data-gsap-step]').forEach((el, i) => {
      gsap.to(el, {
        opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', delay: i * 0.15,
        scrollTrigger: { trigger: '.proceso-steps', start: 'top 80%', toggleActions: 'play none none none' },
      });
    });

    /* ── Proceso connectors ── */
    gsap.utils.toArray('.proceso-connector').forEach((el, i) => {
      gsap.fromTo(el, { scaleX: 0, opacity: 0 }, {
        scaleX: 1, opacity: 0.4, duration: 0.8, ease: 'power2.out',
        transformOrigin: 'left center', delay: i * 0.2 + 0.4,
        scrollTrigger: { trigger: '.proceso-steps', start: 'top 80%' },
      });
    });

    /* ── CTA Band ── */


    /* ── Section counters ── */
    gsap.utils.toArray('.section-counter').forEach(el => {
      gsap.fromTo(el, { opacity: 0 }, {
        opacity: 1, duration: 1, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 90%' },
      });
    });

    /* ── Footer reveal — texto gigante ── */


    ScrollTrigger.refresh();
  }

  /* ─────────────────────────────────────────
     8. MAGNETIC BUTTONS
  ───────────────────────────────────────── */
  function initMagneticButtons() {
    if (!window.matchMedia('(hover: hover)').matches) return;
    document.querySelectorAll('.btn--primary').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width  / 2) * 0.25;
        const y = (e.clientY - r.top  - r.height / 2) * 0.25;
        btn.style.transform = `translate(${x}px,${y}px)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transition = 'transform 0.5s cubic-bezier(0.16,1,0.3,1)';
        btn.style.transform  = '';
        setTimeout(() => { btn.style.transition = ''; }, 500);
      });
    });
  }

  /* ─────────────────────────────────────────
     9. LOGO HOVER SPARKLE
  ───────────────────────────────────────── */
  function initLogoInteraction() {
    const logo = document.querySelector('.nav-logo');
    if (!logo || !window.matchMedia('(hover: hover)').matches) return;
    logo.addEventListener('mouseenter', () => {
      if (document.documentElement.getAttribute('data-theme') !== 'dark') return;
      const glow = logo.querySelector('.brain-light-glow');
      if (glow) glow.style.filter = 'drop-shadow(0 0 12px rgba(255,229,102,0.9)) drop-shadow(0 0 24px rgba(255,229,102,0.5))';
    });
    logo.addEventListener('mouseleave', () => {
      const glow = logo.querySelector('.brain-light-glow');
      if (glow) glow.style.filter = '';
    });
  }

  /* ─────────────────────────────────────────
     10. ACTIVE NAV
  ───────────────────────────────────────── */
  function initActiveNav() {
    const links = [...document.querySelectorAll('.nav-mobile-link')];
    const currentLabel = document.querySelector('.nav-current');
    const sections = [...new Set(links.map(link=>document.querySelector(link.hash)))];
    let current, frame;
    function update() {
      frame = 0;
      const line = innerHeight * .4;
      const section = sections.filter(item=>item.getBoundingClientRect().top <= line).pop() || sections[0];
      if(section===current)return;
      current=section;
      currentLabel.textContent = links.find(link => link.hash === '#' + section.id)?.textContent ?? '';
      links.forEach(link=>{
        if(link.hash==='#'+section.id) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
    }
    function schedule(){frame ||= requestAnimationFrame(update);}
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    update();
  }

  /* ─────────────────────────────────────────
     11. BRAIN LIGHT — intensidad por scroll
  ───────────────────────────────────────── */
  function initBrainScrollEffect() {
    const glow = document.querySelector('.brain-light-glow');
    const rays = document.querySelector('.light-rays');
    if (!glow) return;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (document.documentElement.getAttribute('data-theme') !== 'dark') { ticking = false; return; }
        const max   = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
        glow.style.filter = `drop-shadow(0 0 ${4 + ratio * 14}px rgba(255,229,102,${0.5 + ratio * 0.4}))`;
        if (rays) rays.style.opacity = 0.6 + ratio * 0.4;
        ticking = false;
      });
    }, { passive: true });
  }

  /* ─────────────────────────────────────────
     12. MAIN
  ───────────────────────────────────────── */
  /* ─────────────────────────────────────────
     PHOTO WHEEL + LIGHTBOX
  ───────────────────────────────────────── */
  function initPhotoWheel(openPhoto) {
    const wheel = document.getElementById('photoWheel');
    if (!wheel) return;
    const stage = wheel.querySelector('.photo-wheel-stage');
    const controls = wheel.querySelector('.photo-wheel-controls');
    const slides = Array.from(stage.querySelectorAll('.photo-slide'));
    const captions = ['Psicóloga clínica', 'Cada historia merece ser escuchada', 'Un proceso que construimos juntos', 'Sesiones presenciales y online'];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const count = slides.length;
    if (count < 2) return;

    const wrap = value => ((value % count) + count) % count;
    let position = 0;
    let target = 0;
    let frame = null;
    let lastFrame = null;
    let gesture;
    let suppressClick = false;

    function paint() {
      for (const [index, slide] of slides.entries()) {
        const offset = wrap(index - position + count / 2) - count / 2;
        const angle = offset * 0.94;
        const distance = 1 - Math.cos(angle);
        const x = Math.sin(angle) * 91;
        const opacity = Math.max(0, Math.min(1, (1.92 - Math.abs(offset)) / 0.84));
        slide.style.transform = `translate3d(${x - 50}%, ${distance * 18}%, 0) rotate(${Math.sin(angle) * 24}deg) scale(${1 - distance * 0.46})`;
        slide.style.opacity = opacity;
        slide.style.zIndex = Math.round(100 - distance * 48);
        slide.style.visibility = opacity > 0 ? 'visible' : 'hidden';
      }
    }

    function select() {
      const index = wrap(target);
      const previouslyFocused = slides.includes(document.activeElement);
      slides.forEach((slide, i) => { slide.tabIndex = i === index ? 0 : -1; });
      document.getElementById('photoCaption').textContent = captions[index];
      if (previouslyFocused) slides[index].focus({ preventScroll: true });
    }

    function render(time) {
      frame = null;
      if (gesture?.dragging) {
        paint();
        return;
      }

      const elapsed = lastFrame === null ? 0 : time - lastFrame;
      lastFrame = time;
      const gap = target - position;
      if (reducedMotion.matches || Math.abs(gap) < 0.002) {
        position = target = wrap(target);
        paint();
        select();
        lastFrame = null;
        wheel.classList.remove('is-moving');
        return;
      }

      position += gap * -Math.expm1(-elapsed / 72);
      paint();
      schedule();
    }

    function schedule() {
      if (frame === null) frame = requestAnimationFrame(render);
    }

    function goTo(index) {
      target = index;
      lastFrame = null;
      wheel.classList.add('is-moving');
      schedule();
    }

    function step(direction) {
      if (!gesture?.dragging) goTo(target + direction);
    }

    document.getElementById('photoPrev').addEventListener('click', () => step(-1));
    document.getElementById('photoNext').addEventListener('click', () => step(1));
    wheel.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    });

    stage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, time: event.timeStamp, velocity: 0 };
    });

    stage.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
        if (Math.abs(dy) >= Math.abs(dx)) { gesture = undefined; return; }
        gesture.dragging = true;
        gesture.start = position;
        gesture.pixelsPerPhoto = stage.clientWidth * 0.48;
        stage.setPointerCapture(event.pointerId);
        wheel.classList.add('is-dragging', 'is-moving');
      }

      position = gesture.start - dx / gesture.pixelsPerPhoto;
      const elapsed = Math.max(1, event.timeStamp - gesture.time);
      gesture.velocity = (gesture.lastX - event.clientX) / elapsed / gesture.pixelsPerPhoto;
      gesture.lastX = event.clientX;
      gesture.time = event.timeStamp;
      if (!reducedMotion.matches) schedule();
    });

    function finishGesture(event) {
      if (gesture?.id !== event.pointerId) return;
      const { dragging, velocity, time } = gesture;
      gesture = undefined;
      if (!dragging) return;

      suppressClick = true;
      wheel.classList.remove('is-dragging');
      const inertia = event.type === 'pointerup' && event.timeStamp - time < 90
        ? Math.max(-0.7, Math.min(0.7, velocity * 125))
        : 0;
      goTo(Math.round(position + inertia));
    }

    stage.addEventListener('pointerleave', event => {
      if (!gesture?.dragging) finishGesture(event);
    });
    stage.addEventListener('pointerup', finishGesture);
    stage.addEventListener('pointercancel', finishGesture);
    stage.addEventListener('lostpointercapture', finishGesture);

    stage.addEventListener('click', event => {
      if (suppressClick && event.detail !== 0) { suppressClick = false; return; }
      const index = slides.indexOf(event.target.closest('.photo-slide'));
      if (index < 0) return;
      const offset = wrap(index - target + count / 2) - count / 2;
      if (offset === 0) openPhoto?.(index, slides[index]);
      else goTo(target + offset);
    });

    paint();
    wheel.classList.add('is-ready');
    controls.hidden = false;
  }

  function initLightbox() {
    const lightbox   = document.getElementById('lightbox');
    const lbImg      = document.getElementById('lightboxImg');
    const lbCounter  = document.getElementById('lightboxCounter');
    const lbClose    = document.getElementById('lightboxClose');
    const lbBackdrop = document.getElementById('lightboxBackdrop');
    const lbPrev     = document.getElementById('lightboxPrev');
    const lbNext     = document.getElementById('lightboxNext');
    if (!lightbox || !lbImg) return;

    // Cada carrusel tiene su propio set de fotos — así el visor
    // siempre agranda la foto correcta, aunque sean distintas entre sí.
    const images = Array.from(document.querySelectorAll('.photo-slide .photo-real'));

    // El marquee tiene el track duplicado x2 para el loop infinito, así
    // que tomamos solo las fotos únicas (las no-duplicadas) como fuente,
    // pero dejamos clickeables TODAS las tarjetas (reales y copias),
    // cada una apuntando a su foto real por data-lightbox-index.
    let activeSet = images;
    let current = 0;
    let opener;

    function openAt(idx, set, trigger) {
      opener = trigger;
      activeSet = set || images;
      const total = activeSet.length;
      if (!total) return;
      current = ((idx % total) + total) % total;
      const src = activeSet[current].src;
      const alt = activeSet[current].alt;
      lbImg.src = src;
      lbImg.alt = alt;
      if (lbCounter) lbCounter.textContent = `${current + 1} / ${total}`;
      lightbox.hidden   = false;
      lbClose?.focus({ preventScroll: true });
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => {
        requestAnimationFrame(() => lightbox.classList.add('is-open'));
      });
    }

    function close() {
      lightbox.classList.remove('is-open');
      document.body.style.overflow = '';
      opener?.focus({ preventScroll: true });
      setTimeout(() => { lightbox.hidden = true; }, 450);
    }

    function navTo(idx) {
      const total = activeSet.length;
      if (!total) return;
      lbImg.style.opacity   = '0';
      lbImg.style.transform = 'scale(0.95)';
      setTimeout(() => {
        current = ((idx % total) + total) % total;
        lbImg.src = activeSet[current].src;
        lbImg.alt = activeSet[current].alt;
        if (lbCounter) lbCounter.textContent = `${current + 1} / ${total}`;
        lbImg.style.opacity   = '1';
        lbImg.style.transform = 'scale(1)';
      }, 180);
    }

    lbImg.style.transition = 'opacity 0.18s ease, transform 0.18s ease';

    // Fotos del segundo marquee — reales y copias abren la misma foto real
    const gallery = document.querySelector('.portrait-poem');
    gallery?.addEventListener('click', event => {
      const image = event.target.closest('img[data-lightbox-index]');
      if (!image) return;
      const portraits = [...gallery.querySelectorAll('figure img')];
      openAt(portraits.indexOf(image), portraits, image);
    });

    if (lbClose)    lbClose.addEventListener('click', close);
    if (lbBackdrop) lbBackdrop.addEventListener('click', close);

    if (lbPrev) lbPrev.addEventListener('click', () => navTo(current - 1));
    if (lbNext) lbNext.addEventListener('click', () => navTo(current + 1));

    document.addEventListener('keydown', e => {
      if (lightbox.hidden) return;
      if (e.key === 'Escape')     close();
      if (e.key === 'ArrowLeft')  navTo(current - 1);
      if (e.key === 'ArrowRight') navTo(current + 1);
    });

    let lbTx = 0;
    lightbox.addEventListener('touchstart', e => { lbTx = e.touches[0].clientX; }, { passive: true });
    lightbox.addEventListener('touchend', e => {
      const d = lbTx - e.changedTouches[0].clientX;
      if (Math.abs(d) > 50) navTo(d > 0 ? current + 1 : current - 1);
    }, { passive: true });

    return (index, trigger) => openAt(index, images, trigger);
  }

  /* ─────────────────────────────────────────
     13. LOTTIE — slots opcionales
     Se activan solos cuando el contenedor tiene
     un data-lottie-src con un link .json real.
  ───────────────────────────────────────── */
  /* ─────────────────────────────────────────
     12.6 UN MINUTO PARA TI
     Selector emocional + respiración guiada
  ───────────────────────────────────────── */
  function initLottieSlots() {
    const slots = document.querySelectorAll('[data-lottie-src], [data-lottie-key]');
    if (!slots.length) return;

    function run() {
      slots.forEach(el => {
        if (el.dataset.lottieLoaded) return;

        const key = el.getAttribute('data-lottie-key');
        const src = el.getAttribute('data-lottie-src');
        const embeddedData = key && window.LOTTIE_DATA ? window.LOTTIE_DATA[key] : null;

        if (!embeddedData && !src) return;

        el.dataset.lottieLoaded = 'true';
        el.classList.add('is-active');
        const animation = window.lottie.loadAnimation({
          container: el,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          ...(embeddedData ? { animationData: embeddedData } : { path: src }),
        });
        el._lottieAnimation = animation;

        const requestedSpeed = Number(el.getAttribute('data-lottie-speed'));
        if (Number.isFinite(requestedSpeed) && requestedSpeed > 0) {
          animation.setSpeed(requestedSpeed);
        }
      });
    }

    // Espera a que lottie.min.js (y lottie-data.js) terminen de cargar,
    // en vez de rendirse si todavía no están listos.
    (function waitForLottie(tries) {
      if (window.lottie) { run(); return; }
      if (tries <= 0) return; // CDN no disponible — no rompe nada
      setTimeout(() => waitForLottie(tries - 1), 200);
    })(50); // hasta ~10s de espera
  }

  function initEncuentros() {
    const row = document.querySelector('.encuentros-fila');
    if (!row || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(([entry]) => {
      row.classList.toggle('is-bouncing', entry.intersectionRatio >= 0.35);
    }, { threshold: 0.35 });
    observer.observe(row);
  }

  function main() {
    const letter = document.querySelector('.city-letter');
    letter.addEventListener('submit', event => {
      event.preventDefault();
      const url = new URL(letter.action);
      const name = letter.querySelector('#contact-name').value.trim();
      const mode = letter.querySelector('#contact-mode');
      const preference = mode.selectedIndex ? '\nModalidad: ' + mode.value : '';
      url.searchParams.set('text', 'Hola, Camila. Soy ' + name + '.\n' + letter.elements.text.value.trim() + preference);
      window.location.assign(url.href);
    });
    initHeroTear();
    initEncuentros();

    const aboutCopy = document.querySelector('.sobre-mi-presentacion');
    if (aboutCopy && 'IntersectionObserver' in window && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        aboutCopy.classList.replace('is-waiting', 'is-visible');
        observer.disconnect();
      }, { threshold: 0.28 });
      aboutCopy.classList.add('is-waiting');
      observer.observe(aboutCopy);
    }
    initNav();
    initTestimonios();
    initMagneticButtons();
    initLogoInteraction();
    initActiveNav();
    initBrainScrollEffect();
    initLottieSlots();
    initPhotoWheel(initLightbox());
    waitForGSAP(initGSAP);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
  } else {
    main();
  }

})();
