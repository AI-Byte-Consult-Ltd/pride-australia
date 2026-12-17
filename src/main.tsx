import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n/config";
import { isNativeApp } from "./lib/platform";

// The app opens at "/". Pick its real start screen before the first render, so the
// website home page never flashes: the feed when signed in, the cover screen otherwise.
if (isNativeApp && window.location.pathname === "/" && !window.location.search && !window.location.hash) {
  let signedIn = false;
  try {
    signedIn = Object.keys(window.localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
  } catch {
    // storage unavailable: show the cover screen
  }
  window.history.replaceState(null, "", signedIn ? "/dashboard" : "/app-start");
}

createRoot(document.getElementById("root")!).render(<App />);
