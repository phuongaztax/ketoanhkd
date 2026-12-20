import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Be_Vietnam_Pro({ variable: "--font-be-vietnam", subsets: ["vietnamese", "latin"], weight: ["400", "500", "600", "700"] });
const mono = JetBrains_Mono({ variable: "--font-mono-num", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "KT HKD — Phần mềm kế toán hộ kinh doanh",
  description: "Phần mềm nội bộ làm sổ sách và khai thuế cho hộ kinh doanh",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
