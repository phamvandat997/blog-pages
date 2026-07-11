import './globals.css';
import Nav from './components/Nav';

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
    <html lang="vi" data-theme="dark" suppressHydrationWarning>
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
