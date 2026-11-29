// Lectura de les factures PDF de la carpeta "Factures refacturables"
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

// "1.234,56" -> 1234.56
function aNumero(text) {
  return Number(text.replace(/\./g, '').replace(',', '.'));
}

// "26.08.2026" o "26/08/2026" -> "26/08/2026"
function normDate(d) {
  return d.replace(/\./g, '/').replace(/-/g, '/');
}

const DATA = '(\\d{2}[./-]\\d{2}[./-]\\d{4})';

function detectarTipus(text, nomFitxer, tipusConfig) {
  const t = (text + ' ' + nomFitxer).toLowerCase();
  for (const tipus of tipusConfig) {
    if (tipus.paraules.some(p => t.includes(p.toLowerCase()))) return tipus;
  }
  return null;
}

function extreureTotal(text) {
  const patrons = [
    /total\s*a\s*pagar[^\d]{0,40}?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/gi,
    /import\s*factura[^\d]{0,40}?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/gi,
    /total\s*factura[^\d]{0,40}?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/gi,
    /importe\s*total[^\d]{0,40}?(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/gi,
  ];
  for (const re of patrons) {
    const trobats = [...text.matchAll(re)].map(m => aNumero(m[1]));
    if (trobats.length) return trobats[trobats.length - 1];
  }
  // Últim recurs: l'import en euros més gran del document
  const tots = [...text.matchAll(/(\d{1,3}(?:\.\d{3})*,\d{2})\s*€/g)].map(m => aNumero(m[1]));
  return tots.length ? Math.max(...tots) : null;
}

function extreurePeriode(text) {
  const patrons = [
    new RegExp('per[ií]ode[^\\n]{0,30}?del\\s*' + DATA + '\\s*al\\s*' + DATA, 'i'),
    new RegExp('per[ií]ode\\s*facturaci[óo][^\\d]{0,20}' + DATA + '\\s*-\\s*' + DATA, 'i'),
    new RegExp('periodo[^\\n]{0,30}?' + DATA + '\\s*(?:al|a|-|hasta)\\s*' + DATA, 'i'),
    new RegExp('del\\s*' + DATA + '\\s*al\\s*' + DATA, 'i'),
    new RegExp(DATA + '\\s*[-–]\\s*' + DATA),
  ];
  for (const re of patrons) {
    const m = text.match(re);
    if (m) return { inici: normDate(m[1]), fi: normDate(m[2]) };
  }
  return null;
}

function extreureNumFactura(text) {
  const m = text.match(/n[úu]m\.?\s*(?:de\s*)?factura:?\s*([A-Z0-9][A-Z0-9\-\/]{5,})/i);
  return m ? m[1] : null;
}

async function llegirFactura(rutaFitxer, tipusConfig) {
  const buffer = fs.readFileSync(rutaFitxer);
  const hash = crypto.createHash('sha1').update(buffer).digest('hex');
  const nom = path.basename(rutaFitxer);
  const resultat = { id: hash, fitxer: nom, ruta: rutaFitxer, total: null, periode: null, numFactura: null, tipus: null, error: null };
  try {
    const { text } = await pdfParse(buffer);
    const tipus = detectarTipus(text, nom, tipusConfig);
    resultat.tipus = tipus ? tipus.id : 'altres';
    resultat.total = extreureTotal(text);
    resultat.periode = extreurePeriode(text);
    resultat.numFactura = extreureNumFactura(text);
  } catch (e) {
    resultat.tipus = 'altres';
    resultat.error = 'No s\'ha pogut llegir el PDF: ' + e.message;
  }
  return resultat;
}

async function llegirCarpeta(carpeta, tipusConfig) {
  if (!fs.existsSync(carpeta)) throw new Error('No trobo la carpeta de factures: ' + carpeta);
  const fitxers = fs.readdirSync(carpeta)
    .filter(f => f.toLowerCase().endsWith('.pdf'))
    .map(f => path.join(carpeta, f));
  const factures = [];
  for (const f of fitxers) factures.push(await llegirFactura(f, tipusConfig));
  return factures;
}

module.exports = { llegirCarpeta, llegirFactura, aNumero };
