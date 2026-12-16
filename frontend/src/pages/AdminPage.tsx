import {
  CalendarDays,
  LayoutDashboard,
  ListOrdered,
  Ticket,
  Tags,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from '../app/router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PriceDisplay,
  SeatStatus,
  Select,
  Toast,
} from '../components/BookingUi';
import {
  categoryLabel,
  concerts,
  concertById,
  shortDate,
} from '../features/booking/demoEvents';
import {
  orderState,
  orderTotal,
  ticketId,
  ticketOffer,
  useDemoBooking,
} from '../features/booking/demoBooking';
import { seatById } from '../features/venue3d/seating/demoInventory';
import type { SeatCategory, SeatStatus as Status } from '../types/venue';

const tabs = [
  { id: 'dashboard', text: 'Tổng quan', icon: LayoutDashboard },
  { id: 'events', text: 'Concert', icon: CalendarDays },
  { id: 'inventory', text: 'Hạng vé, giá và ghế', icon: Tags },
  { id: 'orders', text: 'Đơn đặt vé', icon: ListOrdered },
  { id: 'tickets', text: 'Vé demo', icon: Ticket },
] as const;
const statuses = {
  pending: 'Chờ thanh toán',
  paid: 'Đã thanh toán demo',
  failed: 'Thanh toán thất bại',
  expired: 'Hết hạn',
  cancelled: 'Đã hủy',
  review: 'Đang xem xét',
};

export function AdminPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('dashboard');
  const state = useDemoBooking();
  const orders = Object.values(state.orders);
  const paid = orders.filter((order) => order.status === 'paid');
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <Badge tone="purple">Dữ liệu của phiên hiện tại</Badge>
      <h1>Quản trị demo</h1>
      <div className="sv-admin-tabs" aria-label="Trang quản trị">
        {tabs.map(({ id, text, icon: Icon }) => (
          <Button
            key={id}
            className="sv-quiet"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            <Icon size={16} />
            {text}
          </Button>
        ))}
      </div>
      {tab === 'dashboard' && (
        <div className="sv-event-grid">
          <Card>
            <h2>Concert</h2>
            <p className="sv-metric">{concerts.length}</p>
          </Card>
          <Card>
            <h2>Đơn demo</h2>
            <p className="sv-metric">{orders.length}</p>
          </Card>
          <Card>
            <h2>Vé đã phát hành demo</h2>
            <p className="sv-metric">
              {paid.reduce((sum, order) => sum + order.lines.length, 0)}
            </p>
          </Card>
        </div>
      )}
      {tab === 'events' && (
        <Card>
          <h2>Danh sách concert</h2>
          <ul className="sv-admin-list">
            {concerts.map((event) => (
              <li key={event.id}>
                <Link href={`/events/${event.id}`}>{event.name}</Link>
                <span>
                  {shortDate.format(new Date(event.date))} · {event.city}
                </span>
                <Badge>
                  {event.status === 'open' ? 'Đang mở demo' : 'Sắp mở'}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {tab === 'inventory' && <InventoryPanel />}
      {tab === 'orders' &&
        (!orders.length ? (
          <EmptyState title="Chưa có đơn trong phiên" />
        ) : (
          <Card>
            <h2>Đơn đặt vé</h2>
            <ul className="sv-admin-list">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link href={`/checkout/${order.id}`}>
                    {order.id.slice(0, 8)} ·{' '}
                    {concertById.get(order.eventId)?.name}
                  </Link>
                  <Badge>{statuses[orderState(order)]}</Badge>
                  <PriceDisplay amount={orderTotal(order)} />
                </li>
              ))}
            </ul>
          </Card>
        ))}
      {tab === 'tickets' &&
        (!paid.length ? (
          <EmptyState title="Chưa phát hành vé demo" />
        ) : (
          <Card>
            <h2>Vé đã phát hành</h2>
            <ul className="sv-admin-list">
              {paid.flatMap((order) =>
                order.lines.map((line, index) => (
                  <li key={ticketId(order, index)}>
                    <Link href={`/tickets/${ticketId(order, index)}`}>
                      {line.id}
                    </Link>
                    <span>{concertById.get(order.eventId)?.name}</span>
                    <Badge tone="cyan">Vé demo</Badge>
                  </li>
                )),
              )}
            </ul>
          </Card>
        ))}
    </main>
  );
}

function InventoryPanel() {
  const [eventId, setEventId] = useState(concerts[0].id);
  const [category, setCategory] = useState<SeatCategory>('VIP');
  const [id, setId] = useState('');
  const [status, setStatus] = useState<Status>('AVAILABLE');
  const [notice, setNotice] = useState('');
  const state = useDemoBooking();
  const event = concertById.get(eventId)!;
  const offer = ticketOffer(state, eventId, id.trim());
  function savePrice(form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    const price = Number(new FormData(form.currentTarget).get('price'));
    if (!Number.isSafeInteger(price) || price < 1) {
      setNotice('Nhập giá nguyên lớn hơn 0.');
      return;
    }
    state.setPrice(eventId, category, price);
    setNotice('Đã lưu giá demo.');
  }
  function saveSeat(form: FormEvent) {
    form.preventDefault();
    if (!seatById.has(id.trim())) {
      setNotice('Không tìm thấy mã ghế.');
      return;
    }
    state.setStatus(eventId, id.trim(), status);
    setNotice(
      'Đã lưu trạng thái demo. Đơn đang giữ và vé đã phát hành vẫn được ưu tiên.',
    );
  }
  return (
    <Card>
      <h2>Quản lý hạng vé, giá và trạng thái ghế demo</h2>
      <Select
        id="admin-event"
        label="Concert"
        value={eventId}
        onChange={(e) => {
          setEventId(e.target.value);
          setNotice('');
        }}
      >
        {concerts.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </Select>
      <div className="sv-detail-grid sv-admin-forms">
        <form className="sv-form" onSubmit={savePrice}>
          <Select
            id="admin-category"
            label="Hạng vé"
            value={category}
            onChange={(e) => setCategory(e.target.value as SeatCategory)}
          >
            {(Object.keys(categoryLabel) as SeatCategory[]).map((key) => (
              <option key={key} value={key}>
                {categoryLabel[key]}
              </option>
            ))}
          </Select>
          <Input
            key={eventId + category}
            id="admin-price"
            label="Giá vé (₫)"
            name="price"
            type="number"
            min={1}
            required
            defaultValue={
              state.prices[eventId]?.[category] ?? event.prices[category]
            }
          />
          <Button type="submit" className="sv-primary">
            Lưu giá demo
          </Button>
        </form>
        <form className="sv-form" onSubmit={saveSeat}>
          <Input
            id="admin-seat"
            label="Mã ghế chính xác"
            value={id}
            onChange={(e) => setId(e.target.value)}
            placeholder="vip-floor-A-1-1"
          />
          {offer && <SeatStatus status={offer.status} />}
          <Select
            id="admin-status"
            label="Trạng thái"
            value={status}
            onChange={(e) => setStatus(e.target.value as Status)}
          >
            <option value="AVAILABLE">Còn trống</option>
            <option value="HELD">Đang giữ</option>
            <option value="SOLD">Đã bán</option>
            <option value="BLOCKED">Không khả dụng</option>
          </Select>
          <Button type="submit" className="sv-primary">
            Lưu trạng thái ghế
          </Button>
        </form>
      </div>
      {notice && <Toast>{notice}</Toast>}
    </Card>
  );
}
