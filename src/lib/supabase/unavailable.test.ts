import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchWithTimeout, isSupabaseUnavailable } from "./unavailable";

describe("isSupabaseUnavailable", () => {
  it("is true when Supabase can't be reached or is down", () => {
    expect(isSupabaseUnavailable({ name: "AuthRetryableFetchError", message: "fetch failed", status: 0 })).toBe(true);
    expect(isSupabaseUnavailable({ name: "AuthUnknownError", message: "Unexpected token 'p'" })).toBe(true);
    expect(isSupabaseUnavailable({ message: "project paused", status: 540 })).toBe(true);
    expect(isSupabaseUnavailable({ message: "TypeError: fetch failed" })).toBe(true);
    expect(isSupabaseUnavailable({ message: "The operation was aborted due to timeout" })).toBe(true);
  });

  it("is false for ordinary answers", () => {
    expect(isSupabaseUnavailable(null)).toBe(false);
    expect(isSupabaseUnavailable({ name: "AuthSessionMissingError", message: "Auth session missing!", status: 400 })).toBe(false);
    expect(isSupabaseUnavailable({ name: "AuthApiError", message: "Invalid login credentials", status: 400 })).toBe(false);
    expect(isSupabaseUnavailable({ message: "new row violates row-level security policy", code: "42501" })).toBe(false);
  });
});

describe("fetchWithTimeout", () => {
  // A server that accepts requests and never answers, like a stuck database.
  let server: Server;
  let url: string;
  beforeAll(async () => {
    server = createServer(() => {});
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  it("gives up on a request that never answers", async () => {
    const started = Date.now();
    await expect(fetchWithTimeout(200)(url)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
