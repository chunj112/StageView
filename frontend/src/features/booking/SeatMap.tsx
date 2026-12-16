import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { seatCategoryColors, venueConfig } from '../../config/venueConfig';
import {
  IconButton,
  PriceDisplay,
  SeatStatus,
} from '../../components/BookingUi';
import type { Seat } from '../../types/venue';
import { seatsByInstance } from '../venue3d/seating/venueLayout';
import { sectionLabel } from './demoEvents';
import type { Offer } from './seatFilters';

type SeatMapProps = {
  section: string;
  matches: Set<string>;
  offers: ReadonlyMap<string, Offer>;
  focused: string | null;
  order: string[];
  onSeat: (id: string) => void;
};

function baseView(section: string) {
  if (!section) return { x: 0, z: 0, width: 66, height: 86 };
  const points = seatsByInstance
    .filter((seat) => seat.sectionId === section)
    .map((seat) => seat.position);
  const xs = points.map(([x]) => x),
    zs = points.map(([, , z]) => z);
  const lowX = Math.min(...xs),
    highX = Math.max(...xs),
    lowZ = Math.min(...zs),
    highZ = Math.max(...zs);
  return {
    x: (highX + lowX) / 2,
    z: (highZ + lowZ) / 2,
    width: highX - lowX + 5,
    height: highZ - lowZ + 5,
  };
}

export function SeatMap({
  section,
  matches,
  offers,
  focused,
  order,
  onSeat,
}: SeatMapProps) {
  const initial = baseView(section);
  const [view, setView] = useState({ x: initial.x, z: initial.z, scale: 1 });
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(
    new Map<number, { x: number; y: number; startX: number; startY: number }>(),
  );
  const didPan = useRef(false);
  const zoom = (ratio: number) =>
    setView((state) => ({
      ...state,
      scale: Math.max(0.6, Math.min(8, state.scale * ratio)),
    }));
  const width = initial.width / view.scale,
    height = initial.height / view.scale;
  const { venue, stage } = venueConfig;

  function down(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    if (!pointers.current.size) didPan.current = false;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
    });
    if (pointers.current.size > 1) didPan.current = true;
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const pointer = pointers.current.get(event.pointerId);
    if (!pointer) return;
    const other = Array.from(pointers.current.entries()).find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    if (
      !didPan.current &&
      Math.hypot(
        event.clientX - pointer.startX,
        event.clientY - pointer.startY,
      ) < 5
    )
      return;
    didPan.current = true;
    if (!svg.current?.hasPointerCapture(event.pointerId))
      svg.current?.setPointerCapture(event.pointerId);
    if (other) {
      const before = Math.hypot(pointer.x - other.x, pointer.y - other.y);
      const after = Math.hypot(
        event.clientX - other.x,
        event.clientY - other.y,
      );
      if (before > 5) zoom(after / before);
    } else {
      const matrix = svg.current?.getScreenCTM();
      if (matrix?.a) {
        const dx = (event.clientX - pointer.x) / matrix.a,
          dz = (event.clientY - pointer.y) / matrix.d;
        setView((state) => ({ ...state, x: state.x - dx, z: state.z - dz }));
      }
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }
  const up = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
  };

  return (
    <div className="sv-seat-map">
      <div className="sv-map-tools">
        <IconButton
          label="Phóng to sơ đồ 2D"
          icon={Plus}
          onClick={() => zoom(1.35)}
        />
        <IconButton
          label="Thu nhỏ sơ đồ 2D"
          icon={Minus}
          onClick={() => zoom(1 / 1.35)}
        />
        <IconButton
          label="Đặt lại sơ đồ 2D"
          icon={RotateCcw}
          onClick={() => setView({ x: initial.x, z: initial.z, scale: 1 })}
        />
      </div>
      <svg
        ref={svg}
        viewBox={`${view.x - width / 2} ${view.z - height / 2} ${width} ${height}`}
        aria-label="Sơ đồ ghế 2D; dùng chế độ Danh sách để chọn ghế bằng bàn phím"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={(event) => {
          if (!svg.current?.hasPointerCapture(event.pointerId)) up(event);
        }}
      >
        <rect
          x={-venue.width / 2}
          y={-venue.length / 2}
          width={venue.width}
          height={venue.length}
          rx={venue.cornerRadius}
          fill="#1a2033"
          stroke="#48526e"
          strokeWidth=".25"
        />
        <rect
          x={-stage.width / 2}
          y={stage.centerZ - stage.depth / 2}
          width={stage.width}
          height={stage.depth}
          rx="1.1"
          fill="#443071"
          stroke="#b18bf4"
          strokeWidth=".24"
        />
        <rect
          x={-stage.runway.width / 2}
          y={stage.centerZ + stage.depth / 2}
          width={stage.runway.width}
          height={stage.runway.endZ - stage.centerZ - stage.depth / 2}
          fill="#443071"
        />
        <text
          x="0"
          y={stage.centerZ + 0.8}
          fill="#e0ccff"
          fontSize="1.7"
          textAnchor="middle"
        >
          SÂN KHẤU
        </text>
        {seatsByInstance.map((seat) => {
          const {
            id,
            position: [x, , z],
          } = seat;
          const active = focused === id || order.includes(id);
          return (
            <circle
              key={id}
              data-map-seat={id}
              cx={x}
              cy={z}
              r={active ? 0.39 : 0.31}
              fill={
                offers.get(id)?.status === 'AVAILABLE'
                  ? seatCategoryColors[seat.category]
                  : '#727e96'
              }
              opacity={active || matches.has(id) ? 1 : 0.19}
              stroke={active ? '#fff' : 'none'}
              strokeWidth=".14"
              onClick={() => {
                if (!didPan.current) onSeat(id);
              }}
            >
              <title>{id}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}

export function SeatList({
  matching,
  offers,
  focused,
  order,
  onSeat,
}: {
  matching: Seat[];
  offers: ReadonlyMap<string, Offer>;
  focused: string | null;
  order: string[];
  onSeat: (id: string) => void;
}) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(matching.length / 24) - 1);
  const current = Math.min(page, last);
  return (
    <div className="sv-seat-list" aria-label="Danh sách ghế">
      {!matching.length ? (
        <p>Không có ghế phù hợp với bộ lọc.</p>
      ) : (
        <ul>
          {matching.slice(current * 24, current * 24 + 24).map((seat) => {
            const offer = offers.get(seat.id);
            return (
              offer && (
                <li key={seat.id}>
                  <button
                    data-list-seat={seat.id}
                    type="button"
                    aria-pressed={focused === seat.id}
                    onClick={() => onSeat(seat.id)}
                  >
                    <span>
                      <strong>{seat.id}</strong>
                      <small>
                        {sectionLabel[seat.sectionId]} · Hàng {seat.row} · Ghế{' '}
                        {seat.number}
                        {order.includes(seat.id) && ' · Đã chọn'}
                      </small>
                    </span>
                    <span>
                      <SeatStatus status={offer.status} />
                      <PriceDisplay amount={offer.price} />
                    </span>
                  </button>
                </li>
              )
            );
          })}
        </ul>
      )}
      {last > 0 && (
        <div className="sv-pages">
          <button
            type="button"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            Trang trước
          </button>
          <span>
            Trang {current + 1}/{last + 1}
          </span>
          <button
            type="button"
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            Trang sau
          </button>
        </div>
      )}
    </div>
  );
}
