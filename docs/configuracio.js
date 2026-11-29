const $ = id => document.getElementById(id);
const form = $('form');
let estat = null;      // resposta de /api/config
let pis = null;        // pis que s'està editant
let esNou = false;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const netejaRuta = s => s.trim().replace(/^"(.*)"$/, '$1');

function filaInquili(inq = { nom: '', telefon: '' }) {
  const div = document.createElement('div');
  div.className = 'inquili';
  div.innerHTML = `<input type="text" placeholder="Nom" value="${esc(inq.nom)}" data-c="nom">
    <input type="tel" placeholder="+34 600 000 000" value="${esc(inq.telefon)}" data-c="telefon">
    <button type="button" class="secundari" title="Treu">✕</button>`;
  div.querySelector('button').onclick = () => div.remove();
  $('inquilins').appendChild(div);
}

function pintarTipus() {
  $('tipus').innerHTML = '';
  for (const t of pis.tipus) {
    const tr = document.createElement('tr');
    tr.dataset.id = t.id;
    tr.innerHTML = `<td><input type="text" value="${esc(t.emoji)}" data-c="emoji" style="width:52px"></td>
      <td><input type="text" value="${esc(t.nom)}" data-c="nom"></td>
      <td><input type="text" value="${esc((t.paraules || []).join(', '))}" data-c="paraules" ${t.id === 'altres' ? 'disabled placeholder="(la resta)"' : ''}></td>
      <td><input type="number" step="0.01" min="0" max="100" value="${t.percentatge}" data-c="percentatge" style="width:80px"></td>
      <td><input type="text" value="${esc(t.etiqueta)}" data-c="etiqueta" placeholder="(cap)"></td>`;
    $('tipus').appendChild(tr);
  }
}

async function comprovarRuta(input) {
  const avis = input.parentElement.querySelector('.estat-ruta');
  const ruta = netejaRuta(input.value);
  input.value = ruta;
  if (!ruta) { avis.textContent = ''; return; }
  const r = await api('/api/comprovar-ruta', { ruta });
  const volCarpeta = input.dataset.ruta === 'carpeta';
  if (!r.existeix) { avis.className = 'estat-ruta ko-ruta'; avis.textContent = '✗ No existeix en aquest PC.'; }
  else if (volCarpeta !== r.esCarpeta) { avis.className = 'estat-ruta ko-ruta'; avis.textContent = volCarpeta ? '✗ Això és un fitxer, no una carpeta.' : '✗ Això és una carpeta, no un fitxer.'; }
  else { avis.className = 'estat-ruta ok-ruta'; avis.textContent = volCarpeta ? `✓ Trobada (${r.pdfs} PDF).` : '✓ Trobat.'; }
}

function pintarPestanyes() {
  const div = $('pestanyes');
  div.innerHTML = '';
  for (const p of estat.pisos) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pestanya' + (!esNou && pis && p.id === pis.id ? ' activa' : '');
    b.textContent = '🏠 ' + (p.nomPis || p.id);
    b.onclick = () => editar(p);
    div.appendChild(b);
  }
  const nou = document.createElement('button');
  nou.type = 'button';
  nou.className = 'pestanya nova' + (esNou ? ' activa' : '');
  nou.textContent = '+ Nou pis';
  nou.onclick = () => editar(null);
  div.appendChild(nou);
  div.hidden = estat.pisos.length === 0;
}

// Omple el formulari amb un pis existent, o amb un de nou (p = null)
function editar(p) {
  esNou = !p;
  pis = p ? structuredClone(p) : { ...structuredClone(estat.exemple), id: '' };
  for (const el of form.elements) if (el.name && el.name in pis) el.value = pis[el.name];
  if (esNou) for (const n of ['nomPis', 'carpetaFactures', 'rutaContracte', 'xatWhatsApp', 'lloguer', 'despesesFixes']) form[n].value = '';
  $('inquilins').innerHTML = '';
  (esNou ? [{}, {}] : pis.inquilins).forEach(filaInquili);
  pintarTipus();
  pintarPestanyes();
  $('titol-pis').textContent = esNou ? 'Nou pis' : 'El pis i el contracte';
  $('esborrar').hidden = esNou;
  $('resultat').textContent = '';
  document.querySelectorAll('[data-ruta]').forEach(el => { el.parentElement.querySelector('.estat-ruta').textContent = ''; comprovarRuta(el); });
  if (!esNou) guardarPis(pis.id);
}

async function carregar(idTriat) {
  estat = await api('/api/config');
  $('carpeta-dades').textContent = estat.carpetaDades;
  $('benvinguda').hidden = estat.configurat;
  $('navegador').value = estat.navegador || '';
  const id = idTriat || pisGuardat();
  const p = estat.pisos.find(x => x.id === id) || estat.pisos[0] || null;
  if (new URLSearchParams(location.search).get('nou') === '1') editar(null);
  else editar(p);
}

document.querySelectorAll('[data-ruta]').forEach(el => el.addEventListener('change', () => comprovarRuta(el)));
$('afegir-inquili').onclick = () => filaInquili();

form.onsubmit = async ev => {
  ev.preventDefault();
  const nou = { ...pis };
  for (const el of form.elements) if (el.name) nou[el.name] = el.type === 'number' ? Number(el.value || 0) : el.value.trim();
  nou.carpetaFactures = netejaRuta(nou.carpetaFactures);
  nou.rutaContracte = netejaRuta(nou.rutaContracte);
  nou.inquilins = [...$('inquilins').children].map(d => ({
    nom: d.querySelector('[data-c=nom]').value.trim(), telefon: d.querySelector('[data-c=telefon]').value.trim(),
  })).filter(i => i.nom || i.telefon);
  nou.tipus = [...$('tipus').children].map(tr => {
    const v = c => tr.querySelector(`[data-c=${c}]`).value;
    const orig = pis.tipus.find(t => t.id === tr.dataset.id);
    return { ...orig, emoji: v('emoji'), nom: v('nom'), etiqueta: v('etiqueta').trim(), percentatge: Number(v('percentatge')),
      paraules: tr.dataset.id === 'altres' ? [] : v('paraules').split(',').map(p => p.trim()).filter(Boolean) };
  });
  try {
    const primer = !estat.configurat;
    const r = await api('/api/pis', nou);
    guardarPis(r.pis.id);
    $('resultat').className = 'ok-ruta';
    $('resultat').textContent = '✓ Desat.';
    if (primer) { setTimeout(() => location.href = './', 800); return; }
    history.replaceState(null, '', 'configuracio.html');
    await carregar(r.pis.id);
    $('resultat').className = 'ok-ruta';
    $('resultat').textContent = '✓ Desat.';
  } catch (e) {
    $('resultat').className = 'ko-ruta';
    $('resultat').textContent = '✗ ' + e.message;
  }
};

$('esborrar').onclick = async () => {
  if (!pis || esNou) return;
  const nom = pis.nomPis || pis.id;
  if (!confirm(`Vols esborrar el pis «${nom}»?\n\nS'esborrarà la seva configuració i el registre de factures facturades d'aquest pis. Les factures i el contracte del PC no es toquen.\n\nConsell: fes abans una còpia de seguretat.`)) return;
  try {
    await api('/api/pis/esborrar', { id: pis.id });
    localStorage.removeItem('lloguer-pis');
    await carregar();
    if (!estat.configurat) location.href = 'configuracio.html?primer=1';
  } catch (e) { alert(e.message); }
};

$('desar-navegador').onclick = async () => {
  try {
    await api('/api/navegador', { navegador: netejaRuta($('navegador').value) });
    $('resultat-nav').className = 'ok-ruta'; $('resultat-nav').textContent = '✓ Desat.';
  } catch (e) { $('resultat-nav').className = 'ko-ruta'; $('resultat-nav').textContent = '✗ ' + e.message; }
};

$('importar').onchange = async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  try { if (await restaurarCopia(f)) location.href = './'; }
  catch (e) { alert(e.message); }
  ev.target.value = '';
};

carregar().catch(e => { if (!(e instanceof SenseServidor)) alert(e.message); });
