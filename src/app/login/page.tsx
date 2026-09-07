import Link from "next/link";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage(props: PageProps<"/login">) {
  const params = await props.searchParams;
  const intent = params.intent === "signup" ? "signup" : "login";
  const next = typeof params.next === "string" ? params.next : "/generate";

  return (
    <main className="flex flex-1 items-center justify-center bg-surface-soft px-6 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
        <Link href="/" className="font-display text-lg font-bold text-ink">
          Caption AI
        </Link>
        <LoginForm initialIntent={intent} next={next} />
      </div>
    </main>
  );
}
