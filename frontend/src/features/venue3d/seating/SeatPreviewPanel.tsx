import { CheckCircle2, CircleX, Clock3, Eye, ShieldOff, X } from 'lucide-react';
import {
  seatLimit,
  useSeatSelectionStore,
} from '../../../stores/useSeatSelectionStore';
import type { SeatStatus } from '../../../types/venue';
import { useCameraState } from '../camera/cameraStateMachine';
import { stageDistance } from '../camera/seatedPose';
import { demoInventory, money, seatById, seatLabel } from './demoInventory';

const statusDetails = {
  AVAILABLE: { label: 'Available', icon: CheckCircle2 },
  HELD: { label: 'Held', icon: Clock3 },
  SOLD: { label: 'Sold', icon: CircleX },
  BLOCKED: { label: 'Blocked', icon: ShieldOff },
};

function SeatStatusLabel({ status }: { status: SeatStatus }) {
  const { label, icon: Icon } = statusDetails[status];
  return (
    <span className="seat-status" data-status={status}>
      <Icon size={14} />
      {label}
    </span>
  );
}

function preview(id: string) {
  useSeatSelectionStore.getState().focus(id);
  useCameraState.getState().preview(id);
}

export function SeatTooltip() {
  const hover = useSeatSelectionStore((state) => state.hover);
  if (!hover) return null;
  const seat = seatById.get(hover.id);
  const ticket = demoInventory.get(hover.id);
  if (!seat || !ticket) return null;
  return (
    <aside
      className="seat-tooltip"
      role="tooltip"
      style={{
        left: `min(${hover.x + 13}px, max(8px, 100% - 227px))`,
        top: `min(${hover.y + 14}px, 100% - 105px)`,
      }}
    >
      <strong>{seat.id}</strong>
      <span>{seatLabel(seat)}</span>
      <span>
        {money.format(ticket.price)} <SeatStatusLabel status={ticket.status} />
      </span>
    </aside>
  );
}

export function MobileSeatSummary() {
  const id = useSeatSelectionStore((state) => state.focusedId);
  const seated = useCameraState((state) => state.view.mode === 'SEAT_VIEW');
  const ticket = id ? demoInventory.get(id) : undefined;

  if (!id || !ticket || seated) return null;
  return (
    <div
      className="mobile-seat-summary"
      aria-label="Selected seat quick actions"
    >
      <div>
        <a href="#seat-selection">{id}</a>
        <span>
          {money.format(ticket.price)}{' '}
          <SeatStatusLabel status={ticket.status} />
        </span>
      </div>
      <button
        type="button"
        className="preview-button reset-button"
        onClick={() => preview(id)}
      >
        <Eye size={15} /> Seat view
      </button>
    </div>
  );
}

export function SeatPreviewPanel() {
  const { focusedId, order, notice, visibility, add, remove, clear } =
    useSeatSelectionStore();
  const view = useCameraState((state) => state.view);
  const seat = focusedId ? seatById.get(focusedId) : undefined;
  const ticket = focusedId ? demoInventory.get(focusedId) : undefined;
  const inOrder = seat ? order.includes(seat.id) : false;
  const result = visibility?.id === seat?.id ? visibility?.result : 'Unknown';
  const total = order.reduce(
    (sum, id) => sum + (demoInventory.get(id)?.price ?? 0),
    0,
  );

  return (
    <section
      id="seat-selection"
      className="seat-panel"
      aria-label="Seat selection"
    >
      <h2>Selected seat</h2>
      {seat && ticket ? (
        <div className="focused-seat" aria-live="polite">
          <div className="seat-title">
            <strong data-seat-id={seat.id}>{seat.id}</strong>
            <SeatStatusLabel status={ticket.status} />
          </div>
          <p>{seatLabel(seat)}</p>
          <dl className="seat-facts">
            <div>
              <dt>{seat.category}</dt>
              <dd>{money.format(ticket.price)}</dd>
            </div>
            <div>
              <dt>To stage target</dt>
              <dd>{stageDistance(seat).toFixed(1)} m</dd>
            </div>
            <div>
              <dt>Estimated sightline</dt>
              <dd>{result}</dd>
            </div>
          </dl>
          <p className="seat-disclaimer">Based on obstacles in the 3D model.</p>
          <div className="seat-buttons">
            <button
              type="button"
              className="preview-button reset-button"
              onClick={() => preview(seat.id)}
            >
              <Eye size={15} /> View from seat
            </button>
            <button
              type="button"
              className="preview-button"
              disabled={ticket.status !== 'AVAILABLE'}
              onClick={() => (inOrder ? remove(seat.id) : add(seat.id))}
            >
              {inOrder ? 'Remove from order' : 'Add to order'}
            </button>
          </div>
        </div>
      ) : (
        <p className="seat-disclaimer">
          Select a seat in the arena to see its details.
        </p>
      )}
      <div className="order-header">
        <h2>
          Demo order{' '}
          <span>
            {order.length}/{seatLimit}
          </span>
        </h2>
        {order.length > 0 && (
          <button type="button" className="text-button" onClick={clear}>
            Clear all
          </button>
        )}
      </div>
      {order.length > 0 && (
        <ul className="seat-order">
          {order.map((id) => (
            <li key={id}>
              <button
                type="button"
                className="text-button order-preview"
                aria-label={`Preview ${id}`}
                aria-current={
                  view.mode === 'SEAT_VIEW' && view.seatId === id
                    ? 'true'
                    : undefined
                }
                onClick={() => preview(id)}
              >
                <Eye size={14} />
                {id}
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Remove ${id}`}
                onClick={() => remove(id)}
              >
                <X size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="order-total">
        <span>Estimated total</span>
        <strong>{money.format(total)}</strong>
      </div>
      {notice && (
        <p className="seat-notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}

export function SeatNavigation() {
  const view = useCameraState((state) => state.view);
  const order = useSeatSelectionStore((state) => state.order);
  if (
    view.mode !== 'SEAT_VIEW' ||
    !order.length ||
    (order.length === 1 && order[0] === view.seatId)
  )
    return null;
  const index = order.indexOf(view.seatId);

  function step(direction: number) {
    const next =
      index < 0
        ? direction > 0
          ? 0
          : order.length - 1
        : (index + direction + order.length) % order.length;
    preview(order[next]);
  }
  return (
    <>
      <button type="button" className="preview-button" onClick={() => step(-1)}>
        Previous seat
      </button>
      <button type="button" className="preview-button" onClick={() => step(1)}>
        Next seat
      </button>
    </>
  );
}
