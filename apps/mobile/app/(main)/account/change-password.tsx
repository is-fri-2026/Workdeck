import { useRouter } from 'expo-router';
import { CircleAlert, Lock } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, TextInput, ToastAndroid, View } from 'react-native';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { FieldError } from '@/features/auth/field-error';
import { IconInput } from '@/features/auth/icon-input';
import { useMyProfileDetails } from '@/features/profile/queries';
import { AccountScaffold } from '@/features/profile/account-scaffold';
import { changeOwnPassword } from '@/features/profile/requests';
import { ownPasswordSchema, type OwnPasswordValues } from '@/features/profile/schemas';
import { errorMessages } from '@/lib/errors';
import { zodResolver } from '@/lib/forms';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const details = useMyProfileDetails();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const newRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OwnPasswordValues>({
    resolver: zodResolver(ownPasswordSchema),
    defaultValues: { current: '', password: '', confirm: '' },
  });

  const run = async (values: OwnPasswordValues) => {
    const email = details.data?.email;
    if (!email) {
      setFormError(errorMessages.profileLoadFailed);
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const message = await changeOwnPassword({
        email,
        currentPassword: values.current,
        newPassword: values.password,
      });
      if (message) {
        setFormError(message);
        return;
      }
      ToastAndroid.show('Password changed.', ToastAndroid.SHORT);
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
    <AccountScaffold title="Change password">
      <View className="gap-3">
        {formError ? (
          <Alert icon={CircleAlert} variant="destructive">
            <AlertDescription className="pl-6 text-destructive">{formError}</AlertDescription>
          </Alert>
        ) : null}

        <Controller
          control={control}
          name="current"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.current?.message}>
              <IconInput
                icon={Lock}
                passwordToggle
                placeholder="Current password"
                accessibilityLabel="Current password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => newRef.current?.focus()}
                invalid={!!errors.current}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            </FieldError>
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.password?.message}>
              <IconInput
                ref={newRef}
                icon={Lock}
                passwordToggle
                placeholder="New password"
                accessibilityLabel="New password"
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => confirmRef.current?.focus()}
                invalid={!!errors.password}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            </FieldError>
          )}
        />
        <Text className="-mt-1 px-1 text-xs text-muted-foreground">At least 8 characters.</Text>

        <Controller
          control={control}
          name="confirm"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.confirm?.message}>
              <IconInput
                ref={confirmRef}
                icon={Lock}
                passwordToggle
                placeholder="Confirm new password"
                accessibilityLabel="Confirm new password"
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={onSubmit}
                invalid={!!errors.confirm}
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
          <Text className="text-base font-semibold">
            {submitting ? 'Saving…' : 'Save password'}
          </Text>
        </Button>
      </View>
    </AccountScaffold>
  );
}
