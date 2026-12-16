import { ArrowRight, Ticket, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, navigate } from '../app/router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Toast,
} from '../components/BookingUi';
import {
  apiEnabled,
  displayApiError,
  safeNext,
  useCommerce,
} from '../features/booking/bookingApi';
import type { DemoCustomer } from '../features/booking/demoBooking';
import {
  blankCustomer,
  customerErrors,
  CustomerFields,
  normalizeCustomer,
} from './OrderPages';

export function AccountPage({
  registration = false,
}: {
  registration?: boolean;
}) {
  const [value, setValue] = useState(blankCustomer);
  const [errors, setErrors] = useState<Partial<DemoCustomer>>({});
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const next = safeNext(location.search);
  const nextQuery =
    next === '/profile' ? '' : `?next=${encodeURIComponent(next)}`;
  async function submit(event: FormEvent) {
    event.preventDefault();
    const validation = customerErrors(value, registration);
    if (apiEnabled && !value.email.trim().toLowerCase().endsWith('.test'))
      validation.email = 'Dùng email mẫu kết thúc bằng .test.';
    setErrors(validation);
    setNotice('');
    const invalidPassword =
      apiEnabled &&
      (password.length < 10 || new TextEncoder().encode(password).length > 72);
    setPasswordError(
      invalidPassword
        ? 'Dùng mật khẩu test dài từ 10 ký tự, tối đa 72 byte.'
        : '',
    );
    if (Object.values(validation).some(Boolean) || invalidPassword || busy)
      return;
    setBusy(true);
    try {
      const person = normalizeCustomer(
        registration ? value : { ...value, name: 'Khách demo' },
      );
      await useCommerce.getState().authenticate(person, password, registration);
      setPassword('');
      navigate(next);
    } catch (error) {
      setNotice(displayApiError(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main-content" className="sv-wrap sv-page sv-auth">
      <Card>
        <Badge tone="purple">
          {apiEnabled ? 'Tài khoản test cục bộ' : 'Tài khoản demo'}
        </Badge>
        <h1>{registration ? 'Đăng ký demo' : 'Đăng nhập demo'}</h1>
        <p>
          {apiEnabled
            ? 'Dùng email .test, số điện thoại và mật khẩu giả lập dành riêng cho môi trường này.'
            : 'Dùng thông tin mẫu. StageView không yêu cầu mật khẩu trong luồng này.'}
        </p>
        <form
          className="sv-form"
          noValidate
          onSubmit={(event) => void submit(event)}
        >
          <CustomerFields
            value={value}
            update={setValue}
            errors={errors}
            full={registration}
            prefix="account"
          />
          {apiEnabled && (
            <Input
              id="account-password"
              label="Mật khẩu test"
              type="password"
              autoComplete="off"
              value={password}
              error={passwordError}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          {notice && <Toast>{notice}</Toast>}
          <Button className="sv-primary sv-full" type="submit" busy={busy}>
            {registration ? 'Tạo hồ sơ demo' : 'Vào tài khoản demo'}{' '}
            <ArrowRight size={16} />
          </Button>
        </form>
        <Link
          className="sv-back"
          href={(registration ? '/login' : '/register') + nextQuery}
        >
          {registration ? 'Về đăng nhập' : 'Tạo hồ sơ demo'}
        </Link>
      </Card>
    </main>
  );
}

export function ProfilePage() {
  const { profile, setProfile, session } = useCommerce();
  const [draft, setDraft] = useState(profile ?? blankCustomer);
  const [errors, setErrors] = useState<Partial<DemoCustomer>>({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const validation = customerErrors(draft);
    setErrors(validation);
    setNotice('');
    if (Object.values(validation).some(Boolean) || busy) return;
    setBusy(true);
    try {
      await setProfile(normalizeCustomer(draft));
      setNotice(
        apiEnabled ? 'Đã lưu hồ sơ test.' : 'Đã lưu hồ sơ trong phiên.',
      );
    } catch (error) {
      setNotice(displayApiError(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main-content" className="sv-wrap sv-page sv-auth">
      <h1>Tài khoản của tôi</h1>
      {!profile ? (
        <EmptyState
          title={
            session === 'error'
              ? 'Không thể kết nối API tài khoản'
              : 'Bạn chưa mở tài khoản demo'
          }
        >
          <Link className="sv-button sv-primary" href="/login">
            <User size={17} /> Đăng nhập demo
          </Link>
          <Link className="sv-button sv-quiet" href="/register">
            Đăng ký demo
          </Link>
        </EmptyState>
      ) : (
        <Card>
          <Badge tone="purple">Phiên hiện tại</Badge>
          <h2>Hồ sơ demo</h2>
          <form
            className="sv-form"
            noValidate
            onSubmit={(event) => void submit(event)}
          >
            <CustomerFields
              value={draft}
              update={setDraft}
              errors={errors}
              full
              prefix="profile"
              lockEmail={apiEnabled}
            />
            <Button className="sv-primary" type="submit" busy={busy}>
              Lưu hồ sơ
            </Button>
            {notice && <Toast>{notice}</Toast>}
          </form>
          <div className="sv-form-actions">
            <Link href="/my-tickets" className="sv-button sv-quiet">
              <Ticket size={16} /> Vé của tôi
            </Link>
            <Button
              className="sv-quiet"
              onClick={() =>
                void useCommerce
                  .getState()
                  .logout()
                  .then(() => navigate('/login'))
                  .catch((error) => setNotice(displayApiError(error)))
              }
            >
              Thoát hồ sơ demo
            </Button>
          </div>
        </Card>
      )}
    </main>
  );
}
