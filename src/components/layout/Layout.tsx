import { ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';
import AppTabBar, { useAppTabBar } from './AppTabBar';

interface LayoutProps {
  children: ReactNode;
  hideFooter?: boolean;
}

const Layout = ({ children, hideFooter = false }: LayoutProps) => {
  const tabBar = useAppTabBar();
  return (
    <div
      className="min-h-screen flex flex-col"
      // room for the app's bottom tab bar
      style={tabBar ? { paddingBottom: 'calc(4rem + env(safe-area-inset-bottom))' } : undefined}
    >
      <Header />
      <main className="flex-1">{children}</main>
      {/* the website footer is not part of the app for members */}
      {!hideFooter && !tabBar && <Footer />}
      <AppTabBar />
    </div>
  );
};

export default Layout;
