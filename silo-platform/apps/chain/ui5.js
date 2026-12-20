/* ===== خروجی PDF / Word / Excel برای هر جدول، نمودار و دیاگرام ===== */
const XP={};
/* --- zip (STORE) و CRC32 --- */
XP.crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
XP.crc=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=XP.crcT[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
XP.zip=files=>{const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const u16=v=>[v&255,v>>8&255],u32=v=>[v&255,v>>8&255,v>>16&255,v>>>24&255];
  files.forEach(([name,data])=>{const nb=enc.encode(name),d=typeof data==='string'?enc.encode(data):data,crc=XP.crc(d);
    const lh=new Uint8Array([0x50,0x4b,3,4,...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(d.length),...u32(d.length),...u16(nb.length),...u16(0)]);
    parts.push(lh,nb,d);cen.push(new Uint8Array([0x50,0x4b,1,2,...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(d.length),...u32(d.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);off+=lh.length+nb.length+d.length});
  const cl=cen.reduce((a,b)=>a+b.length,0);const end=new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cl),...u32(off),0,0]);
  return new Blob([...parts,...cen,end],{type:'application/octet-stream'})};
XP.bar=(html,ttl=25000)=>{let b=document.getElementById('xpBar');if(!b){b=document.createElement('div');b.id='xpBar';b.className='noprint';b.setAttribute('role','status');document.body.appendChild(b)}b.innerHTML=html+'<button type="button" data-xpclose title="بستن">×</button>';b.style.display='flex';clearTimeout(XP._bt);XP._bt=setTimeout(()=>{b.style.display='none'},ttl)};
XP.tsv=d=>[d.head,...d.rows].map(r=>r.map(v=>String(v).replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n');
XP.copy=async d=>{const t=XP.tsv(d);try{await navigator.clipboard.writeText(t);return true}catch(e){}try{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();const ok=document.execCommand('copy');a.remove();return ok}catch(e){return false}};
XP.dn=null;XP.dnInit=()=>{try{if(window.claude&&claude.use)XP.dn=claude.use('downloads').catch(()=>null)}catch(e){}};
XP.save=async(blob,name,d)=>{XP._d=d;
  try{const dn=XP.dn?await Promise.race([XP.dn,new Promise(r=>setTimeout(()=>r(null),1500))]):null;
    if(dn){try{const r=await dn.save({filename:name,data:blob});XP.bar(`<span>فایل «${XP.xe(name)}» ذخیره شد.</span>`,6000);return}catch(e){if(e&&e.code==='declined'){XP.bar('<span>ذخیره لغو شد.</span>',4000);return}
      if(e&&e.code==='host_unavailable'){XP.bar('<span>این برنامه نمی‌تواند فایل ذخیره کند؛ برنامه را در مرورگر کامپیوتر باز کنید. <button type="button" data-xpcopy>کپی داده</button></span>');return}}}}catch(e){}
  let url;try{url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),800)}catch(e){}
  XP.bar(`<span>فایل «${XP.xe(name)}» ساخته شد. اگر دانلود خودکار شروع نشد: <a href="${url||'#'}" download="${XP.xe(name)}" target="_blank" rel="noopener">دانلود دستی</a> · <button type="button" data-xpcopy>کپی داده (برای چسباندن در Excel/Word)</button></span>`)};
XP.xe=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
XP.latin=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,\s\u200c]/g,'').replace(/[٫]/g,'.').replace(/[−–]/g,'-');
XP.num=v=>{if(typeof v==='number')return isFinite(v)?v:null;const s=XP.latin(String(v).replace(/[%٪]/g,''));return/^-?\d+(\.\d+)?(e-?\d+)?$/i.test(s)&&s.length<16?+s:null};
XP.fname=t=>(t||'جدول').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().replace(/\s+/g,'-').slice(0,50)||'export';
/* --- یافتن عنوان و داده --- */
XP.title=el=>{const card=el.closest('.card')||$('#layer');const hs=[...card.querySelectorAll('h2,h3,b.note,summary b')].filter(h=>h.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING&&!h.contains(el));const h=hs.length?hs[hs.length-1]:card.querySelector('h2');return((h?h.textContent:'')||document.title||'خروجی').trim().replace(/\s+/g,' ').slice(0,90)};
XP.cellText=c=>{const i=c.querySelector('input,select,textarea');if(i){if(i.type==='checkbox')return i.checked?'✓':'';if(i.tagName==='SELECT')return i.options[i.selectedIndex]?i.options[i.selectedIndex].text:'';return i.value}return c.innerText.replace(/\s+/g,' ').trim()};
XP.tableData=tb=>{const rows=[...tb.rows].map(r=>[...r.cells].map(XP.cellText));const head=rows.shift()||[];return{head,rows}};
XP.data=el=>{
  if(el.tagName==='TABLE')return XP.tableData(el);
  if(el.dataset&&el.dataset.xl){try{return JSON.parse(el.dataset.xl)}catch(e){}}
  if(el.id==='flowSvg'&&S.flow._L)return{head:['گام','عنوان','توضیح','اهداف','در کد'],rows:S.flow._L.nodes.map((n,i)=>[i+1,n.title,(n.cap||n.txt||'').replace(/\n/g,' '),(n.z||[]).map(k=>'Z'+k).join(' '),n.ref||''])};
  if(el.classList&&el.classList.contains('netsvg')){const p=cur(),e=p?p.e:S.base,I=S.I,C=S.D.counties,Dn=S.D.dests;return{head:['نوع جریان','مبدأ','مقصد','مقدار (تن)'],rows:[...e.X.map(x=>['خرید←سیلو',C[x.i].n,I.facs[x.f].name,x.v]),...e.W.map(w=>['سیلو←مقصد',I.facs[w.f].name,Dn[w.k].n,w.v]),...e.U.map(u=>['مستقیم (ذخیره‌نشده)',C[u.i].n,Dn[u.k].n,u.v])]}}
  const tx=[...el.querySelectorAll('text')].map(t=>t.textContent.trim()).filter(Boolean);return{head:['متن نمودار'],rows:tx.map(t=>[t])}};
/* --- تصویر SVG ← PNG --- */
XP.png=async svg=>{const cl=svg.cloneNode(true),a=[svg,...svg.querySelectorAll('*')],b=[cl,...cl.querySelectorAll('*')],props=['fill','stroke','stroke-width','stroke-dasharray','opacity','fill-opacity','font-size','font-weight','font-family','text-anchor','direction'];
  a.forEach((n,i)=>{const cs=getComputedStyle(n),m=b[i];if(!m.style)return;props.forEach(p=>{const v=cs.getPropertyValue(p);if(v)m.style.setProperty(p,v)})});
  const vb=(svg.getAttribute('viewBox')||'0 0 600 400').split(/[\s,]+/).map(Number),W=vb[2],H=vb[3];cl.setAttribute('xmlns','http://www.w3.org/2000/svg');cl.setAttribute('width',W);cl.setAttribute('height',H);cl.removeAttribute('class');cl.style.cssText='direction:ltr;background:#fff';
  const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');rect.setAttribute('width','100%');rect.setAttribute('height','100%');rect.setAttribute('fill','#fff');cl.insertBefore(rect,cl.firstChild);
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(cl)],{type:'image/svg+xml;charset=utf-8'}));
  const img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url});const sc=2,cv=document.createElement('canvas');cv.width=W*sc;cv.height=H*sc;const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(img,0,0,cv.width,cv.height);URL.revokeObjectURL(url);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));return{bytes:new Uint8Array(await blob.arrayBuffer()),w:W,h:H}};
/* --- Excel (xlsx) --- */
XP.col=n=>{let s='';n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
XP.xlsx=(title,d)=>{const rows=[d.head,...d.rows],sh=XP.xe(title.replace(/[\\\/\?\*\[\]:]/g,' ').slice(0,31)||'Sheet1');
  const sd=rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{const ref=XP.col(ci)+(ri+1),nv=ri?XP.num(v):null;return nv!==null?`<c r="${ref}"><v>${nv}</v></c>`:`<c r="${ref}" t="inlineStr"${ri?'':' s="1"'}><is><t xml:space="preserve">${XP.xe(v)}</t></is></c>`}).join('')}</row>`).join('');
  const nc=Math.max(...rows.map(r=>r.length),1),cols=Array.from({length:nc},(_,i)=>`<col min="${i+1}" max="${i+1}" width="${i?18:30}" customWidth="1"/>`).join('');
  const f=[['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sh}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><name val="Tahoma"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
  ['xl/worksheets/sheet1.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews><cols>${cols}</cols><sheetData>${sd}</sheetData></worksheet>`]];
  return XP.zip(f)};
/* --- Word (docx) --- */
XP.wp=(t,o={})=>`<w:p><w:pPr><w:bidi/>${o.sp?'<w:spacing w:after="120"/>':''}</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:cs="Tahoma"/>${o.b?'<w:b/><w:bCs/>':''}<w:rtl/><w:sz w:val="${o.sz||21}"/><w:szCs w:val="${o.sz||21}"/></w:rPr><w:t xml:space="preserve">${XP.xe(t)}</w:t></w:r></w:p>`;
XP.docx=(title,d,img)=>{const nc=Math.max(d.head.length,1),land=nc>6,pw=land?15000:9900,cw=Math.floor(pw/nc);
  const cell=(t,h)=>`<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${h?'<w:shd w:val="clear" w:color="auto" w:fill="DCE9EC"/>':''}</w:tcPr>${XP.wp(t,{b:h,sz:18})}</w:tc>`;
  const tbl=d.rows.length||d.head.length?`<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${pw}" w:type="dxa"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(s=>`<w:${s} w:val="single" w:sz="4" w:space="0" w:color="9AA7AB"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${Array.from({length:nc},()=>`<w:gridCol w:w="${cw}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:tblHeader/></w:trPr>${d.head.map(h=>cell(h,1)).join('')}</w:tr>${d.rows.map(r=>`<w:tr>${d.head.map((_,i)=>cell(r[i]===undefined?'':(typeof r[i]==='number'?(Math.abs(r[i])>=100?Math.round(r[i]).toLocaleString('en'):String(+r[i].toPrecision(6))):r[i]),0)).join('')}</w:tr>`).join('')}</w:tbl>`:'';
  let pic='';if(img){const maxW=(land?9.2:6.0)*914400,sc=Math.min(1,maxW/(img.w*9525)),cx=Math.round(img.w*9525*sc),cy=Math.round(img.h*9525*sc);
    pic=`<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="1" name="chart"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="chart.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`}
  const body=XP.wp(title,{b:1,sz:28,sp:1})+pic+(img&&tbl?XP.wp('داده‌های نمودار',{b:1,sz:22,sp:1}):'')+tbl+XP.wp('تهیه‌شده با برنامهٔ زنجیره سیلو (خوزستان) · داده‌ها فرضی‌اند · '+new Date().toLocaleDateString('fa-IR'),{sz:16,sp:1});
  const f=[['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
  ['word/_rels/document.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${img?'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>':''}</Relationships>`],
  ['word/document.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr>${land?'<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>':'<w:pgSz w:w="11906" w:h="16838"/>'}<w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>`]];
  if(img)f.push(['word/media/image1.png',img.bytes]);return XP.zip(f)};
/* --- PDF مستقیم (بدون پنجرهٔ چاپ): صفحه‌ها روی canvas کشیده و در PDF گذاشته می‌شوند --- */
XP.pdfFile=async(title,d,svg)=>{const land=!svg&&d.head.length>6,PW=land?1754:1240,PH=land?1240:1754,M=70,FONT='Tahoma, "Segoe UI", Arial, sans-serif',pages=[];
  const mk=()=>{const c=document.createElement('canvas');c.width=PW;c.height=PH;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,PW,PH);x.direction='rtl';x.textAlign='right';x.textBaseline='top';pages.push(c);return x};
  const wrap=(x,t,w)=>{const out=[];String(t).split(/\n/).forEach(par=>{let cur='';par.split(/(\s+)/).forEach(tok=>{const t2=cur+tok;if(x.measureText(t2).width>w&&cur.trim()){out.push(cur.trim());cur=tok.trim()?tok:''}else cur=t2});if(cur.trim()||!out.length)out.push(cur.trim())});return out};
  const head=(x)=>{x.fillStyle='#102a37';x.font=`700 34px ${FONT}`;const ls=wrap(x,title,PW-2*M);ls.forEach((l,i)=>x.fillText(l,PW-M,M+i*46));return M+ls.length*46+20};
  const foot=()=>pages.forEach((c,i)=>{const x=c.getContext('2d');x.direction='rtl';x.textAlign='center';x.textBaseline='top';x.fillStyle='#666';x.font=`18px ${FONT}`;x.fillText('تهیه‌شده با برنامهٔ زنجیره سیلو (خوزستان) · داده‌ها فرضی‌اند · صفحهٔ '+(i+1)+' از '+pages.length,PW/2,PH-50)});
  let x=mk(),y=head(x);
  if(svg){const im=await XP.png(svg),cv=document.createElement('canvas');cv.width=im.w*2;cv.height=im.h*2;const blob=new Blob([im.bytes],{type:'image/png'}),img=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(blob)});
    const sc=Math.min((PW-2*M)/img.width,(PH-y-100)/img.height);x.drawImage(img,M+((PW-2*M)-img.width*sc)/2,y,img.width*sc,img.height*sc)}
  else{const n=Math.max(d.head.length,1),cw=(PW-2*M)/n,pad=10,fs=20,lh=28;
    const drawRow=(cells,hd)=>{x.font=`${hd?700:400} ${fs}px ${FONT}`;const L=cells.map(t=>wrap(x,fmtc(t),cw-2*pad)),h=Math.max(...L.map(l=>l.length))*lh+2*pad;
      if(y+h>PH-90){x=mk();y=M;x.font=`700 ${fs}px ${FONT}`}
      if(hd){x.fillStyle='#dce9ec';x.fillRect(M,y,PW-2*M,h)}else{x.strokeStyle='#d5e0e6';x.lineWidth=1;x.beginPath();x.moveTo(M,y+h);x.lineTo(PW-M,y+h);x.stroke()}
      x.fillStyle='#102a37';x.font=`${hd?700:400} ${fs}px ${FONT}`;L.forEach((ls,i)=>ls.forEach((l,k)=>x.fillText(l,PW-M-i*cw-pad,y+pad+k*lh)));y+=h};
    const fmtc=t=>typeof t==='number'?(Math.abs(t)>=100?Math.round(t).toLocaleString('en'):String(+t.toPrecision(6))):String(t===undefined?'':t);
    drawRow(d.head,1);d.rows.forEach(r=>drawRow(d.head.map((_,i)=>r[i]),0))}
  foot();
  const jpgs=[];for(const c of pages){const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));jpgs.push(new Uint8Array(await b.arrayBuffer()))}
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;const push=b=>{const u8=typeof b==='string'?enc.encode(b):b;parts.push(u8);len+=u8.length};const obj=(n,body)=>{offs[n]=len;push(`${n} 0 obj\n`);body.forEach(push);push('\nendobj\n')};
  const N=jpgs.length,wpt=Math.round(PW*72/150),hpt=Math.round(PH*72/150);push('%PDF-1.4\n');
  obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,[`<< /Type /Pages /Count ${N} /Kids [${jpgs.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`]);
  jpgs.forEach((j,i)=>{const p=3+i*3,cs=`q ${wpt} 0 0 ${hpt} 0 0 cm /Im0 Do Q`;
    obj(p,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wpt} ${hpt}] /Resources << /XObject << /Im0 ${p+2} 0 R >> >> /Contents ${p+1} 0 R >>`]);
    obj(p+1,[`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`]);
    obj(p+2,[`<< /Type /XObject /Subtype /Image /Width ${PW} /Height ${PH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>\nstream\n`,j,'\nendstream'])});
  const total=3+N*3,xr=len;push(`xref\n0 ${total}\n0000000000 65535 f \n`);for(let i=1;i<total;i++)push(String(offs[i]).padStart(10,'0')+' 00000 n \n');push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'})};
/* --- دکمه‌ها --- */
XP.run=async(kind,el)=>{const title=XP.title(el),d=XP.data(el),base=XP.fname(title),isSvg=el.tagName.toLowerCase()==='svg';XP._d=d;
  try{XP.bar('<span>در حال ساخت فایل…</span>',4000);
    if(kind==='pdf'){XP.save(await XP.pdfFile(title,d,isSvg?el:null),base+'.pdf',d);return}
    if(kind==='xls'){XP.save(XP.xlsx(title,d),base+'.xlsx',d);return}
    XP.save(XP.docx(title,d,isSvg?await XP.png(el):null),base+'.docx',d)}catch(e){console.error(e);XP.bar('<span>ساخت فایل ناموفق بود ('+XP.xe(e&&e.message||e)+'). <button type="button" data-xpcopy>کپی داده</button></span>')}};
XP.decorate=()=>{const L=document.getElementById('layer');if(!L)return;XP.obs&&XP.obs.disconnect();
  const els=[...L.querySelectorAll('table.dt, svg.chart, svg.netsvg, svg#flowSvg')].filter(e=>!e.closest('.xtb,button,.chip'));
  els.forEach(e=>{const anchor=e.tagName==='TABLE'&&e.parentElement.classList.contains('tw')?e.parentElement:e;const prev=anchor.previousElementSibling;if(prev&&prev.classList.contains('xtb'))return;
    const b=document.createElement('div');b.className='xtb noprint';b.innerHTML='<span><button type="button" data-xp="pdf" title="خروجی PDF (در پنجرهٔ چاپ «ذخیره به‌صورت PDF»)">PDF</button><button type="button" data-xp="doc" title="خروجی Word (.docx)">Word</button><button type="button" data-xp="xls" title="خروجی Excel (.xlsx)">Excel</button></span>';b._el=e;anchor.before(b)});
  XP.obs&&XP.obs.observe(L,{childList:true,subtree:true})};
XP.init=()=>{XP.dnInit();const L=document.getElementById('layer');let t=null;XP.obs=new MutationObserver(()=>{clearTimeout(t);t=setTimeout(XP.decorate,60)});XP.obs.observe(L,{childList:true,subtree:true});
  document.body.addEventListener('click',async e=>{const c=e.target.closest('[data-xpclose]');if(c){document.getElementById('xpBar').style.display='none';return}const k=e.target.closest('[data-xpcopy]');if(k&&XP._d){const ok=await XP.copy(XP._d);k.textContent=ok?'کپی شد ✓':'کپی ممکن نشد';return}});
  L.addEventListener('click',e=>{const b=e.target.closest('[data-xp]');if(!b)return;e.stopPropagation();e.preventDefault();const bar=b.closest('.xtb');if(bar&&bar._el&&bar._el.isConnected)XP.run(b.dataset.xp==='doc'?'doc':b.dataset.xp,bar._el)},true);XP.decorate()};
