import { LogOut } from 'lucide-react-native';
import { useState } from 'react';

import { BrandText } from '@/components/brand-text';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-provider';

// Red button that asks for confirmation before signing out (Design 5.1, named exception).
export function SignOutButton() {
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="h-12 rounded-lg">
          <Icon as={LogOut} size={18} className="text-white" />
          <Text>Sign out</Text>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            <BrandText>Sign out of Workdeck?</BrandText>
          </AlertDialogTitle>
          <AlertDialogDescription>
            You will need to sign in again to see your work orders.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-12 rounded-lg">
            <Text>Cancel</Text>
          </AlertDialogCancel>
          {/* Not AlertDialogAction: it would pass the red fill on to the label's classes. */}
          <Button
            variant="destructive"
            className="h-12 rounded-lg"
            onPress={() => {
              setOpen(false);
              void signOut();
            }}>
            <Text>Sign out</Text>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
