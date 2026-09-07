import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getTrialStatus } from "@/lib/trial";
import { generateCaptions } from "@/lib/ai";
import { PLATFORMS, TONES } from "@/lib/platforms";
import { isSameOrigin } from "@/lib/csrf";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB, matches the dropzone copy in the UI
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 64 * 1024; // + headroom for the other form fields
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  // Reject oversized bodies before parsing rather than after — formData()
  // buffers the whole request into memory first. A spoofed Content-Length
  // doesn't defeat this on Vercel (its own platform body-size cap is the
  // real backstop); this is the defense-in-depth layer for other hosts.
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }

  const supabaseReady = isSupabaseConfigured();
  // Fail closed in production: without Supabase configured there is no auth,
  // no trial gate, and no rate limit, so this would otherwise be a free,
  // anonymous proxy to whichever AI API key is set. The unauthenticated
  // fallback below only runs in local dev, where it's a convenience for
  // testing the UI before Supabase is wired up.
  if (!supabaseReady && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Server isn't configured yet." }, { status: 503 });
  }

  const form = await request.formData();
  const description = String(form.get("description") ?? "").slice(0, 2000);
  const platformIdRaw = String(form.get("platformId") ?? "instagram");
  const toneRaw = String(form.get("tone") ?? "Casual");
  const image = form.get("image");

  // Only accept known platform/tone values — everything downstream (the
  // prompt, the DB row) assumes one of these, not arbitrary client input.
  const platformId = PLATFORMS.some((p) => p.id === platformIdRaw) ? platformIdRaw : "instagram";
  const tone = (TONES as readonly string[]).includes(toneRaw) ? toneRaw : TONES[0];

  if (!description.trim() && !(image instanceof File)) {
    return NextResponse.json(
      { error: "Add a photo, a description, or both." },
      { status: 400 }
    );
  }

  let imageDataUrl: string | undefined;
  if (image instanceof File && image.size > 0) {
    if (image.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Image is larger than 10MB." }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_TYPES.has(image.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, or WebP images are supported." },
        { status: 400 }
      );
    }
    const buffer = Buffer.from(await image.arrayBuffer());
    imageDataUrl = `data:${image.type};base64,${buffer.toString("base64")}`;
  }

  // Auth + trial + rate-limit gate. Skipped only in local dev without
  // Supabase configured (see the fail-closed check above for production).
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  let logId: string | null = null;

  if (supabaseReady) {
    supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in to generate captions." }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("trial_started_at, is_paid")
      .eq("id", user.id)
      .maybeSingle();
    const trial = getTrialStatus(profile);
    if (!trial.active) {
      return NextResponse.json(
        { error: "Your free trial has ended. Upgrade to keep generating captions." },
        { status: 402 }
      );
    }

    // Atomic check-and-claim via a SECURITY DEFINER Postgres function (see
    // supabase/schema.sql — claim_generation_slot) rather than a
    // SELECT-count-here-then-INSERT-later pattern. The latter is racy: N
    // concurrent requests would all read the same "under the limit" count
    // before any of their inserts land, and all N would pass. The DB
    // function closes that by locking a per-user row for the duration of
    // the check + insert, so concurrent calls for the same user serialize.
    const { data: claimedId, error: claimError } = await supabase.rpc("claim_generation_slot", {
      p_platform_id: platformId,
    });
    if (claimError) {
      console.error("claim_generation_slot failed:", claimError.message);
      return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
    if (!claimedId) {
      return NextResponse.json(
        { error: "You're generating captions faster than we can keep up — try again in a minute." },
        { status: 429 }
      );
    }
    logId = claimedId as string;
  }

  try {
    const { provider, captions } = await generateCaptions({
      description,
      platformId,
      tone,
      imageDataUrl,
    });

    if (supabase && logId) {
      const { error: markError } = await supabase.rpc("mark_generation_result", {
        p_log_id: logId,
        p_provider: provider,
      });
      if (markError) console.error("mark_generation_result failed:", markError.message);
    }

    return NextResponse.json({ provider, captions });
  } catch {
    if (supabase && logId) {
      await supabase.rpc("mark_generation_result", { p_log_id: logId, p_provider: "error" });
    }
    return NextResponse.json(
      { error: "Couldn't generate captions right now. Try again in a moment." },
      { status: 502 }
    );
  }
}
