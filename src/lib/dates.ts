import type {
  AvailabilityDayPart,
  AvailabilityDuration,
  AvailabilityRecurrence,
  NeighborAvailability,
  OpenTimeSlot,
} from '../types';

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

export const DEFAULT_TIMEZONE = 'Africa/Nairobi';

export const DAY_PART_OPTIONS: Array<{
  value: AvailabilityDayPart;
  label: string;
  defaultTime: string;
}> = [
  { value: 'exact', label: 'Exact time', defaultTime: '10:30' },
  { value: 'morning', label: 'Morning', defaultTime: '09:30' },
  { value: 'afternoon', label: 'Afternoon', defaultTime: '14:30' },
  { value: 'evening', label: 'Evening', defaultTime: '18:00' },
];

export const DURATION_OPTIONS: AvailabilityDuration[] = ['30 min', '1 hr', '2 hr'];

export const RECURRENCE_OPTIONS: Array<{ value: AvailabilityRecurrence; label: string }> = [
  { value: 'this_week', label: 'This week only' },
  { value: 'weekly', label: 'Every week' },
  { value: 'biweekly', label: 'Every other week' },
];

export function getUserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolved || DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function getTimeSlotForDayPart(
  dayPart: AvailabilityDayPart,
  exactTimeSlot: string,
): string {
  if (dayPart === 'exact') return exactTimeSlot;
  return DAY_PART_OPTIONS.find((d) => d.value === dayPart)?.defaultTime ?? '10:30';
}

export function formatRecurrenceLabel(recurrence?: AvailabilityRecurrence): string {
  switch (recurrence) {
    case 'weekly':
      return 'Every week';
    case 'biweekly':
      return 'Every other week';
    default:
      return 'This week only';
  }
}

export function formatSlotLabelWithDayPart(
  iso: string,
  dayPart: AvailabilityDayPart = 'exact',
  recurrence: AvailabilityRecurrence = 'this_week',
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Flexible, ask me';
  const now = new Date();
  let dayLabel: string;
  if (isSameLocalDay(iso, now)) {
    dayLabel = 'Today';
  } else if (isTomorrowLocalDay(iso, now)) {
    dayLabel = 'Tomorrow';
  } else {
    dayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
  }
  const timeOrPart =
    dayPart === 'morning'
      ? 'Morning'
      : dayPart === 'afternoon'
        ? 'Afternoon'
        : dayPart === 'evening'
          ? 'Evening'
          : formatTimeOnly(d);
  const recurrenceSuffix =
    recurrence === 'weekly'
      ? ' · Weekly'
      : recurrence === 'biweekly'
        ? ' · Every 2 wks'
        : '';
  return `${dayLabel}, ${timeOrPart}${recurrenceSuffix}`;
}

export function buildOpenTimesFromAvailability(
  availability: NeighborAvailability,
): OpenTimeSlot[] {
  if (availability.mode === 'flexible') {
    return [{ slot: 'Flexible, ask me', duration: 'Ask me', recurrence: availability.recurrence }];
  }
  return [...availability.slots]
    .sort((a, b) => new Date(a.iso).getTime() - new Date(b.iso).getTime())
    .map((slot) => ({
      iso: slot.iso,
      duration: slot.duration,
      dayPart: slot.dayPart,
      recurrence: availability.recurrence,
      slot: formatSlotLabelWithDayPart(slot.iso, slot.dayPart, availability.recurrence),
    }));
}

export function isSlotActiveOnDate(
  slot: { iso?: string },
  recurrence: AvailabilityRecurrence = 'this_week',
  refDate = new Date(),
): boolean {
  if (!slot.iso) return false;
  const d = new Date(slot.iso);
  if (Number.isNaN(d.getTime())) return false;
  if (recurrence === 'this_week') {
    return isSameLocalDay(slot.iso, refDate);
  }
  const startOfSlotDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const startOfRefDay = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  if (startOfRefDay < startOfSlotDay) return false;
  const diffDays = Math.round(
    (startOfRefDay.getTime() - startOfSlotDay.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays % 7 !== 0) return false;
  if (recurrence === 'weekly') return true;
  return (diffDays / 7) % 2 === 0;
}

export function isNeighborFreeToday(
  neighbor: {
    freeToday?: boolean;
    nextTimeIso?: string;
    openTimes?: OpenTimeSlot[];
    availability?: NeighborAvailability;
  },
  refDate = new Date(),
): boolean {
  if (neighbor.availability?.mode === 'flexible') {
    return false;
  }
  const recurrence = neighbor.availability?.recurrence ?? 'this_week';
  if (neighbor.availability?.slots?.length) {
    return neighbor.availability.slots.some((slot) =>
      isSlotActiveOnDate(slot, recurrence, refDate),
    );
  }
  if (neighbor.openTimes?.length) {
    return neighbor.openTimes.some((slot) =>
      slot.iso ? isSlotActiveOnDate(slot, slot.recurrence ?? recurrence, refDate) : false,
    );
  }
  if (neighbor.nextTimeIso) {
    return isSameLocalDay(neighbor.nextTimeIso, refDate);
  }
  return Boolean(neighbor.freeToday);
}

export function computeNeighborSummaryFromAvailability(availability: NeighborAvailability): {
  nextTime: string;
  nextTimeIso: string;
  statusLabel: string;
  freeToday: boolean;
  openTimes: OpenTimeSlot[];
} {
  if (availability.mode === 'flexible') {
    const farIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    return {
      nextTime: 'Flexible, ask me',
      nextTimeIso: farIso,
      statusLabel: 'Flexible',
      freeToday: false,
      openTimes: [
        {
          slot: 'Flexible, ask me',
          duration: 'Ask me',
          recurrence: availability.recurrence,
        },
      ],
    };
  }
  const sortedSlots = [...availability.slots].sort(
    (a, b) => new Date(a.iso).getTime() - new Date(b.iso).getTime(),
  );
  const openTimes = buildOpenTimesFromAvailability({ ...availability, slots: sortedSlots });
  const primary = sortedSlots[0];
  if (!primary) {
    const fallbackIso = new Date().toISOString();
    return {
      nextTime: 'Flexible, ask me',
      nextTimeIso: fallbackIso,
      statusLabel: 'Available',
      freeToday: false,
      openTimes: [],
    };
  }
  const freeToday = sortedSlots.some((slot) => isSlotActiveOnDate(slot, availability.recurrence));
  const nextTime =
    sortedSlots.length > 1
      ? `${openTimes[0].slot} (+${sortedSlots.length - 1} more)`
      : openTimes[0].slot;
  const statusLabel = freeToday ? 'Free today' : computeStatusBadge(primary.iso);
  return {
    nextTime,
    nextTimeIso: primary.iso,
    statusLabel,
    freeToday,
    openTimes,
  };
}

export interface AvailabilityExpiryState {
  status: 'active' | 'expiring_soon' | 'expired';
  daysLeft?: number;
  message?: string;
}

export function getAvailabilityExpiryState(
  neighbor: {
    nextTimeIso?: string;
    openTimes?: OpenTimeSlot[];
    availability?: NeighborAvailability;
  },
  now = new Date(),
): AvailabilityExpiryState {
  if (
    neighbor.availability?.mode === 'flexible' ||
    neighbor.availability?.recurrence === 'weekly' ||
    neighbor.availability?.recurrence === 'biweekly'
  ) {
    return { status: 'active' };
  }

  const candidateIsos: number[] = [];
  for (const s of neighbor.availability?.slots ?? []) {
    const ts = new Date(s.iso).getTime();
    if (!Number.isNaN(ts)) candidateIsos.push(ts);
  }
  for (const ot of neighbor.openTimes ?? []) {
    if (ot.iso) {
      const ts = new Date(ot.iso).getTime();
      if (!Number.isNaN(ts)) candidateIsos.push(ts);
    }
  }
  if (neighbor.nextTimeIso) {
    const ts = new Date(neighbor.nextTimeIso).getTime();
    if (!Number.isNaN(ts)) candidateIsos.push(ts);
  }

  if (candidateIsos.length === 0) return { status: 'active' };
  const latestTs = Math.max(...candidateIsos);
  const diffMs = latestTs - now.getTime();
  if (diffMs < 0) {
    return {
      status: 'expired',
      daysLeft: 0,
      message: 'Your open times have passed. Refresh your hours so neighbors can invite you.',
    };
  }
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  if (diffMs <= threeDaysMs) {
    const daysLeft = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    return {
      status: 'expiring_soon',
      daysLeft,
      message: `Your availability wraps up in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}. Add next week's slots or switch to Weekly.`,
    };
  }
  return { status: 'active' };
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

export function toNairobiDateKey(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: DEFAULT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? String(date.getUTCFullYear());
    const m = parts.find((p) => p.type === 'month')?.value ?? String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = parts.find((p) => p.type === 'day')?.value ?? String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    const eat = new Date(date.getTime() + 3 * 60 * 60 * 1000);
    return `${eat.getUTCFullYear()}-${String(eat.getUTCMonth() + 1).padStart(2, '0')}-${String(eat.getUTCDate()).padStart(2, '0')}`;
  }
}

export function isSameNairobiDay(iso: string, refDate = new Date()): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return toNairobiDateKey(d) === toNairobiDateKey(refDate);
}

export function isTableEnded(
  table: {
    status?: string;
    scheduleIso?: string;
    endsAtIso?: string;
    ends_at?: string;
    durationMinutes?: number;
  },
  now = new Date(),
): boolean {
  const status = (table.status ?? '').toLowerCase();
  if (status === 'ended' || status === 'cancelled' || status === 'archived') {
    return true;
  }
  const endRaw = table.endsAtIso ?? table.ends_at;
  if (endRaw) {
    const endTs = new Date(endRaw).getTime();
    if (!Number.isNaN(endTs)) {
      return endTs <= now.getTime();
    }
  }
  if (!table.scheduleIso) {
    return false;
  }
  const startTs = new Date(table.scheduleIso).getTime();
  if (Number.isNaN(startTs)) return false;
  if (typeof table.durationMinutes === 'number' && table.durationMinutes > 0) {
    return startTs + table.durationMinutes * 60 * 1000 <= now.getTime();
  }
  // If no explicit ends_at is provided, treat a table whose starts_at is in the past as ended.
  return startTs <= now.getTime();
}

export function isTableUpcoming(
  table: {
    status?: string;
    scheduleIso?: string;
    endsAtIso?: string;
    ends_at?: string;
    durationMinutes?: number;
  },
  now = new Date(),
): boolean {
  if (isTableEnded(table, now)) return false;
  if (!table.scheduleIso) return false;
  const startTs = new Date(table.scheduleIso).getTime();
  if (Number.isNaN(startTs)) return false;
  const endRaw = table.endsAtIso ?? table.ends_at;
  if (endRaw) {
    const endTs = new Date(endRaw).getTime();
    if (!Number.isNaN(endTs)) return endTs > now.getTime();
  }
  return startTs > now.getTime();
}

/**
 * Returns true only when the table starts later today in Africa/Nairobi time
 * (starts_at > now() and same Africa/Nairobi calendar day) and is not ended/cancelled.
 */
export function isTableFreeTodayUpcoming(
  table: {
    status?: string;
    scheduleIso?: string;
    endsAtIso?: string;
    ends_at?: string;
  },
  now = new Date(),
): boolean {
  if (!table.scheduleIso) return false;
  const status = (table.status ?? '').toLowerCase();
  if (status === 'ended' || status === 'cancelled' || status === 'archived') return false;
  const startTs = new Date(table.scheduleIso).getTime();
  if (Number.isNaN(startTs)) return false;
  if (startTs <= now.getTime()) return false;
  return isSameNairobiDay(table.scheduleIso, now);
}

export function withFreshTableStatus<
  T extends { status?: string; scheduleIso?: string; endsAtIso?: string; ends_at?: string },
>(table: T, now = new Date()): T {
  if (table.status === 'cancelled' || table.status === 'archived') return table;
  if (isTableEnded(table, now) && table.scheduleIso) {
    return { ...table, status: 'ended' };
  }
  return table;
}


