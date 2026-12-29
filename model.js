const SIZE=960,GRID=3,CONF=.25;
let session,classes;
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
function ensureOrt(){
  if(typeof ort==='undefined')throw new Error('Δεν φορτώθηκε το onnxruntime-web.');
  ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
}
async function load(){
  if(session)return;
  ensureOrt();
  const [c,m]=await Promise.all([fetch('classes.json'),fetch('model.onnx')]);
  if(!c.ok||!m.ok)throw new Error('model');
  classes=await c.json();
  session=await ort.InferenceSession.create(await m.arrayBuffer());
}
async function run(img,sx,sy,sw,sh){
  const k=SIZE/Math.max(sw,sh),c=document.createElement('canvas');c.width=c.height=SIZE;
  const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='rgb(114,114,114)';g.fillRect(0,0,SIZE,SIZE);
  g.drawImage(img,sx,sy,sw,sh,0,0,sw*k,sh*k);
  const px=g.getImageData(0,0,SIZE,SIZE).data,n=SIZE*SIZE,data=new Float32Array(3*n);
  for(let i=0;i<n;i++)for(let j=0;j<3;j++)data[j*n+i]=px[i*4+j]/255;
  const out=(await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,SIZE,SIZE])}))[session.outputNames[0]];
  if(!out||!out.dims||out.dims.length!==3||out.dims[1]<5)throw new Error('Μη συμβατή έξοδος μοντέλου.');
  const [,rows,count]=out.dims,v=out.data,found=[];
  for(let i=0;i<count;i++){
    let best=0,cls=0;
    for(let q=4;q<rows;q++){const p=v[q*count+i];if(p>best){best=p;cls=q-4}}
    if(best>CONF)found.push({x:sx+v[i]/k,y:sy+v[count+i]/k,r:Math.max(v[2*count+i],v[3*count+i])/k/2,p:best,cls});
  }
  return found;
}
async function detect(blob){
  const im=await createImageBitmap(blob);
  try{
    const W=im.width,H=im.height,w=W/GRID,h=H/GRID;let all=[];
    for(let r=0;r<GRID;r++)for(let q=0;q<GRID;q++){
      const x=Math.max(0,(q-.1)*w),y=Math.max(0,(r-.1)*h);
      all.push(...await run(im,x,y,Math.min(W,(q+1.1)*w)-x,Math.min(H,(r+1.1)*h)-y));
    }
    const keep=[];
    for(const d of all.sort((a,b)=>b.p-a.p))if(!keep.some(o=>Math.hypot(o.x-d.x,o.y-d.y)<Math.max(o.r,d.r)))keep.push(d);
    return keep.map(d=>({type:String(classes?.[d.cls]??'varroa').toLowerCase().startsWith('tropi')?'tropi':'varroa',x:d.x/W,y:d.y/H,size:2*d.r/Math.max(W,H),p:d.p}));
  }finally{
    im.close?.();
  }
}
const local={
  limits:async()=>({images:{maxCount:10}}),
  async json(prompt,{images}){
    if(!images?.length)return{result:'unclear',confidence:'άγνωστη',seen:'Δεν δόθηκε εικόνα.',next:'Επιλέξτε μια φωτογραφία.',spots:[]};
    await load();
    const per=[];for(const b of images)per.push(await detect(b));
    const spots=per.flatMap((l,i)=>l.map(d=>({...d,tile:i+1,why:`${d.type==='tropi'?'Tropilaelaps':'Βαρρόα'} (${Math.round(d.p*100)}%)`})));
    const order=per.map(l=>l.length),best=order.indexOf(Math.max(...order))+1;
    spots.sort((a,b)=>(b.tile===best)-(a.tile===best));
    const v=spots.some(q=>q.type==='varroa'),t=spots.some(q=>q.type==='tropi');
    const top=Math.max(0,...spots.map(q=>q.p));
    return{result:v&&t?'both':v?'varroa':t?'tropi':'none',confidence:!spots.length?'άγνωστη':top>.7?'υψηλή':top>.45?'μέτρια':'χαμηλή',
      seen:images.length>1?`Περισσότερα ευρήματα σε ένα καρέ: ${Math.max(...order)}`:`Ευρήματα: ${spots.length}`,next:'Επιβεβαιώστε με τη μεγέθυνση και με δειγματοληψία.',spots};
  }
};
window.loadLocalModel=async(onnxFile,classesFile)=>{
  ensureOrt();
  const nextClasses=classesFile?JSON.parse(await classesFile.text()):['varroa','tropilaelaps'];
  const nextSession=await ort.InferenceSession.create(await onnxFile.arrayBuffer());
  classes=nextClasses;session=nextSession;
  return local;
};
window.claude={use:async()=>{try{await load();return local}catch(e){console.error(e);return null}}};
