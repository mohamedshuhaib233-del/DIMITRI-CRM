import type { Metadata, Viewport } from 'next';
import { Inter, Cormorant_Garamond } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-serif',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#455230',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'DIMITRI DESIGN SCHOOL',
  applicationName: 'DIMITRI DESIGN SCHOOL',
  description:
    'Multi-branch Education Institution CRM & Management System for Nilambur, Calicut, and Edakkara branches.',
  manifest: '/manifest.webmanifest?v=2',
  icons: {
    icon: [
      { url: '/favicon.png?v=2', sizes: '64x64', type: 'image/png' },
      { url: '/icons/icon-192.png?v=2', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png?v=2', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/favicon.png?v=2'],
    apple: [{ url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'DIMITRI',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable}`}>
      <body className="font-sans min-h-screen bg-cream-off text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
