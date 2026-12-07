/** Twitter snowflakes encode their creation time in the high bits. */
const TWITTER_EPOCH_MS = 1_288_834_974_657n;

export function snowflakeToDate(id: string): Date | null {
  if (!/^\d{1,25}$/.test(id)) return null;

  try {
    const snowflake = BigInt(id);
    const timestamp = Number((snowflake >> 22n) + TWITTER_EPOCH_MS);
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

export function formatDateTime(date: Date | null, locale = 'en-US'): string | null {
  if (!date) return null;

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC'
  }).format(date);
}
