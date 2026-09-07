/**
 * Platform style profiles — the "platform is data, not code" decision from
 * the product plan. Adding a new platform (or tuning an existing one) means
 * editing this array, not touching the prompt-building code or shipping a
 * new UI branch.
 *
 * This lives as a typed config module for the MVP. Because it's already
 * shaped like rows, promoting it to a real `platform_profiles` Supabase
 * table later (see supabase/schema.sql) is a data migration, not a rewrite —
 * `getPlatform()` is the only place that would need to change.
 */
export type PlatformProfile = {
  id: string;
  label: string;
  maxLength: number;
  hashtags: "none" | "light" | "heavy";
  emoji: "none" | "light" | "heavy";
  voice: string;
};

export const PLATFORMS: PlatformProfile[] = [
  {
    id: "instagram",
    label: "Instagram",
    maxLength: 2200,
    hashtags: "heavy",
    emoji: "heavy",
    voice:
      "Warm, visual, a little aspirational. Lead with a hook line, then a short story beat. 3-8 relevant hashtags at the end.",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    maxLength: 3000,
    hashtags: "light",
    emoji: "none",
    voice:
      "Professional but human — no corporate jargon. Lead with the insight or outcome, not the setup. At most 3 hashtags, no emoji.",
  },
  {
    id: "x",
    label: "X (Twitter)",
    maxLength: 280,
    hashtags: "none",
    emoji: "light",
    voice: "Punchy and short. One idea, said well. Rarely needs a hashtag.",
  },
  {
    id: "tiktok",
    label: "TikTok",
    maxLength: 2200,
    hashtags: "heavy",
    emoji: "heavy",
    voice:
      "Conversational, trend-aware, a little self-aware/funny. Hook in the first sentence. 3-6 hashtags mixing niche + broad.",
  },
  {
    id: "facebook",
    label: "Facebook",
    maxLength: 63206,
    hashtags: "light",
    emoji: "light",
    voice: "Friendly and a bit longer-form — Facebook audiences read more than they skim.",
  },
  {
    id: "pinterest",
    label: "Pinterest",
    maxLength: 500,
    hashtags: "light",
    emoji: "none",
    voice:
      "Descriptive and keyword-forward — people search Pinterest like a search engine. Front-load the useful phrase.",
  },
  {
    id: "youtube",
    label: "YouTube",
    maxLength: 5000,
    hashtags: "light",
    emoji: "light",
    voice: "Description-style: what the post/video is, a hook, then context. 2-4 hashtags.",
  },
  {
    id: "threads",
    label: "Threads",
    maxLength: 500,
    hashtags: "none",
    emoji: "light",
    voice: "Casual and conversational, like a text to a friend. No hashtags.",
  },
];

export function getPlatform(id: string): PlatformProfile {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];
}

export const TONES = ["Casual", "Professional", "Funny", "Inspirational", "Minimal"] as const;
export type Tone = (typeof TONES)[number];
