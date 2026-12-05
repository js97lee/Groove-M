(() => {
  const base=new URL("friends/",document.currentScript.src);
  const names={hechi:"해치",joo:"주작",moo:"현무",young:"청룡",hou:"백호"};
  const cache=new Map();
  const file=(id,ext)=>new URL(id+"."+ext,base).href;
  // These local GLBs each contain one indexed, textured primitive and an embedded JPEG.
  async function decode(id) {
    const response=await fetch(file(id,"glb"));
    if(!response.ok) throw Error("model");
    const raw=await response.arrayBuffer(), dv=new DataView(raw);
    const jsonLength=dv.getUint32(12,true);
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,jsonLength)));
    const start=28+jsonLength, primitive=doc.meshes[0].primitives[0];
    function accessor(index,Type,components) {
      const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
      return new Type(raw,start+(v.byteOffset||0)+(a.byteOffset||0),a.count*components);
    }
    const tex=doc.bufferViews[doc.images[0].bufferView],pos=doc.accessors[primitive.attributes.POSITION];
    const image=new Image();
    const url=URL.createObjectURL(new Blob([new Uint8Array(raw,start+tex.byteOffset,tex.byteLength)],{type:"image/jpeg"}));
    try {
      image.src=url; await image.decode();
    } finally {URL.revokeObjectURL(url);}
    return {vertices:accessor(primitive.attributes.POSITION,Float32Array,3),
      uv:accessor(primitive.attributes.TEXCOORD_0,Float32Array,2),
      indices:accessor(primitive.indices,Uint16Array,1),image,
      span:Math.hypot(pos.max[0]-pos.min[0],pos.max[2]-pos.min[2])};
  }
  function load(id) {
    if(!cache.has(id)) cache.set(id,decode(id).catch(e=>{cache.delete(id);throw e;}));
    return cache.get(id);
  }
  function multiply(a,b) {
    const c=new Float32Array(16);
    for(let col=0;col<4;col++) for(let row=0;row<4;row++) {
      c[4*col+row]=a[row]*b[col*4]+a[4+row]*b[col*4+1]+a[8+row]*b[col*4+2]+a[12+row]*b[col*4+3];
    }
    return c;
  }
  function pose(x,y,z,s,yaw) {
    const c=Math.cos(yaw)*s,t=Math.sin(yaw)*s;
    return new Float32Array([c,0,-t,0,0,s,0,0,t,0,c,0,x,y,z,1]);
  }
  function create(gl,onChange=()=>{}) {
    const pr=gl.createProgram();
    for(const [type,code] of [
      [gl.VERTEX_SHADER,"attribute vec3 pos;attribute vec2 uv;uniform mat4 mvp;varying vec2 v;void main(){v=uv;gl_Position=mvp*vec4(pos,1.0);}"],
      [gl.FRAGMENT_SHADER,"precision mediump float;uniform sampler2D atlas;varying vec2 v;void main(){gl_FragColor=texture2D(atlas,v);}"]
    ]) {
      const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error("shader");
      gl.attachShader(pr,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error("shader link");
    const pos=gl.getAttribLocation(pr,"pos"),uv=gl.getAttribLocation(pr,"uv"),mvp=gl.getUniformLocation(pr,"mvp");
    const points=gl.createBuffer(),coords=gl.createBuffer(),elements=gl.createBuffer(),texture=gl.createTexture();
    let id=null,model=null,disposed=false;
    function upload(target,buffer,values) {gl.bindBuffer(target,buffer);gl.bufferData(target,values,gl.STATIC_DRAW);}
    return {
      get span(){return model?.span||1;},
      async select(next) {
        if(id===next||disposed) return;
        id=next;model=null;onChange(false);
        try {
          const data=await load(next);
          if(disposed||next!==id)return;
          upload(gl.ARRAY_BUFFER,points,data.vertices);upload(gl.ARRAY_BUFFER,coords,data.uv);
          upload(gl.ELEMENT_ARRAY_BUFFER,elements,data.indices);
          gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,data.image);
          for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
          for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
          model=data;onChange(true);
        }catch{if(next===id&&!disposed)onChange(false);}
      },
      draw(matrix) {
        if(!model||disposed) return;
        gl.enable(gl.DEPTH_TEST);gl.useProgram(pr);
        gl.bindBuffer(gl.ARRAY_BUFFER,points);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,coords);gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.uniformMatrix4fv(mvp,false,matrix);gl.drawElements(gl.TRIANGLES,model.indices.length,gl.UNSIGNED_SHORT,0);
        gl.disableVertexAttribArray(pos);gl.disableVertexAttribArray(uv);
      },
      dispose(){
        disposed=true;gl.deleteTexture(texture);gl.deleteProgram(pr);
        for(const b of [points,coords,elements])gl.deleteBuffer(b);
      }
    };
  }
  window.SeoulFriends={create,multiply,pose,names};
  const figure=document.querySelector("[data-seoul-friend]");
  if(!figure)return;
  const canvas=figure.querySelector("canvas"),poster=figure.querySelector("img"),rotate=figure.querySelector("button");
  let yaw=0,gl,renderer,held=null,current;
  function paint(){
    if(!renderer||canvas.hidden)return;
    const r=canvas.getBoundingClientRect(),dpi=Math.min(devicePixelRatio||1,2);
    const w=Math.max(1,Math.round(r.width*dpi)),h=Math.max(1,Math.round(r.height*dpi));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const scale=Math.min(1.75,1.9*(w/h)/renderer.span),sx=scale*h/w;
    const projection=new Float32Array([sx,0,0,0,0,scale,0,0,0,0,-.48,0,0,-.5*scale,0,1]);
    renderer.draw(multiply(projection,pose(0,0,0,1,yaw)));
  }
  try {
    gl=canvas.getContext("webgl",{alpha:true,antialias:true});
    if(gl)renderer=create(gl,ready=>{canvas.hidden=!ready;poster.hidden=ready;rotate.disabled=!ready;if(ready)paint();});
  }catch{renderer=null;}
  rotate.addEventListener("click",()=>{yaw+=Math.PI/4;paint();});
  canvas.addEventListener("pointerdown",e=>{held=e.clientX;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(held!==null){yaw+=(e.clientX-held)*.017;held=e.clientX;paint();}});
  canvas.addEventListener("lostpointercapture",()=>{held=null;});
  canvas.addEventListener("keydown",e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();yaw+=(e.key==="ArrowRight"?1:-1)*Math.PI/8;paint();}
  });
  new ResizeObserver(paint).observe(figure);
  function update(place){
    if(current===place.friend)return;
    current=place.friend;yaw=0;
    figure.querySelector("strong").textContent=names[current];
    figure.querySelector(".model-file").href=file(current,"glb");
    poster.src=file(current,"webp");poster.alt=names[current]+" 캐릭터 정면";
    canvas.setAttribute("aria-label",names[current]+" 3D 모델. 드래그하거나 좌우 방향키로 회전");
    renderer?.select(current);
  }
  window.addEventListener("seoul-place",e=>update(e.detail));
  update(window.SeoulPlaces.byId.get(document.querySelector("[data-place-card=main]").dataset.current));
})();
