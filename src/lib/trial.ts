export const TRIAL_LENGTH_DAYS = 30;

export type TrialStatus = {
  active: boolean;
  daysLeft: number;
  isPaid: boolean;
};

/**
 * Trial starts at signup (profiles.trial_started_at is set to `now()` by the
 * handle_new_user trigger — see supabase/schema.sql) rather than at first
 * generation, so there's no separate counter to keep in sync with auth.
 */
export function getTrialStatus(profile: {
  trial_started_at: string | null;
  is_paid: boolean | null;
} | null): TrialStatus {
  if (!profile) return { active: false, daysLeft: 0, isPaid: false };
  if (profile.is_paid) return { active: true, daysLeft: Infinity, isPaid: true };
  if (!profile.trial_started_at) return { active: false, daysLeft: 0, isPaid: false };

  const started = new Date(profile.trial_started_at).getTime();
  const elapsedDays = (Date.now() - started) / (1000 * 60 * 60 * 24);
  const daysLeft = Math.max(0, Math.ceil(TRIAL_LENGTH_DAYS - elapsedDays));

  return { active: daysLeft > 0, daysLeft, isPaid: false };
}
