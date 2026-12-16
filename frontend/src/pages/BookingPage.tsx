import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Box,
  Crosshair,
  Eye,
  Grid2X2,
  List,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, navigate } from '../app/router';
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  Checkbox,
  Drawer,
  IconButton,
  PriceDisplay,
  SearchInput,
  SeatStatus,
  Select,
  Stepper,
  Toast,
  Tooltip,
} from '../components/BookingUi';
import { seatCategoryColors } from '../config/venueConfig';
import {
  categoryLabel,
  priceFormat,
  sectionLabel,
  shortDate,
  type Concert,
} from '../features/booking/demoEvents';
import { ticketOffer } from '../features/booking/demoBooking';
import {
  apiEnabled,
  ApiError,
  displayApiError,
  useCommerce,
} from '../features/booking/bookingApi';
import { useLiveInventory } from '../features/booking/useLiveInventory';
import { SeatList, SeatMap } from '../features/booking/SeatMap';
import {
  defaultSeatFilters,
  filterSeats,
  type Offer,
  type SeatFilters,
} from '../features/booking/seatFilters';
import { useCameraState } from '../features/venue3d/camera/cameraStateMachine';
import { stageDistance } from '../features/venue3d/camera/seatedPose';
import { useAssetStatus } from '../features/venue3d/assets/useArenaAsset';
import { GraphicsControl } from '../features/venue3d/graphics/GraphicsControl';
import { VenueViewport } from '../features/venue3d/scene/VenueViewport';
import { seatById } from '../features/venue3d/seating/demoInventory';
import {
  seatsByInstance,
  venueLayout,
} from '../features/venue3d/seating/venueLayout';
import {
  seatLimit,
  useSeatSelectionStore,
} from '../stores/useSeatSelectionStore';
import type { Seat, SeatCategory } from '../types/venue';

type MapMode = '3d' | '2d' | 'list';
const modes = [
  { id: '3d', label: '3D', icon: Box },
  { id: '2d', label: '2D', icon: Grid2X2 },
  { id: 'list', label: 'Danh sách', icon: List },
] as const;
const visibilityLabels = {
  Clear: 'Thông thoáng',
  'Partial obstruction': 'Che một phần',
  Obstructed: 'Bị che',
  Unknown: 'Chưa xác định',
};
const sectionName = (id: string) => sectionLabel[id] ?? id;
let previousEvent: string | undefined;

function Filters({
  filters,
  onChange,
}: {
  filters: SeatFilters;
  onChange: (filters: SeatFilters) => void;
}) {
  const set = <K extends keyof SeatFilters>(key: K, value: SeatFilters[K]) =>
    onChange({ ...filters, [key]: value });
  return (
    <div className="sv-seat-filters">
      <SearchInput
        id="seat-code"
        label="Mã ghế"
        placeholder="Ví dụ: vip-floor-A-1-1"
        value={filters.code}
        onChange={(event) => set('code', event.target.value)}
      />
      <Select
        id="seat-section-filter"
        label="Khu vực"
        value={filters.section}
        onChange={(event) => set('section', event.target.value)}
      >
        <option value="">Tất cả khu vực</option>
        {venueLayout.sections.map(({ id }) => (
          <option key={id} value={id}>
            {sectionName(id)}
          </option>
        ))}
      </Select>
      <Select
        id="seat-category"
        label="Hạng vé"
        value={filters.category}
        onChange={(event) =>
          set('category', event.target.value as SeatCategory | '')
        }
      >
        <option value="">Mọi hạng</option>
        {(Object.keys(categoryLabel) as SeatCategory[]).map((key) => (
          <option key={key} value={key}>
            {categoryLabel[key]}
          </option>
        ))}
      </Select>
      <Select
        id="seat-budget"
        label="Mức giá"
        value={filters.budget}
        onChange={(event) => set('budget', Number(event.target.value))}
      >
        <option value={0}>Mọi mức giá</option>
        <option value={1000000}>Tối đa 1 triệu ₫</option>
        <option value={2000000}>Tối đa 2 triệu ₫</option>
        <option value={3000000}>Tối đa 3 triệu ₫</option>
      </Select>
      <Select
        id="seat-adjacent"
        label="Ghế liền nhau"
        value={filters.adjacent}
        onChange={(event) => set('adjacent', Number(event.target.value))}
      >
        <option value={1}>Không yêu cầu</option>
        {[2, 3, 4, 5, 6].map((count) => (
          <option value={count} key={count}>
            {count} ghế
          </option>
        ))}
      </Select>
      <Checkbox
        label="Chỉ hiện ghế còn trống"
        checked={filters.available}
        onChange={(event) => set('available', event.target.checked)}
      />
      <Button className="sv-quiet" onClick={() => onChange(defaultSeatFilters)}>
        Xóa bộ lọc
      </Button>
    </div>
  );
}

function SeatInfo({ seat, offer }: { seat: Seat; offer: Offer }) {
  const visibility = useSeatSelectionStore((state) => state.visibility);
  return (
    <>
      <div className="sv-seat-name">
        <strong data-seat-id={seat.id}>{seat.id}</strong>
        <SeatStatus status={offer.status} />
      </div>
      <p>
        {sectionName(seat.sectionId)} · Hàng {seat.row} · Ghế {seat.number}
      </p>
      <dl className="sv-facts">
        <div>
          <dt>{categoryLabel[seat.category]}</dt>
          <dd>
            <PriceDisplay amount={offer.price} />
          </dd>
        </div>
        <div>
          <dt>Đến điểm biểu diễn</dt>
          <dd>{stageDistance(seat).toFixed(1).replace('.', ',')} m</dd>
        </div>
        {visibility?.id === seat.id && (
          <div>
            <dt>Tầm nhìn mô phỏng</dt>
            <dd>{visibilityLabels[visibility.result]}</dd>
          </div>
        )}
      </dl>
    </>
  );
}

export function BookingPage({ event }: { event: Concert }) {
  const [preferredMode, setMode] = useState<MapMode>('3d');
  const [supported, setSupported] = useState(true);
  const [filters, setFilters] = useState(defaultSeatFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [theater, setTheater] = useState(false);
  const expanded = fullscreen || theater;
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now);
  const viewport = useRef<HTMLElement>(null);
  const booking = useCommerce();
  const live = useLiveInventory(event.id);
  const holdAttempt = useRef<{ signature: string; key: string } | null>(null);
  const holdPending = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const selection = useSeatSelectionStore();
  const camera = useCameraState((state) => state.view);
  const moving = useCameraState((state) => state.moving);
  const asset = useAssetStatus((state) => state.lineArray);
  const mode = !supported && preferredMode === '3d' ? 'list' : preferredMode;
  const seated = mode === '3d' && camera.mode === 'SEAT_VIEW';

  useEffect(() => {
    if (previousEvent !== event.id) {
      useSeatSelectionStore.setState({
        focusedId: null,
        order: [],
        hover: null,
        visibility: null,
        notice: '',
      });
      previousEvent = event.id;
    }
  }, [event.id]);
  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => {
    if (apiEnabled) return;
    const active = Object.values(booking.orders).filter(
      (order) =>
        order.eventId === event.id &&
        order.status !== 'paid' &&
        order.expiresAt > now,
    );
    const next = Math.min(...active.map((order) => order.expiresAt));
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(0, next - Date.now() + 10),
    );
    return () => window.clearTimeout(timer);
  }, [booking.orders, event.id, now]);

  useEffect(() => {
    if (!theater) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]'))
        setTheater(false);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [theater]);

  const offers = useMemo(() => {
    if (apiEnabled) return live.rows;
    const result = new Map<string, Offer>();
    for (const seat of seatsByInstance) {
      const offer = ticketOffer(booking, event.id, seat.id, now);
      if (offer) result.set(seat.id, offer);
    }
    return result;
  }, [booking, event.id, now, live.rows]);
  const matching = useMemo(
    () => filterSeats(filters, offers),
    [filters, offers],
  );
  const matches = useMemo(
    () => new Set(matching.map((seat) => seat.id)),
    [matching],
  );
  const seat = selection.focusedId
    ? seatById.get(selection.focusedId)
    : undefined;
  const offer = seat ? offers.get(seat.id) : undefined;
  const unavailable = selection.order.some(
    (id) => offers.get(id)?.status !== 'AVAILABLE',
  );
  const inventoryBlocked = apiEnabled && !live.ready;
  const availability = useMemo(
    () => new Map(Array.from(offers, ([id, data]) => [id, data.status])),
    [offers],
  );
  const hovered =
    selection.hover && mode === '3d' && !seated
      ? seatById.get(selection.hover.id)
      : undefined;
  const hoverOffer = hovered && offers.get(hovered.id);
  const total = selection.order.reduce(
    (sum, id) => sum + (offers.get(id)?.price ?? 0),
    0,
  );

  function preview(id: string) {
    selection.focus(id);
    setMode('3d');
    setSheet(false);
    useCameraState.getState().preview(id);
  }
  function choose(id: string) {
    selection.focus(id);
    setNotice('');
  }
  function confirm() {
    if (!seat || offer?.status !== 'AVAILABLE') return;
    if (selection.order.includes(seat.id)) {
      selection.remove(seat.id);
      setNotice('Đã bỏ ghế khỏi đơn demo.');
      return;
    }
    if (selection.order.length >= seatLimit) {
      setNotice('Mỗi đơn demo chọn tối đa 6 ghế.');
      return;
    }
    selection.add(seat.id, true);
    setNotice('Đã thêm ghế vào đơn demo.');
  }
  async function continueOrder() {
    if (
      holdPending.current ||
      inventoryBlocked ||
      !selection.order.length ||
      unavailable
    )
      return;
    if (apiEnabled && !booking.user) {
      navigate('/login?next=' + encodeURIComponent(location.pathname));
      return;
    }
    holdPending.current = true;
    setSubmitting(true);
    try {
      const ids = apiEnabled
        ? selection.order.map((id) => live.rows.get(id)?.eventSeatId ?? '')
        : selection.order;
      const signature = JSON.stringify([event.id, [...ids].sort()]);
      if (holdAttempt.current?.signature !== signature)
        holdAttempt.current = { signature, key: crypto.randomUUID() };
      const order = await booking.createOrder(
        event.id,
        ids,
        holdAttempt.current.key,
      );
      if (!order) {
        setNotice('Có ghế vừa đổi trạng thái. Hãy kiểm tra lại danh sách ghế.');
        return;
      }
      holdAttempt.current = null;
      selection.clear();
      navigate(`/checkout/${order.id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        navigate('/login?next=' + encodeURIComponent(location.pathname));
      } else {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        )
          holdAttempt.current = null;
        setNotice(displayApiError(error));
        live.refresh();
      }
    } finally {
      holdPending.current = false;
      setSubmitting(false);
    }
  }
  function chooseSection(id: string) {
    setFilters({ ...filters, section: id });
    if (mode === '3d') {
      if (id) useCameraState.getState().section(id);
      else useCameraState.getState().overview();
    }
  }
  async function screenMode() {
    if (theater) {
      setTheater(false);
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    setTheater(true);
    try {
      await viewport.current?.requestFullscreen();
      if (document.fullscreenElement === viewport.current) setTheater(false);
    } catch {
      // Keep the viewport overlay when native fullscreen is denied.
    }
  }
  function nextSeat(direction: number) {
    const ids = selection.order;
    if (!ids.length) return;
    const index = ids.indexOf(seat?.id ?? '');
    preview(
      ids[
        index < 0
          ? direction > 0
            ? 0
            : ids.length - 1
          : (index + direction + ids.length) % ids.length
      ],
    );
  }

  const selectedAction =
    seat && offer?.status === 'AVAILABLE'
      ? selection.order.includes(seat.id)
        ? 'Bỏ ghế'
        : 'Xác nhận ghế'
      : '';
  const seatActions = seat ? (
    <div className="sv-seat-actions">
      {supported && !seated && (
        <Button className="sv-quiet" onClick={() => preview(seat.id)}>
          <Eye size={16} /> Xem góc nhìn
        </Button>
      )}
      <Button
        className="sv-primary"
        onClick={confirm}
        disabled={!selectedAction}
      >
        {selectedAction || 'Ghế không khả dụng'}
      </Button>
    </div>
  ) : null;

  const summary: ReactNode = (
    <>
      <h2>Đơn đặt vé demo</h2>
      {selection.order.length === 0 ? (
        <p className="sv-muted">Chưa có ghế đã xác nhận.</p>
      ) : (
        <ul className="sv-cart-seats">
          {selection.order.map((id) => (
            <li key={id}>
              <button
                type="button"
                className="sv-inline"
                onClick={() => (supported ? preview(id) : choose(id))}
              >
                {id}
              </button>
              <PriceDisplay amount={offers.get(id)?.price ?? 0} />
              <IconButton
                icon={X}
                label={`Bỏ ghế ${id}`}
                onClick={() => selection.remove(id)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="sv-order-total">
        <span>
          Tổng tiền · {selection.order.length}/{seatLimit} ghế
        </span>
        <PriceDisplay amount={total} />
      </div>
      <Button
        className="sv-primary sv-full"
        disabled={!selection.order.length || inventoryBlocked || unavailable}
        busy={submitting}
        onClick={() => void continueOrder()}
      >
        Tiếp tục đặt vé <ArrowRight size={16} />
      </Button>
    </>
  );

  return (
    <main id="main-content" className="sv-booking">
      <div className="sv-booking-head">
        <div>
          <Link href={`/events/${event.id}`} className="sv-back">
            <ArrowLeft size={15} /> Chi tiết concert
          </Link>
          <h1>{event.name}</h1>
          <p>
            {shortDate.format(new Date(event.date))} · {event.venue},{' '}
            {event.city}
          </p>
        </div>
        <Stepper step={0} />
      </div>
      {apiEnabled && !live.ready && (
        <div className="sv-booking-live" role="status">
          {live.error || 'Đang đồng bộ tồn kho ghế…'}{' '}
          {live.error && <Button onClick={live.refresh}>Thử lại</Button>}
        </div>
      )}
      {unavailable && selection.order.length > 0 && live.ready && (
        <div className="sv-booking-live" role="alert">
          Có ghế trong đơn đã bị giữ hoặc bán. Hãy bỏ ghế đó để tiếp tục.
        </div>
      )}
      <div className="sv-booking-grid">
        <section
          className={theater ? 'sv-viewer sv-viewer-overlay' : 'sv-viewer'}
          ref={viewport}
          aria-label="Khu vực chọn ghế"
        >
          <div className="sv-viewer-head">
            <div className="sv-modes" aria-label="Chế độ sơ đồ">
              {modes.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  className="sv-quiet"
                  aria-pressed={mode === id}
                  disabled={id === '3d' && !supported}
                  onClick={() => {
                    setMode(id);
                    if (id !== '3d' && camera.mode === 'SEAT_VIEW')
                      useCameraState.getState().back();
                  }}
                >
                  <Icon size={16} />
                  {label}
                </Button>
              ))}
            </div>
            <div className="sv-viewer-tools">
              <Button
                className="sv-quiet"
                onClick={() => setFilterOpen(true)}
                title="Mở bộ lọc"
              >
                <SlidersHorizontal size={16} /> Bộ lọc
              </Button>
              <IconButton
                label={expanded ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                icon={Maximize}
                onClick={() => void screenMode()}
              />
            </div>
          </div>
          <div
            className={`sv-viewer-stage ${mode === 'list' ? 'sv-show-list' : ''}`}
          >
            <div
              className={`sv-canvas ${mode === '3d' ? '' : 'sv-canvas-hidden'}`}
              aria-hidden={mode !== '3d'}
              inert={mode !== '3d'}
            >
              <VenueViewport
                matching={matches}
                availability={apiEnabled ? availability : undefined}
                vietnamese
                onUnavailable={() => setSupported(false)}
              />
              {mode === '3d' && (
                <div className="sv-viewer-badge" role="status">
                  <Badge tone="purple">
                    {moving
                      ? 'Đang chuyển góc nhìn'
                      : seated
                        ? `Góc nhìn · ${camera.seatId}`
                        : camera.mode === 'SECTION'
                          ? sectionName(camera.sectionId)
                          : 'Toàn cảnh arena'}
                  </Badge>
                </div>
              )}
              {hovered && hoverOffer && selection.hover && (
                <div
                  className="sv-booking-hover"
                  style={{
                    left: `min(${selection.hover.x + 12}px, 100% - 218px)`,
                    top: `min(${selection.hover.y + 13}px, 100% - 98px)`,
                  }}
                >
                  <Tooltip>
                    <strong>{hovered.id}</strong>
                    <span>
                      {sectionName(hovered.sectionId)} · Hàng {hovered.row} ·
                      Ghế {hovered.number}
                    </span>
                    <span>
                      {priceFormat.format(hoverOffer.price)} ·{' '}
                      <SeatStatus status={hoverOffer.status} />
                    </span>
                  </Tooltip>
                </div>
              )}
              {mode === '3d' && asset?.phase === 'loading' && (
                <p className="arena-asset-status" role="status">
                  Đang tải mô hình loa
                  {asset.percent == null ? '…' : ` · ${asset.percent}%`}
                </p>
              )}
              {mode === '3d' && asset?.phase === 'fallback' && (
                <p className="arena-asset-status" role="status">
                  Đang dùng mô hình loa dự phòng
                </p>
              )}
            </div>
            {mode === '2d' && (
              <SeatMap
                key={filters.section}
                section={filters.section}
                focused={selection.focusedId}
                order={selection.order}
                matches={matches}
                offers={offers}
                onSeat={choose}
              />
            )}
            {mode === 'list' && (
              <>
                {!supported && (
                  <p className="sv-fallback" role="status">
                    WebGL không khả dụng. Bạn có thể chọn ghế bằng danh sách
                    hoặc sơ đồ 2D.
                  </p>
                )}
                <SeatList
                  matching={matching}
                  offers={offers}
                  focused={selection.focusedId}
                  order={selection.order}
                  onSeat={choose}
                />
              </>
            )}
          </div>
          <div className="sv-camera-bar">
            {mode === '3d' &&
              (seated ? (
                <>
                  <Button
                    className="sv-quiet"
                    onClick={useCameraState.getState().back}
                  >
                    <ArrowLeft size={16} /> Quay lại sơ đồ
                  </Button>
                  <Button
                    className="sv-quiet"
                    onClick={useCameraState.getState().aim}
                  >
                    <Crosshair size={16} /> Đặt lại hướng nhìn
                  </Button>
                  {selection.order.length > 0 && (
                    <>
                      <IconButton
                        label="Ghế trước"
                        icon={ArrowLeft}
                        onClick={() => nextSeat(-1)}
                      />
                      <IconButton
                        label="Ghế tiếp theo"
                        icon={ArrowRight}
                        onClick={() => nextSeat(1)}
                      />
                    </>
                  )}
                </>
              ) : (
                <>
                  <Button
                    className="sv-quiet"
                    onClick={() => useCameraState.getState().overview(false)}
                  >
                    <Box size={16} /> Toàn cảnh
                  </Button>
                  <IconButton
                    label="Nhìn từ trên"
                    icon={Scan}
                    onClick={() => useCameraState.getState().overview(true)}
                  />
                  <IconButton
                    label="Phóng to 3D"
                    icon={Plus}
                    onClick={() => useCameraState.getState().zoom(0.79)}
                  />
                  <IconButton
                    label="Thu nhỏ 3D"
                    icon={Minus}
                    onClick={() => useCameraState.getState().zoom(1.26)}
                  />
                  <IconButton
                    label="Đặt lại camera"
                    icon={RotateCcw}
                    onClick={() => useCameraState.getState().overview()}
                  />
                </>
              ))}
            {mode === '3d' && <GraphicsControl vietnamese />}
            {!seated && (
              <Select
                label="Khu vực"
                id="booking-section"
                value={filters.section}
                onChange={(value) => chooseSection(value.target.value)}
              >
                <option value="">Mọi khu vực</option>
                {venueLayout.sections.map(({ id }) => (
                  <option key={id} value={id}>
                    {sectionName(id)}
                  </option>
                ))}
              </Select>
            )}
            <p>
              {seated
                ? 'Kéo để nhìn xung quanh · Tầm nhìn là mô phỏng'
                : mode === '3d'
                  ? 'Kéo để xoay · Cuộn hoặc chụm hai ngón để zoom'
                  : mode === '2d'
                    ? 'Kéo để di chuyển · Dùng nút zoom hoặc chụm hai ngón'
                    : `${matching.length} ghế phù hợp`}
            </p>
          </div>
        </section>

        <aside className="sv-booking-side">
          <Card>
            <h2>{seated ? 'Góc nhìn tại ghế' : 'Thông tin ghế'}</h2>
            {seat && offer ? (
              <>
                <SeatInfo seat={seat} offer={offer} />
                {seatActions}
              </>
            ) : (
              <p className="sv-muted">
                Chọn một ghế trên sơ đồ để xem giá và góc nhìn.
              </p>
            )}
          </Card>
          <Card>
            <h2>Hạng ghế</h2>
            <ul className="sv-legend">
              {(Object.keys(seatCategoryColors) as SeatCategory[]).map(
                (category) => (
                  <li key={category}>
                    <span
                      style={{ backgroundColor: seatCategoryColors[category] }}
                    />
                    {categoryLabel[category]}
                  </li>
                ),
              )}
            </ul>
            <p className="sv-muted" role="status">
              {matching.length} ghế phù hợp
            </p>
          </Card>
          <Card>{summary}</Card>
          {notice && <Toast>{notice}</Toast>}
        </aside>
      </div>
      <div className="sv-mobile-actions">
        <Button className="sv-quiet" onClick={() => setSheet(true)}>
          <ArrowDown size={15} />{' '}
          {seat ? 'Chi tiết ghế' : `Đã chọn ${selection.order.length} ghế`}
        </Button>
        {seat && !seated && supported && (
          <IconButton
            label="Xem góc nhìn ghế trên điện thoại"
            icon={Eye}
            onClick={() => preview(seat.id)}
          />
        )}
        {selectedAction && !selection.order.includes(seat?.id ?? '') ? (
          <Button className="sv-primary" onClick={confirm}>
            {selectedAction}
          </Button>
        ) : (
          <Button
            className="sv-primary"
            disabled={
              !selection.order.length || inventoryBlocked || unavailable
            }
            busy={submitting}
            onClick={() => void continueOrder()}
          >
            Tiếp tục đặt vé
          </Button>
        )}
        {notice && (
          <span className="sv-mobile-notice" role="status">
            {notice}
          </span>
        )}
      </div>
      {sheet && (
        <BottomSheet title="Ghế và đơn đặt vé" onClose={() => setSheet(false)}>
          {seat && offer && (
            <>
              <SeatInfo seat={seat} offer={offer} />
              {seatActions}
            </>
          )}
          {summary}
          {notice && <Toast>{notice}</Toast>}
        </BottomSheet>
      )}
      {filterOpen && (
        <Drawer title="Bộ lọc ghế" onClose={() => setFilterOpen(false)}>
          <Filters filters={filters} onChange={setFilters} />
          <Button
            className="sv-primary sv-full"
            onClick={() => setFilterOpen(false)}
          >
            Xem {matching.length} ghế phù hợp
          </Button>
        </Drawer>
      )}
    </main>
  );
}
