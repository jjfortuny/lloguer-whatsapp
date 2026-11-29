// Registre de les factures que ja s'han facturat, per pis
const dades = require('./dades');

const llegir = pis => dades.llegirRegistre().filter(r => r.pis === pis);
const idsFacturats = pis => new Set(llegir(pis).map(r => r.id));

function afegir(pis, entrades) {
  const llista = dades.llegirRegistre();
  const ids = new Set(llista.filter(r => r.pis === pis).map(r => r.id));
  for (const e of entrades) if (!ids.has(e.id)) llista.push({ ...e, pis });
  dades.desarRegistre(llista);
}

function treure(pis, id) {
  dades.desarRegistre(dades.llegirRegistre().filter(r => !(r.pis === pis && r.id === id)));
}

module.exports = { llegir, afegir, treure, idsFacturats };
