import { useRef } from 'react';
import { View } from 'react-native';
import SignatureCanvas, { type SignatureViewRef } from 'react-native-signature-canvas';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

type Props = {
  /** Called with a `data:image/png;base64,…` string when the pad is read. */
  onSigned: (dataUrl: string) => void;
  /** Called when "Save" is pressed on an empty pad. */
  onEmpty: () => void;
  /** Disable the parent ScrollView while drawing. */
  onDrawingChange: (drawing: boolean) => void;
  saving: boolean;
  saveLabel?: string;
};

// The pad's own web-view buttons are hidden; Clear and Save are native buttons below it.
const HIDE_PAD_BUTTONS = '.m-signature-pad--footer { display: none; margin: 0; } body { background: #fff; }';

export function SignaturePad({ onSigned, onEmpty, onDrawingChange, saving, saveLabel = 'Save' }: Props) {
  const ref = useRef<SignatureViewRef>(null);

  return (
    <View className="gap-3">
      <View className="h-64 overflow-hidden rounded-xl border border-border bg-white">
        <SignatureCanvas
          ref={ref}
          webStyle={HIDE_PAD_BUTTONS}
          backgroundColor="#FFFFFF"
          penColor="#0F172A"
          onBegin={() => onDrawingChange(true)}
          onEnd={() => onDrawingChange(false)}
          onOK={onSigned}
          onEmpty={onEmpty}
          autoClear={false}
          descriptionText=""
        />
      </View>
      <View className="flex-row gap-3">
        <Button
          variant="outline"
          className="h-12 flex-1 rounded-lg"
          disabled={saving}
          onPress={() => ref.current?.clearSignature()}>
          <Text className="text-base font-semibold">Clear</Text>
        </Button>
        <Button
          className="h-12 flex-1 rounded-lg"
          disabled={saving}
          onPress={() => ref.current?.readSignature()}>
          <Text className="text-base font-semibold">{saveLabel}</Text>
        </Button>
      </View>
    </View>
  );
}
