import Link from "next/link";
import { NavBar } from "@/components/nav-bar";
import { PLATFORMS } from "@/lib/platforms";

const STEPS = [
  {
    n: "1",
    title: "Upload or describe",
    body: "Add a photo, write what it's about, or both.",
  },
  {
    n: "2",
    title: "Pick your platform",
    body: "Instagram, LinkedIn, X, TikTok — any platform you post to.",
  },
  {
    n: "3",
    title: "Get your captions",
    body: "Choose from several AI-written options, tuned to fit.",
  },
];

export default function LandingPage() {
  return (
    <>
      <NavBar />
      <main className="flex-1">
        <section className="flex flex-col items-center gap-7 bg-surface-soft px-6 py-24 text-center">
          <span className="rounded-full bg-accent-tint px-4 py-2 text-xs font-bold text-accent-strong">
            ✦ AI-Powered Captions for Every Platform
          </span>
          <h1 className="max-w-3xl text-4xl font-bold text-ink sm:text-5xl">
            Captions that fit any platform, instantly.
          </h1>
          <p className="max-w-xl text-lg text-ink-muted">
            Upload a photo or describe your post. Pick a platform. Get scroll-stopping captions in
            seconds — tuned for Instagram, LinkedIn, X, TikTok, and more.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/login?intent=signup"
              className="rounded-xl bg-accent px-7 py-4 text-base font-bold text-white hover:bg-accent-strong"
            >
              Start Free Trial →
            </Link>
            <Link
              href="#how-it-works"
              className="rounded-xl border border-border bg-surface px-7 py-4 text-base font-bold text-ink hover:bg-surface-soft"
            >
              See how it works
            </Link>
          </div>
          <p className="text-xs text-ink-muted">No credit card required · Free for 30 days</p>
        </section>

        <section id="how-it-works" className="mx-auto max-w-5xl px-6 py-24 text-center">
          <h2 className="text-3xl font-bold text-ink">Three steps to a caption that lands</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.n} className="rounded-2xl bg-surface-soft p-8 text-left">
                <div className="text-3xl font-bold text-accent">{step.n}</div>
                <h3 className="mt-3 text-lg font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-muted">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col items-center gap-6 bg-accent-tint px-6 py-14 text-center">
          <p className="text-xs font-bold tracking-wide text-accent-strong">
            WORKS WITH EVERY PLATFORM YOU POST TO
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
            {PLATFORMS.map((p) => (
              <span key={p.id} className="text-sm font-bold text-ink">
                {p.label}
              </span>
            ))}
            <span className="text-sm font-bold text-ink">+ more</span>
          </div>
        </section>
      </main>

      <footer className="flex items-center justify-between gap-4 bg-[#161329] px-6 py-8 text-sm text-white/60">
        <span>Caption AI © 2026</span>
        <span>Privacy · Terms · Contact</span>
      </footer>
    </>
  );
}
