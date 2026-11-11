import { TriangleAlert } from 'lucide-react-native';
import { Image, View } from 'react-native';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

type Props = {
  signerName: string | null;
  noSignatureReason: string | null;
  /** Signed URL of the signature image, when there is one. */
  imageUrl: string | null;
  hasRecord: boolean;
  editable: boolean;
  /** Everyone has finished and no signature or reason is saved (A-12). */
  needsSignature: boolean;
  onOpen: () => void;
};

export function SignatureSection({
  signerName,
  noSignatureReason,
  imageUrl,
  hasRecord,
  editable,
  needsSignature,
  onOpen,
}: Props) {
  return (
    <View className="gap-2">
      <Text role="heading" aria-level={2} className="text-lg font-semibold text-navy">
        Client signature
      </Text>

      {needsSignature && editable ? (
        <Alert icon={TriangleAlert}>
          <AlertDescription>
            Everyone has finished. Add the {"client's"} signature or a reason to complete the order.
          </AlertDescription>
        </Alert>
      ) : null}

      {hasRecord ? (
        <View className="gap-2 rounded-xl border border-border bg-card p-3">
          {noSignatureReason ? (
            <Text className="text-sm text-navy">No signature: {noSignatureReason}</Text>
          ) : (
            <>
              {/* Signature strokes are dark: always show them on a white surface (Design 6.2). */}
              <View className="h-32 items-center justify-center rounded-lg border border-border bg-white">
                {imageUrl ? (
                  <Image
                    source={{ uri: imageUrl }}
                    accessibilityLabel="Client signature"
                    resizeMode="contain"
                    className="h-full w-full"
                  />
                ) : null}
              </View>
              {signerName ? (
                <Text className="text-sm text-muted-foreground">Signed by {signerName}</Text>
              ) : null}
            </>
          )}
        </View>
      ) : (
        <Text className="text-sm text-muted-foreground">No signature yet.</Text>
      )}

      {editable ? (
        <Button variant="outline" className="h-12 rounded-lg" onPress={onOpen}>
          <Text className="text-base font-semibold">
            {hasRecord ? 'Replace' : 'Add signature'}
          </Text>
        </Button>
      ) : null}
    </View>
  );
}
