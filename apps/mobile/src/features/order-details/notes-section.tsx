import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { colors } from '@/lib/colors';

import { ErrorAlert } from './details-states';

type Props = {
  /** My saved comment (colleagues' comments are not readable, DB 4.1). */
  saved: string | null;
  editable: boolean;
  saving: boolean;
  justSaved: boolean;
  error: unknown;
  onSave: (comment: string) => void;
};

export function NotesSection({ saved, editable, saving, justSaved, error, onSave }: Props) {
  // `draft` is null until the technician types, so the field follows the server value until then.
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved ?? '';
  const changed = draft !== null && draft.trim() !== (saved ?? '').trim();

  return (
    <View className="gap-2">
      <Text role="heading" aria-level={2} className="text-lg font-semibold text-navy">
        Technician notes
      </Text>
      <Textarea
        value={value}
        editable={editable}
        onChangeText={setDraft}
        placeholder="Add a note about the work done, findings, or extra parts…"
        accessibilityLabel="Technician notes"
        className="min-h-28 bg-card"
      />
      <ErrorAlert error={error} />
      {editable ? (
        // The row is 48 dp high because Android drops hitSlop outside the parent view.
        <View className="min-h-12 flex-row items-center gap-3">
          <View className="flex-1">
            {justSaved && !changed && !saving && !error ? (
              <Text className="text-sm text-muted-foreground">Saved</Text>
            ) : null}
          </View>
          <Button
            className="h-10 rounded-lg px-4"
            hitSlop={4}
            disabled={!changed || saving}
            onPress={() => onSave(value)}>
            {saving ? <ActivityIndicator color={colors.surface} /> : null}
            <Text>{saving ? 'Saving…' : 'Save note'}</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
}
