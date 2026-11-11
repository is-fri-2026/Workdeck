import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { colors } from '@/lib/colors';

import { ErrorAlert } from './details-states';

const reasonSchema = z.string().trim().min(1, 'Enter a reason.');

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  error: unknown;
  onSubmit: (reason: string) => void;
};

export function DeclineDialog({ open, onOpenChange, pending, error, onSubmit }: Props) {
  const [reason, setReason] = useState('');
  const [validation, setValidation] = useState<string | null>(null);

  function submit() {
    const parsed = reasonSchema.safeParse(reason);
    if (!parsed.success) {
      setValidation(parsed.error.issues[0]?.message ?? 'Enter a reason.');
      return;
    }
    setValidation(null);
    onSubmit(parsed.data);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3">
        <DialogHeader>
          <DialogTitle>Decline this order</DialogTitle>
          <DialogDescription>
            Your manager will decide. Tell them why you cannot take this order.
          </DialogDescription>
        </DialogHeader>
        <View className="gap-1">
          <Text className="text-sm font-medium text-navy">Reason</Text>
          <Textarea
            value={reason}
            onChangeText={setReason}
            accessibilityLabel="Reason"
            placeholder="Why can you not take this order?"
            className="min-h-24"
          />
          {validation ? <Text className="text-sm text-destructive">{validation}</Text> : null}
        </View>
        <ErrorAlert error={error} />
        <DialogFooter>
          <Button variant="outline" className="h-12 rounded-lg" onPress={() => onOpenChange(false)}>
            <Text className="text-base font-semibold">Cancel</Text>
          </Button>
          <Button className="h-12 rounded-lg" disabled={pending} onPress={submit}>
            {pending ? <ActivityIndicator color={colors.surface} /> : null}
            <Text className="text-base font-semibold">Send request</Text>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
