(() => {
  const field = document.querySelector('.neural-field');
  const canvas = document.createElement('canvas');
  field.replaceChildren(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, started = false, frame = 0, previous = 0, time = 0;
  let gl, clock, aspect, density;
  function draw(now) {
    frame = 0;
    if (!gl || !visible || document.hidden) { previous = 0; return; }
    const ratio = Math.min(devicePixelRatio, 1.5);
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h; gl.viewport(0,0,w,h);
    }
    if (!motion.matches && previous) time += Math.min(now-previous,80)/1000;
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
    const vertex = `attribute vec3 position; uniform float clock,aspect,density; varying float light;
      void main(){float angle=.32*sin(clock*.16); vec3 p=position;
      p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
      float depth=1.7/(1.85-p.z); gl_Position=vec4(p.xy*depth*2.7/vec2(aspect,1.),0.,1.);
      gl_PointSize=clamp(depth*1.7,.9,3.)*density;
      light=.32+.48*depth+.23*pow(.5+.5*sin(11.*position.x+13.*position.y-clock*1.6),8.);}`;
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
    const bytes=Uint8Array.from(atob(window.neuronGeometry), c=>c.charCodeAt(0));
    delete window.neuronGeometry;
    context.bindBuffer(context.ARRAY_BUFFER,context.createBuffer());
    context.bufferData(context.ARRAY_BUFFER,bytes,context.STATIC_DRAW);
    const location=context.getAttribLocation(program,'position');
    context.enableVertexAttribArray(location);context.vertexAttribPointer(location,3,context.SHORT,true,0,0);
    context.enable(context.BLEND);context.blendFuncSeparate(context.SRC_ALPHA,context.ONE_MINUS_SRC_ALPHA,context.ONE,context.ONE_MINUS_SRC_ALPHA);
    [clock,aspect,density]=['clock','aspect','density'].map(name=>context.getUniformLocation(program,name));
    gl=context; field.classList.add('geometry-ready'); schedule();
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;previous=0;
    if(visible && !started){started=true;const script=document.createElement('script');script.src='js/neuron-geometry.js';script.onload=initialize;document.head.append(script);}
    schedule();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost',()=>{gl=null;field.classList.remove('geometry-ready');});
  motion.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  new ResizeObserver(schedule).observe(canvas);
})();
