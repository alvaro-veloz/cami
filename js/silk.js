/* One woven surface shares the scroll space of services and process. */
(() => {
  const chapter = document.querySelector('.silk-chapter');
  if (!chapter) return;
  const canvas = chapter.querySelector('canvas');
  const gl = canvas.getContext('webgl', { alpha:true, antialias:true, powerPreference:'low-power' });
  if (!gl) return;
  const vertex = `
    attribute vec2 uv;
    uniform float time, form, scroll, aspect, lightMode;
    uniform vec2 pointer;
    varying vec4 tint;
    void main(){
      float u=uv.x, v=uv.y, t=time*.23;
      float angle=u*3.5+t*.24+form*.67;
      float twist=angle+v*.42*sin(2.3*u+t)+scroll*1.5;
      float radius=.61+.21*v+.12*cos(3.*angle+form);
      vec3 p=vec3(radius*cos(angle),radius*sin(angle),.37*sin(2.*angle+t));
      p+=v*vec3(.17*sin(twist),.23*cos(2.*twist),.39*cos(twist));
      p.y+=.065*sin(9.*u+2.*v+t)*(1.-v*v);
      float tilt=.57+pointer.y*.12;
      p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
      p.x+=pointer.x*.08+scroll*.18;
      float depth=1.15/(1.55-p.z*.48);
      gl_Position=vec4(p.x*depth/aspect,p.y*depth,0.,1.);
      float shine=.5+.5*sin(twist*2.+v*1.6);
      vec3 silk=mix(vec3(.51,.39,.57),vec3(.99,.82,.61),shine);
      silk=mix(silk,silk*.42,lightMode);
      tint=vec4(silk,.22+.57*shine*shine);
    }`;
  const fragment='precision mediump float; varying vec4 tint; void main(){ gl_FragColor=tint; }';
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return;
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  // Duplicate endpoints join adjacent threads without drawing across the fabric.
  const vertices=[];
  for(let row=0;row<78;row++){
    for(let column=0;column<150;column++){
      const u=(row%2 ? 149-column : column)/149*2-1;
      vertices.push(u,row/77*2-1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  const uv=gl.getAttribLocation(program,'uv');
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const uniform=name=>gl.getUniformLocation(program,name);
  const [time,form,scroll,aspect,pointer,light]=['time','form','scroll','aspect','pointer','lightMode'].map(uniform);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false, frame=0, previous=0, clock=0, choice=0, current=0, x=0,y=0,px=0,py=0;
  function draw(now){
    frame=0;
    if(!active||document.hidden) return;
    const dt=Math.min((now-(previous||now))/1000,.05);
    previous=now;
    const ease=reduced.matches?1:1-Math.exp(-dt*5);
    current+=(choice-current)*ease;
    px+=(x-px)*ease; py+=(y-py)*ease;
    if(!reduced.matches) clock+=dt;
    gl.uniform1f(time,reduced.matches?0:clock);
    gl.uniform1f(form,current);
    gl.uniform1f(scroll,reduced.matches?0:Math.min(1,Math.max(0,-chapter.getBoundingClientRect().top/Math.max(1,chapter.offsetHeight-innerHeight))));
    gl.uniform2f(pointer,reduced.matches?0:px,reduced.matches?0:py);
    gl.uniform1f(light,document.documentElement.dataset.theme==='light'?1:0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.LINE_STRIP,0,vertices.length/2);
    if(!reduced.matches) schedule();
  }
  function schedule(){ if(active&&!frame&&!document.hidden) frame=requestAnimationFrame(draw); }
  function resize(){
    const box=canvas.getBoundingClientRect(), ratio=Math.min(devicePixelRatio,1.5);
    canvas.width=Math.max(1,Math.round(box.width*ratio));
    canvas.height=Math.max(1,Math.round(box.height*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(aspect,canvas.width/canvas.height);
    schedule();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{ active=entry.isIntersecting; previous=0; schedule(); }).observe(chapter);
  chapter.querySelectorAll('.service-folds details').forEach((item,index)=>item.addEventListener('toggle',()=>{if(item.open){choice=index;schedule();}}));
  chapter.addEventListener('pointermove',e=>{x=e.clientX/innerWidth*2-1;y=e.clientY/innerHeight*2-1;},{passive:true});
  chapter.addEventListener('pointerleave',()=>{x=y=0;});
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',schedule);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  canvas.addEventListener('webglcontextlost',()=>{active=false;chapter.classList.remove('has-silk');});
  const stage=canvas.parentElement;
  const mobile=matchMedia('(max-width:680px)');
  function positionStage(){
    const parent=mobile.matches ? chapter.querySelector('.service-edition') : chapter;
    parent.prepend(stage);
  }
  mobile.addEventListener('change',positionStage);
  positionStage();
  chapter.classList.add('has-silk');
  resize();
})();
