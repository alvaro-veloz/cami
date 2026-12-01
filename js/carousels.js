(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function initServiceCarousel(folds) {
    const services = [...folds.querySelectorAll('details')];
    const stage = document.createElement('div');
    stage.className = 'service-drum';
    stage.setAttribute('aria-label', folds.dataset.carouselLabel);
    stage.setAttribute('role', 'group');
    const count = services.length;
    let turn = 0;
    let position = 0;
    let destination = 0;
    let opened = services.findIndex(service => service.open);
    let frameId = 0;
    let timer;
    let autoplayEnabled = true;
    let carouselVisible = false;
    let gesture;
    let suppressClick = false;
    const wrap = value => ((value % count) + count) % count;
    const faces = services.map((service, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-controls', service.id);
      const title = document.createElement('span');
      title.textContent = service.querySelector('summary').textContent;
      button.append(title);
      button.addEventListener('click', () => {
        stopAutoplay();
        const nearest = Math.round(position);
        let distance = wrap(index - nearest);
        if (distance > count / 2) distance -= count;
        opened = opened === index ? -1 : index;
        settle(nearest + distance);
      });
      stage.append(button);
      return button;
    });

    function draw(value) {
      position = value;
      const radius = Math.min(stage.clientWidth * .37, 360);
      faces.forEach((face, index) => {
        const angle = (index - value) * 360 / count;
        const depth = Math.cos(angle * Math.PI / 180);
        face.style.transform = 'translate(-50%,-50%) rotateY(' + angle + 'deg) translateZ(' + radius + 'px)';
        face.firstElementChild.style.transform = depth < 0 ? 'rotateY(180deg)' : 'none';
        face.style.opacity = String(.68 + .3 * depth);
        face.style.zIndex = String(Math.round(10 + 8 * depth));
      });
    }

    function stopAutoplay() {
      autoplayEnabled = false;
      clearTimeout(timer);
    }

    function scheduleAutoplay() {
      clearTimeout(timer);
      if (autoplayEnabled && carouselVisible && !document.hidden && !reduced.matches && !gesture &&
          !frameId && !folds.querySelector(':focus-visible')) {
        timer = setTimeout(() => settle(turn + 1, 700), 1650);
      }
    }

    function commit() {
      turn = destination;
      if (opened !== wrap(turn)) opened = -1;
      faces.forEach((face, index) => {
        const active = index === wrap(turn);
        face.setAttribute('aria-expanded', String(index === opened));
        face.tabIndex = active ? 0 : -1;
        services[index].open = index === opened;
      });
      scheduleAutoplay();
    }

    function settle(target, duration = 420) {
      cancelAnimationFrame(frameId);
      clearTimeout(timer);
      frameId = 0;
      destination = target;
      if (reduced.matches || Math.abs(position - target) < .001) {
        draw(target);
        commit();
        return;
      }
      const origin = position;
      const started = performance.now();
      function animate(now) {
        frameId = 0;
        const progress = Math.min(1, (now - started) / duration);
        draw(origin + (target - origin) * (1 - (1 - progress) ** 3));
        if (progress === 1) commit();
        else frameId = requestAnimationFrame(animate);
      }
      frameId = requestAnimationFrame(animate);
    }

    stage.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      stopAutoplay();
      const target = destination + (event.key === 'ArrowRight' ? 1 : -1);
      faces[wrap(target)].focus({preventScroll:true});
      settle(target);
    });

    stage.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      stopAutoplay();
      destination = Math.round(position);
      cancelAnimationFrame(frameId);
      frameId = 0;
      gesture = { id:event.pointerId, x:event.clientX, y:event.clientY, origin:position, dragging:false };
    });

    stage.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const delta = gesture.x - event.clientX;
      if (!gesture.dragging) {
        if (Math.abs(delta) < 8 || Math.abs(delta) < Math.abs(event.clientY - gesture.y)) return;
        gesture.dragging = true;
        stage.setPointerCapture(event.pointerId);
        stage.classList.add('dragging');
      }
      draw(gesture.origin + delta / Math.max(120, stage.clientWidth * .48));
    });

    function finishGesture(event) {
      if (gesture?.id !== event.pointerId) return;
      const dragged = gesture.dragging;
      suppressClick = dragged;
      stage.classList.remove('dragging');
      gesture = undefined;
      const target = event.type === 'pointercancel' ? turn : dragged ? Math.round(position) : destination;
      settle(target);
    }
    window.addEventListener('pointerup', finishGesture);
    stage.addEventListener('pointercancel', finishGesture);
    stage.addEventListener('click', event => {
      if (suppressClick && event.detail) event.stopImmediatePropagation();
      suppressClick = false;
    }, true);

    folds.prepend(stage);
    folds.classList.add('drum-ready');
    draw(0);
    commit();
    new ResizeObserver(() => draw(position)).observe(stage);
    new IntersectionObserver(([entry]) => {
      carouselVisible = entry.isIntersecting;
      scheduleAutoplay();
    }, {threshold:.25}).observe(stage);
    folds.addEventListener('focusin', () => {
      if (frameId && !gesture) settle(Math.round(position));
      scheduleAutoplay();
    });
    folds.addEventListener('focusout', () => queueMicrotask(scheduleAutoplay));
    document.addEventListener('visibilitychange', scheduleAutoplay);
    reduced.addEventListener('change', () => settle(destination));
  }

  document.querySelectorAll('.service-folds').forEach(initServiceCarousel);

  const poem=document.querySelector('.portrait-poem');
  const rows=[...poem.querySelectorAll('.portrait-line')];
  let frame=0,visible=false;
  function renderGallery(){
    frame=0;
    const box=poem.getBoundingClientRect();
    const progress=Math.max(0,Math.min(1,(innerHeight-box.top)/(innerHeight+box.height)));
    rows.forEach((row,index)=>{
      const photos=row.querySelectorAll('figure');
      photos.forEach((photo,i)=>{
        const phase=i*360/photos.length+[48,-37,17][index]+(reduced.matches?0:(progress-.5)*165);
        const angle=phase*Math.PI/180;
        const depth=Math.cos(angle);
        const x=Math.sin(angle)*row.clientWidth*.39;
        const y=depth*row.clientHeight*.34;
        photo.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) perspective(850px) rotateY('+(-Math.sin(angle)*62)+'deg) rotateZ('+Math.sin(angle)*5+'deg) scale('+(.77+.25*depth)+')';
        photo.style.zIndex=depth>.22?'3':'1';
        photo.style.filter='brightness('+(.85+.15*depth)+')';
      });
    });
  }
  function requestGallery(){if(visible&&!frame)frame=requestAnimationFrame(renderGallery);}
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;requestGallery();}).observe(poem);
  new ResizeObserver(requestGallery).observe(poem);
  reduced.addEventListener('change',requestGallery);
  window.addEventListener('scroll',requestGallery,{passive:true});
  // Optional local portraits. Keep the file order even when images load out of order.
  const extras = Array.from({length: 10}, (_, index) => 17 + index);
  const loadExtras = new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    extras.forEach((number, index) => {
      const image = new Image();
      image.alt = 'Camila Bento';
      image.decoding = 'async';
      image.onload = () => {
        const row = rows[index % rows.length];
        const figure = document.createElement('figure');
        figure.className = 'photo-marquee-card';
        figure.dataset.photoNumber = number;
        image.dataset.lightboxIndex = '';
        const next = [...row.querySelectorAll('[data-photo-number]')].find(item => Number(item.dataset.photoNumber) > number);
        figure.append(image);
        row.insertBefore(figure, next || null);
        renderGallery();
      };
      image.src = 'img/foto-' + number + '.jpg';
    });
  }, {rootMargin:'300px'});
  loadExtras.observe(poem);
  renderGallery();
})();
