import {
  api,
  apiEnabled,
  displayApiError,
  eventFor,
  useCommerce,
} from '../features/booking/bookingApi';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  Ticket,
} from 'lucide-react';
import qr from 'qrcode-generator';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, navigate } from '../app/router';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Countdown,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PriceDisplay,
  Radio,
  Stepper,
  Toast,
  useRemaining,
} from '../components/BookingUi';
import {
  categoryLabel,
  longDate,
  sectionLabel,
  shortDate,
  timeFormat,
} from '../features/booking/demoEvents';
import {
  findTicket,
  orderState,
  orderTotal,
  ticketId,
  type DemoCustomer,
  type DemoOrder,
} from '../features/booking/demoBooking';
import { seatById } from '../features/venue3d/seating/demoInventory';

export const blankCustomer: DemoCustomer = { name: '', email: '', phone: '' };
export function customerErrors(input: DemoCustomer, full = true) {
  return {
    name: full && input.name.trim().length < 2 ? 'Nhập họ và tên.' : '',
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())
      ? 'Nhập địa chỉ email hợp lệ.'
      : '',
    phone:
      full && !/^(?:\+?84|0)[0-9]{8,10}$/.test(input.phone.replace(/\s/g, ''))
        ? 'Nhập số điện thoại hợp lệ.'
        : '',
  };
}
export const normalizeCustomer = ({ name, email, phone }: DemoCustomer) => ({
  name: name.trim(),
  email: email.trim(),
  phone: phone.replace(/\s/g, ''),
});

export function CustomerFields({
  value,
  update,
  errors,
  full,
  prefix,
  lockEmail = false,
}: {
  value: DemoCustomer;
  update: (value: DemoCustomer) => void;
  errors: Partial<DemoCustomer>;
  full?: boolean;
  prefix: string;
  lockEmail?: boolean;
}) {
  return (
    <div className="sv-form-fields">
      {full && (
        <Input
          id={prefix + '-name'}
          label="Họ và tên"
          autoComplete="off"
          error={errors.name}
          value={value.name}
          onChange={(e) => update({ ...value, name: e.target.value })}
        />
      )}
      <Input
        id={prefix + '-email'}
        label="Email"
        type="email"
        readOnly={lockEmail}
        autoComplete="off"
        error={errors.email}
        value={value.email}
        onChange={(e) => update({ ...value, email: e.target.value })}
      />
      {full && (
        <Input
          id={prefix + '-phone'}
          label="Số điện thoại"
          type="tel"
          autoComplete="off"
          error={errors.phone}
          value={value.phone}
          onChange={(e) => update({ ...value, phone: e.target.value })}
        />
      )}
    </div>
  );
}

function OrderSummary({ order }: { order: DemoOrder }) {
  const event = eventFor(order);
  return (
    <Card className="sv-summary">
      <h2>Đơn đặt chỗ</h2>
      {event && (
        <div className="sv-order-event">
          <img src={event.poster} alt="" />
          <div>
            <strong>{event.name}</strong>
            <p>
              {shortDate.format(new Date(event.date))} · {event.city}
            </p>
          </div>
        </div>
      )}
      <ul className="sv-summary-lines">
        {order.lines.map((line) => {
          const seat = seatById.get(line.id);
          return (
            <li key={line.id}>
              <span>
                <strong>{line.id}</strong>
                <small>
                  {seat && sectionLabel[seat.sectionId]} ·{' '}
                  {categoryLabel[line.category]}
                </small>
              </span>
              <PriceDisplay amount={line.price} />
            </li>
          );
        })}
      </ul>
      <div className="sv-order-total">
        <span>Tổng tiền mô phỏng</span>
        <PriceDisplay amount={orderTotal(order)} />
      </div>
    </Card>
  );
}

function OrderHeading({
  order,
  title,
  step,
  seconds,
}: {
  order: DemoOrder;
  title: string;
  step: number;
  seconds?: number;
}) {
  return (
    <div className="sv-flow-head">
      <div>
        <Link className="sv-back" href={`/events/${order.eventId}`}>
          <ArrowLeft size={15} /> Chi tiết concert
        </Link>
        <h1>{title}</h1>
      </div>
      <Stepper step={step} />
      {seconds !== undefined && (
        <div className="sv-hold">
          <span>
            {apiEnabled
              ? 'Thời gian giữ chỗ theo máy chủ test'
              : 'Giữ chỗ mô phỏng trong phiên này'}
          </span>
          <Countdown seconds={seconds} />
        </div>
      )}
    </div>
  );
}

export function ExpiredOrder({ order }: { order: DemoOrder }) {
  return (
    <ErrorState title="Đơn demo đã hết hạn">
      <p>Khoảng thời gian giữ chỗ trong phiên đã kết thúc.</p>
      <Link
        href={`/events/${order.eventId}/booking`}
        className="sv-button sv-primary"
      >
        Chọn ghế lại
      </Link>
    </ErrorState>
  );
}

export function CheckoutPage({ order }: { order: DemoOrder }) {
  const profile = useCommerce((state) => state.profile);
  const [customer, set] = useState(order.customer ?? profile ?? blankCustomer);
  const [errors, setErrors] = useState<Partial<DemoCustomer>>({});
  const [agreed, setAgreed] = useState(false);
  const [terms, setTerms] = useState(false);
  const [notice, setNotice] = useState('');
  const remaining = useRemaining(order.expiresAt - (order.serverOffset ?? 0));
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = customerErrors(customer);
    if (apiEnabled && !customer.email.trim().toLowerCase().endsWith('.test'))
      next.email = 'Dùng email mẫu kết thúc bằng .test.';
    setErrors(next);
    if (Object.values(next).some(Boolean) || !agreed || saving) return;
    setSaving(true);
    try {
      if (
        !(await useCommerce
          .getState()
          .setCustomer(order.id, normalizeCustomer(customer)))
      )
        throw new Error('expired');
      navigate(`/payment/${order.id}`);
    } catch (error) {
      setNotice(apiEnabled ? displayApiError(error) : 'Đơn đã hết hạn.');
    } finally {
      setSaving(false);
    }
  }
  if (order.status === 'paid') return <SuccessPage order={order} />;
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <OrderHeading
        order={order}
        title="Thông tin đặt vé"
        step={1}
        seconds={remaining}
      />
      {order.status === 'cancelled' ? (
        <ErrorState title="Đơn demo đã hủy">
          <Link href={`/events/${order.eventId}/booking`}>Chọn ghế lại</Link>
        </ErrorState>
      ) : remaining === 0 || order.status === 'expired' ? (
        <ExpiredOrder order={order} />
      ) : (
        <div className="sv-detail-grid sv-flow-grid">
          <Card>
            <Badge tone="purple">Chế độ demo</Badge>
            <h2>Thông tin khách hàng</h2>
            <p>
              {apiEnabled
                ? 'Dùng thông tin và email .test giả lập. Đơn được lưu trong SQL Server test.'
                : 'Dùng thông tin mẫu. Dữ liệu chỉ lưu trong phiên trình duyệt này.'}
            </p>
            <form
              className="sv-form"
              noValidate
              onSubmit={(event) => void submit(event)}
            >
              <CustomerFields
                value={customer}
                update={set}
                errors={errors}
                prefix="checkout"
                full
              />
              <Checkbox
                label="Tôi đồng ý với điều khoản đặt vé demo."
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <button
                type="button"
                className="sv-inline"
                onClick={() => setTerms(true)}
              >
                Đọc điều khoản demo
              </button>
              {notice && <Toast>{notice}</Toast>}
              <Button
                type="submit"
                className="sv-primary sv-full"
                disabled={!agreed}
                busy={saving}
              >
                Tiếp tục thanh toán <ArrowRight size={16} />
              </Button>
            </form>
            {apiEnabled && (
              <Button
                className="sv-quiet"
                disabled={saving}
                onClick={() =>
                  void useCommerce
                    .getState()
                    .cancel(order.id)
                    .catch((error) => setNotice(displayApiError(error)))
                }
              >
                Hủy giữ chỗ
              </Button>
            )}
          </Card>
          <OrderSummary order={order} />
        </div>
      )}
      {terms && (
        <Modal title="Điều khoản đặt vé demo" onClose={() => setTerms(false)}>
          <p>
            {apiEnabled
              ? 'Hạn giữ ghế tính theo đồng hồ SQL Server. '
              : 'Đơn được giữ 10 phút theo đồng hồ trình duyệt. '}{' '}
            Vé demo chỉ dùng để thử giao diện StageView.
          </p>
          <Button
            onClick={() => {
              setAgreed(true);
              setTerms(false);
            }}
            className="sv-primary"
          >
            Đồng ý điều khoản demo
          </Button>
        </Modal>
      )}
    </main>
  );
}

export function PaymentPage({ order }: { order: DemoOrder }) {
  const [method, setMethod] = useState('wallet');
  const [result, setResult] = useState<'paid' | 'failed'>('paid');
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  const remaining = useRemaining(order.expiresAt - (order.serverOffset ?? 0));
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const paymentKey = useRef<{ result: string; key: string } | null>(null);
  const [notice, setNotice] = useState('');
  function pay(event: FormEvent) {
    event.preventDefault();
    if (timer.current !== null || !remaining || busy) return;
    setBusy(true);
    setNotice('');
    if (paymentKey.current?.result !== result)
      paymentKey.current = { result, key: crypto.randomUUID() };
    const idempotency = paymentKey.current.key;
    timer.current = window.setTimeout(async () => {
      timer.current = null;
      try {
        const completed = await useCommerce
          .getState()
          .pay(order.id, result, idempotency);
        if (completed) paymentKey.current = null;
        if (completed && result === 'paid')
          navigate(`/booking/success/${order.id}`);
      } catch (error) {
        setNotice(displayApiError(error));
      } finally {
        setBusy(false);
      }
    }, 480);
  }
  if (order.status === 'paid') return <SuccessPage order={order} />;
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <OrderHeading
        order={order}
        title="Thanh toán demo"
        step={2}
        seconds={remaining}
      />
      {order.status === 'cancelled' ? (
        <ErrorState title="Đơn demo đã hủy" />
      ) : !remaining || order.status === 'expired' ? (
        <ExpiredOrder order={order} />
      ) : !order.customer ? (
        <ErrorState title="Cần thông tin đặt vé">
          <Link href={`/checkout/${order.id}`} className="sv-button sv-primary">
            Điền thông tin khách hàng
          </Link>
        </ErrorState>
      ) : (
        <div className="sv-detail-grid sv-flow-grid">
          <Card>
            <Badge tone="purple">Mô phỏng</Badge>
            <h2>
              <CreditCard size={20} /> Phương thức thanh toán
            </h2>
            <p>
              Không phát sinh giao dịch. Chọn cách mô phỏng và kết quả để thử
              luồng.
            </p>
            {order.status === 'failed' && (
              <div role="alert" className="sv-payment-error">
                <CircleAlert size={19} /> Thanh toán demo thất bại. Bạn có thể
                thử lại trước khi đơn hết hạn.
              </div>
            )}
            <form className="sv-form" onSubmit={pay}>
              {notice && <Toast>{notice}</Toast>}
              <fieldset disabled={busy}>
                <legend>Phương thức demo</legend>
                <Radio
                  name="method"
                  label="Ví điện tử demo"
                  checked={method === 'wallet'}
                  onChange={() => setMethod('wallet')}
                />
                <Radio
                  name="method"
                  label="Chuyển khoản demo"
                  checked={method === 'transfer'}
                  onChange={() => setMethod('transfer')}
                />
              </fieldset>
              <fieldset disabled={busy}>
                <legend>Kịch bản thử</legend>
                <Radio
                  name="result"
                  label="Thành công"
                  checked={result === 'paid'}
                  onChange={() => setResult('paid')}
                />
                <Radio
                  name="result"
                  label="Thất bại"
                  checked={result === 'failed'}
                  onChange={() => setResult('failed')}
                />
              </fieldset>
              <Button type="submit" className="sv-primary sv-full" busy={busy}>
                {busy ? 'Đang xử lý demo…' : 'Xác nhận thanh toán demo'}
              </Button>
            </form>
            {apiEnabled && (
              <Button
                className="sv-quiet"
                disabled={busy}
                onClick={() =>
                  void useCommerce
                    .getState()
                    .cancel(order.id)
                    .catch((error) => setNotice(displayApiError(error)))
                }
              >
                Hủy giữ chỗ
              </Button>
            )}
          </Card>
          <OrderSummary order={order} />
        </div>
      )}
    </main>
  );
}

export function SuccessPage({ order }: { order: DemoOrder }) {
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <OrderHeading order={order} title="Kết quả đặt vé demo" step={3} />
      {order.status !== 'paid' ? (
        orderState(order) === 'expired' ? (
          <ExpiredOrder order={order} />
        ) : (
          <ErrorState title="Đơn chưa hoàn tất">
            <Link
              href={`/payment/${order.id}`}
              className="sv-button sv-primary"
            >
              Mở thanh toán demo
            </Link>
          </ErrorState>
        )
      ) : (
        <div className="sv-detail-grid sv-flow-grid">
          <Card className="sv-success">
            <CheckCircle2 size={46} />
            <h2>Đặt vé demo thành công</h2>
            <p>
              Vé đã xuất hiện trong mục Vé của tôi. Đây là bản mô phỏng, không
              dùng để vào cửa.
            </p>
            <Link href="/my-tickets" className="sv-button sv-primary">
              <Ticket size={17} /> Xem vé của tôi
            </Link>
          </Card>
          <OrderSummary order={order} />
        </div>
      )}
    </main>
  );
}

function DemoQr({ id }: { id: string }) {
  const code = qr(0, 'M');
  code.addData(`STAGEVIEW DEMO ONLY: ${id}`);
  code.make();
  return (
    <img
      className="sv-qr"
      src={code.createDataURL(4, 16)}
      width="144"
      height="144"
      alt="Mã QR vé mô phỏng, không hợp lệ để vào cửa"
    />
  );
}

export function MyTicketsPage() {
  const orders = useCommerce((state) => state.orders);
  const tickets = Object.values(orders)
    .filter((order) => order.status === 'paid')
    .flatMap((order) =>
      order.lines.map((line, index) => ({
        id: ticketId(order, index),
        eventId: order.eventId,
        line,
      })),
    );
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <h1>Vé của tôi</h1>
      <p className="sv-muted">Vé demo được lưu trong phiên trình duyệt này.</p>
      {!tickets.length ? (
        <EmptyState title="Chưa có vé demo">
          <Link href="/events" className="sv-button sv-primary">
            Khám phá sự kiện
          </Link>
        </EmptyState>
      ) : (
        <div className="sv-ticket-grid">
          {tickets.map(({ id, eventId, line }) => {
            const order = Object.values(orders).find(
              (entry) =>
                entry.eventId === eventId &&
                entry.lines.some((item) => item.id === line.id),
            );
            const event = order ? eventFor(order) : undefined;
            if (!event) return null;
            return (
              <Card key={id} className="sv-ticket">
                <img className="sv-ticket-poster" src={event.poster} alt="" />
                <div>
                  <Badge tone="cyan">Vé demo · Đã phát hành</Badge>
                  <h2>{event.name}</h2>
                  <p>
                    {shortDate.format(new Date(event.date))} ·{' '}
                    {timeFormat.format(new Date(event.date))}
                  </p>
                  <p>
                    {event.venue}, {event.city}
                  </p>
                  <strong>
                    {line.id} · {categoryLabel[line.category]}
                  </strong>
                  <Link href={`/tickets/${id}`} className="sv-button sv-quiet">
                    Xem chi tiết
                  </Link>
                </div>
                <DemoQr id={id} />
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}

export function TicketPage({ id }: { id: string }) {
  const orders = useCommerce((state) => state.orders);
  const ticket = findTicket(orders, id);
  const [verification, setVerification] = useState<{
    id: string;
    ok: boolean;
    code?: string;
  } | null>(null);
  useEffect(() => {
    if (!apiEnabled) return;
    let active = true;
    void api<{ code: string }>(`/tickets/${encodeURIComponent(id)}`)
      .then((data) => {
        if (active) setVerification({ id, ok: true, code: data.code });
      })
      .catch(() => {
        if (active) setVerification({ id, ok: false });
      });
    return () => {
      active = false;
    };
  }, [id]);
  if (apiEnabled && (!verification || verification.id !== id))
    return (
      <main id="main-content" className="sv-wrap sv-page" role="status">
        Đang xác minh vé test…
      </main>
    );
  if (!ticket || (apiEnabled && !verification?.ok))
    return (
      <main id="main-content" className="sv-wrap sv-page">
        <ErrorState title="Không tìm thấy vé demo">
          <Link href="/my-tickets">Về vé của tôi</Link>
        </ErrorState>
      </main>
    );
  const event = eventFor(ticket.order);
  if (!event)
    return (
      <main id="main-content" className="sv-wrap sv-page">
        <ErrorState title="Thông tin concert chưa khả dụng" />
      </main>
    );
  const seat = seatById.get(ticket.line.id);
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <Link href="/my-tickets" className="sv-back">
        ← Vé của tôi
      </Link>
      <h1>Chi tiết vé demo</h1>
      <Card className="sv-ticket-large">
        <div>
          <Badge tone="cyan">Đã phát hành demo</Badge>
          <h2>{event.name}</h2>
          <p>
            {longDate.format(new Date(event.date))} ·{' '}
            {timeFormat.format(new Date(event.date))}
          </p>
          <p>
            {event.venue}, {event.city}
          </p>
          <dl className="sv-facts">
            <div>
              <dt>Mã ghế</dt>
              <dd>{ticket.line.id}</dd>
            </div>
            <div>
              <dt>Khu vực</dt>
              <dd>{seat && sectionLabel[seat.sectionId]}</dd>
            </div>
            <div>
              <dt>Hạng vé</dt>
              <dd>{categoryLabel[ticket.line.category]}</dd>
            </div>
            <div>
              <dt>Giá demo</dt>
              <dd>
                <PriceDisplay amount={ticket.line.price} />
              </dd>
            </div>
          </dl>
          <p className="sv-muted">
            Mã QR chỉ dùng để thử giao diện, không phải vé vào cửa.
          </p>
        </div>
        <DemoQr id={verification?.code ?? id} />
      </Card>
    </main>
  );
}
