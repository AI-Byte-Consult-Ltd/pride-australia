import { useCallback, useEffect, useState } from 'react';
import { Ban, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface BlockedUser {
  id: string;
  name: string;
  username: string | null;
}

/** People the member has blocked, with a way to unblock them. Hidden while the list is empty. */
const BlockedUsersCard = ({ userId }: { userId: string }) => {
  const [people, setPeople] = useState<BlockedUser[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    const { data: blocks } = await supabase.from('user_blocks').select('blocked_id').eq('blocker_id', userId);
    const ids = (blocks || []).map((b) => b.blocked_id);
    if (ids.length === 0) {
      setPeople([]);
      return;
    }
    const { data: profiles } = await supabase
      .from('profiles')
      .select('user_id, display_name, username')
      .in('user_id', ids);
    const byId = new Map((profiles || []).map((p) => [p.user_id, p]));
    setPeople(
      ids.map((id) => ({
        id,
        name: byId.get(id)?.display_name || 'Anonymous',
        username: byId.get(id)?.username || null,
      }))
    );
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const unblock = async (person: BlockedUser) => {
    setBusyId(person.id);
    const { error } = await supabase
      .from('user_blocks')
      .delete()
      .eq('blocker_id', userId)
      .eq('blocked_id', person.id);
    setBusyId(null);
    if (error) {
      toast({ title: 'Error', description: 'Could not unblock this user.', variant: 'destructive' });
      return;
    }
    setPeople((prev) => prev.filter((p) => p.id !== person.id));
    toast({ title: 'User unblocked', description: `You can see ${person.name} again.` });
  };

  if (people.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ban className="h-5 w-5" /> Blocked users
        </CardTitle>
        <CardDescription>You don't see each other's posts and can't interact</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {people.map((person) => (
          <div key={person.id} className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{person.name}</p>
              {person.username && <p className="truncate text-sm text-muted-foreground">{person.username}</p>}
            </div>
            <Button variant="outline" size="sm" disabled={busyId === person.id} onClick={() => unblock(person)}>
              {busyId === person.id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Unblock
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
};

export default BlockedUsersCard;
