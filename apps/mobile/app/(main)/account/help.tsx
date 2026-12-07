import { Mail, Phone, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { BrandText } from '@/components/brand-text';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { AccountScaffold } from '@/features/profile/account-scaffold';
import { errorMessages } from '@/lib/errors';
import { useOpenUrl } from '@/lib/open-url';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/support';

function ContactRow({ icon, value, url }: { icon: LucideIcon; value: string; url: string }) {
  const link = useOpenUrl();

  return (
    <View className="gap-1">
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={value}
        className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 active:bg-muted"
        onPress={() => link.open(url)}>
        <Icon as={icon} size={20} className="text-primary" />
        <Text className="flex-1 text-base font-bold text-primary underline">{value}</Text>
      </Pressable>
      {link.failed ? (
        <Text className="text-sm text-muted-foreground">{errorMessages.noAppForLink}</Text>
      ) : null}
    </View>
  );
}

// Help & support (TEC-20): fixed Workdeck contacts that open the mail or calling app.
export default function HelpScreen() {
  return (
    <AccountScaffold title="Help & support">
      <Text className="text-sm text-muted-foreground">
        <BrandText>Questions or problems with the app? Contact Workdeck support.</BrandText>
      </Text>
      <View className="gap-3">
        <ContactRow icon={Mail} value={SUPPORT_EMAIL} url={`mailto:${SUPPORT_EMAIL}`} />
        <ContactRow
          icon={Phone}
          value={SUPPORT_PHONE}
          url={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`}
        />
      </View>
    </AccountScaffold>
  );
}
