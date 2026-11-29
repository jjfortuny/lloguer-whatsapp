const $ = id => document.getElementById(id);
const form = $('form');
let config = null;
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
  for (const t of config.tipus) {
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

async function carregar() {
  const r = await api('/api/config');
  config = r.config;
  $('carpeta-dades').textContent = r.carpetaDades;
  $('benvinguda').hidden = r.configurat;
  for (const el of form.elements) if (el.name && el.name in config) el.value = config[el.name];
  if (!r.configurat) { form.lloguer.value = ''; form.despesesFixes.value = ''; form.carpetaFactures.value = ''; form.rutaContracte.value = ''; form.xatWhatsApp.value = ''; form.nomPis.value = ''; }
  $('inquilins').innerHTML = '';
  (r.configurat ? config.inquilins : [{}, {}]).forEach(filaInquili);
  pintarTipus();
  document.querySelectorAll('[data-ruta]').forEach(comprovarRuta);
}

document.querySelectorAll('[data-ruta]').forEach(el => el.addEventListener('change', () => comprovarRuta(el)));
$('afegir-inquili').onclick = () => filaInquili();

form.onsubmit = async ev => {
  ev.preventDefault();
  const nou = { ...config };
  for (const el of form.elements) if (el.name) nou[el.name] = el.type === 'number' ? Number(el.value || 0) : el.value.trim();
  nou.carpetaFactures = netejaRuta(nou.carpetaFactures);
  nou.rutaContracte = netejaRuta(nou.rutaContracte);
  nou.inquilins = [...$('inquilins').children].map(d => ({
    nom: d.querySelector('[data-c=nom]').value.trim(), telefon: d.querySelector('[data-c=telefon]').value.trim(),
  })).filter(i => i.nom || i.telefon);
  nou.tipus = [...$('tipus').children].map(tr => {
    const v = c => tr.querySelector(`[data-c=${c}]`).value;
    const orig = config.tipus.find(t => t.id === tr.dataset.id);
    return { ...orig, emoji: v('emoji'), nom: v('nom'), etiqueta: v('etiqueta').trim(), percentatge: Number(v('percentatge')),
      paraules: tr.dataset.id === 'altres' ? [] : v('paraules').split(',').map(p => p.trim()).filter(Boolean) };
  });
  try {
    await api('/api/config', nou);
    const primer = !$('benvinguda').hidden;
    $('resultat').className = 'ok-ruta';
    $('resultat').textContent = '✓ Desat.';
    if (primer) setTimeout(() => location.href = './', 800);
    else carregar();
  } catch (e) {
    $('resultat').className = 'ko-ruta';
    $('resultat').textContent = '✗ ' + e.message;
  }
};

$('importar').onchange = async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  try { if (await restaurarCopia(f)) location.href = './'; }
  catch (e) { alert(e.message); }
  ev.target.value = '';
};

carregar().catch(e => { if (!(e instanceof SenseServidor)) alert(e.message); });
