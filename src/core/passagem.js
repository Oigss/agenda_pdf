// Extrator de passagem (bilhete/cartão de embarque) e regra do lembrete de check-in.
// JavaScript puro, sem dependências: pode ser colado no Apps Script ou importado.
// As regras valem para o layout de teste (passagem_ficticia_GRU_REC.pdf).
// Layouts reais de companhias diferem: cada novo modelo precisa de um teste próprio.

// Rótulos conhecidos do bilhete. Um campo vai até o próximo rótulo.
var ROTULOS = ['Passageiro', 'Código da reserva', 'Voo', 'Origem', 'Destino', 'Data de partida',
  'Horário de partida', 'Horário de chegada', 'Portão de embarque', 'Assento', 'Bagagem', 'Volta'];

function escapeRx(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Lê "Rótulo: valor" em qualquer ponto do texto, mesmo que o PDF/OCR tenha juntado as linhas.
// O valor vai até o próximo rótulo conhecido.
function campo(texto, rotulo) {
  var outros = ROTULOS.filter(function (r) { return r !== rotulo; }).map(escapeRx).join('|');
  var rx = new RegExp('(?:^|[^\\p{L}\\d])' + escapeRx(rotulo) + '\\s*:\\s*(.*?)\\s*(?=(?:' + outros + ')\\s*:|$)', 'iu');
  var m = texto.match(rx);
  return m ? m[1].trim() : '';
}

function dataBR(texto) {
  const m = (texto || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function hora(texto) {
  const m = (texto || '').match(/(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : '';
}

// Trechos "Volta: 19/12/2026, voo XY 4330, REC -> GRU, partida 17:45."
function trechosVolta(texto) {
  const rx = /Volta:\s*(\d{2}\/\d{2}\/\d{4}),?\s*voo\s+([A-Z0-9]{2}\s?\d{3,4}),?\s*([A-Z]{3})\s*->\s*([A-Z]{3}),?\s*partida\s*(\d{2}:\d{2})/gi;
  const out = [];
  let m;
  while ((m = rx.exec(texto))) {
    out.push({ data: dataBR(m[1]), voo: m[2].replace(/\s/g, ''), origem: m[3], destino: m[4], partida: m[5] });
  }
  return out;
}

export function extrairPassagem(texto) {
  const t = texto.replace(/\s+/g, ' ').trim();
  const origem = campo(t, 'Origem');
  const destino = campo(t, 'Destino');
  const codOrigem = (origem.match(/\(([A-Z]{3})\)/) || [])[1] || '';
  const codDestino = (destino.match(/\(([A-Z]{3})\)/) || [])[1] || '';
  const vooTexto = campo(t, 'Voo').replace(/\s/g, '');

  const ida = {
    tipo: 'ida',
    passageiro: campo(t, 'Passageiro'),
    codigoReserva: campo(t, 'Código da reserva'),
    voo: vooTexto,
    origem: codOrigem,
    destino: codDestino,
    data: dataBR(campo(t, 'Data de partida')),
    partida: hora(campo(t, 'Horário de partida')),
    chegada: hora(campo(t, 'Horário de chegada')),
  };

  const volta = trechosVolta(t).map((t) => ({
    tipo: 'volta',
    passageiro: ida.passageiro,
    codigoReserva: ida.codigoReserva,
    voo: t.voo,
    origem: t.origem,
    destino: t.destino,
    data: t.data,
    partida: t.partida,
    chegada: '',
  }));

  return [ida, ...volta].filter((t) => t.data && t.partida);
}

// Data do lembrete: N dias antes da partida, no horário escolhido (padrão 09:00).
// Exemplo: partida 15/12/2026 às 08:30 com antecedência de 1 dia -> lembrete em 14/12/2026 09:00.
export function dataLembrete(dataPartida, diasAntes = 1, horaLembrete = '09:00') {
  const [y, m, d] = dataPartida.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - diasAntes));
  const data = t.toISOString().slice(0, 10);
  return { data, hora: horaLembrete };
}

// Monta o compromisso que vai para a agenda (mesmo formato usado pelo app).
export function compromissoCheckin(trecho, diasAntes = 1, horaLembrete = '09:00') {
  const lembrete = dataLembrete(trecho.data, diasAntes, horaLembrete);
  return {
    selected: true,
    title: `Check-in ${trecho.voo} ${trecho.origem}→${trecho.destino} - ${trecho.passageiro}`,
    date: lembrete.data,
    endDate: '',
    startTime: lembrete.hora,
    endTime: '',
    isAllDay: false,
    location: '',
    originalLine: `${trecho.tipo}: voo ${trecho.voo} em ${trecho.data} às ${trecho.partida} (reserva ${trecho.codigoReserva})`,
  };
}

// ---------------------------------------------------------------------------
// Regras de check-in por companhia. A chave são as duas primeiras letras do voo.
// Use { horas: 24 } (lembrete X horas antes da partida) ou
// { dias: 1, hora: '09:00' } (N dias antes, no horário indicado).
// Os valores abaixo são EXEMPLOS: confira a regra de cada companhia no site dela.
// ---------------------------------------------------------------------------
export const ANTECEDENCIA_POR_COMPANHIA = {
  XY: { horas: 24 },
};

export const ANTECEDENCIA_PADRAO = { dias: 1, hora: '09:00' };

export function regraDaCompanhia(voo) {
  const codigo = (voo || '').slice(0, 2).toUpperCase();
  return ANTECEDENCIA_POR_COMPANHIA[codigo] || ANTECEDENCIA_PADRAO;
}

// Soma minutos a uma data e hora (aritmética de calendário, sem fuso).
function somarMinutos(data, hora, minutos) {
  const [y, m, d] = data.split('-').map(Number);
  const [hh, mm] = hora.split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, hh, mm) + minutos * 60000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`,
    time: `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`,
  };
}

// Data e hora do lembrete de um trecho. Os horários do bilhete são tratados
// como horário local do voo, sem conversão de fuso.
export function lembreteDoTrecho(trecho, regra = regraDaCompanhia(trecho.voo)) {
  if (regra.horas) return somarMinutos(trecho.data, trecho.partida, -regra.horas * 60);
  return { date: somarMinutos(trecho.data, '00:00', -regra.dias * 1440).date, time: regra.hora };
}

// Converte o bilhete em compromissos de check-in, no mesmo formato que o app usa.
export function eventosDeCheckin(texto) {
  return extrairPassagem(texto).map((t, i) => {
    const lembrete = lembreteDoTrecho(t);
    return {
      id: `checkin-${i}-${t.voo}-${t.data}`,
      selected: true,
      title: `Check-in ${t.voo} ${t.origem}→${t.destino} - ${t.passageiro}`,
      date: lembrete.date,
      endDate: '',
      startTime: lembrete.time,
      endTime: '',
      isAllDay: false,
      location: '',
      originalLine: `${t.tipo}: voo ${t.voo} em ${t.data} às ${t.partida} (reserva ${t.codigoReserva})`,
    };
  });
}
