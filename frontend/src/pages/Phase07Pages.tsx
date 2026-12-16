import { useEffect, useRef, useState, type FormEvent } from 'react';
import qr from 'qrcode-generator';
import {
  Button,
  Card,
  Badge,
  ErrorState,
  PriceDisplay,
  useRemaining,
} from '../components/BookingUi';
import { Link, navigate } from '../app/router';
import {
  ApiError,
  api,
  body,
  displayApiError,
  useCatalog,
  useCommerce,
} from '../features/booking/bookingApi';
import type { DemoOrder } from '../features/booking/demoBooking';

const paymentScenarios = {
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  PROCESSING: 'Đang xử lý',
  TIMED_OUT: 'Hết thời gian',
  CANCELLED: 'Hủy thanh toán',
  DUPLICATE: 'Gửi lại callback',
  WRONG_AMOUNT: 'Sai số tiền',
  WRONG_ORDER: 'Sai mã đơn',
  PROVIDER_TIMEOUT: 'Nhà cung cấp mất phản hồi',
} as const;
type Scenario = keyof typeof paymentScenarios;
interface Payment {
  id: string;
  status: string;
  amount: number;
}
const statusText: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  PROCESSING: 'Đang xử lý',
  FAILED: 'Thất bại',
  TIMED_OUT: 'Hết thời gian',
  CANCELLED: 'Đã hủy',
  SUCCEEDED: 'Thành công',
  REVIEW: 'Cần đối soát',
  ISSUED: 'Đã phát hành',
  CHECKED_IN: 'Đã sử dụng',
  VOID: 'Đã vô hiệu',
  WRONG_AMOUNT: 'Sai số tiền',
  WRONG_ORDER: 'Sai mã đơn',
  DUPLICATE_REFERENCE: 'Trùng mã giao dịch',
  ALREADY_FINAL: 'Giao dịch đã có kết quả',
};
const validationMessages: Record<string, string> = {
  INVALID_TICKET: 'Mã QR không hợp lệ.',
  NOT_FOUND: 'Không tìm thấy vé.',
  WRONG_EVENT: 'Vé thuộc sự kiện khác.',
  TICKET_VOID: 'Vé đã bị vô hiệu.',
  ALREADY_CHECKED_IN: 'Vé đã được sử dụng.',
  PROVIDER_TIMEOUT: 'Nhà cung cấp mock mất phản hồi. Có thể gửi lại yêu cầu.',
};
const explain = (error: unknown) =>
  (error instanceof ApiError && validationMessages[error.code]) ||
  displayApiError(error);
const status = (value: string) => statusText[value] ?? value;
const date = (value: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value));

function useResource<T>(path: string | null) {
  const [result, setResult] = useState<{
    path: string;
    data?: T;
    error?: unknown;
  }>();
  useEffect(() => {
    if (!path) return;
    let active = true;
    void api<T>(path).then(
      (data) => {
        if (active) setResult({ path, data });
      },
      (error: unknown) => {
        if (active) setResult({ path, error });
      },
    );
    return () => {
      active = false;
    };
  }, [path]);
  return result?.path === path ? result : undefined;
}
export function usePaymentMode(enabled: boolean) {
  const mode = useResource<{ mode: string }>(enabled ? '/payment-mode' : null);
  return mode?.data?.mode ?? (mode?.error ? 'disabled' : undefined);
}

export function MockPaymentPage({ order }: { order: DemoOrder }) {
  const [scenario, setScenario] = useState<Scenario>('SUCCEEDED');
  const [paymentUpdate, setPayment] = useState<Payment>();
  const [newRequest, setNewRequest] = useState(false);
  const prior = useResource<{ payment: Payment | null }>(
    '/orders/' + order.id + '/payments',
  );
  const payment =
    paymentUpdate ?? (newRequest ? undefined : prior?.data?.payment);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const attempt = useRef(crypto.randomUUID());
  const last = useRef<{ scenario: Scenario; key: string } | null>(null);
  const remaining = useRemaining(order.expiresAt - (order.serverOffset ?? 0));
  const active =
    remaining > 0 &&
    order.status !== 'expired' &&
    order.status !== 'cancelled' &&
    order.status !== 'review';
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const current =
        payment ??
        (await api<Payment>(
          '/orders/' + order.id + '/payments',
          body('POST', {}),
          attempt.current,
        ));
      setPayment(current);
      if (last.current?.scenario !== scenario)
        last.current = { scenario, key: crypto.randomUUID() };
      const result = await api<{
        payment: Payment;
        decision: string;
        replayed: boolean;
      }>(
        '/payments/' + current.id + '/mock',
        body('POST', { scenario }),
        last.current.key,
      );
      last.current = null;
      setPayment(result.payment);
      setFeedback(
        status(result.decision) +
          (result.replayed ? ' · Callback lặp được nhận diện.' : ''),
      );
      await useCommerce.getState().getOrder(order.id);
      if (useCommerce.getState().orders[order.id]?.status === 'paid')
        navigate('/booking/success/' + order.id);
    } catch (error) {
      setFeedback(explain(error));
    } finally {
      setBusy(false);
    }
  }
  function newAttempt() {
    attempt.current = crypto.randomUUID();
    last.current = null;
    setPayment(undefined);
    setNewRequest(true);
    setFeedback('');
  }
  async function refresh() {
    if (!payment) return;
    try {
      const updated = await api<Payment>('/payments/' + payment.id);
      setPayment(updated);
      await useCommerce.getState().getOrder(order.id);
      if (useCommerce.getState().orders[order.id]?.status === 'paid')
        navigate('/booking/success/' + order.id);
    } catch (error) {
      setFeedback(explain(error));
    }
  }
  if (order.status === 'paid')
    return (
      <main className="sv-wrap sv-page">
        <Link href={'/booking/success/' + order.id}>Xem kết quả đặt vé</Link>
      </main>
    );
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <h1>Thanh toán demo</h1>
      <Card>
        <Badge tone="purple">Mock local</Badge>
        <p>Đơn {order.id}</p>
        <p>
          Tổng tiền{' '}
          <PriceDisplay
            amount={order.lines.reduce((sum, line) => sum + line.price, 0)}
          />
        </p>
        <p>Hạn giữ chỗ {date(new Date(order.expiresAt).toISOString())}</p>
        {!active && (
          <p role="status">
            {order.status === 'review'
              ? 'Đơn đang chờ đối soát.'
              : order.status === 'cancelled'
                ? 'Đơn đã hủy.'
                : 'Đã hết hạn giữ chỗ.'}
          </p>
        )}
        {!order.customer && (
          <Link href={'/checkout/' + order.id}>Điền thông tin đặt vé</Link>
        )}
        {active && order.customer && (
          <form className="sv-form" onSubmit={(event) => void submit(event)}>
            <label htmlFor="payment-scenario">Kịch bản thử</label>
            <select
              id="payment-scenario"
              value={scenario}
              disabled={busy}
              onChange={(event) => setScenario(event.target.value as Scenario)}
            >
              {Object.entries(paymentScenarios).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <Button type="submit" busy={busy} disabled={!prior && !newRequest}>
              Xác nhận thanh toán demo
            </Button>
            {payment && (
              <Button
                type="button"
                disabled={busy}
                onClick={() => void refresh()}
              >
                Cập nhật trạng thái
              </Button>
            )}
            {payment &&
              ['FAILED', 'TIMED_OUT', 'CANCELLED'].includes(payment.status) && (
                <Button type="button" onClick={newAttempt}>
                  Tạo lần thanh toán mới
                </Button>
              )}
          </form>
        )}
        {payment && <p>Giao dịch mock · {status(payment.status)}</p>}
        {feedback && <output aria-live="polite">{feedback}</output>}
      </Card>
    </main>
  );
}

interface Ticket {
  id: string;
  code: string;
  status: string;
  eventId: string;
  eventName: string;
  eventDate: string;
  venue: string;
  seatId: string;
  section: string;
  row: number;
  seatNumber: number;
  category: string;
  price: number;
  orderCode: string;
  qrToken?: string;
}
export function LiveTicketsPage() {
  const resource = useResource<Ticket[]>('/tickets');
  const events = useCatalog((state) => state.events);
  const [filter, setFilter] = useState('upcoming');
  const [openedAt] = useState(Date.now);
  const rows = resource?.data?.filter(
    (ticket) =>
      filter === 'all' ||
      (filter === 'upcoming' &&
        ticket.status === 'ISSUED' &&
        Date.parse(ticket.eventDate) > openedAt) ||
      (filter === 'used' && ticket.status === 'CHECKED_IN') ||
      (filter === 'void' && ticket.status === 'VOID'),
  );
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <h1>Vé của tôi</h1>
      <label htmlFor="ticket-status">Trạng thái</label>{' '}
      <select
        id="ticket-status"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      >
        <option value="upcoming">Sắp diễn ra</option>
        <option value="used">Đã sử dụng</option>
        <option value="void">Đã vô hiệu</option>
        <option value="all">Tất cả</option>
      </select>
      {!resource && <p role="status">Đang tải vé…</p>}
      {Boolean(resource?.error) && <ErrorState title="Không tải được vé" />}
      {rows && !rows.length && <p>Chưa có vé ở trạng thái này.</p>}
      <div className="sv-ticket-grid">
        {rows?.map((ticket) => {
          const poster = events.find(
            (event) => event.id === ticket.eventId,
          )?.poster;
          return (
            <Card key={ticket.id} className="sv-ticket">
              {poster && (
                <img className="sv-ticket-poster" src={poster} alt="" />
              )}
              <Badge tone="cyan">{status(ticket.status)}</Badge>
              <h2>{ticket.eventName}</h2>
              <p>
                {date(ticket.eventDate)} · {ticket.venue}
              </p>
              <p>
                {ticket.seatId} · {ticket.category}
              </p>
              <Link
                href={'/tickets/' + ticket.id}
                className="sv-button sv-quiet"
              >
                Xem chi tiết
              </Link>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
export function LiveTicketPage({ id }: { id: string }) {
  const resource = useResource<Ticket>('/tickets/' + id);
  const events = useCatalog((state) => state.events);
  if (!resource)
    return (
      <main className="sv-wrap sv-page">
        <p role="status">Đang tải vé…</p>
      </main>
    );
  const ticket = resource.data;
  if (!ticket)
    return (
      <main className="sv-wrap sv-page">
        <ErrorState title="Không tìm thấy vé" />
      </main>
    );
  const event = events.find((candidate) => candidate.id === ticket.eventId);
  let image: string | undefined;
  if (ticket.qrToken) {
    const code = qr(0, 'M');
    code.addData(ticket.qrToken);
    code.make();
    image = code.createDataURL(4, 16);
  }
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <Link href="/my-tickets">← Vé của tôi</Link>
      <h1>Chi tiết vé demo</h1>
      <Card className="sv-ticket-large">
        <div>
          {event?.poster && (
            <img className="sv-ticket-poster" src={event.poster} alt="" />
          )}
          <Badge tone="cyan">{status(ticket.status)}</Badge>
          <h2>{ticket.eventName}</h2>
          <p>
            {date(ticket.eventDate)} · {ticket.venue}
          </p>
          <dl className="sv-facts">
            <div>
              <dt>Ghế</dt>
              <dd>
                {ticket.seatId} · {ticket.section} · Hàng {ticket.row} · Số{' '}
                {ticket.seatNumber}
              </dd>
            </div>
            <div>
              <dt>Hạng</dt>
              <dd>{ticket.category}</dd>
            </div>
            <div>
              <dt>Giá vé</dt>
              <dd>
                <PriceDisplay amount={ticket.price} />
              </dd>
            </div>
            <div>
              <dt>Mã vé</dt>
              <dd>
                <code>{ticket.code}</code>
              </dd>
            </div>
            <div>
              <dt>Mã đơn</dt>
              <dd>
                <code>{ticket.orderCode}</code>
              </dd>
            </div>
          </dl>
          <p>Đưa QR hoặc mã vé cho nhân viên tại cổng check-in demo.</p>
        </div>
        {image && (
          <img
            className="sv-qr"
            src={image}
            width="180"
            height="180"
            alt="QR check-in demo StageView"
          />
        )}
      </Card>
    </main>
  );
}

interface Detector {
  detect(video: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type DetectorConstructor = new (options: { formats: string[] }) => Detector;
export function CheckInPage() {
  const events = useCatalog((state) => state.events);
  const [selection, setSelection] = useState('');
  const selected = selection || events[0]?.id || '';
  const [credential, setCredential] = useState('');
  const [ticket, setTicket] = useState<Ticket>();
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const detector = (
    globalThis as typeof globalThis & { BarcodeDetector?: DetectorConstructor }
  ).BarcodeDetector;
  useEffect(() => {
    if (!scanning || !detector || !navigator.mediaDevices) return;
    let active = true;
    let media: MediaStream | undefined;
    let timer: number | undefined;
    async function scan() {
      const camera = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (!active) {
        camera.getTracks().forEach((track) => track.stop());
        return;
      }
      media = camera;
      if (!video.current) return;
      video.current.srcObject = media;
      await video.current.play();
      const reader = new detector!({ formats: ['qr_code'] });
      const read = async () => {
        try {
          if (!active || !video.current) return;
          const [value] = await reader.detect(video.current);
          if (!active) return;
          if (value) {
            setCredential(value.rawValue);
            setTicket(undefined);
            setScanning(false);
            return;
          }
          timer = window.setTimeout(() => void read(), 160);
        } catch {
          if (active) {
            setFeedback('Không đọc được QR. Bạn có thể nhập mã vé.');
            setScanning(false);
          }
        }
      };
      await read();
    }
    void scan().catch(() => {
      if (active) {
        setFeedback('Camera chưa sẵn sàng. Bạn có thể nhập mã vé.');
        setScanning(false);
      }
    });
    return () => {
      active = false;
      media?.getTracks().forEach((track) => track.stop());
      window.clearTimeout(timer);
    };
  }, [scanning, detector]);
  async function send(commit: boolean) {
    setBusy(true);
    setFeedback('');
    try {
      const result = await api<Ticket>(
        '/check-in/' + (commit ? 'commit' : 'verify'),
        body('POST', { eventId: selected, credential }),
      );
      setTicket(result);
      setFeedback(
        result.status === 'CHECKED_IN'
          ? commit
            ? 'Check-in thành công'
            : 'Vé đã được sử dụng.'
          : 'Vé hợp lệ',
      );
    } catch (error) {
      setTicket(undefined);
      setFeedback(explain(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <h1>Check-in demo</h1>
      <Card>
        <form
          className="sv-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send(false);
          }}
        >
          <label htmlFor="checkin-event">Sự kiện</label>
          <select
            id="checkin-event"
            value={selected}
            onChange={(event) => {
              setSelection(event.target.value);
              setTicket(undefined);
            }}
          >
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.name}
              </option>
            ))}
          </select>
          <label htmlFor="checkin-code">Mã vé hoặc token QR</label>
          <input
            id="checkin-code"
            value={credential}
            autoComplete="off"
            onChange={(event) => {
              setCredential(event.target.value);
              setTicket(undefined);
            }}
          />
          {detector && (
            <Button type="button" onClick={() => setScanning(!scanning)}>
              {scanning ? 'Tắt camera' : 'Quét QR bằng camera'}
            </Button>
          )}
          {scanning && (
            <video
              ref={video}
              playsInline
              muted
              style={{ width: '100%', maxWidth: 400 }}
            />
          )}
          <Button
            type="submit"
            disabled={!selected || !credential.trim() || busy}
          >
            Xác minh vé
          </Button>
          {ticket && (
            <p>
              {ticket.eventName} · {ticket.seatId} · {status(ticket.status)}
            </p>
          )}
          {ticket?.status === 'ISSUED' && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => void send(true)}
            >
              Xác nhận check-in
            </Button>
          )}
        </form>
        {feedback && <output aria-live="polite">{feedback}</output>}
      </Card>
    </main>
  );
}
interface AdminPayment extends Payment {
  orderId: string;
  orderCode: string;
  eventId: string;
  orderStatus: string;
  mailStatus?: string;
  reference?: string;
}
export function PaymentAdminPage() {
  const list = useResource<AdminPayment[]>('/admin/payments');
  const stats =
    useResource<
      { eventId: string; tickets: number; checkedIn: number; voided: number }[]
    >('/admin/check-in');
  const [chosen, setChosen] = useState('');
  const details = useResource<{
    payment: AdminPayment;
    deliveries: { id: string; decision: string }[];
    tickets: { id: string; seatId: string; status: string; issuedAt: string }[];
  }>(chosen ? '/admin/payments/' + chosen : null);
  const [review, setReview] = useState(false);
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <h1>Thanh toán và vé demo</h1>
      <p>
        <Link href="/admin">← Quản trị StageView</Link> ·{' '}
        <Link href="/check-in">Check-in</Link>
      </p>
      {Boolean(list?.error || stats?.error || details?.error) && (
        <ErrorState title="Không tải được dữ liệu thanh toán" />
      )}
      {!list && <p role="status">Đang tải giao dịch…</p>}
      {stats?.data && (
        <Card>
          <h2>Thống kê check-in</h2>
          <ul>
            {stats.data.map((row) => (
              <li key={row.eventId}>
                {row.eventId} · {row.checkedIn}/{row.tickets} đã sử dụng ·{' '}
                {row.voided} vô hiệu
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card>
        <h2>Giao dịch</h2>
        <label>
          <input
            type="checkbox"
            checked={review}
            onChange={(e) => setReview(e.target.checked)}
          />{' '}
          Chỉ xem giao dịch cần đối soát
        </label>
        <ul>
          {list?.data
            ?.filter((row) => !review || row.status === 'REVIEW')
            .map((row) => (
              <li key={row.id}>
                <button type="button" onClick={() => setChosen(row.id)}>
                  {status(row.status)} · {row.eventId} · {row.id}
                </button>
              </li>
            ))}
        </ul>
      </Card>
      {details?.data && (
        <Card>
          <h2>Chi tiết giao dịch</h2>
          <p>
            Đơn {details.data.payment.orderCode} ·{' '}
            {details.data.payment.orderStatus} ·{' '}
            <PriceDisplay amount={details.data.payment.amount} />
          </p>
          <p>
            Mã giao dịch {details.data.payment.reference ?? 'Chưa có'} · Email
            demo {details.data.payment.mailStatus ?? 'Chưa ghi nhận'}
          </p>
          <h3>Vé đã phát hành</h3>
          {details.data.tickets.length ? (
            <ul>
              {details.data.tickets.map((ticket) => (
                <li key={ticket.id}>
                  {ticket.seatId} · {status(ticket.status)} ·{' '}
                  {date(ticket.issuedAt)}
                </li>
              ))}
            </ul>
          ) : (
            <p>Chưa phát hành vé cho đơn này.</p>
          )}
          <h3>Callback</h3>
          <ul>
            {details.data.deliveries.map((delivery) => (
              <li key={delivery.id}>
                {status(delivery.decision)} · {delivery.id}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </main>
  );
}
