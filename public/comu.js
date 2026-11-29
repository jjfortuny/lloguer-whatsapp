// Funcions compartides per les pàgines de configuració i còpia de seguretat
async function api(ruta, cos) {
  const r = await fetch(ruta, cos === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cos) });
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
  const data = copia.data ? new Date(copia.data).toLocaleString('ca-ES') : 'data desconeguda';
  if (!confirm(`Vols restaurar la còpia del ${data}?\n\nInclou la configuració i ${n} factures ja facturades. Substituirà les dades actuals d'aquest PC (abans se'n desa una còpia).`)) return false;
  await api('/api/copia', copia);
  return true;
}
