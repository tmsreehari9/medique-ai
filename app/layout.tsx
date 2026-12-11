import "./globals.css";
import { SpeedInsights } from '@vercel/speed-insights/next';

export const metadata = { title: "MediQueue Hospital" };
export default function Layout({ children }: any) {
  return (
    <html lang="en">
      <body>
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
