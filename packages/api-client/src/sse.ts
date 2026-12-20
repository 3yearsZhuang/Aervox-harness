import { parseSseBlock } from '@3yearsz/stream';

/** Retain the existing host API for desktop and web consumers. */
export function parseSseData(block: string): string {
  return parseSseBlock(block).data ?? '';
}

/**
 * 解析一个 SSE 事件块为 JSON 值。
 *
 * 无数据字段或数据不是合法 JSON 时返回 `undefined`；调用方需要区分「心跳」
 * 与「畸形帧」时，先用 `parseSseData` 判断是否为空串。
 */
export function parseSseJson(block: string): unknown {
  const data = parseSseData(block);
  if (data.length === 0) return undefined;
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}
