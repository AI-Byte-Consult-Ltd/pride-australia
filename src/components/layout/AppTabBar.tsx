import { Link, useLocation } from 'react-router-dom';
import { Gamepad2, Heart, Home, MapPin, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { isNativeApp } from '@/lib/platform';

/** True when the bottom tab bar is on screen: inside the app, for a signed-in member. */
export const useAppTabBar = () => {
  const { user } = useAuth();
  return isNativeApp && !!user;
};

/** Bottom navigation of the mobile app, like other social apps. Not shown on the website. */
const AppTabBar = () => {
  const show = useAppTabBar();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  if (!show) return null;

  const tabs = [
    { href: '/dashboard', label: t('nav.feed', 'Feed'), icon: Home },
    { href: '/community-map', label: t('nav.map', 'Map'), icon: MapPin },
    { href: '/arcade', label: t('nav.arcade', 'Arcade'), icon: Gamepad2 },
    { href: '/support', label: t('nav.support', 'Support'), icon: Heart },
    { href: '/dashboard/settings', label: t('nav.settings', 'Settings'), icon: Settings },
  ];
  const active = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname === href || pathname.startsWith(href + '/');

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch justify-around">
        {tabs.map(({ href, label, icon: Icon }) => {
          const on = active(href);
          return (
            <li key={href} className="flex-1">
              <Link
                to={href}
                replace={pathname !== href}
                aria-current={on ? 'page' : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  on ? 'text-primary' : 'text-muted-foreground'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={on ? 2.4 : 1.8} aria-hidden="true" />
                <span className="max-w-full truncate px-1">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default AppTabBar;
