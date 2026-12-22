/*
 * Push notifications of the Android app (Firebase Cloud Messaging).
 * After sign-in the phone's token is saved with the RPC push_register; on sign-out it is removed.
 * The database queues a push for every new row in `notifications`, n8n sends it
 * (supabase/migrations/20261221200000_push_notifications.sql). A tap opens the page in data.path.
 * While the app is open Android shows nothing: the bell in the header updates live instead.
 */
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import i18n from "@/i18n/config";
import { supabase } from "@/integrations/supabase/client";

const TOKEN_KEY = "pride_push_token";
const OFF_KEY = "pride_push_off";
const CHANNEL_ID = "social";
const OFFERS_CHANNEL_ID = "offers";

/** iOS needs an APNs key first, so pushes are Android only for now. */
export const pushSupported = Capacitor.getPlatform() === "android";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the phone registers again on the next start
  }
};

const language = () => (i18n.resolvedLanguage || i18n.language || "en").split("-")[0];

const saveToken = async (token: string) => {
  // sign-out or the settings switch may have won the race with Google's answer
  const { data } = await supabase.auth.getSession();
  if (!data.session || read(OFF_KEY)) return;
  const { error } = await supabase.rpc("push_register", { _token: token, _platform: "android", _lang: language() });
  if (error) console.error("push_register failed:", error.message);
  else write(TOKEN_KEY, token);
};

/** Adds the listeners once per app start. `go` opens a page inside the app. */
export async function initPush(go: (path: string) => void) {
  if (!pushSupported) return;
  await PushNotifications.createChannel({
    id: CHANNEL_ID,
    name: "Likes, replies and followers",
    importance: 4,
    // private: Android hides the text on a locked phone when the owner hides sensitive content
    visibility: 0,
    lightColor: "#ec4899",
  });
  await PushNotifications.createChannel({
    id: OFFERS_CHANNEL_ID,
    name: "News and offers from PRIDE",
    importance: 3,
    visibility: 0,
    lightColor: "#ec4899",
  });
  await PushNotifications.addListener("registration", ({ value }) => void saveToken(value));
  await PushNotifications.addListener("registrationError", ({ error }) => console.error("Push registration failed:", error));
  await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
    const path = (notification.data as { path?: unknown } | undefined)?.path;
    if (typeof path === "string" && /^\/(?!\/)/.test(path)) go(path);
  });
  i18n.on("languageChanged", () => {
    const token = read(TOKEN_KEY);
    if (token) void saveToken(token);
  });
}

/** Registers this phone for the signed-in member. Returns false when the member has not allowed notifications. */
export async function registerPush(): Promise<boolean> {
  if (!pushSupported || read(OFF_KEY)) return false;
  let { receive } = await PushNotifications.checkPermissions();
  if (receive === "prompt" || receive === "prompt-with-rationale") {
    ({ receive } = await PushNotifications.requestPermissions());
  }
  if (receive !== "granted") return false;
  await PushNotifications.register();
  return true;
}

/** Forgets this phone on the server (sign-out, or the switch in settings). */
export async function unregisterPush() {
  const token = read(TOKEN_KEY);
  if (!token) return;
  const { error } = await supabase.rpc("push_unregister", { _token: token });
  // keep the token after a failure, so the next start tries again
  if (error) console.error("push_unregister failed:", error.message);
  else write(TOKEN_KEY, null);
}

/** Consent to news and offers on this phone: reads it, or changes it when `on` is given. Off by default. */
export async function pushOffers(on?: boolean): Promise<boolean> {
  const token = read(TOKEN_KEY);
  if (!token) return false;
  const { data, error } = await (supabase.rpc as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: boolean | null; error: { message: string } | null }>)("push_offers", {
    _token: token,
    _on: on ?? null,
  });
  if (error) throw new Error(error.message);
  return data ?? false;
}

/** State of the switch in settings. */
export async function isPushOn(): Promise<boolean> {
  if (!pushSupported || read(OFF_KEY)) return false;
  return (await PushNotifications.checkPermissions()).receive === "granted";
}

/** Turns pushes on or off on this phone. Returns the resulting state. */
export async function setPushOn(on: boolean): Promise<boolean> {
  write(OFF_KEY, on ? null : "1");
  if (on) return registerPush();
  await unregisterPush();
  return false;
}
