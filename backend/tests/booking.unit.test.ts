import { describe, expect, it } from "vitest";
import { environment } from "../src/config/environment.js";
import { fingerprint, holdInput } from "../src/modules/booking/booking.js";
import { createEvent } from "../src/modules/admin/admin.js";

describe("Phase 06 contracts", () => {
  it("rejects unknown, duplicate and over-limit seats and prices from clients", () => {
    expect(
      holdInput.safeParse({ eventId: "e", eventSeatIds: ["e:s", "e:s"] })
        .success,
    ).toBe(false);
    expect(
      holdInput.safeParse({
        eventId: "e",
        eventSeatIds: Array.from({ length: 7 }, (_, i) => "e:s" + i),
      }).success,
    ).toBe(false);
    expect(
      holdInput.safeParse({ eventId: "e", eventSeatIds: ["e:s"], price: 1 })
        .success,
    ).toBe(false);
    expect(
      holdInput.safeParse({ eventId: "e", eventSeatIds: ["e:s"] }).success,
    ).toBe(true);
  });
  it("makes retries independent of seat ordering and scoped to an event", () => {
    expect(fingerprint("event", ["event:a", "event:b"])).toBe(
      fingerprint("event", ["event:b", "event:a"]),
    );
    expect(fingerprint("event", ["event:a"])).not.toBe(
      fingerprint("other", ["event:a"]),
    );
  });
  it("rejects invalid windows and nonlocal connection targets before startup", () => {
    expect(() => environment({ STAGEVIEW_SQL_DATABASE: "master" })).toThrow();
    expect(() =>
      environment({
        STAGEVIEW_SQL_DATABASE: "STAGEVIEW_DB_PHASE06_TEST",
        STAGEVIEW_ORIGINS: "https://unrelated.example",
      }),
    ).toThrow();
    expect(
      createEvent.safeParse({
        id: "demo",
        date: "2027-01-01T00:00:00Z",
        endAt: "2026-01-01T00:00:00Z",
      }).success,
    ).toBe(false);
  });
});
