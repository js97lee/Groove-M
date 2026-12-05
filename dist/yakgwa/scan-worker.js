// jsfeat's browser build exposes its namespace on window, including inside this worker.
self.window = self;
importScripts("./jsfeat.min.js", "./recognition.js", "./color-scan.js");
let bank;
async function readPatterns() {
  const response = await fetch("./patterns.json");
  if (!response.ok) throw new Error("patterns");
  return (await response.json()).map(pack => ({
    id:pack.id,
    levels:pack.levels.map(level => {
      const points=[];
      for(let i=0;i<level.xy.length;i+=2) points.push({x:level.xy[i]/1000,y:level.xy[i+1]/1000});
      const bytes=Uint8Array.from(atob(level.bits),char=>char.charCodeAt(0));
      const samples=[];
      for(let y=.43;y<.92;y+=.045) for(let x=.09;x<.94;x+=.065) samples.push([x,y,level.samples[samples.length]]);
      return {points,words:new Uint32Array(bytes.buffer),samples};
    })
  }));
}
self.onmessage = async ({data}) => {
  try {
    if (data.type==="init") {
      bank=await readPatterns();
      self.postMessage({type:"ready"});
    } else if (bank && data.type==="frame") {
      const pixels=new Uint8Array(data.buffer);
      const frame=PackageRecognition.features(pixels,data.width,data.height,450);
      const id=PackageRecognition.identify(frame,bank);
      self.postMessage({type:"result",id,color:id ? null : centeredColor(pixels,data.width,data.height)});
    }
  } catch { self.postMessage({type:"error"}); }
};
