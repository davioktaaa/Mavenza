const WK="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const $=i=>document.getElementById(i),val=i=>{const e=$(i);return e?e.value:""};
let CANCEL=false,R=null,tt;
const chk=()=>{if(CANCEL)throw Error("Dibatalkan")},tick=()=>new Promise(r=>setTimeout(r));
const toast=m=>{const e=$("toast");e.textContent=m;e.className="on";clearTimeout(tt);tt=setTimeout(()=>e.className="",2800)};
const kb=n=>n>1048576?(n/1048576).toFixed(2)+" MB":(n/1024).toFixed(1)+" KB";
const fmtT=s=>Math.floor(s/60)+":"+String(Math.round(s)%60).padStart(2,"0");
function prog(p,t){$("pg").style.display="block";$("pgt").textContent=t;$("pgb").style.width=Math.max(2,Math.min(100,p))+"%"}
const rd=(f,t)=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error("File tidak terbaca"));r["readAs"+t](f)});
const jpg=(c,q)=>new Promise(ok=>c.toBlob(ok,"image/jpeg",q));
const base=n=>n.replace(/\.(pdf|docx?|jpe?g|png|gif|webp|bmp|heic|mp4|webm|mov|m4v|txt)$/i,"");
const xe=s=>s.replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
async function bmp(f){try{return await createImageBitmap(f,{imageOrientation:"from-image"})}catch(e){return await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error("Gambar tidak terbaca"));i.src=URL.createObjectURL(f)})}}
function drawC(b,s){const c=document.createElement("canvas");c.width=Math.max(1,Math.round(b.width*s));c.height=Math.max(1,Math.round(b.height*s));const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality="high";x.drawImage(b,0,0,c.width,c.height);return c}
async function fitQ(enc,T,lo,hi,n){let best=null;for(let i=0;i<n;i++){const q=(lo+hi)/2,b=await enc(q);if(b.size<=T){best=q;lo=q}else hi=q}return best}
async function pdfOpen(buf){if(!window.pdfjsLib)throw Error("Pustaka PDF belum termuat, muat ulang halaman");pdfjsLib.GlobalWorkerOptions.workerSrc=WK;return pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0))}).promise}
async function pdfLines(f){const pdf=await pdfOpen(await rd(f,"ArrayBuffer")),out=[];for(let p=1;p<=pdf.numPages;p++){const tc=await(await pdf.getPage(p)).getTextContent();let y=null,line="",lh=0;tc.items.forEach(it=>{if(!it.str&&!it.hasEOL)return;const yy=it.transform[5],h=it.height||10;if(y!==null&&Math.abs(yy-y)>3){out.push(line);if(Math.abs(yy-y)>h*2.2)out.push("");line=""}y=yy;line+=it.str});if(line)out.push(line);out.push("\f")}return out}
async function sampPages(pdf,idx,sc){const cs=[];for(const i of idx){const pg=await pdf.getPage(i),vp=pg.getViewport({scale:sc}),c=document.createElement("canvas");c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:x,viewport:vp}).promise;cs.push(c)}return cs}
async function pool(n,lim,fn){const r=new Array(n);let i=0;await Promise.all(Array.from({length:Math.min(lim,n)},async()=>{while(i<n){const k=i++;chk();r[k]=await fn(k)}}));return r}
async function pdfRaster(buf,sc,q){const pdf=await pdfOpen(buf),n=pdf.numPages;let dn=0;
 const pg=await pool(n,3,async k=>{const c=(await sampPages(pdf,[k+1],sc))[0],b=await jpg(c,q),r={u:new Uint8Array(await b.arrayBuffer()),w:c.width,h:c.height};c.width=c.height=0;prog(10+(++dn)/n*86,"Halaman "+dn+" dari "+n);return r});
 let doc=null;for(const p of pg){const or=p.w>p.h?"l":"p",fm=[Math.min(p.w,p.h),Math.max(p.w,p.h)];if(!doc)doc=new jspdf.jsPDF({orientation:or,unit:"px",format:fm,compress:true});else doc.addPage(fm,or);doc.addImage(p.u,"JPEG",0,0,p.w,p.h)}return doc.output("blob")}
async function c_img(fs,o){const b=await bmp(fs[0]),mx=Math.max(b.width,b.height),P={ringan:[.88,3000],sedang:[.72,2200],kuat:[.5,1500]}[o.lv];let out;
 if(!o.T)out=await jpg(drawC(b,Math.min(1,P[1]/mx)),P[0]);
 else{let s=Math.min(1,3000/mx);for(let k=0;k<6&&!out;k++){prog(10+k*14,"Mencari kualitas terbaik...");chk();const c=drawC(b,s),q=await fitQ(q=>jpg(c,q),o.T,.3,.92,6);if(q)out=await jpg(c,q);else s*=.8}
  if(!out){o.note="Target terlalu kecil; hasil sudah sekecil mungkin yang masih layak";out=await jpg(drawC(b,s),.3)}}
 if(out.size>=fs[0].size){o.note="Foto sudah efisien, dibiarkan seperti aslinya.";return fs[0]}return out}

async function c_pdf(fs,o){const buf=await rd(fs[0],"ArrayBuffer"),orig=fs[0].size,T=o.T;let out;
 if(o.lv==="ringan"&&!T){const d=await PDFLib.PDFDocument.load(buf,{ignoreEncryption:true});out=new Blob([await d.save({useObjectStreams:true})],{type:"application/pdf"});if(out.size>=orig){o.note="PDF ini sudah efisien, dibiarkan seperti aslinya.";return fs[0]}return out}
 const pdf=await pdfOpen(buf),n=pdf.numPages;let sc={ringan:1.6,sedang:1.25,kuat:.95}[o.lv],q={ringan:.8,sedang:.62,kuat:.45}[o.lv];
 if(T){const idx=[...new Set([1,Math.ceil(n/2)])],per=T/n*.92;let found=null;
  for(let t=0;t<3&&!found;t++){prog(4+t*5,"Menghitung kualitas yang pas...");chk();const cs=await sampPages(pdf,idx,sc);
   const r=await fitQ(async qq=>{let tot=0;for(const c of cs)tot+=(await jpg(c,qq)).size;return{size:tot/cs.length}},per,.25,.9,5);if(r)found=r;else sc*=.78}
  if(found)q=found;else{q=.25;o.note="Target sangat kecil; halaman sudah dikecilkan semaksimal mungkin"}}
 out=await pdfRaster(buf,sc,q);
 if(T&&out.size>T*1.05&&q>.27){prog(20,"Menyesuaikan lagi...");out=await pdfRaster(buf,sc*.9,Math.max(.25,q*.8))}
 if(out.size>=orig){o.note="PDF ini sudah efisien (kebanyakan teks), dibiarkan seperti aslinya.";return fs[0]}return out}

async function c_docx(fs,o){const z=await JSZip.loadAsync(await rd(fs[0],"ArrayBuffer")),names=Object.keys(z.files).filter(n=>/^word\/media\/.+\.jpe?g$/i.test(n)),orig=fs[0].size,items=[];let imgSum=0;
 for(let i=0;i<names.length;i++){chk();const b=await z.file(names[i]).async("blob");try{items.push({n:names[i],b,bm:await bmp(b)});imgSum+=b.size}catch(e){}prog(5+i/names.length*30,"Membaca gambar "+(i+1)+"/"+names.length);await tick()}
 if(!items.length){o.note="Tidak ada foto JPG di dokumen ini, jadi tidak ada yang bisa dikecilkan.";return fs[0]}
 const P={ringan:[.85,2000],sedang:[.7,1600],kuat:[.5,1200]}[o.lv],rest=Math.max(0,orig-imgSum);let res=null;
 async function enc(qq,mm){const out=await pool(items.length,4,async i=>{const m=items[i],sc=Math.min(1,mm/Math.max(m.bm.width,m.bm.height)),nb=await jpg(drawC(m.bm,sc),qq);return nb.size>=m.b.size?m.b:nb});return{out,tot:out.reduce((a,b)=>a+b.size,0)}}
 if(o.T){let mm=2000;for(let k=0;k<3&&!res;k++){prog(40+k*10,"Mencari kualitas terbaik...");chk();let lo=.3,hi=.9;for(let w=0;w<4;w++){const qq=(lo+hi)/2,r=await enc(qq,mm);if(rest+r.tot<=o.T){res=r;lo=qq}else hi=qq}mm*=.75}
  if(!res){res=await enc(.3,mm);o.note="Target terlalu kecil; foto sudah dikecilkan semaksimal mungkin"}}else{prog(50,"Mengecilkan foto...");res=await enc(P[0],P[1])}
 items.forEach((m,i)=>z.file(m.n,res.out[i]));prog(92,"Menyusun dokumen...");
 const out=await z.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6},mimeType:DOCX});
 if(out.size>=orig){o.note="Dokumen sudah efisien, dibiarkan seperti aslinya.";return fs[0]}return out}

async function vRT(fs,o){const f=fs[0],v=document.createElement("video");v.preload="auto";v.playsInline=true;v.src=URL.createObjectURL(f);
 await new Promise((r,j)=>{v.onloadedmetadata=r;v.onerror=()=>j(Error("Video tidak terbaca di browser ini"))});
 const dur=v.duration;if(!isFinite(dur)||dur<=0)throw Error("Durasi video tidak terbaca");
 let H=o.res==="asli"?v.videoHeight:Math.min(v.videoHeight,parseInt(o.res,10));const W=Math.round(v.videoWidth*H/v.videoHeight/2)*2;H=Math.round(H/2)*2;
 const mime=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
 if(!mime)throw Error("Browser ini belum mendukung kompres video (coba Chrome)");
 const ab=64000,vb=o.T?Math.max(12e4,(o.T*8/dur-ab)*.92):{ringan:2.8e6,sedang:1.5e6,kuat:8e5}[o.lv]*Math.min(1,W*H/(1280*720));
 const cvs=document.createElement("canvas");cvs.width=W;cvs.height=H;const cx=cvs.getContext("2d",{alpha:false}),st=cvs.captureStream(30);let ac=null;
 try{ac=new(window.AudioContext||window.webkitAudioContext)();const src=ac.createMediaElementSource(v),dst=ac.createMediaStreamDestination();src.connect(dst);dst.stream.getAudioTracks().forEach(t=>st.addTrack(t));if(ac.state==="suspended")await ac.resume();if(ac.state!=="running")throw Error("x")}catch(e){throw Error("Audio tidak bisa diaktifkan di browser ini, jadi proses dibatalkan agar suara tidak hilang.")}
 let wl=null;try{wl=await navigator.wakeLock.request("screen")}catch(e){}
 const ch=[],mr=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:Math.round(vb),audioBitsPerSecond:ab}),t0=Date.now();let stop=false;const done=new Promise(r=>mr.onstop=r);
 mr.ondataavailable=e=>{if(e.data&&e.data.size)ch.push(e.data)};
 const draw=()=>{if(stop)return;cx.drawImage(v,0,0,W,H);const p=v.currentTime/dur,el=(Date.now()-t0)/1000;prog(p*100,"Memproses video "+Math.round(p*100)+"% · sisa ±"+fmtT(p>.02?Math.max(0,el/p-el):dur));
  if(CANCEL){stop=true;v.pause();mr.stop()}else if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(draw);else requestAnimationFrame(draw)};
 mr.start(1000);try{await v.play()}catch(e){throw Error("Browser memblokir pemutaran, coba lagi")}draw();
 let lt=-1,ls=Date.now();while(!v.ended&&!CANCEL){await sleep(300);if(v.paused&&!v.ended)v.play().catch(()=>{});if(Math.abs(v.currentTime-lt)>.05){lt=v.currentTime;ls=Date.now()}else if(Date.now()-ls>20000){stop=true;try{mr.stop()}catch(e){}throw Error("Pemutaran berhenti di "+fmtT(v.currentTime)+" (jangan tinggalkan tab atau matikan layar). Hasil dibuang.")}}
 if(!CANCEL)await sleep(500);stop=true;try{mr.stop()}catch(e){}await done;
 try{wl&&wl.release()}catch(e){}try{ac&&ac.close()}catch(e){}
 if(CANCEL)throw Error("Dibatalkan");
 const out=new Blob(ch,{type:mime.split(";")[0]});
 if(out.size>=f.size){o.note="Video sudah cukup kecil, dibiarkan seperti aslinya.";return f}
 await vCheck(out,{d:dur,w:v.videoWidth,h:v.videoHeight},"kompatibel",o);o.ext=/mp4/.test(mime)?"mp4":"webm";if(o.T&&out.size>o.T*1.1)o.note+=" · Hasil sedikit di atas target.";return out}

const loadJS=u=>new Promise((ok,no)=>{if(document.querySelector('script[src="'+u+'"]'))return ok();const e=document.createElement("script");e.src=u;e.onload=ok;e.onerror=()=>no(Error("lib"));document.head.appendChild(e)});
const sleep=t=>new Promise(r=>setTimeout(r,t));
async function vMeta(f){const v=document.createElement("video");v.muted=true;v.preload="metadata";v.src=URL.createObjectURL(f);await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=()=>no(Error("meta"));setTimeout(()=>no(Error("meta")),9000)});const r={w:v.videoWidth,h:v.videoHeight,d:v.duration};URL.revokeObjectURL(v.src);return r}
async function vCheck(b,md,mode,o){const v=document.createElement("video"),u=URL.createObjectURL(b);v.muted=true;v.preload="metadata";v.src=u;
 try{await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=()=>no(Error("Hasil video tidak bisa diputar. Hasil dibuang."));setTimeout(()=>no(Error("Hasil video tidak terbaca. Hasil dibuang.")),15000)});
  if(!isFinite(v.duration)){await new Promise(ok=>{v.ontimeupdate=()=>{v.ontimeupdate=null;ok()};v.currentTime=1e7;setTimeout(ok,8000)});}
  const d=v.duration;if(!isFinite(d)||d<=0)throw Error("Durasi hasil tidak bisa dipastikan. Hasil dibuang.");
  if(Math.abs(d-md.d)>Math.max(1,md.d*.015))throw Error("Durasi hasil ("+fmtT(d)+") tidak sama dengan asli ("+fmtT(md.d)+"). Hasil dibuang agar tidak ada yang terpotong.");
  if(Math.abs(v.videoWidth/v.videoHeight-md.w/md.h)>.05)throw Error("Rasio/orientasi hasil berubah. Hasil dibuang.");
  o.note=(o.note?o.note+" · ":"")+"Durasi "+fmtT(md.d)+" → "+fmtT(d)+" · mode "+mode}finally{URL.revokeObjectURL(u)}}
async function vFast(f,o){
 if(!window.VideoEncoder||!window.VideoDecoder)throw Error("nowc");
 prog(3,"Menyiapkan mode cepat...");
 await loadJS("https://cdn.jsdelivr.net/npm/mp4box@0.5.2/dist/mp4box.all.min.js");await loadJS("https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.js");
 const md=await vMeta(f),mp4=MP4Box.createFile(),vq=[],aq=[];let vt,at,gotReady=false,derr=null;
 mp4.onError=e=>{derr=Error("demux")};
 mp4.onReady=inf=>{vt=inf.videoTracks[0];at=inf.audioTracks[0];gotReady=true;mp4.setExtractionOptions(vt.id,"v",{nbSamples:60});if(at)mp4.setExtractionOptions(at.id,"a",{nbSamples:120});mp4.start()};
 mp4.onSamples=(id,u,ss)=>{(u==="v"?vq:aq).push(...ss)};
 const feed=async(p)=>{const b=await f.slice(p,p+4194304).arrayBuffer();b.fileStart=p;mp4.appendBuffer(b);return p+b.byteLength};
 let pos=0;while(!gotReady&&pos<f.size){chk();pos=await feed(pos)}
 if(!gotReady||!vt)throw Error("nomp4");
 const trk=mp4.getTrackById(vt.id),ent=trk.mdia.minf.stbl.stsd.entries[0],bx=ent.avcC||ent.hvcC||ent.vpcC||ent.av1C;if(!bx)throw Error("codec");
 const ds=new DataStream(undefined,0,DataStream.BIG_ENDIAN);bx.write(ds);const desc=new Uint8Array(ds.buffer,8);
 const dcfg={codec:vt.codec,codedWidth:vt.video.width,codedHeight:vt.video.height,description:desc};
 if(!(await VideoDecoder.isConfigSupported(dcfg)).supported)throw Error("deccodec");
 let adesc,ach=0,asr=0;if(at){if(!/^mp4a\.40/.test(at.codec))throw Error("audio");ach=at.audio.channel_count;asr=at.audio.sample_rate;try{adesc=new Uint8Array(mp4.getTrackById(at.id).mdia.minf.stbl.stsd.entries[0].esds.esd.descs[0].descs[0].data)}catch(e){}}
 const m=vt.matrix||[],rot=m[0]===0&&m[1]===65536?90:m[0]===-65536?180:m[1]===-65536?270:0,cw=vt.video.width,ch=vt.video.height,dur=vt.duration/vt.timescale;
 const dispH=rot%180?cw:ch,tH=o.res==="asli"?dispH:Math.min(dispH,parseInt(o.res,10)),sc=tH/dispH,EW=Math.max(2,Math.round(cw*sc/2)*2),EH=Math.max(2,Math.round(ch*sc/2)*2);
 const vb=Math.round(o.T?Math.max(15e4,(o.T*8/dur-(at?64e3:0))*.92):{ringan:2.8e6,sedang:1.5e6,kuat:8e5}[o.lv]*Math.min(1,EW*EH/921600)),fps=Math.min(30,Math.max(10,Math.round(vt.nb_samples/dur))||30);
 let ecfg=null;for(const c of["avc1.640028","avc1.4d0028","avc1.42001f"]){const t={codec:c,width:EW,height:EH,bitrate:vb,framerate:fps};try{if((await VideoEncoder.isConfigSupported(t)).supported){ecfg=t;break}}catch(e){}}
 if(!ecfg)throw Error("enccodec");
 const mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:"avc",width:EW,height:EH,rotation:rot},audio:at?{codec:"aac",numberOfChannels:ach,sampleRate:asr}:undefined,fastStart:"in-memory"});
 const enc=new VideoEncoder({output:(c,mt)=>mux.addVideoChunk(c,mt),error:e=>{derr=e}});enc.configure(ecfg);
 const cv=document.createElement("canvas");cv.width=EW;cv.height=EH;const cx=cv.getContext("2d",{alpha:false}),t0=Date.now();let last=-1e9,nf=0,lastP=Date.now(),firstA=true,fts=0,na=0;
 const dec=new VideoDecoder({output:fr=>{try{if(fr.timestamp-last>=1e6/(fps+1)){last=fr.timestamp;cx.drawImage(fr,0,0,EW,EH);const vf=new VideoFrame(cv,{timestamp:fr.timestamp,duration:fr.duration||undefined});enc.encode(vf,{keyFrame:nf%120===0});vf.close();nf++}fts=fr.timestamp/1e6;lastP=Date.now()}finally{fr.close()}},error:e=>{derr=e}});
 dec.configure(dcfg);
 const drain=async()=>{while(aq.length){const a=aq.shift();mux.addAudioChunkRaw(a.data,a.is_sync?"key":"delta",Math.round(a.cts*1e6/a.timescale),Math.round(a.duration*1e6/a.timescale),firstA?{decoderConfig:{codec:"mp4a.40.2",numberOfChannels:ach,sampleRate:asr,description:adesc}}:undefined);firstA=false;na++}
  while(vq.length){chk();if(derr)throw derr;if(Date.now()-lastP>25000)throw Error("stall");while(dec.decodeQueueSize>10||enc.encodeQueueSize>10){await sleep(3);chk();if(derr)throw derr}
   const s=vq.shift();dec.decode(new EncodedVideoChunk({type:s.is_sync?"key":"delta",timestamp:Math.round(s.cts*1e6/s.timescale),duration:Math.round(s.duration*1e6/s.timescale),data:s.data}));
   const p=Math.min(1,fts/dur),el=(Date.now()-t0)/1000;prog(5+p*92,"Mode cepat "+Math.round(p*100)+"% · sisa ±"+fmtT(p>.03?Math.max(0,el/p-el):dur/3))}}
 while(pos<f.size){chk();if(derr)throw derr;pos=await feed(pos);await drain()}
 mp4.flush();await drain();await dec.flush();await enc.flush();if(derr)throw derr;mux.finalize();
 const out=new Blob([mux.target.buffer],{type:"video/mp4"});if(!nf)throw Error("tanpa frame");if(at&&!na)throw Error("audio hilang");await vCheck(out,md,"cepat",o);o.ext="mp4";
 if(out.size>=f.size){o.note="Video sudah cukup kecil, dibiarkan seperti aslinya.";return f}
 if(o.T&&out.size>o.T*1.15)o.note+=" · Hasil sedikit di atas target.";return out}
async function c_vid(fs,o){const W={nowc:"browser tanpa WebCodecs",nomp4:"bukan MP4/MOV",codec:"codec video tidak didukung",deccodec:"decoder perangkat tidak mendukung",enccodec:"encoder perangkat tidak mendukung",lib:"pustaka gagal dimuat, cek internet",stall:"proses macet","audio hilang":"audio tidak ikut terbawa","tanpa frame":"tidak ada frame",demux:"file tidak terbaca"};let why="";
 try{return await vFast(fs[0],o)}catch(e){if(e&&e.message==="Dibatalkan")throw e;const m=e&&e.message||"";why=W[m]||m;o.ext=null;o.note=""}
 const md=await vMeta(fs[0]).catch(()=>({d:0}));prog(2,"Mode kompatibel: butuh waktu ±"+fmtT(md.d)+" (sepanjang video). Jangan tinggalkan tab.");await sleep(600);
 const r=await vRT(fs,o);o.note=(o.note?o.note+" · ":"")+"mode cepat tidak dipakai ("+why+")";return r}
async function j2p(fs,o){const a4=o&&o.page==="a4";let doc=null;for(let i=0;i<fs.length;i++){chk();prog(i/fs.length*100,"Gambar "+(i+1)+" dari "+fs.length);const b=await bmp(fs[i]),c=drawC(b,Math.min(1,2000/Math.max(b.width,b.height))),u=new Uint8Array(await(await jpg(c,.88)).arrayBuffer()),w=c.width,h=c.height,or=w>h?"l":"p";
 if(a4){const pw=or==="l"?842:595,ph=or==="l"?595:842,k=Math.min((pw-36)/w,(ph-36)/h),dw=w*k,dh=h*k;if(!doc)doc=new jspdf.jsPDF({orientation:or,unit:"pt",format:"a4",compress:true});else doc.addPage("a4",or);doc.addImage(u,"JPEG",(pw-dw)/2,(ph-dh)/2,dw,dh)}
 else{const fm=[Math.min(w,h),Math.max(w,h)];if(!doc)doc=new jspdf.jsPDF({orientation:or,unit:"px",format:fm,compress:true});else doc.addPage(fm,or);doc.addImage(u,"JPEG",0,0,w,h)}await tick()}return doc.output("blob")}
async function m_img(fs,o){if(o.mode==="pdf")return j2p(fs,o);const ims=await Promise.all(fs.map(bmp)),w=Math.max(...ims.map(i=>i.width)),hs=ims.map(i=>Math.round(i.height*w/i.width)),c=document.createElement("canvas");c.width=w;c.height=hs.reduce((a,b)=>a+b,0);
 const x=c.getContext("2d");let y=0;x.fillStyle="#fff";x.fillRect(0,0,w,c.height);ims.forEach((im,i)=>{x.drawImage(im,0,y,w,hs[i]);y+=hs[i]});return jpg(c,.9)}
async function m_pdf(fs){const out=await PDFLib.PDFDocument.create();for(let i=0;i<fs.length;i++){chk();prog(i/fs.length*100,"Menggabung "+(i+1)+" dari "+fs.length);const s=await PDFLib.PDFDocument.load(await rd(fs[i],"ArrayBuffer"));(await out.copyPages(s,s.getPageIndices())).forEach(p=>out.addPage(p))}return new Blob([await out.save()],{type:"application/pdf"})}
async function m_docx(fs){const z=await JSZip.loadAsync(await rd(fs[0],"ArrayBuffer")),x=await z.file("word/document.xml").async("string"),rf=z.file("word/_rels/document.xml.rels");
 let rels=rf?await rf.async("string"):'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>',ct=await z.file("[Content_Types].xml").async("string"),add="";
 const MT={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",bmp:"image/bmp",webp:"image/webp",tif:"image/tiff",tiff:"image/tiff",svg:"image/svg+xml"};
 for(let i=1;i<fs.length;i++){chk();prog(i/fs.length*90,"Menggabung "+(i+1)+" dari "+fs.length);const zz=await JSZip.loadAsync(await rd(fs[i],"ArrayBuffer")),y=await zz.file("word/document.xml").async("string"),m=y.match(/<w:body>([\s\S]*)<\/w:body>/);if(!m)continue;
  let body=m[1].replace(/<w:sectPr[\s\S]*<\/w:sectPr>\s*$/,"");const ry=zz.file("word/_rels/document.xml.rels"),map={};
  if(ry){const rt=await ry.async("string");for(const r of rt.match(/<Relationship\b[^>]*>/g)||[]){if(!/relationships\/image"/.test(r))continue;const id=(r.match(/\bId="([^"]+)"/)||[])[1],tg=(r.match(/\bTarget="([^"]+)"/)||[])[1];if(!id||!tg||/^https?:/i.test(tg))continue;
   const f=zz.file("word/"+tg.replace(/^\//,"").replace(/^word\//,""));if(!f)continue;const nn="m"+i+"_"+tg.split("/").pop(),ext=nn.split(".").pop().toLowerCase(),nid="rIdM"+i+"_"+id;
   z.file("word/media/"+nn,await f.async("uint8array"));rels=rels.replace("</Relationships>",'<Relationship Id="'+nid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/'+nn+'"/></Relationships>');map[id]=nid;
   if(MT[ext]&&!new RegExp('Extension="'+ext+'"','i').test(ct))ct=ct.replace("<Default ",'<Default Extension="'+ext+'" ContentType="'+MT[ext]+'"/><Default ')}}
  body=body.replace(/r:(embed|id|link)="([^"]+)"/g,(q,a,id)=>map[id]?'r:'+a+'="'+map[id]+'"':q);add+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>'+body}
 let k=x.lastIndexOf("<w:sectPr");if(k<0)k=x.lastIndexOf("</w:body>");z.file("word/document.xml",x.slice(0,k)+add+x.slice(k));z.file("word/_rels/document.xml.rels",rels);z.file("[Content_Types].xml",ct);return z.generateAsync({type:"blob",compression:"DEFLATE",mimeType:DOCX})}
async function p2w(fs){const L=(await pdfLines(fs[0])).slice();if(!L.some(x=>x.trim()&&x!=="\f"))throw Error("PDF ini berupa gambar/scan, teksnya tidak bisa diambil");const z=new JSZip(),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 z.file("[Content_Types].xml",H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
 z.file("_rels/.rels",H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
 z.file("word/document.xml",H+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+L.map(t=>t==="\f"?'<w:p><w:r><w:br w:type="page"/></w:r></w:p>':'<w:p><w:r><w:t xml:space="preserve">'+xe(t)+'</w:t></w:r></w:p>').join("")+'</w:body></w:document>');
 return z.generateAsync({type:"blob",mimeType:DOCX})}

const pdfBlob=async d=>new Blob([await d.save()],{type:"application/pdf"}),pdfDoc=async f=>PDFLib.PDFDocument.load(await rd(f,"ArrayBuffer"),{ignoreEncryption:true});
const rng=(t,n)=>{const r=new Set();String(t||"").split(",").forEach(p=>{p=p.trim();if(!p)return;const m=p.match(/^(\d+)(?:-(\d+))?$/);if(!m)throw Error("Format halaman salah: "+p);const a=+m[1],b=+(m[2]||m[1]);if(a<1||b>n||a>b)throw Error("Halaman di luar jangkauan (1-"+n+")");for(let i=a;i<=b;i++)r.add(i-1)});if(!r.size)throw Error("Isi nomor halaman, mis. 1-3,5");return[...r].sort((a,b)=>a-b)};
async function p_split(fs,o){const d=await pdfDoc(fs[0]),ix=rng(o.tx,d.getPageCount()),n=await PDFLib.PDFDocument.create();(await n.copyPages(d,ix)).forEach(p=>n.addPage(p));return pdfBlob(n)}
async function p_del(fs,o){const d=await pdfDoc(fs[0]),c=d.getPageCount(),ix=rng(o.tx,c);if(ix.length>=c)throw Error("Tidak boleh menghapus semua halaman");ix.reverse().forEach(i=>d.removePage(i));return pdfBlob(d)}
async function p_rot(fs,o){const d=await pdfDoc(fs[0]),a=+o.sv||90;d.getPages().forEach(p=>p.setRotation(PDFLib.degrees((p.getRotation().angle+a)%360)));return pdfBlob(d)}
async function p_wm(fs,o){const d=await pdfDoc(fs[0]),f=await d.embedFont(PDFLib.StandardFonts.HelveticaBold),t=(o.tx||"MAVENZA").replace(/[^\x20-\x7E]/g,"").trim();if(!t)throw Error("Watermark hanya mendukung huruf latin");d.getPages().forEach(p=>{const{width:w,height:h}=p.getSize(),z=Math.min(Math.min(w,h)/(t.length*.5+2)*1.1,120);p.drawText(t,{x:w*.15,y:h*.3,size:z,font:f,color:PDFLib.rgb(.55,.55,.55),opacity:.3,rotate:PDFLib.degrees(40)})});return pdfBlob(d)}
async function p_num(fs){const d=await pdfDoc(fs[0]),f=await d.embedFont(PDFLib.StandardFonts.Helvetica),n=d.getPageCount();d.getPages().forEach((p,i)=>{const t=(i+1)+" / "+n;p.drawText(t,{x:p.getSize().width/2-f.widthOfTextAtSize(t,10)/2,y:18,size:10,font:f,color:PDFLib.rgb(.25,.25,.25)})});return pdfBlob(d)}
async function p2j(fs,o){const pdf=await pdfOpen(await rd(fs[0],"ArrayBuffer")),n=pdf.numPages,sc=o.sv==="hi"?2.2:1.5,z=new JSZip(),b0=base(fs[0].name);let one;for(let p=1;p<=n;p++){chk();prog(p/n*95,"Halaman "+p+" dari "+n);const c=(await sampPages(pdf,[p],sc))[0];one=await jpg(c,.88);z.file(b0+"_"+String(p).padStart(2,"0")+".jpg",one);c.width=c.height=0;await tick()}if(n===1){o.ext="jpg";return one}o.ext="zip";return z.generateAsync({type:"blob"})}
async function conv(fs,o,mime,ext,q){const z=new JSZip();let one;for(let i=0;i<fs.length;i++){chk();prog(i/fs.length*95,"Gambar "+(i+1)+" dari "+fs.length);const c=drawC(await bmp(fs[i]),1);one=await new Promise(r=>c.toBlob(r,mime,q));z.file(String(i+1).padStart(2,"0")+"_"+base(fs[i].name)+"."+ext,one);c.width=c.height=0}if(fs.length===1){o.ext=ext;return one}o.ext="zip";return z.generateAsync({type:"blob"})}
const png2jpg=(fs,o)=>conv(fs,o,"image/jpeg","jpg",.92),jpg2png=(fs,o)=>conv(fs,o,"image/png","png");
async function img_rs(fs,o){const w=parseInt(o.tx,10);if(!(w>0&&w<=12000))throw Error("Isi lebar 1–12000 px");const b=await bmp(fs[0]);return jpg(drawC(b,w/b.width),+o.sv||.9)}

// ===== Studio Foto: edit nondestruktif dari file sumber =====
async function photoStudio(fs,o){
 const f=fs[0],im=await bmp(f),rot=((Number(o.rot)||0)%360+360)%360;
 const crop=[o.cl,o.ct,o.cr,o.cb].map(v=>Math.max(0,Math.min(45,Number(v)||0)));
 if(crop[0]+crop[2]>=90||crop[1]+crop[3]>=90)throw Error("Area crop terlalu kecil. Sisakan minimal 10% lebar dan tinggi.");
 let sx=Math.round(im.width*crop[0]/100),sy=Math.round(im.height*crop[1]/100);
 let sw=Math.max(1,Math.round(im.width*(1-(crop[0]+crop[2])/100))),sh=Math.max(1,Math.round(im.height*(1-(crop[1]+crop[3])/100)));
 const rt=String(o.ratio||"free");
 if(rt!=="free"){
  const m=/^(\d+):(\d+)$/.exec(rt);if(!m)throw Error("Rasio tidak dikenal.");
  const a=+m[1],b=+m[2];
  const outR=(o.orient==="land")?Math.max(a,b)/Math.min(a,b):Math.min(a,b)/Math.max(a,b);
  const srcR=(rot%180)?1/outR:outR;
  let nw=sw,nh=sh;if(sw/sh>srcR)nw=sh*srcR;else nh=sw/srcR;
  sx=Math.round(sx+(sw-nw)/2);sy=Math.round(sy+(sh-nh)/2);sw=Math.max(1,Math.round(nw));sh=Math.max(1,Math.round(nh));
 }
 const cw=rot%180?sh:sw,ch=rot%180?sw:sh;
 const scale=Math.min(1,Math.sqrt(40000000/(cw*ch))); // batas 40 MP untuk menjaga memori
 const W=Math.max(1,Math.round(cw*scale)),H=Math.max(1,Math.round(ch*scale));
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{alpha:false});if(!x)throw Error("Browser tidak menyediakan canvas 2D.");
 x.fillStyle="#fff";x.fillRect(0,0,W,H);x.save();x.translate(W/2,H/2);x.rotate(rot*Math.PI/180);x.scale(o.flipX? -1:1,o.flipY?-1:1);
 x.filter=`brightness(${Math.max(30,Math.min(200,Number(o.bri)||100))}%) contrast(${Math.max(30,Math.min(200,Number(o.con)||100))}%)`;
 x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";
 x.drawImage(im,sx,sy,sw,sh,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale);x.restore();
 const fmt=o.fmt||"image/jpeg",ext=fmt==="image/png"?"png":fmt==="image/webp"?"webp":"jpg",quality=Math.max(.55,Math.min(.98,(Number(o.qual)||92)/100));
 const blob=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("Gagal mengekspor gambar. Coba PNG atau kurangi resolusi.")),fmt,quality));
 if(!blob||!blob.size)throw Error("Browser gagal membuat hasil foto.");o.ext=blob.type===fmt?ext:extFromMime(blob.type);if(blob.type!==fmt)console.warn("[MAVENZA] Format "+fmt+" tidak didukung browser; hasil diekspor sebagai "+blob.type);o.note=`${W}×${H}px · rotasi ${rot}° · crop diterapkan · sumber asli tidak ditimpa`;
 im.close?.();c.width=c.height=1;return blob;
}


// ===== Util: MIME -> ekstensi (dipakai agar nama file selalu cocok dengan isi blob) =====
function extFromMime(m){m=String(m||"").toLowerCase();return m==="image/png"?"png":m==="image/webp"?"webp":(m==="image/jpeg"||m==="image/jpg")?"jpg":"png"}
function blobToBase64(b){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]||"");r.onerror=()=>no(Error("Gagal membaca gambar."));r.readAsDataURL(b)})}
function base64ToBlob(b64,type){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:type||"image/png"})}

// ===== Langkah B: kirim kanvas ke endpoint AI (server membaca GEMINI_API_KEY) =====
async function outpaintViaAI(blob){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),58000);
 try{
  const r=await fetch("/api/outpaint",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:await blobToBase64(blob),mimeType:blob.type||"image/jpeg"}),signal:ctl.signal});
  const d=await r.json().catch(()=>({}));
  if(!r.ok||!d.image)throw Error(d.error||("Layanan AI gagal (HTTP "+r.status+")."));
  return base64ToBlob(d.image,d.mimeType);
 }catch(e){if(e&&e.name==="AbortError")throw Error("Layanan AI melewati batas waktu.");throw e}
 finally{clearTimeout(timer)}
}

// Isi sisi kiri/kanan dengan pantulan lokal (dipakai sebagai cadangan jika AI gagal / tidak selaras).
function reflectSides(x,im,W,left,right){
 const sw=im.width,tile=(xp,flip)=>{x.save();if(flip){x.translate(xp+sw,0);x.scale(-1,1);x.drawImage(im,0,0)}else x.drawImage(im,xp,0);x.restore()};
 x.imageSmoothingEnabled=false;
 for(let xp=left-sw,f=true;xp+sw>0;xp-=sw,f=!f)tile(xp,f);
 for(let xp=right,f=true;xp<W;xp+=sw,f=!f)tile(xp,f);
}

// Selisih rata-rata RGB antara strip tepi foto asli dan strip AI di posisi yang sama.
// Nilai besar = AI menggeser/mengubah skala isi, sehingga sambungan akan terlihat.
function seamDiff(aiCanvas,im,left,strip){
 const H=im.height,s=Math.max(2,Math.min(strip,Math.floor(im.width/4))),t=document.createElement("canvas");t.width=s*2;t.height=H;
 const tx=t.getContext("2d",{willReadFrequently:true});let total=0,n=0;
 for(const [sx,ax] of [[0,left],[im.width-s,left+im.width-s]]){
  tx.clearRect(0,0,t.width,t.height);tx.drawImage(im,sx,0,s,H,0,0,s,H);tx.drawImage(aiCanvas,ax,0,s,H,s,0,s,H);
  const a=tx.getImageData(0,0,s,H).data,b=tx.getImageData(s,0,s,H).data;
  for(let i=0;i<a.length;i+=16){total+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);n+=3}
 }
 t.width=t.height=1;return n?total/n:0;
}

// ===== Langkah C: layering final. Piksel foto asli digambar ulang di atas hasil AI.
// Hanya F piksel di tepi kiri/kanan foto yang di-feather; seluruh bagian dalam = 100% piksel asli. =====
function compositeOriginalOverAI(x,im,left,feather){
 const sw=im.width,sh=im.height,F=Math.max(1,Math.min(feather,Math.floor(sw/4)));
 const layer=document.createElement("canvas");layer.width=sw;layer.height=sh;
 const lx=layer.getContext("2d");lx.imageSmoothingEnabled=false;lx.drawImage(im,0,0);
 lx.globalCompositeOperation="destination-in";
 const g=lx.createLinearGradient(0,0,sw,0);
 g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(F/sw,"rgba(0,0,0,1)");g.addColorStop(1-F/sw,"rgba(0,0,0,1)");g.addColorStop(1,"rgba(0,0,0,0)");
 lx.fillStyle=g;lx.fillRect(0,0,sw,sh);
 x.save();x.imageSmoothingEnabled=false;x.globalCompositeOperation="source-over";x.globalAlpha=1;x.drawImage(layer,left,0);x.restore();
 layer.width=layer.height=1;
}

// Alur penuh AI Outpainting. Mengembalikan {blob,note}.
async function aiOutpaintOne(im,o){
 const sourceW=im.width,sourceH=im.height,H=sourceH,W=Math.ceil(H*16/9),left=Math.floor((W-sourceW)/2),right=left+sourceW;
 if(W*H>40000000||W>16000)throw Error("Resolusi foto terlalu besar untuk diproses dengan aman di browser. Coba salinan beresolusi lebih kecil.");
 // Langkah A: kanvas 16:9, foto asli utuh di tengah (tanpa crop/resize/filter), sisi diberi penanda magenta.
 const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d",{alpha:false});
 if(!x)throw Error("Browser tidak menyediakan Canvas 2D.");
 x.fillStyle="#ff00ff";x.fillRect(0,0,W,H);x.imageSmoothingEnabled=false;x.drawImage(im,left,0,sourceW,sourceH);
 let fallback="";
 try{
  // Versi kecil untuk dikirim (batas body Vercel 4.5 MB); hasil final tetap memakai piksel asli.
  const sc=Math.min(1,1280/W),sw=Math.max(16,Math.round(W*sc)),sh=Math.max(9,Math.round(H*sc)),s=document.createElement("canvas");s.width=sw;s.height=sh;
  const sx=s.getContext("2d");sx.imageSmoothingQuality="high";sx.drawImage(c,0,0,sw,sh);
  const sent=await new Promise((ok,no)=>s.toBlob(b=>b?ok(b):no(Error("Gagal menyiapkan kanvas untuk AI.")),"image/jpeg",.9));s.width=s.height=1;
  const aiBlob=await outpaintViaAI(sent),ai=await bmp(aiBlob);
  x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";x.drawImage(ai,0,0,W,H);ai.close?.();
  const diff=seamDiff(c,im,left,24);
  if(diff>45){console.warn("[MAVENZA] Hasil AI tidak selaras dengan foto asli (selisih tepi "+diff.toFixed(1)+"). Memakai Smart Extend lokal.");throw Error("Hasil AI tidak selaras dengan foto asli")}
 }catch(e){
  console.error("[MAVENZA] AI Outpaint gagal, memakai Smart Extend lokal:",e);
  fallback=" · AI tidak dipakai ("+(e&&e.message||"gagal")+"), sisi diisi Smart Extend lokal";
  x.fillStyle="#000";x.fillRect(0,0,W,H);reflectSides(x,im,W,left,right);
 }
 // Langkah C: gambar ulang foto asli di tengah dengan feather tipis (8–16 px) hanya di sambungan.
 const feather=Math.max(8,Math.min(16,Math.round(sourceW*.012)));
 compositeOriginalOverAI(x,im,left,feather);
 const blob=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("Gagal membuat PNG. Coba kurangi resolusi foto.")),"image/png"));
 c.width=c.height=1;
 return{blob,note:(fallback?"Smart Extend lokal":"AI Outpaint")+` · ${W}×${H}px · foto asli ${sourceW}×${sourceH}px dikomposit ulang di tengah (feather ${feather}px hanya di sambungan)`+fallback};
}

// ===== Smart Extend lokal: perluas sisi, foto sumber tetap utuh =====
async function portraitToLandscape(fs,o){
 const z=new JSZip(),mode=o.sv||"smart";let last;
 for(let i=0;i<fs.length;i++){
  chk();const file=fs[i],im=await bmp(file);
  const sourceW=im.width,sourceH=im.height,targetRatio=16/9;
  if(sourceW/sourceH>=targetRatio){
   // Jangan crop foto yang sudah landscape. Simpan apa adanya.
   const c=document.createElement("canvas");c.width=sourceW;c.height=sourceH;
   const x=c.getContext("2d");x.drawImage(im,0,0);
   last=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("Gagal mengekspor foto.")),"image/png"));
   c.width=c.height=1;im.close?.();o.note=`Foto sudah landscape (${sourceW}×${sourceH}px). Tidak ada bagian yang dipotong atau diubah.`;
  }else if(mode==="ai"){
   const r=await aiOutpaintOne(im,o);last=r.blob;im.close?.();o.note=r.note;
  }else if(mode==="smart"){
   // Kanvas mempertahankan tinggi dan seluruh ukuran sumber; hanya menambah ruang kiri/kanan.
   const H=sourceH,W=Math.ceil(H*targetRatio),left=Math.floor((W-sourceW)/2),right=left+sourceW;
   if(W*H>40000000||W>16000)throw Error("Resolusi foto terlalu besar untuk diproses dengan aman di browser. Coba salinan beresolusi lebih kecil.");
   const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d",{alpha:false});
   if(!x)throw Error("Browser tidak menyediakan Canvas 2D.");
   x.imageSmoothingEnabled=false;
   // Perluas sisi menggunakan refleksi lokal tanpa blur atau filter.
   // Ini bukan generative AI; hasilnya gratis, offline, dan tidak mengirim foto.
   const tile=(xp,flip)=>{
    x.save();
    if(flip){x.translate(xp+sourceW,0);x.scale(-1,1);x.drawImage(im,0,0)}
    else x.drawImage(im,xp,0);
    x.restore();
   };
   for(let xp=left-sourceW,flip=true;xp+sourceW>0;xp-=sourceW,flip=!flip)tile(xp,flip);
   for(let xp=right,flip=true;xp<W;xp+=sourceW,flip=!flip)tile(xp,flip);
   // Foto asli ditaruh paling akhir, tanpa filter, crop, scale, atau transparansi.
   // Area sumber dipertahankan utuh di tengah; hanya area tambahan yang direfleksikan.
   x.drawImage(im,left,0,sourceW,sourceH);
   last=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("Gagal membuat PNG. Coba kurangi resolusi foto.")),"image/png"));
   c.width=c.height=1;
   im.close?.();o.note=`Smart Extend lokal · ${W}×${H}px · foto asli ${sourceW}×${sourceH}px dipertahankan utuh di tengah · hanya sisi kiri/kanan yang dibuat.`;
  }else{
   const W=1600,H=900,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
   if(mode==="blur"){
    const sc=Math.max(W/sourceW,H/sourceH);x.save();x.filter="blur(30px) brightness(.72)";x.drawImage(im,(W-sourceW*sc)/2,(H-sourceH*sc)/2,sourceW*sc,sourceH*sc);x.restore();
   }else{x.fillStyle=mode==="black"?"#111":"#fff";x.fillRect(0,0,W,H)}
   const scale=Math.min((W-48)/sourceW,(H-48)/sourceH),w=sourceW*scale,h=sourceH*scale;
   x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";x.drawImage(im,(W-w)/2,(H-h)/2,w,h);
   last=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error("Gagal membuat gambar.")),"image/png"));c.width=c.height=1;im.close?.();
   o.note="Mode latar: foto diperkecil agar muat di kanvas 16:9. Gunakan Smart Extend untuk mempertahankan ukuran sumber dan menambah sisi.";
  }
  const ext=extFromMime(last.type);if(fs.length>1)z.file(String(i+1).padStart(2,"0")+"_landscape_"+base(file.name)+"."+ext,last);
  prog((i+1)/fs.length*95,"Memperluas foto "+(i+1)+" dari "+fs.length);await tick();
 }
 if(fs.length===1){o.ext=extFromMime(last.type);return last}o.ext="zip";return z.generateAsync({type:"blob"});
}

// ===== PowerPoint tools =====
const PPTX_MIME="application/vnd.openxmlformats-officedocument.presentationml.presentation";
async function imagesToPptx(fs,o){
 if(!window.pptxgen)throw Error("Mesin PowerPoint belum termuat. Periksa internet lalu muat ulang.");
 const pptx=new pptxgen();pptx.layout="LAYOUT_WIDE";pptx.author="MAVENZA";pptx.subject="Presentasi dibuat di perangkat";pptx.title=o.title||"Presentasi MAVENZA";pptx.lang="id-ID";
 const W=13.333,H=7.5;
 for(let i=0;i<fs.length;i++){
  chk();prog((i/fs.length)*92,"Menyusun slide "+(i+1)+" dari "+fs.length);
  const b=await bmp(fs[i]),c=document.createElement("canvas");
  const scale=Math.min(1,2400/Math.max(b.width,b.height));c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale));
  c.getContext("2d").drawImage(b,0,0,c.width,c.height);
  const data=c.toDataURL("image/jpeg",.92),slide=pptx.addSlide();slide.background={color:"FFFFFF"};
  const fit=Math.min(W/c.width,H/c.height),w=c.width*fit,h=c.height*fit;
  slide.addImage({data,x:(W-w)/2,y:(H-h)/2,w,h});
  slide.addText(String(i+1),{x:12.65,y:7.12,w:.35,h:.18,fontFace:"Aptos",fontSize:8,color:"888888",align:"right",margin:0});
  c.width=c.height=1;
 }
 prog(96,"Menyimpan presentasi...");const blob=await pptx.write({outputType:"blob"});return new Blob([blob],{type:PPTX_MIME});
}
async function pptxText(fs,o){
 const z=await JSZip.loadAsync(await rd(fs[0],"ArrayBuffer"));
 const names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/i.test(n)).sort((a,b)=>+(a.match(/slide(\d+)/i)||[])[1]- +(b.match(/slide(\d+)/i)||[])[1]);
 if(!names.length)throw Error("File tidak berisi slide PowerPoint yang bisa dibaca.");
 const esc=s=>s.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'");
 const out=[];
 for(let i=0;i<names.length;i++){chk();prog((i/names.length)*95,"Membaca slide "+(i+1)+" dari "+names.length);const xml=await z.file(names[i]).async("string");
  const chunks=[...xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)].map(m=>esc(m[1]));
  out.push("SLIDE "+(i+1)+"\n"+chunks.join(" "));
 }
 const text=out.join("\n\n------------------------------\n\n").trim();if(!text)throw Error("Tidak ditemukan teks. Slide mungkin hanya berisi gambar.");
 return new Blob(["MAVENZA · EKSTRAK TEKS POWERPOINT\n\n"+text],{type:"text/plain;charset=utf-8"});
}


// ===== Konversi lintas format Office =====
function slideNames(z){return Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/i.test(n)).sort((a,b)=>+(a.match(/slide(\d+)/i)||[])[1]- +(b.match(/slide(\d+)/i)||[])[1])}
function xmlText(xml,tag){return [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`,'g'))].map(m=>m[1].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'")).join(' ')}
async function pptxSlides(fs){const z=await JSZip.loadAsync(await rd(fs[0],'ArrayBuffer')),ns=slideNames(z);if(!ns.length)throw Error('Tidak ada slide yang terbaca.');const out=[];for(let i=0;i<ns.length;i++){chk();const x=await z.file(ns[i]).async('string');out.push(xmlText(x,'a:t').trim());prog((i+1)/ns.length*90,'Membaca slide '+(i+1)+'/'+ns.length)}return out}
async function textSlidesToPdf(slides){const W=1280,H=720,doc=new jspdf.jsPDF({orientation:'landscape',unit:'px',format:[W,H],compress:true});slides.forEach((t,i)=>{if(i)doc.addPage([W,H],'landscape');doc.setFillColor(255,255,255);doc.rect(0,0,W,H,'F');doc.setTextColor(35,45,60);doc.setFont('helvetica','bold');doc.setFontSize(34);doc.text('SLIDE '+(i+1),70,82);doc.setFont('helvetica','normal');doc.setFontSize(26);const lines=doc.splitTextToSize(t||'(Slide tidak memiliki teks yang dapat diekstrak)',1080);doc.text(lines.slice(0,14),70,150,{lineHeightFactor:1.5});});return doc.output('blob')}
async function pptxToPdf(fs){const slides=await pptxSlides(fs);return textSlidesToPdf(slides)}
async function pptxToJpg(fs,o){const slides=await pptxSlides(fs),z=new JSZip();for(let i=0;i<slides.length;i++){const c=document.createElement('canvas');c.width=1600;c.height=900;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#253044';x.font='bold 34px Arial';x.fillText('SLIDE '+(i+1),90,100);x.font='30px Arial';const words=(slides[i]||'(Tidak ada teks yang dapat diekstrak)').split(/\s+/);let line='',y=190;for(const w of words){const n=line?line+' '+w:w;if(x.measureText(n).width>1400){x.fillText(line,90,y);line=w;y+=52}else line=n}if(line)x.fillText(line,90,y);z.file('slide_'+String(i+1).padStart(2,'0')+'.jpg',await new Promise(r=>c.toBlob(r,'image/jpeg',.92)));prog((i+1)/slides.length*95,'Merender slide '+(i+1));}o.ext='zip';return z.generateAsync({type:'blob'})}
async function pptxToDocx(fs){const slides=await pptxSlides(fs),z=new JSZip(),esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');const paras=slides.map((t,i)=>`<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Slide ${i+1}</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`).join('');z.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');z.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');z.file('word/document.xml',`<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras}<w:sectPr/></w:body></w:document>`);return z.generateAsync({type:'blob',mimeType:DOCX})}
async function docxToPptx(fs,o){const z=await JSZip.loadAsync(await rd(fs[0],'ArrayBuffer'));if(!z.file('word/document.xml'))throw Error('Dokumen Word tidak valid.');const xml=await z.file('word/document.xml').async('string'),paras=[...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map(m=>xmlText(m[0],'w:t')).filter(Boolean);if(!paras.length)throw Error('Tidak ditemukan teks di dokumen Word.');if(!window.pptxgen)throw Error('Mesin PowerPoint belum termuat.');const pptx=new pptxgen();pptx.layout='LAYOUT_WIDE';pptx.author='MAVENZA';paras.forEach((t,i)=>{const sl=pptx.addSlide();sl.background={color:'FFFFFF'};sl.addText('DOKUMEN WORD · '+(i+1),{x:.7,y:.55,w:12,h:.5,fontSize:18,bold:true,color:'64748B'});sl.addText(t,{x:.8,y:1.5,w:11.7,h:5.2,fontSize:24,breakLine:false,fit:'shrink',valign:'mid',color:'1F2937',margin:.12});});return new Blob([await pptx.write({outputType:'blob'})],{type:PPTX_MIME})}
async function docxTextSlides(fs){const z=await JSZip.loadAsync(await rd(fs[0],'ArrayBuffer'));if(!z.file('word/document.xml'))throw Error('Dokumen Word tidak valid.');const xml=await z.file('word/document.xml').async('string'),paras=[...xml.matchAll(/<w:p[\s>][\s\S]*?<\/w:p>/g)].map(m=>xmlText(m[0],'w:t')).filter(Boolean);if(!paras.length)throw Error('Tidak ditemukan teks di dokumen Word.');return paras}
async function docxToPdf(fs){return textSlidesToPdf(await docxTextSlides(fs))}
async function docxToJpg(fs,o){const paras=await docxTextSlides(fs),z=new JSZip();for(let i=0;i<paras.length;i++){const c=document.createElement('canvas');c.width=1400;c.height=1000;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#263244';x.font='bold 30px Arial';x.fillText('HALAMAN '+(i+1),80,90);x.font='26px Arial';let line='',y=160;for(const w of paras[i].split(/\s+/)){const n=line?line+' '+w:w;if(x.measureText(n).width>1220){x.fillText(line,80,y);line=w;y+=46}else line=n}if(line)x.fillText(line,80,y);z.file('halaman_'+String(i+1).padStart(2,'0')+'.jpg',await new Promise(r=>c.toBlob(r,'image/jpeg',.9)));}o.ext='zip';return z.generateAsync({type:'blob'})}
async function pdfToPptx(fs,o){const pdf=await pdfOpen(await rd(fs[0],'ArrayBuffer')),slides=[];for(let p=1;p<=pdf.numPages;p++){chk();const c=(await sampPages(pdf,[p],1.5))[0];slides.push(new File([await new Promise(r=>c.toBlob(r,'image/jpeg',.9))],`page${p}.jpg`,{type:'image/jpeg'}));prog(p/pdf.numPages*90,'Menyiapkan halaman '+p)}return imagesToPptx(slides,{title:'PDF ke PowerPoint'})}

const OPS=[
{id:"img2ppt",s:"Ubah foto atau hasil scan menjadi presentasi PowerPoint. Satu gambar per slide, otomatis pas ke kanvas 16:9.",i:"📊",t:"Gambar ke PowerPoint",a:"image/*",m:1,min:1,x:"pptx",fn:imagesToPptx,h:"Pilih beberapa gambar. Urutan slide mengikuti urutan file yang dipilih."},
{id:"ppt2txt",s:"Ambil teks dari seluruh slide PowerPoint dan simpan sebagai TXT.",i:"📝",t:"PowerPoint ke Teks",a:".pptx",x:"txt",fn:pptxText,h:"Mengekstrak teks yang tersimpan sebagai teks di slide. Teks di dalam gambar tidak ikut terbaca."},
{id:"ppt2pdf",s:"Susun teks yang terbaca dari slide menjadi PDF. Tata letak asli dan objek visual kompleks tidak dipertahankan.",i:"📕",t:"PowerPoint ke PDF",a:".pptx",x:"pdf",fn:pptxToPdf,h:"Konversi berbasis ekstraksi teks; bukan render identik seperti Microsoft PowerPoint."},
{id:"ppt2docx",s:"Ekspor teks tiap slide ke dokumen Word dengan pemisah judul slide.",i:"📘",t:"PowerPoint ke Word",a:".pptx",x:"docx",fn:pptxToDocx,h:"Teks dipertahankan, tata letak, animasi, dan gambar slide tidak ikut."},
{id:"ppt2jpg",s:"Ekspor ringkasan teks setiap slide menjadi JPG dalam satu ZIP.",i:"🖼️",t:"PowerPoint ke JPG",a:".pptx",x:"zip",fn:pptxToJpg,h:"Setiap slide dibuat sebagai gambar teks sederhana; desain asli tidak dirender."},
{id:"pdf2ppt",s:"Jadikan setiap halaman PDF sebagai satu slide PowerPoint 16:9.",i:"📊",t:"PDF ke PowerPoint",a:".pdf",x:"pptx",fn:pdfToPptx,h:"Halaman dipertahankan sebagai gambar, bukan elemen teks yang bisa diedit."},
{id:"docx2ppt",s:"Ubah paragraf Word menjadi slide PowerPoint yang dapat diedit.",i:"📊",t:"Word ke PowerPoint",a:".docx",x:"pptx",fn:docxToPptx,h:"Satu paragraf menjadi satu slide; format dan gambar Word tidak dipertahankan."},
{id:"docx2pdf",s:"Ekspor teks Word ke PDF yang rapi.",i:"📕",t:"Word ke PDF",a:".docx",x:"pdf",fn:docxToPdf,h:"Teks diekstrak dan ditata ulang; layout kompleks dan gambar tidak dipertahankan."},
{id:"docx2jpg",s:"Ekspor paragraf Word sebagai gambar JPG dalam ZIP.",i:"🖼️",t:"Word ke JPG",a:".docx",x:"zip",fn:docxToJpg,h:"Satu paragraf per gambar; format dokumen asli tidak dipertahankan."},
{id:"p_split",s:"Ambil halaman tertentu.",i:"✂️",t:"Ambil Halaman PDF",a:".pdf",x:"pdf",fn:p_split,tp:"Halaman, mis. 1-3,5"},
{id:"p_del",s:"Buang halaman yang tak perlu.",i:"🗑️",t:"Hapus Halaman PDF",a:".pdf",x:"pdf",fn:p_del,tp:"Halaman dihapus, mis. 2,4-5"},
{id:"p_rot",s:"Putar semua halaman.",i:"🔃",t:"Putar PDF",a:".pdf",x:"pdf",fn:p_rot,sel:[["90","90° searah jarum jam"],["180","180°"],["270","90° berlawanan"]]},
{id:"p_wm",s:"Tandai dokumen sebagai milikmu.",i:"💧",t:"Watermark PDF",a:".pdf",x:"pdf",fn:p_wm,tp:"Teks watermark (huruf latin)"},
{id:"p_num",s:"Beri nomor di tiap halaman.",i:"🔢",t:"Nomor Halaman PDF",a:".pdf",x:"pdf",fn:p_num},
{id:"p2j",s:"Halaman jadi gambar.",i:"🖼️",t:"PDF ke JPG",a:".pdf",x:"jpg",fn:p2j,sel:[["std","Kualitas standar"],["hi","Kualitas tinggi"]]},
{id:"png2jpg",s:"Format lebih ringan.",i:"🔀",t:"PNG ke JPG",a:"image/*",m:1,min:1,x:"jpg",fn:png2jpg,h:"Latar transparan menjadi putih."},
{id:"jpg2png",s:"Format tanpa kompresi lossy.",i:"🔀",t:"JPG ke PNG",a:"image/*",m:1,min:1,x:"png",fn:jpg2png},
{id:"portrait_land",s:"Perluas foto portrait ke landscape 16:9 tanpa crop. Foto sumber tetap utuh di tengah.",i:"🖼️",t:"Portrait ke Landscape",a:"image/*",m:1,min:1,x:"png",fn:portraitToLandscape,sel:[["ai","AI Outpaint (kiri/kanan diisi Gemini, foto asli dikomposit ulang) — mengirim foto ke server"],["smart","Smart Extend lokal · gratis tanpa batas"],["blur","Latar blur (foto diperkecil)"],["white","Latar putih (foto diperkecil)"],["black","Latar hitam (foto diperkecil)"]],h:`<b>Smart Extend lokal:</b> gratis tanpa batas, tanpa API key, dan foto tidak diunggah. Area tengah ditaruh kembali dari file sumber tanpa crop, filter, resize, atau transparansi; hanya sisi kiri dan kanan yang dibuat dari pola tepi foto. <b>Catatan jujur:</b> ini bukan AI generatif dan tidak dapat menciptakan objek/detail baru yang benar-benar memahami adegan. Hasil sisi dapat memiliki pola pantulan pada latar yang rumit. Ekspor PNG.`},
{id:"img_rs",s:"Ubah dimensi, rasio terjaga.",i:"📐",t:"Ubah Ukuran Gambar",a:"image/*",x:"jpg",fn:img_rs,tp:"Lebar (px), mis. 1200",sel:[[".9","Kualitas tinggi"],[".75","Seimbang"],[".55","Hemat"]]},
{id:"photo_studio",s:"Edit foto langsung di browser. File asli tidak ditimpa.",i:"🎨",t:"Studio Foto",a:"image/*",m:0,x:"jpg",fn:photoStudio,studio:1,h:"Atur crop dalam persen, rotasi, pencerminan, cahaya, kontras, dan format ekspor. Pemrosesan lokal; tidak mengunggah foto."},
{id:"c_pdf",s:"Persempit berkas, tanpa saksi.",i:"📕",t:"Kompres PDF",a:".pdf",c:1,x:"pdf",fn:c_pdf,h:"Ringan: rapikan struktur. Sedang/Kuat atau target: halaman jadi gambar (teks tidak bisa diseleksi)."},
{id:"c_docx",s:"Foto dilangsingkan, isi tetap utuh.",i:"📘",t:"Kompres Word",a:".docx",c:1,x:"docx",fn:c_docx,h:"Mengecilkan foto JPG di dalam dokumen."},
{id:"c_img",s:"Kecil di ukuran, besar di kualitas.",i:"🖼️",t:"Kompres Foto",a:"image/*",c:1,x:"jpg",fn:c_img},
{id:"c_vid",s:"Pekerjaan panjang. Sabar.",i:"🎬",t:"Kompres Video",a:"video/*",c:1,vid:1,x:"mp4",fn:c_vid,h:"Durasi video dijaga utuh dan dicek otomatis; kalau durasi berubah, hasil dibuang. Mode kompatibel butuh waktu sepanjang video: biarkan layar menyala dan jangan pindah tab."},
{id:"j2p",pg:1,s:"Foto jadi dokumen resmi.",i:"🔄",t:"JPG ke PDF",a:"image/*",m:1,min:1,x:"pdf",fn:j2p},
{id:"p2w",s:"Ambil teksnya, tinggalkan sisanya.",i:"🔁",t:"PDF ke Word",a:".pdf",x:"docx",fn:p2w,h:"Hanya teks, tata letak disederhanakan."},
{id:"m_docx",s:"Dua kontrak, satu berkas.",i:"🧩",t:"Gabung Word + Word",a:".docx",m:1,min:2,x:"docx",fn:m_docx,h:"Teks dan format dasar; gambar dari file ke-2 dst ikut digabung."},
{id:"m_img",pg:1,s:"Satukan semua bukti.",i:"🧩",t:"Gabung JPG + JPG",a:"image/*",m:1,min:2,x:"pdf",fn:m_img,mode:1},
{id:"m_pdf",s:"Satukan semua arsip.",i:"🧩",t:"Gabung PDF + PDF",a:".pdf",m:1,min:2,x:"pdf",fn:m_pdf}];

const LS={g:k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},s:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}};
let BUSY=false;
const GR=[["Kompres",["c_pdf","c_docx","c_img","c_vid"]],["Ubah",["j2p","p2w","p2j","ppt2pdf","ppt2docx","ppt2jpg","pdf2ppt","docx2ppt","docx2pdf","docx2jpg","png2jpg","jpg2png","portrait_land","img_rs","photo_studio"]],["Gabung",["m_pdf","m_docx","m_img"]],["Studio PDF",["p_split","p_del","p_rot","p_wm","p_num"]]];
const DEFAULT_LAYOUT={blocks:["welcome","stats","quick","recent","custom"],hiddenBlocks:[],tools:GR.flatMap(x=>x[1]),hiddenTools:[],customBlocks:[]};
let LAYOUT=Object.assign({},DEFAULT_LAYOUT,LS.g("mz_layout")||{});
LAYOUT.blocks=Array.isArray(LAYOUT.blocks)?LAYOUT.blocks.filter(x=>DEFAULT_LAYOUT.blocks.includes(x)):DEFAULT_LAYOUT.blocks.slice();DEFAULT_LAYOUT.blocks.forEach(x=>{if(!LAYOUT.blocks.includes(x))LAYOUT.blocks.push(x)});
LAYOUT.tools=Array.isArray(LAYOUT.tools)?LAYOUT.tools.filter(x=>OPS.some(o=>o.id===x)):DEFAULT_LAYOUT.tools.slice();DEFAULT_LAYOUT.tools.forEach(x=>{if(!LAYOUT.tools.includes(x))LAYOUT.tools.push(x)});
LAYOUT.hiddenBlocks=Array.isArray(LAYOUT.hiddenBlocks)?LAYOUT.hiddenBlocks.filter(x=>DEFAULT_LAYOUT.blocks.includes(x)):[];LAYOUT.hiddenTools=Array.isArray(LAYOUT.hiddenTools)?LAYOUT.hiddenTools.filter(x=>DEFAULT_LAYOUT.tools.includes(x)):[];LAYOUT.customBlocks=Array.isArray(LAYOUT.customBlocks)?LAYOUT.customBlocks.filter(x=>x&&typeof x.id==="string"&&typeof x.title==="string"&&typeof x.body==="string").slice(0,12):[];
const BLOCK_LABELS={welcome:["Salam pembuka","Judul dan informasi tanggal"],stats:["Ringkasan aktivitas","Statistik pemrosesan dan Vault"],quick:["Akses cepat","Pintasan alat pilihan"],recent:["Aktivitas terbaru","Lima operasi terakhir"],custom:["Bagian tambahan","Konten yang dibuat sendiri"]};
function renderTiles(){const html=GR.map(([g,ids])=>{const list=LAYOUT.tools.filter(i=>ids.includes(i)&&!LAYOUT.hiddenTools.includes(i));return list.length?`<div class="gl">${g}</div><div class="tg">`+list.map(i=>{const o=OPS.find(x=>x.id===i);return`<button class="tl" data-open="${i}"><span class="ti">${o.i}</span><span class="tn">${o.t.replace(/^Kompres |^Gabung /,"")}</span><span class="ta">›</span></button>`}).join("")+`</div>`:""}).join("");$("tiles").innerHTML=html||"<p class='mut'>Semua kartu alat disembunyikan. Aktifkan kembali melalui Pengaturan.</p>"}
renderTiles();
function formHTML(o){return `<div class="fm">${o.s?`<small>${o.s}</small>`:""}${o.h?`<small>${o.h}</small>`:""}<input id="f_${o.id}" type="file" accept="${o.a}"${o.m?" multiple":""} aria-label="Pilih file"><div class="fi" id="fi"></div><input id="n_${o.id}" placeholder="Nama file hasil (opsional)">`
 +(o.c?`<select id="l_${o.id}" aria-label="Tingkat kompres"><option value="ringan">Kompres ringan</option><option value="sedang" selected>Sedang</option><option value="kuat">Kuat</option></select><input id="t_${o.id}" type="number" min="0.05" step="0.05" inputmode="decimal" placeholder="Target ukuran (MB), opsional">`:"")
 +(o.vid?`<select id="r_${o.id}" aria-label="Resolusi"><option value="720">Resolusi 720p (disarankan)</option><option value="1080">1080p</option><option value="480">480p</option><option value="360">360p</option><option value="asli">Asli</option></select>`:"")
 +(o.m?`<select id="s_${o.id}" aria-label="Urutan"><option value="pilih">Urutan: sesuai pilihan</option><option value="nama">Urutan: nama file A–Z</option></select>`:"")
 +(o.pg?`<select id="p_${o.id}" aria-label="Ukuran halaman"><option value="asli">Halaman: sesuai ukuran gambar</option><option value="a4">Halaman: A4 (gambar dipas)</option></select>`:"")
 +(o.mode?`<select id="o_m_img" aria-label="Mode"><option value="pdf">Jadi 1 PDF</option><option value="img">Jadi 1 gambar panjang</option></select>`:"")
 +(o.tp?`<input id="tx_${o.id}" placeholder="${o.tp}">`:"")+(o.sel?`<select id="sv_${o.id}" aria-label="Opsi">${o.sel.map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}</select>`:"")+(o.studio?`<div class="studio-fields"><label>Rotasi<select id="rot_photo"><option value="0">Tidak diputar</option><option value="90">90° kanan</option><option value="180">180°</option><option value="270">90° kiri</option></select></label><label>Rasio crop<select id="ratio_photo" aria-label="Rasio crop"><option value="free">Bebas</option><option value="1:1">1:1 (persegi)</option><option value="3:4">3:4</option><option value="4:5">4:5</option><option value="2:3">2:3</option><option value="3:5">3:5</option><option value="5:7">5:7</option><option value="9:16">9:16</option></select></label><label>Orientasi<select id="orient_photo"><option value="potret">Potret</option><option value="land">Landscape</option></select></label><label>Crop kiri (%)<input id="cl_photo" type="number" min="0" max="45" value="0"></label><label>Crop atas (%)<input id="ct_photo" type="number" min="0" max="45" value="0"></label><label>Crop kanan (%)<input id="cr_photo" type="number" min="0" max="45" value="0"></label><label>Crop bawah (%)<input id="cb_photo" type="number" min="0" max="45" value="0"></label><label>Cahaya (%)<input id="bri_photo" type="number" min="30" max="200" value="100"></label><label>Kontras (%)<input id="con_photo" type="number" min="30" max="200" value="100"></label><label>Kualitas JPG/WebP (%)<input id="qual_photo" type="number" min="55" max="98" value="92"></label><label>Format<select id="fmt_photo"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label><label><input id="flipx_photo" type="checkbox"> Balik horizontal</label><label><input id="flipy_photo" type="checkbox"> Balik vertikal</label></div>`:"")+`<button class="btn pk" data-id="${o.id}">Laksanakan</button></div>`}
function openTool(id){const o=OPS.find(x=>x.id===id);R=null;showR();$("pg").style.display="none";$("sht").textContent=o.i+" "+o.t;$("sf").innerHTML=formHTML(o);renderFileSelection($("sf").querySelector('input[type="file"]'));{const l=$("l_"+id);if(l)l.value=S.q}$("sh").hidden=false;document.body.style.overflow="hidden";$("sc").scrollTop=0;say("calm","Silakan. Pilih berkasnya.")}
function closeTool(){if(BUSY)return toast("Sedang bekerja…");$("sh").hidden=true;document.body.style.overflow=""}
$("sc").onclick=e=>{const b=e.target.closest("button[data-id]");if(b)run(b.dataset.id,b)};
$("shx").onclick=closeTool;$("sh").onclick=e=>{if(e.target.id==="sh")closeTool()};
function escapeHTML(value){return String(value).replace(/[&<>"\']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;", "\'":"&#39;"}[ch]));}
function renderFileSelection(input){
 const box=$("fi");if(!box||!input)return;const files=[...input.files],total=files.reduce((sum,file)=>sum+file.size,0);
 if(!files.length){box.innerHTML='<div class="file-panel-empty">Belum ada berkas dipilih.</div>';return}
 const cards=files.map((file,index)=>{const isImage=file.type.startsWith("image/");const url=isImage?URL.createObjectURL(file):"";const visual=isImage?`<img src="${url}" alt="Pratinjau ${escapeHTML(file.name)}">`:`<div class="file-preview-generic" aria-hidden="true">▤</div>`;return `<article class="file-preview" data-file-index="${index}">${visual}<button type="button" class="file-preview-remove" data-file-remove="${index}" aria-label="Batalkan pilihan ${escapeHTML(file.name)}">×</button><div class="file-preview-meta"><span class="file-preview-name" title="${escapeHTML(file.name)}">${escapeHTML(file.name)}</span><span class="file-preview-size">${kb(file.size)}</span></div></article>`}).join("");
 box.innerHTML=`<section class="file-panel" aria-label="Berkas yang dipilih"><div class="file-panel-head"><span>${files.length} berkas dipilih <small>· ${kb(total)}</small></span><button type="button" class="file-panel-clear" data-file-clear>Batalkan semua</button></div><div class="file-preview-list">${cards}</div></section>`;
 box.querySelectorAll("img").forEach(img=>img.addEventListener("load",()=>{if(img.dataset.objectUrl){URL.revokeObjectURL(img.dataset.objectUrl)}}));
 box.querySelectorAll("img").forEach((img,i)=>{if(files[i]?.type.startsWith("image/"))img.dataset.objectUrl=img.src});
}
$("sc").addEventListener("change",e=>{if(e.target.type!=="file")return;const fs=[...e.target.files];renderFileSelection(e.target);if(fs.length)say("det",pick(["Pilihan tepat.","Berkas diterima.","Siap dikerjakan."]))});
$("sc").addEventListener("click",e=>{const remove=e.target.closest("[data-file-remove]"),clear=e.target.closest("[data-file-clear]");if(!remove&&!clear)return;const input=$("sc").querySelector('input[type="file"]');if(!input)return;const files=[...input.files];if(clear)files.length=0;else files.splice(Number(remove.dataset.fileRemove),1);try{const dt=new DataTransfer();files.forEach(file=>dt.items.add(file));input.files=dt.files;renderFileSelection(input)}catch(err){toast("Browser tidak mendukung pembatalan pilihan satu per satu. Pilih ulang berkas.");input.value="";renderFileSelection(input)}});
// UI status helper
const pick=a=>a[Math.floor(Math.random()*a.length)],PR=["Selesai dengan baik.","Hasil siap."];function say(){}
function save(name,blob){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
const S=Object.assign({q:"sedang",keep:true},LS.g("mz_set")||{});
const DB=new Promise((ok,no)=>{try{const r=indexedDB.open("mavenza",1);r.onupgradeneeded=()=>{["files","hist","outs"].forEach(n=>r.result.createObjectStore(n,{keyPath:"id",autoIncrement:true}))};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}});DB.catch(()=>{});
const tx=(st,m,fn)=>DB.then(d=>new Promise((ok,no)=>{const t=d.transaction(st,m),q=fn(t.objectStore(st));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)}));
const dbAll=st=>tx(st,"readonly",s=>s.getAll()),dbKeys=st=>tx(st,"readonly",s=>s.getAllKeys()),dbGet=(st,k)=>tx(st,"readonly",s=>s.get(k)),dbAdd=(st,v)=>tx(st,"readwrite",s=>s.add(v)),dbPut=(st,v)=>tx(st,"readwrite",s=>s.put(v)),dbDel=(st,k)=>tx(st,"readwrite",s=>s.delete(k)),dbClr=st=>tx(st,"readwrite",s=>s.clear());
const saveS=()=>LS.s("mz_set",S),when=t=>new Date(t).toLocaleString("id-ID",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
async function verify(b,ext){if(!b||!b.size)throw Error("Hasil kosong");try{if(ext==="pdf"){const p=await pdfOpen(await rd(b,"ArrayBuffer"));return"PDF valid · "+p.numPages+" halaman"}
 if(/^(jpe?g|png)$/.test(ext)){const i=await bmp(b);return"Gambar valid · "+i.width+"×"+i.height}
 if(ext==="docx"||ext==="zip"||ext==="pptx"){const z=await JSZip.loadAsync(b);if(ext==="docx"&&!z.file("word/document.xml"))throw Error("x");if(ext==="pptx"&&!z.file("ppt/presentation.xml"))throw Error("x");return ext==="docx"?"DOCX valid":ext==="pptx"?"PPTX valid · "+Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/i.test(n)).length+" slide":"ZIP valid · "+Object.keys(z.files).length+" berkas"}
 if(/^(mp4|webm)$/.test(ext)){const m=await vMeta(b);return"Video dapat diputar · "+(isFinite(m.d)?fmtT(m.d)+" · ":"")+m.w+"×"+m.h}}catch(e){return"⚠️ Peringatan: hasil tidak lolos pemeriksaan"}return"Ukuran wajar"}
let orderTimer=null,orderBusy=false,orderCrop={},selectedPage=0;
async function renderPdfOrder(){
 if(!R||!R.orderSource||R.orderCount<1)return;const box=$("pdfOrder");if(!box)return;
 box.innerHTML='<div class="order-head"><b>✦ Atur halaman PDF</b><span class="order-help">Seret untuk mengubah tata letak</span></div><div class="order-help">Urutkan halaman, hapus yang tidak diperlukan, atau pilih halaman lalu potong sisi-sisinya. Hasil PDF diperbarui otomatis.</div><div class="page-edit-tools"><label>Kiri %<input id="cropL" type="number" min="0" max="45" value="0"></label><label>Kanan %<input id="cropR" type="number" min="0" max="45" value="0"></label><label>Atas %<input id="cropT" type="number" min="0" max="45" value="0"></label><label>Bawah %<input id="cropB" type="number" min="0" max="45" value="0"></label><button type="button" id="applyCrop">Potong halaman terpilih</button><button type="button" id="resetCrop">Reset potongan</button></div><div class="order-grid" id="orderGrid"></div><span class="order-status" id="orderStatus" aria-live="polite">Memuat pratinjau...</span>';
 try{const pdf=await pdfOpen(await rd(R.orderSource,"ArrayBuffer")),grid=$("orderGrid");orderCrop={};
 for(let i=0;i<pdf.numPages;i++){const pg=await pdf.getPage(i+1),vp=pg.getViewport({scale:.32}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
 const item=document.createElement('div');item.className='order-item';item.draggable=true;item.dataset.index=String(i);item.innerHTML='<img alt="Pratinjau halaman '+(i+1)+'"><span class="order-no">Halaman '+(i+1)+'</span><div class="order-actions"><button type="button" data-move="-1" aria-label="Geser ke atas">↑</button><button type="button" data-move="1" aria-label="Geser ke bawah">↓</button><button type="button" data-select>Potong</button><button type="button" class="page-delete" data-delete>Hapus</button></div>';
 item.querySelector('img').src=c.toDataURL('image/jpeg',.72);item.querySelector('[data-select]').onclick=()=>{selectedPage=Number(item.dataset.index);grid.querySelectorAll('.order-item').forEach(x=>x.style.outline='');item.style.outline='2px solid var(--gold)';const v=orderCrop[selectedPage]||[0,0,0,0];['cropL','cropR','cropT','cropB'].forEach((id,k)=>$(id).value=v[k]);$('orderStatus').textContent='Halaman '+(selectedPage+1)+' dipilih. Atur persentase potongan lalu tekan Potong halaman terpilih.'};
 item.querySelector('[data-delete]').onclick=()=>{if(grid.children.length<=1)return toast('PDF harus memiliki minimal satu halaman');item.remove();updateOrderLabels();scheduleOrderApply()};
 item.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const all=[...grid.children],idx=all.indexOf(item),to=idx+Number(b.dataset.move);if(to<0||to>=all.length)return;if(to<idx)grid.insertBefore(item,all[to]);else grid.insertBefore(all[to],item);updateOrderLabels();scheduleOrderApply()});
 item.addEventListener('dragstart',e=>{item.classList.add('dragging');e.dataTransfer.setData('text/plain',item.dataset.index)});item.addEventListener('dragend',()=>{item.classList.remove('dragging');scheduleOrderApply()});item.addEventListener('dragover',e=>e.preventDefault());item.addEventListener('drop',e=>{e.preventDefault();const from=grid.querySelector('.dragging');if(!from||from===item)return;const r=item.getBoundingClientRect();grid.insertBefore(from,e.clientY>r.top+r.height/2?item.nextSibling:item);updateOrderLabels();scheduleOrderApply()});grid.append(item);c.width=c.height=1;
 }
 $('applyCrop').onclick=()=>{const vals=['cropL','cropR','cropT','cropB'].map(id=>Math.max(0,Math.min(45,Number($(id).value)||0)));if(vals[0]+vals[1]>=90||vals[2]+vals[3]>=90)return toast('Potongan terlalu besar');orderCrop[selectedPage]=vals;scheduleOrderApply()};$('resetCrop').onclick=()=>{delete orderCrop[selectedPage];['cropL','cropR','cropT','cropB'].forEach(id=>$(id).value=0);scheduleOrderApply()};
 updateOrderLabels();$('orderStatus').textContent='Pilih halaman untuk memotong, seret untuk mengurutkan, atau tekan Hapus.';await applyPdfOrder();
 }catch(e){box.innerHTML='<span class="order-status">Editor halaman gagal dimuat: '+xe(String(e.message||e))+'</span>'}
}
function updateOrderLabels(){const g=$("orderGrid");if(!g)return;[...g.children].forEach((el,i)=>{el.querySelector('.order-no').textContent='Urutan '+(i+1);el.setAttribute('aria-label','Urutan '+(i+1))})}
function scheduleOrderApply(){clearTimeout(orderTimer);const st=$("orderStatus");if(st)st.textContent='Memperbarui PDF...';orderTimer=setTimeout(applyPdfOrder,280)}
async function applyPdfOrder(){
 if(orderBusy||!R||!R.orderSource)return;const grid=$("orderGrid");if(!grid)return;const order=[...grid.children].map(el=>Number(el.dataset.index));if(!order.length)return;orderBusy=true;
 try{const src=await PDFLib.PDFDocument.load(await rd(R.orderSource,'ArrayBuffer')),out=await PDFLib.PDFDocument.create(),pages=await out.copyPages(src,order);pages.forEach((p,i)=>{const crop=orderCrop[order[i]];if(crop){const z=p.getSize(),x=z.width*crop[0]/100,y=z.height*crop[3]/100,w=z.width*(1-(crop[0]+crop[1])/100),h=z.height*(1-(crop[2]+crop[3])/100);p.setCropBox(x,y,w,h)}out.addPage(p)});const blob=new Blob([await out.save()],{type:'application/pdf'});R.blob=blob;R.after=blob.size;R.val='PDF valid · '+order.length+' halaman · tata letak diperbarui';R.orderCount=order.length;if(R.outId)dbPut('outs',{id:R.outId,blob,name:R.name}).catch(()=>{});if(R.histId)dbGet('hist',R.histId).then(h=>{if(h){h.after=blob.size;h.note=R.val;h.outName=R.name;dbPut('hist',h).catch(()=>{})}}).catch(()=>{});if(R.vaultId){const saved=await dbGet('files',R.vaultId);if(saved){saved.blob=blob;saved.size=blob.size;saved.type='application/pdf';await dbPut('files',saved)}}const preview= document.querySelector('#resultPreview canvas');if(preview){try{const pdf=await pdfOpen(await rd(blob,'ArrayBuffer')),page=await pdf.getPage(1),vp=page.getViewport({scale:Math.min(1.35,Math.max(.55,innerWidth/760))});preview.width=Math.ceil(vp.width);preview.height=Math.ceil(vp.height);await page.render({canvasContext:preview.getContext('2d'),viewport:vp}).promise}catch(e){}}const st=$("orderStatus");if(st)st.textContent='✓ PDF diperbarui: '+order.length+' halaman. Hasil unduhan sudah memakai urutan, penghapusan, dan potongan terbaru.';const info=$("res"),small=info.querySelector('.order-meta');if(small)small.textContent=kb(R.before)+' → '+kb(R.after);
 }catch(e){const st=$("orderStatus");if(st)st.textContent='Gagal menerapkan perubahan: '+String(e.message||e)}finally{orderBusy=false}
}
function resultExt(){const name=String(R?.name||"");return name.includes(".")?name.split(".").pop().toLowerCase():""}
async function resultPreview(generation){
 if(!R)return;const ext=resultExt(),box=document.createElement("section");box.className="result-preview";box.id="resultPreview";
 const title=document.createElement("h4");title.textContent="Pratinjau berkas";box.append(title);
 const stage=document.createElement("div");stage.className="preview-stage";box.append(stage);
 const mime=R.blob?.type||"";const url=URL.createObjectURL(R.blob);const isImg=/^image\/(png|jpeg|webp|gif)$/.test(mime)||/^(png|jpe?g|webp|gif)$/.test(ext);
 // URL gambar dilepas sesudah <img> selesai dimuat/gagal; URL video/audio dilepas saat pratinjau diganti/ditutup (showR).
 if(isImg)R.previewUrl=null;else R.previewUrl=url;
 const stale=()=>generation!==undefined&&generation!==previewGeneration;
 if(/^image\/(png|jpeg|webp|gif)$/.test(mime)||/^(png|jpe?g|webp|gif)$/.test(ext)){
  const img=document.createElement("img"),info={name:R.name,mime,size:R.blob?.size};img.alt="Pratinjau hasil "+R.name;img.loading="eager";
  img.onload=()=>URL.revokeObjectURL(url);
  img.onerror=()=>{console.error("[MAVENZA] <img> gagal memuat blob pratinjau.",info,"Kemungkinan: blob kosong/rusak, MIME tidak cocok dengan isi, atau CSP memblokir blob: pada img-src.");URL.revokeObjectURL(url);stage.textContent="Gambar tidak dapat ditampilkan sebagai pratinjau. Berkas hasil tetap tersedia."};
  if(!R.blob||!R.blob.size)console.error("[MAVENZA] Blob pratinjau kosong.",info);
  img.src=url;stage.append(img);
  if(["png","jpg","jpeg","webp"].includes(ext)){
   const controls=document.createElement("div");controls.className="preview-controls";
   controls.innerHTML='<label>Rotasi <select id="editRotation"><option value="0">Asli</option><option value="90">90° kanan</option><option value="180">180°</option><option value="270">90° kiri</option></select></label><label>Cahaya <input id="editBrightness" type="range" min="50" max="160" value="100"></label><label>Kontras <input id="editContrast" type="range" min="50" max="160" value="100"></label><button class="btn o" id="editImageReset" type="button">Reset</button><button class="btn pk" id="editImageApply" type="button">Terapkan edit</button>';
   box.append(controls);const help=document.createElement("p");help.className="preview-help";help.textContent="Edit langsung pada hasil. Berkas asli tetap tidak berubah; perubahan diterapkan ke salinan hasil.";box.append(help);
   // PENTING: box belum dipasang ke document, jadi document.getElementById ($) mengembalikan null di sini.
   const q=id=>controls.querySelector("#"+id);
   const update=()=>{img.style.filter=`brightness(${q("editBrightness").value}%) contrast(${q("editContrast").value}%)`;img.style.transform=`rotate(${q("editRotation").value}deg)`};
   ["editRotation","editBrightness","editContrast"].forEach(id=>q(id).addEventListener("input",update));
   q("editImageReset").onclick=()=>{q("editRotation").value="0";q("editBrightness").value="100";q("editContrast").value="100";update()};
   q("editImageApply").onclick=async()=>{const b=q("editImageApply");b.disabled=true;try{const source=await bmp(R.blob),rot=Number(q("editRotation").value),swap=rot%180!==0,w=swap?source.height:source.width,h=swap?source.width:source.height,scale=Math.min(1,Math.sqrt(40000000/(w*h))),c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));const x=c.getContext("2d");x.filter=`brightness(${q("editBrightness").value}%) contrast(${q("editContrast").value}%)`;x.translate(c.width/2,c.height/2);x.rotate(rot*Math.PI/180);x.drawImage(source,-source.width*scale/2,-source.height*scale/2,source.width*scale,source.height*scale);const type=ext==="png"?"image/png":ext==="webp"?"image/webp":"image/jpeg",blob=await new Promise((ok,no)=>c.toBlob(v=>v?ok(v):no(Error("Gagal mengekspor hasil edit.")),type,.94));if(!blob||!blob.size)throw Error("Hasil edit kosong.");if(blob.type!==type){console.warn("[MAVENZA] Browser tidak mendukung "+type+", hasil diekspor sebagai "+blob.type);R.name=R.name.replace(/\.[^.]+$/,"")+"."+extFromMime(blob.type)}R.blob=blob;R.after=blob.size;R.val=`Gambar diedit · ${c.width}×${c.height}px`;if(R.outId)await dbPut("outs",{id:R.outId,blob:R.blob,name:R.name}).catch(()=>{});if(R.vaultId){const v=await dbGet("files",R.vaultId);if(v){v.blob=R.blob;v.size=R.blob.size;v.type=R.blob.type;await dbPut("files",v)}}source.close?.();c.width=c.height=1;showR();toast("Perubahan gambar diterapkan") }catch(e){console.error("[MAVENZA] Edit gambar gagal:",e);toast(e.message||"Edit gagal")}finally{b.disabled=false}};
  }
 }else if(ext==="pdf"||mime==="application/pdf"){
  const canvas=document.createElement("canvas");canvas.setAttribute("aria-label","Pratinjau halaman pertama PDF");stage.append(canvas);pdfOpen(await rd(R.blob,"ArrayBuffer")).then(async pdf=>{const page=await pdf.getPage(1),vp=page.getViewport({scale:Math.min(1.35,Math.max(.55,innerWidth/760))});canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);await page.render({canvasContext:canvas.getContext("2d"),viewport:vp}).promise}).catch(()=>{stage.textContent="Pratinjau PDF tidak dapat dimuat. Berkas tetap dapat diunduh."});
 }else if(["mp4","webm","ogg"].includes(ext)){const v=document.createElement("video");v.controls=true;v.src=url;stage.append(v)}
 else if(["mp3","wav","m4a","aac"].includes(ext)){const a=document.createElement("audio");a.controls=true;a.src=url;stage.append(a)}
 else if(["txt","md","csv","json","html","htm","xml","svg"].includes(ext)&&R.blob.size<=2*1024*1024){
  stage.textContent="Berkas teks dapat diedit di bawah ini.";const area=document.createElement("textarea");area.id="resultTextEditor";area.spellcheck=false;area.value=await R.blob.text();box.append(area);const apply=document.createElement("button");apply.className="btn pk";apply.type="button";apply.textContent="Terapkan perubahan teks";apply.onclick=async()=>{R.blob=new Blob([area.value],{type:mime||"text/plain;charset=utf-8"});R.after=R.blob.size;R.val="Teks diperbarui";if(R.outId)await dbPut("outs",{id:R.outId,blob:R.blob,name:R.name}).catch(()=>{});if(R.vaultId){const v=await dbGet("files",R.vaultId);if(v){v.blob=R.blob;v.size=R.blob.size;v.type=R.blob.type;await dbPut("files",v)}}showR();toast("Perubahan teks diterapkan")};box.append(apply);
 }else{
  stage.innerHTML='<div style="text-align:center;padding:24px"><div style="font-size:42px">📄</div><b></b><p class="preview-help">Format ini belum memiliki editor visual di browser. Berkas tetap dapat diunduh atau dibuka dengan aplikasi yang sesuai.</p></div>';stage.querySelector("b").textContent=R.name;
 }
 const rename=document.createElement("div");rename.className="preview-controls";rename.innerHTML='<input id="resultName" type="text" maxlength="150" aria-label="Nama berkas" placeholder="Nama berkas">';const saveName=document.createElement("button");saveName.className="btn o";saveName.type="button";saveName.textContent="Ubah nama";saveName.onclick=async()=>{const v=$("resultName").value.trim().replace(/[\\/:*?"<>|]/g,"_").replace(/[. ]+$/ ,"");if(!v)return toast("Nama berkas tidak boleh kosong");const ext=resultExt(),base=v.replace(/\.[^.]+$/ ,"");R.name=(base||"hasil")+(ext?"."+ext:"");if(R.outId)await dbPut("outs",{id:R.outId,blob:R.blob,name:R.name}).catch(()=>{});if(R.vaultId){const f=await dbGet("files",R.vaultId);if(f){f.name=R.name;await dbPut("files",f)}}showR();toast("Nama berkas diperbarui")};rename.append(saveName);box.append(rename);rename.querySelector("#resultName").value=R.name;
 if(stale()){if(isImg)URL.revokeObjectURL(url);else if(R&&R.previewUrl===url){URL.revokeObjectURL(url);R.previewUrl=null}return null}
 return box;
}
let previewGeneration=0;
function showR(){const generation=++previewGeneration,current=R;const p=$("res");if(R?.previewUrl){URL.revokeObjectURL(R.previewUrl);R.previewUrl=null}if(!R){p.style.display="none";return}p.style.display="block";p.textContent="";
 const add=(t,tg,c)=>{const e=document.createElement(tg||"div");e.textContent=t;if(c)e.className=c;p.append(e)},btn=(t,c,f)=>{const b=document.createElement("button");b.className="btn "+c;b.textContent=t;b.onclick=f;return b};
 add("✅ "+R.name,"b");add(kb(R.before)+" → "+kb(R.after)+(R.after<R.before?" · hemat "+Math.round(100-R.after*100/R.before)+"%":R.after>R.before?" · lebih besar dari aslinya":""));p.lastChild.classList.add("order-meta");
 add("⏱ "+(Number(R.dur||0)/1000).toFixed(1)+" dtk · "+(R.val||"Berkas siap"),"small");if(R.note)add("ℹ️ "+R.note,"small");
 // Area review dibuat langsung agar pengguna selalu melihat pratinjau sebelum memilih tindakan.
 if(R.orderSource&&R.orderCount>0){const ed=document.createElement("div");ed.id="pdfOrder";ed.className="order-editor";p.append(ed);renderPdfOrder()}
 const review=document.createElement("div");review.className="result-preview";review.id="resultReviewLoading";review.innerHTML='<h4>Pratinjau hasil</h4><div class="preview-stage" role="status">Menyiapkan pratinjau…</div>';p.append(review);
 add("Berkas asli tetap aman. Tidak ada unduhan otomatis — periksa hasilnya terlebih dahulu, lalu pilih Simpan hasil jika sudah sesuai.","small");
 const row=document.createElement("div");row.className="row";row.append(btn("⬇️ Simpan hasil","pk",()=>save(R.name,R.blob)));
 if(R.orig)row.append(btn("Unduh asli","o",()=>save(R.orig.name,R.orig)));
 row.append(btn(R.vaultId?"Perbarui Vault":"Ke Vault","o",async()=>{try{if(R.vaultId){const saved=await dbGet("files",R.vaultId);if(!saved)throw Error("Berkas Vault tidak ditemukan");saved.name=R.name;saved.type=R.blob.type;saved.size=R.blob.size;saved.blob=R.blob;await dbPut("files",saved)}else{R.vaultId=await dbAdd("files",{name:R.name,type:R.blob.type,size:R.blob.size,ts:Date.now(),fav:false,blob:R.blob})}toast("Vault diperbarui") }catch(e){toast("Gagal menyimpan ke Vault")}}));
 try{const f=new File([R.blob],R.name,{type:R.blob.type||"application/octet-stream"});if(navigator.canShare&&navigator.canShare({files:[f]}))row.append(btn("Bagikan","o",()=>navigator.share({files:[f]}).catch(()=>{})))}catch(e){}
 row.append(btn("Tutup","o",()=>{const fromVault=!!R.vaultId;R=null;showR();if(fromVault)vaultR()}));p.append(row);
 resultPreview(generation).then(el=>{const placeholder=$("resultReviewLoading");if(generation===previewGeneration&&R===current&&placeholder){if(el)placeholder.replaceWith(el);else placeholder.querySelector(".preview-stage").textContent="Pratinjau tidak tersedia untuk format ini. Hasil tetap aman dan belum diunduh."}}).catch(err=>{console.error("[MAVENZA] Pratinjau gagal dimuat:",err,{name:current?.name,type:current?.blob?.type,size:current?.blob?.size});const placeholder=$("resultReviewLoading");if(generation===previewGeneration&&R===current&&placeholder)placeholder.querySelector(".preview-stage").textContent="Pratinjau gagal dimuat. Hasil tetap aman dan belum diunduh. (Detail: "+(err&&err.message||err)+")"})}
async function run(id,btn){const o=OPS.find(x=>x.id===id),fs=[...$("f_"+id).files];
 if(!fs.length)return toast("Pilih file dulu");if(o.min&&fs.length<o.min)return toast("Pilih minimal "+o.min+" file");if(fs.find(f=>!f.size))return toast("Ada file kosong");
 if(val("s_"+id)==="nama")fs.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
 const tg=parseFloat(val("t_"+id)),oo={title:val("n_"+id).trim(),page:val("p_"+id)||"asli",lv:val("l_"+id)||"sedang",T:tg>0?tg*1048576:0,res:val("r_"+id)||"720",mode:id==="m_img"?val("o_m_img"):null,note:"",ext:null,tx:val("tx_"+id).trim(),sv:val("sv_"+id),rot:val("rot_photo"),cl:val("cl_photo"),ct:val("ct_photo"),cr:val("cr_photo"),cb:val("cb_photo"),bri:val("bri_photo"),con:val("con_photo"),qual:val("qual_photo"),fmt:val("fmt_photo"),ratio:val("ratio_photo"),orient:val("orient_photo"),flipX:!!$("flipx_photo")?.checked,flipY:!!$("flipy_photo")?.checked},
 nm=(base(val("n_"+id).trim()).replace(/[\\\/:*?"<>|]/g,"_").replace(/[. ]+$/,"")||(base(fs[0].name)+(id[0]==="m"?"_gabungan":"_hasil"))).slice(0,150),
 before=fs.reduce((a,f)=>a+f.size,0),t0=performance.now(),rec={name:fs[0].name+(fs.length>1?" (+"+(fs.length-1)+")":""),op:o.t,opId:id,ts:Date.now(),n:fs.length,before,after:0,dur:0,status:"Gagal",note:"",outId:null};
 BUSY=true;btn.disabled=true;btn.textContent="Memproses…";CANCEL=false;prog(2,"Menyiapkan...");say("calm","Memulai pemrosesan.",3000);
 try{const b=await o.fn(fs,oo),ext=oo.ext||(b===fs[0]?fs[0].name.split(".").pop().toLowerCase():(id==="m_img"&&oo.mode==="img"?"jpg":o.x));prog(98,"Memeriksa hasil...");const v=await verify(b,ext),dur=performance.now()-t0;
  R={name:nm+"."+ext,blob:b,before,after:b.size,note:oo.note,val:v,dur,orig:fs.length===1?fs[0]:null};if(ext==="pdf"){try{const pd=await pdfOpen(await rd(b,"ArrayBuffer"));if(pd.numPages>0){R.orderSource=b;R.orderCount=pd.numPages}}catch(e){}}
  Object.assign(rec,{after:b.size,dur,status:v.startsWith("⚠️")?"Peringatan":"Berhasil",note:oo.note||v,outName:R.name});
  if(S.keep&&b.size<=1e8){try{rec.outId=await dbAdd("outs",{blob:b,name:R.name});R.outId=rec.outId}catch(e){}}
  toast("Beres ✔");say("det",(R.after<R.before?"Beres! Hemat "+Math.round(100-R.after*100/R.before)+"%. ":"Beres. ")+pick(PR),5200)}
 catch(e){R=null;const em=String(e&&e.message||e);rec.dur=performance.now()-t0;rec.status=em==="Dibatalkan"?"Dibatalkan":"Gagal";rec.note=em;toast("Gagal: "+em);say("rage",em==="Dibatalkan"?"Dibatalkan.":"Ada kendala: "+em.slice(0,70),5200)}
 try{R&&(R.histId=await dbAdd("hist",rec))}catch(e){}
 BUSY=false;btn.disabled=false;btn.textContent="Laksanakan";$("pg").style.display="none";showR();$("sc").scrollTop=0;dash();if(!$("pg_hist").hidden)histR()}
// ===== Halaman =====
const PG=["dash","tools","vault","hist","set"],cls={Berhasil:"ok",Peringatan:"wr",Gagal:"er",Dibatalkan:"mut"};
async function dash(){const h=new Date().getHours();$("gt").textContent=(h<4?"Selamat malam":h<11?"Selamat pagi":h<15?"Selamat siang":h<18?"Selamat sore":"Selamat malam")+".";$("gs").textContent=new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"})+" · Pilih alat yang ingin digunakan.";
 const H=await dbAll("hist").catch(()=>[]),V=await dbAll("files").catch(()=>[]),ok=H.filter(x=>x.status==="Berhasil"||x.status==="Peringatan"),st=[[H.reduce((a,x)=>a+(x.status==="Berhasil"||x.status==="Peringatan"?x.n:0),0),"Berkas diproses"],[kb(ok.reduce((a,x)=>a+Math.max(0,x.before-x.after),0)),"Ruang dihemat"],[ok.length,"Operasi sukses"],[H.filter(x=>x.status==="Gagal").length,"Operasi gagal"],[V.length,"Berkas di Vault"]];
 $("st").innerHTML=st.map(([a,b])=>"<div><b>"+a+"</b><span>"+b+"</span></div>").join("");
 $("qa").innerHTML=["c_pdf","p2w","m_pdf","j2p","c_vid"].map(i=>{const o=OPS.find(x=>x.id===i);return`<button class="tl" data-open="${i}"><span class="ti">${o.i}</span><span class="tn">${o.t}</span></button>`}).join("")+`<button class="tl" data-go="vault"><span class="ti">🗄️</span><span class="tn">Vault</span></button>`;
 $("rc").innerHTML=H.length?H.slice(-5).reverse().map(x=>`<div class="it"><div><b>${xe(x.name)}</b><small>${xe(x.op)} · ${when(x.ts)}</small></div><small class="${cls[x.status]}">${x.status}</small></div>`).join(""):'<p class="mut">Belum ada operasi. Pilih alat di atas untuk memulai.</p>'}
function renderCustomBlocks(){const host=$("customBlocks");if(!host)return;host.innerHTML="";host.parentElement.hidden=LAYOUT.customBlocks.length===0||LAYOUT.hiddenBlocks.includes("custom");LAYOUT.customBlocks.forEach(item=>{const card=document.createElement("article");card.className="it custom-dashboard-card";const title=document.createElement("b");title.textContent=item.title;const body=document.createElement("p");body.textContent=item.body;body.className="mut";body.style.margin="7px 0 0";card.append(title,body);host.append(card)})}
function applyLayout(){const root=$("pg_dash");LAYOUT.blocks.forEach(key=>{const el=$("block-"+key);if(el){el.hidden=LAYOUT.hiddenBlocks.includes(key);root.appendChild(el)}});renderTiles();renderCustomBlocks()}
function renderLayoutEditor(){const b=$("layoutBlocks"),t=$("layoutTools");b.innerHTML=LAYOUT.blocks.map((key,i)=>{const [name,desc]=BLOCK_LABELS[key],hidden=LAYOUT.hiddenBlocks.includes(key);return`<div class="layout-row"><div class="layout-row-name">${name}<small>${desc}</small></div><div class="layout-row-controls"><button type="button" data-move="block" data-key="${key}" data-dir="-1" aria-label="Naikkan ${name}" ${i===0?'disabled':''}>↑</button><button type="button" data-move="block" data-key="${key}" data-dir="1" aria-label="Turunkan ${name}" ${i===LAYOUT.blocks.length-1?'disabled':''}>↓</button><button type="button" class="layout-toggle" data-toggle="block" data-key="${key}" aria-pressed="${!hidden}">${hidden?'Tampilkan':'Tampil'}</button></div></div>`}).join("");t.innerHTML=LAYOUT.tools.map((id,i)=>{const o=OPS.find(x=>x.id===id);if(!o)return"";const hidden=LAYOUT.hiddenTools.includes(id);return`<div class="layout-row"><div class="layout-row-name">${o.i} ${o.t}<small>${GR.find(g=>g[1].includes(id))?.[0]||"Alat"}</small></div><div class="layout-row-controls"><button type="button" data-move="tool" data-key="${id}" data-dir="-1" aria-label="Naikkan ${o.t}" ${i===0||GR.find(g=>g[1].includes(LAYOUT.tools[i-1]))?.[0]!==GR.find(g=>g[1].includes(id))?.[0]?'disabled':''}>↑</button><button type="button" data-move="tool" data-key="${id}" data-dir="1" aria-label="Turunkan ${o.t}" ${i===LAYOUT.tools.length-1||GR.find(g=>g[1].includes(LAYOUT.tools[i+1]))?.[0]!==GR.find(g=>g[1].includes(id))?.[0]?'disabled':''}>↓</button><button type="button" class="layout-toggle" data-toggle="tool" data-key="${id}" aria-pressed="${!hidden}">${hidden?'Tampilkan':'Tampil'}</button></div></div>`}).join("");const c=$("customBlockList");c.innerHTML="";LAYOUT.customBlocks.forEach(item=>{const row=document.createElement("div");row.className="layout-row custom-edit-row";const fields=document.createElement("div");fields.className="custom-edit-fields";const title=document.createElement("input");title.maxLength=48;title.value=item.title;title.setAttribute("aria-label","Judul bagian");const body=document.createElement("textarea");body.maxLength=500;body.value=item.body;body.setAttribute("aria-label","Isi bagian");fields.append(title,body);const actions=document.createElement("div");actions.className="layout-row-controls";const save=document.createElement("button");save.type="button";save.textContent="Simpan";save.dataset.customSave=item.id;const del=document.createElement("button");del.type="button";del.textContent="Hapus";del.dataset.customDelete=item.id;actions.append(save,del);row.append(fields,actions);c.append(row)})}
function persistLayout(){if(!LS.s("mz_layout",LAYOUT)){$("layoutFeedback").textContent="Penyimpanan browser tidak tersedia.";return}applyLayout();renderLayoutEditor();$("layoutFeedback").textContent="Tampilan berhasil disimpan di perangkat ini."}
function layoutAction(e,type){const m=e.target.closest("[data-move]"),v=e.target.closest("[data-toggle]");if(v){const key=v.dataset.key,a=type==="block"?LAYOUT.hiddenBlocks:LAYOUT.hiddenTools,idx=a.indexOf(key);if(idx>=0)a.splice(idx,1);else a.push(key)}else if(m){const a=type==="block"?LAYOUT.blocks:LAYOUT.tools,i=a.indexOf(m.dataset.key),j=i+Number(m.dataset.dir);if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]]}else return;renderLayoutEditor();$("layoutFeedback").textContent="Ada perubahan yang belum disimpan."}
$("layoutBlocks").addEventListener("click",e=>layoutAction(e,"block"));$("layoutTools").addEventListener("click",e=>layoutAction(e,"tool"));$("customBlockAdd").onclick=()=>{const title=$("customBlockTitle").value.trim(),body=$("customBlockBody").value.trim();if(!title||!body)return toast("Isi judul dan isi bagian terlebih dahulu.");if(LAYOUT.customBlocks.length>=12)return toast("Maksimal 12 bagian khusus.");LAYOUT.customBlocks.push({id:"custom-"+Date.now().toString(36),title,body});$("customBlockTitle").value="";$("customBlockBody").value="";renderLayoutEditor();renderCustomBlocks();$("layoutFeedback").textContent="Bagian baru ditambahkan. Simpan untuk mempertahankan perubahan."};$("customBlockList").addEventListener("click",e=>{const d=e.target.closest("[data-custom-delete]"),save=e.target.closest("[data-custom-save]");if(d){LAYOUT.customBlocks=LAYOUT.customBlocks.filter(x=>x.id!==d.dataset.customDelete)}else if(save){const row=save.closest(".custom-edit-row"),item=LAYOUT.customBlocks.find(x=>x.id===save.dataset.customSave);if(item&&row){const fields=row.querySelectorAll("input,textarea"),title=fields[0].value.trim(),body=fields[1].value.trim();if(!title||!body)return toast("Judul dan isi bagian tidak boleh kosong.");item.title=title.slice(0,48);item.body=body.slice(0,500)}}else return;renderLayoutEditor();renderCustomBlocks();$("layoutFeedback").textContent="Perubahan bagian khusus belum disimpan."});$("layoutSave").onclick=persistLayout;$("layoutReset").onclick=()=>{if(confirm("Pulihkan tampilan bawaan?")){LAYOUT=JSON.parse(JSON.stringify(DEFAULT_LAYOUT));persistLayout()}};renderLayoutEditor();applyLayout();
async function vaultR(){const fl=await dbAll("files").catch(()=>[]),q=$("vq").value.toLowerCase(),L=fl.filter(f=>f.name.toLowerCase().includes(q)).sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)||b.ts-a.ts);
 $("vl").innerHTML=L.length?L.map(f=>`<div class="it"><div><b>${f.fav?"★ ":""}${xe(f.name)}</b><small>${kb(f.size)} · ${when(f.ts)}</small></div><div class="ia"><button data-v="open" data-id="${f.id}" aria-label="Lihat dan edit">Lihat / edit</button><button data-v="dl" data-id="${f.id}" aria-label="Unduh">⬇</button><button data-v="fav" data-id="${f.id}" aria-label="Favorit">★</button><button data-v="ren" data-id="${f.id}" aria-label="Ganti nama">✎</button><button data-v="del" data-id="${f.id}" aria-label="Hapus">🗑</button></div></div>`).join(""):'<p class="mut">Vault kosong. Unggah berkas untuk menyimpannya di browser ini.</p>';
 try{const e=await navigator.storage.estimate();$("vs").textContent=fl.length+" berkas · browser memakai "+kb(e.usage)+" dari ±"+kb(e.quota)}catch(x){$("vs").textContent=fl.length+" berkas"}}
$("vl").onclick=async e=>{const b=e.target.closest("button[data-v]");if(!b)return;const id=+b.dataset.id,r=await dbGet("files",id);if(!r)return;const a=b.dataset.v;
 if(a==="open"){R={name:r.name,blob:r.blob,before:r.size,after:r.size,val:"Berkas Vault",dur:0,vaultId:r.id};$("sht").textContent="Pratinjau dan edit berkas";$("sf").innerHTML="";$("sh").hidden=false;document.body.style.overflow="hidden";showR();if(resultExt()==="pdf"||r.type==="application/pdf"){try{const pdf=await pdfOpen(await rd(r.blob,"ArrayBuffer"));R.orderSource=r.blob;R.orderCount=pdf.numPages;showR()}catch(e){toast("PDF tidak dapat dibuka untuk diedit")}}return}
 if(a==="dl")save(r.name,r.blob);else if(a==="fav"){r.fav=!r.fav;await dbPut("files",r)}else if(a==="ren"){const n=(prompt("Nama baru:",r.name)||"").replace(/[\\\/:*?"<>|]/g,"_").trim();if(n){r.name=n;await dbPut("files",r)}}else if(a==="del"&&confirm("Hapus “"+r.name+"” dari Vault?"))await dbDel("files",id);vaultR();dash()};
$("vf").onchange=async e=>{let n=0;for(const f of e.target.files){if(!f.size||f.size>3e8){toast("Dilewati (kosong/di atas 300 MB): "+f.name);continue}try{await dbAdd("files",{name:f.name,type:f.type,size:f.size,ts:Date.now(),fav:false,blob:f});n++}catch(x){toast("Penyimpanan penuh atau tidak tersedia");break}}e.target.value="";if(n)toast(n+" berkas masuk Vault");vaultR()};
$("vq").oninput=vaultR;
async function histR(){const H=(await dbAll("hist").catch(()=>[])).reverse(),ks=new Set(await dbKeys("outs").catch(()=>[])),q=$("hq").value.toLowerCase(),st=$("hs").value,L=H.filter(x=>(!st||x.status===st)&&(x.name+" "+x.op).toLowerCase().includes(q));
 $("hl").innerHTML=L.length?L.map(x=>`<div class="it"><div><b>${xe(x.name)}</b><small>${xe(x.op)} · ${when(x.ts)} · ${(x.dur/1000).toFixed(1)} dtk</small><small>${x.status==="Gagal"||x.status==="Dibatalkan"?xe(x.note||""):kb(x.before)+" → "+kb(x.after)}</small><small class="${cls[x.status]}">${x.status}</small></div><div class="ia">${x.outId&&ks.has(x.outId)?`<button data-h="dl" data-id="${x.id}" aria-label="Unduh">⬇</button>`:""}<button data-h="rep" data-op="${x.opId}" aria-label="Ulangi">↻</button><button data-h="del" data-id="${x.id}" aria-label="Hapus">🗑</button></div></div>`).join(""):'<p class="mut">Belum ada riwayat yang cocok.</p>'}
$("hl").onclick=async e=>{const b=e.target.closest("button[data-h]");if(!b)return;const a=b.dataset.h;if(a==="rep")return openTool(b.dataset.op);const id=+b.dataset.id,r=await dbGet("hist",id);if(!r)return;
 if(a==="dl"){const o=await dbGet("outs",r.outId);if(o)save(o.name,o.blob);else toast("Hasil sudah tidak tersedia")}else if(a==="del"&&confirm("Hapus catatan ini?")){if(r.outId)await dbDel("outs",r.outId).catch(()=>{});await dbDel("hist",id)}histR();dash()};
$("hq").oninput=histR;$("hs").onchange=histR;
$("hc").onclick=async()=>{if(confirm("Hapus SEMUA riwayat dan hasil tersimpan? Vault tidak terpengaruh.")){await dbClr("hist");await dbClr("outs");histR();dash();toast("Riwayat dihapus")}};
async function setR(){$("sq").value=S.q;$("sk").checked=S.keep;try{const e=await navigator.storage.estimate();$("ss").textContent="Penyimpanan browser: "+kb(e.usage)+" dari ±"+kb(e.quota)}catch(x){$("ss").textContent=""}}
$("sq").onchange=()=>{S.q=$("sq").value;saveS()};$("sk").onchange=()=>{S.keep=$("sk").checked;saveS()};
$("sc2").onclick=async()=>{if(confirm("Hapus semua hasil yang tersimpan di Riwayat? Berkas asli dan Vault tidak disentuh.")){await dbClr("outs");setR();toast("Hasil tersimpan dihapus")}};
$("sx").onclick=async()=>{if(confirm("Hapus SEMUA data: Vault, Riwayat, dan hasil tersimpan? Tidak bisa dibatalkan.")){await dbClr("files");await dbClr("hist");await dbClr("outs");setR();dash();toast("Semua data dihapus")}};
$("sb").onclick=async()=>{const H=await dbAll("hist").catch(()=>[]);const b=new Blob([JSON.stringify({app:"MAVENZA",v:1,ts:Date.now(),settings:S,history:H.map(({id,...r})=>({...r,outId:null}))},null,1)],{type:"application/json"});save("mavenza-cadangan.json",b);toast("Cadangan dibuat (tanpa isi berkas)")};
$("sr").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;try{if(f.size>2e7)throw Error("Terlalu besar");const d=JSON.parse(await rd(f,"Text"));if(d.app!=="MAVENZA"||!Array.isArray(d.history))throw Error("Format salah");const h=d.history.filter(x=>x&&typeof x.name==="string"&&typeof x.op==="string"&&typeof x.ts==="number");
 if(confirm("Cadangan berisi "+h.length+" catatan riwayat. Gabungkan ke data sekarang?")){for(const r of h)await dbAdd("hist",{name:r.name,op:r.op,opId:String(r.opId||""),ts:r.ts,n:+r.n||1,before:+r.before||0,after:+r.after||0,dur:+r.dur||0,status:String(r.status||"Berhasil"),note:String(r.note||""),outId:null});if(d.settings&&typeof d.settings==="object"){if(["ringan","sedang","kuat"].includes(d.settings.q))S.q=d.settings.q;S.keep=d.settings.keep!==false;saveS()}toast("Cadangan dipulihkan");setR();dash()}}catch(x){toast("Cadangan tidak valid: "+x.message)}};
try{sessionStorage.removeItem("mavenza_gemini_key_v1")}catch(e){}
const aiModel=$("aiModel"),aiStatus=$("aiStatus"),aiRetest=$("aiRetest");
function aiMsg(msg,type=""){aiStatus.textContent=msg;aiStatus.className="ai-note"+(type?" "+type:"")}
async function aiTest(){
 aiRetest.disabled=true;aiMsg("Menghubungi endpoint pemeriksaan AI…");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),55000);
 try{
  const r=await fetch("/api/gemini-test",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:aiModel.value}),signal:controller.signal});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||("HTTP "+r.status));
  aiMsg("Gemini terhubung · "+(d.model||aiModel.value)+" merespons dengan baik.","ok");
 }catch(e){aiMsg(e.name==="AbortError"?"Pemeriksaan melewati batas waktu. Coba lagi.":(e.message||"Koneksi gagal."),"err")}
 finally{clearTimeout(timer);aiRetest.disabled=false}
}
aiRetest.addEventListener("click",aiTest);
let ip=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();ip=e;$("si").hidden=false});$("si").onclick=()=>{if(ip){ip.prompt();ip=null;$("si").hidden=true}};
const net=()=>{$("on").hidden=navigator.onLine};addEventListener("online",net);addEventListener("offline",net);net();
function route(){let h=(location.hash||"#dash").slice(1);if(!PG.includes(h))h="dash";PG.forEach(p=>{$("pg_"+p).hidden=p!==h});document.querySelectorAll("#bn a").forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#"+h));if(h==="vault")vaultR();if(h==="hist")histR();if(h==="set"){setR();renderLayoutEditor()}if(h==="dash")dash();scrollTo(0,0)}
addEventListener("hashchange",route);
document.addEventListener("click",e=>{const b=e.target.closest("[data-open]");if(b)return openTool(b.dataset.open);const g=e.target.closest("[data-go]");if(g)location.hash=g.dataset.go});
addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("sh").hidden)closeTool()});
route();
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
