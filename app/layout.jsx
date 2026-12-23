import { Analytics } from "@vercel/analytics/react";
import ConditionalLayout from "./components/ConditionalLayout";
import "./globals.css";

export const metadata = {
  title: "Ballpitt",
  description:
    "Share one chat link. Ballpitt's AI assistant answers visitors, asks your questions and emails you the conversation.",
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="antialiased font-satoshi">
        <ConditionalLayout>{children}</ConditionalLayout>
        <Analytics />
      </body>
    </html>
  );
}
