import { mountExplorer3D } from './explorer3d.js';
import './style.css';

const DATA_FILES = [1, 2, 3, 4].map(n => `${import.meta.env.BASE_URL}data/landmarks-${n}.json`);
const MAP_URL = `${import.meta.env.BASE_URL}assets/basemap.svg`;
const SAFE_URL = `${import.meta.env.BASE_URL}data/safes.json`;
const $ = (s) => document.querySelector(s);
function readSaved(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return value ?? fallback; } catch { return fallback; } }
const state = { places: [], safes: [], query: '', category: 'all', selected: null, favorites: new Set(readSaved('leonida-favs', [])), discovered: new Set(readSaved('leonida-discovered', [])), notes: readSaved('leonida-notes', {}), region: 'all', resultLimit: 12, hideFound: false, collapsedGroups: new Set() };
const categories = { all:'Todas', hotel:'Hotéis', restaurant:'Alimentação', retail:'Comércio e estilo', nature:'Natureza', transport:'Transporte', residential:'Residencial', industrial:'Indústria', service:'Serviços públicos', leisure:'Atividades', safe:'Cofres e dinheiro', other:'Outros' };
const categoryGroups = [{id:'personal',label:'PESSOAL',items:['residential','hotel']},{id:'money',label:'ROUBOS E DINHEIRO',items:['safe']},{id:'activities',label:'ATIVIDADES',items:['leisure']},{id:'vehicles',label:'VEÍCULOS',items:['transport']},{id:'style',label:'ESTILO',items:['retail']},{id:'food',label:'COMIDA E BEBIDA',items:['restaurant']},{id:'places',label:'LOCAIS E SERVIÇOS',items:['service','nature','industrial','other']}];
const app = $('#app');
app.innerHTML = `
<header class="top"><div class="brand"><span class="mark">L</span><div><strong>LEONIDA <em>EXPLORER</em></strong><small>ATLAS COMUNITÁRIO • GTA VI</small></div></div><div class="top-right"><span id="count">Carregando mapa…</span><span id="progress" class="progress">0 descobertos</span><button id="backup" class="ghost">↓ Exportar</button><button id="restore" class="ghost">↑ Importar</button><input id="restore-file" type="file" accept="application/json" hidden/><button id="favorites" class="ghost">☆ Favoritos</button><button id="hide-found" class="ghost">Ocultar descobertos</button></div></header>
<main><aside class="side"><div class="intro"><p class="eyebrow">BEM-VINDO A LEONIDA</p><h1>Explore cada<br/><i>canto do estado.</i></h1><p class="muted">Encontre locais, descubra regiões e monte sua própria lista de exploração.</p></div>
<label class="search"><span>⌕</span><input id="search" placeholder="Buscar local, região, missão ou código…"/></label>
<div class="section-head"><b>CATEGORIAS</b><span id="filtered">—</span></div><div id="cats" class="cats"></div>
<div class="section-head"><b>REGIÕES</b></div><div id="regions" class="regions"></div><div class="section-head"><b>RESULTADOS</b><span id="result-count">0</span></div><div id="results" class="results"><p class="result-hint">Use a busca para encontrar locais.</p></div>
<div class="side-foot"><span class="dot"></span><span>Dados comunitários • posições aproximadas</span></div></aside>
<section class="map-shell"><div class="map-tools"><span class="map-label">MAPA GERAL <small>LEONIDA, FLORIDA</small></span><div><button id="zoomOut">−</button><button id="zoomIn">+</button><button id="reset">⌖</button><button id="toggle3d" disabled>3D</button></div></div><div id="viewport"><div id="map"><img src="${MAP_URL}" alt="Mapa comunitário aproximado de Leonida"/><div id="pins"></div></div></div><div id="three-view" hidden></div><div class="map-legend"><span><i class="pin-dot supported-dot"></i> Referência apoiada</span><span><i class="pin-dot unknown-dot"></i> Sem confirmação</span><span>⌑ Cofre/código</span><span><i class="pin-star">★</i> Favorito</span><span>Arraste para mover • use + e − para zoom</span></div></section>
<aside class="detail" id="detail"><div class="empty"><span>⌖</span><h3>Escolha um local</h3><p>Clique em um marcador no mapa ou selecione um resultado para ver os detalhes.</p></div></aside></main>
<footer>Projeto independente de fãs • Cartografia GTADB / Map GTA — CC BY 4.0. Não afiliado à Rockstar Games ou Take-Two. <a href="https://map.gtadb.org" target="_blank" rel="noreferrer">Fonte dos dados</a> · <a href="https://github.com/lmdatech/gta6-leonida-atlas" target="_blank" rel="noreferrer">Projeto-base</a></footer>`;

const regionNames = ['Vice City','Leonida Keys','Grassrivers','Port Gellhorn','Ambrosia','Mount Kalaga'];
const catEls = $('#cats');
function categoryCount(key){return [...state.places,...safePlaces()].filter(p=>category(p)===key).length;}
function renderCategories(){const total=state.places.length+state.safes.length;let html='<button class="cat cat-all '+(state.category==='all'?'active':'')+'" data-cat="all">Todas <b>'+total.toLocaleString('pt-BR')+'</b></button>';for(const group of categoryGroups){const collapsed=state.collapsedGroups.has(group.id);const amount=group.items.reduce((sum,key)=>sum+categoryCount(key),0);html+='<section class="cat-group '+(collapsed?'collapsed':'')+'"><button class="cat-group-head" data-group="'+group.id+'"><span class="group-chevron">⌄</span>'+group.label+'<b>'+amount.toLocaleString('pt-BR')+'</b></button><div class="cat-group-items">';for(const key of group.items){html+='<div class="cat-line"><button class="cat '+(state.category===key?'active':'')+'" data-cat="'+key+'">'+categories[key]+' <b>'+categoryCount(key).toLocaleString('pt-BR')+'</b></button><button class="cat-only" data-only="'+key+'">SOMENTE</button></div>';}html+='</div></section>';}catEls.innerHTML=html;}
renderCategories();
$('#regions').innerHTML = ['Todas as regiões',...regionNames].map((v,i)=>`<button class="region ${i===0?'active':''}" data-region="${i===0?'all':v}"><span></span>${v}</button>`).join('');

function title(p){ return (p.inGameAddress || '').trim() || `Local sem nome (${p.id})`; }
function category(p){ if(p.safe)return 'safe'; const tags=new Set((p.tags||[]).map(t=>String(t).toLowerCase().replace(/^#/,'').trim())); if(tags.has('hotel'))return 'hotel'; if(['restaurant','food','fastfood','bar','drinks'].some(t=>tags.has(t)))return 'restaurant'; if(['retail','clothes','clothing','shoes','jewels','electronics','supermarket','vendor','bikeshop'].some(t=>tags.has(t)))return 'retail'; if(['natural','agriculture'].some(t=>tags.has(t)))return 'nature'; if(['transportation','infrastructure','infr','airport','bus','metro','train','marina','gas'].some(t=>tags.has(t)))return 'transport'; if(tags.has('residential'))return 'residential'; if(tags.has('industrial'))return 'industrial'; if(['service','office','government','public','utilities','hospital','police','pharmacy'].some(t=>tags.has(t)))return 'service'; if(['leisure','recreation','events','landmark','point-of-interest','church','nightclub','stripclub','golf','tennis'].some(t=>tags.has(t)))return 'leisure'; return 'other'; }
function mapIconType(p){
  if(p.safe)return 'safe';
  const tags=new Set((p.tags||[]).map(t=>String(t).toLowerCase().replace(/^#/,'').trim()));
  if(tags.has('safehouse'))return 'safehouse';
  if(tags.has('residential'))return 'house';
  if(tags.has('hotel'))return 'hotel';
  if(['guns','gun','weapons'].some(t=>tags.has(t)))return 'ammunation';
  if(['weapon-locker','weaponlocker'].some(t=>tags.has(t)))return 'weapon-locker';
  if(['gas'].some(t=>tags.has(t)))return 'gas-station';
  if(tags.has('pay\'n\'spray'))return 'paynspray';
  if(tags.has('modshop'))return 'modshop-car';
  if(tags.has('bikeshop'))return 'modshop-bike';
  if(tags.has('garage'))return 'vehicle';
  if(['hair','tattoos'].some(t=>tags.has(t)))return 'barber';
  if(['clothes','clothing','shoes'].some(t=>tags.has(t)))return 'clothing-store';
  if(['food','fastfood','restaurant','bar','drinks','liquor'].some(t=>tags.has(t)))return 'food';
  if(['supermarket','vendor'].some(t=>tags.has(t)))return 'grocery';
  if(['electronics'].some(t=>tags.has(t)))return 'electronics-store';
  if(['jewels','pawn','diamonds'].some(t=>tags.has(t)))return 'shop';
  if(tags.has('atm'))return 'atm';
  if(tags.has('gym'))return 'gym';
  if(tags.has('golf'))return 'golf';
  if(tags.has('pool'))return 'pool';
  if(tags.has('fishing'))return 'fishing';
  if(tags.has('shooting-range'))return 'shooting-range';
  if(tags.has('cctv'))return 'cctv';
  if(tags.has('ev-charging'))return 'ev-charging';
  if(tags.has('bank'))return 'bank';
  if(['hospital','pharmacy'].some(t=>tags.has(t)))return 'health';
  if(['police','jail'].some(t=>tags.has(t)))return 'law';
  if(['government','office','public'].some(t=>tags.has(t)))return 'civic';
  if(['airport','airbase','bus','train','metro','metromover','marina','blimp'].some(t=>tags.has(t)))return 'transport';
  if(['natural','agriculture'].some(t=>tags.has(t)))return 'nature';
  if(['industrial','utilities','construction'].some(t=>tags.has(t)))return 'industrial';
  if(['leisure','recreation','events','golf','tennis','racetrack','nightclub','stripclub','gym','ferriswheel','volleyball'].some(t=>tags.has(t)))return 'activity';
  if(['landmark','church','sculpture','curiosity'].some(t=>tags.has(t)))return 'landmark';
  if(['carwash','garage'].some(t=>tags.has(t)))return 'vehicle';
  return 'other';
}
const MAP_ICONS={
 safe:'<path d="M3 7 8 3l5 4v7H3z"/><path d="M6 14v-4h4v4M6 7h.01M10 7h.01"/>',
 house:'<path d="m2 7 6-5 6 5v7H2z"/><path d="M6 14V9h4v5"/>',
 hotel:'<path d="M3 14V2h10v12M3 6h10M6 4h1M9 4h1M6 8h1M9 8h1M6 14v-3h4v3"/>',
 weapons:'<path d="m2 5 8-2 1 2-4 2-1 2-2-1-2 1zM9 7l4 4M4 9l2 3"/>',
 gas:'<path d="M3 14V2h7v12M3 6h7M10 5h2l2 2v5h-2"/><path d="M5 4h3"/>',
 vehicle:'<path d="M2 9h12l-1-4H4zM3 9l-1 3h12l-1-3M4 12v2M11 12v2M5 7h6"/>',
 barber:'<circle cx="4" cy="4" r="2"/><circle cx="4" cy="12" r="2"/><path d="m6 5 7 7M6 11l7-7"/>',
 clothes:'<path d="m5 3 3 2 3-2 3 3-2 2-1-1v7H3V7L2 8 1 6z"/>',
 food:'<path d="M3 2v5M5 2v5M7 2v5M5 7v7M11 2v12M11 2c2 1 3 3 3 5h-3"/>',
 grocery:'<path d="M2 5h12l-1 9H3zM5 5l3-3 3 3M5 8v3M8 8v3M11 8v3"/>',
 shop:'<path d="M2 6h12l-1-4H3zM3 6v8h10V6M6 14V9h4v5"/>',
 atm:'<rect x="2" y="2" width="12" height="12" rx="1"/><path d="M5 5h6M5 8h6M6 11h4"/>',
 bank:'<path d="m1 5 7-4 7 4zM2 13h12M3 6v6M6 6v6M10 6v6M13 6v6"/>',
 health:'<path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z"/>',
 transport:'<path d="M3 2h10v12H3zM3 5h10M5 8h1M10 8h1M5 11h1M10 11h1"/>',
 nature:'<path d="M8 14V7M8 9C2 9 2 4 2 3c5 0 6 2 6 6M8 8c0-4 2-6 6-6 0 4-1 7-6 7"/>',
 industrial:'<path d="M2 14V7l4 2V6l4 3V4h4v10zM11 2h2"/>',
 law:'<path d="M8 1 14 4v4c0 3-2.5 5.5-6 7-3.5-1.5-6-4-6-7V4z"/><path d="M8 4v5M5.5 6.5h5"/>',
 civic:'<path d="m1 5 7-4 7 4zM2 14h12M3 6v7M6 6v7M10 6v7M13 6v7"/>',
 landmark:'<path d="M2 14h12M3 12h10M4 12V7l4-4 4 4v5"/><path d="M7 12V9h2v3"/>',
 activity:'<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c3 3 3 9 0 12M8 2c-3 3-3 9 0 12"/>',
 other:'<circle cx="8" cy="8" r="5"/><path d="M8 5v6M5 8h6"/>'
};
function markerSvg(type){return '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">'+(MAP_ICONS[type]||MAP_ICONS.other)+'</g></svg>';}
const GAME_ICON_BASE='https://www.gtabase.com/images/gta-6/icons/game/';
const GAME_ICON_FILES={safehouse:'safehouse.png',wardrobe:'wardrobe.png',gym:'gym.png',grocery:'grocery.png',ammunation:'ammunation.png','weapon-locker':'weapon-locker.png','clothing-store':'clothing-store.png','electronics-store':'electronics-store.png',barber:'barber.png',atm:'atm.png',paynspray:'paynspray.png','modshop-car':'modshop-car.png','modshop-bike':'modshop-bike.png','modshop-specialty':'modshop-specialty.png','gas-station':'gas-station.png','ev-charging':'ev-charging.png','shooting-range':'shooting-range.png',golf:'golf.png',pool:'pool.png',fishing:'fishing.png',cctv:'cctv.png'};
function markerImage(type){const file=GAME_ICON_FILES[type];return file?'<img src="'+GAME_ICON_BASE+file+'" alt="" aria-hidden="true">':markerSvg(type);}

function regionMatch(p,region){const a=(p.inGameAddress||'').toLowerCase();const map={'Vice City':['vice city','vice beach','washington beach','miami beach'],'Leonida Keys':['keys','key largo','key west'],'Grassrivers':['grassrivers','grass river'],'Port Gellhorn':['port gellhorn','gellhorn'],'Ambrosia':['ambrosia'],'Mount Kalaga':['kalaga','mount kalaga']};return (map[region]||[region.toLowerCase()]).some(term=>a.includes(term));}
function safePlaces(){return state.safes.map(s=>({id:'safe-'+s.slug,inGameAddress:s.name+', '+(s.region||'Leonida'),realWorldAddress:s.where||'',inGameCoordinates:s.inGameCoordinates?[s.inGameCoordinates.x/2,-s.inGameCoordinates.y/2]:null,tags:['safe',s.category||''],confidence:s.status==='verified'?'SUPPORTED':'UNKNOWN',safe:s}));}
function visible(){const q=state.query.toLocaleLowerCase('pt-BR');const safes=safePlaces();const source=state.category==='safe'?safes:state.category==='all'?[...state.places,...safes]:state.places;return source.filter(p=>(state.category==='all'||category(p)===state.category)&& (state.region==='all'||regionMatch(p,state.region)) && (!$('#favorites').classList.contains('active')||state.favorites.has(p.id)) && (!state.hideFound||!state.discovered.has(p.id)) && (!q||[title(p),p.realWorldAddress||'',p.safe?.clue||'',p.safe?.code||'',...(p.safe?.altCodes||[]),p.safe?.mission||'',...(p.tags||[])].join(' ').toLocaleLowerCase('pt-BR').includes(q)));}
function render(){const list=visible();renderCategories();$('#filtered').textContent=list.length.toLocaleString('pt-BR');$('#count').textContent=`${state.places.length.toLocaleString('pt-BR')} locais · ${state.safes.length.toLocaleString('pt-BR')} códigos`;$('#progress').textContent=state.discovered.size.toLocaleString('pt-BR')+' descobertos';const pins=$('#pins');pins.innerHTML='';const resultBox=$('#results');const shown=list.slice(0,state.resultLimit);resultBox.innerHTML=shown.map(p=>'<button class="result-item" data-id="'+p.id+'"><span>'+escapeHtml(title(p))+'</span><small>'+escapeHtml((p.tags||[]).slice(0,2).join(' • ')||'Local comunitário')+'</small></button>').join('')||'<p class="result-hint">Nenhum local encontrado com esses filtros.</p>';$('#result-count').textContent=shown.length+' / '+list.length;if(list.length>shown.length)resultBox.insertAdjacentHTML('beforeend','<button class="more-results" id="more-results">Carregar mais locais</button>');$('#more-results')?.addEventListener('click',()=>{state.resultLimit+=12;render();});resultBox.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{const place=list.find(p=>p.id===el.dataset.id);if(place)select(place);});const bounds={x0:-32000,y0:-24000,w:40000,h:40000};for(const p of list){if(!p.inGameCoordinates)continue;const [x,y]=p.inGameCoordinates;const px=(x*2-bounds.x0)/bounds.w*100, py=(-y*2-bounds.y0)/bounds.h*100;if(px<0||px>100||py<0||py>100)continue;const el=document.createElement('button');const kind=category(p);const iconType=mapIconType(p);el.className='pin pin-'+iconType+' '+(p.confidence==='SUPPORTED'?'supported':'unknown')+(state.favorites.has(p.id)?' fav':'')+(state.selected?.id===p.id?' selected':'');el.style.left=px+'%';el.style.top=py+'%';el.title=title(p)+' · '+(categories[kind]||'Local');el.setAttribute('aria-label',el.title);el.innerHTML=markerImage(iconType);el.onclick=()=>select(p);pins.append(el);} }
function select(p) {
  state.selected = p;
  $('#detail').classList.add('detail-open');
  const fav = state.favorites.has(p.id);
  const confidence = p.confidence === 'SUPPORTED' ? 'REFERÊNCIA APOIADA PELA COMUNIDADE' : 'REFERÊNCIA NÃO CONFIRMADA';
  const refLabel = p.safe ? 'COMO ENCONTRAR' : 'REFERÊNCIA NO MUNDO REAL';
  const refText = p.safe ? (p.safe.where || 'Instrução não informada') : (p.realWorldAddress || 'Não informada');
  const safePanel = p.safe ? `<div class="safe-panel"><div class="safe-code-row"><small>CÓDIGO DO COFRE</small><strong id="safe-code">••••</strong><button id="reveal-code">Revelar código</button></div><button id="reveal-clue" class="clue-toggle">Mostrar pista</button><p id="safe-clue" hidden>${escapeHtml(p.safe.clue || 'Pista não informada')}</p><a href="${escapeHtml(p.safe.url || '#')}" target="_blank" rel="noreferrer">Fonte e detalhes</a></div>` : '';
  $('#detail').innerHTML = `
    <button class="close" id="close">×</button>
    <p class="eyebrow">${p.safe ? 'COFRE E CÓDIGO' : 'DETALHE DO LOCAL'}</p>
    <h2>${escapeHtml(title(p))}</h2>
    <div class="tags">${(p.tags || []).map(t => `<span>${escapeHtml(t)}</span>`).join('')}<span class="approx">POSIÇÃO APROXIMADA</span><span class="confidence">${confidence}</span></div>
    <div class="detail-block"><small>REGIÃO / REFERÊNCIA</small><p>${escapeHtml((p.inGameAddress || '').split(',').slice(1).join(',').trim() || 'Região não identificada')}</p></div>
    <div class="detail-block"><small>${refLabel}</small><p>${escapeHtml(refText)}</p><small class="hint">${p.safe ? 'Instruções comunitárias; posição aproximada.' : 'Referência visual; não representa localização exata no jogo.'}</small></div>
    ${p.safe?.mission ? `<div class="detail-block"><small>MISSÃO / DESBLOQUEIO</small><p>${escapeHtml(p.safe.mission)}</p></div>` : ''}
    ${safePanel}
    <div class="detail-block"><small>IDENTIFICAÇÃO</small><p>${escapeHtml(p.id)}</p></div>
    <button class="save ${fav ? 'saved' : ''}" id="save">${fav ? '★ Remover dos favoritos' : '☆ Salvar nos favoritos'}</button>
    <button class="discover" id="discover">Marcar como descoberto</button>
    <div class="note-area"><label for="place-note">MINHAS ANOTAÇÕES</label><textarea id="place-note" placeholder="Dicas e observações deste local…"></textarea><small>Salvo neste navegador.</small></div>
    <p class="source">${p.safe ? 'Fonte: GTA6SafeCode • CC BY 4.0' : 'Fonte: GTADB / Map GTA • CC BY 4.0'}</p>`;
  $('#discover').textContent = state.discovered.has(p.id) ? '✓ Local descoberto' : 'Marcar como descoberto';
  $('#discover').classList.toggle('done', state.discovered.has(p.id));
  $('#place-note').value = state.notes[p.id] || '';
  const revealCode = $('#reveal-code');
  if (revealCode) revealCode.onclick = () => {
    $('#safe-code').textContent = p.safe.code;
    revealCode.textContent = 'Código revelado';
    revealCode.disabled = true;
  };
  const revealClue = $('#reveal-clue');
  if (revealClue) revealClue.onclick = () => {
    const clue = $('#safe-clue');
    clue.hidden = !clue.hidden;
    revealClue.textContent = clue.hidden ? 'Mostrar pista' : 'Ocultar pista';
  };
  $('#discover').onclick = () => {
    if (state.discovered.has(p.id)) state.discovered.delete(p.id);
    else state.discovered.add(p.id);
    localStorage.setItem('leonida-discovered', JSON.stringify([...state.discovered]));
    select(p);
    render();
  };
  $('#place-note').oninput = e => {
    state.notes[p.id] = e.target.value;
    localStorage.setItem('leonida-notes', JSON.stringify(state.notes));
  };
  $('#close').onclick = () => {
    state.selected = null;
    $('#detail').classList.remove('detail-open');
    $('#detail').innerHTML = '<div class="empty"><span>⌖</span><h3>Escolha um local</h3><p>Clique em um marcador no mapa ou selecione um resultado para ver os detalhes.</p></div>';
    render();
  };
  $('#save').onclick = () => {
    if (fav) state.favorites.delete(p.id);
    else state.favorites.add(p.id);
    localStorage.setItem('leonida-favs', JSON.stringify([...state.favorites]));
    select(p);
    render();
  };
  render();
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
catEls.onclick=e=>{const group=e.target.closest('[data-group]');if(group){const id=group.dataset.group;state.collapsedGroups.has(id)?state.collapsedGroups.delete(id):state.collapsedGroups.add(id);renderCategories();return;}const only=e.target.closest('[data-only]');const b=e.target.closest('[data-cat]');if(!only&&!b)return;state.category=only?only.dataset.only:b.dataset.cat;state.resultLimit=12;render();};
$('#regions').onclick=e=>{const b=e.target.closest('[data-region]');if(!b)return;state.region=b.dataset.region;state.resultLimit=12;$('#regions').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render();};
$('#search').oninput=e=>{state.query=e.target.value;state.resultLimit=12;render();};
$('#restore').onclick=()=>$('#restore-file').click();$('#restore-file').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||data.version!==1||!Array.isArray(data.favorites)||!Array.isArray(data.discovered)||typeof data.notes!=='object')throw new Error('Arquivo inválido');state.favorites=new Set(data.favorites.filter(x=>typeof x==='string'));state.discovered=new Set(data.discovered.filter(x=>typeof x==='string'));state.notes=data.notes&&typeof data.notes==='object'?data.notes:{};localStorage.setItem('leonida-favs',JSON.stringify([...state.favorites]));localStorage.setItem('leonida-discovered',JSON.stringify([...state.discovered]));localStorage.setItem('leonida-notes',JSON.stringify(state.notes));render();alert('Progresso importado com sucesso!');}catch(err){alert('Não foi possível importar: arquivo inválido.');}e.target.value='';};$('#backup').onclick=()=>{const payload={version:1,exportedAt:new Date().toISOString(),favorites:[...state.favorites],discovered:[...state.discovered],notes:state.notes};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='leonida-explorer-progresso.json';a.click();URL.revokeObjectURL(url);};$('#favorites').onclick=e=>{e.currentTarget.classList.toggle('active');render();};$('#hide-found').onclick=e=>{state.hideFound=!state.hideFound;e.currentTarget.classList.toggle('active',state.hideFound);e.currentTarget.textContent=state.hideFound?'Mostrar descobertos':'Ocultar descobertos';render();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.selected){state.selected=null;$('#detail').classList.remove('detail-open');$('#detail').innerHTML='<div class="empty"><span>⌖</span><h3>Escolha um local</h3><p>Clique em um marcador no mapa ou selecione um resultado para ver os detalhes.</p></div>';render();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus();}});
let scale=1,tx=0,ty=0;const map=$('#map'),viewport=$('#viewport');function transform(){map.style.transform=`translate(-50%,-50%) translate(${tx}px,${ty}px) scale(${scale})`;}$('#zoomIn').onclick=()=>{scale=Math.min(4,scale*1.25);transform();};$('#zoomOut').onclick=()=>{scale=Math.max(.65,scale/1.25);transform();};$('#reset').onclick=()=>{scale=1;tx=ty=0;transform();};let drag=null;viewport.onpointerdown=e=>{if(e.target.closest('.pin'))return;drag={x:e.clientX-tx,y:e.clientY-ty};viewport.setPointerCapture(e.pointerId);};viewport.onpointermove=e=>{if(!drag)return;tx=e.clientX-drag.x;ty=e.clientY-drag.y;transform();};viewport.onpointerup=()=>drag=null;viewport.onpointercancel=()=>drag=null;
let dispose3D=null;$('#toggle3d').onclick=()=>{const active=$('#toggle3d').classList.toggle('active');const view=$('#three-view');if(active){$('#viewport').hidden=true;$('.map-legend').hidden=true;view.hidden=false;$('#toggle3d').textContent='2D';const safePoints=state.safes.map(s=>({id:'safe-'+s.slug,inGameAddress:s.name+', '+(s.region||'Leonida'),inGameCoordinates:s.inGameCoordinates?[s.inGameCoordinates.x/2,-s.inGameCoordinates.y/2]:null,tags:['safe',s.category||''],confidence:s.status==='verified'?'SUPPORTED':'UNKNOWN',safe:s}));dispose3D=mountExplorer3D(view,[...state.places,...safePoints],MAP_URL,select);}else{dispose3D?.();dispose3D=null;view.hidden=true;$('#viewport').hidden=false;$('.map-legend').hidden=false;$('#toggle3d').textContent='3D';}};

Promise.all([Promise.all(DATA_FILES.map(url=>fetch(url).then(r=>{if(!r.ok)throw new Error('Falha ao carregar '+url);return r.json();}))),fetch(SAFE_URL).then(r=>{if(!r.ok)throw new Error('Falha ao carregar códigos');return r.json();})]).then(([parts,safeData])=>{state.places=parts.flatMap(data=>data.landmarks||[]);state.safes=safeData.safes||[];$('#toggle3d').disabled=false;render();}).catch(err=>{$('#count').textContent='Não foi possível carregar o catálogo';$('#filtered').textContent='Erro';console.error(err);});
