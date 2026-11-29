// Funcions compartides per totes les pàgines.
// Les pàgines poden venir del servidor local (http://localhost:3029) o de GitHub Pages.
// En tots dos casos, les dades i WhatsApp són al servidor local del PC: GitHub no guarda res.
const PORT_LOCAL = 3029;
const ES_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const SERVIDOR = ES_LOCAL ? '' : `http://localhost:${PORT_LOCAL}`;
const URL_ZIP = 'https://github.com/jjfortuny/lloguer-whatsapp/archive/refs/heads/main.zip';
const URL_REPO = 'https://github.com/jjfortuny/lloguer-whatsapp';
const srv = ruta => SERVIDOR + ruta;

class SenseServidor extends Error {}

async function api(ruta, cos) {
  let r;
  try {
    r = await fetch(srv(ruta), cos === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cos) });
  } catch (_) {
    mostrarSenseServidor();
    throw new SenseServidor('No hi ha connexió amb el servidor local.');
  }
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}

function llegirFitxerJSON(fitxer) {
  return new Promise((ok, ko) => {
    const lector = new FileReader();
    lector.onload = () => { try { ok(JSON.parse(lector.result)); } catch (_) { ko(new Error('El fitxer no és un JSON vàlid.')); } };
    lector.onerror = () => ko(new Error('No s\'ha pogut llegir el fitxer.'));
    lector.readAsText(fitxer);
  });
}

async function restaurarCopia(fitxer) {
  const copia = await llegirFitxerJSON(fitxer);
  const n = (copia.facturades || []).length;
  const pisos = copia.config && Array.isArray(copia.config.pisos) ? copia.config.pisos.length : 1;
  const data = copia.data ? new Date(copia.data).toLocaleString('ca-ES') : 'data desconeguda';
  if (!confirm(`Vols restaurar la còpia del ${data}?\n\nInclou ${pisos} pis${pisos > 1 ? 'os' : ''} i ${n} factures ja facturades. Substituirà les dades actuals d'aquest PC (abans se'n desa una còpia).`)) return false;
  await api('/api/copia', copia);
  return true;
}

// Enllaços que apunten al servidor local (contracte, descàrrega de la còpia...)
document.querySelectorAll('[data-api]').forEach(a => { a.href = srv(a.dataset.api); a.target = '_blank'; });

// Avís quan el servidor local no està en marxa en aquest PC
function mostrarSenseServidor() {
  if (document.getElementById('sense-servidor')) return;
  const div = document.createElement('div');
  div.id = 'sense-servidor';
  div.className = 'targeta sense-servidor';
  div.innerHTML = `
    <h2>🔌 L'aplicació no està en marxa en aquest PC</h2>
    <p>Aquesta pàgina funciona amb un petit programa que s'executa al teu PC. Llegeix les factures de les teves carpetes,
       guarda les teves dades només en aquest PC i es connecta a WhatsApp. Res no es guarda a internet.</p>
    <ol>
      <li><strong>Si ja el tens instal·lat:</strong> obre <code>Arrencar.bat</code> i torna a carregar aquesta pàgina.</li>
      <li><strong>Si és el primer cop en aquest PC:</strong>
        <ol>
          <li>Instal·la <a href="https://nodejs.org" target="_blank">Node.js</a> (versió LTS).</li>
          <li><a href="${URL_ZIP}">Descarrega l'aplicació (ZIP)</a> i descomprimeix-la on vulguis.</li>
          <li>Obre <code>Arrencar.bat</code>. El primer cop instal·la el que cal (1-2 minuts) i t'obre l'assistent de configuració,
              on pots omplir les dades o importar una còpia de seguretat.</li>
        </ol>
      </li>
    </ol>
    <p class="petit">Si el navegador et demana permís per accedir a la xarxa local o a dispositius locals, accepta'l: és la manera com aquesta pàgina parla amb el programa del teu PC.
       Codi font: <a href="${URL_REPO}" target="_blank">${URL_REPO.replace('https://', '')}</a></p>
    <button type="button" onclick="location.reload()">Torna-ho a provar</button>`;
  const main = document.querySelector('main');
  main.parentNode.insertBefore(div, main);
  main.hidden = true;
}

// ---------- Pis seleccionat ----------
// Es recorda en aquest navegador; també es pot indicar amb ?pis=... a l'adreça.
function pisGuardat() {
  return new URLSearchParams(location.search).get('pis') || localStorage.getItem('lloguer-pis') || '';
}
function guardarPis(id) { localStorage.setItem('lloguer-pis', id); }

// Omple un <select> amb els pisos i retorna el pis triat
function omplirSelectorPis(select, pisos, triat) {
  select.innerHTML = pisos.map(p => `<option value="${p.id}">${String(p.nomPis || p.id).replace(/[&<>"]/g, '')}</option>`).join('');
  const id = pisos.some(p => p.id === triat) ? triat : (pisos[0] && pisos[0].id);
  select.value = id || '';
  select.hidden = pisos.length < 2 && select.dataset.amagarSiUn === '1';
  return id;
}
