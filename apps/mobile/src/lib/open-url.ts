import { useState } from 'react';
import { Linking } from 'react-native';

/**
 * Hands a `tel:` or `mailto:` link to Android. `failed` turns true when no app on the phone can
 * open it (no mail app, no dialer), so the screen can say so instead of doing nothing.
 */
export function useOpenUrl() {
  const [failed, setFailed] = useState(false);

  function open(url: string) {
    Linking.openURL(url).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  }

  return { open, failed };
}
