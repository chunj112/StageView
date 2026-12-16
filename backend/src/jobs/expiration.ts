import type { BookingService } from "../modules/booking/booking.js";
export function startExpiration(booking: BookingService, interval: number) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await booking.expire();
    } catch {
      console.error(
        "StageView expiration scan failed; next scheduled pass will retry.",
      );
    } finally {
      running = false;
    }
  }, interval);
  timer.unref();
  return () => clearInterval(timer);
}
