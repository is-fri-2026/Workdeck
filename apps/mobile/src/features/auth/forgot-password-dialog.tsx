import { Pressable } from 'react-native';
import { useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Text } from '@/components/ui/text';

// Explains that the manager resets passwords (PRD 5). Makes no network call.
export function ForgotPasswordDialog() {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Pressable
          accessibilityRole="button"
          className="min-h-12 justify-center self-end px-1">
          <Text className="text-xs font-medium text-primary">Forgot password?</Text>
        </Pressable>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Forgot your password?</AlertDialogTitle>
          <AlertDialogDescription>
            Ask your manager to set a new temporary password for you.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction>
            <Text>OK</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
