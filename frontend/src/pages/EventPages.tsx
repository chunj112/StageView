import { ArrowRight, Box, CalendarDays, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Link } from '../app/router';
import {
  Badge,
  Card,
  EmptyState,
  PriceDisplay,
  SearchInput,
  Select,
} from '../components/BookingUi';
import {
  categoryLabel,
  longDate,
  shortDate,
  timeFormat,
  type Concert,
} from '../features/booking/demoEvents';
import { useCatalog, useCommerce } from '../features/booking/bookingApi';
import type { SeatCategory } from '../types/venue';

function hasText(text: string, term: string) {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .replace(/đ/g, 'd');
  return normalize(text).includes(normalize(term.trim()));
}

function SaleBadge({ event }: { event: Concert }) {
  return (
    <Badge tone={event.status === 'open' ? 'cyan' : 'gold'}>
      {event.status === 'open'
        ? 'Mở đặt chỗ demo'
        : event.status === 'closed'
          ? 'Đã đóng đặt chỗ'
          : 'Sắp mở đặt chỗ'}
    </Badge>
  );
}

function EventCard({ event }: { event: Concert }) {
  const overrides = useCommerce((state) => state.prices[event.id]);
  const price = Math.min(...Object.values({ ...event.prices, ...overrides }));
  return (
    <Card className="sv-event-card">
      <Link
        href={`/events/${event.id}`}
        className="sv-event-image"
        aria-label={`Xem ${event.name}`}
      >
        <img src={event.poster} alt="" loading="lazy" />
        <SaleBadge event={event} />
      </Link>
      <div className="sv-event-body">
        <h3>
          <Link href={`/events/${event.id}`}>{event.name}</Link>
        </h3>
        <p>
          <CalendarDays size={15} />
          {shortDate.format(new Date(event.date))} ·{' '}
          {timeFormat.format(new Date(event.date))}
        </p>
        <p>
          <MapPin size={15} />
          {event.city}
        </p>
        <div className="sv-event-tail">
          <span>
            Từ <PriceDisplay amount={price} />
          </span>
          <Link href={`/events/${event.id}`} className="sv-button sv-quiet">
            Chi tiết <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </Card>
  );
}

function EventCatalog({ separate }: { separate: boolean }) {
  const concerts = useCatalog((state) => state.events);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');
  const filtered = concerts.filter(
    (event) =>
      hasText(`${event.name} ${event.artist}`, query) &&
      (!city || event.city === city) &&
      (!date || event.date.slice(0, 10) === date),
  );
  const grouped = separate
    ? [
        {
          title: 'Đang mở đặt chỗ demo',
          events: filtered.filter((event) => event.status === 'open'),
        },
        {
          title: 'Sắp diễn ra',
          events: filtered.filter((event) => event.status === 'upcoming'),
        },
      ]
    : [{ title: 'Tất cả sự kiện', events: filtered }];
  return (
    <section id="events" className="sv-catalog">
      <div className="sv-filters" aria-label="Bộ lọc sự kiện">
        <SearchInput
          id="event-search"
          label="Tìm sự kiện"
          placeholder="Tên concert hoặc nghệ sĩ"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select
          id="event-city"
          label="Địa điểm"
          value={city}
          onChange={(event) => setCity(event.target.value)}
        >
          <option value="">Mọi địa điểm</option>
          {concerts.map((event) => (
            <option key={event.city}>{event.city}</option>
          ))}
        </Select>
        <InputDate value={date} onChange={setDate} />
      </div>
      {!filtered.length && (
        <EmptyState title="Không tìm thấy sự kiện">
          <p>Thử thay đổi tên, địa điểm hoặc ngày.</p>
        </EmptyState>
      )}
      {grouped
        .filter((group) => group.events.length)
        .map((group) => (
          <section key={group.title} className="sv-event-section">
            <h2>{group.title}</h2>
            <div className="sv-event-grid">
              {group.events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>
        ))}
    </section>
  );
}

function InputDate({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="sv-field" htmlFor="event-date">
      <span>Ngày diễn ra</span>
      <input
        id="event-date"
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function HomePage() {
  const events = useCatalog((state) => state.events);
  const featured =
    events.find(({ id }) => id === 'midnight-frequencies') ?? events[0];
  if (!featured)
    return (
      <main id="main-content" className="sv-wrap sv-page">
        <EmptyState title="Chưa có concert" />
      </main>
    );
  return (
    <main id="main-content" className="sv-wrap sv-home">
      <section className="sv-hero">
        <img
          src={featured.poster}
          alt="Sân khấu concert với chùm sáng tím và xanh"
          fetchPriority="high"
        />
        <div className="sv-hero-copy">
          <Badge tone="purple">Concert demo · Chọn ghế 3D</Badge>
          <h1>
            {featured.id === 'midnight-frequencies' ? (
              <>
                Midnight
                <br />
                Frequencies
              </>
            ) : (
              featured.name
            )}
          </h1>
          <p>Khám phá sân khấu và thử góc nhìn từ ghế của bạn.</p>
          <div className="sv-hero-meta">
            <span>
              <CalendarDays size={16} />
              {shortDate.format(new Date(featured.date))}
            </span>
            <span>
              <MapPin size={16} />
              {featured.city}
            </span>
          </div>
          <Link
            href={`/events/${featured.id}`}
            className="sv-button sv-primary"
          >
            Khám phá concert <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <EventCatalog separate />
      <section className="sv-immersive sv-card">
        <div>
          <Box size={26} />
          <h2>Biết mình sẽ nhìn thấy gì trước khi chọn ghế</h2>
          <p>
            Xoay sơ đồ arena, tìm khu vực và xem sân khấu từ đúng tầm mắt của
            ghế trong mô hình 3D.
          </p>
          <Link
            href="/events/midnight-frequencies/booking"
            className="sv-button sv-quiet"
          >
            Thử chọn ghế 3D <ArrowRight size={16} />
          </Link>
        </div>
        <img
          src={`${import.meta.env.BASE_URL}posters/arena-preview.webp`}
          alt="Mô hình arena và các khu ghế trong StageView"
          loading="lazy"
        />
      </section>
    </main>
  );
}

export function EventsPage() {
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <h1>Khám phá sự kiện</h1>
      <p className="sv-muted">Lịch concert hư cấu để trải nghiệm StageView.</p>
      <EventCatalog separate={false} />
    </main>
  );
}

export function EventDetail({ event }: { event: Concert }) {
  const date = new Date(event.date);
  const overrides = useCommerce((state) => state.prices[event.id]);
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <Link className="sv-back" href="/events">
        ← Tất cả sự kiện
      </Link>
      <section className="sv-detail-hero">
        <img src={event.poster} alt="" />
        <div className="sv-hero-copy">
          <SaleBadge event={event} />
          <h1>{event.name}</h1>
          <p>
            {longDate.format(date)} · {timeFormat.format(date)}
          </p>
          <p>
            <MapPin size={17} /> {event.venue}, {event.city}
          </p>
          {event.status === 'open' ? (
            <Link
              href={`/events/${event.id}/booking`}
              className="sv-button sv-primary"
            >
              <Box size={18} /> Chọn ghế 3D
            </Link>
          ) : (
            <Badge tone="gold">Chưa mở chọn ghế</Badge>
          )}
        </div>
      </section>
      <div className="sv-detail-grid">
        <Card>
          <h2>Về concert</h2>
          <p>{event.description}</p>
          <dl className="sv-facts">
            <div>
              <dt>Nghệ sĩ demo</dt>
              <dd>{event.artist}</dd>
            </div>
            <div>
              <dt>Thể loại</dt>
              <dd>{event.genre}</dd>
            </div>
          </dl>
          <h3>Quy định tham dự trong bản demo</h3>
          <ul className="sv-bullets">
            <li>Chọn tối đa 6 ghế trong một đơn.</li>
            <li>Sử dụng dữ liệu mẫu khi điền thông tin.</li>
            <li>Vé mô phỏng không dùng để vào cửa.</li>
          </ul>
        </Card>
        <Card>
          <h2>Hạng vé</h2>
          <p>
            {event.status === 'open'
              ? 'Có thể chọn ghế và đặt vé demo.'
              : 'Mức giá dự kiến khi mở đặt chỗ demo.'}
          </p>
          <dl className="sv-facts">
            {(Object.keys(event.prices) as SeatCategory[]).map((category) => (
              <div key={category}>
                <dt>{categoryLabel[category]}</dt>
                <dd>
                  <PriceDisplay
                    amount={overrides?.[category] ?? event.prices[category]}
                  />
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </main>
  );
}
