// Dades personals de l'usuari: es guarden FORA del codi, en una carpeta del PC.
//   Windows: %APPDATA%\LloguerWhatsApp\   (es pot canviar amb la variable LLOGUER_DADES)
// Fitxers: config.json (inquilins, telèfons, rutes, imports, textos) i facturades.json (registre).
const fs = require('fs');
const os = require('os');
const path = require('path');

const CARPETA = process.env.LLOGUER_DADES
  || path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'LloguerWhatsApp');
const RUTA_CONFIG = path.join(CARPETA, 'config.json');
const RUTA_REGISTRE = path.join(CARPETA, 'facturades.json');
const RUTA_EXEMPLE = path.join(__dirname, '..', 'config.exemple.json');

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

const exemple = () => llegirJSON(RUTA_EXEMPLE, {});

// Completa la configuració amb els valors de l'exemple que hi faltin.
function ambValorsPerDefecte(config) {
  const base = exemple();
  return { ...base, ...config, tipus: config.tipus && config.tipus.length ? config.tipus : base.tipus };
}

function configurat() { return fs.existsSync(RUTA_CONFIG); }
function llegirConfig() { return ambValorsPerDefecte(llegirJSON(RUTA_CONFIG, {})); }
// El camp "navegador" és un programa que s'executa: només s'accepta Chrome, Edge o Chromium.
// Així una configuració o còpia de seguretat manipulada no pot fer executar cap altre programa.
const NAVEGADORS_VALIDS = ['chrome.exe', 'msedge.exe', 'chromium.exe', 'brave.exe', 'chrome', 'chromium', 'chromium-browser', 'google-chrome', 'microsoft-edge'];
function validarConfig(config) {
  const c = ambValorsPerDefecte(config);
  const nav = (c.navegador || '').trim();
  if (nav && !NAVEGADORS_VALIDS.includes(path.basename(nav).toLowerCase())) {
    throw new Error('La ruta del navegador ha de ser Chrome o Edge (chrome.exe o msedge.exe).');
  }
  if (c.rutaContracte && !c.rutaContracte.toLowerCase().endsWith('.pdf')) {
    throw new Error('El contracte ha de ser un fitxer PDF.');
  }
  // Només es guarden els camps coneguts
  const permesos = Object.keys(exemple());
  return Object.fromEntries(Object.entries(c).filter(([k]) => permesos.includes(k)));
}

function desarConfig(config) { escriureJSON(RUTA_CONFIG, validarConfig(config)); }

function llegirRegistre() { return llegirJSON(RUTA_REGISTRE, []); }
function desarRegistre(llista) { escriureJSON(RUTA_REGISTRE, llista); }

// Còpia de seguretat: un sol fitxer amb tota la configuració i el registre.
function exportar() {
  return {
    app: 'lloguer-whatsapp',
    versio: 1,
    data: new Date().toISOString(),
    config: llegirJSON(RUTA_CONFIG, null),
    facturades: llegirRegistre(),
  };
}

function importar(copia) {
  if (!copia || copia.app !== 'lloguer-whatsapp' || !copia.config) {
    throw new Error('Aquest fitxer no és una còpia de seguretat de Lloguer WhatsApp.');
  }
  validarConfig(copia.config); // si no és vàlida, no es toca res
  // Abans de sobreescriure, es guarda una còpia del que hi havia.
  if (configurat()) {
    const marca = new Date().toISOString().replace(/[:.]/g, '-');
    escriureJSON(path.join(CARPETA, `abans-de-restaurar-${marca}.json`), exportar());
  }
  desarConfig(copia.config);
  desarRegistre(Array.isArray(copia.facturades) ? copia.facturades : []);
}

// Migració des de la primera versió, que guardava config.json i facturades.json dins la carpeta del codi.
function migrarVersioAntiga() {
  if (configurat()) return false;
  const arrel = path.join(__dirname, '..');
  const vellConfig = path.join(arrel, 'config.json');
  if (!fs.existsSync(vellConfig)) return false;
  const config = llegirJSON(vellConfig, {});
  desarConfig(config);
  const vellRegistre = path.join(arrel, 'facturades.json');
  if (fs.existsSync(vellRegistre)) desarRegistre(llegirJSON(vellRegistre, []));
  fs.renameSync(vellConfig, vellConfig + '.migrat');
  if (fs.existsSync(vellRegistre)) fs.renameSync(vellRegistre, vellRegistre + '.migrat');
  return true;
}

module.exports = {
  CARPETA, configurat, llegirConfig, desarConfig, llegirRegistre, desarRegistre,
  exportar, importar, migrarVersioAntiga, exemple,
};
