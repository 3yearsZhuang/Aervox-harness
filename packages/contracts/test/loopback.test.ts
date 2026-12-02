import { describe, expect, it } from "vitest";
import { isLiteralLoopbackUrl, isLoopbackHostname } from "../src/loopback.js";

// ADR-035 converged two loopback predicates; a third had grown back in the
// desktop main process that disagreed on `localhost`, which silently disabled
// the whole proactive profile for anyone writing AERVOX_API_URL=http://localhost.
// These tests pin both layers and the disagreement that used to exist.

describe("isLoopbackHostname", () => {
  it("accepts every documented loopback spelling", () => {
    for (const host of ["localhost", "LOCALHOST", "ip6-localhost", "127.0.0.1", "127.1.2.3", "[::1]", "::1"]) {
      expect(isLoopbackHostname(host), host).toBe(true);
    }
  });

  it("rejects names and addresses that are not loopback", () => {
    for (const host of ["example.com", "localhost.example.com", "192.168.1.10", "10.0.0.1", "::2", "0.0.0.0", "128.0.0.1", ""]) {
      expect(isLoopbackHostname(host), host).toBe(false);
    }
  });

  it("does not treat 127-like prefixes as loopback without the dotted quad", () => {
    expect(isLoopbackHostname("127.0.0.1.example.com")).toBe(false);
    expect(isLoopbackHostname("127.999.1.1")).toBe(false);
  });
});

describe("isLiteralLoopbackUrl", () => {
  it("accepts localhost, which the former desktop predicate rejected", () => {
    expect(isLiteralLoopbackUrl("http://localhost:3000")).toBe(true);
    expect(isLiteralLoopbackUrl("http://127.0.0.1:3000")).toBe(true);
    expect(isLiteralLoopbackUrl("http://[::1]:3000")).toBe(true);
  });

  it("still requires an http(s) scheme", () => {
    expect(isLiteralLoopbackUrl("file://127.0.0.1/etc/passwd")).toBe(false);
    expect(isLiteralLoopbackUrl("ftp://localhost/model")).toBe(false);
  });

  it("rejects remote hosts and URLs carrying credentials", () => {
    expect(isLiteralLoopbackUrl("https://api.example.com/v1")).toBe(false);
    expect(isLiteralLoopbackUrl("http://192.168.1.100:11434/v1")).toBe(false);
    expect(isLiteralLoopbackUrl("http://user:pass@127.0.0.1:3000")).toBe(false);
    expect(isLiteralLoopbackUrl("not-a-url")).toBe(false);
  });

  it("agrees with the hostname layer on the same host", () => {
    // The old disagreement: URL-level said false for localhost while hostname-level said true.
    const url = new URL("http://localhost:3000");
    expect(isLiteralLoopbackUrl(url.href)).toBe(isLoopbackHostname(url.hostname));
  });
});
