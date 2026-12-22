import { Building2, Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

type BankDetailsEU = { recipient: string; recipientAddress: string; iban: string; bic: string; intermediaryBic?: string; reference: string; };

/** Bank details for supporters. Website only. */
const BankTransferSection = () => {
  const { toast } = useToast();
  const { t } = useTranslation();

  const bankDetailsEU: BankDetailsEU = {
    recipient: 'AI Byte Consult Ltd.',
    recipientAddress: 'Cherno More 3, Bl. No 41a, Fl. 4, Apt. 406, 8230, Nesebar, Bulgaria',
    iban: 'LT60 3250 0579 5416 1122',
    bic: 'REVOLT21',
    intermediaryBic: 'CHASDEFX',
    reference: 'PRIDE-SUPPORT',
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: t('common.copied'), description: t('common.copiedDesc', { label }) });
    } catch {
      toast({ title: t('common.copyFailed'), description: t('common.copyManually'), variant: 'destructive' });
    }
  };

  const bankFields = [
    { label: t('support.recipient'), value: bankDetailsEU.recipient },
    { label: t('support.recipientAddress'), value: bankDetailsEU.recipientAddress },
    { label: t('support.iban'), value: bankDetailsEU.iban, mono: true },
    { label: t('support.bic'), value: bankDetailsEU.bic, mono: true },
    { label: t('support.intermediaryBic'), value: bankDetailsEU.intermediaryBic, mono: true },
    { label: t('support.reference'), value: bankDetailsEU.reference, mono: true },
  ];

  return (
    <section className="py-20 lg:py-28 bg-muted/30">
      <div className="container">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8 animate-fade-in">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl gradient-pride mb-4"><Building2 className="h-7 w-7 text-primary-foreground" /></div>
            <h2 className="font-display text-3xl font-bold mb-4">{t('support.bankTitle')}</h2>
            <p className="text-muted-foreground">{t('support.bankSubtitle')}</p>
          </div>
          <Card className="animate-fade-in" style={{ animationDelay: '0.1s' }}>
            <CardHeader><CardTitle className="text-lg">{t('support.bankCardTitle')}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4">
                {bankFields.map((field) => (
                  <div key={field.label} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-muted-foreground">{field.label}</p>
                      <p className={`font-medium break-words ${field.mono ? 'font-mono' : ''}`}>{field.value}</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Copy ${field.label}`} onClick={() => copyToClipboard(field.value || '', field.label)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="pt-4 border-t space-y-2 text-sm text-muted-foreground text-center">
                <p><span className="font-medium text-foreground">{t('support.bankEEANote')}</span> {t('support.bankEEAInstr')}</p>
                <p><span className="font-medium text-foreground">{t('support.bankOutsideNote')}</span> {t('support.bankOutsideInstr')}</p>
                <p>{t('support.bankRefNote')}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
};

export default BankTransferSection;
