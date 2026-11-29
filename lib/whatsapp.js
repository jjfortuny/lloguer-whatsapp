// Connexió a WhatsApp (whatsapp-web.js). Mostra el QR i envia el missatge quan l'usuari ho demana.
const fs = require('fs');
const os = require('os');
const path = require('path');
const QRCode = require('qrcode');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');

const estat = { fase: 'desconnectat', qr: null, error: null, compte: null };
let client = null;

const NAVEGADORS = ['chrome.exe', 'msedge.exe', 'chromium.exe', 'brave.exe', 'chrome', 'chromium', 'chromium-browser', 'google-chrome', 'microsoft-edge'];

function trobarNavegador(configurat) {
  const candidats = [
    configurat && NAVEGADORS.includes(path.basename(configurat).toLowerCase()) ? configurat : null,
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft/Edge/Application/msedge.exe'),
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Microsoft/Edge/Application/msedge.exe'),
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidats.find(c => fs.existsSync(c)) || null;
}

// La sessió de WhatsApp es desa fora d'OneDrive, perquè no se sincronitzi.
function carpetaSessio() {
  const base = process.env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share');
  return path.join(base, 'lloguer-whatsapp', 'sessio');
}

function connectar(config) {
  if (client) return estat;
  const executablePath = trobarNavegador(config.navegador);
  if (!executablePath) {
    estat.fase = 'error';
    estat.error = 'No trobo Google Chrome ni Microsoft Edge. Indica la ruta del navegador a config.json ("navegador").';
    return estat;
  }
  estat.fase = 'iniciant';
  estat.error = null;
  client = new Client({
    authStrategy: new LocalAuth({ dataPath: carpetaSessio() }),
    puppeteer: { headless: true, executablePath, args: ['--no-sandbox'] },
  });
  client.on('qr', async qr => {
    estat.fase = 'qr';
    estat.qr = await QRCode.toDataURL(qr, { margin: 1, width: 280 });
  });
  client.on('authenticated', () => { estat.fase = 'autenticat'; estat.qr = null; });
  client.on('ready', () => {
    estat.fase = 'llest';
    estat.qr = null;
    estat.compte = client.info && client.info.pushname;
  });
  client.on('auth_failure', msg => { estat.fase = 'error'; estat.error = 'Error d\'autenticació: ' + msg; });
  client.on('disconnected', motiu => {
    estat.fase = 'desconnectat'; estat.qr = null; estat.compte = null;
    estat.error = 'WhatsApp s\'ha desconnectat (' + motiu + ').';
    client = null;
  });
  client.initialize().catch(e => {
    estat.fase = 'error';
    estat.error = 'No s\'ha pogut obrir WhatsApp: ' + e.message;
    client = null;
  });
  return estat;
}

const normalitzar = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

async function trobarXat(nom) {
  const xats = await client.getChats();
  const objectiu = normalitzar(nom);
  return xats.find(x => normalitzar(x.name) === objectiu)
      || xats.find(x => normalitzar(x.name).includes(objectiu))
      || null;
}

// Busca el xat pel nom configurat; si no el troba, usa el telèfon del primer inquilí que en tingui.
async function trobarDesti(config) {
  if (config.xatWhatsApp) {
    const xat = await trobarXat(config.xatWhatsApp);
    if (xat) return xat;
  }
  for (const inq of config.inquilins || []) {
    const digits = (inq.telefon || '').replace(/\D/g, '');
    if (!digits) continue;
    const numero = digits.length === 9 ? '34' + digits : digits; // números espanyols sense prefix
    const id = await client.getNumberId(numero);
    if (id) return client.getChatById(id._serialized);
  }
  throw new Error(`No trobo el xat "${config.xatWhatsApp}" ni cap telèfon d'inquilí vàlid a WhatsApp. Revisa-ho a Configuració.`);
}

async function enviar(config, text, rutesFitxers) {
  if (!client || estat.fase !== 'llest') throw new Error('WhatsApp no està connectat. Escaneja el QR primer.');
  const xat = await trobarDesti(config);
  await xat.sendMessage(text);
  for (const ruta of rutesFitxers) {
    const media = MessageMedia.fromFilePath(ruta);
    await xat.sendMessage(media, { sendMediaAsDocument: true });
  }
  return { xat: xat.name || config.xatWhatsApp };
}

async function desconnectar() {
  if (client) { try { await client.logout(); } catch (_) {} try { await client.destroy(); } catch (_) {} }
  client = null;
  Object.assign(estat, { fase: 'desconnectat', qr: null, compte: null, error: null });
}

async function tancar() {
  if (client) { try { await client.destroy(); } catch (_) {} }
  client = null;
}

module.exports = { estat, connectar, enviar, desconnectar, tancar };
