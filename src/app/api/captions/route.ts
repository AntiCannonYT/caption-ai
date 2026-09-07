import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { PLATFORMS, TONES } from "@/lib/platforms";
import { isSameOrigin } from "@/lib/csrf";

const MAX_BODY_LENGTH = 3000; // generous — Facebook's own cap is the largest platform max, ~63k, but no caption needs that
const MAX_HASHTAGS = 15;
const MAX_HASHTAG_LENGTH = 50;
const MAX_DESCRIPTION_LENGTH = 2000;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase isn't configured yet." }, { status: 501 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to save captions." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const { platformId, tone, text, hashtags, description } = (body ?? {}) as Record<
    string,
    unknown
  >;

  if (typeof text !== "string" || !text.trim()) {
    return NextResponse.json({ error: "Missing caption text." }, { status: 400 });
  }
  if (typeof platformId !== "string" || !PLATFORMS.some((p) => p.id === platformId)) {
    return NextResponse.json({ error: "Unknown platform." }, { status: 400 });
  }
  if (text.length > MAX_BODY_LENGTH) {
    return NextResponse.json({ error: "Caption is too long." }, { status: 400 });
  }
  if (
    hashtags !== undefined &&
    (!Array.isArray(hashtags) ||
      hashtags.length > MAX_HASHTAGS ||
      hashtags.some((h) => typeof h !== "string" || h.length > MAX_HASHTAG_LENGTH))
  ) {
    return NextResponse.json({ error: "Invalid hashtags." }, { status: 400 });
  }
  if (description !== undefined && typeof description !== "string") {
    return NextResponse.json({ error: "Invalid description." }, { status: 400 });
  }

  const safeTone = typeof tone === "string" && (TONES as readonly string[]).includes(tone)
    ? tone
    : TONES[0];

  const { error } = await supabase.from("captions").insert({
    user_id: user.id,
    platform_id: platformId,
    tone: safeTone,
    body: text,
    hashtags: Array.isArray(hashtags) ? hashtags : [],
    source_description:
      typeof description === "string" ? description.slice(0, MAX_DESCRIPTION_LENGTH) : null,
  });

  if (error) {
    console.error("captions insert failed:", error.message);
    return NextResponse.json({ error: "Couldn't save the caption." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
