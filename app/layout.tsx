import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import "./globals.css";
import { AuthGate } from "@/components/AuthGate";
import { RoleGate } from "@/components/RoleGate";
import { CompactTitle } from "@/components/CompactTitle";
import { BottomNav } from "@/components/BottomNav";
import { ConfirmHost } from "@/components/ConfirmSheet";
import { SideRail } from "@/components/SideRail";
import { OfflineBanner } from "@/components/OfflineBanner";
import { TopBar } from "@/components/TopBar";
import { SimDateBanner } from "@/components/SimDateBanner";
import { PreviewBanner } from "@/components/PreviewBanner";
import { OfflineSync } from "@/components/OfflineSync";
import { GuestVisitPing } from "@/components/guests/GuestVisitPing";
import { RegisterSW } from "@/components/RegisterSW";
import { ThemeSync } from "@/components/ThemeSync";
import { ViewportPin } from "@/components/ViewportPin";
import { CaptureFab } from "@/components/capture/CaptureFab";
import { sovevFont } from "@/components/sovev/font";
import { strings } from "@/lib/strings";
import { THEME_BOOT_SCRIPT, THEME_COLORS } from "@/lib/theme";
import { FLAG_BOOT_SCRIPT } from "@/lib/flags";

// Rubik since the "קרם חם" redesign (24/11/2026), replacing Heebo. The
// variable file (one per subset, every weight), so the lighter scale in
// globals.css (bold = 500, extrabold = 600) needs no extra downloads.
const rubik = Rubik({
  subsets: ["hebrew", "latin"],
  variable: "--font-rubik",
  display: "swap",
});

export const metadata: Metadata = {
  // Each route sets its own title (strings.pageTitles); this appends the app
  // name to it. `default` is what an unnamed route falls back to.
  title: {
    default: strings.appName,
    template: `%s · ${strings.appName}`,
  },
  description: strings.appDescription,
  manifest: "/manifest.webmanifest",
  // Google Search Console ownership of the vercel.app home page, required by
  // Google's OAuth brand verification (public token, not a secret).
  verification: { google: "W7cDtThoNAzhe2G-dtBWy-UNIgBRc81Uv_SvVxBySD8" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: strings.appName,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme is set by the head script before hydration, hence
    // suppressHydrationWarning on <html> only.
    <html lang="he" dir="rtl" className={`${rubik.variable} ${sovevFont.variable} h-full overflow-hidden antialiased`} suppressHydrationWarning>
      <head>
        {/* Runs before first paint: picks light/dark from the saved choice or the
            OS, so a dark-mode phone never flashes cream on open (F7). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {/* ?test=flagA,flagB - per-device feature testing (lib/flags.ts). */}
        <script dangerouslySetInnerHTML={{ __html: FLAG_BOOT_SCRIPT }} />
        {/* The first data and photo requests start their connection while the
            page loads (30/11/2026). Anonymous: supabase-js and the service
            worker's photo fetches both go without credentials. */}
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} crossOrigin="anonymous" />
        )}
      </head>
      {/* The body never scrolls: it is exactly one screen tall and <main> is
          the only scroller. With the document scrolling and the bottom bar
          position:fixed, iOS WebKit could leave the visual viewport offset
          after its toolbars or keyboard moved, so the bar floated up and a
          screen of blank paper opened below it. Focusing a text field can still
          scroll the window on iOS; ViewportPin scrolls it back once the
          keyboard closes. */}
      <body className="relative flex h-dvh flex-col overflow-hidden bg-paper pt-[env(safe-area-inset-top)] text-ink">
        <PreviewBanner />
        <SimDateBanner />
        <OfflineBanner />
        <TopBar />
        {/* ps at lg leaves room for the fixed rail, which sits at the
            inline-start (right) edge. The bottom room for the floating bar
            is set in globals.css (--nav-room), so a chat screen can drop it. */}
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:pb-0 lg:ps-[216px]">
          <AuthGate>
            <RoleGate>{children}</RoleGate>
          </AuthGate>
        </main>
        <BottomNav />
        <CompactTitle />
        <SideRail />
        <ConfirmHost />
        <OfflineSync />
        <GuestVisitPing />
        <RegisterSW />
        <ThemeSync />
        <ViewportPin />
        <CaptureFab />
      </body>
    </html>
  );
}
