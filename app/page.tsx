"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";

type CastMember = {
  id: number;
  name: string;
  character: string;
  profile: string | null;
};

type Review = {
  id: string;
  author: string;
  content: string;
  url: string;
  createdAt: string;
  rating: number | null;
};

type MovieResponse = {
  movieId: number;
  imdbId: string;
  title: string;
  poster: string | null;
  releaseYear: number | null;
  rating: number | null;
  overview: string;
  cast: CastMember[];
  reviews: Review[];
  totalReviews: number;
  noReviews: boolean;
  error?: string;
};

type SentimentResponse = {
  summary: string;
  sentiment: "Positive" | "Mixed" | "Negative";
  reviewsAnalyzed: number;
  error?: string;
};

const imdbPattern = /^tt\d{7,9}$/i;

function formatDate(dateValue: string) {
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return "Unknown date";
  return parsed.toLocaleDateString();
}

export default function Home() {
  const [imdbId, setImdbId] = useState("tt0133093");
  const [movie, setMovie] = useState<MovieResponse | null>(null);
  const [sentiment, setSentiment] = useState<SentimentResponse | null>(null);
  const [movieLoading, setMovieLoading] = useState(false);
  const [sentimentLoading, setSentimentLoading] = useState(false);
  const [movieError, setMovieError] = useState("");
  const [sentimentError, setSentimentError] = useState("");

  const sentimentBadgeClass = useMemo(() => {
    if (!sentiment) return "";
    if (sentiment.sentiment === "Positive") return "bg-emerald-100 text-emerald-700";
    if (sentiment.sentiment === "Negative") return "bg-rose-100 text-rose-700";
    return "bg-amber-100 text-amber-700";
  }, [sentiment]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalized = imdbId.trim();
    setMovie(null);
    setSentiment(null);
    setMovieError("");
    setSentimentError("");

    if (!imdbPattern.test(normalized)) {
      setMovieError("Invalid IMDb ID. Use format like tt0133093.");
      return;
    }

    setMovieLoading(true);
    try {
      const movieResponse = await fetch(`/api/movie?imdbId=${encodeURIComponent(normalized)}`);
      const movieData = (await movieResponse.json()) as MovieResponse;

      if (!movieResponse.ok) {
        setMovieError(movieData.error ?? "Failed to fetch movie details.");
        return;
      }

      setMovie(movieData);

      if (movieData.noReviews || movieData.reviews.length === 0) {
        setSentimentError("No reviews found for this movie.");
        return;
      }

      setSentimentLoading(true);
      try {
        const sentimentResponse = await fetch("/api/sentiment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            movieTitle: movieData.title,
            reviews: movieData.reviews,
          }),
        });

        const sentimentData = (await sentimentResponse.json()) as SentimentResponse;
        if (!sentimentResponse.ok) {
          setSentimentError(sentimentData.error ?? "Failed to analyze sentiment.");
          return;
        }

        setSentiment(sentimentData);
      } catch {
        setSentimentError("Failed to reach sentiment API.");
      } finally {
        setSentimentLoading(false);
      }
    } catch {
      setMovieError("Failed to reach movie API.");
    } finally {
      setMovieLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-slate-100 px-4 py-10 text-slate-900 sm:py-14">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-0 top-0 h-72 w-72 rounded-full bg-cyan-200/30 blur-3xl" />
        <div className="absolute right-0 top-28 h-72 w-72 rounded-full bg-indigo-200/30 blur-3xl" />
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <section className="rounded-3xl border border-white/70 bg-white/85 p-5 shadow-[0_20px_55px_-28px_rgba(15,23,42,0.45)] backdrop-blur sm:p-8">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            AI Movie Insight Builder
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-slate-600 sm:text-base">
            Enter an IMDb ID to fetch movie data from TMDB and generate audience sentiment with
            Gemini.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={imdbId}
              onChange={(event) => setImdbId(event.target.value)}
              placeholder="tt0133093"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-4 focus:ring-slate-200"
            />
            <button
              type="submit"
              disabled={movieLoading || sentimentLoading}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white shadow-lg shadow-slate-900/20 transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 sm:min-w-44"
            >
              {movieLoading || sentimentLoading ? "Processing..." : "Analyze Movie"}
            </button>
          </form>

          {movieError ? (
            <p className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {movieError}
            </p>
          ) : null}
        </section>

        {movieLoading ? (
          <section className="fade-in rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.4)]">
            <div className="flex items-center gap-3 text-slate-700">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800" />
              <span className="text-sm">Fetching movie details...</span>
            </div>
          </section>
        ) : null}

        {movie ? (
          <section className="fade-in rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.4)] sm:p-6">
            <div className="flex flex-col gap-5 md:flex-row">
              <div className="w-full md:w-64 md:shrink-0">
                {movie.poster ? (
                  <Image
                    src={movie.poster}
                    alt={`${movie.title} poster`}
                    width={500}
                    height={750}
                    className="h-auto w-full rounded-2xl border border-slate-200 object-cover shadow-md shadow-slate-900/10"
                  />
                ) : (
                  <div className="flex h-80 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
                    Poster unavailable
                  </div>
                )}
              </div>

              <div className="flex-1">
                <h2 className="text-2xl font-semibold leading-tight">
                  {movie.title} {movie.releaseYear ? `(${movie.releaseYear})` : ""}
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                    IMDb: {movie.imdbId}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                    Rating: {movie.rating ?? "N/A"} / 10
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                    Year: {movie.releaseYear ?? "N/A"}
                  </span>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700 sm:text-base">
                  {movie.overview}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {movie ? (
          <section className="fade-in rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.4)] sm:p-6">
            <h3 className="text-xl font-semibold">Audience Sentiment</h3>

            {sentimentLoading ? (
              <div className="mt-3 flex items-center gap-3 text-slate-700">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800" />
                <span className="text-sm">Generating AI sentiment summary...</span>
              </div>
            ) : null}

            {sentimentError ? (
              <p className="mt-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {sentimentError}
              </p>
            ) : null}

            {sentiment ? (
              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${sentimentBadgeClass}`}
                >
                  {sentiment.sentiment}
                </span>
                <p className="text-sm leading-6 text-slate-700 sm:text-base">{sentiment.summary}</p>
                <p className="text-xs text-slate-500">
                  Reviews analyzed: {sentiment.reviewsAnalyzed}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        {movie ? (
          <section className="fade-in rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.4)] sm:p-6">
            <h3 className="text-xl font-semibold">Cast ({movie.cast.length})</h3>
            {movie.cast.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">No cast data found.</p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {movie.cast.map((member) => (
                  <article
                    key={member.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-3 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md hover:shadow-slate-200"
                  >
                    <p className="text-sm font-semibold text-slate-900">{member.name}</p>
                    <p className="mt-1 text-sm text-slate-600">{member.character}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {movie ? (
          <section className="fade-in rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_14px_34px_-20px_rgba(15,23,42,0.4)] sm:p-6">
            <h3 className="text-xl font-semibold">
              Audience Reviews ({movie.reviews.length} shown of {movie.totalReviews})
            </h3>

            {movie.reviews.length === 0 ? (
              <p className="mt-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                No reviews found for this movie.
              </p>
            ) : (
              <div className="review-scroll mt-4 max-h-[34rem] space-y-4 overflow-auto pr-1">
                {movie.reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-sm font-semibold text-slate-900">{review.author}</p>
                      <p className="text-xs text-slate-500">{formatDate(review.createdAt)}</p>
                      <p className="text-xs text-slate-500">
                        Rating: {review.rating ?? "N/A"}
                      </p>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {review.content}
                    </p>
                    <a
                      href={review.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block text-xs font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-950"
                    >
                      Open source review
                    </a>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}
      </div>
    </main>
  );
}
