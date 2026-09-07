"use client";

import { useRef, useState } from "react";
import { PLATFORMS, TONES } from "@/lib/platforms";
import type { CaptionOption } from "@/lib/ai";

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4.5 py-2.5 text-sm font-medium transition-colors ${
        selected
          ? "border-accent bg-accent text-white"
          : "border-border bg-surface text-ink hover:border-accent/50"
      }`}
    >
      {children}
    </button>
  );
}

export function GenerateForm() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [platformId, setPlatformId] = useState(PLATFORMS[0].id);
  const [tone, setTone] = useState<string>(TONES[0]);

  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [captions, setCaptions] = useState<CaptionOption[] | null>(null);
  const [savedLabels, setSavedLabels] = useState<Set<string>>(new Set());
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const platform = PLATFORMS.find((p) => p.id === platformId)!;

  function handleFile(file: File | null) {
    setImageFile(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  }

  async function submit() {
    setStatus("loading");
    setError(null);
    setCaptions(null);

    const form = new FormData();
    form.set("description", description);
    form.set("platformId", platformId);
    form.set("tone", tone);
    if (imageFile) form.set("image", imageFile);

    try {
      const res = await fetch("/api/generate", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setCaptions(data.captions);
      setStatus("idle");
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  async function saveCaption(c: CaptionOption) {
    setSavedLabels((prev) => new Set(prev).add(c.label));
    try {
      await fetch("/api/captions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platformId,
          tone,
          text: c.text,
          hashtags: c.hashtags,
          description,
        }),
      });
    } catch {
      // Non-critical — the caption is still visible on screen either way.
    }
  }

  function copyCaption(c: CaptionOption) {
    const full = [c.text, c.hashtags.map((h) => `#${h}`).join(" ")].filter(Boolean).join("\n\n");
    navigator.clipboard.writeText(full);
    setCopiedLabel(c.label);
    setTimeout(() => setCopiedLabel(null), 1800);
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-6 pt-8 pb-24 lg:grid-cols-[1fr,420px]">
      <div className="flex flex-col gap-7">
        {/* 1. Upload */}
        <div>
          <p className="mb-2 text-sm font-bold text-ink">1. Upload a photo (optional)</p>
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-accent/40 bg-surface-soft px-6 py-10 text-center"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
            {imagePreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imagePreview} alt="Selected upload preview" className="h-40 rounded-lg object-cover" />
            ) : (
              <div className="h-12 w-12 rounded-full bg-accent-tint" aria-hidden="true" />
            )}
            <p className="text-[15px] font-medium text-ink">
              {imageFile ? imageFile.name : "Drag & drop an image, or click to browse"}
            </p>
            <p className="text-[13px] text-ink-muted">PNG or JPG, up to 10MB</p>
          </div>
        </div>

        {/* 2. Description */}
        <div>
          <p className="mb-2 text-sm font-bold text-ink">2. Describe your post (optional)</p>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            placeholder="e.g. Sunset hike with friends, celebrating finishing our first 10K..."
            className="w-full rounded-xl border border-border bg-surface px-4.5 py-4 text-[15px] text-ink outline-none placeholder:text-ink-muted focus:border-accent"
          />
        </div>

        {/* 3. Platform */}
        <div>
          <p className="mb-2 text-sm font-bold text-ink">3. Choose platform</p>
          <div className="flex flex-wrap gap-2.5">
            {PLATFORMS.map((p) => (
              <Chip key={p.id} selected={p.id === platformId} onClick={() => setPlatformId(p.id)}>
                {p.label}
              </Chip>
            ))}
          </div>
        </div>

        {/* 4. Tone */}
        <div>
          <p className="mb-2 text-sm font-bold text-ink">4. Tone</p>
          <div className="flex flex-wrap gap-2.5">
            {TONES.map((t) => (
              <Chip key={t} selected={t === tone} onClick={() => setTone(t)}>
                {t}
              </Chip>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={submit}
          disabled={status === "loading"}
          className="w-full rounded-xl bg-accent py-4.5 text-base font-bold text-white hover:bg-accent-strong disabled:opacity-60"
        >
          {status === "loading" ? "Writing captions…" : "✦ Generate Captions"}
        </button>
        {error && <p className="text-sm font-medium text-red-500">{error}</p>}

        {/* Results */}
        {captions && (
          <div className="flex flex-col gap-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-bold text-ink">Your captions for {platform.label}</h2>
              <span className="text-xs text-ink-muted">Pick your favorite, or regenerate</span>
            </div>
            {captions.map((c) => (
              <div key={c.label} className="rounded-2xl border border-border bg-surface p-6">
                <span className="rounded-full bg-accent-tint px-3 py-1.5 text-xs font-bold text-accent-strong">
                  {c.label}
                </span>
                <p className="mt-3.5 text-[15px] text-ink">{c.text}</p>
                {c.hashtags.length > 0 && (
                  <p className="mt-2 text-sm text-accent">
                    {c.hashtags.map((h) => `#${h}`).join(" ")}
                  </p>
                )}
                <div className="mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => copyCaption(c)}
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-strong"
                  >
                    {copiedLabel === c.label ? "Copied ✓" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveCaption(c)}
                    disabled={savedLabels.has(c.label)}
                    className="rounded-lg border border-border px-4 py-2 text-xs font-bold text-ink hover:bg-surface-soft disabled:opacity-50"
                  >
                    {savedLabels.has(c.label) ? "Saved ✓" : "♡ Save"}
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={submit}
              disabled={status === "loading"}
              className="w-fit rounded-xl bg-accent px-6 py-3.5 text-sm font-bold text-white hover:bg-accent-strong"
            >
              ↻ Regenerate all
            </button>
          </div>
        )}
      </div>

      {/* Live preview */}
      <div className="flex flex-col gap-5">
        <p className="text-xs font-bold tracking-wide text-ink-muted">LIVE PREVIEW</p>
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="flex items-center gap-2.5 px-4 py-3.5">
            <div className="h-9 w-9 rounded-full bg-accent-tint" aria-hidden="true" />
            <span className="text-sm font-bold text-ink">your_handle</span>
          </div>
          {imagePreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imagePreview} alt="" className="aspect-square w-full object-cover" />
          ) : (
            <div className="aspect-square w-full bg-[#e6e3f5]" />
          )}
          <div className="flex flex-col gap-1.5 px-4 py-4">
            <p className="text-sm text-ink">
              <span className="font-bold">your_handle</span>{" "}
              {captions?.[0]?.text ?? description ?? "Your generated caption will appear here."}
            </p>
            {captions?.[0]?.hashtags && (
              <p className="text-sm text-accent">
                {captions[0].hashtags.map((h) => `#${h}`).join(" ")}
              </p>
            )}
          </div>
        </div>
        <div className="rounded-2xl bg-surface-soft p-5">
          <p className="text-sm font-bold text-ink">💡 Tip</p>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            The more specific your description, the better the caption. Mention the mood, the
            moment, and who it&apos;s for.
          </p>
        </div>
      </div>
    </div>
  );
}
