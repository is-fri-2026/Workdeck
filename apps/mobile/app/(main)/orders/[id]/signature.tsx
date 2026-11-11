import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Info } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { z } from 'zod';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { DetailsError, DetailsNotFound, DetailsSkeleton, ErrorAlert } from '@/features/order-details/details-states';
import { useRecordNoSignature, useRecordSignature } from '@/features/order-details/mutations';
import { OrderHeader } from '@/features/order-details/order-header';
import { useOrderDetails } from '@/features/order-details/queries';
import { SignaturePad } from '@/features/order-details/signature-pad';
import { colors } from '@/lib/colors';

const nameSchema = z.string().trim().min(1, 'Enter the name of the person signing.');
const reasonSchema = z.string().trim().min(1, 'Enter a reason for no signature.');

type Mode = 'signature' | 'none';

export default function SignatureScreen() {
  const { id, prompt } = useLocalSearchParams<{ id: string; prompt?: string }>();
  const code = id ?? '';
  const isPrompt = prompt === '1';
  const router = useRouter();
  const isFocused = useIsFocused();

  const details = useOrderDetails(code);
  const order = details.data ?? null;
  const existing = order?.order_signatures[0] ?? null;

  const record = useRecordSignature();
  const recordNone = useRecordNoSignature();

  const [mode, setMode] = useState<Mode>('signature');
  const [signerName, setSignerName] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [padError, setPadError] = useState<string | null>(null);

  const nameValue = signerName ?? existing?.signer_name ?? '';
  const reasonValue = reason ?? existing?.no_signature_reason ?? '';
  const saving = record.isPending || recordNone.isPending;

  const header = (
    <>
      {isFocused ? <StatusBar style="light" /> : null}
      <OrderHeader code={order?.order_code ?? code} status={order?.status} onBack={() => router.back()} />
    </>
  );

  if (details.isPending) {
    return (
      <View className="flex-1 bg-background">
        {header}
        <DetailsSkeleton />
      </View>
    );
  }
  if (details.isError) {
    return (
      <View className="flex-1 bg-background">
        {header}
        <DetailsError onRetry={() => void details.refetch()} />
      </View>
    );
  }
  if (!order) {
    return (
      <View className="flex-1 bg-background">
        {header}
        <DetailsNotFound onBack={() => router.back()} />
      </View>
    );
  }

  function onSigned(dataUrl: string) {
    if (!order) return;
    const name = nameSchema.safeParse(nameValue);
    if (!name.success) {
      setNameError(name.error.issues[0]?.message ?? null);
      return;
    }
    setNameError(null);
    setPadError(null);
    record.mutate(
      { companyId: order.company_id, orderId: order.id, dataUrl, signerName: name.data },
      { onSuccess: () => router.back() },
    );
  }

  function onSaveReason() {
    if (!order) return;
    const parsed = reasonSchema.safeParse(reasonValue);
    if (!parsed.success) {
      setReasonError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setReasonError(null);
    recordNone.mutate({ orderId: order.id, reason: parsed.data }, { onSuccess: () => router.back() });
  }

  return (
    <View className="flex-1 bg-background">
      {header}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          scrollEnabled={!drawing}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-4 p-4 pb-8">
          <Text role="heading" aria-level={2} className="text-lg font-semibold text-navy">
            {"Client signature"}
          </Text>

          {isPrompt ? (
            <Alert icon={Info}>
              <AlertDescription>
                Everyone has finished. The order completes once a signature or a reason is saved.
              </AlertDescription>
            </Alert>
          ) : null}

          <View className="flex-row gap-3">
            <Button
              variant={mode === 'signature' ? 'default' : 'outline'}
              className="h-12 flex-1 rounded-lg"
              accessibilityState={{ selected: mode === 'signature' }}
              onPress={() => setMode('signature')}>
              <Text className="text-base font-semibold">Signature</Text>
            </Button>
            <Button
              variant={mode === 'none' ? 'default' : 'outline'}
              className="h-12 flex-1 rounded-lg"
              accessibilityState={{ selected: mode === 'none' }}
              onPress={() => setMode('none')}>
              <Text className="text-base font-semibold">No signature</Text>
            </Button>
          </View>

          {mode === 'signature' ? (
            <View className="gap-3">
              <View className="gap-1">
                <Text className="text-sm font-medium text-navy">Signer name</Text>
                <Input
                  value={nameValue}
                  onChangeText={setSignerName}
                  accessibilityLabel="Signer name"
                  placeholder="Name of the person signing"
                  className="h-12"
                />
                {nameError ? <Text className="text-sm text-destructive">{nameError}</Text> : null}
              </View>
              <SignaturePad
                saving={saving}
                onDrawingChange={setDrawing}
                onSigned={onSigned}
                onEmpty={() => setPadError('Draw the signature first.')}
              />
              {record.isPending ? <ActivityIndicator color={colors.brand} /> : null}
              {padError ? <Text className="text-sm text-destructive">{padError}</Text> : null}
              <ErrorAlert error={record.error} />
            </View>
          ) : (
            <View className="gap-3">
              <View className="gap-1">
                <Text className="text-sm font-medium text-navy">Reason</Text>
                <Textarea
                  value={reasonValue}
                  onChangeText={setReason}
                  accessibilityLabel="Reason for no signature"
                  placeholder="Why is there no signature?"
                  className="min-h-24"
                />
                {reasonError ? (
                  <Text className="text-sm text-destructive">{reasonError}</Text>
                ) : null}
              </View>
              <ErrorAlert error={recordNone.error} />
              <Button className="h-12 rounded-lg" disabled={saving} onPress={onSaveReason}>
                {recordNone.isPending ? <ActivityIndicator color={colors.surface} /> : null}
                <Text className="text-base font-semibold">Save</Text>
              </Button>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
