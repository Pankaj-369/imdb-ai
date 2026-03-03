import { NextResponse } from "next/server";

type ReviewInput = {
  author?: string;
  content?: string;
  rating?: number | null;
};

type SentimentLabel = "Positive" | "Mixed" | "Negative";

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

const GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
];

function normalizeSentiment(value: string): SentimentLabel {
  const normalized = value.trim().toLowerCase();
  if (normalized === "positive") return "Positive";
  if (normalized === "negative") return "Negative";
  return "Mixed";
}

function extractJsonBlock(text: string): string {
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/```$/i, "");
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return "";
}

function buildReviewBundle(reviews: ReviewInput[]): string {
  const lines: string[] = [];
  let usedChars = 0;
  const maxChars = 14000;

  for (let i = 0; i < reviews.length; i += 1) {
    const review = reviews[i];
    const content = (review.content ?? "").replace(/\s+/g, " ").trim();
    if (!content) continue;

    const clipped = content.slice(0, 900);
    const author = review.author?.trim() || "Anonymous";
    const ratingText =
      typeof review.rating === "number" ? `, rating: ${review.rating}/10` : "";
    const line = `Review ${i + 1} (author: ${author}${ratingText}): ${clipped}`;

    if (usedChars + line.length > maxChars) break;
    lines.push(line);
    usedChars += line.length;
  }

  return lines.join("\n\n");
}

async function callGemini(apiKey: string, prompt: string): Promise<string> {
  let lastError = "No compatible Gemini model response.";

  for (const model of GEMINI_MODELS) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      lastError = `Gemini ${response.status}: ${errorText}`;

      if (
        response.status === 400 ||
        response.status === 404 ||
        response.status === 429 ||
        response.status === 503
      ) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = (await response.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
    if (text && text.trim()) {
      return text;
    }

    lastError = `Gemini ${model} returned an empty response.`;
  }

  throw new Error(lastError);
}

export async function POST(request: Request) {
  const apiKey =
    process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY is missing in .env.local.",
      },
      { status: 500 }
    );
  }

  let body: { movieTitle?: string; reviews?: ReviewInput[] };
  try {
    body = (await request.json()) as { movieTitle?: string; reviews?: ReviewInput[] };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const movieTitle = body.movieTitle?.trim() || "This movie";
  const reviews = Array.isArray(body.reviews) ? body.reviews : [];
  if (reviews.length === 0) {
    return NextResponse.json({ error: "No reviews found." }, { status: 404 });
  }

  const reviewBundle = buildReviewBundle(reviews);
  if (!reviewBundle) {
    return NextResponse.json(
      { error: "No usable review text found for sentiment analysis." },
      { status: 400 }
    );
  }

  const prompt = [
    `You are analyzing audience feedback for "${movieTitle}".`,
    "Return only valid JSON with this shape:",
    '{ "summary": "string", "sentiment": "Positive | Mixed | Negative" }',
    "Rules:",
    "- summary must be concise, neutral, and under 120 words",
    "- sentiment must be exactly Positive, Mixed, or Negative",
    "- base your result only on the reviews provided",
    "",
    reviewBundle,
  ].join("\n");

  try {
    const rawText = await callGemini(apiKey, prompt);
    const jsonText = extractJsonBlock(rawText);
    if (!jsonText) {
      throw new Error("Gemini did not return JSON.");
    }

    const parsed = JSON.parse(jsonText) as { summary?: string; sentiment?: string };
    const summary = parsed.summary?.trim();
    if (!summary) {
      throw new Error("Missing summary.");
    }

    const sentiment = normalizeSentiment(parsed.sentiment ?? "Mixed");

    return NextResponse.json({
      summary,
      sentiment,
      reviewsAnalyzed: reviews.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate sentiment summary.";
    if (message.includes("429")) {
      return NextResponse.json(
        { error: "Gemini quota exceeded. Try again later or use a key with available quota." },
        { status: 429 }
      );
    }

    if (message.includes("401") || message.includes("403")) {
      return NextResponse.json(
        { error: "Gemini API key is invalid or lacks permission." },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: "Failed to generate sentiment summary." },
      { status: 502 }
    );
  }
}
