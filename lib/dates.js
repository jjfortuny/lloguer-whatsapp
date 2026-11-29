// El missatge es prepara el dia 29 de cada mes, i el 28 al febrer.
function diaEnviament(any, mes) { // mes 0-11
  return mes === 1 ? 28 : 29;
}

function properEnviament(avui = new Date()) {
  const any = avui.getFullYear(), mes = avui.getMonth();
  const dia = diaEnviament(any, mes);
  if (avui.getDate() <= dia) return new Date(any, mes, dia);
  const seg = new Date(any, mes + 1, 1);
  return new Date(seg.getFullYear(), seg.getMonth(), diaEnviament(seg.getFullYear(), seg.getMonth()));
}

const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];

function infoCalendari(avui = new Date()) {
  const proper = properEnviament(avui);
  const esAvui = proper.toDateString() === avui.toDateString();
  return {
    avui: avui.toISOString().slice(0, 10),
    esDiaEnviament: esAvui,
    proper: `${proper.getDate()} de ${MESOS[proper.getMonth()]} de ${proper.getFullYear()}`,
    mesActual: `${MESOS[avui.getMonth()]} ${avui.getFullYear()}`,
    clauMes: `${avui.getFullYear()}-${String(avui.getMonth() + 1).padStart(2, '0')}`,
  };
}

module.exports = { properEnviament, infoCalendari, diaEnviament, MESOS };
