"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({
  initialIntent,
  next,
}: {
  initialIntent: "login" | "signup";
  next: string;
}) {
  const router = useRouter();
  const [intent, setIntent] = useState(initialIntent);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "check-email">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setError(null);
    const supabase = createClient();

    if (intent === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${next}` },
      });
      if (error) {
        setStatus("error");
        setError(error.message);
        return;
      }
      // If email confirmation is off, signUp already returns a session.
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        router.push(next);
        router.refresh();
      } else {
        setStatus("check-email");
      }
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setStatus("error");
      setError(error.message);
      return;
    }
    router.push(next);
    router.refresh();
  }

  if (status === "check-email") {
    return (
      <div className="mt-8 text-sm text-ink-muted">
        <p className="font-bold text-ink">Check your email</p>
        <p className="mt-2">We sent a confirmation link to {email}. Click it to start your trial.</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="mt-6 text-2xl font-bold text-ink">
        {intent === "signup" ? "Start your free trial" : "Welcome back"}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        {intent === "signup" ? "30 days free, no credit card." : "Log in to keep captioning."}
      </p>

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
            placeholder="you@example.com"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
          Password
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-accent"
            placeholder="At least 6 characters"
          />
        </label>

        {error && <p className="text-sm font-medium text-red-500">{error}</p>}

        <button
          type="submit"
          disabled={status === "loading"}
          className="mt-2 rounded-lg bg-accent px-5 py-3 text-sm font-bold text-white hover:bg-accent-strong disabled:opacity-60"
        >
          {status === "loading" ? "…" : intent === "signup" ? "Start Free Trial" : "Log in"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => setIntent(intent === "signup" ? "login" : "signup")}
        className="mt-5 text-sm font-medium text-ink-muted hover:text-accent"
      >
        {intent === "signup" ? "Already have an account? Log in" : "New here? Start a free trial"}
      </button>
    </>
  );
}
