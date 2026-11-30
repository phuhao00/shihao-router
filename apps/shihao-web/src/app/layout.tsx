import "./layers.css";
import "./globals.css";
import type { Metadata } from "next";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Shihao Router",
  description: "Consumer AI gateway by Shihao Router",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-astryx-theme="shihao">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
