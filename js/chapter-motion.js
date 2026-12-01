(() => {
  const section = document.querySelector('#proceso');
  const track = section.querySelector('.proceso-steps');
  const steps = [...track.querySelectorAll('.proceso-step')];
  const horizontal = matchMedia('(min-width: 769px) and (min-height: 540px) and (prefers-reduced-motion: no-preference)');
  let travel = 0;
  let frame = 0;
  function paint() {
    frame = 0;
    if (!section.classList.contains('horizontal-story') || !travel) return;
    const offset = Math.min(travel, Math.max(0, -section.getBoundingClientRect().top));
    track.style.transform = 'translate3d(' + -offset + 'px,0,0)';
    steps.forEach(step => {
      const distance = Math.abs(step.offsetLeft - offset) / track.clientWidth;
      step.style.setProperty('--presence', Math.max(.38, 1 - distance * .68));
    });
  }
  function measure() {
    section.classList.toggle('horizontal-story', horizontal.matches);
    const stage = track.parentElement;
    const fits = horizontal.matches && stage.scrollHeight <= stage.clientHeight + 1 &&
      section.querySelector('.proceso-header').offsetHeight + track.offsetHeight + 100 <= stage.clientHeight;
    section.classList.toggle('horizontal-story', fits);
    if (fits) {
      travel = steps.at(-1).offsetLeft - steps[0].offsetLeft;
      section.style.setProperty('--travel', travel + 'px');
      paint();
    } else {
      travel = 0;
      track.style.removeProperty('transform');
      section.style.removeProperty('--travel');
    }
  }
  function schedule() { if (horizontal.matches && !frame) frame = requestAnimationFrame(paint); }
  addEventListener('scroll', schedule, {passive:true});
  addEventListener('resize', measure);
  horizontal.addEventListener('change', measure);
  document.fonts?.ready.then(measure);
  measure();
})();
