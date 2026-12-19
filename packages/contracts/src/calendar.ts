/**
 * Aervox｜思隅 @aervox/contracts — 日历日（本地时区）的唯一实现。
 *
 * 这里的“今天”是**用户所在时区的日历日**，不是 UTC 日。此前主动智能把
 * `toISOString().slice(0, 10)` 当作 `localDate`，在 UTC+8 会让日历日在本地
 * 08:00 翻页：凌晨的作息与步数被记到前一天，同一天先后出现两条不同日期的
 * 复盘。日记域早已按本地日计算（`localDateToday`），两个域对“今天”给出不同
 * 答案本身就是缺陷。所有需要日历日标签或日界的地方只从这里取。
 *
 * 时区参数缺省时取进程本地时区：本产品是单机单用户，Worker、API 与桌面端跑在
 * 同一台设备上，与日记调度使用的口径一致。显式传入时区时，**所有计算都必须
 * 按该时区进行**——不能用 `new Date(y, m, d)` 构造（那是进程时区），否则同一天
 * 的边界会随时区参数与进程时区不一致而漂移；这一点由 CI 的 UTC runner 暴露过。
 */

import { dateLabel } from "@3yearsz/time";
import { dayBounds } from "@3yearsz/time/bounds";

function localZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function calendarDateLabel(now: Date = new Date(), timeZone = localZone()): string {
  return dateLabel(now, timeZone);
}

/** Local day as a half-open UTC interval compatible with stored ISO timestamps. */
export function calendarDayRange(
  now: Date = new Date(),
  timeZone = localZone(),
): { label: string; startIso: string; endIso: string } {
  const { start, end } = dayBounds(now, timeZone);
  return { label: dateLabel(now, timeZone), startIso: start.toISOString(), endIso: end.toISOString() };
}
