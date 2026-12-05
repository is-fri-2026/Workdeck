import type { LucideIcon } from 'lucide-react-native';
import { Building2, Mail, Phone } from 'lucide-react-native';
import { View } from 'react-native';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { errorMessages } from '@/lib/errors';

type ProfileDetails = {
  email: string;
  company: string | null;
  phone: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // null when loading failed.
  details: ProfileDetails | null;
  loading: boolean;
};

function DetailLine({
  icon,
  label,
  text,
  tabular,
}: {
  icon: LucideIcon;
  label: string;
  text: string;
  tabular?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${text}`}
      className="flex-row items-start gap-3">
      <View className="pt-0.5">
        <Icon as={icon} size={18} className="text-muted-foreground" />
      </View>
      <Text
        className="shrink text-base text-navy"
        style={tabular ? { fontVariant: ['tabular-nums'] } : undefined}>
        {text}
      </Text>
    </View>
  );
}

// Company, email and phone, opened from the (i) button in the Profile header (F13).
export function ProfileDetailsDialog({ open, onOpenChange, details, loading }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4">
        <DialogHeader>
          <DialogTitle>My details</DialogTitle>
        </DialogHeader>

        {loading ? (
          <View className="gap-3" accessibilityLabel="Loading your details">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-32" />
          </View>
        ) : details ? (
          <View className="gap-3">
            {details.company ? (
              <DetailLine icon={Building2} label="Company" text={details.company} />
            ) : null}
            <DetailLine icon={Mail} label="Email" text={details.email} />
            {details.phone ? (
              <DetailLine icon={Phone} label="Phone" text={details.phone} tabular />
            ) : null}
          </View>
        ) : (
          <Text className="text-sm text-muted-foreground">{errorMessages.profileLoadFailed}</Text>
        )}
      </DialogContent>
    </Dialog>
  );
}
