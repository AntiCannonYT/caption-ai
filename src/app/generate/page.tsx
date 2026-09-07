import { NavBar } from "@/components/nav-bar";
import { GenerateForm } from "@/components/generate-form";

export default function GeneratePage() {
  return (
    <>
      <NavBar />
      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-6 pt-12 pb-4">
          <h1 className="text-3xl font-bold text-ink">Create your caption</h1>
          <p className="mt-1.5 text-[15px] text-ink-muted">
            Add a photo, describe your post, or both — then pick where it&apos;s going.
          </p>
        </div>
        <GenerateForm />
      </main>
    </>
  );
}
