// Desfase de una zona horaria en formato ±HH:MM para MySQL (feature 007, research R-05)

const OFFSET_PATTERN = /^[+-]\d{2}:\d{2}$/;

export function offsetFor(timezone, date = new Date()) {
  const parte = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName')?.value;

  // "GMT" es UTC; el resto viene como "GMT-06:00" o "GMT+05:30"
  const crudo = !parte || parte === 'GMT' ? '+00:00' : parte.replace('GMT', '');
  const [, signo, horas, minutos = '00'] = crudo.match(/^([+-])(\d{1,2})(?::?(\d{2}))?$/) ?? [];
  const offset = signo ? `${signo}${horas.padStart(2, '0')}:${minutos}` : '+00:00';
  if (!OFFSET_PATTERN.test(offset)) throw new Error(`Desfase horario inválido: ${offset}`);
  return offset;
}
