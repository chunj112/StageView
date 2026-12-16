import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Button, ErrorState, LoadingState } from '../components/BookingUi';
import { Footer, Navbar } from '../components/SiteChrome';
import {
  apiEnabled,
  displayApiError,
  useCatalog,
  useCommerce,
} from '../features/booking/bookingApi';
import { AccountPage, ProfilePage } from '../pages/AccountPages';
import { AdminPage } from '../pages/AdminPage';
import { EventDetail, EventsPage, HomePage } from '../pages/EventPages';
import {
  CheckInPage,
  LiveTicketPage,
  LiveTicketsPage,
  MockPaymentPage,
  PaymentAdminPage,
  usePaymentMode,
} from '../pages/Phase07Pages';
import {
  CheckoutPage,
  MyTicketsPage,
  PaymentPage,
  SuccessPage,
  TicketPage,
} from '../pages/OrderPages';
import { Link, routeParts, useRoute } from './router';

const BookingPage = lazy(() =>
  import('../pages/BookingPage').then(({ BookingPage }) => ({
    default: BookingPage,
  })),
);
const DevelopmentPreview = lazy(() =>
  import('../pages/DevelopmentPreview').then(({ DevelopmentPreview }) => ({
    default: DevelopmentPreview,
  })),
);
const LiveAdminPage = lazy(() =>
  import('../pages/LiveAdminPage').then(({ LiveAdminPage }) => ({
    default: LiveAdminPage,
  })),
);

function Missing({ title = 'Không tìm thấy trang' }: { title?: string }) {
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <ErrorState title={title}>
        <Link href="/events" className="sv-button sv-primary">
          Khám phá sự kiện
        </Link>
      </ErrorState>
    </main>
  );
}
function NeedSession() {
  return (
    <main id="main-content" className="sv-wrap sv-page">
      <ErrorState title="Đăng nhập tài khoản test">
        <Link href="/login" className="sv-button sv-primary">
          Đăng nhập
        </Link>
      </ErrorState>
    </main>
  );
}
function OrderRoute({
  id,
  page,
}: {
  id: string;
  page: 'checkout' | 'payment' | 'success';
}) {
  const session = useCommerce((state) => state.session);
  const user = useCommerce((state) => state.user);
  const order = useCommerce((state) => state.orders[id]);
  const paymentMode = usePaymentMode(apiEnabled && page === 'payment');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!apiEnabled || !user) return;
    let active = true;
    void useCommerce
      .getState()
      .getOrder(id)
      .catch((reason) => {
        if (active) setError(displayApiError(reason));
      });
    return () => {
      active = false;
    };
  }, [id, user]);
  if (apiEnabled && (session === 'idle' || session === 'loading'))
    return <LoadingState />;
  if (apiEnabled && !user) return <NeedSession />;
  if (error || (!apiEnabled && !order))
    return <Missing title={error || 'Không tìm thấy đơn demo'} />;
  if (!order) return <LoadingState label="Đang tải đơn từ máy chủ…" />;
  if (apiEnabled && page === 'payment' && paymentMode === undefined)
    return <LoadingState label="Đang tải phương thức thanh toán…" />;
  return page === 'checkout' ? (
    <CheckoutPage order={order} />
  ) : page === 'payment' ? (
    paymentMode === 'mock' ? (
      <MockPaymentPage order={order} />
    ) : (
      <PaymentPage order={order} />
    )
  ) : (
    <SuccessPage order={order} />
  );
}

function Routes({ parts }: { parts: string[] }) {
  const [base, id, action, extra] = parts;
  const catalog = useCatalog((state) => state.events);
  const catalogStatus = useCatalog((state) => state.status);
  const user = useCommerce((state) => state.user);
  const session = useCommerce((state) => state.session);
  const paymentMode = usePaymentMode(
    apiEnabled && ['tickets', 'my-tickets', 'check-in', 'admin'].includes(base),
  );
  if ((!base || base === 'events') && catalogStatus !== 'ready') {
    if (catalogStatus !== 'error')
      return <LoadingState label="Đang tải concert…" />;
    return (
      <main id="main-content" className="sv-wrap sv-page">
        <ErrorState title="Không thể tải sự kiện từ API local">
          <Button
            className="sv-primary"
            onClick={() => void useCatalog.getState().refresh()}
          >
            Thử lại
          </Button>
        </ErrorState>
      </main>
    );
  }
  if (!base) return <HomePage />;
  if (base === 'events' && parts.length <= 3) {
    if (!id) return <EventsPage />;
    const event = catalog.find((item) => item.id === id);
    if (!event) return <Missing title="Không tìm thấy concert" />;
    if (!action) return <EventDetail event={event} />;
    if (action === 'booking')
      return event.status === 'open' ? (
        <BookingPage event={event} key={event.id} />
      ) : (
        <EventDetail event={event} />
      );
  }
  if ((base === 'checkout' || base === 'payment') && id && parts.length === 2)
    return <OrderRoute id={id} page={base} key={id + base} />;
  if (base === 'booking' && id === 'success' && action && !extra)
    return <OrderRoute id={action} page="success" key={action} />;
  if (base === 'login' && !id) return <AccountPage key="login" />;
  if (base === 'register' && !id)
    return <AccountPage key="register" registration />;
  if (base === 'profile' && !id)
    return <ProfilePage key={user?.id ?? 'guest'} />;
  if (base === 'check-in' || (base === 'admin' && id === 'payments')) {
    if (session === 'loading' || session === 'idle') return <LoadingState />;
    if (!user) return <NeedSession />;
    if (paymentMode === undefined) return <LoadingState />;
    if (paymentMode !== 'mock')
      return <Missing title="Chức năng Phase 07 chưa được bật" />;
    if (base === 'check-in' && ['ADMIN', 'CHECKIN_STAFF'].includes(user.role))
      return <CheckInPage />;
    if (base === 'admin' && user.role === 'ADMIN') return <PaymentAdminPage />;
    return <Missing title="Tài khoản không có quyền truy cập" />;
  }
  if (base === 'admin' && !id) {
    if (!apiEnabled) return <AdminPage />;
    if (session === 'loading' || session === 'idle') return <LoadingState />;
    if (!user) return <NeedSession />;
    return user.role === 'ADMIN' ? (
      <LiveAdminPage paymentTools={paymentMode === 'mock'} />
    ) : (
      <Missing title="Tài khoản không có quyền quản trị" />
    );
  }
  if (
    (base === 'my-tickets' && !id) ||
    (base === 'tickets' && id && parts.length === 2)
  ) {
    if (apiEnabled && (session === 'idle' || session === 'loading'))
      return <LoadingState />;
    if (apiEnabled && !user) return <NeedSession />;
    if (apiEnabled && paymentMode === undefined) return <LoadingState />;
    if (paymentMode === 'mock')
      return base === 'my-tickets' ? (
        <LiveTicketsPage />
      ) : (
        <LiveTicketPage id={id} />
      );
    return base === 'my-tickets' ? <MyTicketsPage /> : <TicketPage id={id} />;
  }
  return <Missing />;
}

export function App() {
  const route = useRoute();
  const parts = routeParts(route);
  const preview = parts[0] === 'preview' && parts.length === 1;
  const booking = parts[0] === 'events' && parts[2] === 'booking';
  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!preview) {
      void useCatalog.getState().refresh();
      void useCommerce.getState().hydrate();
    }
  }, [preview]);
  useEffect(() => {
    document.title = preview
      ? 'StageView · Development Preview'
      : 'StageView · Đặt vé concert test';
    const frame = requestAnimationFrame(() => {
      const main = shell.current?.querySelector<HTMLElement>('main');
      if (main) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [route, preview]);
  if (preview)
    return (
      <Suspense fallback={<LoadingState />}>
        <DevelopmentPreview />
      </Suspense>
    );
  return (
    <div className="sv-site" ref={shell}>
      <a href="#main-content" className="sv-skip">
        Đến nội dung chính
      </a>
      <Navbar />
      <Suspense fallback={<LoadingState label="Đang tải…" />}>
        <Routes parts={parts} />
      </Suspense>
      {!booking && <Footer />}
    </div>
  );
}
