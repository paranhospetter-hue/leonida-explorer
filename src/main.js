import { mountExplorer3D } from './explorer3d.js';
import './style.css';

const DATA_FILES = [1, 2, 3, 4].map(n => `${import.meta.env.BASE_URL}data/landmarks-${n}.json`);
const MAP_URL = `${import.meta.env.BASE_URL}assets/basemap.svg`;
const SAFE_URL = `${import.meta.env.BASE_URL}data/safes.json`;
const $ = (s) => document.querySelector(s);
function readSaved(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return value ?? fallback; } catch { return fallback; } }
const state = { places: [], safes: [], query: '', category: 'all', selected: null, favorites: new Set(readSaved('leonida-favs', [])), discovered: new Set(readSaved('leonida-discovered', [])), notes: readSaved('leonida-notes', {}), region: 'all', resultLimit: 12 };
const categories = { all:'Todas', hotel:'Hotéis', restaurant:'Alimentação', retail:'Comércio', nature:'Natureza', transport:'Transporte', residential:'Residencial', industrial:'Indústria', service:'Serviços', leisure:'Lazer e atrações', safe:'Cofres e códigos', other:'Outros' };
const app = $('#app');
app.innerHTML = `
<header class="top"><div class="brand"><span class="mark">L</span><div><strong>LEONIDA <em>EXPLORER</em></strong><small>ATLAS COMUNITÁRIO • GTA VI</small></div></div><div class="top-right"><span id="count">Carregando mapa…</span><span id="progress" class="progress">0 descobertos</span><button id="backup" class="ghost">↓ Exportar</button><button id="restore" class="ghost">↑ Importar</button><input id="restore-file" type="file" accept="application/json" hidden/><button id="favorites" class="ghost">☆ Favoritos</button></div></header>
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
catEls.innerHTML = Object.entries(categories).map(([k,v])=>`<button class="cat ${k==='all'?'active':''}" data-cat="${k}">${v}</button>`).join('');
$('#regions').innerHTML = ['Todas as regiões',...regionNames].map((v,i)=>`<button class="region ${i===0?'active':''}" data-region="${i===0?'all':v}"><span></span>${v}</button>`).join('');

function title(p){ return (p.inGameAddress || '').trim() || `Local sem nome (${p.id})`; }
function category(p){ if(p.safe)return 'safe'; const tags=new Set((p.tags||[]).map(t=>String(t).toLowerCase().replace(/^#/,'').trim())); if(tags.has('hotel'))return 'hotel'; if(['restaurant','food','fastfood','bar','drinks'].some(t=>tags.has(t)))return 'restaurant'; if(['retail','clothes','clothing','shoes','jewels','electronics','supermarket','vendor','bikeshop'].some(t=>tags.has(t)))return 'retail'; if(['natural','agriculture'].some(t=>tags.has(t)))return 'nature'; if(['transportation','infrastructure','infr','airport','bus','metro','train','marina','gas'].some(t=>tags.has(t)))return 'transport'; if(tags.has('residential'))return 'residential'; if(tags.has('industrial'))return 'industrial'; if(['service','office','government','public','utilities','hospital','police','pharmacy'].some(t=>tags.has(t)))return 'service'; if(['leisure','recreation','events','landmark','point-of-interest','church','nightclub','stripclub','golf','tennis'].some(t=>tags.has(t)))return 'leisure'; return 'other'; }
function regionMatch(p,region){const a=(p.inGameAddress||'').toLowerCase();const map={'Vice City':['vice city','vice beach','washington beach','miami beach'],'Leonida Keys':['keys','key largo','key west'],'Grassrivers':['grassrivers','grass river'],'Port Gellhorn':['port gellhorn','gellhorn'],'Ambrosia':['ambrosia'],'Mount Kalaga':['kalaga','mount kalaga']};return (map[region]||[region.toLowerCase()]).some(term=>a.includes(term));}
function safePlaces(){return state.safes.map(s=>({id:'safe-'+s.slug,inGameAddress:s.name+', '+(s.region||'Leonida'),realWorldAddress:s.where||'',inGameCoordinates:s.inGameCoordinates?[s.inGameCoordinates.x/2,-s.inGameCoordinates.y/2]:null,tags:['safe',s.category||''],confidence:s.status==='verified'?'SUPPORTED':'UNKNOWN',safe:s}));}
function visible(){const q=state.query.toLocaleLowerCase('pt-BR');const safes=safePlaces();const source=state.category==='safe'?safes:state.category==='all'?[...state.places,...safes]:state.places;return source.filter(p=>(state.category==='all'||category(p)===state.category)&& (state.region==='all'||regionMatch(p,state.region)) && (!$('#favorites').classList.contains('active')||state.favorites.has(p.id)) && (!q||[title(p),p.realWorldAddress||'',p.safe?.clue||'',p.safe?.code||'',...(p.safe?.altCodes||[]),p.safe?.mission||'',...(p.tags||[])].join(' ').toLocaleLowerCase('pt-BR').includes(q)));}
function render(){const list=visible();$('#filtered').textContent=list.length.toLocaleString('pt-BR');$('#count').textContent=`${state.places.length.toLocaleString('pt-BR')} locais · ${state.safes.length.toLocaleString('pt-BR')} códigos`;$('#progress').textContent=state.discovered.size.toLocaleString('pt-BR')+' descobertos';const pins=$('#pins');pins.innerHTML='';const resultBox=$('#results');const shown=list.slice(0,state.resultLimit);resultBox.innerHTML=shown.map(p=>'<button class="result-item" data-id="'+p.id+'"><span>'+escapeHtml(title(p))+'</span><small>'+escapeHtml((p.tags||[]).slice(0,2).join(' • ')||'Local comunitário')+'</small></button>').join('')||'<p class="result-hint">Nenhum local encontrado com esses filtros.</p>';$('#result-count').textContent=shown.length+' / '+list.length;if(list.length>shown.length)resultBox.insertAdjacentHTML('beforeend','<button class="more-results" id="more-results">Carregar mais locais</button>');$('#more-results')?.addEventListener('click',()=>{state.resultLimit+=12;render();});resultBox.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{const place=list.find(p=>p.id===el.dataset.id);if(place)select(place);});const bounds={x0:-32000,y0:-24000,w:40000,h:40000};for(const p of list){if(!p.inGameCoordinates)continue;const [x,y]=p.inGameCoordinates;const px=(x*2-bounds.x0)/bounds.w*100, py=(-y*2-bounds.y0)/bounds.h*100;if(px<0||px>100||py<0||py>100)continue;const el=document.createElement('button');const kind=category(p);const glyphs={hotel:'H',restaurant:'✦',retail:'◆',nature:'♣',transport:'↗',residential:'⌂',industrial:'⚙',service:'+',leisure:'★',safe:'▣',other:'•'};el.className='pin pin-'+kind+' '+(p.confidence==='SUPPORTED'?'supported':'unknown')+(p.safe?' safe-pin':'')+(state.favorites.has(p.id)?' fav':'')+(state.selected?.id===p.id?' selected':'');el.style.left=px+'%';el.style.top=py+'%';el.title=title(p)+' · '+(categories[kind]||'Local');el.setAttribute('aria-label',el.title);el.textContent=glyphs[kind]||'•';el.onclick=()=>select(p);pins.append(el);} }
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
catEls.onclick=e=>{const b=e.target.closest('[data-cat]');if(!b)return;state.category=b.dataset.cat;state.resultLimit=12;catEls.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render();};
$('#regions').onclick=e=>{const b=e.target.closest('[data-region]');if(!b)return;state.region=b.dataset.region;state.resultLimit=12;$('#regions').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render();};
$('#search').oninput=e=>{state.query=e.target.value;state.resultLimit=12;render();};
$('#restore').onclick=()=>$('#restore-file').click();$('#restore-file').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||data.version!==1||!Array.isArray(data.favorites)||!Array.isArray(data.discovered)||typeof data.notes!=='object')throw new Error('Arquivo inválido');state.favorites=new Set(data.favorites.filter(x=>typeof x==='string'));state.discovered=new Set(data.discovered.filter(x=>typeof x==='string'));state.notes=data.notes&&typeof data.notes==='object'?data.notes:{};localStorage.setItem('leonida-favs',JSON.stringify([...state.favorites]));localStorage.setItem('leonida-discovered',JSON.stringify([...state.discovered]));localStorage.setItem('leonida-notes',JSON.stringify(state.notes));render();alert('Progresso importado com sucesso!');}catch(err){alert('Não foi possível importar: arquivo inválido.');}e.target.value='';};$('#backup').onclick=()=>{const payload={version:1,exportedAt:new Date().toISOString(),favorites:[...state.favorites],discovered:[...state.discovered],notes:state.notes};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='leonida-explorer-progresso.json';a.click();URL.revokeObjectURL(url);};$('#favorites').onclick=e=>{e.currentTarget.classList.toggle('active');render();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.selected){state.selected=null;$('#detail').classList.remove('detail-open');$('#detail').innerHTML='<div class="empty"><span>⌖</span><h3>Escolha um local</h3><p>Clique em um marcador no mapa ou selecione um resultado para ver os detalhes.</p></div>';render();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus();}});
let scale=1,tx=0,ty=0;const map=$('#map'),viewport=$('#viewport');function transform(){map.style.transform=`translate(-50%,-50%) translate(${tx}px,${ty}px) scale(${scale})`;}$('#zoomIn').onclick=()=>{scale=Math.min(4,scale*1.25);transform();};$('#zoomOut').onclick=()=>{scale=Math.max(.65,scale/1.25);transform();};$('#reset').onclick=()=>{scale=1;tx=ty=0;transform();};let drag=null;viewport.onpointerdown=e=>{if(e.target.closest('.pin'))return;drag={x:e.clientX-tx,y:e.clientY-ty};viewport.setPointerCapture(e.pointerId);};viewport.onpointermove=e=>{if(!drag)return;tx=e.clientX-drag.x;ty=e.clientY-drag.y;transform();};viewport.onpointerup=()=>drag=null;viewport.onpointercancel=()=>drag=null;
let dispose3D=null;$('#toggle3d').onclick=()=>{const active=$('#toggle3d').classList.toggle('active');const view=$('#three-view');if(active){$('#viewport').hidden=true;$('.map-legend').hidden=true;view.hidden=false;$('#toggle3d').textContent='2D';const safePoints=state.safes.map(s=>({id:'safe-'+s.slug,inGameAddress:s.name+', '+(s.region||'Leonida'),inGameCoordinates:s.inGameCoordinates?[s.inGameCoordinates.x/2,-s.inGameCoordinates.y/2]:null,tags:['safe',s.category||''],confidence:s.status==='verified'?'SUPPORTED':'UNKNOWN',safe:s}));dispose3D=mountExplorer3D(view,[...state.places,...safePoints],MAP_URL,select);}else{dispose3D?.();dispose3D=null;view.hidden=true;$('#viewport').hidden=false;$('.map-legend').hidden=false;$('#toggle3d').textContent='3D';}};

Promise.all([Promise.all(DATA_FILES.map(url=>fetch(url).then(r=>{if(!r.ok)throw new Error('Falha ao carregar '+url);return r.json();}))),fetch(SAFE_URL).then(r=>{if(!r.ok)throw new Error('Falha ao carregar códigos');return r.json();})]).then(([parts,safeData])=>{state.places=parts.flatMap(data=>data.landmarks||[]);state.safes=safeData.safes||[];$('#toggle3d').disabled=false;render();}).catch(err=>{$('#count').textContent='Não foi possível carregar o catálogo';$('#filtered').textContent='Erro';console.error(err);});
