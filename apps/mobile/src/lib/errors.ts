// All user-facing error copy (Tech.md 5.3). Keep in sync with the web copy once it exists.

export const errorMessages = {
  emailRequired: 'Enter your email.',
  emailInvalid: 'Enter a valid email address.',
  passwordRequired: 'Enter your password.',
  invalidCredentials: 'Incorrect email or password.',
  deactivated: 'This account has been deactivated. Contact your manager.',
  notTechnician:
    'This app is for technicians. Managers and administrators use the Workdeck web app.',
  noProfile: "This account isn't set up yet. Contact your manager.",
  rateLimited: 'Too many attempts. Wait a moment and try again.',
  network: 'No internet connection. Connect and try again.',
  generic: 'Something went wrong. Try again.',
  newPasswordRequired: 'Enter a new password.',
  passwordTooShort: 'Use at least 8 characters.',
  passwordTooLong: 'Use 72 characters or fewer.',
  passwordMismatch: "Passwords don't match.",
  samePassword: "Choose a password that's different from your temporary password.",
  weakPassword: 'Choose a stronger password.',
  invalidInput: 'Use between 8 and 72 characters.',
  notAuthorized: "Your password can't be changed right now. Sign in again.",
  ordersLoadFailed: "We couldn't load your work orders.",
  statisticsLoadFailed: "We couldn't load your statistics.",
  currentPasswordRequired: 'Enter your current password.',
  wrongPassword: 'Your current password is incorrect.',
  sameAsCurrentPassword: "Choose a password that's different from your current one.",
  newEmailRequired: 'Enter a new email address.',
  sameEmail: 'This is already your email address.',
  emailInUse: 'This email address is already in use.',
  profileLoadFailed: "We couldn't load your details.",
  notificationsLoadFailed: "We couldn't load your notifications.",
  noAppForLink: 'No app on this phone can open this.',
} as const;

export type SignOutReason = 'deactivated' | 'not_technician' | 'no_profile';

export function signOutReasonMessage(reason: SignOutReason): string {
  switch (reason) {
    case 'deactivated':
      return errorMessages.deactivated;
    case 'not_technician':
      return errorMessages.notTechnician;
    case 'no_profile':
      return errorMessages.noProfile;
  }
}

type ErrorLike = { name?: string; code?: string; message?: string; status?: number };

function isNetworkError(error: ErrorLike): boolean {
  return (
    error.name === 'AuthRetryableFetchError' ||
    error.name === 'FunctionsFetchError' ||
    error.status === 0 ||
    /network request failed/i.test(error.message ?? '')
  );
}

// Maps a Supabase Auth error from signInWithPassword.
export function signInErrorMessage(error: ErrorLike): string {
  if (isNetworkError(error)) return errorMessages.network;
  switch (error.code) {
    case 'invalid_credentials':
      return errorMessages.invalidCredentials;
    case 'user_banned':
      return errorMessages.deactivated;
    case 'over_request_rate_limit':
      return errorMessages.rateLimited;
    default:
      return errorMessages.generic;
  }
}

// Maps the stable `{ code }` returned by the change-password Edge Function.
export function changePasswordErrorMessage(code: string | null, networkFailure = false): string {
  if (networkFailure) return errorMessages.network;
  switch (code) {
    case 'same_password':
      return errorMessages.samePassword;
    case 'weak_password':
      return errorMessages.weakPassword;
    case 'invalid_input':
      return errorMessages.invalidInput;
    case 'not_authorized':
      return errorMessages.notAuthorized;
    default:
      return errorMessages.generic;
  }
}

// Maps a Supabase Auth error from a signed-in password change (profile tab).
export function ownPasswordErrorMessage(error: ErrorLike): string {
  if (isNetworkError(error)) return errorMessages.network;
  switch (error.code) {
    case 'same_password':
      return errorMessages.sameAsCurrentPassword;
    case 'weak_password':
      return errorMessages.weakPassword;
    case 'current_password_mismatch':
    case 'current_password_required':
    case 'invalid_credentials':
      return errorMessages.wrongPassword;
    case 'over_request_rate_limit':
      return errorMessages.rateLimited;
    default:
      return errorMessages.generic;
  }
}

// Maps the stable `{ code }` returned by the change-email Edge Function.
export function changeEmailErrorMessage(code: string | null, networkFailure = false): string {
  if (networkFailure) return errorMessages.network;
  switch (code) {
    case 'wrong_password':
      return errorMessages.wrongPassword;
    case 'same_email':
      return errorMessages.sameEmail;
    case 'email_exists':
      return errorMessages.emailInUse;
    case 'rate_limited':
      return errorMessages.rateLimited;
    case 'invalid_input':
      return errorMessages.emailInvalid;
    case 'not_authorized':
      return errorMessages.notAuthorized;
    default:
      return errorMessages.generic;
  }
}

// Order details (task 003): English copy for the stable RPC error codes.
export const rpcErrorMessages: Record<string, string> = {
  invalid_order_state: "This order has changed, so that action isn't available now.",
  invalid_input: 'Check what you entered and try again.',
  clock_already_running:
    "You're already working on another order. Finish it before starting this one.",
  break_already_open: 'You already have a break running.',
  photo_limit_reached: 'Photo limit reached.',
  correction_window_closed: 'The correction time for this order has passed.',
  no_signature_reason_required: 'Enter a reason for no signature.',
  appointment_not_started: "This appointment hasn't started yet.",
  invalid_time: "Check the times. The finish can't be in the future or before the start.",
  not_authorized: "You can't do that right now. Sign in again.",
  order_not_found: "This order isn't available. It may no longer be assigned to you.",
};

/** Error code from a Supabase RPC error (`error.message` is one stable code). */
export function rpcErrorCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as ErrorLike).message ?? '').trim();
    if (message in rpcErrorMessages) return message;
  }
  return null;
}

export function rpcErrorMessage(error: unknown): string {
  const code = rpcErrorCode(error);
  if (code) return rpcErrorMessages[code];
  if (error && typeof error === 'object' && isNetworkError(error as ErrorLike)) {
    return errorMessages.network;
  }
  return errorMessages.generic;
}
