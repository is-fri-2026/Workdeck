import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CircleAlert, Lock, Mail } from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, TextInput, ToastAndroid, View } from 'react-native';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-provider';
import { FieldError } from '@/features/auth/field-error';
import { IconInput } from '@/features/auth/icon-input';
import { AccountScaffold } from '@/features/profile/account-scaffold';
import { myProfileQueryKey, useMyProfileDetails } from '@/features/profile/queries';
import { requestEmailChange } from '@/features/profile/requests';
import { changeEmailSchema, type ChangeEmailValues } from '@/features/profile/schemas';
import { zodResolver } from '@/lib/forms';

export default function ChangeEmailScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const details = useMyProfileDetails();
  const currentEmail = details.data?.email ?? '';
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const schema = useMemo(() => changeEmailSchema(currentEmail), [currentEmail]);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangeEmailValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', currentPassword: '' },
  });

  const run = async (values: ChangeEmailValues) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const message = await requestEmailChange({
        email: values.email,
        currentPassword: values.currentPassword,
      });
      if (message) {
        setFormError(message);
        return;
      }
      if (profile) {
        await queryClient.invalidateQueries({ queryKey: myProfileQueryKey(profile.id) });
      }
      ToastAndroid.show('Email changed.', ToastAndroid.SHORT);
      router.back();
    } finally {
      setSubmitting(false);
    }
  };

  // The ref guard makes a double tap send one request.
  const onSubmit = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    void handleSubmit(run)().finally(() => {
      inFlight.current = false;
    });
  };

  return (
    <AccountScaffold title="Change email">
      <View className="gap-3">
        {currentEmail ? (
          <View className="gap-1 px-1">
            <Text className="text-xs text-muted-foreground">Current email</Text>
            <Text className="text-base text-navy">{currentEmail}</Text>
          </View>
        ) : null}

        {formError ? (
          <Alert icon={CircleAlert} variant="destructive">
            <AlertDescription className="pl-6 text-destructive">{formError}</AlertDescription>
          </Alert>
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.email?.message}>
              <IconInput
                icon={Mail}
                placeholder="New email"
                accessibilityLabel="New email"
                keyboardType="email-address"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                invalid={!!errors.email}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            </FieldError>
          )}
        />

        <Controller
          control={control}
          name="currentPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.currentPassword?.message}>
              <IconInput
                ref={passwordRef}
                icon={Lock}
                passwordToggle
                placeholder="Current password"
                accessibilityLabel="Current password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={onSubmit}
                invalid={!!errors.currentPassword}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            </FieldError>
          )}
        />

        <Button
          size="lg"
          className="h-12 rounded-lg"
          disabled={submitting}
          onPress={onSubmit}
          accessibilityState={{ disabled: submitting, busy: submitting }}>
          {submitting ? <ActivityIndicator color="#FFFFFF" /> : null}
          <Text className="text-base font-semibold">{submitting ? 'Saving…' : 'Save email'}</Text>
        </Button>
      </View>
    </AccountScaffold>
  );
}
