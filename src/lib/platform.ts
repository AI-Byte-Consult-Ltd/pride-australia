import { Capacitor } from "@capacitor/core";

/** True in the bundle made for the app (`vite build --mode app`): web payment code is left out of it. */
export const IS_APP_BUILD = import.meta.env.MODE === "app";

/** True inside the Android (or iOS) app built with Capacitor; false on the website. */
export const isNativeApp = Capacitor.isNativePlatform();

/** Public address of the social network. Inside the app window.location.origin is https://localhost. */
export const SITE_ORIGIN = "https://pride.aibyteconsult.com";

/** Origin to put into links that leave the device (emails, shared links, referral links). */
export const publicOrigin = () => (isNativeApp ? SITE_ORIGIN : window.location.origin);

/** Which store the running build came from: digital payments outside the store are hidden in store builds. */
export const storeKind: "web" | "play" | "appstore" = isNativeApp
  ? Capacitor.getPlatform() === "ios"
    ? "appstore"
    : "play"
  : "web";
