import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aibyteconsult.pride",
  appName: "PRIDE Social",
  // the site build without website-only files (see scripts/prepare-app.mjs)
  webDir: "dist-app",
  android: {
    path: "native/android",
  },
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: "#1a1033",
    },
    SystemBars: {
      // the web content stays between the status and navigation bars (no viewport-fit=cover)
      insetsHandling: "css",
      style: "DARK",
    },
  },
};

export default config;
