import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ders Portalı | Üniversite Ders Yönetimi",
  description: "WEB 203 üniversite ders yönetim sistemi.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
