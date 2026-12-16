import { Box, Menu, Ticket } from 'lucide-react';
import { useState } from 'react';
import { Link, useRoute } from '../app/router';
import { Drawer, IconButton } from './BookingUi';

function Brand() {
  return (
    <Link href="/" className="sv-brand" aria-label="StageView · Trang chủ">
      <span>
        <Box size={22} />
      </span>
      StageView
    </Link>
  );
}

export function Navbar() {
  const route = useRoute();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="sv-nav">
      <div className="sv-nav-inner">
        <Brand />
        <nav className="sv-menu" aria-label="Điều hướng chính">
          <Link href="/" aria-current={route === '/' ? 'page' : undefined}>
            Trang chủ
          </Link>
          <Link
            href="/events"
            aria-current={route.startsWith('/events') ? 'page' : undefined}
          >
            Sự kiện
          </Link>
        </nav>
        <div className="sv-nav-end">
          <Link href="/my-tickets" className="sv-tickets-link">
            <Ticket size={17} /> Vé của tôi
          </Link>
          <Link href="/profile" className="sv-account">
            Tài khoản
          </Link>
          <IconButton
            className="sv-nav-toggle"
            icon={Menu}
            label="Mở điều hướng"
            onClick={() => setOpen(true)}
          />
        </div>
        {open && (
          <Drawer title="Điều hướng StageView" onClose={close}>
            <nav className="sv-drawer-links">
              <Link href="/" onClick={close}>
                Trang chủ
              </Link>
              <Link href="/events" onClick={close}>
                Sự kiện
              </Link>
              <Link href="/my-tickets" onClick={close}>
                Vé của tôi
              </Link>
              <Link href="/profile" onClick={close}>
                Tài khoản
              </Link>
            </nav>
          </Drawer>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="sv-footer">
      <div className="sv-nav-inner">
        <Brand />
        <span>Sự kiện, đơn đặt chỗ và vé đều là dữ liệu demo.</span>
        <Link href="/admin">Quản trị demo</Link>
      </div>
    </footer>
  );
}
