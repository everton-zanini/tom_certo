// Fuso único do app: datas/horários de repertório são sempre interpretados e exibidos
// em horário de Brasília, independentemente do fuso do servidor (Vercel = UTC) ou do navegador.
export const APP_TIMEZONE = "America/Sao_Paulo";
// Brasil sem horário de verão desde 2019.
const APP_UTC_OFFSET = "-03:00";

const dateTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatDateTime(date: Date): string {
  return dateTimeFmt.format(date);
}

export function formatDate(date: Date): string {
  return dateFmt.format(date);
}

/** "YYYY-MM-DD" + "HH:mm" em horário de Brasília → Date (instante UTC). */
export function fromAppDateTime(dateStr: string, timeStr = "00:00"): Date {
  return new Date(`${dateStr}T${timeStr || "00:00"}:00${APP_UTC_OFFSET}`);
}

/** Date → { date: "YYYY-MM-DD", time: "HH:mm" } em horário de Brasília. */
export function toAppDateTimeParts(date: Date): { date: string; time: string } {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Intervalo [início, fim) do dia "YYYY-MM-DD" em horário de Brasília. */
export function appDayRange(dateStr: string): { gte: Date; lt: Date } {
  const gte = fromAppDateTime(dateStr);
  return { gte, lt: new Date(gte.getTime() + 24 * 60 * 60 * 1000) };
}
