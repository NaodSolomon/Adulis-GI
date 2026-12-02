import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Adulis Growth Intelligence",
  description: "Private internal application. Foundation build.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
