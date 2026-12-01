(() => {
  const field = document.querySelector('.neural-field');
  const canvas = document.createElement('canvas');
  field.replaceChildren(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, frame = 0, previous = 0, time = 0;
  let gl, clock, aspect, density, camera, poemCamera;
  const chapter = field.parentElement;
  const gallery = chapter.querySelector("#galeria");
  let approach = 0;
  const clamp = value => Math.min(1, Math.max(0, value));
  let progress = 0, aimX = 0, aimY = 0, panX = 0, panY = 0;
  function measureProgress() {
    const rect = chapter.getBoundingClientRect();
    const quote = gallery.getBoundingClientRect();
    const viewport = field.clientHeight;
    progress = clamp(-rect.top / Math.max(1, quote.top - rect.top - viewport));
    approach = clamp((viewport - quote.top) / Math.max(1, viewport + quote.height));
  }
  chapter.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    panX = 2 * event.clientX / innerWidth - 1;
    panY = 2 * event.clientY / innerHeight - 1;
  });
  chapter.addEventListener('pointerleave', () => { panX = panY = 0; });
  addEventListener('scroll', () => { if (visible && !motion.matches) measureProgress(); }, {passive:true});
  function draw(now) {
    frame = 0;
    if (!gl || !visible || document.hidden) { previous = 0; return; }
    const ratio = Math.min(devicePixelRatio, 1.5);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h; gl.viewport(0,0,w,h);
    }
    const dt = previous ? Math.min(now-previous,80)/1000 : 0;
    if (!motion.matches) time += dt;
    const blend = 1 - Math.exp(-5 * dt);
    aimX += (panX - aimX) * blend;
    aimY += (panY - aimY) * blend;
    if (motion.matches) gl.uniform3f(camera,0,0,0);
    else gl.uniform3f(camera,progress,aimX,aimY);
    gl.uniform1f(poemCamera, motion.matches ? 0 : approach);
    previous = now;
    gl.uniform1f(clock,time); gl.uniform1f(aspect,w/h); gl.uniform1f(density,ratio);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS,0,90000);
    if (!motion.matches) schedule();
  }
  function schedule(){ if (visible && !document.hidden && !frame) frame=requestAnimationFrame(draw); }
  function initialize(){
    const context = canvas.getContext('webgl',{alpha:true,antialias:false,powerPreference:'low-power'});
    if (!context) return;
    const program = context.createProgram();
    const vertex = `attribute vec3 position; uniform float clock,aspect,density; uniform vec3 camera; uniform float poemCamera; varying float light;
      void main(){float travel=camera.x;
      float zoom=exp2(1.55*poemCamera);
      float drift=1.-smoothstep(0.,.09,poemCamera);
      float angle=-.34+1.55*travel+drift*(.14*sin(clock*.22)+.18*camera.y); vec3 p=position;
      p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
      float tilt=.22*sin(travel*3.14159)+.10*camera.z*drift;
      p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
      p.xy-=vec2(.12*sin(travel*6.28318)+.06*camera.y*drift,.045*camera.z*drift);
      float depth=1.7/max(.38,1.85-.52*sin(travel*3.14159)-p.z);
      gl_Position=vec4(p.xy*depth*zoom*2.7/vec2(aspect,1.),0.,1.);
      float pulse=pow(.5+.5*cos(length(position-vec3(.2,-.15,.1))*18.-clock*2.2),18.);
      gl_PointSize=clamp(depth*sqrt(zoom)*(1.25+.65*pulse),.8,3.8)*density;
      light=.16+.44*depth+.46*pulse;}`;
    const fragment = `precision mediump float; varying float light; void main(){
      float a=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(mix(vec3(.49,.40,.66),vec3(.98,.78,.68),clamp(light*1.6-.7,0.,1.)),a*.72);}`;
    for (const [type,source] of [[context.VERTEX_SHADER,vertex],[context.FRAGMENT_SHADER,fragment]]) {
      const shader=context.createShader(type); context.shaderSource(shader,source); context.compileShader(shader);
      if (!context.getShaderParameter(shader,context.COMPILE_STATUS)) return;
      context.attachShader(program,shader);
    }
    context.linkProgram(program); if(!context.getProgramParameter(program,context.LINK_STATUS)) return;
    context.useProgram(program);
    const binary = atob(window.neuronGeometry);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    delete window.neuronGeometry;
    context.bindBuffer(context.ARRAY_BUFFER,context.createBuffer());
    context.bufferData(context.ARRAY_BUFFER,bytes,context.STATIC_DRAW);
    const location=context.getAttribLocation(program,'position');
    context.enableVertexAttribArray(location);context.vertexAttribPointer(location,3,context.SHORT,true,0,0);
    context.enable(context.BLEND);context.blendFuncSeparate(context.SRC_ALPHA,context.ONE_MINUS_SRC_ALPHA,context.ONE,context.ONE_MINUS_SRC_ALPHA);
    [clock,aspect,density,camera]=['clock','aspect','density','camera'].map(name=>context.getUniformLocation(program,name));
    poemCamera=context.getUniformLocation(program,'poemCamera');
    gl=context; field.classList.add('geometry-ready'); schedule();
  }
  if (window.neuronGeometry) initialize();
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;previous=0;
    if (visible) measureProgress();
    schedule();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost',()=>{gl=null;field.classList.remove('geometry-ready');});
  motion.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  new ResizeObserver(() => { measureProgress(); schedule(); }).observe(chapter);
  new ResizeObserver(schedule).observe(canvas);
})();
