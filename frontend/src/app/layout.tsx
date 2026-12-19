import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans, Unbounded } from 'next/font/google';
import type { ReactNode } from 'react';
import { CustomCursor } from '../components/ui/CustomCursor';
import './globals.css';
import { Providers } from './providers';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const unbounded = Unbounded({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-unbounded',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TrustInvoice — Monad B2B Fatura Faktoring',
  description:
    'Kanonik keccak256 parmak iziyle çift fatura engelleme ve ~600 ms canlı ters açık artırma.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`dark ${plusJakartaSans.variable} ${unbounded.variable} ${jetBrainsMono.variable}`}
    >
      <body className="aurora-bg min-h-screen bg-[#04060d] font-sans text-white antialiased selection:bg-[#1951fc]/45 selection:text-white">
        <CustomCursor />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
