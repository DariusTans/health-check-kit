import Script from 'next/script';
export default function RootLayout({ children }) {
  return (<html><body>{children}
    <Script src="https://www.googletagmanager.com/gtag/js?id=G-FAKE" />
  </body></html>);
}
