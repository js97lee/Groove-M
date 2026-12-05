// ORB correspondences are checked against a single affine transform and the printed artwork.
const PackageRecognition = (() => {
  const grayType = jsfeat.U8_t | jsfeat.C1_t;
  const pointPool = [];
  function features(rgba, width, height, limit) {
    const gray = new jsfeat.matrix_t(width, height, grayType);
    jsfeat.imgproc.grayscale(rgba, width, height, gray);
    const blurred = new jsfeat.matrix_t(width, height, grayType);
    jsfeat.imgproc.gaussian_blur(gray, blurred, 5, 1.2);
    while (pointPool.length < Math.ceil(width * height / 2)) pointPool.push({});
    jsfeat.yape06.laplacian_threshold = 24;
    jsfeat.yape06.min_eigen_value_threshold = 18;
    const found = jsfeat.yape06.detect(gray, pointPool, 18);
    const points = pointPool.slice(0, found).sort((a,b) => b.score - a.score).slice(0, limit);
    const pixels = blurred.data;
    for (const point of points) {
      let mx = 0, my = 0;
      for (let dy = -10; dy <= 10; dy++) {
        const edge = Math.floor(Math.sqrt(100 - dy*dy));
        const center = (point.y + dy) * width + point.x;
        for (let dx = -edge; dx <= edge; dx++) {
          const value = pixels[center + dx];
          mx += dx * value;
          my += dy * value;
        }
      }
      point.angle = Math.atan2(my, mx);
    }
    const descriptors = new jsfeat.matrix_t(32, Math.max(1, points.length), grayType);
    if (points.length) jsfeat.orb.describe(blurred, points, points.length, descriptors);
    return {points, pixels, width, height, words:new Uint32Array(descriptors.data.buffer,descriptors.data.byteOffset,points.length*8)};
  }

  function bits(word) {
    word -= (word >>> 1) & 0x55555555;
    word = (word & 0x33333333) + ((word >>> 2) & 0x33333333);
    return (((word + (word >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  }

  function match(ref, frame) {
    const from = [], to = [];
    const occupied = new Set();
    for (let i=0; i<ref.points.length; i++) {
      let best=70, next=86, index=-1;
      for (let j=0; j<frame.points.length; j++) {
        let distance = 0;
        for (let k=0; k<8; k++) distance += bits(ref.words[i*8+k] ^ frame.words[j*8+k]);
        if (distance < best) { next=best; best=distance; index=j; }
        else if (distance < next) next=distance;
      }
      if (index < 0 || best >= next*.82 || occupied.has(index)) continue;
      from.push(ref.points[i]); to.push(frame.points[index]); occupied.add(index);
    }
    if (from.length<10) return 0;
    const model = new jsfeat.matrix_t(3,3,jsfeat.F32_t | jsfeat.C1_t);
    const mask = new jsfeat.matrix_t(from.length,1,grayType);
    const fitted = jsfeat.motion_estimator.ransac(new jsfeat.ransac_params_t(3,5,.55,.995),
      new jsfeat.motion_model.affine2d(),from,to,from.length,model,mask,260);
    if (!fitted) return 0;
    const m=model.data;
    const determinant=m[0]*m[4]-m[1]*m[3];
    if (determinant<=0 || !Number.isFinite(determinant)) return 0;
    // Reference coordinates are fractions of the package width and height.
    const boxWidth=Math.hypot(m[0],m[3]), boxHeight=Math.hypot(m[1],m[4]);
    if (boxWidth<60 || boxHeight<85 || boxWidth>frame.width*1.1 || boxHeight>frame.height*1.2 ||
        boxWidth/boxHeight<.41 || boxWidth/boxHeight>1.16 || determinant/(boxWidth*boxHeight)<.72) return 0;
    const good = from.filter((_,i)=>mask.data[i]);
    const lower = good.filter(p=>p.y>.44);
    if (good.length<10 || lower.length<5 || Math.max(...good.map(p=>p.x))-Math.min(...good.map(p=>p.x))<.30 ||
        Math.max(...good.map(p=>p.y))-Math.min(...good.map(p=>p.y))<.30) return 0;
    // The shared Seoul Yakgwa wordmark alone cannot identify an edition.
    let sumA=0,sumB=0,aa=0,bb=0,ab=0,n=0;
    for (const [x,y,value] of ref.samples) {
      const cx=Math.round(m[0]*x+m[1]*y+m[2]),cy=Math.round(m[3]*x+m[4]*y+m[5]);
      if (cx<2||cy<2||cx>=frame.width-2||cy>=frame.height-2) continue;
      const j=cy*frame.width+cx;
      const v=(frame.pixels[j]+frame.pixels[j-2]+frame.pixels[j+2]+frame.pixels[j-2*frame.width]+frame.pixels[j+2*frame.width])/5;
      sumA+=value;sumB+=v;aa+=value*value;bb+=v*v;ab+=value*v;n++;
    }
    if (n<ref.samples.length*.72) return 0;
    const correlation=(ab-sumA*sumB/n)/Math.sqrt(Math.max(1,(aa-sumA*sumA/n)*(bb-sumB*sumB/n)));
    return correlation>.38 ? (lower.length + good.length*.35)*correlation : 0;
  }

  function identify(frame, bank) {
    const scores = bank.map(pack => ({id:pack.id,score:Math.max(...pack.levels.map(ref=>match(ref,frame)))})).sort((a,b)=>b.score-a.score);
    const [best,other] = scores;
    return best.score>=6.5 && best.score>other.score*1.18 ? best.id : null;
  }
  return {features,identify};
})();
