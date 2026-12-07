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
import { Text } from '@/components/ui/text';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

// PRD 6.4: finishing asks for confirmation. Unticked checklist items never block it (AC-8).
export function FinishDialog({ open, onOpenChange, onConfirm }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Finish this service?</AlertDialogTitle>
          <AlertDialogDescription>
            Your work time stops. You can still add notes, photos and the signature afterwards.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-12 rounded-lg">
            <Text>Cancel</Text>
          </AlertDialogCancel>
          <Button
            className="h-12 rounded-lg"
            onPress={() => {
              onOpenChange(false);
              onConfirm();
            }}>
            <Text>Finish service</Text>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
