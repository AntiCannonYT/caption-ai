import Link from "next/link";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getTrialStatus } from "@/lib/trial";

export async function NavBar() {
  let userEmail: string | null = null;
  let trialDaysLeft: number | null = null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      userEmail = user.email ?? null;
      const { data: profile } = await supabase
        .from("profiles")
        .select("trial_started_at, is_paid")
        .eq("id", user.id)
        .maybeSingle();
      const status = getTrialStatus(profile);
      trialDaysLeft = status.isPaid ? null : status.daysLeft;
    }
  }

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="font-display text-xl font-bold text-ink">
          Caption AI
        </Link>

        {userEmail ? (
          <div className="flex items-center gap-5">
            <Link href="/generate" className="text-sm font-medium text-ink-muted hover:text-ink">
              Generate
            </Link>
            <Link href="/dashboard" className="text-sm font-medium text-ink-muted hover:text-ink">
              Dashboard
            </Link>
            {trialDaysLeft !== null && (
              <span className="rounded-full bg-success-tint px-3.5 py-2 text-xs font-bold text-success">
                ● {trialDaysLeft} {trialDaysLeft === 1 ? "day" : "days"} left in free trial
              </span>
            )}
            <div
              className="h-9 w-9 rounded-full bg-accent-tint"
              title={userEmail}
              aria-hidden="true"
            />
          </div>
        ) : (
          <div className="flex items-center gap-8">
            <Link href="/#how-it-works" className="text-sm font-medium text-ink-muted hover:text-ink">
              How it works
            </Link>
            <Link href="/login" className="text-sm font-medium text-ink-muted hover:text-ink">
              Login
            </Link>
            <Link
              href="/login?intent=signup"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-strong"
            >
              Start Free Trial
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
