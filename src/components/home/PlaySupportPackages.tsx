import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Crown, Star, Check, Loader2, RotateCcw, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Product } from '@capgo/native-purchases';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  PLAY_PRODUCTS,
  SUPPORTER_CHANGED,
  buySubscription,
  confirmOpenPurchases,
  getSupporterStatus,
  loadPlayProducts,
  manageSubscriptionUrl,
  syncPlayPurchases,
  type SupporterStatus,
  type Tier,
} from '@/native/billing';

interface PlayPackage {
  tier: Tier;
  nameKey: string;
  icon: JSX.Element;
  coinsPerMonth: number;
  featured?: boolean;
}

const packages: PlayPackage[] = [
  { tier: 'basic', nameKey: 'supportPackages.basicName', icon: <Star className="h-6 w-6" />, coinsPerMonth: 250 },
  { tier: 'pro', nameKey: 'supportPackages.proName', icon: <Sparkles className="h-6 w-6" />, coinsPerMonth: 900, featured: true },
  { tier: 'elite', nameKey: 'supportPackages.eliteName', icon: <Crown className="h-6 w-6" />, coinsPerMonth: 5000 },
];

const TIER_LABEL: Record<Tier, string> = { basic: 'Basic', pro: 'Pro', elite: 'Elite' };

/** Paid support packages inside the Android app, billed by Google Play. */
const PlaySupportPackages = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [products, setProducts] = useState<Record<string, Product>>({});
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<SupporterStatus | null>(null);
  const [busy, setBusy] = useState<Tier | 'restore' | null>(null);

  const refreshStatus = useCallback(async () => {
    setStatus(user ? await getSupporterStatus() : null);
  }, [user]);

  useEffect(() => {
    loadPlayProducts()
      .then(setProducts)
      .catch(() => setProducts({}))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    void refreshStatus();
    const onChanged = () => {
      // the purchase is confirmed even if Google Play never answered the button
      setBusy(null);
      void refreshStatus();
    };
    window.addEventListener(SUPPORTER_CHANGED, onChanged);
    void confirmOpenPurchases();
    return () => window.removeEventListener(SUPPORTER_CHANGED, onChanged);
  }, [refreshStatus]);

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { dateStyle: 'medium' });

  const subscribe = async (tier: Tier) => {
    if (!user) return;
    setBusy(tier);
    try {
      const r = await buySubscription(tier, user.id);
      if (r.ok && (r.state === 'ACTIVE' || r.state === 'IN_GRACE_PERIOD')) {
        toast({
          title: t('supportPackages.playThanks', { tier: TIER_LABEL[tier] }),
          description: r.credited ? t('supportPackages.playCredited', { count: r.credited }) : undefined,
        });
      } else {
        toast({ title: t('supportPackages.playPending') });
      }
      await refreshStatus();
    } catch (e) {
      const msg = String((e as { message?: string })?.message || e);
      // closing the Google Play sheet is not an error worth showing
      if (!/cancel/i.test(msg)) {
        toast({ title: t('supportPackages.playFailed'), description: msg, variant: 'destructive' });
      }
    } finally {
      setBusy(null);
    }
  };

  const restore = async () => {
    setBusy('restore');
    try {
      await syncPlayPurchases();
      await refreshStatus();
      toast({ title: t('supportPackages.playRestored') });
    } catch (e) {
      toast({ title: t('supportPackages.playFailed'), description: String(e), variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  const noProducts = loaded && Object.keys(products).length === 0;

  return (
    <section className="py-20 lg:py-28 bg-muted/30">
      <div className="container">
        <div className="text-center mb-16 animate-fade-in">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary text-secondary-foreground text-sm font-medium mb-4">
            {t('supportPackages.badge')}
          </span>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">{t('supportPackages.title')}</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t('supportPackages.playSubtitle')}</p>
          {status && (
            <p className="mt-4 text-sm font-medium">
              {t('supportPackages.playCurrent')}: {TIER_LABEL[status.tier]} ·{' '}
              {status.auto_renewing
                ? t('supportPackages.playActiveUntil', { date: formatDate(status.expires_at) })
                : t('supportPackages.playEndsOn', { date: formatDate(status.expires_at) })}
            </p>
          )}
          {noProducts && <p className="mt-4 text-sm text-muted-foreground">{t('supportPackages.playUnavailable')}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {packages.map((pkg, index) => {
            const productId = PLAY_PRODUCTS[pkg.tier];
            const product = products[productId];
            const isCurrent = status?.tier === pkg.tier;
            const benefits = [
              t('supportPackages.playBenefitCoins', { count: pkg.coinsPerMonth }),
              t('supportPackages.playBenefitStatus', { tier: TIER_LABEL[pkg.tier] }),
              t('supportPackages.playBenefitFund'),
              t('supportPackages.playBenefitCancel'),
            ];

            return (
              <Card
                key={pkg.tier}
                variant={pkg.featured ? 'featured' : 'elevated'}
                className="relative animate-fade-in flex flex-col min-w-0"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                {isCurrent ? (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="px-4 py-1 text-sm">{t('supportPackages.playCurrent')}</Badge>
                  </div>
                ) : (
                  pkg.featured && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span className="inline-block px-4 py-1 rounded-full gradient-pride text-primary-foreground text-sm font-medium shadow-soft">
                        {t('supportPackages.mostPopular')}
                      </span>
                    </div>
                  )
                )}

                <CardHeader className="text-center pt-8">
                  <div
                    className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl mx-auto mb-4 ${pkg.featured ? 'gradient-pride text-primary-foreground' : pkg.tier === 'elite' ? 'bg-pride-purple/10 text-pride-purple' : 'bg-primary/10 text-primary'}`}
                  >
                    {pkg.icon}
                  </div>
                  <CardTitle className="text-xl">{t(pkg.nameKey)}</CardTitle>
                  <CardDescription className="mt-2">
                    {product ? (
                      <>
                        <span className="text-3xl font-display font-bold text-foreground">{product.priceString}</span>
                        <span className="text-sm"> {t('supportPackages.perMonth')}</span>
                      </>
                    ) : (
                      !loaded && <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                    )}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex-1">
                  <div className="space-y-2">
                    {benefits.map((b, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span className="text-muted-foreground">{b}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>

                <CardFooter className="flex flex-col gap-3">
                  {!user ? (
                    <Button asChild variant={pkg.featured ? 'pride' : 'default'} size="lg" className="w-full">
                      <Link to="/login">{t('supportPackages.playSignIn')}</Link>
                    </Button>
                  ) : status ? (
                    <Button asChild variant={isCurrent ? 'pride' : 'outline'} size="lg" className="w-full gap-2">
                      <a href={manageSubscriptionUrl(status.product_id)} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4" />
                        {t('supportPackages.playManage')}
                      </a>
                    </Button>
                  ) : (
                    <Button
                      variant={pkg.featured ? 'pride' : 'default'}
                      size="lg"
                      className="w-full gap-2"
                      disabled={!product || busy !== null}
                      onClick={() => subscribe(pkg.tier)}
                    >
                      {busy === pkg.tier && <Loader2 className="h-4 w-4 animate-spin" />}
                      {t('supportPackages.playSubscribe')}
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <div className="max-w-3xl mx-auto mt-10 text-center space-y-4">
          {user && (
            <Button variant="ghost" size="sm" className="gap-2" disabled={busy !== null} onClick={restore}>
              {busy === 'restore' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              {t('supportPackages.playRestore')}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">{t('supportPackages.playDisclosure')}</p>
        </div>
      </div>
    </section>
  );
};

export default PlaySupportPackages;
