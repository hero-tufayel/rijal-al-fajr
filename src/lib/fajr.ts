import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";

export interface FajrWindowInfo {
  fajrTime: Date;
  sunriseTime: Date;
  windowOpenTime: Date;
  windowCloseTime: Date;
  isOpenNaturally: boolean;
  isOpenEffective: boolean;
  overrideActive: boolean;
  status: "BEFORE_WINDOW" | "OPEN" | "AFTER_SUNRISE";
  minutesUntilOpen: number;
  minutesUntilClose: number;
}

export function getTodayDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateStr(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getTodayDateStr(dt);
}

export function getDateOffsetStr(daysOffset: number, baseDate: Date = new Date()): string {
  const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  dt.setDate(dt.getDate() + daysOffset);
  return getTodayDateStr(dt);
}

/**
 * Computes Fajr and Sunrise times for a mosque's coordinates using `adhan`.
 * Check-in window opens `windowMinutesBeforeFajr` (default 20 min) before Fajr Adhan
 * and closes strictly at Sunrise.
 */
export function getMosqueFajrWindow(
  lat: number,
  lng: number,
  now: Date = new Date(),
  windowMinutesBeforeFajr: number = 20,
  overrideActive: boolean = false
): FajrWindowInfo {
  const coordinates = new Coordinates(lat, lng);
  const params = CalculationMethod.Karachi();
  const prayerTimes = new PrayerTimes(coordinates, now, params);

  const fajrTime = prayerTimes.fajr;
  const sunriseTime = prayerTimes.sunrise;
  const windowOpenTime = new Date(fajrTime.getTime() - windowMinutesBeforeFajr * 60 * 1000);
  const windowCloseTime = sunriseTime;

  const nowMs = now.getTime();
  const openMs = windowOpenTime.getTime();
  const closeMs = windowCloseTime.getTime();

  let status: FajrWindowInfo["status"];
  if (nowMs < openMs) {
    status = "BEFORE_WINDOW";
  } else if (nowMs <= closeMs) {
    status = "OPEN";
  } else {
    status = "AFTER_SUNRISE";
  }

  const isOpenNaturally = status === "OPEN";
  const isOpenEffective = isOpenNaturally || overrideActive;

  let minutesUntilOpen = 0;
  if (status === "BEFORE_WINDOW") {
    minutesUntilOpen = Math.max(1, Math.ceil((openMs - nowMs) / 60000));
  } else if (status === "AFTER_SUNRISE") {
    // Calculate tomorrow's Fajr window open
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const tomorrowTimes = new PrayerTimes(coordinates, tomorrow, params);
    const tomorrowOpenMs =
      tomorrowTimes.fajr.getTime() - windowMinutesBeforeFajr * 60 * 1000;
    minutesUntilOpen = Math.max(1, Math.ceil((tomorrowOpenMs - nowMs) / 60000));
  }

  const minutesUntilClose = isOpenNaturally
    ? Math.max(0, Math.ceil((closeMs - nowMs) / 60000))
    : 0;

  return {
    fajrTime,
    sunriseTime,
    windowOpenTime,
    windowCloseTime,
    isOpenNaturally,
    isOpenEffective,
    overrideActive,
    status,
    minutesUntilOpen,
    minutesUntilClose,
  };
}

export function formatTimeShort(date: Date, locale: "bn" | "en" = "en"): string {
  return date.toLocaleTimeString(locale === "bn" ? "bn-BD" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatMinutesAsHours(totalMinutes: number, lang: "bn" | "en"): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (lang === "bn") {
    return h > 0 ? `${h} ঘণ্টা ${m} মি.` : `${m} মি.`;
  }
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
