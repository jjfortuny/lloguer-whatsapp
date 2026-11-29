// Dades personals de l'usuari: es guarden FORA del codi, en una carpeta del PC.
//   Windows: %APPDATA%\LloguerWhatsApp\   (es pot canviar amb la variable LLOGUER_DADES)
// Fitxers:
//   config.json      { navegador, pisos: [ {id, nomPis, carpetaFactures, rutaContracte, inquilins, ...} ] }
//   facturades.json  registre de factures ja facturades, cada entrada amb el camp "pis"
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const CARPETA = process.env.LLOGUER_DADES
  || path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'LloguerWhatsApp');
const RUTA_CONFIG = path.join(CARPETA, 'config.json');
const RUTA_REGISTRE = path.join(CARPETA, 'facturades.json');
const RUTA_EXEMPLE = path.join(__dirname, '..', 'pis.exemple.json');

function assegurarCarpeta() { fs.mkdirSync(CARPETA, { recursive: true }); }

function llegirJSON(ruta, perDefecte) {
  if (!fs.existsSync(ruta)) return perDefecte;
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

function escriureJSON(ruta, dades) {
  assegurarCarpeta();
  const tmp = ruta + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(dades, null, 2), 'utf8');
  fs.renameSync(tmp, ruta);
}

const exemplePis = () => llegirJSON(RUTA_EXEMPLE, {});
// Valors per defecte d'un pis nou: els textos i tipus de l'exemple, però sense les dades d'exemple.
const pisBuit = () => ({
  ...exemplePis(),
  nomPis: '', carpetaFactures: '', rutaContracte: '', xatWhatsApp: '', inquilins: [], lloguer: 0, despesesFixes: 0,
});
const nouId = () => 'pis-' + crypto.randomBytes(4).toString('hex');

// ---------- Validació ----------
// El camp "navegador" és un programa que s'executa: només s'accepta Chrome, Edge o Chromium.
// Així una configuració o còpia de seguretat manipulada no pot fer executar cap altre programa.
const NAVEGADORS_VALIDS = ['chrome.exe', 'msedge.exe', 'chromium.exe', 'brave.exe', 'chrome', 'chromium', 'chromium-browser', 'google-chrome', 'microsoft-edge'];

function validarNavegador(nav) {
  nav = (nav || '').trim();
  if (nav && !NAVEGADORS_VALIDS.includes(path.basename(nav).toLowerCase())) {
    throw new Error('La ruta del navegador ha de ser Chrome o Edge (chrome.exe o msedge.exe).');
  }
  return nav;
}

// Completa un pis amb els valors per defecte i només en conserva els camps coneguts.
function normalitzarPis(pis) {
  const base = pisBuit();
  const p = { ...base, ...pis, tipus: pis.tipus && pis.tipus.length ? pis.tipus : base.tipus };
  const permesos = ['id', ...Object.keys(base)];
  const net = Object.fromEntries(Object.entries(p).filter(([k]) => permesos.includes(k)));
  net.id = /^[a-z0-9-]{1,40}$/.test(String(net.id || '')) ? net.id : nouId();
  return net;
}

function validarPis(pis) {
  const p = normalitzarPis(pis);
  if (!String(p.nomPis || '').trim()) throw new Error('Cal posar un nom al pis.');
  if (!p.carpetaFactures) throw new Error('Cal indicar la carpeta de factures.');
  if (p.rutaContracte && !p.rutaContracte.toLowerCase().endsWith('.pdf')) throw new Error('El contracte ha de ser un fitxer PDF.');
  if (!p.xatWhatsApp && !(p.inquilins || []).some(i => i.telefon)) throw new Error('Cal indicar el nom del xat de WhatsApp o el telèfon d\'algun inquilí.');
  return p;
}

// Converteix la configuració d'un sol pis (versió anterior) al format multi pis.
function aMultiPis(config) {
  if (config && Array.isArray(config.pisos)) return config;
  const { navegador, ...pis } = config || {};
  return { navegador: navegador || '', pisos: [normalitzarPis({ ...pis, id: 'pis-1' })] };
}

function validarConfig(config) {
  const c = aMultiPis(config);
  const ids = new Set();
  const pisos = (c.pisos || []).map(p => {
    const v = validarPis(p);
    if (ids.has(v.id)) v.id = nouId();
    ids.add(v.id);
    return v;
  });
  return { navegador: validarNavegador(c.navegador), pisos };
}

// ---------- Configuració ----------
function configurat() { return llegirTot().pisos.length > 0; }

function llegirTot() {
  const c = aMultiPis(llegirJSON(RUTA_CONFIG, { pisos: [] }));
  return { navegador: c.navegador || '', pisos: c.pisos.map(normalitzarPis) };
}

function llegirPis(id) {
  const pis = llegirTot().pisos.find(p => p.id === id);
  if (!pis) throw new Error('Aquest pis no existeix.');
  return pis;
}

function desarPis(pis) {
  const tot = llegirTot();
  const v = validarPis(pis);
  const i = tot.pisos.findIndex(p => p.id === v.id);
  if (i >= 0) tot.pisos[i] = v; else tot.pisos.push(v);
  escriureJSON(RUTA_CONFIG, tot);
  return v;
}

function esborrarPis(id) {
  const tot = llegirTot();
  tot.pisos = tot.pisos.filter(p => p.id !== id);
  escriureJSON(RUTA_CONFIG, tot);
  desarRegistre(llegirRegistre().filter(r => r.pis !== id));
}

function desarNavegador(nav) {
  const tot = llegirTot();
  tot.navegador = validarNavegador(nav);
  escriureJSON(RUTA_CONFIG, tot);
}

// ---------- Registre ----------
function llegirRegistre() {
  // Les entrades de la versió d'un sol pis no tenien "pis": són del primer pis.
  return llegirJSON(RUTA_REGISTRE, []).map(r => (r.pis ? r : { ...r, pis: 'pis-1' }));
}
function desarRegistre(llista) { escriureJSON(RUTA_REGISTRE, llista); }

// ---------- Còpia de seguretat ----------
function exportar() {
  return {
    app: 'lloguer-whatsapp',
    versio: 2,
    data: new Date().toISOString(),
    config: llegirTot(),
    facturades: llegirRegistre(),
  };
}

function importar(copia) {
  if (!copia || copia.app !== 'lloguer-whatsapp' || !copia.config) {
    throw new Error('Aquest fitxer no és una còpia de seguretat de Lloguer WhatsApp.');
  }
  const config = validarConfig(copia.config); // si no és vàlida, no es toca res
  const facturades = (Array.isArray(copia.facturades) ? copia.facturades : []).map(r => (r.pis ? r : { ...r, pis: 'pis-1' }));
  // Abans de sobreescriure, es guarda una còpia del que hi havia.
  if (fs.existsSync(RUTA_CONFIG)) {
    const marca = new Date().toISOString().replace(/[:.]/g, '-');
    escriureJSON(path.join(CARPETA, `abans-de-restaurar-${marca}.json`), exportar());
  }
  escriureJSON(RUTA_CONFIG, config);
  desarRegistre(facturades);
}

// ---------- Migracions ----------
// 1) Primera versió: config.json i facturades.json dins la carpeta del codi.
// 2) Versió d'un sol pis a la carpeta de dades: es converteix al format multi pis.
function migrar() {
  let missatge = null;
  if (!fs.existsSync(RUTA_CONFIG)) {
    const arrel = path.join(__dirname, '..');
    const vellConfig = path.join(arrel, 'config.json');
    const vellRegistre = path.join(arrel, 'facturades.json');
    if (fs.existsSync(vellConfig)) {
      escriureJSON(RUTA_CONFIG, llegirJSON(vellConfig, {}));
      if (fs.existsSync(vellRegistre)) desarRegistre(llegirJSON(vellRegistre, []));
      fs.renameSync(vellConfig, vellConfig + '.migrat');
      if (fs.existsSync(vellRegistre)) fs.renameSync(vellRegistre, vellRegistre + '.migrat');
      missatge = 'Dades de la primera versió traslladades a ' + CARPETA;
    }
  }
  const actual = llegirJSON(RUTA_CONFIG, null);
  if (actual && !Array.isArray(actual.pisos)) {
    escriureJSON(path.join(CARPETA, 'config-un-sol-pis.json'), actual);
    escriureJSON(RUTA_CONFIG, aMultiPis(actual));
    desarRegistre(llegirRegistre());
    missatge = 'Configuració convertida al format multi pis.';
  }
  return missatge;
}

module.exports = {
  CARPETA, configurat, llegirTot, llegirPis, desarPis, esborrarPis, desarNavegador,
  llegirRegistre, desarRegistre, exportar, importar, migrar, exemplePis, pisBuit, nouId,
};
