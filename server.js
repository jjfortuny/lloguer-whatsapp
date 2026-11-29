// Servidor local: llegeix les factures noves i connecta amb WhatsApp.
// Arrenca'l amb Arrencar.bat (o "npm start") i obre http://localhost:3029
// Les dades personals NO són aquí: es guarden a la carpeta de dades (vegeu lib/dades.js).
const path = require('path');
const fs = require('fs');
const express = require('express');
const { llegirCarpeta } = require('./lib/factures');
const { infoCalendari } = require('./lib/dates');
const dades = require('./lib/dades');
const registre = require('./lib/registre');
const wa = require('./lib/whatsapp');

const missatgeMigracio = dades.migrar();
if (missatgeMigracio) console.log('  ' + missatgeMigracio);

const app = express();

// Les pàgines publicades a GitHub Pages (camp "homepage" de package.json) poden parlar amb aquest
// servidor local. Cap altra web hi té accés. Es poden afegir orígens amb LLOGUER_ORIGENS (separats per comes).
const ORIGENS_PERMESOS = new Set([
  new URL(require('./package.json').homepage).origin,
  ...(process.env.LLOGUER_ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean),
]);
// Protecció contra "DNS rebinding": només s'accepten peticions adreçades a localhost.
const HOSTS_PERMESOS = new Set(['localhost:3029', '127.0.0.1:3029']);
app.use((req, res, next) => {
  if (!HOSTS_PERMESOS.has((req.headers.host || '').toLowerCase())) return res.status(403).send('Accés no permès.');
  next();
});

app.use((req, res, next) => {
  const origen = req.headers.origin;
  if (origen && ORIGENS_PERMESOS.has(origen)) {
    res.setHeader('Access-Control-Allow-Origin', origen);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  } else if (origen && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen) && req.method !== 'GET') {
    return res.status(403).json({ error: 'Origen no permès.' });
  }
  next();
});
app.use(express.json({ limit: '5mb' }));

// Si encara no hi ha configuració, la pàgina principal porta a l'assistent.
app.get(['/', '/index.html'], (req, res, next) => {
  if (!dades.configurat()) return res.redirect('/configuracio.html?primer=1');
  next();
});
app.use(express.static(path.join(__dirname, 'docs')));

const lectures = new Map(); // pis -> Map(id factura -> factura llegida)
const arrodonir = n => Math.round(n * 100) / 100;

function requereixConfig(req, res, next) {
  if (!dades.configurat()) return res.status(409).json({ error: 'Encara no has configurat l\'aplicació.', configurar: true });
  next();
}

// Pis de la petició (?pis=... o camp "pis" del cos)
function pisDe(req) {
  const id = (req.query.pis || (req.body && req.body.pis) || '').toString();
  return dades.llegirPis(id);
}

// ---------- Configuració ----------
app.get('/api/config', (req, res) => {
  const tot = dades.llegirTot();
  res.json({ configurat: tot.pisos.length > 0, carpetaDades: dades.CARPETA, navegador: tot.navegador, pisos: tot.pisos, exemple: dades.pisBuit() });
});

app.post('/api/pis', (req, res) => {
  try { res.json({ ok: true, pis: dades.desarPis(req.body) }); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

app.post('/api/pis/esborrar', (req, res) => {
  try { dades.esborrarPis(String(req.body.id || '')); lectures.delete(req.body.id); res.json({ ok: true }); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

app.post('/api/navegador', (req, res) => {
  try { dades.desarNavegador(req.body.navegador); res.json({ ok: true }); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

app.post('/api/comprovar-ruta', (req, res) => {
  const ruta = (req.body.ruta || '').trim();
  let existeix = false, esCarpeta = false, pdfs = 0;
  try {
    const st = fs.statSync(ruta);
    existeix = true; esCarpeta = st.isDirectory();
    if (esCarpeta) pdfs = fs.readdirSync(ruta).filter(f => f.toLowerCase().endsWith('.pdf')).length;
  } catch (_) {}
  res.json({ existeix, esCarpeta, pdfs });
});

app.get('/api/contracte', requereixConfig, (req, res) => {
  try {
    const r = pisDe(req).rutaContracte;
    if (!r || !r.toLowerCase().endsWith('.pdf') || !fs.existsSync(r)) return res.status(404).send('No trobo el contracte. Revisa la ruta a Configuració.');
    res.sendFile(r);
  } catch (e) { res.status(404).send(e.message); }
});

// ---------- Còpia de seguretat ----------
app.get('/api/copia', (req, res) => {
  const data = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="lloguer-whatsapp-copia-${data}.json"`);
  res.json(dades.exportar());
});

app.post('/api/copia', (req, res) => {
  try { dades.importar(req.body); lectures.clear(); res.json({ ok: true }); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

// ---------- Factures i missatge ----------
app.get('/api/dades', requereixConfig, async (req, res) => {
  try {
    const pis = pisDe(req);
    const factures = await llegirCarpeta(pis.carpetaFactures, pis.tipus.filter(t => t.paraules && t.paraules.length));
    lectures.set(pis.id, new Map(factures.map(f => [f.id, f])));
    const facturats = registre.idsFacturats(pis.id);
    const noves = factures.filter(f => !facturats.has(f.id)).map(f => {
      const tipus = pis.tipus.find(t => t.id === f.tipus) || pis.tipus.find(t => t.id === 'altres') || pis.tipus[0];
      return {
        id: f.id, fitxer: f.fitxer, tipus: tipus.id, total: f.total, periode: f.periode,
        numFactura: f.numFactura, error: f.error, percentatge: tipus.percentatge,
        proposta: f.total != null ? arrodonir(f.total * tipus.percentatge / 100) : null,
      };
    });
    res.json({ config: pis, calendari: infoCalendari(), noves, facturades: registre.llegir(pis.id).slice().reverse() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/factura/:pis/:id', (req, res) => {
  const f = (lectures.get(req.params.pis) || new Map()).get(req.params.id);
  if (!f) return res.status(404).send('Factura no trobada');
  res.sendFile(f.ruta);
});

// ---------- WhatsApp ----------
app.get('/api/whatsapp', (req, res) => res.json(wa.estat));
app.post('/api/whatsapp/connectar', requereixConfig, (req, res) => res.json(wa.connectar(dades.llegirTot())));
app.post('/api/whatsapp/desconnectar', async (req, res) => { await wa.desconnectar(); res.json(wa.estat); });

function entradesRegistre(pis, factures) {
  const mes = infoCalendari().clauMes, data = new Date().toISOString().slice(0, 10);
  const lectura = lectures.get(pis.id) || new Map();
  return factures.map(f => {
    const llegida = lectura.get(f.id);
    if (!llegida) throw new Error('Factura desconeguda: torna a carregar la pàgina.');
    return { id: f.id, fitxer: llegida.fitxer, tipus: f.tipus, import: f.import, mes, data, ruta: llegida.ruta };
  });
}

app.post('/api/enviar', requereixConfig, async (req, res) => {
  try {
    const pis = pisDe(req);
    const { text, factures = [], adjuntar = true } = req.body;
    if (!text || !text.trim()) throw new Error('El missatge és buit.');
    const entrades = entradesRegistre(pis, factures);
    const rutes = adjuntar ? entrades.map(e => e.ruta) : [];
    const r = await wa.enviar(pis, text, rutes);
    registre.afegir(pis.id, entrades.map(({ ruta, ...e }) => e));
    res.json({ ok: true, xat: r.xat, adjunts: rutes.length });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Per si el missatge s'envia a mà: marca les factures com a facturades sense enviar res.
app.post('/api/marcar', (req, res) => {
  try {
    const pis = pisDe(req);
    registre.afegir(pis.id, entradesRegistre(pis, req.body.factures || []).map(({ ruta, ...e }) => e));
    res.json({ ok: true });
  } catch (e) { res.status(400).json({ error: e.message }); }
});

app.post('/api/desmarcar', (req, res) => {
  try { registre.treure(pisDe(req).id, req.body.id); res.json({ ok: true }); }
  catch (e) { res.status(400).json({ error: e.message }); }
});

const port = 3029; // les pàgines de GitHub Pages el busquen en aquest port
const servidor = app.listen(port, '127.0.0.1', () => {
  console.log(`\n  Lloguer WhatsApp en marxa: http://localhost:${port}`);
  console.log(`  Dades: ${dades.CARPETA}`);
  console.log('  (Tanca aquesta finestra per aturar-lo)\n');
  if (dades.configurat()) wa.connectar(dades.llegirTot()); // perquè el QR surti com abans millor
});

async function aturar() { await wa.tancar(); servidor.close(); process.exit(0); }
process.on('SIGINT', aturar);
process.on('SIGTERM', aturar);
