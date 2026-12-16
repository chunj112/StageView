import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  LoadingState,
  PriceDisplay,
  SeatStatus,
  Select,
  Toast,
} from '../components/BookingUi';
import {
  api,
  body,
  displayApiError,
  useCatalog,
  type InventorySeat,
} from '../features/booking/bookingApi';
import {
  categoryLabel,
  shortDate,
  type Concert,
} from '../features/booking/demoEvents';
import type { SeatCategory } from '../types/venue';

type EventStatus = 'OPEN' | 'UPCOMING' | 'CLOSED' | 'ARCHIVED';
type EventRow = Concert & {
  layoutId: string;
  layoutVersion: string;
  storedStatus: EventStatus;
  endAt: string;
  salesStartAt: string;
  salesEndAt: string;
};
interface Venue {
  id: string;
  name: string;
  address: string;
  description: string;
  archived: boolean;
}
interface Layout {
  id: string;
  version: string;
  status: string;
  venueId: string;
}
interface OrderRow {
  id: string;
  eventId: string;
  orderCode: string;
  status: string;
  total: number;
  seatCount: number;
  createdAt: string;
}
interface Stats {
  orders: number;
  paid: number;
  revenue: number;
  tickets: number;
}
interface AdminData {
  events: EventRow[];
  venues: Venue[];
  layouts: Layout[];
  orders: OrderRow[];
  stats: Stats;
}
const sections = [
  'Tổng quan',
  'Concert',
  'Địa điểm',
  'Giá và ghế',
  'Đơn đặt vé',
] as const;
const tiers = Object.keys(categoryLabel) as SeatCategory[];
const statuses: Record<EventStatus, string> = {
  OPEN: 'Mở đặt chỗ',
  UPCOMING: 'Sắp diễn ra',
  CLOSED: 'Đóng bán',
  ARCHIVED: 'Đã lưu trữ',
};
const ordersLabel: Record<string, string> = {
  PENDING_PAYMENT: 'Chờ thanh toán',
  PAID: 'Đã thanh toán test',
  EXPIRED: 'Hết hạn',
  CANCELLED: 'Đã hủy',
  PAYMENT_REVIEW: 'Đang kiểm tra',
};
const asText = (form: FormData, key: string) => String(form.get(key) ?? '');
const nowPlus = (days: number) =>
  new Date(Date.now() + days * 86400000).toISOString();

export function LiveAdminPage({
  paymentTools = false,
}: {
  paymentTools?: boolean;
}) {
  const [tab, setTab] = useState<(typeof sections)[number]>('Tổng quan');
  const [data, setData] = useState<AdminData>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const [events, venues, layouts, orders, stats] = await Promise.all([
      api<EventRow[]>('/admin/events'),
      api<Venue[]>('/admin/venues'),
      api<Layout[]>('/admin/layouts'),
      api<OrderRow[]>('/admin/orders'),
      api<Stats>('/admin/stats'),
    ]);
    setData({ events, venues, layouts, orders, stats });
    setError('');
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((reason) => setError(displayApiError(reason)));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(path: string, method: string, value: unknown) {
    setBusy(true);
    setNotice('');
    try {
      await api(path, body(method, value));
      setNotice('Đã lưu dữ liệu test.');
      await Promise.all([load(), useCatalog.getState().refresh()]);
    } catch (reason) {
      setNotice(displayApiError(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" className="sv-wrap sv-page">
      <Badge tone="purple">SQL Server · Môi trường test</Badge>
      <h1>Quản trị StageView</h1>
      {paymentTools && (
        <p>
          <a href="/admin/payments">Thanh toán và vé demo</a> ·{' '}
          <a href="/check-in">Check-in</a>
        </p>
      )}
      <div className="sv-admin-tabs">
        {sections.map((name) => (
          <Button
            key={name}
            className="sv-quiet"
            aria-pressed={tab === name}
            onClick={() => {
              setTab(name);
              setNotice('');
            }}
          >
            {name}
          </Button>
        ))}
      </div>
      {error && (
        <ErrorState title={error}>
          <Button
            onClick={() =>
              void load().catch((reason) => setError(displayApiError(reason)))
            }
          >
            Thử lại
          </Button>
        </ErrorState>
      )}
      {!data && !error && <LoadingState />}
      {data && tab === 'Tổng quan' && (
        <div className="sv-event-grid">
          <Card>
            <h2>Đơn test</h2>
            <p className="sv-metric">{data.stats.orders}</p>
            <p>{data.stats.paid} đơn đã thanh toán test</p>
          </Card>
          <Card>
            <h2>Vé đã phát hành test</h2>
            <p className="sv-metric">{data.stats.tickets}</p>
          </Card>
          <Card>
            <h2>Doanh thu mô phỏng từ đơn đã trả</h2>
            <p className="sv-metric">
              <PriceDisplay amount={data.stats.revenue} />
            </p>
          </Card>
        </div>
      )}
      {data && tab === 'Concert' && (
        <EventEditor
          events={data.events}
          layouts={data.layouts}
          save={save}
          busy={busy}
        />
      )}
      {data && tab === 'Địa điểm' && (
        <VenueEditor venues={data.venues} save={save} busy={busy} />
      )}
      {data && tab === 'Giá và ghế' && (
        <InventoryEditor events={data.events} busy={busy} save={save} />
      )}
      {data && tab === 'Đơn đặt vé' && (
        <Card>
          <h2>Đơn đặt vé và tình trạng phát hành</h2>
          <ul className="sv-admin-list">
            {data.orders.map((order) => (
              <li key={order.id}>
                <span>{order.orderCode}</span>
                <span>
                  {order.eventId} ·{' '}
                  {shortDate.format(new Date(order.createdAt))}
                </span>
                <Badge>{ordersLabel[order.status] ?? order.status}</Badge>
                <span>
                  {order.seatCount} ghế ·{' '}
                  <PriceDisplay amount={Number(order.total)} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {notice && <Toast>{notice}</Toast>}
    </main>
  );
}

type Save = (path: string, method: string, value: unknown) => Promise<void>;
function EventEditor({
  events,
  layouts,
  save,
  busy,
}: {
  events: EventRow[];
  layouts: Layout[];
  save: Save;
  busy: boolean;
}) {
  const [selected, setSelected] = useState('');
  const event = events.find(({ id }) => selected === id);
  function submit(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    const form = new FormData(eventForm.currentTarget);
    const values = Object.fromEntries(
      [
        'name',
        'description',
        'poster',
        'genre',
        'artist',
        'city',
        'date',
        'endAt',
        'salesStartAt',
        'salesEndAt',
        'status',
      ].map((key) => [key, asText(form, key)]),
    );
    const layoutId = event?.layoutId ?? asText(form, 'layoutId');
    if (event)
      void save(`/admin/events/${event.id}`, 'PATCH', { ...values, layoutId });
    else
      void save('/admin/events', 'POST', {
        ...values,
        id: asText(form, 'id'),
        layoutId,
        prices: Object.fromEntries(
          tiers.map((tier) => [tier, Number(form.get(tier))]),
        ),
      });
  }
  return (
    <Card>
      <h2>Cấu hình concert và mở bán</h2>
      <Select
        id="sql-event-select"
        label="Chọn concert"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        <option value="">Tạo concert test</option>
        {events.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.name} · {statuses[entry.storedStatus]}
          </option>
        ))}
      </Select>
      <form
        className="sv-form sv-form-grid"
        key={event?.id ?? 'new-event'}
        onSubmit={submit}
      >
        {!event && (
          <Input
            id="sql-event-id"
            label="Mã concert"
            name="id"
            required
            pattern="[a-z0-9-]+"
          />
        )}
        <Input
          id="sql-event-name"
          label="Tên"
          name="name"
          required
          defaultValue={event?.name}
        />
        <Select
          id="sql-event-layout"
          name="layoutId"
          label="Phiên bản layout"
          disabled={Boolean(event)}
          defaultValue={
            event?.layoutId ?? layouts.find((l) => l.status === 'ACTIVE')?.id
          }
        >
          {layouts.map((layout) => (
            <option key={layout.id} value={layout.id}>
              {layout.version}
            </option>
          ))}
        </Select>
        <Input
          id="sql-event-description"
          label="Mô tả"
          name="description"
          required
          defaultValue={event?.description}
        />
        <Input
          id="sql-event-poster"
          label="Đường dẫn poster cục bộ"
          name="poster"
          required
          defaultValue={event?.poster ?? '/posters/midnight.webp'}
        />
        <Input
          id="sql-event-genre"
          label="Thể loại"
          name="genre"
          required
          defaultValue={event?.genre}
        />
        <Input
          id="sql-event-artist"
          label="Nghệ sĩ hư cấu"
          name="artist"
          required
          defaultValue={event?.artist}
        />
        <Input
          id="sql-event-city"
          label="Thành phố"
          name="city"
          required
          defaultValue={event?.city}
        />
        <Input
          id="sql-event-start"
          label="Bắt đầu (ISO 8601)"
          name="date"
          required
          defaultValue={event?.date ?? nowPlus(7)}
        />
        <Input
          id="sql-event-end"
          label="Kết thúc (ISO 8601)"
          name="endAt"
          required
          defaultValue={event?.endAt ?? nowPlus(8)}
        />
        <Input
          id="sql-sale-start"
          label="Mở bán (ISO 8601)"
          name="salesStartAt"
          required
          defaultValue={event?.salesStartAt ?? nowPlus(0)}
        />
        <Input
          id="sql-sale-end"
          label="Đóng bán (ISO 8601)"
          name="salesEndAt"
          required
          defaultValue={event?.salesEndAt ?? nowPlus(6)}
        />
        <Select
          id="sql-event-status"
          label="Trạng thái"
          name="status"
          defaultValue={event?.storedStatus ?? 'UPCOMING'}
        >
          {Object.entries(statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        {!event &&
          tiers.map((tier) => (
            <Input
              key={tier}
              id={`sql-new-${tier}`}
              label={`Giá ${categoryLabel[tier]}`}
              name={tier}
              type="number"
              min={0}
              required
              defaultValue={950000}
            />
          ))}
        <Button type="submit" className="sv-primary" busy={busy}>
          {event ? 'Lưu cấu hình' : 'Tạo concert test'}
        </Button>
      </form>
    </Card>
  );
}

function VenueEditor({
  venues,
  save,
  busy,
}: {
  venues: Venue[];
  save: Save;
  busy: boolean;
}) {
  const [selected, setSelected] = useState('');
  const venue = venues.find(({ id }) => selected === id);
  return (
    <Card>
      <h2>Thông tin địa điểm</h2>
      <Select
        id="sql-venue-select"
        label="Địa điểm"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        <option value="">Tạo địa điểm test</option>
        {venues.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      <form
        className="sv-form"
        key={venue?.id ?? 'new-venue'}
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const details = {
            name: asText(values, 'name'),
            address: asText(values, 'address'),
            description: asText(values, 'description'),
            archived: values.get('archived') === 'true',
          };
          if (venue) void save(`/admin/venues/${venue.id}`, 'PATCH', details);
          else
            void save('/admin/venues', 'POST', {
              ...details,
              id: asText(values, 'id'),
            });
        }}
      >
        {!venue && (
          <Input
            id="sql-venue-id"
            label="Mã địa điểm"
            name="id"
            required
            pattern="[a-z0-9-]+"
          />
        )}
        <Input
          id="sql-venue-name"
          label="Tên"
          name="name"
          required
          defaultValue={venue?.name}
        />
        <Input
          id="sql-venue-address"
          label="Địa chỉ mô phỏng"
          name="address"
          required
          defaultValue={venue?.address}
        />
        <Input
          id="sql-venue-description"
          label="Mô tả"
          name="description"
          required
          defaultValue={venue?.description}
        />
        <Select
          id="sql-venue-status"
          label="Hiển thị"
          name="archived"
          defaultValue={String(venue?.archived ?? false)}
        >
          <option value="false">Hoạt động</option>
          <option value="true">Lưu trữ</option>
        </Select>
        <Button type="submit" className="sv-primary" busy={busy}>
          Lưu địa điểm
        </Button>
      </form>
    </Card>
  );
}

function InventoryEditor({
  events,
  save,
  busy,
}: {
  events: EventRow[];
  save: Save;
  busy: boolean;
}) {
  const [eventId, setEventId] = useState(
    events.find((event) => event.storedStatus !== 'ARCHIVED')?.id ?? '',
  );
  const [tier, setTier] = useState<SeatCategory>('VIP');
  const [id, setId] = useState('');
  const [rows, setRows] = useState<InventorySeat[]>([]);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!eventId) return;
    let current = true;
    void api<{ seats: InventorySeat[] }>(`/events/${eventId}/seats`)
      .then((data) => {
        if (current) {
          setRows(data.seats);
          setError('');
        }
      })
      .catch((reason) => {
        if (current) setError(displayApiError(reason));
      });
    return () => {
      current = false;
    };
  }, [eventId, revision]);
  const seat = rows.find(
    (entry) =>
      entry.eventId === eventId &&
      entry.seatId.toLowerCase() === id.trim().toLowerCase(),
  );
  const event = events.find((entry) => entry.id === eventId);
  const update = async (value: unknown) => {
    await save(`/admin/events/${eventId}/inventory`, 'PATCH', value);
    setRevision((count) => count + 1);
  };
  return (
    <Card>
      <h2>Giá vé và trạng thái tồn kho</h2>
      <Select
        id="sql-inv-event"
        label="Concert"
        value={eventId}
        onChange={(e) => {
          setEventId(e.target.value);
          setId('');
        }}
      >
        {events
          .filter((entry) => entry.storedStatus !== 'ARCHIVED')
          .map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
      </Select>
      {error && <Toast>{error}</Toast>}
      <div className="sv-detail-grid">
        <form
          className="sv-form"
          onSubmit={(e) => {
            e.preventDefault();
            void update({
              category: tier,
              price: Number(new FormData(e.currentTarget).get('price')),
            });
          }}
        >
          <Select
            id="sql-inv-category"
            label="Hạng vé"
            value={tier}
            onChange={(e) => setTier(e.target.value as SeatCategory)}
          >
            {tiers.map((entry) => (
              <option key={entry} value={entry}>
                {categoryLabel[entry]}
              </option>
            ))}
          </Select>
          <Input
            key={eventId + tier}
            id="sql-inv-price"
            label="Giá mới"
            type="number"
            min={0}
            name="price"
            required
            defaultValue={event?.prices[tier] ?? 0}
          />
          <Button
            type="submit"
            className="sv-primary"
            busy={busy}
            disabled={!event}
          >
            Lưu giá
          </Button>
        </form>
        <div className="sv-form">
          <Input
            id="sql-inv-seat"
            label="Mã ghế chính xác"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="vip-floor-A-1-1"
          />
          {seat && (
            <>
              <SeatStatus status={seat.status} />
              <PriceDisplay amount={seat.price} />
            </>
          )}
          <Button
            className="sv-quiet"
            busy={busy}
            disabled={!seat || !['AVAILABLE', 'BLOCKED'].includes(seat.status)}
            onClick={() =>
              seat &&
              void update({
                eventSeatId: seat.eventSeatId,
                status: seat.status === 'BLOCKED' ? 'AVAILABLE' : 'BLOCKED',
              })
            }
          >
            {seat?.status === 'BLOCKED' ? 'Mở lại ghế' : 'Khóa ghế'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
