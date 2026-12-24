(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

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
        const y=depth*photo.offsetHeight*.07;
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
  renderGallery();
})();
