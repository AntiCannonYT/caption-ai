import Link from "next/link";
import { redirect } from "next/navigation";
import { NavBar } from "@/components/nav-bar";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getTrialStatus } from "@/lib/trial";
import { getPlatform } from "@/lib/platforms";

type CaptionRow = {
  id: string;
  platform_id: string;
  body: string;
  created_at: string;
};

const SAMPLE_CAPTIONS: CaptionRow[] = [
  {
    id: "sample-1",
    platform_id: "instagram",
    body: "Chasing sunsets and finish lines 🌅 Some days the view is the reward — today it was both.",
    created_at: new Date().toISOString(),
  },
  {
    id: "sample-2",
    platform_id: "linkedin",
    body: "Excited to share that our team shipped a major milestone this week...",
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();
  let email = "";
  let trialDaysLeft = 0;
  let isPaid = false;
  let generatedCount = 0;
  let savedCount = 0;
  let platformsUsed = 0;
  let captions: CaptionRow[] = SAMPLE_CAPTIONS;
  let usingSampleData = true;

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect("/login?next=/dashboard");

    email = user.email ?? "";

    const [{ data: profile }, { data: capRows }, { count: genCount }, { data: genRows }] =
      await Promise.all([
        supabase.from("profiles").select("trial_started_at, is_paid").eq("id", user.id).maybeSingle(),
        supabase
          .from("captions")
          .select("id, platform_id, body, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("generation_log")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase.from("generation_log").select("platform_id").eq("user_id", user.id),
      ]);

    const trial = getTrialStatus(profile);
    trialDaysLeft = trial.daysLeft;
    isPaid = trial.isPaid;
    generatedCount = genCount ?? 0;
    savedCount = capRows?.length ?? 0;
    platformsUsed = new Set((genRows ?? []).map((r) => r.platform_id)).size;
    if (capRows && capRows.length > 0) {
      captions = capRows;
      usingSampleData = false;
    } else {
      captions = [];
      usingSampleData = false;
    }
  }

  return (
    <>
      <NavBar />
      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-6 py-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold text-ink">
              {configured ? `Welcome back${email ? `, ${email.split("@")[0]}` : ""}` : "Dashboard"}
            </h1>
            <Link
              href="/generate"
              className="rounded-xl bg-accent px-5.5 py-3.5 text-sm font-bold text-white hover:bg-accent-strong"
            >
              + New Caption
            </Link>
          </div>

          {!configured && (
            <div className="mt-6 rounded-xl border border-dashed border-accent/50 bg-accent-tint px-5 py-4 text-sm text-accent-strong">
              Supabase isn&apos;t configured yet — showing sample data. Set NEXT_PUBLIC_SUPABASE_URL
              and NEXT_PUBLIC_SUPABASE_ANON_KEY in <code>.env.local</code> to see your real account.
            </div>
          )}

          {configured && !isPaid && (
            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-accent-strong px-7 py-6 text-white">
              <div>
                <p className="text-lg font-bold">{trialDaysLeft} days left in your free trial</p>
                <p className="mt-1 text-sm text-white/80">
                  Upgrade any time to keep unlimited captions after your trial ends.
                </p>
              </div>
              <button className="rounded-xl bg-white px-5.5 py-3.5 text-sm font-bold text-accent-strong">
                Upgrade to Pro
              </button>
            </div>
          )}

          <div className="mt-7 grid gap-5 sm:grid-cols-3">
            {[
              ["Captions generated", generatedCount],
              ["Platforms used", platformsUsed],
              ["Saved captions", savedCount],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-2xl bg-surface-soft p-6">
                <p className="text-3xl font-bold text-ink">{value}</p>
                <p className="mt-1 text-[13px] font-medium text-ink-muted">{label}</p>
              </div>
            ))}
          </div>

          <h2 className="mt-10 text-xl font-bold text-ink">Recent captions</h2>
          <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {captions.length === 0 && (
              <p className="px-6 py-8 text-sm text-ink-muted">
                No saved captions yet — head to Generate to make your first one.
              </p>
            )}
            {captions.map((c) => (
              <div key={c.id} className="flex items-center gap-4.5 px-6 py-4.5">
                <div className="h-12 w-12 shrink-0 rounded-lg bg-[#e6e3f5]" aria-hidden="true" />
                <span className="shrink-0 rounded-md bg-accent-tint px-2.5 py-1.5 text-xs font-bold text-ink">
                  {getPlatform(c.platform_id).label}
                </span>
                <p className="flex-1 truncate text-sm text-ink">{c.body}</p>
                <span className="shrink-0 text-xs text-ink-muted">{timeAgo(c.created_at)}</span>
              </div>
            ))}
            {usingSampleData && (
              <p className="bg-surface-soft px-6 py-2 text-[11px] font-medium text-ink-muted">
                Sample data — connect Supabase to see your own history.
              </p>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
