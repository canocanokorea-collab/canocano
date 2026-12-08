import type { Metadata, Viewport } from 'next';
import './admin.css';

export const metadata: Metadata = {
  title: {
    absolute: '카노카노 어드민',
  },
  description: '카노카노(CANO CANO) 관리자 대시보드 — 주문·배송·고객 문의·상품 재고·방문자 통계 실시간 관리',
  applicationName: '카노카노 어드민',
  manifest: '/admin-manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: '카노카노',
    statusBarStyle: 'default',
  },
  formatDetection: {
    telephone: false,
    date: false,
    email: false,
    address: false,
  },
  icons: {
    icon: [
      { url: '/admin-icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/admin-icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/admin-icon-192.png',
    apple: [{ url: '/apple-touch-icon-admin.png', sizes: '180x180', type: 'image/png' }],
  },
  alternates: {
    canonical: 'https://canocano.shop/admin',
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#27397d',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell">{children}</div>;
}
