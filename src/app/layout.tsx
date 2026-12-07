import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Noto_Sans_TC } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
});

const notoSansTC = Noto_Sans_TC({
  subsets: ['latin'],
  weight: ['400', '500', '700', '900'],
  variable: '--font-noto-tc',
});

export const metadata: Metadata = {
  title: "SoHin's Home — 智慧家庭生活中心",
  description:
    '整合家庭庫存採買 (Bring!/AnyList)、家務週期 (Sweepy)、每日記帳與月報 (Copilot Money) 及個人健身追蹤 (Hevy) 的全端 PWA 應用。',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: "SoHin's Home",
  },
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#0A0B0E',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-TW" data-theme="dark" className={`dark ${plusJakarta.variable} ${notoSansTC.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
