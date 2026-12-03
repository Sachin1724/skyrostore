"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { GA4_ID, META_PIXEL_ID } from "@/lib/ads";

const KEY = "skyro_ad_consent";
const EVENT = "skyro:consent";
type Consent = "granted" | "denied" | null;

function read(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

function useConsent(): [Consent, boolean] {
  const [consent, setConsent] = useState<Consent>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setConsent(read());
    sync();
    setReady(true);
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return [consent, ready];
}

function choose(value: "granted" | "denied") {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Without storage the choice lasts until the next page load; nothing loads in the meantime.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Loads GA4 and/or Meta Pixel only when their ids were set at build time AND the visitor agreed. */
export function AdScripts() {
  const [consent] = useConsent();
  if (consent !== "granted") return null;
  return (
    <>
      {GA4_ID ? (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA4_ID}');`}
          </Script>
        </>
      ) : null}
      {META_PIXEL_ID ? (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
        </Script>
      ) : null}
    </>
  );
}

/** Asks once. Renders nothing when no ad tag is configured or the visitor has already chosen. */
export function ConsentBanner() {
  const [consent, ready] = useConsent();
  if (!GA4_ID && !META_PIXEL_ID) return null;
  if (!ready || consent) return null;
  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-white px-4 py-4 shadow-card"
      style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-[1100px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] text-text-secondary">
          We use Google Analytics and Meta Pixel to see which products people look at and to measure our ads. They load only if you agree.
        </p>
        <div className="flex shrink-0 gap-3">
          <button type="button" onClick={() => choose("denied")} className="min-h-11 rounded-md border border-border-strong px-5 text-[14px] font-semibold text-navy hover:bg-surface-soft">
            Decline
          </button>
          <button type="button" onClick={() => choose("granted")} className="min-h-11 rounded-md bg-brand px-5 text-[14px] font-semibold text-white hover:bg-navy">
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}

/** Footer link so consent can be withdrawn as easily as it was given. Hidden when no ad tag is configured. */
export function CookieSettingsLink() {
  if (!GA4_ID && !META_PIXEL_ID) return null;
  return (
    <button
      type="button"
      onClick={() => {
        try {
          localStorage.removeItem(KEY);
        } catch {}
        window.dispatchEvent(new Event(EVENT));
        // Tags already loaded keep running until the page reloads.
        location.reload();
      }}
      className="hover:text-white"
    >
      Cookie settings
    </button>
  );
}
