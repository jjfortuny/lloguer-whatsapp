// Registre de les factures que ja s'han facturat a l'inquilí
const dades = require('./dades');

const llegir = () => dades.llegirRegistre();
const idsFacturats = () => new Set(llegir().map(r => r.id));

function afegir(entrades) {
  const llista = llegir();
  const ids = new Set(llista.map(r => r.id));
  for (const e of entrades) if (!ids.has(e.id)) llista.push(e);
  dades.desarRegistre(llista);
}

function treure(id) { dades.desarRegistre(llegir().filter(r => r.id !== id)); }

module.exports = { llegir, afegir, treure, idsFacturats };
