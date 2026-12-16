import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SeatCategory, SeatStatus } from '../../types/venue';
import { demoInventory, seatById } from '../venue3d/seating/demoInventory';
import { concertById, type Concert } from './demoEvents';

export const holdDuration = 10 * 60 * 1000;

export interface DemoCustomer {
  name: string;
  email: string;
  phone: string;
}
export interface DemoLine {
  id: string;
  price: number;
  category: SeatCategory;
  ticketId?: string | null;
}
export interface DemoOrder {
  id: string;
  eventId: string;
  lines: DemoLine[];
  expiresAt: number;
  status: 'pending' | 'failed' | 'paid' | 'expired' | 'cancelled' | 'review';
  serverOffset?: number;
  event?: Pick<Concert, 'name' | 'poster' | 'date' | 'city' | 'venue'>;
  customer?: DemoCustomer;
}

interface BookingState {
  orders: Record<string, DemoOrder>;
  prices: Record<string, Partial<Record<SeatCategory, number>>>;
  statuses: Record<string, Record<string, SeatStatus>>;
  profile: DemoCustomer | null;
  createOrder: (
    eventId: string,
    ids: string[],
    now?: number,
  ) => DemoOrder | null;
  setCustomer: (id: string, customer: DemoCustomer) => boolean;
  pay: (id: string, result: 'paid' | 'failed', now?: number) => boolean;
  setPrice: (eventId: string, category: SeatCategory, value: number) => void;
  setStatus: (eventId: string, id: string, status: SeatStatus) => void;
  setProfile: (profile: DemoCustomer | null) => void;
}

export function orderState(order: DemoOrder, now = Date.now()) {
  return order.status === 'paid' ||
    order.status === 'cancelled' ||
    now + (order.serverOffset ?? 0) < order.expiresAt
    ? order.status
    : 'expired';
}

export function ticketOffer(
  state: Pick<BookingState, 'orders' | 'prices' | 'statuses'>,
  eventId: string,
  id: string,
  now = Date.now(),
) {
  const event = concertById.get(eventId);
  const seat = seatById.get(id);
  if (!event || !seat) return null;
  const status =
    state.statuses[eventId]?.[id] ?? demoInventory.get(id)?.status ?? 'BLOCKED';
  const associated = Object.values(state.orders).filter(
    (order) =>
      order.eventId === eventId && order.lines.some((line) => line.id === id),
  );
  const claimed = associated.some((order) => order.status === 'paid');
  const held = associated.some(
    (order) => orderState(order, now) !== 'expired' && order.status !== 'paid',
  );
  return {
    price:
      state.prices[eventId]?.[seat.category] ?? event.prices[seat.category],
    status: (claimed ? 'SOLD' : held ? 'HELD' : status) as SeatStatus,
  };
}

export function orderTotal(order: DemoOrder) {
  return order.lines.reduce((sum, line) => sum + line.price, 0);
}

export const useDemoBooking = create<BookingState>()(
  persist(
    (set, get) => ({
      orders: {},
      prices: {},
      statuses: {},
      profile: null,
      createOrder: (eventId, ids, now = Date.now()) => {
        if (
          concertById.get(eventId)?.status !== 'open' ||
          ids.length < 1 ||
          ids.length > 6 ||
          new Set(ids).size !== ids.length
        )
          return null;
        const lines: DemoLine[] = [];
        for (const id of ids) {
          const offer = ticketOffer(get(), eventId, id, now);
          const seat = seatById.get(id);
          if (!seat || offer?.status !== 'AVAILABLE') return null;
          lines.push({ id, category: seat.category, price: offer.price });
        }
        const order: DemoOrder = {
          id: crypto.randomUUID(),
          eventId,
          lines,
          expiresAt: now + holdDuration,
          status: 'pending',
        };
        set((state) => ({ orders: { ...state.orders, [order.id]: order } }));
        return order;
      },
      setCustomer: (id, customer) => {
        const order = get().orders[id];
        if (
          !order ||
          order.status === 'paid' ||
          orderState(order) === 'expired'
        )
          return false;
        set((state) => ({
          orders: { ...state.orders, [id]: { ...order, customer } },
        }));
        return true;
      },
      pay: (id, result, now = Date.now()) => {
        const order = get().orders[id];
        if (!order?.customer || orderState(order, now) === 'expired')
          return false;
        if (order.status === 'paid') return result === 'paid';
        set((state) => ({
          orders: { ...state.orders, [id]: { ...order, status: result } },
        }));
        return true;
      },
      setPrice: (eventId, category, value) => {
        if (
          concertById.has(eventId) &&
          Number.isSafeInteger(value) &&
          value > 0
        )
          set((state) => ({
            prices: {
              ...state.prices,
              [eventId]: { ...state.prices[eventId], [category]: value },
            },
          }));
      },
      setStatus: (eventId, id, status) => {
        if (concertById.has(eventId) && seatById.has(id))
          set((state) => ({
            statuses: {
              ...state.statuses,
              [eventId]: { ...state.statuses[eventId], [id]: status },
            },
          }));
      },
      setProfile: (profile) => set({ profile }),
    }),
    {
      name: 'stageview.demo-booking.v1',
      storage: createJSONStorage(() => window.sessionStorage),
    },
  ),
);

export const ticketId = (order: DemoOrder, index: number) =>
  order.lines[index]?.ticketId ?? `DEMO-${order.id}-${index + 1}`;

export function findTicket(orders: Record<string, DemoOrder>, id: string) {
  for (const order of Object.values(orders)) {
    if (order.status !== 'paid') continue;
    const line = order.lines.find((_, index) => ticketId(order, index) === id);
    if (line) return { order, line, id };
  }
  return null;
}
