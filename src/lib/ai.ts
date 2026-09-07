import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { getPlatform } from "./platforms";

export type GenerateInput = {
  description: string;
  platformId: string;
  tone: string;
  /** data URL, e.g. "data:image/jpeg;base64,..." */
  imageDataUrl?: string;
};

export type CaptionOption = {
  label: string;
  text: string;
  hashtags: string[];
};

/**
 * Which provider actually runs a request is a config read, not a code
 * branch a human picks per-call — swap AI_PROVIDER (or unset both keys) and
 * the rest of the app doesn't change. See the architecture diagram: the
 * /api/generate route only ever calls `generateCaptions`.
 */
type Provider = "anthropic" | "openai" | "mock";

function resolveProvider(): Provider {
  const configured = process.env.AI_PROVIDER as Provider | undefined;
  if (configured === "anthropic" || configured === "openai") return configured;
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  return "mock";
}

function buildPrompt(input: GenerateInput) {
  const platform = getPlatform(input.platformId);
  return `You write social media captions. Write 3 distinct caption options for ${platform.label}.

Platform voice: ${platform.voice}
Requested tone: ${input.tone}
Max length: ${platform.maxLength} characters
Hashtags: ${platform.hashtags} (${platform.hashtags === "none" ? "do not include any" : platform.hashtags === "light" ? "at most 2-3, only if natural" : "3-8, mixing broad and niche"})
Emoji: ${platform.emoji}

What the post is about: ${input.description || "(see attached photo)"}

Respond with ONLY a JSON array of exactly 3 objects, no markdown fences, no commentary:
[{"label": "short 2-4 word description of this option's angle", "text": "the caption body, no hashtags inline", "hashtags": ["without", "hash", "symbols"]}]`;
}

function parseCaptions(raw: string): CaptionOption[] {
  const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, "");
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) throw new Error("Model did not return an array");
  return parsed.slice(0, 3).map((c) => ({
    label: String(c.label ?? "Option"),
    text: String(c.text ?? ""),
    hashtags: Array.isArray(c.hashtags) ? c.hashtags.map(String) : [],
  }));
}

async function generateWithAnthropic(input: GenerateInput): Promise<CaptionOption[]> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const content: Anthropic.MessageParam["content"] = [];

  const SUPPORTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
  if (input.imageDataUrl) {
    const match = input.imageDataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    const mediaType = match?.[1];
    const isSupported = (t: string | undefined): t is (typeof SUPPORTED_IMAGE_TYPES)[number] =>
      !!t && (SUPPORTED_IMAGE_TYPES as readonly string[]).includes(t);
    if (match && isSupported(mediaType)) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: mediaType, data: match[2] },
      });
    }
  }
  content.push({ type: "text", text: buildPrompt(input) });

  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5-20250929",
    max_tokens: 1024,
    messages: [{ role: "user", content }],
  });

  const textBlock = message.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") throw new Error("No text in model response");
  return parseCaptions(textBlock.text);
}

async function generateWithOpenAI(input: GenerateInput): Promise<CaptionOption[]> {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const content: OpenAI.Chat.ChatCompletionContentPart[] = [
    { type: "text", text: buildPrompt(input) },
  ];
  if (input.imageDataUrl) {
    content.unshift({ type: "image_url", image_url: { url: input.imageDataUrl } });
  }

  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o",
    max_tokens: 1024,
    messages: [{ role: "user", content }],
  });

  const text = completion.choices[0]?.message?.content;
  if (!text) throw new Error("No text in model response");
  return parseCaptions(text);
}

/** Deterministic sample output so `npm run dev` works before any API key is set. */
function generateMock(input: GenerateInput): CaptionOption[] {
  const platform = getPlatform(input.platformId);
  const subject = input.description?.trim() || "this moment";
  const hashtagPool: Record<string, string[]> = {
    instagram: ["moodboard", "goodlight", "todayonly"],
    linkedin: ["buildinpublic", "milestone"],
    tiktok: ["fyp", "storytime", "relatable"],
  };
  const tags = platform.hashtags === "none" ? [] : hashtagPool[platform.id] ?? ["caption", "ai"];

  return [
    {
      label: `${input.tone} · warm`,
      text: `Sample caption (no AI key configured yet) — ${subject}, told in a ${input.tone.toLowerCase()} voice for ${platform.label}.`,
      hashtags: tags,
    },
    {
      label: `${input.tone} · short`,
      text: `${subject}. That's the whole caption. [sample output — connect ANTHROPIC_API_KEY or OPENAI_API_KEY]`,
      hashtags: tags.slice(0, 1),
    },
    {
      label: `${input.tone} · story`,
      text: `A little context on ${subject} — this is placeholder copy so the flow is testable before an AI key is wired up.`,
      hashtags: tags,
    },
  ];
}

export async function generateCaptions(input: GenerateInput): Promise<{
  provider: Provider;
  captions: CaptionOption[];
}> {
  const provider = resolveProvider();
  try {
    if (provider === "anthropic") return { provider, captions: await generateWithAnthropic(input) };
    if (provider === "openai") return { provider, captions: await generateWithOpenAI(input) };
    return { provider: "mock", captions: generateMock(input) };
  } catch (err) {
    console.error(`generateCaptions(${provider}) failed:`, err);
    throw err;
  }
}
