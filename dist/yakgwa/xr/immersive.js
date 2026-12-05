(() => {
  const enter = document.querySelector("#xr-enter");
  const status = document.querySelector("#xr-status");
  const sound = window.SeoulSound;
  const W = 1200, H = 750, width = 1.16, height = width * H / W, depth = 1.45;
  const actions = [
    {id:"package", x:70, y:125, w:344, h:392, go: () => sound.toggle()},
    {id:"previous", x:64, y:566, w:216, h:115, label:"이전", go: () => sound.step(-1)},
    {id:"play", x:298, y:566, w:300, h:115, go: () => sound.toggle()},
    {id:"next", x:616, y:566, w:216, h:115, label:"다음", go: () => sound.step(1)},
    {id:"exit", x:883, y:566, w:253, h:115, label:"닫기", go: () => active?.end()}
  ];
  let active = null;
  let supported;
  const discover = async () => {
    try { supported = Boolean(await navigator.xr?.isSessionSupported("immersive-ar")); }
    catch { supported = false; }
    enter.setAttribute("aria-label", supported ? "Android XR 공간에서 열기" : "XR 기기 연결 안내");
  };
  discover();
  navigator.xr?.addEventListener("devicechange", discover);

  const music = document.querySelector("#music");
  let context, source, panner;
  function prepareAudio() {
    try {
      context ??= new AudioContext();
      context.resume().catch(() => {});
    } catch { /* The shared media element also plays directly. */ }
  }
  function enableSpatialAudio() {
    if (context?.state !== "running") return;
    try {
      panner = new PannerNode(context, {panningModel:"HRTF", rolloffFactor:0,
        positionX:-.35, positionY:.05, positionZ:-depth});
      source ??= context.createMediaElementSource(music);
      source.disconnect();
      source.connect(panner).connect(context.destination);
    } catch {
      disableSpatialAudio();
    }
  }
  function disableSpatialAudio() {
    panner?.disconnect();
    panner = null;
    if (source) {
      source.disconnect();
      source.connect(context.destination);
    }
  }
  music.addEventListener("play", () => {
    if (context?.state === "suspended") context.resume().catch(() => {});
  });
  function positionSound(pose) {
    if (!panner) return;
    // Translate the package's fixed location into the listener's moving head space.
    const m=pose.transform.inverse.matrix;
    const x=-.35, y=.05, z=-depth;
    panner.positionX.value=m[0]*x+m[4]*y+m[8]*z+m[12];
    panner.positionY.value=m[1]*x+m[5]*y+m[9]*z+m[13];
    panner.positionZ.value=m[2]*x+m[6]*y+m[10]*z+m[14];
  }

  function makePanel() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const box = (x,y,w,h,r,color) => {
      ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fillStyle=color; ctx.fill();
    };
    const label = (text,x,y,size,color,weight=500) => {
      ctx.font = weight + " " + size + 'px "Apple SD Gothic Neo", Roboto, sans-serif';
      ctx.fillStyle=color; ctx.fillText(text,x,y);
    };
    function draw(hover) {
      const track = sound.tracks[sound.index];
      const img = track.packageImage;
      ctx.clearRect(0,0,W,H);
      box(0,0,W,H,46,"#163e35");
      label("서울약과 소리 산책",64,78,43,"#fff7e4",700);
      ctx.textAlign="right"; label("서울시 문화체험 앱 · 목업",1142,73,28,"#c8d5bd"); ctx.textAlign="left";
      box(54,98,1092,2,1,"#5a7669");
      box(70,125,344,392,24,hover==="package"?"#fbd490":"#ded8bb");
      if(img.complete && img.naturalWidth) {
        const scale = Math.min(280/img.naturalWidth,350/img.naturalHeight);
        const w=img.naturalWidth*scale, h=img.naturalHeight*scale;
        ctx.drawImage(img,242-w/2,321-h/2,w,h);
      }
      const place=window.SeoulPlaces.byId.get(track.id);
      label(place.label+" · "+place.name,454,174,36,"#f4ca78",650);
      label(track.title,454,247,54,"#fff7e4",750);
      label(track.edition+" · 3D 친구 "+window.SeoulFriends.names[place.friend],454,297,28,"#d3ddcc");
      let baseline=363;
      for(const sentence of place.lines){
        let line="";
        for(const word of sentence.split(" ")){
          const next=line ? line+" "+word : word;
          ctx.font='500 27px sans-serif';
          if(line && ctx.measureText(next).width>674){label(line,454,baseline,27,"#fff7e4");baseline+=34;line=word;}
          else line=next;
        }
        label(line,454,baseline,27,"#fff7e4");baseline+=34;
      }
      actions.slice(1).forEach(item => {
        const primary=item.id==="play";
        box(item.x,item.y,item.w,item.h,32,hover===item.id?"#ffdf99":primary?"#f1c474":"#31594d");
        ctx.textAlign="center";
        label(primary ? (sound.playing?"일시정지":"재생") : item.label,item.x+item.w/2,item.y+72,40,
          primary||hover===item.id?"#173b31":"#fff7e4",700);
        ctx.textAlign="left";
      });
    }
    return {canvas,draw};
  }

  // The panel stays in the real room. Input rays and rendered vertices share these panel coordinates.
  function hitTest(rayPose) {
    if (!rayPose) return null;
    const m=rayPose.transform.matrix;
    const dz=-m[10];
    if(dz>=-0.0001) return null;
    const t=(-depth-m[14])/dz;
    if(t<0) return null;
    const x=((m[12]-m[8]*t)/width+.5)*W;
    const y=(.5-(m[13]-m[9]*t)/height)*H;
    return actions.find(a=>x>=a.x && x<=a.x+a.w && y>=a.y && y<=a.y+a.h);
  }

  function makeRenderer(gl) {
    const vertex = 'attribute vec2 corner; uniform mat4 view; uniform mat4 projection; uniform vec3 panel; varying vec2 uv; void main(){ uv=vec2(corner.x+.5,.5-corner.y); gl_Position=projection*view*vec4(corner*panel.xy,panel.z,1.); }';
    const fragment = 'precision mediump float; varying vec2 uv; uniform sampler2D sheet; void main(){ vec4 c=texture2D(sheet,uv); if(c.a<.01) discard; gl_FragColor=c; }';
    const program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error("shader");
      gl.attachShader(program,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error("program");
    gl.useProgram(program);
    const buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,.5,-.5,-.5,.5,.5,.5,-.5]),gl.STATIC_DRAW);
    const corner=gl.getAttribLocation(program,"corner");
    gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    const texture=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const key of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.uniform3f(gl.getUniformLocation(program,"panel"),width,height,-depth);
    const projection=gl.getUniformLocation(program,"projection"),view=gl.getUniformLocation(program,"view");
    const panel=makePanel();
    const friends=window.SeoulFriends, model=friends.create(gl);
    const modelPose=friends.pose(.72,-.19,-1.42,.26,-.15);
    let last="";
    return {
      draw(frame,layer,hover) {
        const track=sound.tracks[sound.index];
        model.select(window.SeoulPlaces.byId.get(track.id).friend);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        const key=[sound.index,sound.playing,track.packageImage.complete,hover].join("/");
        if(key!==last) {
          panel.draw(hover);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,panel.canvas);
          last=key;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer); gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        for(const eye of frame.views) {
          const v=layer.getViewport(eye);
          gl.viewport(v.x,v.y,v.width,v.height);
          gl.disable(gl.DEPTH_TEST); gl.useProgram(program);
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
          gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.uniformMatrix4fv(projection,false,eye.projectionMatrix);
          gl.uniformMatrix4fv(view,false,eye.transform.inverse.matrix);
          gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
          model.draw(friends.multiply(eye.projectionMatrix,friends.multiply(eye.transform.inverse.matrix,modelPose)));
        }
      },
      dispose() {
        model.dispose(); gl.deleteProgram(program); gl.deleteBuffer(buffer); gl.deleteTexture(texture);
      }
    };
  }

  async function run(session) {
    let renderer, space;
    const canvas=document.createElement("canvas");
    let gl;
    session.addEventListener("end", () => {
      disableSpatialAudio();
      renderer?.dispose();
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      if(active===session) active=null;
      enter.disabled=false;
      status.textContent="공간 체험을 마쳤어요. 화면에서 이어서 들을 수 있어요.";
    },{once:true});
    gl=canvas.getContext("webgl",{alpha:true,antialias:true,xrCompatible:true});
    if(!gl) throw Error("webgl");
    await gl.makeXRCompatible();
    renderer=makeRenderer(gl);
    const layer=new XRWebGLLayer(session,gl,{alpha:true});
    session.updateRenderState({baseLayer:layer});
    const base=await session.requestReferenceSpace("local");
    enableSpatialAudio();
    base.addEventListener("reset",()=>{space=null;});
    session.addEventListener("select",e=>{
      if(!space) return;
      const action=hitTest(e.frame.getPose(e.inputSource.targetRaySpace,space));
      action?.go();
    });
    function renderFrame(time,frame) {
      if(active!==session) return;
      session.requestAnimationFrame(renderFrame);
      if(!space) {
        const initial=frame.getViewerPose(base);
        if(!initial) return;
        const m=initial.transform.matrix;
        const yaw=Math.atan2(m[8],m[10]);
        space=base.getOffsetReferenceSpace(new XRRigidTransform({x:m[12],y:m[13],z:m[14]},
          {x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}));
      }
      const pose=frame.getViewerPose(space);
      if(!pose) return;
      positionSound(pose);
      let hover;
      for(const input of session.inputSources) {
        const hit=hitTest(frame.getPose(input.targetRaySpace,space));
        if(hit) { hover=hit.id; break; }
      }
      renderer.draw(pose,layer,hover);
    }
    session.requestAnimationFrame(renderFrame);
  }

  enter.addEventListener("click", async () => {
    if(active) return;
    if(!navigator.xr || supported===false) {
      status.textContent="몰입형 보기는 Android XR 헤드셋의 Chrome에서 열 수 있어요. 지금은 포장 이미지를 눌러 음악을 들어보세요.";
      return;
    }
    enter.disabled=true;
    let session;
    try {
      const requested=navigator.xr.requestSession("immersive-ar");
      prepareAudio();
      session=await requested;
      active=session;
      await run(session);
      status.textContent="공간 체험 중입니다.";
    } catch(error) {
      if(session) await session.end().catch(()=>{});
      enter.disabled=false;
      status.textContent=error.name==="NotAllowedError" ? "공간 체험 권한을 허용한 뒤 다시 열어 주세요." : "공간 모드를 열 수 없어요. 화면의 패키지를 눌러 체험해 보세요.";
    }
  });
})();
