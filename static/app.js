const {useState,useEffect,useRef}=React, html=htm.bind(React.createElement);
const CATS=['electricity','water','roads','waste','other'], PRI=['low','medium','high'], STAT=['new','approved','closed'];
const L10N={
 en:{ask:'What is the problem, and where?',send:'Send complaint',speak:'Speak',where:'Add my location',track:'Track',num:'Ticket number',saved:'Your ticket number is ',staff:'Staff',citizen:'Citizen'},
 ml:{ask:'എന്താണ് പ്രശ്നം, എവിടെ?',send:'പരാതി അയക്കുക',speak:'സംസാരിക്കുക',where:'എന്റെ സ്ഥലം ചേർക്കുക',track:'പരിശോധിക്കുക',num:'ടിക്കറ്റ് നമ്പർ',saved:'നിങ്ങളുടെ ടിക്കറ്റ് നമ്പർ ',staff:'ജീവനക്കാർ',citizen:'പൊതുജനം'}};
async function api(url,opts={}){
  const r=await fetch(url,{...opts,headers:{'Content-Type':'application/json',...opts.headers}});
  if(!r.ok) throw Error(r.status===422?'Check the text (5 to 1000 characters) and photo (JPG or PNG under 1 MB).':(await r.json()).detail);
  return r.json();
}
function Citizen({t,lang}){
  const [text,setText]=useState(''),[photo,setPhoto]=useState(null),[pos,setPos]=useState({}),[msg,setMsg]=useState(''),[code,setCode]=useState(''),[info,setInfo]=useState('');
  const speak=()=>{const S=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!S) return setMsg('Voice input is not supported in this browser.');
    const r=new S(); r.lang=lang==='ml'?'ml-IN':'en-IN';
    r.onresult=e=>setText(v=>(v+' '+e.results[0][0].transcript).trim()); r.onerror=()=>setMsg('Could not hear you. Try again.'); r.start()};
  const pick=e=>{const f=e.target.files[0]; if(!f) return setPhoto(null); const r=new FileReader(); r.onload=()=>setPhoto(r.result); r.readAsDataURL(f)};
  const locate=()=>navigator.geolocation.getCurrentPosition(p=>{setPos({lat:p.coords.latitude,lng:p.coords.longitude});setMsg('Location added.')},()=>setMsg('Location not available.'));
  const send=async()=>{try{const r=await api('/api/complaints',{method:'POST',body:JSON.stringify({text,photo,...pos})});
    setMsg(t.saved+r.code);setText('');setPhoto(null);setPos({})}catch(e){setMsg(e.message)}};
  const track=async()=>{try{const r=await api('/api/track/'+encodeURIComponent(code));setInfo([r.status,r.category,r.reply].filter(Boolean).join(', '))}catch(e){setInfo(e.message)}};
  return html`<div><textarea rows="4" placeholder=${t.ask} value=${text} onChange=${e=>setText(e.target.value)}/>
    <div className="row"><button onClick=${speak}>${t.speak}</button><button onClick=${locate}>${t.where}</button>
    <input type="file" accept="image/jpeg,image/png" onChange=${pick}/><button onClick=${send}>${t.send}</button></div><p>${msg}</p>
    <div className="row"><input placeholder=${t.num} value=${code} onChange=${e=>setCode(e.target.value)}/><button onClick=${track}>${t.track}</button></div><p>${info}</p></div>`;
}
function MapView({rows}){
  const el=useRef(),map=useRef(),layer=useRef();
  useEffect(()=>{map.current=L.map(el.current).setView([10.5,76.3],7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(map.current);
    layer.current=L.layerGroup().addTo(map.current); return ()=>map.current.remove()},[]);
  useEffect(()=>{layer.current.clearLayers(); rows.filter(r=>r.lat!=null).forEach(r=>{
    const d=document.createElement('div'); d.textContent=r.summary||r.text;
    L.circleMarker([r.lat,r.lng],{color:{high:'#b23a1e',medium:'#c58a00'}[r.priority]||'#0f5c45'}).bindPopup(d).addTo(layer.current)})},[rows]);
  return html`<div id="map" ref=${el}/>`;
}
const Select=({value,options,onChange})=>html`<select value=${value||''} onChange=${e=>onChange(e.target.value)}>
  ${!value&&html`<option value="">choose</option>`}${options.map(o=>html`<option key=${o}>${o}</option>`)}</select>`;
function Staff(){
  const [key,setKey]=useState(''),[rows,setRows]=useState([]),[filter,setFilter]=useState(''),[place,setPlace]=useState(''),[msg,setMsg]=useState('Enter the staff key.');
  const load=()=>key&&api('/api/tickets',{headers:{'x-key':key}}).then(r=>{setRows(r);setMsg('')}).catch(e=>{setRows([]);setMsg(e.message)});
  useEffect(()=>{load();const i=setInterval(load,4000);return ()=>clearInterval(i)},[key]);
  const save=(r,change)=>{const n={...r,...change};
    api('/api/tickets/'+r.code,{method:'PATCH',headers:{'x-key':key},body:JSON.stringify({category:n.category||'other',priority:n.priority||'medium',status:n.status})}).then(load).catch(e=>setMsg(e.message))};
  const shown=rows.filter(r=>(!filter||r.category===filter)&&(r.location+' '+r.text).toLowerCase().includes(place.toLowerCase()));
  return html`<div><div className="row"><input type="password" placeholder="Staff key" value=${key} onChange=${e=>setKey(e.target.value)}/>
    <select value=${filter} onChange=${e=>setFilter(e.target.value)}><option value="">All categories</option>${CATS.map(c=>html`<option key=${c}>${c}</option>`)}</select>
    <input placeholder="Filter by place" value=${place} onChange=${e=>setPlace(e.target.value)}/></div><p>${msg}</p>
    ${CATS.map(c=>{const n=rows.filter(r=>r.category===c).length;return html`<div key=${c}><span className="bar" style=${{width:n*240/(rows.length||1)}}/>${c}: ${n}</div>`})}
    <${MapView} rows=${shown}/>
    ${shown.map(r=>html`<article key=${r.code} className=${r.priority}><b>${r.code}</b> ${r.summary||'Waiting for triage'} (reports: ${r.reports})
      <p>${r.text}</p><p>${r.location}</p><p>${r.reply}</p>${r.photo&&html`<img src=${r.photo} alt="Complaint photo"/>`}
      <div className="row"><${Select} value=${r.category} options=${CATS} onChange=${v=>save(r,{category:v})}/>
      <${Select} value=${r.priority} options=${PRI} onChange=${v=>save(r,{priority:v})}/>
      <${Select} value=${r.status} options=${STAT} onChange=${v=>save(r,{status:v})}/></div></article>`)}</div>`;
}
function App(){
  const [lang,setLang]=useState('en'),[staff,setStaff]=useState(false),t=L10N[lang];
  return html`<div><header><h1>CivicFlow</h1><button onClick=${()=>setLang(lang==='en'?'ml':'en')}>${lang==='en'?'മലയാളം':'English'}</button>
    <button onClick=${()=>setStaff(!staff)}>${staff?t.citizen:t.staff}</button></header><main>${staff?html`<${Staff}/>`:html`<${Citizen} t=${t} lang=${lang}/>`}</main></div>`;
}
ReactDOM.createRoot(document.getElementById('root')).render(html`<${App}/>`);
