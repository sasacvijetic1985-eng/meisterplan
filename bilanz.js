/* ================= Knjigovodstvo – Bilans / Eröffnungsbilanz (samo vlasnik) =================
   Podaci za knjigovođu (Krönke) sa stanjem na dan 31.12. – tabele bilanz_items i bilanz_status u Supabase-u. */
(function(){
const BZ_DAY='2026-12-31', BZ_DUE='2027-01-15';
const BZ=[
 {k:'inventur',ic:'📦',sr:'Popis materijala (inventura)',de:'Bestandsaufnahme Material, Ersatzteile, Streumittel, Reinigungsmittel, Verbrauchsmaterial',
  hint:'Šta ima na lageru 31.12.: so/posipni materijal, sredstva za čišćenje, rezervni delovi, potrošni materijal. Količina + nabavna cena po komadu/jedinici.',f:['title','qty','unit','unit_cost','note']},
 {k:'opos',ic:'📑',sr:'Otvorena potraživanja i dugovanja (OPOS)',de:'Bestätigung offene Forderungen und Verbindlichkeiten (OPOS-Liste)',
  hint:'Kad knjigovođa pošalje OPOS listu: unesi šta je tačno / šta nije, i štikliraj kad je provereno.',f:['party','title','amount','note']},
 {k:'zweifel',ic:'⚠️',sr:'Sumnjiva / nenaplativa potraživanja',de:'Uneinbringliche oder zweifelhafte Kundenforderungen',
  hint:'Kupci koji verovatno neće platiti (npr. dugo kasne, spor).',f:['party','title','amount','note']},
 {k:'nichtabger',ic:'🧾',sr:'Urađeno, a još nije fakturisano',de:'Bereits ausgeführte, aber noch nicht abgerechnete Leistungen',
  hint:'Poslovi završeni do 31.12. za koje faktura ide tek u januaru (npr. Winterdienst decembar).',f:['party','title','amount','note']},
 {k:'unfertig',ic:'🚧',sr:'Započeti, nezavršeni poslovi',de:'Begonnene, aber noch nicht fertiggestellte Aufträge',
  hint:'Poslovi koji su počeli pre 31.12. a završavaju se posle. Vrednost = koliko je urađeno do 31.12.',f:['party','title','amount','note']},
 {k:'anzahlung',ic:'💶',sr:'Avansi – dati i primljeni',de:'Geleistete und erhaltene Anzahlungen',
  hint:'Avans koji si ti platio (npr. za opremu) ili koji ti je kupac uplatio unapred.',f:['dir','party','title','amount','note']},
 {k:'risiken',ic:'⚖️',sr:'Garancije, sporovi, neizvesne obaveze',de:'Gewährleistungsverpflichtungen, Rechtsstreitigkeiten, ungewisse Verpflichtungen',
  hint:'Reklamacije koje treba popraviti besplatno, štete, sporovi sa kupcima ili osiguranjem.',f:['party','title','amount','note']},
 {k:'abgrenzung',ic:'📆',sr:'Uplate koje se odnose na 2027.',de:'Zahlungen, die wirtschaftlich das Folgejahr betreffen',
  hint:'Npr. osiguranje, porez za vozilo ili pretplata plaćena u 2026. za 2027. – ili kupac platio januar unapred.',f:['dir','party','title','amount','note']},
 {k:'anlagen',ic:'🚙',sr:'Vozila, mašine i oprema',de:'Fahrzeuge, Maschinen und Ausstattung (Anlagevermögen)',
  hint:'Vozila i veće mašine sa datumom kupovine i cenom; dodaj da li je finansirano / lizing.',f:['title','date','amount','fin','note']},
];
const FL={title:'Opis *',party:'Kupac / firma',qty:'Količina',unit:'Jedinica (kg, kom, l…)',unit_cost:'Nabavna cena po jedinici (€ neto)',amount:'Iznos (€ neto)',note:'Napomena',date:'Datum kupovine',dir:'Smer',fin:'Plaćanje'};
const eurx=n=>(Number(n)||0).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
const num=v=>{ v=String(v||'').trim().replace(/\./g,'').replace(',','.'); if(v==='') return null; const n=Number(v); return isNaN(n)?null:n; };
const itemVal=i=>i.amount!=null?Number(i.amount):(i.qty!=null&&i.unit_cost!=null?Number(i.qty)*Number(i.unit_cost):0);
const dirLbl=d=>d==='dato'?'dato (ja platio)':d==='primljeno'?'primljeno (kupac platio)':'';
const dirDe=d=>d==='dato'?'geleistet':d==='primljeno'?'erhalten':'';
const finLbl=f=>({bar:'plaćeno odmah',fin:'finansiranje (kredit)',leasing:'lizing'})[f]||'';
const finDe=f=>({bar:'bar/sofort bezahlt',fin:'finanziert (Kredit)',leasing:'Leasing'})[f]||'';

Object.assign(L,{nav_knjig:['Buchhaltung','Bookkeeping','Knjigovodstvo','Muhasebe','Knjigovodstvo'],d_knjig:['Bilanz 31.12. – nur Inhaber','Balance 31.12.','Bilans 31.12. – samo vlasnik','Bilanço','Bilanca 31.12. – samo vlasnik']});

async function bzLoad(){ const [a,b]=await Promise.all([sb.from('bilanz_items').select('*').eq('stichtag',BZ_DAY).order('created_at'),sb.from('bilanz_status').select('*').eq('stichtag',BZ_DAY)]);
 const items=chk(a)||[], st={}; (chk(b)||[]).forEach(s=>st[s.cat]=s.status); S.bz={items,st}; return S.bz; }

function bzItem(i,c){ const v=itemVal(i);
 const sub=[i.party?'🤝 '+esc(i.party):'',c.f.includes('qty')&&i.qty!=null?`${esc(String(i.qty).replace('.',','))} ${esc(i.unit||'')}${i.unit_cost!=null?' × '+eurx(i.unit_cost):''}`:'',i.dir?esc(dirLbl(i.dir)):'',i.fin?esc(finLbl(i.fin)):'',i.date?'📅 '+fmtD(i.date):''].filter(Boolean).join(' · ');
 return `<div class="row" style="padding:8px 0;border-top:1px solid var(--line);gap:8px;align-items:flex-start">
  <input type="checkbox" style="width:auto;margin-top:3px" title="Provereno" ${i.done?'checked':''} onchange="bzDone('${i.id}',this.checked)">
  <div class="grow" style="min-width:0"><b style="${i.done?'color:#2e7d32':''}">${esc(i.title)}</b>${sub?`<div class="small muted">${sub}</div>`:''}${i.note?`<div class="small" style="white-space:pre-wrap">${esc(i.note)}</div>`:''}</div>
  <div style="text-align:right;white-space:nowrap"><b>${v?eurx(v):''}</b><div><button class="btn l sm" onclick="bzForm('${c.k}','${i.id}')">✏️</button> <button class="btn r sm" onclick="bzDel('${i.id}')">🗑</button></div></div></div>`; }

window.vKnjig=async function(){ if(S.me.role!=='owner') return go('home'); const {items,st}=await bzLoad();
 const days=Math.ceil((new Date(BZ_DUE)-new Date(todayISO()))/864e5);
 const doneCats=BZ.filter(c=>st[c.k]==='nema'||items.some(i=>i.cat===c.k)).length;
 const inv=items.filter(i=>i.cat==='inventur').reduce((s,i)=>s+itemVal(i),0);
 main(`<h1>📚 Knjigovodstvo</h1><div class="small muted" style="margin-bottom:10px">🔒 Vidiš samo ti kao vlasnik.</div>
  <div class="card" style="border-color:#43a047;background:#f3fbf3"><b>Eröffnungsbilanz 01.01.2027 – stanje na dan 31.12.2026</b>
   <div class="small" style="margin-top:4px">Poslati knjigovođi (Frau Brell, Krönke) do <b>${fmtD(BZ_DUE)}</b>${days>=0?` – još ${days} dana`:' – <b style="color:#c62828">rok prošao</b>'}.</div>
   <div class="small" style="margin-top:4px">Popunjeno: <b>${doneCats} / ${BZ.length}</b> oblasti · Vrednost materijala: <b>${eurx(inv)}</b></div>
   <div class="small muted" style="margin-top:4px">Za svaku oblast: dodaj stavke ili klikni „Nema ništa“. Najvažnije: <b>popis materijala 31.12.</b></div>
   <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn g" onclick="bzReport()">📄 Izveštaj za knjigovođu (PDF)</button><button class="btn l" onclick="bzCsv()">⬇️ Inventura CSV</button></div></div>
  ${BZ.map(c=>{ const r=items.filter(i=>i.cat===c.k), sum=r.reduce((s,i)=>s+itemVal(i),0), none=st[c.k]==='nema';
   const badge=r.length?`<span class="badge b-done">${r.length} · ${eurx(sum)}</span>`:none?'<span class="badge b-done">✓ nema ništa</span>':'<span class="badge" style="background:#fff1d9;color:#8a5a00">otvoreno</span>';
   return `<div class="card" style="margin-bottom:10px"><div class="row" style="gap:8px"><div class="grow"><b>${c.ic} ${esc(c.sr)}</b></div>${badge}</div>
    <div class="small muted" style="margin:4px 0 6px">${esc(c.hint)}</div>
    ${r.map(i=>bzItem(i,c)).join('')}
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn sm" onclick="bzForm('${c.k}')">+ Dodaj</button>${r.length?'':`<button class="btn l sm" onclick="bzNone('${c.k}',${none?'false':'true'})">${none?'↩ Poništi „nema ništa“':'✓ Nema ništa'}</button>`}</div></div>`; }).join('')}`); };

window.bzForm=function(cat,id){ const c=BZ.find(x=>x.k===cat), i=id?(S.bz.items.find(x=>x.id===id)||{}):{}; const v=x=>x==null?'':esc(String(x).replace(/^(-?\d+)\.(\d+)$/,'$1,$2'));
 const fld=f=> f==='note'?`<label>${FL.note}</label><textarea id="bz_note" rows="2">${esc(i.note||'')}</textarea>`
  : f==='dir'?`<label>${FL.dir}</label><select id="bz_dir"><option value="dato" ${i.dir==='dato'?'selected':''}>dato – ja sam platio</option><option value="primljeno" ${i.dir==='primljeno'?'selected':''}>primljeno – meni plaćeno</option></select>`
  : f==='fin'?`<label>${FL.fin}</label><select id="bz_fin"><option value="">–</option><option value="bar" ${i.fin==='bar'?'selected':''}>plaćeno odmah</option><option value="fin" ${i.fin==='fin'?'selected':''}>finansiranje (kredit)</option><option value="leasing" ${i.fin==='leasing'?'selected':''}>lizing</option></select>`
  : f==='date'?`<label>${FL.date}</label><input id="bz_date" type="date" value="${esc(i.date||'')}">`
  : `<label>${FL[f]}</label><input id="bz_${f}" ${['qty','unit_cost','amount'].includes(f)?'inputmode="decimal"':''} value="${['qty','unit_cost','amount'].includes(f)?v(i[f]):esc(i[f]||'')}">`;
 modal(`<h3>${c.ic} ${esc(c.sr)}</h3>${c.f.map(fld).join('')}
  <div class="mact"><button class="btn l" onclick="closeModal()">${t('cancel')}</button><button class="btn" id="bzsave" onclick="bzSave('${cat}','${id||''}')">${t('save')}</button></div>`);
 setTimeout(()=>{ const e=document.getElementById('bz_title'); if(e) e.focus(); },50); };

window.bzSave=async function(cat,id){ const c=BZ.find(x=>x.k===cat), g=k=>{ const e=document.getElementById('bz_'+k); return e?e.value.trim():''; };
 const title=g('title'); if(!title) return toast(t('required'));
 const row={stichtag:BZ_DAY,cat,title}; c.f.forEach(f=>{ if(f==='title') return; if(['qty','unit_cost','amount'].includes(f)) row[f]=num(g(f)); else row[f]=g(f)||null; });
 const b=document.getElementById('bzsave'); b.disabled=true;
 try{ if(id) chk(await sb.from('bilanz_items').update(row).eq('id',id)); else chk(await sb.from('bilanz_items').insert(row));
  if(S.bz.st[cat]==='nema') await sb.from('bilanz_status').delete().eq('stichtag',BZ_DAY).eq('cat',cat);
  closeModal(); toast(t('saved')); route(); }catch(e){ b.disabled=false; toast(errMsg(e)); } };
window.bzDel=async function(id){ if(!confirm(t('confirmDelete'))) return; try{ chk(await sb.from('bilanz_items').delete().eq('id',id)); route(); }catch(e){ toast(errMsg(e)); } };
window.bzDone=async function(id,on){ try{ chk(await sb.from('bilanz_items').update({done:on}).eq('id',id)); route(); }catch(e){ toast(errMsg(e)); } };
window.bzNone=async function(cat,on){ try{ if(on) chk(await sb.from('bilanz_status').upsert({stichtag:BZ_DAY,cat,status:'nema'})); else chk(await sb.from('bilanz_status').delete().eq('stichtag',BZ_DAY).eq('cat',cat)); route(); }catch(e){ toast(errMsg(e)); } };

window.bzReport=async function(){ const w=window.open('','_blank'); if(!w) return toast('Popup blockiert – bitte Popups erlauben');
 try{ const {items,st}=await bzLoad(); const e=esc, n=x=>x==null?'':String(x).replace('.',',');
  const blocks=BZ.map(c=>{ const r=items.filter(i=>i.cat===c.k);
   if(!r.length) return `<h3>${e(c.de)}</h3><p>${st[c.k]==='nema'?'Keine vorhanden (bestätigt).':'<i>Angaben folgen.</i>'}</p>`;
   const inv=c.k==='inventur', sum=r.reduce((s,i)=>s+itemVal(i),0);
   return `<h3>${e(c.de)}</h3><table><tr><th>#</th>${inv?'<th>Bezeichnung</th><th>Menge</th><th>Einheit</th><th>AK je Einheit</th>':`<th>Beschreibung</th><th>Kunde / Firma</th>${c.f.includes('dir')?'<th>Art</th>':''}${c.f.includes('date')?'<th>Datum</th><th>Zahlung</th>':''}`}<th>Betrag netto</th><th>Bemerkung</th></tr>
    ${r.map((i,x)=>`<tr><td>${x+1}</td>${inv?`<td>${e(i.title)}</td><td>${e(n(i.qty))}</td><td>${e(i.unit||'')}</td><td>${i.unit_cost!=null?eurx(i.unit_cost):''}</td>`:`<td>${e(i.title)}</td><td>${e(i.party||'')}</td>${c.f.includes('dir')?`<td>${e(dirDe(i.dir))}</td>`:''}${c.f.includes('date')?`<td>${i.date?new Date(i.date).toLocaleDateString('de-DE'):''}</td><td>${e(finDe(i.fin))}</td>`:''}`}<td style="text-align:right">${itemVal(i)?eurx(itemVal(i)):''}</td><td>${e(i.note||'')}${i.done&&c.k==='opos'?' ✓ geprüft':''}</td></tr>`).join('')}</table><div class="sum">Summe: <b>${eurx(sum)}</b></div>`; }).join('');
  w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Unterlagen Eröffnungsbilanz 01.01.2027</title>
   <style>body{font-family:Arial,sans-serif;color:#222;margin:28px;font-size:12px}h1{color:#1565c0;font-size:20px;margin:0}h3{margin:18px 0 4px;color:#1565c0;font-size:14px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top}th{background:#e8f1fb}.sum{margin-top:4px;text-align:right}.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #43a047;padding-bottom:8px;margin-bottom:10px}.ft{margin-top:24px;color:#666;font-size:11px}@media print{button{display:none}}</style></head><body>
   <div class="hd"><div><h1>Unterlagen zur Eröffnungsbilanz 01.01.2027</h1><div>Stand: 31.12.2026 · für Krönke Steuerberatung (Frau Brell)</div></div><div style="text-align:right">Cvijetic Hausmeisterservice<br>Villmatstraße 39 · 74076 Heilbronn<br>info@hausmeister-cvijetic.de</div></div>
   ${blocks}<div class="ft">Erstellt am ${new Date().toLocaleDateString('de-DE')}. Alle Beträge netto, soweit nicht anders angegeben.</div>
   <p><button onclick="print()">Drucken / als PDF speichern</button></p></body></html>`); w.document.close();
 }catch(x){ w.close(); toast(errMsg(x)); } };

window.bzCsv=async function(){ try{ const {items}=await bzLoad(); const r=items.filter(i=>i.cat==='inventur'); const q=s=>'"'+String(s??'').replace(/"/g,'""')+'"', d=x=>x==null?'':String(x).replace('.',',');
 const csv='\ufeff'+['Bezeichnung;Menge;Einheit;AK je Einheit (netto);Wert (netto);Bemerkung'].concat(r.map(i=>[q(i.title),d(i.qty),q(i.unit||''),d(i.unit_cost),d(Math.round(itemVal(i)*100)/100),q(i.note||'')].join(';'))).join('\r\n');
 const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})); a.download='Inventur_31.12.2026.csv'; a.click(); }catch(e){ toast(errMsg(e)); } };

/* Stranica i pločica na početnoj (samo vlasnik) */
const _route=window.route;
window.route=async function(){ if(S.me&&S.view==='knjig'){ shell(); try{ await vKnjig(); }catch(e){ $('#main').innerHTML=`<div class="card"><div class="err">${esc(errMsg(e))}</div></div>`; } return; } return _route.apply(this,arguments); };
const _home=window.vHome;
window.vHome=async function(){ const r=await _home.apply(this,arguments); if(S.me&&S.me.role==='owner'){ const tl=document.querySelector('.tiles'); if(tl&&!tl.querySelector('.tile-knjig')){ const b=document.createElement('button'); b.className='tile c-green tile-knjig'; b.onclick=()=>go('knjig'); b.innerHTML=`<span class="ti">📚</span><span class="tt">${t('nav_knjig')}</span><span class="td">${t('d_knjig')}</span>`; tl.appendChild(b); } } return r; };
if(S.me&&(S.view==='home'||S.view==='knjig')) route();
})();
