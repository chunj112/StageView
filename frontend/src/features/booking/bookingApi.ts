import { create } from 'zustand';
import type { SeatCategory, SeatStatus } from '../../types/venue';
import { concerts, type Concert } from './demoEvents';
import {
  useDemoBooking,
  type DemoCustomer,
  type DemoOrder,
} from './demoBooking';

export const apiEnabled =
  import.meta.env.MODE !== 'test' &&
  import.meta.env.VITE_STAGEVIEW_MODE !== 'mock';
export interface ApiUser extends DemoCustomer {
  id: string;
  role: 'CUSTOMER' | 'ADMIN' | 'CHECKIN_STAFF';
}
export interface InventorySeat {
  eventId: string;
  eventSeatId: string;
  seatId: string;
  status: SeatStatus;
  price: number;
  version: number;
}
interface ApiOrder {
  id: string;
  eventId: string;
  expiresAt: string;
  serverNow: string;
  status: string;
  paymentFailed: boolean;
  customer: DemoCustomer | null;
  lines: DemoOrder['lines'];
  event?: DemoOrder['event'];
}

const messages: Record<string, string> = {
  AUTH_REQUIRED: 'Đăng nhập bằng tài khoản test để tiếp tục.',
  BAD_CREDENTIALS: 'Email hoặc mật khẩu test chưa đúng.',
  EMAIL_EXISTS: 'Email test này đã được đăng ký.',
  INVALID_INPUT:
    'Kiểm tra thông tin nhập. Sử dụng email giả lập có đuôi .test.',
  NOT_FOUND: 'Không tìm thấy dữ liệu hoặc bạn không có quyền xem.',
  FORBIDDEN: 'Tài khoản không có quyền quản trị.',
  SALES_CLOSED: 'Concert đã đóng đặt chỗ.',
  SEAT_CONFLICT: 'Có ghế đã được người khác giữ. Danh sách đang đồng bộ lại.',
  IDEMPOTENCY_MISMATCH: 'Yêu cầu thử lại không trùng với yêu cầu ban đầu.',
  BOOKING_BUSY: 'Hệ thống đang bận. Vui lòng thử lại.',
  ORDER_STATE: 'Đơn đã hết hạn hoặc không còn ở trạng thái cho phép.',
  INVALID_SEAT_TRANSITION:
    'Chỉ có thể khóa hoặc mở lại ghế chưa giữ và chưa bán.',
};
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(
      messages[code] ?? 'Không thể kết nối API StageView. Vui lòng thử lại.',
    );
  }
}
export const displayApiError = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Không thể kết nối API StageView. Vui lòng thử lại.';

export async function api<T>(
  path: string,
  options: RequestInit = {},
  key?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      credentials: 'same-origin',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK');
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    throw new ApiError(response.status, payload?.error?.code ?? 'NETWORK');
  }
  if (response.status === 204) return undefined as T;
  if (!response.headers.get('content-type')?.includes('json'))
    throw new ApiError(503, 'NETWORK');
  return response.json() as Promise<T>;
}
export function body(method: string, value?: unknown): RequestInit {
  return {
    method,
    ...(value === undefined ? {} : { body: JSON.stringify(value) }),
  };
}

interface CatalogState {
  events: Concert[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  refresh: () => Promise<void>;
}
export const useCatalog = create<CatalogState>((set, get) => ({
  events: apiEnabled ? [] : concerts,
  status: apiEnabled ? 'idle' : 'ready',
  refresh: async () => {
    if (!apiEnabled || get().status === 'loading') return;
    set({ status: 'loading' });
    try {
      set({ events: await api<Concert[]>('/events'), status: 'ready' });
    } catch {
      set({ status: 'error' });
    }
  },
}));

function present(order: ApiOrder): DemoOrder {
  const status: DemoOrder['status'] =
    order.status === 'PAID'
      ? 'paid'
      : order.status === 'EXPIRED'
        ? 'expired'
        : order.status === 'CANCELLED'
          ? 'cancelled'
          : order.status === 'PAYMENT_REVIEW'
            ? 'review'
            : order.paymentFailed
              ? 'failed'
              : 'pending';
  return {
    id: order.id,
    eventId: order.eventId,
    expiresAt: Date.parse(order.expiresAt),
    serverOffset: Date.parse(order.serverNow) - Date.now(),
    customer: order.customer ?? undefined,
    lines: order.lines,
    status,
    event: order.event,
  };
}

interface CommerceState {
  orders: Record<string, DemoOrder>;
  prices: Record<string, Partial<Record<SeatCategory, number>>>;
  statuses: Record<string, Record<string, SeatStatus>>;
  profile: DemoCustomer | null;
  user: ApiUser | null;
  session: 'idle' | 'loading' | 'ready' | 'error';
  hydrate: () => Promise<void>;
  getOrder: (id: string) => Promise<void>;
  authenticate: (
    input: DemoCustomer,
    password: string,
    register: boolean,
  ) => Promise<void>;
  logout: () => Promise<void>;
  createOrder: (
    eventId: string,
    ids: string[],
    key?: string,
  ) => Promise<DemoOrder | null>;
  setCustomer: (id: string, customer: DemoCustomer) => Promise<boolean>;
  pay: (
    id: string,
    result: 'paid' | 'failed',
    key?: string,
  ) => Promise<boolean>;
  cancel: (id: string) => Promise<void>;
  setProfile: (profile: DemoCustomer | null) => Promise<void>;
  setPrice: (eventId: string, category: SeatCategory, value: number) => void;
  setStatus: (eventId: string, id: string, status: SeatStatus) => void;
}

const mockSnapshot = () => {
  const { orders, prices, statuses, profile } = useDemoBooking.getState();
  return { orders, prices, statuses, profile };
};

export const useCommerce = create<CommerceState>((set, get) => {
  const cache = (order: ApiOrder) => {
    const entry = present(order);
    set((state) => ({ orders: { ...state.orders, [entry.id]: entry } }));
    return entry;
  };
  if (!apiEnabled) useDemoBooking.subscribe(() => set(mockSnapshot()));
  return {
    ...(apiEnabled
      ? { orders: {}, prices: {}, statuses: {}, profile: null }
      : mockSnapshot()),
    user: null,
    session: apiEnabled ? 'idle' : 'ready',
    hydrate: async () => {
      if (!apiEnabled || get().session === 'loading') return;
      set({ session: 'loading' });
      try {
        const user = await api<ApiUser>('/auth/me');
        set({ user, profile: user, session: 'ready' });
        const orders = await api<ApiOrder[]>('/orders/me');
        set({
          orders: Object.fromEntries(
            orders.map((order) => [order.id, present(order)]),
          ),
        });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401)
          set({ user: null, profile: null, orders: {}, session: 'ready' });
        else set({ session: 'error' });
      }
    },
    getOrder: async (id) => {
      if (apiEnabled)
        cache(await api<ApiOrder>('/orders/' + encodeURIComponent(id)));
    },
    authenticate: async (input, password, register) => {
      if (!apiEnabled) {
        useDemoBooking.getState().setProfile(input);
        return;
      }
      const user = await api<ApiUser>(
        register ? '/auth/register' : '/auth/login',
        body(
          'POST',
          register ? { ...input, password } : { email: input.email, password },
        ),
      );
      set({ user, profile: user, session: 'ready', orders: {} });
      const list = await api<ApiOrder[]>('/orders/me');
      set({
        orders: Object.fromEntries(
          list.map((order) => [order.id, present(order)]),
        ),
      });
    },
    logout: async () => {
      if (!apiEnabled) {
        useDemoBooking.getState().setProfile(null);
        return;
      }
      await api('/auth/logout', body('POST'));
      set({ user: null, profile: null, orders: {}, session: 'ready' });
    },
    createOrder: async (eventId, ids, key) => {
      if (!apiEnabled)
        return useDemoBooking.getState().createOrder(eventId, ids);
      return cache(
        await api<ApiOrder>(
          '/holds',
          body('POST', { eventId, eventSeatIds: ids }),
          key,
        ),
      );
    },
    setCustomer: async (id, customer) => {
      if (!apiEnabled)
        return useDemoBooking.getState().setCustomer(id, customer);
      cache(
        await api<ApiOrder>(
          '/orders/' + id + '/contact',
          body('PATCH', customer),
        ),
      );
      return true;
    },
    pay: async (id, result, key) => {
      if (!apiEnabled) return useDemoBooking.getState().pay(id, result);
      cache(
        await api<ApiOrder>(
          '/orders/' + id + '/payments/demo',
          body('POST', { result: result === 'paid' ? 'SUCCEEDED' : 'FAILED' }),
          key,
        ),
      );
      return true;
    },
    cancel: async (id) => {
      if (apiEnabled)
        cache(await api<ApiOrder>('/orders/' + id + '/cancel', body('POST')));
    },
    setProfile: async (profile) => {
      if (!apiEnabled) {
        useDemoBooking.getState().setProfile(profile);
        return;
      }
      if (!profile) return get().logout();
      const user = await api<ApiUser>('/auth/me', body('PATCH', profile));
      set({ user, profile: user });
    },
    setPrice: (...args) => {
      if (!apiEnabled) useDemoBooking.getState().setPrice(...args);
    },
    setStatus: (...args) => {
      if (!apiEnabled) useDemoBooking.getState().setStatus(...args);
    },
  };
});

export function eventFor(order: DemoOrder) {
  return (
    order.event ??
    useCatalog.getState().events.find((event) => event.id === order.eventId) ??
    concerts.find((event) => event.id === order.eventId)
  );
}

export function safeNext(search: string) {
  const next = new URLSearchParams(search).get('next');
  return next && /^\/events\/[a-z0-9-]+\/booking$/.test(next)
    ? next
    : '/profile';
}
