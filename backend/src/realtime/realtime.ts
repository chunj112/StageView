import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { identifier, type Broadcast } from "../modules/booking/booking.js";
import type { Catalog } from "../modules/events/catalog.js";

const room = (eventId: string) => `event:${eventId}`;
export function realtime(
  server: HttpServer,
  origins: string[],
  catalog: Catalog,
) {
  const io = new Server(server, {
    cors: { origin: origins, credentials: true },
    maxHttpBufferSize: 4096,
    allowRequest: (request, done) =>
      done(
        null,
        !request.headers.origin || origins.includes(request.headers.origin),
      ),
  });
  io.on("connection", (socket) => {
    let subscribed: string | undefined;
    let last = 0;
    socket.on("event:subscribe", async (payload: unknown, ack?: unknown) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const validated = identifier.safeParse(payload);
      const now = Date.now();
      if (!validated.success || now - last < 220) {
        reply({ ok: false });
        return;
      }
      last = now;
      try {
        await catalog.event(validated.data);
        if (!socket.connected || last !== now) return;
        if (subscribed) await socket.leave(room(subscribed));
        subscribed = validated.data;
        await socket.join(room(subscribed));
        reply({ ok: true });
      } catch {
        reply({ ok: false });
      }
    });
  });
  const publish: Broadcast = (kind, changes) => {
    const groups = new Map<string, typeof changes>();
    for (const entry of changes) {
      const group = groups.get(entry.eventId) ?? [];
      group.push(entry);
      groups.set(entry.eventId, group);
    }
    for (const [eventId, seats] of groups)
      io.to(room(eventId)).emit(kind, { eventId, seats });
  };
  return { io, publish };
}
