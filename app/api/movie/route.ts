import { NextRequest, NextResponse } from "next/server";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const IMDB_ID_PATTERN = /^tt\d{7,9}$/i;

type FindResponse = {
  movie_results?: Array<{ id: number }>;
};

type MovieDetailsResponse = {
  id: number;
  title: string;
  poster_path: string | null;
  release_date: string;
  vote_average: number;
  overview: string;
};

type CreditsResponse = {
  cast?: Array<{
    id: number;
    name: string;
    character: string;
    profile_path: string | null;
    order: number;
  }>;
};

type ReviewsResponse = {
  results?: Array<{
    id: string;
    author: string;
    content: string;
    url: string;
    created_at: string;
    author_details?: { rating?: number | null };
  }>;
  total_results?: number;
};

export async function GET(request: NextRequest) {
  const imdbId = request.nextUrl.searchParams.get("imdbId")?.trim() ?? "";

  if (!IMDB_ID_PATTERN.test(imdbId)) {
    return NextResponse.json(
      { error: "Invalid IMDb ID. Use format like tt0133093." },
      { status: 400 }
    );
  }

  const readAccessToken = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  if (!readAccessToken && !apiKey) {
    return NextResponse.json(
      { error: "TMDB credentials are missing in .env.local." },
      { status: 500 }
    );
  }

  const tmdbFetch = async <T>(
    path: string,
    params?: Record<string, string>
  ): Promise<T> => {
    const makeUrl = (useApiKey: boolean) => {
      const url = new URL(`${TMDB_BASE_URL}${path}`);
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          url.searchParams.set(key, value);
        }
      }
      if (useApiKey && apiKey) {
        url.searchParams.set("api_key", apiKey);
      }
      return url.toString();
    };

    const attempt = async (mode: "apiKey" | "bearer") => {
      const response = await fetch(makeUrl(mode === "apiKey"), {
        cache: "no-store",
        headers:
          mode === "bearer" && readAccessToken
            ? { Authorization: `Bearer ${readAccessToken}` }
            : undefined,
      });
      return response;
    };

    let lastStatus = 500;

    if (apiKey) {
      try {
        const response = await attempt("apiKey");
        if (response.ok) return (await response.json()) as T;
        lastStatus = response.status;
      } catch {}
    }

    if (readAccessToken) {
      try {
        const response = await attempt("bearer");
        if (response.ok) return (await response.json()) as T;
        lastStatus = response.status;
      } catch {}
    }

    throw new Error(`TMDB request failed: ${path} (${lastStatus})`);
  };

  try {
    const findData = await tmdbFetch<FindResponse>(`/find/${imdbId}`, {
      external_source: "imdb_id",
    });

    const tmdbMovieId = findData.movie_results?.[0]?.id;
    if (!tmdbMovieId) {
      return NextResponse.json(
        { error: "Movie not found for this IMDb ID." },
        { status: 404 }
      );
    }

    const [movieData, creditsData, reviewsData] = await Promise.all([
      tmdbFetch<MovieDetailsResponse>(`/movie/${tmdbMovieId}`),
      tmdbFetch<CreditsResponse>(`/movie/${tmdbMovieId}/credits`),
      tmdbFetch<ReviewsResponse>(`/movie/${tmdbMovieId}/reviews`),
    ]);

    const cast = (creditsData.cast ?? [])
      .sort((a, b) => a.order - b.order)
      .map((member) => ({
        id: member.id,
        name: member.name,
        character: member.character || "Unknown",
        profile: member.profile_path
          ? `https://image.tmdb.org/t/p/w185${member.profile_path}`
          : null,
      }));

    const reviews = (reviewsData.results ?? []).map((review) => ({
      id: review.id,
      author: review.author,
      content: review.content,
      url: review.url,
      createdAt: review.created_at,
      rating: review.author_details?.rating ?? null,
    }));

    return NextResponse.json({
      movieId: movieData.id,
      imdbId,
      title: movieData.title,
      poster: movieData.poster_path
        ? `https://image.tmdb.org/t/p/w500${movieData.poster_path}`
        : null,
      releaseYear: movieData.release_date
        ? new Date(movieData.release_date).getFullYear()
        : null,
      rating: Number.isFinite(movieData.vote_average)
        ? Number(movieData.vote_average.toFixed(1))
        : null,
      overview: movieData.overview || "No plot summary available.",
      cast,
      reviews,
      totalReviews: reviewsData.total_results ?? reviews.length,
      noReviews: reviews.length === 0,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch movie data from TMDB." },
      { status: 502 }
    );
  }
}
