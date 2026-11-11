import { useQueryClient } from '@tanstack/react-query';
import { CircleAlert, Lock } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { profileQueryKey, useAuth } from '@/features/auth/auth-provider';
import { AuthScaffold } from '@/features/auth/auth-scaffold';
import { requestPasswordChange } from '@/features/auth/change-password-request';
import { FieldError } from '@/features/auth/field-error';
import { IconInput } from '@/features/auth/icon-input';
import { changePasswordSchema, type ChangePasswordValues } from '@/features/auth/schemas';
import { zodResolver } from '@/lib/forms';

export default function ChangePasswordScreen() {
  const { profile, signOut } = useAuth();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const run = async ({ password }: ChangePasswordValues) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const message = await requestPasswordChange(password);
      if (message) {
        setFormError(message);
      } else if (profile) {
        // The gate moves on once the profile shows must_change_password = false.
        await queryClient.invalidateQueries({ queryKey: profileQueryKey(profile.id) });
      }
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
    <AuthScaffold>
      <View className="items-center gap-1">
        <Text className="text-2xl font-bold text-navy">Set a new password</Text>
        <Text className="text-center text-sm text-muted-foreground">
          You signed in with a temporary password. Choose a new password to continue.
        </Text>
      </View>

      <View className="gap-3">
        {formError ? (
          <Alert icon={CircleAlert} variant="destructive">
            <AlertDescription className="pl-6 text-destructive">{formError}</AlertDescription>
          </Alert>
        ) : null}

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.password?.message}>
              <IconInput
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

        <Button
          variant="ghost"
          className="h-12 rounded-lg"
          disabled={submitting}
          onPress={() => void signOut()}>
          <Text className="text-sm font-medium text-muted-foreground">Sign out</Text>
        </Button>
      </View>
    </AuthScaffold>
  );
}
