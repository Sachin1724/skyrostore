import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter is the closest web match to Apple's SF Pro; optical sizing keeps headings crisp.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-brand",
  display: "swap",
});
import { QuickViewModal } from "@/components/catalog/quick-view-modal";
import { CompareDrawer } from "@/components/catalog/compare-drawer";
import { AnalyticsTracker } from "@/components/analytics/tracker";
import { AdScripts, ConsentBanner } from "@/components/analytics/ad-scripts";
import { ServiceWorkerRegister } from "@/components/pwa/sw-register";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Skyrostore: drone parts and complete UAVs",
    template: "%s | Skyrostore",
  },
  description:
    "Engineering-grade drones, flight hardware, and components for mapping, inspection, agriculture, and custom aerial systems.",
};

// viewport-fit=cover lets fixed bottom bars pad for the home indicator with env(safe-area-inset-bottom);
// the status bar takes the blue of the announcement strip at the top of every page. Zoom stays enabled.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1D6AC2",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN" className={inter.variable}>
      <body>
        {children}
        <QuickViewModal />
        <CompareDrawer />
        <AdScripts />
        <ConsentBanner />
        <ServiceWorkerRegister />
        <Suspense fallback={null}>
          <AnalyticsTracker />
        </Suspense>
      </body>
    </html>
  );
}
