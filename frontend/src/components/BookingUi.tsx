import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  CircleMinus,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import type { SeatStatus as Status } from '../types/venue';
import { priceFormat } from '../features/booking/demoEvents';

export function Button({
  className = '',
  busy,
  disabled,
  children,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      {...props}
      type={type}
      disabled={busy || disabled}
      aria-busy={busy}
      className={`sv-button ${className}`}
    >
      {busy && <span className="sv-spinner" />}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
}) {
  return (
    <Button
      {...props}
      className={`sv-icon ${props.className ?? ''}`}
      aria-label={label}
      title={label}
    >
      <Icon size={18} />
    </Button>
  );
}

export function Input({
  label,
  error,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  id: string;
}) {
  return (
    <label className="sv-field" htmlFor={id}>
      <span>{label}</span>
      <input
        {...props}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <span className="sv-error" id={`${id}-error`}>
          {error}
        </span>
      )}
    </label>
  );
}
export function Select({
  label,
  id,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string }) {
  return (
    <label className="sv-field" htmlFor={id}>
      <span>{label}</span>
      <select {...props} id={id}>
        {children}
      </select>
    </label>
  );
}
export function SearchInput(props: Omit<Parameters<typeof Input>[0], 'type'>) {
  return (
    <div className="sv-search">
      <Search size={17} />
      <Input {...props} type="search" />
    </div>
  );
}
export function Checkbox({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="sv-check">
      <input {...props} type="checkbox" />
      <span>{label}</span>
    </label>
  );
}
export function Radio({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className="sv-check">
      <input {...props} type="radio" />
      <span>{label}</span>
    </label>
  );
}
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`sv-badge sv-badge-${tone}`}>{children}</span>;
}
export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`sv-card ${className}`}>{children}</section>;
}
export function Skeleton() {
  return <div className="sv-skeleton" aria-hidden="true" />;
}
export function LoadingState({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div className="sv-loading" role="status">
      <p>{label}</p>
      <Skeleton />
    </div>
  );
}
export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <Card className="sv-state">
      <h2>{title}</h2>
      {children}
    </Card>
  );
}
export function ErrorState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div role="alert">
      <EmptyState title={title}>{children}</EmptyState>
    </div>
  );
}
export function Toast({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="sv-toast">
      {children}
    </p>
  );
}
export function Tooltip({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} role="tooltip" className="sv-tooltip">
      {children}
    </div>
  );
}
export function PriceDisplay({ amount }: { amount: number }) {
  return <strong className="sv-price">{priceFormat.format(amount)}</strong>;
}
const labels = {
  AVAILABLE: ['Còn trống', CheckCircle2, 'cyan'],
  HELD: ['Đang giữ', Clock3, 'gold'],
  SOLD: ['Đã bán', CircleMinus, 'neutral'],
  BLOCKED: ['Không khả dụng', AlertCircle, 'neutral'],
} as const;
export function SeatStatus({ status }: { status: Status }) {
  const [text, Icon, tone] = labels[status];
  return (
    <Badge tone={tone}>
      <Icon size={13} />
      {text}
    </Badge>
  );
}
export function useRemaining(until: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((until - now) / 1000));
}
export function Countdown({ seconds }: { seconds: number }) {
  return (
    <time className="sv-countdown" aria-label="Thời gian giữ chỗ demo">
      <Clock3 size={16} />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </time>
  );
}
export function Stepper({ step }: { step: number }) {
  return (
    <ol className="sv-stepper" aria-label="Tiến trình đặt vé">
      {['Chọn ghế', 'Thông tin', 'Thanh toán', 'Hoàn tất'].map(
        (label, index) => (
          <li
            key={label}
            aria-current={index === step ? 'step' : undefined}
            data-complete={index < step}
          >
            <span>{index + 1}</span>
            {label}
          </li>
        ),
      )}
    </ol>
  );
}
function Dialog({
  title,
  onClose,
  children,
  variant,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  variant: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      className={`sv-dialog ${variant}`}
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="sv-dialog-head">
        <h2>{title}</h2>
        <IconButton label="Đóng" icon={X} onClick={onClose} />
      </div>
      {children}
    </dialog>
  );
}
type DialogProps = Omit<Parameters<typeof Dialog>[0], 'variant'>;
export function Modal(props: DialogProps) {
  return <Dialog {...props} variant="sv-modal" />;
}
export function Drawer(props: DialogProps) {
  return <Dialog {...props} variant="sv-drawer" />;
}
export function BottomSheet(props: DialogProps) {
  return <Dialog {...props} variant="sv-sheet" />;
}
