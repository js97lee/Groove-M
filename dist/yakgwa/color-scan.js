// Measure only the center target. Ignore neutral or dim pixels and abstain on mixed colors.
function centeredColor(pixels, width, height) {
  const votes = {red:0,yellow:0,green:0,blue:0,purple:0};
  const side=Math.round(Math.min(width,height)*.30);
  const left=Math.floor((width-side)/2), top=Math.floor((height-side)/2);
  let count=0;
  for(let y=top;y<top+side;y+=3) for(let x=left;x<left+side;x+=3) {
    count++;
    const i=(y*width+x)*4, r=pixels[i], g=pixels[i+1], b=pixels[i+2];
    const high=Math.max(r,g,b), low=Math.min(r,g,b), delta=high-low;
    if(high<55 || delta<24 || delta/high<.24) continue;
    let h;
    if(high===r) h=60*((g-b)/delta);
    else if(high===g) h=60*(2+(b-r)/delta);
    else h=60*(4+(r-g)/delta);
    if(h<0) h+=360;
    if(h<=16 || h>=341) votes.red++;
    else if(h>=37 && h<=70) votes.yellow++;
    else if(h>=77 && h<=170) votes.green++;
    else if(h>=183 && h<=253) votes.blue++;
    else if(h>=256 && h<=323) votes.purple++;
  }
  const [first,second]=Object.entries(votes).sort((a,b)=>b[1]-a[1]);
  return first[1]>=count*.50 && first[1]>=second[1]*1.65 ? first[0] : null;
}
