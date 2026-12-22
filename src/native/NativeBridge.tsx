import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";
import { WifiOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { closeTopWindow } from "@/lib/backStack";
import { isNativeApp, SITE_ORIGIN } from "@/lib/platform";
import { confirmOpenPurchases } from "@/native/billing";
import { initPush, registerPush, unregisterPush } from "@/native/push";

/** Screens where the Android back button leaves the app instead of going back. */
const ROOT_PATHS = new Set(["/", "/app-start", "/dashboard"]);

const siteHost = new URL(SITE_ORIGIN).host;

/** A path inside the app for links to our own site, or null for any other address. */
function inAppPath(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href, window.location.href);
  } catch {
    return null;
  }
  if (url.origin === window.location.origin || url.host === siteHost) {
    return url.pathname + url.search + url.hash;
  }
  return null;
}

function openOutside(href: string) {
  const url = new URL(href, window.location.href);
  if (url.protocol === "http:" || url.protocol === "https:") {
    void Browser.open({ url: url.toString() });
  } else {
    // mailto:, tel: and similar are handed to the system
    window.location.href = url.toString();
  }
}

/** After the Google Play sheet closes, the purchase itself gets this long to reach the server first. */
const PURCHASE_CHECK_DELAY_MS = 4000;

let started = false;

/**
 * Native behaviour of the Android app: start screen, back button, links, status bar, offline banner.
 * Renders nothing on the website.
 */
const NativeBridgeInner = () => {
  const navigate = useNavigate();
  const [offline, setOffline] = useState(false);
  const { user, loading } = useAuth();
  const userId = user?.id;

  // First launch of this process (the start screen itself is chosen in main.tsx).
  useEffect(() => {
    if (started) return;
    started = true;
    // light status bar icons on the dark app background
    void SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => undefined);
    void SplashScreen.hide().catch(() => undefined);
    initPush(navigate).catch((error) => console.error("Push setup failed:", error));
  }, [navigate]);

  // Push notifications follow the account: this phone is registered after sign-in, forgotten after sign-out.
  useEffect(() => {
    if (loading) return;
    (userId ? registerPush() : unregisterPush()).catch((error) => console.error("Push registration failed:", error));
  }, [userId, loading]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      const anchor = (event.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
      const path = inAppPath(anchor.href);
      if (path !== null) {
        // our own site, also full https://pride.aibyteconsult.com/... links: stay in the app
        if (anchor.target === "_blank" || new URL(anchor.href).host === siteHost) {
          event.preventDefault();
          navigate(path);
        }
        return;
      }
      event.preventDefault();
      openOutside(anchor.href);
    };
    document.addEventListener("click", onClick, true);

    const originalOpen = window.open;
    window.open = ((url?: string | URL) => {
      if (!url) return null;
      const href = url.toString();
      const path = inAppPath(href);
      if (path !== null) navigate(path);
      else openOutside(href);
      return null;
    }) as typeof window.open;

    const back = CapApp.addListener("backButton", () => {
      if (closeTopWindow()) return;
      if (ROOT_PATHS.has(window.location.pathname) || window.history.length <= 1) {
        void CapApp.minimizeApp();
      } else {
        window.history.back();
      }
    });

    // App Links: https://pride.aibyteconsult.com/... opened from email or another app
    const deepLink = CapApp.addListener("appUrlOpen", ({ url }) => {
      const path = inAppPath(url);
      if (path === null) return;
      if (/[#?&](access_token|code|token_hash|error_description)=/.test(path)) {
        // email confirmation / password reset: reload so Supabase reads the session from the URL
        window.location.href = path;
      } else {
        navigate(path);
      }
    });

    // a Google Play purchase the server has not confirmed yet is sent again
    void confirmOpenPurchases();
    let purchaseCheck: number | undefined;
    const active = CapApp.addListener("appStateChange", ({ isActive }) => {
      window.clearTimeout(purchaseCheck);
      if (isActive) purchaseCheck = window.setTimeout(() => void confirmOpenPurchases(), PURCHASE_CHECK_DELAY_MS);
    });

    void Network.getStatus().then((s) => setOffline(!s.connected));
    const net = Network.addListener("networkStatusChange", (s) => {
      setOffline(!s.connected);
      if (s.connected) void confirmOpenPurchases();
    });

    return () => {
      document.removeEventListener("click", onClick, true);
      window.open = originalOpen;
      void back.then((h) => h.remove());
      void deepLink.then((h) => h.remove());
      void net.then((h) => h.remove());
      void active.then((h) => h.remove());
      window.clearTimeout(purchaseCheck);
    };
  }, [navigate]);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-black"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.5rem)" }}
    >
      <WifiOff className="h-4 w-4" aria-hidden="true" />
      You are offline. The feed will update when the connection is back.
    </div>
  );
};

const NativeBridge = () => (isNativeApp ? <NativeBridgeInner /> : null);

export default NativeBridge;
