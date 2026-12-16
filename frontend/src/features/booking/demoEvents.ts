import type { SeatCategory } from '../../types/venue';

export interface Concert {
  id: string;
  name: string;
  genre: string;
  artist: string;
  date: string;
  city: string;
  venue: string;
  poster: string;
  status: 'open' | 'upcoming' | 'closed';
  description: string;
  prices: Record<SeatCategory, number>;
}

const poster = (name: string) =>
  `${import.meta.env?.BASE_URL ?? '/'}posters/${name}.webp`;

export const concerts: Concert[] = [
  {
    id: 'midnight-frequencies',
    name: 'Midnight Frequencies',
    genre: 'Electronic · Live set',
    artist: 'Nova Circuit',
    date: '2027-03-20T20:00:00+07:00',
    city: 'TP. Hồ Chí Minh',
    venue: 'StageView Arena',
    poster: poster('midnight'),
    status: 'open',
    description:
      'Một đêm nhạc điện tử với sân khấu ánh sáng đa lớp, những bản phối mới và live set của Nova Circuit.',
    prices: { VIP: 3200000, PREMIUM: 1850000, STANDARD: 950000 },
  },
  {
    id: 'neon-sessions',
    name: 'Neon Sessions',
    genre: 'Synth-pop · Live band',
    artist: 'The Neon Collective',
    date: '2027-04-17T19:30:00+07:00',
    city: 'Hà Nội',
    venue: 'StageView Arena',
    poster: poster('neon'),
    status: 'open',
    description:
      'Synth-pop và nhạc sống gặp nhau trong một đêm diễn đầy màu sắc của The Neon Collective.',
    prices: { VIP: 2700000, PREMIUM: 1550000, STANDARD: 790000 },
  },
  {
    id: 'afterglow-live',
    name: 'Afterglow Live',
    genre: 'Indie pop · Acoustic',
    artist: 'Afterglow Club',
    date: '2027-05-08T19:00:00+07:00',
    city: 'Đà Nẵng',
    venue: 'StageView Arena',
    poster: poster('afterglow'),
    status: 'upcoming',
    description:
      'Một đêm indie pop và acoustic lấy cảm hứng từ những giờ cuối cùng của hoàng hôn.',
    prices: { VIP: 2150000, PREMIUM: 1300000, STANDARD: 690000 },
  },
];

export const concertById = new Map(
  concerts.map((concert) => [concert.id, concert]),
);
export const categoryLabel: Record<SeatCategory, string> = {
  VIP: 'VIP',
  PREMIUM: 'Premium',
  STANDARD: 'Tiêu chuẩn',
};
export const sectionLabel: Record<string, string> = {
  'vip-floor': 'Sàn VIP',
  'premium-floor': 'Sàn Premium',
  'left-grandstand': 'Khán đài trái',
  'right-grandstand': 'Khán đài phải',
  'rear-grandstand': 'Khán đài sau',
};
export const priceFormat = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});
export const longDate = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'full',
  timeZone: 'Asia/Ho_Chi_Minh',
});
export const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});
export const shortDate = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});
