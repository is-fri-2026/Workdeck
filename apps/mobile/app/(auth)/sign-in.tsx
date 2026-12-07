import { ArrowRight, CircleAlert, Lock, Mail } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { BrandText } from '@/components/brand-text';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-provider';
import { AuthScaffold } from '@/features/auth/auth-scaffold';
import { FieldError } from '@/features/auth/field-error';
import { ForgotPasswordDialog } from '@/features/auth/forgot-password-dialog';
import { IconInput } from '@/features/auth/icon-input';
import { signInSchema, type SignInValues } from '@/features/auth/schemas';
import { signInErrorMessage } from '@/lib/errors';
import { zodResolver } from '@/lib/forms';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const { authMessage, clearAuthMessage } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const run = async ({ email, password }: SignInValues) => {
    setSubmitting(true);
    setFormError(null);
    clearAuthMessage();
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setFormError(signInErrorMessage(error));
    } catch {
      setFormError(signInErrorMessage({ name: 'AuthRetryableFetchError' }));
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

  const bannerMessage = formError ?? authMessage;

  return (
    <AuthScaffold
      tagline="On site. Always moving forward."
      footer="Reliable solutions for efficient technicians.">
      <View className="items-center gap-1">
        <Text className="text-2xl font-bold text-navy">Sign in to Workdeck</Text>
        <Text className="text-sm text-muted-foreground">Mobile app for service technicians</Text>
      </View>

      <View className="gap-3">
        {bannerMessage ? (
          <Alert icon={CircleAlert} variant="destructive">
            <AlertDescription className="pl-6 text-destructive">
              <BrandText>{bannerMessage}</BrandText>
            </AlertDescription>
          </Alert>
        ) : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.email?.message}>
              <IconInput
                icon={Mail}
                placeholder="Email"
                accessibilityLabel="Email"
                autoComplete="email"
                keyboardType="email-address"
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
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <FieldError message={errors.password?.message}>
              <IconInput
                ref={passwordRef}
                icon={Lock}
                passwordToggle
                placeholder="Password"
                accessibilityLabel="Password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={onSubmit}
                invalid={!!errors.password}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            </FieldError>
          )}
        />

        <ForgotPasswordDialog />

        <Button
          size="lg"
          className="h-12 rounded-lg"
          disabled={submitting}
          onPress={onSubmit}
          accessibilityState={{ disabled: submitting, busy: submitting }}>
          {submitting ? <ActivityIndicator color="#FFFFFF" /> : null}
          <Text>{submitting ? 'Signing in…' : 'Sign in'}</Text>
          {submitting ? null : <Icon as={ArrowRight} size={18} className="text-primary-foreground" />}
        </Button>
      </View>
    </AuthScaffold>
  );
}
