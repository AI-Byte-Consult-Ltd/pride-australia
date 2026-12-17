import { Link, Navigate } from "react-router-dom";
import { CalendarHeart, Gamepad2, MessageCircleHeart, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isNativeApp } from "@/lib/platform";
import heroImage from "@/assets/hero-pride.jpg";
import appIcon from "@/assets/app-icon.png";

const hints = [
  { icon: MessageCircleHeart, text: "Share posts, photos and stories" },
  { icon: CalendarHeart, text: "Find Pride events near you" },
  { icon: Gamepad2, text: "Play the Pride Arcade, earn Pride Coins" },
  { icon: ShieldCheck, text: "Safe space: report and block in one tap" },
];

/** Cover screen of the Android app: shown once at launch, before entering the network. */
const AppStartPage = () => {
  const { user, loading } = useAuth();

  // The website has its own home page.
  if (!isNativeApp) return <Navigate to="/" replace />;
  // Signed in: straight to the feed, the cover is for new visitors.
  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <main
      className="relative min-h-[100dvh] overflow-hidden bg-[#1a1033] text-white"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <img
        src={heroImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover opacity-45"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#1a1033]/40 via-[#1a1033]/70 to-[#1a1033]" />
      <div className="absolute inset-x-0 top-0 h-1.5 gradient-pride" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-md flex-col px-6 pb-8 pt-16">
        <div className="flex flex-col items-center text-center">
          <img
            src={appIcon}
            alt=""
            className="h-24 w-24 rounded-3xl bg-white p-2 shadow-2xl ring-4 ring-white/15"
          />
          <h1 className="mt-6 font-display text-4xl font-bold tracking-tight">
            PRIDE
            <span className="block text-2xl font-semibold text-white/85">Social Network</span>
          </h1>
          <p className="mt-4 text-base text-white/80">
            Made in the EU, for the world. A joyful, safe home for the LGBTQIA+ community.
          </p>
        </div>

        <ul className="mt-10 space-y-3">
          {hints.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm backdrop-blur-sm"
            >
              <Icon className="h-5 w-5 shrink-0 text-pink-300" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>

        <div className="mt-auto space-y-3 pt-10">
          {!loading && user ? (
            <Link
              to="/dashboard"
              replace
              className="flex h-14 w-full items-center justify-center rounded-2xl gradient-pride text-lg font-semibold text-white shadow-lg"
            >
              Open my feed
            </Link>
          ) : (
            <>
              <Link
                to="/signup"
                replace
                className="flex h-14 w-full items-center justify-center rounded-2xl gradient-pride text-lg font-semibold text-white shadow-lg"
              >
                Join the network
              </Link>
              <Link
                to="/login"
                replace
                className="flex h-14 w-full items-center justify-center rounded-2xl border border-white/30 bg-white/10 text-lg font-semibold text-white"
              >
                Sign in
              </Link>
            </>
          )}
          <Link to="/" replace className="block py-2 text-center text-sm text-white/70 underline-offset-4 hover:underline">
            Look around first
          </Link>
          <p className="text-center text-xs text-white/50">18+ only. By joining you accept our Terms and Community Guidelines.</p>
        </div>
      </div>
    </main>
  );
};

export default AppStartPage;
