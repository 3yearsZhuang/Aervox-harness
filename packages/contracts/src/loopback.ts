/**
 * Aervox｜思隅 @aervox/contracts — 本机回环判定的唯一实现（ADR-035）。
 *
 * 仓库里曾有第三份实现，结论与前两份都不同：桌面主进程 `isLoopbackApi()`
 * 只认 `127.0.0.1`/`::1`，于是 `AERVOX_API_URL=http://localhost:3000` 被判成
 * "不是回环"，整个主动画像被抛错禁用；而 API 侧的 `isLoopbackHostname()` 认为
 * 同一个监听地址是安全的。同一地址、两种答案，是本文件存在的理由。
 *
 * 两个层次必须分开，因为它们回答不同问题：
 * - {@link isLoopbackHostname} 回答"这个主机名是否指向本机"，用于监听地址、
 *   Host 头与已解析 URL 的 hostname；接受 `localhost`、任意 `127.0.0.0/8`
 *   与 `::1`（含 `ip6-localhost` 别名）。
 * - {@link isLiteralLoopbackUrl} 回答"这个 URL 字面是否只指向本机"，用于模型
 *   端点等出网判定；额外要求协议是 http(s)，因此拒绝 `file://127.0.0.1/...`。
 *
 * 两者都不发起 DNS 解析：字面 `localhost` 命中，而解析后才落到 127.0.0.1 的
 * 域名不会被判为本机——这是有意的 fail-closed 语义。
 */

const IPV4_LOOPBACK = /^127\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

/** 主机名（不含端口、已去掉 IPv6 方括号）是否指向本机回环地址。 */
export function isLoopbackHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "ip6-localhost" || host === "::1") return true;
  // 只接受合法点分十进制；`127.999.1.1` 或 `127.0.0.1.example.com` 不是回环地址。
  return IPV4_LOOPBACK.test(host);
}

/** URL 字面是否只指向本机且使用 http(s)；不接受凭据、也不做 DNS 解析。 */
export function isLiteralLoopbackUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    return isLoopbackHostname(parsed.hostname);
  } catch {
    return false;
  }
}
