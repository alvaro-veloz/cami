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
     10. ACTIVE NAV
  ───────────────────────────────────────── */
  function initActiveNav() {
    const links = [...document.querySelectorAll('.menu-link')];
    const currentLabel = document.querySelector('.nav-current');
    const sections = [...new Set(links.map(link=>document.querySelector(link.hash)))];
    let current, frame;
    function update() {
      frame = 0;
      const line = innerHeight * .4;
      // El hero cubre a «Sobre mí» hasta que la grieta termina de abrirse.
      const heroCovers = sections[0].getBoundingClientRect().bottom > innerHeight * 1.35;
      const section = heroCovers ? sections[0] : sections.filter(item=>item.getBoundingClientRect().top <= line).pop() || sections[0];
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
     12. MAIN
  ───────────────────────────────────────── */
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

  function main() {
    initTestimonios();
    initMagneticButtons();
    initActiveNav();
    initLottieSlots();
    waitForGSAP(initGSAP);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
  } else {
    main();
  }

})();
