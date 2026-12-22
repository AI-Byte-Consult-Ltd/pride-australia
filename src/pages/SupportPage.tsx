import { useEffect } from 'react';
import PageSEO from '@/components/PageSEO';
import { Link, useLocation } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import SupportPackagesSection from '@/components/home/SupportPackagesSection';
import { Button } from '@/components/ui/button';
import { Heart, Gift, Trophy, Sparkles } from 'lucide-react';
import BankTransferSection from '@/components/BankTransferSection';
import { IS_APP_BUILD, storeKind } from '@/lib/platform';
import { useTranslation } from 'react-i18next';

const SupportPage = () => {
  const { t } = useTranslation();
  const { hash, key } = useLocation();

  // notifications open /support#packages
  useEffect(() => {
    if (hash === '#packages') document.getElementById('packages')?.scrollIntoView();
  }, [hash, key]);

  const benefits = [
    { icon: <Gift className="h-5 w-5" />, titleKey: 'support.coinsTitle', descKey: 'support.coinsDesc' },
    { icon: <Trophy className="h-5 w-5" />, titleKey: 'support.statusTitle', descKey: 'support.statusDesc' },
    { icon: <Sparkles className="h-5 w-5" />, titleKey: 'support.wallTitle', descKey: 'support.wallDesc' },
    { icon: <Heart className="h-5 w-5" />, titleKey: 'support.impactTitle', descKey: 'support.impactDesc' },
  ];

  return (
    <>
      <PageSEO title={t('support.metaTitle')} description={t('support.metaDesc')} path="/support" />
      <Layout>
        <section className="py-20 lg:py-28 gradient-hero">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center animate-fade-in">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-pride mb-6"><Heart className="h-8 w-8 text-primary-foreground" fill="currentColor" /></div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold mb-6">
                {t('support.heroTitle')} <span className="gradient-pride-text">{t('support.heroHighlight')}</span>
              </h1>
              <p className="text-lg text-muted-foreground">
                {t('support.heroSubtitle')}<br /><span className="text-sm">{t('common.madeInEU')}</span>
              </p>
            </div>
          </div>
        </section>

        <section className="py-16 border-b border-border">
          <div className="container">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {benefits.map((b, i) => (
                <div key={b.titleKey} className="flex items-start gap-4 p-4 rounded-xl bg-muted/50 animate-fade-in" style={{ animationDelay: `${i * 0.1}s` }}>
                  <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">{b.icon}</div>
                  <div>
                    <h3 className="font-display font-semibold mb-1">{t(b.titleKey)}</h3>
                    <p className="text-sm text-muted-foreground">{t(b.descKey)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div id="packages" className="scroll-mt-16">
          <SupportPackagesSection />
        </div>

        {/* Never in the app: stores allow payments only through their own billing */}
        {!IS_APP_BUILD && storeKind === 'web' && <BankTransferSection />}

        <section className="py-20 lg:py-28">
          <div className="container">
            <div className="max-w-2xl mx-auto text-center animate-fade-in">
              <h2 className="font-display text-3xl font-bold mb-4">{t('support.otherTitle')}</h2>
              <p className="text-muted-foreground mb-8">{t('support.otherSubtitle')}</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button variant="outline" size="lg" asChild><Link to="/signup">{t('common.joinFree')}</Link></Button>
                <Button variant="ghost" size="lg" asChild><Link to="/about">{t('common.learnMore')}</Link></Button>
              </div>
            </div>
          </div>
        </section>
      </Layout>
    </>
  );
};

export default SupportPage;
