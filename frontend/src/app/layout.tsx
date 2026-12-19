import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CustomCursor } from '../components/ui/CustomCursor';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Verivo — Monad üzerinde fatura takibi',
  description:
    'Verivo, bir B2B faturanın onaydan ödemeye kadar geçirdiği aşamaları ve mükerrer kayıt kontrolünü Monad Testnet üzerinde gösterir.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Unbounded:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="aurora-bg min-h-screen bg-[#04060d] font-sans text-white antialiased selection:bg-[#1951fc]/45 selection:text-white">
        <CustomCursor />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
