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

const DAY_MS = 24 * 60 * 60 * 1000;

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
 * 某个瞬间在目标时区的 UTC 偏移（毫秒，东正西负）。
 *
 * 用 `Intl` 的 parts 反算，避免依赖 `Date.prototype.getTimezoneOffset()`（那只有
 * 进程本地时区）。对截断到整分钟的时刻做一次迭代即可收敛，DST 亦然。
 */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
  // 整秒对齐，消除毫秒误差；结果即该时刻相对 UTC 的偏移。
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** 把“目标时区的墙钟时间”换算为 UTC 瞬间。 */
function zonedWallClockToUtc(
  year: number, month: number, day: number, timeZone: string,
): Date {
  // 以 UTC 解释同一组墙钟数字作为初值，再用实际偏移修正；两次迭代足以覆盖 DST 跳变。
  let instant = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  for (let attempt = 0; attempt < 3; attempt++) {
    const offset = zoneOffsetMs(new Date(instant), timeZone);
    const corrected = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - offset;
    if (corrected === instant) break;
    instant = corrected;
  }
  return new Date(instant);
}

/**
 * 指定日历日的边界：目标时区的零点到次日零点，按 UTC ISO 返回。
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
  if (timeZone === undefined) {
    // 进程本地时区：`new Date(y, m, d)` 正是本地零点，直接换算最省事。
    const start = new Date(year, month - 1, day, 0, 0, 0, 0);
    const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
    return { label, startIso: start.toISOString(), endIso: end.toISOString() };
  }
  const start = zonedWallClockToUtc(year, month, day, timeZone);
  const next = new Date(Date.UTC(year, month - 1, day) + DAY_MS);
  const end = zonedWallClockToUtc(
    next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone,
  );
  return { label, startIso: start.toISOString(), endIso: end.toISOString() };
}
