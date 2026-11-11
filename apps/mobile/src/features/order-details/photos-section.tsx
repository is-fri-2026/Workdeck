import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/colors';

import { ErrorAlert } from './details-states';

const MAX_PHOTOS = 3;

type Photo = { id: string; storage_path: string };
export type PickedPhoto = { uri: string; width: number; height: number };

type Props = {
  photos: Photo[];
  urls: Record<string, string>;
  editable: boolean;
  adding: boolean;
  removing: boolean;
  addError: unknown;
  removeError: unknown;
  onPicked: (photo: PickedPhoto) => void;
  onRemove: (photoId: string) => void;
};

export function PhotosSection({
  photos,
  urls,
  editable,
  adding,
  removing,
  addError,
  removeError,
  onPicked,
  onRemove,
}: Props) {
  const [chooserOpen, setChooserOpen] = useState(false);
  const [viewing, setViewing] = useState<Photo | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);

  const atLimit = photos.length >= MAX_PHOTOS;

  async function pick(source: 'camera' | 'gallery') {
    setChooserOpen(false);
    setCameraDenied(false);
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setCameraDenied(true);
        return;
      }
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    }
    const asset = result.canceled ? null : result.assets[0];
    if (asset) onPicked({ uri: asset.uri, width: asset.width, height: asset.height });
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text role="heading" aria-level={2} className="text-lg font-semibold text-navy">
          Photos
        </Text>
        <Text className="text-sm text-muted-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {photos.length} of {MAX_PHOTOS}
        </Text>
      </View>

      <View className="flex-row gap-3">
        {photos.map((photo) => {
          const url = urls[photo.storage_path];
          return (
            <Pressable
              key={photo.id}
              accessibilityRole="imagebutton"
              accessibilityLabel="Open photo"
              className="size-24 overflow-hidden rounded-lg border border-border bg-muted active:opacity-70"
              onPress={() => setViewing(photo)}>
              {url ? <Image source={{ uri: url }} className="h-full w-full" resizeMode="cover" /> : null}
            </Pressable>
          );
        })}
        {editable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add photo"
            accessibilityState={{ disabled: atLimit || adding }}
            disabled={atLimit || adding}
            className={`size-24 items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-card ${
              atLimit || adding ? 'opacity-50' : 'active:opacity-70'
            }`}
            onPress={() => setChooserOpen(true)}>
            {adding ? (
              <ActivityIndicator color={colors.brand} />
            ) : (
              <>
                <Icon as={Plus} size={20} className="text-primary" />
                <Text className="text-xs font-medium text-primary">Add photo</Text>
              </>
            )}
          </Pressable>
        ) : null}
      </View>

      {editable && atLimit ? (
        <Text className="text-sm text-muted-foreground">Photo limit reached.</Text>
      ) : null}
      {photos.length === 0 && !editable ? (
        <Text className="text-sm text-muted-foreground">No photos.</Text>
      ) : null}
      {cameraDenied ? (
        <Text className="text-sm text-destructive">
          Camera access is off. Allow it in Android settings to take photos.
        </Text>
      ) : null}
      <ErrorAlert error={addError} />
      <ErrorAlert error={removeError} />

      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent className="gap-3">
          <DialogHeader>
            <DialogTitle>Add photo</DialogTitle>
            <DialogDescription>Choose where the photo comes from.</DialogDescription>
          </DialogHeader>
          <Button className="h-12 rounded-lg" onPress={() => void pick('camera')}>
            <Icon as={Camera} size={18} className="text-primary-foreground" />
            <Text className="text-base font-semibold">Take photo</Text>
          </Button>
          <Button variant="outline" className="h-12 rounded-lg" onPress={() => void pick('gallery')}>
            <Icon as={ImagePlus} size={18} className="text-navy" />
            <Text className="text-base font-semibold">Choose from gallery</Text>
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="gap-3">
          <DialogHeader>
            <DialogTitle>Photo</DialogTitle>
          </DialogHeader>
          {viewing && urls[viewing.storage_path] ? (
            <Image
              source={{ uri: urls[viewing.storage_path] }}
              accessibilityLabel="Photo"
              className="h-80 w-full rounded-lg bg-muted"
              resizeMode="contain"
            />
          ) : null}
          {editable ? (
            <Button
              variant="outline"
              className="h-12 rounded-lg"
              disabled={removing}
              onPress={() => setConfirmRemove(true)}>
              <Text className="text-base font-semibold text-destructive">Remove photo</Text>
            </Button>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this photo?</AlertDialogTitle>
            <AlertDialogDescription>
              The photo will be deleted from the work order.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-12 rounded-lg">
              <Text>Cancel</Text>
            </AlertDialogCancel>
            <Button
              variant="destructive"
              className="h-12 rounded-lg"
              onPress={() => {
                if (viewing) onRemove(viewing.id);
                setConfirmRemove(false);
                setViewing(null);
              }}>
              <Text>Remove photo</Text>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  );
}
