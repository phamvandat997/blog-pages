import './globals.css';
import { Inter_Tight, Cormorant_Garamond, IBM_Plex_Mono } from 'next/font/google';
import Nav from './components/Nav';

// Bộ font cho giao diện "Aether" ở trang listing (self-host qua next/font).
const interTight = Inter_Tight({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-inter-tight',
  display: 'swap',
});
const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex',
  display: 'swap',
});

export const metadata = {
  title: 'DevBlog — Blog cộng đồng lập trình',
  description: 'Chia sẻ kiến thức lập trình cho cộng đồng',
};

const themeScript = `
(function () {
  try {
    var t = localStorage.getItem('theme');
    if (!t) t = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="vi"
      data-theme="dark"
      suppressHydrationWarning
      className={`${interTight.variable} ${cormorant.variable} ${plexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Nav />
        <main className="container">{children}</main>
        <footer className="footer">DevBlog — chia sẻ kiến thức cho cộng đồng lập trình</footer>
      </body>
    </html>
  );
}
