import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { isPushOn, pushOffers, pushSupported, setPushOn } from '@/native/push';

/** Push notification switch in Settings. Only in the Android app. */
const PushSettingsCard = () => {
  const [on, setOn] = useState(false);
  const [offers, setOffers] = useState(false);
  const [busy, setBusy] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    if (!pushSupported) return;
    isPushOn()
      .then(setOn)
      .catch(() => undefined)
      .finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    if (!on) setOffers(false);
    else pushOffers().then(setOffers).catch(() => undefined);
  }, [on]);

  if (!pushSupported) return null;

  const change = async (next: boolean) => {
    setBusy(true);
    try {
      const result = await setPushOn(next);
      setOn(result);
      if (next && !result) {
        toast({
          title: 'Notifications are blocked',
          description: 'Allow them in your phone settings: Apps, PRIDE Social, Notifications.',
          variant: 'destructive',
        });
      }
    } catch {
      toast({ title: 'Error', description: 'Something went wrong, please try again.', variant: 'destructive' });
    }
    setBusy(false);
  };

  const changeOffers = async (next: boolean) => {
    setBusy(true);
    try {
      const result = await pushOffers(next);
      setOffers(result);
      if (result !== next) throw new Error('not saved');
    } catch {
      toast({ title: 'Error', description: 'Something went wrong, please try again.', variant: 'destructive' });
    }
    setBusy(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" /> Push notifications
        </CardTitle>
        <CardDescription>Likes, replies, echoes, mentions and new followers on this phone</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
        <Label htmlFor="push-switch" className="font-normal text-muted-foreground">
          We never show the text of posts or replies in a notification.
        </Label>
        <Switch id="push-switch" checked={on} disabled={busy} onCheckedChange={change} aria-label="Push notifications" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="push-offers-switch" className="font-normal text-muted-foreground">
            News and offers from PRIDE, for example support packages. Optional, you can turn this off at any time.
          </Label>
          <Switch
            id="push-offers-switch"
            checked={offers}
            disabled={busy || !on}
            onCheckedChange={changeOffers}
            aria-label="News and offers from PRIDE"
          />
        </div>
      </CardContent>
    </Card>
  );
};

export default PushSettingsCard;
