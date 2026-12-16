import { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { seatsByInstance } from '../venue3d/seating/venueLayout';
import { layoutVersion } from '../venue3d/assets/approvedLayout';
import {
  api,
  apiEnabled,
  displayApiError,
  type InventorySeat,
} from './bookingApi';

const seatIds = new Set(seatsByInstance.map(seat => seat.id));
const emptyRows = new Map<string, InventorySeat>();
interface Physical {
  id: string;
  sectionId: string;
  blockId: string;
  row: number;
  number: number;
  position: number[];
  eyeHeight: number;
  rotationY: number;
}
interface Layout {
  layoutVersion: string;
  seats: Physical[];
}
interface Snapshot {
  eventId: string;
  layoutVersion: string;
  seats: InventorySeat[];
}
interface Notice {
  eventId: string;
  seats: InventorySeat[];
}
const channels = [
  'seat:held',
  'seat:released',
  'seat:sold',
  'seat:blocked',
  'seat:updated',
];

export function mergeSeatVersions(
  before: ReadonlyMap<string, InventorySeat>,
  incoming: InventorySeat[],
) {
  const next = new Map(before);
  for (const seat of incoming)
    if ((next.get(seat.seatId)?.version ?? -1) < seat.version)
      next.set(seat.seatId, seat);
  return next;
}

export function matchesPhysicalLayout(layout: Layout) {
  if (
    layout.layoutVersion !== layoutVersion ||
    layout.seats.length !== seatsByInstance.length
  )
    return false;
  const byId = new Map(layout.seats.map((seat) => [seat.id, seat]));
  const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  return seatsByInstance.every((seat) => {
    const source = byId.get(seat.id);
    return (
      source &&
      source.sectionId === seat.sectionId &&
      source.blockId === seat.blockId &&
      source.row === seat.row &&
      source.number === seat.number &&
      source.position.length === 3 &&
      seat.position.every((value, i) => close(value, source.position[i])) &&
      close(seat.rotationY, source.rotationY) &&
      close(seat.eyeHeight, source.eyeHeight)
    );
  });
}

export function useLiveInventory(eventId: string) {
  const [inventory, setInventory] = useState({ eventId: '', rows: emptyRows });
  const [readyFor, setReadyFor] = useState('');
  const [error, setError] = useState('');
  const [nonce, setNonce] = useState(0);
  const syncKey = eventId + ':' + nonce;
  const refresh = useCallback(() => setNonce((value) => value + 1), []);
  useEffect(() => {
    if (!apiEnabled) return;
    let active = true;
    let revision = 0;
    let approved = false;
    let buffered = new Map<string, InventorySeat>();
    const request = async () => {
      const sequence = ++revision;
      try {
        const layout = await api<Layout>(`/events/${eventId}/layout`);
        if (!matchesPhysicalLayout(layout))
          throw new Error('Layout của máy chủ không khớp arena trên thiết bị này.');
        const data = await api<Snapshot>(`/events/${eventId}/seats`);
        if (
          data.layoutVersion !== layoutVersion ||
          data.eventId !== eventId ||
          data.seats.length !== seatsByInstance.length ||
          new Set(data.seats.map(seat => seat.seatId)).size !== seatIds.size ||
          new Set(data.seats.map(seat => seat.eventSeatId)).size !== seatIds.size ||
          data.seats.some(seat => !seatIds.has(seat.seatId) || !seat.eventSeatId)
        )
          throw new Error('Bản tồn kho không khớp sơ đồ.');
        if (!active || sequence !== revision) return;
        approved = true;
        update([...data.seats, ...buffered.values()]);
        buffered.clear();
        setError('');
        setReadyFor(syncKey);
      } catch (e) {
        if (!active || sequence !== revision) return;
        approved = false;
        setReadyFor('');
        setError(
          e instanceof Error && /^(Layout|Bản tồn kho)/.test(e.message)
            ? e.message
            : displayApiError(e),
        );
      }
    };
    void request();
    const socket = io({ autoConnect: false });
    socket.on('connect', () => {
      socket.timeout(4500).emit('event:subscribe', eventId, () => {
        if (active) void request();
      });
    });
    function update(seats: InventorySeat[]) {
      setInventory(current => ({
        eventId,
        rows: mergeSeatVersions(current.eventId === eventId ? current.rows : emptyRows, seats),
      }));
    }
    const apply = (data: Notice) => {
      if (data.eventId !== eventId) return;
      const incoming = data.seats.filter(seat => seatIds.has(seat.seatId));
      if (approved) update(incoming);
      else buffered = mergeSeatVersions(buffered, incoming);
    };
    channels.forEach((channel) => socket.on(channel, apply));
    socket.connect();
    return () => {
      active = false;
      socket.disconnect();
      socket.removeAllListeners();
    };
  }, [eventId, syncKey]);
  return { rows: inventory.eventId === eventId ? inventory.rows : emptyRows,
    ready: !apiEnabled || readyFor === syncKey, error, refresh };
}
