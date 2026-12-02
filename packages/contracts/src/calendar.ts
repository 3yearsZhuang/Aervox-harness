/**
 * Aervox｜思隅 @aervox/contracts — 日历日（本地时区）的唯一实现。
 *
 * 这里的“今天”是**用户所在时区的日历日**，不是 UTC 日。此前主动智能把
 * `toISOString().slice(0, 10)` 当作 `localDate`，在 UTC+8 会让日历日在本地
 * 08:00 翻页：凌晨的作息与步数被记到前一天，同一天先后出现两条不同日期的
 * 复盘。日记域早已按本地日计算（`localDateToday`），两个域对“今天”给出不同
 * 答案本身就是缺陷。所有需要日历日标签或日界的地方只从这里取。
 *
 * 时区取进程本地时区：本产品是单机单用户，Worker、API 与桌面端跑在同一台
 * 设备上，与日记调度使用的口径一致。需要显式时区时由调用方传入。
 */

/** 日历日标签 `YYYY-MM-DD`。en-CA 的日期格式恰好是 ISO 顺序，避免手工拼装。 */
export function calendarDateLabel(now: Date = new Date(), timeZone?: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    ...(timeZone === undefined ? {} : { timeZone }),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * 指定日历日的边界：本地零点到次日本地零点，按 UTC ISO 返回。
 *
 * 返回值用于与 `toISOString()` 存储的时间戳做字符串/时间比较。不得用
 * 「`${label}T00:00:00.000Z`」近似：那是 UTC 零点，在东半球等于本地 08:00。
 */
export function calendarDayRange(
  now: Date = new Date(),
  timeZone?: string,
): { label: string; startIso: string; endIso: string } {
  const label = calendarDateLabel(now, timeZone);
  const [year, month, day] = label.split("-").map(Number) as [number, number, number];
  // 本地零点与次日本地零点：用本地时间构造，再各自转成 UTC ISO。
  const start = new Date(year, month - 1, day, 0, 0, 0, 0);
  const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
  return { label, startIso: start.toISOString(), endIso: end.toISOString() };
}
