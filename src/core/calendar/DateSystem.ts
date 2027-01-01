export type CalendarPreset = 'gregorian' | 'harptos' | 'custom';

export interface CustomCalendarConfig {
  readonly eraName: string;
  readonly months: readonly string[];
  readonly daysPerMonth: number;
}

export interface CampaignDateConfig {
  readonly preset: CalendarPreset;
  readonly startDateIso: string;
  readonly currentDateIso: string;
  readonly custom?: CustomCalendarConfig;
}

const HARPTOS_MONTHS_ES = [
  'Martillo',
  'Alturiak',
  'Ches',
  'Tarsakh',
  'Mirtul',
  'Kythorn',
  'Flamerule',
  'Eleasis',
  'Eleint',
  'Marpenoth',
  'Uktar',
  'Noctal',
] as const;

const HARPTOS_MONTHS_EN = [
  'Hammer',
  'Alturiak',
  'Ches',
  'Tarsakh',
  'Mirtul',
  'Kythorn',
  'Flamerule',
  'Eleasis',
  'Eleint',
  'Marpenoth',
  'Uktar',
  'Nightal',
] as const;

const MS_PER_DAY = 86_400_000;

export function parseIsoDateUtc(isoDate: string): Date {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!parts) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const year = Number.parseInt(parts[1] ?? '2026', 10);
  const month = Number.parseInt(parts[2] ?? '1', 10) - 1;
  const day = Number.parseInt(parts[3] ?? '1', 10);
  return new Date(Date.UTC(year, month, day));
}

export function toIsoDateUtc(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysBetweenIso(startIso: string, currentIso: string): number {
  const startMs = parseIsoDateUtc(startIso).getTime();
  const currentMs = parseIsoDateUtc(currentIso).getTime();
  return Math.round((currentMs - startMs) / MS_PER_DAY);
}

export function advanceIsoDate(currentIso: string, deltaDays: number): string {
  const base = parseIsoDateUtc(currentIso);
  const next = new Date(base.getTime() + Math.trunc(deltaDays) * MS_PER_DAY);
  return toIsoDateUtc(next);
}

export function calculateEditionNumber(
  startIso: string,
  currentIso: string,
  frequencyDays: number,
  manualEdition: number,
): number {
  if (manualEdition > 0) {
    return Math.trunc(manualEdition);
  }
  const safeFrequency = Math.max(1, Math.trunc(frequencyDays) || 7);
  const elapsedDays = Math.max(0, Math.abs(diffDaysBetweenIso(startIso, currentIso)));
  return Math.floor(elapsedDays / safeFrequency) + 1;
}

export function formatCampaignDate(
  isoDate: string,
  preset: CalendarPreset,
  locale: 'es' | 'en',
  custom?: CustomCalendarConfig,
): string {
  const date = parseIsoDateUtc(isoDate);
  if (preset === 'harptos') {
    const months = locale === 'es' ? HARPTOS_MONTHS_ES : HARPTOS_MONTHS_EN;
    const monthName = months[date.getUTCMonth()] ?? months[0];
    const day = Math.min(30, date.getUTCDate());
    return `${day} ${monthName}, ${date.getUTCFullYear()} DR`;
  }
  if (preset === 'custom' && custom && custom.months.length > 0) {
    const monthName = custom.months[date.getUTCMonth() % custom.months.length] ?? custom.months[0];
    const day = Math.min(Math.max(1, custom.daysPerMonth), date.getUTCDate());
    return `${day} ${monthName}, ${date.getUTCFullYear()} ${custom.eraName}`.trim();
  }
  const formatter = new Intl.DateTimeFormat(locale === 'es' ? 'es-ES' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return formatter.format(date);
}
