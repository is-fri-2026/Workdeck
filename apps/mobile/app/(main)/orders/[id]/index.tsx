import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Info } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { FadeInView } from '@/components/fade-in-view';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Text } from '@/components/ui/text';
import { ActionBar } from '@/features/order-details/action-bar';
import { ChecklistSection } from '@/features/order-details/checklist-section';
import { DeclineDialog } from '@/features/order-details/decline-dialog';
import {
  DetailsError,
  DetailsNotFound,
  DetailsSkeleton,
  ErrorAlert,
} from '@/features/order-details/details-states';
import { FinishDialog } from '@/features/order-details/finish-dialog';
import {
  useAcceptOrder,
  useAddPhoto,
  useEndBreak,
  useFinishWork,
  useRemovePhoto,
  useRequestDecline,
  useSetChecklistItem,
  useSetMyComment,
  useStartBreak,
  useStartWork,
} from '@/features/order-details/mutations';
import { NotesSection } from '@/features/order-details/notes-section';
import { OrderHeader } from '@/features/order-details/order-header';
import { OrderInfoCard } from '@/features/order-details/order-info-card';
import { PhotosSection } from '@/features/order-details/photos-section';
import {
  useMyBreaks,
  useOrderDetails,
  useOrderTeam,
  useSignedUrls,
} from '@/features/order-details/queries';
import { deriveScreenState } from '@/features/order-details/screen-state';
import { SignatureSection } from '@/features/order-details/signature-section';
import { personalWorkSeconds } from '@/features/order-details/work-time';
import { WorkTimerCard } from '@/features/order-details/work-timer-card';
import { colors } from '@/lib/colors';
import { formatTime } from '@/lib/time';

// `id` is the order code, e.g. WO-00007 (Home passes it).
export default function OrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const code = id ?? '';
  const router = useRouter();
  const isFocused = useIsFocused();

  const details = useOrderDetails(code);
  const order = details.data ?? null;
  const me = order?.order_technicians[0] ?? null;
  const signature = order?.order_signatures[0] ?? null;

  const team = useOrderTeam(order?.id);
  const breaks = useMyBreaks(order?.id, order?.status === 'in_progress');
  const photoPaths = (order?.order_photos ?? []).map((p) => p.storage_path);
  const photoUrls = useSignedUrls('order-photos', photoPaths);
  const signatureUrls = useSignedUrls(
    'order-signatures',
    signature?.storage_path ? [signature.storage_path] : [],
  );

  const accept = useAcceptOrder();
  const decline = useRequestDecline();
  const start = useStartWork();
  const finish = useFinishWork();
  const startBreak = useStartBreak();
  const endBreak = useEndBreak();
  const setItem = useSetChecklistItem();
  const setComment = useSetMyComment();
  const addPhoto = useAddPhoto();
  const removePhoto = useRemovePhoto();

  const [declineOpen, setDeclineOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // A 1 s tick re-renders the screen while my clock runs; the value itself is always
  // recomputed from server timestamps, never accumulated (Tech.md 8.4).
  const running = me?.work_state === 'working';
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const now = new Date();

  function goBack() {
    router.back();
  }

  async function onRefresh() {
    setRefreshing(true);
    try {
      await Promise.all([details.refetch(), team.refetch(), breaks.refetch()]);
    } finally {
      setRefreshing(false);
    }
  }

  function openSignature(prompt: boolean) {
    router.push({
      pathname: '/orders/[id]/signature',
      params: prompt ? { id: code, prompt: '1' } : { id: code },
    });
  }

  function finishNow() {
    if (!order) return;
    finish.mutate(
      { orderId: order.id },
      {
        onSuccess: async () => {
          // A-12: everyone has finished and no signature or reason exists yet.
          const fresh = (await details.refetch()).data;
          if (
            fresh &&
            fresh.status === 'in_progress' &&
            fresh.finished_at &&
            fresh.order_signatures.length === 0
          ) {
            openSignature(true);
          }
        },
      },
    );
  }

  const header = (
    <>
      {isFocused ? <StatusBar style="light" /> : null}
      <OrderHeader code={order?.order_code ?? code} status={order?.status} onBack={goBack} />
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
  if (!order || !me) {
    return (
      <View className="flex-1 bg-background">
        {header}
        <DetailsNotFound onBack={goBack} />
      </View>
    );
  }

  const state = deriveScreenState({
    status: order.status,
    confirmation: me.confirmation,
    workState: me.work_state,
    correctionsUntil: order.corrections_until,
    now,
  });
  const teammates = (team.data ?? []).map((m) => m.full_name);
  const full = state.view === 'full';

  const seconds =
    me.work_state === 'finished'
      ? (me.work_seconds ?? 0)
      : me.work_state === 'not_started'
        ? 0
        : personalWorkSeconds(me.started_at, now, breaks.data ?? []);

  const needsSignature =
    order.status === 'in_progress' && order.finished_at !== null && signature === null;

  const busy = accept.isPending
    ? 'accept'
    : start.isPending
      ? 'start'
      : finish.isPending
        ? 'finish'
        : null;

  return (
    <View className="flex-1 bg-background">
      {header}
      <FadeInView style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-5 p-4 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              colors={[colors.brand]}
              progressBackgroundColor={colors.surface}
            />
          }>
          <OrderInfoCard
            order={order}
            teammates={teammates}
            mode={state.view === 'pre_accept' ? 'pre_accept' : 'full'}
          />

          {state.view === 'cancelled' ? (
            <Text className="text-center text-sm text-muted-foreground">
              This order was cancelled.
            </Text>
          ) : null}

          {state.declineRequested ? (
            <Alert icon={Info}>
              <AlertDescription>Decline requested. Your manager will decide.</AlertDescription>
            </Alert>
          ) : null}

          {full ? (
            <>
              <View className="gap-2">
                <WorkTimerCard
                  workState={me.work_state}
                  seconds={seconds}
                  showBreakButton={state.canBreak}
                  breakPending={startBreak.isPending || endBreak.isPending}
                  onPause={() => startBreak.mutate()}
                  onResume={() => endBreak.mutate()}
                />
                <ErrorAlert error={startBreak.error ?? endBreak.error} />
                {me.work_state === 'not_started' && !state.startDisabled && state.canStart ? (
                  <Text className="text-sm text-muted-foreground">
                    The checklist, photos, notes and signature unlock when you start work.
                  </Text>
                ) : null}
              </View>

              {state.inCorrectionWindow && order.corrections_until ? (
                <Alert icon={Info}>
                  <AlertDescription>
                    You can correct your note, photos and signature until{' '}
                    {formatTime(order.corrections_until)}.
                  </AlertDescription>
                </Alert>
              ) : null}

              <ChecklistSection
                items={order.order_checklist_items}
                editable={state.checklistEditable}
                savingId={setItem.isPending ? (setItem.variables?.itemId ?? null) : null}
                error={setItem.error}
                onToggle={(itemId, done) => setItem.mutate({ itemId, done })}
              />

              <PhotosSection
                photos={order.order_photos}
                urls={photoUrls.data ?? {}}
                editable={state.fieldsEditable}
                adding={addPhoto.isPending}
                removing={removePhoto.isPending}
                addError={addPhoto.error}
                removeError={removePhoto.error}
                onPicked={(photo) =>
                  addPhoto.mutate({ companyId: order.company_id, orderId: order.id, ...photo })
                }
                onRemove={(photoId) => removePhoto.mutate({ photoId })}
              />

              <NotesSection
                key={order.id}
                saved={me.comment}
                editable={state.fieldsEditable}
                saving={setComment.isPending}
                justSaved={setComment.isSuccess}
                error={setComment.error}
                onSave={(comment) => setComment.mutate({ orderId: order.id, comment })}
              />

              <SignatureSection
                signerName={signature?.signer_name ?? null}
                noSignatureReason={signature?.no_signature_reason ?? null}
                imageUrl={
                  signature?.storage_path
                    ? (signatureUrls.data?.[signature.storage_path] ?? null)
                    : null
                }
                hasRecord={signature !== null}
                editable={state.fieldsEditable}
                needsSignature={needsSignature}
                onOpen={() => openSignature(needsSignature)}
              />
            </>
          ) : null}
        </ScrollView>
      </FadeInView>

      <ActionBar
        state={state}
        busy={busy}
        error={accept.error ?? start.error ?? finish.error}
        onAccept={() => accept.mutate({ orderId: order.id })}
        onDecline={() => {
          decline.reset();
          setDeclineOpen(true);
        }}
        onStart={() => start.mutate({ orderId: order.id })}
        onFinish={() => setFinishOpen(true)}
      />

      <DeclineDialog
        open={declineOpen}
        onOpenChange={setDeclineOpen}
        pending={decline.isPending}
        error={decline.error}
        onSubmit={(reason) =>
          decline.mutate({ orderId: order.id, reason }, { onSuccess: () => setDeclineOpen(false) })
        }
      />
      <FinishDialog open={finishOpen} onOpenChange={setFinishOpen} onConfirm={finishNow} />
    </View>
  );
}
