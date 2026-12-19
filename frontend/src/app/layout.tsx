import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

// Temporary minimal root layout shell — İso may replace with full layout/theme.
export const metadata: Metadata = {
  title: 'TrustInvoice — Monad B2B Invoice Factoring',
  description:
    'Kanonik mükerrerlik engelli, ~0.6s Monad kesinlikli ters açık artırma ve zincir üstü kredi itibarı protokolü.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <body className="min-h-screen bg-[#07070D] text-zinc-100 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
