import { beforeEach, describe, expect, it } from 'vitest';
import { demoInventory } from '../venue3d/seating/demoInventory';
import {
  findTicket,
  holdDuration,
  orderState,
  orderTotal,
  ticketId,
  ticketOffer,
  useDemoBooking,
} from './demoBooking';

const ids = Array.from(demoInventory)
  .filter(([, offer]) => offer.status === 'AVAILABLE')
  .map(([id]) => id);
const demo = {
  name: 'Khách mẫu',
  email: 'guest@example.test',
  phone: '0900000000',
};
const event = 'midnight-frequencies';
const store = useDemoBooking.getState;

beforeEach(() =>
  useDemoBooking.setState({
    orders: {},
    prices: {},
    statuses: {},
    profile: null,
  }),
);

describe('demo checkout', () => {
  it('validates capacity, unique available seats and sale status', () => {
    expect(store().createOrder(event, [])).toBeNull();
    expect(store().createOrder(event, ids.slice(0, 7))).toBeNull();
    expect(store().createOrder(event, [ids[0], ids[0]])).toBeNull();
    expect(store().createOrder('afterglow-live', [ids[0]])).toBeNull();
    const order = store().createOrder(event, ids.slice(0, 6));
    expect(order?.lines).toHaveLength(6);
    expect(store().createOrder(event, [ids[0]])).toBeNull();
    expect(store().createOrder('neon-sessions', [ids[0]])).toBeTruthy();
  });

  it('expires demo holds and allows the same seat in a new order', () => {
    const now = Date.now();
    const order = store().createOrder(event, [ids[0]], now)!;
    expect(orderState(order, now + holdDuration - 1)).toBe('pending');
    expect(ticketOffer(store(), event, ids[0], now)?.status).toBe('HELD');
    expect(orderState(order, now + holdDuration)).toBe('expired');
    expect(
      ticketOffer(store(), event, ids[0], now + holdDuration)?.status,
    ).toBe('AVAILABLE');
    expect(
      store().createOrder(event, [ids[0]], now + holdDuration),
    ).toBeTruthy();
    expect(store().pay(order.id, 'paid', now + holdDuration)).toBe(false);
  });

  it('keeps the original quoted price and only exposes tickets after demo success', () => {
    const order = store().createOrder(event, [ids[0]])!;
    const ticket = ticketId(order, 0);
    const amount = orderTotal(order);
    store().setPrice(event, order.lines[0].category, amount + 200000);
    expect(orderTotal(store().orders[order.id])).toBe(amount);
    expect(store().pay(order.id, 'paid')).toBe(false);
    expect(store().setCustomer(order.id, demo)).toBe(true);
    expect(store().pay(order.id, 'failed')).toBe(true);
    expect(findTicket(store().orders, ticket)).toBeNull();
    expect(store().pay(order.id, 'paid')).toBe(true);
    expect(store().pay(order.id, 'paid')).toBe(true);
    expect(findTicket(store().orders, ticket)?.line.id).toBe(ids[0]);
    expect(ticketOffer(store(), event, ids[0])?.status).toBe('SOLD');
  });

  it('applies demo admin updates without mutating the physical seat', () => {
    store().setStatus(event, ids[0], 'BLOCKED');
    expect(ticketOffer(store(), event, ids[0])?.status).toBe('BLOCKED');
    expect(demoInventory.get(ids[0])?.status).toBe('AVAILABLE');
  });
});
