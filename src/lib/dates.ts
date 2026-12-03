export interface DayOption {
  key: string; // YYYY-MM-DD in local time
  label: string;
  shortLabel: string;
}

export interface TimeSlotOption {
  value: string; // HH:mm 24-hour
  label: string; // e.g. 3:30 PM
}

export const TIME_SLOT_OPTIONS: TimeSlotOption[] = [
  { value: '08:30', label: '8:30 AM' },
  { value: '09:30', label: '9:30 AM' },
  { value: '10:30', label: '10:30 AM' },
  { value: '12:00', label: '12:00 PM' },
  { value: '13:00', label: '1:00 PM' },
  { value: '14:30', label: '2:30 PM' },
  { value: '15:30', label: '3:30 PM' },
  { value: '16:45', label: '4:45 PM' },
  { value: '17:30', label: '5:30 PM' },
  { value: '18:30', label: '6:30 PM' },
];

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getUpcomingDayOptions(count = 7): DayOption[] {
  const options: DayOption[] = [];
  const now = new Date();
  const weekdayFormatter = new Intl.DateTimeFormat('en-KE', { weekday: 'short' });
  const dateFormatter = new Intl.DateTimeFormat('en-KE', { month: 'short', day: 'numeric' });

  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const key = toLocalDateKey(d);
    const shortWeekday = weekdayFormatter.format(d);
    const shortDate = dateFormatter.format(d);

    let label: string;
    let shortLabel: string;
    if (i === 0) {
      label = `Today (${shortWeekday}, ${shortDate})`;
      shortLabel = 'Today';
    } else if (i === 1) {
      label = `Tomorrow (${shortWeekday}, ${shortDate})`;
      shortLabel = 'Tomorrow';
    } else {
      label = `${shortWeekday}, ${shortDate}`;
      shortLabel = shortWeekday;
    }

    options.push({ key, label, shortLabel });
  }

  return options;
}

export function buildTimestampFromDayAndTime(dayKey: string, time24: string): string {
  const [yStr, mStr, dStr] = dayKey.split('-');
  const [hStr, minStr] = time24.split(':');
  const year = Number(yStr);
  const month = Number(mStr) - 1;
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);

  if ([year, month, day, hour, minute].some((n) => Number.isNaN(n))) {
    return new Date().toISOString();
  }

  const local = new Date(year, month, day, hour, minute, 0, 0);
  return local.toISOString();
}

export function isSameLocalDay(iso: string, refDate = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === refDate.getFullYear() &&
    d.getMonth() === refDate.getMonth() &&
    d.getDate() === refDate.getDate()
  );
}

export function isTomorrowLocalDay(iso: string, refDate = new Date()): boolean {
  const tomorrow = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + 1);
  return isSameLocalDay(iso, tomorrow);
}

export function isThisWeekendLocalDay(iso: string, refDate = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const startOfToday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const sevenDaysLater = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + 7);
  if (d < startOfToday || d >= sevenDaysLater) return false;
  const day = d.getDay();
  return day === 0 || day === 6;
}

export function isWithinNextDays(iso: string, days: number, refDate = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const startOfToday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const end = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + days);
  return d >= startOfToday && d <= end;
}

export function formatTimeOnly(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatRelativeSlot(iso: string, fallback = 'Flexible'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;

  const timePart = formatTimeOnly(d);
  const now = new Date();

  if (isSameLocalDay(iso, now)) {
    return `Today, ${timePart}`;
  }
  if (isTomorrowLocalDay(iso, now)) {
    return `Tomorrow, ${timePart}`;
  }

  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
  return `${weekday}, ${timePart}`;
}

export function computeStatusBadge(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Available';

  const now = new Date();
  if (isSameLocalDay(iso, now)) return 'Free today';
  if (isTomorrowLocalDay(iso, now)) return 'Tomorrow';

  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
  const hour = d.getHours();
  const period = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return `${weekday} ${period}`;
}

export function formatMemberSince(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent member';
  const now = new Date();
  if (isSameLocalDay(iso, now)) {
    return 'Joined today';
  }
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
  }).format(d);
  return `Member since ${formatted}`;
}

export function relativeOffsetIso(daysFromNow: number, hour: number, minute: number): string {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysFromNow,
    hour,
    minute,
    0,
    0,
  );
  return target.toISOString();
}
