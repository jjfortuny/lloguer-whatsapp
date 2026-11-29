// Pàgina del WhatsApp mensual del lloguer
const $ = id => document.getElementById(id);
const euros = n => n.toLocaleString('ca-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
const curt = d => d ? d.slice(0, 5) : '';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let dades = null;
let pisId = '';
let editatAMa = false;

function tipusDe(id) { return dades.config.tipus.find(t => t.id === id); }

function seleccionades() {
  return dades.noves.filter(f => f.inclosa && f.import != null && !isNaN(f.import));
}

function composarMissatge() {
  const c = dades.config;
  const lloguer = Number($('lloguer').value) || 0;
  const fixes = Number($('fixes').value) || 0;
  const ordre = c.ordreMissatge;
  const factures = seleccionades().slice().sort((a, b) => ordre.indexOf(a.tipus) - ordre.indexOf(b.tipus));

  const linies = [`🏠 Lloguer: ${euros(lloguer)}`, `📋 Despeses fixes: ${euros(fixes)}`];
  for (const f of factures) {
    const t = tipusDe(f.tipus);
    const parts = [];
    if (t.etiqueta) parts.push(t.etiqueta);
    if (f.periode) parts.push(`factura ${curt(f.periode.inici)}–${curt(f.periode.fi)}`);
    linies.push(`${t.emoji} ${t.nom}${parts.length ? ' (' + parts.join(', ') + ')' : ''}: ${euros(f.import)}`);
  }
  const total = lloguer + fixes + factures.reduce((s, f) => s + f.import, 0);

  let adjunts = '';
  const ordreAdjunts = c.tipus.map(t => t.id); // llum, gas, aigua...
  const tipusAdj = [...new Set(factures.map(f => f.tipus))]
    .sort((a, b) => ordreAdjunts.indexOf(a) - ordreAdjunts.indexOf(b))
    .map(id => tipusDe(id).nom.toLowerCase());
  if (tipusAdj.length) {
    const llista = tipusAdj.length === 1 ? tipusAdj[0] : tipusAdj.slice(0, -1).join(', ') + ' i ' + tipusAdj[tipusAdj.length - 1];
    const de = /^[aeiouàèéíòóúh]/i.test(llista) ? "d'" : 'de ';
    adjunts = (factures.length === 1 ? `Us adjunto la factura ${de}${llista}. ` : `Us adjunto les factures ${de}${llista}. `);
  }

  const noms = (c.inquilins || []).map(i => i.nom).filter(Boolean);
  const llistaNoms = noms.length <= 1 ? (noms[0] || '') : noms.slice(0, -1).join(', ') + ' i ' + noms[noms.length - 1];
  const text = [
    (c.salutacio || '').replace('{inquilins}', llistaNoms), '', c.introduccio, '', ...linies, '', `*Total: ${euros(total)}*`, '',
    adjunts + c.tancament, '', c.comiat,
  ].join('\n');
  $('total').textContent = 'Total: ' + euros(total);
  return text;
}

function refrescarMissatge(forcar = false) {
  if (editatAMa && !forcar) { composarMissatge(); return; }
  $('missatge').value = composarMissatge();
  editatAMa = false;
  $('avis-editat').hidden = true;
}

function pintarFactures() {
  const cos = $('taula-factures').querySelector('tbody');
  cos.innerHTML = '';
  $('sense-factures').hidden = dades.noves.length > 0;
  $('taula-factures').hidden = dades.noves.length === 0;
  for (const f of dades.noves) {
    const tr = document.createElement('tr');
    if (f.error || f.total == null) tr.className = 'error';
    const opcions = dades.config.tipus.map(t => `<option value="${t.id}" ${t.id === f.tipus ? 'selected' : ''}>${t.emoji} ${t.nom}</option>`).join('');
    tr.innerHTML = `
      <td><input type="checkbox" ${f.inclosa ? 'checked' : ''} data-c="inclosa"></td>
      <td><a href="${srv('/api/factura/' + pisId + '/' + f.id)}" target="_blank" title="${esc(f.numFactura || '')}">${esc(f.fitxer)}</a>${f.error ? '<br><small>' + esc(f.error) + '</small>' : ''}${!f.error && f.total == null ? '<br><small>No he trobat l\'import: escriu-lo.</small>' : ''}</td>
      <td><select data-c="tipus">${opcions}</select></td>
      <td>${f.periode ? curt(f.periode.inici) + '–' + curt(f.periode.fi) : '—'}</td>
      <td class="num">${f.total != null ? euros(f.total) : '—'}</td>
      <td class="num"><input type="number" step="0.01" min="0" max="100" value="${f.percentatge}" data-c="percentatge" style="width:76px"></td>
      <td class="num"><input type="number" step="0.01" value="${f.import ?? ''}" data-c="import"></td>`;
    tr.querySelectorAll('[data-c]').forEach(el => el.addEventListener('input', () => {
      const camp = el.dataset.c;
      if (camp === 'inclosa') f.inclosa = el.checked;
      if (camp === 'tipus') {
        f.tipus = el.value; f.percentatge = tipusDe(f.tipus).percentatge;
        tr.querySelector('[data-c=percentatge]').value = f.percentatge;
      }
      if (camp === 'tipus' || camp === 'percentatge') {
        if (camp === 'percentatge') f.percentatge = Number(el.value);
        if (f.total != null) {
          f.import = Math.round(f.total * f.percentatge) / 100;
          tr.querySelector('[data-c=import]').value = f.import.toFixed(2);
        }
      }
      if (camp === 'import') f.import = el.value === '' ? null : Number(el.value);
      refrescarMissatge();
    }));
    cos.appendChild(tr);
  }
}

function pintarHistorial() {
  const ul = $('historial');
  ul.innerHTML = dades.facturades.length ? '' : '<li class="buit">Encara no n\'hi ha cap.</li>';
  for (const r of dades.facturades) {
    const li = document.createElement('li');
    li.innerHTML = `<span><strong>${esc(r.mes)}</strong> · ${esc(r.fitxer)} · ${euros(r.import)}</span><button title="Torna-la a posar com a nova">desfés</button>`;
    li.querySelector('button').onclick = async () => {
      if (!confirm(`Vols tornar a posar «${r.fitxer}» com a factura nova?`)) return;
      await api('/api/desmarcar', { pis: pisId, id: r.id });
      carregar();
    };
    ul.appendChild(li);
  }
}

function pintarCalendari() {
  const c = dades.calendari;
  const el = $('calendari');
  el.className = 'avis' + (c.esDiaEnviament ? ' avui' : '');
  el.textContent = c.esDiaEnviament
    ? `Avui toca enviar el missatge del lloguer (${c.mesActual}).`
    : `El proper missatge del lloguer toca el ${c.proper}. Ho pots preparar igualment ara.`;
}

async function carregar(canviDePis = false) {
  $('resultat').textContent = '';
  try {
    const cfg = await api('/api/config');
    if (!cfg.configurat) { location.href = 'configuracio.html?primer=1'; return; }
    pisId = omplirSelectorPis($('selector-pis'), cfg.pisos, pisId || pisGuardat());
    guardarPis(pisId);
    dades = await api('/api/dades?pis=' + encodeURIComponent(pisId));
  } catch (e) {
    if (e instanceof SenseServidor) return;
    if (/configurat/.test(e.message)) { location.href = 'configuracio.html?primer=1'; return; }
    $('calendari').className = 'avis'; $('calendari').textContent = '⚠️ ' + e.message;
    return;
  }
  dades.noves.forEach(f => { f.inclosa = f.total != null || f.proposta != null; f.import = f.proposta; });
  $('carpeta').textContent = dades.config.carpetaFactures;
  $('xat').textContent = dades.config.xatWhatsApp || (dades.config.inquilins || []).map(i => i.telefon).filter(Boolean)[0] || '—';
  $('contracte').hidden = !dades.config.rutaContracte;
  if ($('lloguer').value === '' || canviDePis) $('lloguer').value = Number(dades.config.lloguer).toFixed(2);
  if ($('fixes').value === '' || canviDePis) $('fixes').value = Number(dades.config.despesesFixes).toFixed(2);
  $('contracte').href = srv('/api/contracte?pis=' + encodeURIComponent(pisId));
  pintarCalendari();
  pintarFactures();
  pintarHistorial();
  refrescarMissatge(true);
}

const TEXT_ESTAT = {
  desconnectat: 'Desconnectat.', iniciant: 'Obrint WhatsApp… (pot trigar uns segons)',
  qr: 'Escaneja el codi QR amb el mòbil.', autenticat: 'QR acceptat. Carregant els xats…', llest: 'Connectat.', error: 'Error.',
};

async function consultarWhatsApp() {
  try {
    const e = await api('/api/whatsapp');
    const el = $('wa-estat');
    el.className = 'estat ' + (e.fase === 'llest' ? 'llest' : e.fase === 'error' ? 'error' : '');
    el.textContent = (e.fase === 'llest' && e.compte ? `Connectat com a ${e.compte}.` : TEXT_ESTAT[e.fase] || e.fase) + (e.error ? ' ' + e.error : '');
    $('qr').hidden = !e.qr; $('qr-ajuda').hidden = !e.qr;
    if (e.qr && $('qr').src !== e.qr) $('qr').src = e.qr;
    $('enviar').disabled = e.fase !== 'llest';
    $('reconnectar').hidden = e.fase !== 'error';
    if (e.fase === 'desconnectat') api('/api/whatsapp/connectar', {});
  } catch (e) {
    if (e instanceof SenseServidor) { clearInterval(interval); return; }
    $('wa-estat').className = 'estat error';
    $('wa-estat').textContent = 'No hi ha connexió amb el servidor. Està obert Arrencar.bat?';
  }
}

function resultat(text, ok) { const r = $('resultat'); r.textContent = text; r.className = ok ? 'ok' : 'ko'; }

$('selector-pis').addEventListener('change', () => {
  pisId = $('selector-pis').value;
  guardarPis(pisId);
  editatAMa = false;
  resultat('', true);
  carregar(true);
});
$('missatge').addEventListener('input', () => { editatAMa = true; $('avis-editat').hidden = false; });
$('lloguer').addEventListener('input', () => refrescarMissatge());
$('fixes').addEventListener('input', () => refrescarMissatge());
$('regenerar').onclick = () => refrescarMissatge(true);
$('recarregar').onclick = () => carregar();
$('copiar').onclick = async () => { await navigator.clipboard.writeText($('missatge').value); resultat('Missatge copiat.', true); };

$('enviar').onclick = () => {
  const n = $('adjuntar').checked ? seleccionades().length : 0;
  $('conf-xat').textContent = $('xat').textContent;
  $('conf-adjunts').textContent = n ? `${n} factura${n > 1 ? 'es' : ''} en PDF` : 'cap factura adjunta';
  $('conf-text').textContent = $('missatge').value;
  $('confirmacio').showModal();
};
$('conf-cancel').onclick = () => $('confirmacio').close();
$('conf-ok').onclick = async () => {
  $('confirmacio').close();
  $('enviar').disabled = true;
  resultat('Enviant…', true);
  try {
    const r = await api('/api/enviar', {
      pis: pisId,
      text: $('missatge').value,
      adjuntar: $('adjuntar').checked,
      factures: seleccionades().map(f => ({ id: f.id, tipus: f.tipus, import: f.import })),
    });
    await carregar();
    resultat(`✅ Enviat a «${r.xat}»${r.adjunts ? ` amb ${r.adjunts} factura${r.adjunts > 1 ? 'es' : ''}` : ''}. Les factures han quedat marcades com a facturades.`, true);
  } catch (e) {
    resultat('❌ ' + e.message, false);
  } finally {
    consultarWhatsApp();
  }
};

$('marcar').onclick = async () => {
  const f = seleccionades();
  if (!f.length) return resultat('No hi ha cap factura seleccionada per marcar.', false);
  if (!confirm(`Marcar ${f.length} factura${f.length > 1 ? 'es' : ''} com a ja facturada${f.length > 1 ? 'es' : ''}? No s'enviarà res.`)) return;
  try {
    await api('/api/marcar', { pis: pisId, factures: f.map(x => ({ id: x.id, tipus: x.tipus, import: x.import })) });
    await carregar();
    resultat('Factures marcades com a facturades.', true);
  } catch (e) { resultat('❌ ' + e.message, false); }
};

$('reconnectar').onclick = async () => { await api('/api/whatsapp/connectar', {}); consultarWhatsApp(); };

$('desconnectar').onclick = async () => {
  if (!confirm('Vols tancar la sessió de WhatsApp en aquest ordinador? El proper cop caldrà tornar a escanejar el QR.')) return;
  await api('/api/whatsapp/desconnectar', {});
  consultarWhatsApp();
};

carregar();
consultarWhatsApp();
const interval = setInterval(consultarWhatsApp, 2000);
