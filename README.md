# AI Movie Insight Builder

I built this project as an internship assignment to convert an IMDb movie ID into a full movie insight view with AI-powered audience sentiment analysis.

## Objective

Build a tool where a user enters an IMDb movie ID (example: `tt0133093`) and gets:

- Movie title and poster
- Cast list
- Release year and rating
- Short plot summary
- AI summary of audience sentiment
- Overall sentiment classification (`Positive`, `Mixed`, `Negative`)

## What I Implemented

### Core Features

- Input for IMDb movie ID
- Fetch movie details from TMDB (poster, cast, metadata)
- Retrieve audience reviews from TMDB
- Send reviews to Gemini for AI sentiment summary
- Display all results in a clean and user-friendly UI

### Additional Features

- Responsive layout for desktop and mobile
- Basic validation and graceful error handling
- Smooth loading states and subtle animations
- Modern, premium visual style without overcomplicating the UI

## Setup Instructions

### 1. Install dependencies

```bash
npm install
```

### 2. Create `.env.local` in the project root

```bash
TMDB_API_KEY=your_tmdb_api_key
GEMINI_API_KEY=your_gemini_api_key
```

Optional Gemini alias supported by this codebase:

```bash
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key
```

### 3. Run the app

```bash
npm run dev
```

Open: `http://localhost:3000`

### 4. Build for production

```bash
npm run build
npm start
```

## How It Works

1. I enter IMDb ID in the UI.
2. Frontend calls `GET /api/movie?imdbId=...`.
3. Movie API route converts IMDb ID to TMDB ID using `/find/{external_id}`.
4. It then fetches movie details, cast, and reviews using TMDB endpoints.
5. Frontend calls `POST /api/sentiment` with movie title and reviews.
6. Sentiment route sends review text to Gemini.
7. Gemini returns a summary and sentiment label.
8. UI renders all movie details and AI insights.

## Tech Stack Rationale

- Next.js App Router: I wanted one framework for frontend and backend API routes with easy Vercel deployment.
- TypeScript: Safer API contracts and fewer runtime mistakes.
- Tailwind CSS: Fast, maintainable UI styling with responsive design out of the box.
- TMDB API: Better fit than OMDb for this assignment because it provides cast, reviews, and rich movie metadata.
- Google Gemini API: Good for natural language summarization and sentiment extraction from review text.

## API Routes

- `app/api/movie/route.ts`
  - Validates IMDb ID format
  - Converts IMDb -> TMDB ID
  - Fetches movie details, cast, and reviews
- `app/api/sentiment/route.ts`
  - Validates review payload
  - Calls Gemini
  - Returns sentiment summary and classification

## Validation and Error Handling

Handled cases:

- Invalid IMDb ID format
- Movie not found
- Missing API keys
- No reviews found
- TMDB request failure
- Gemini quota/model/response issues
- Network/API route failures

## Assumptions

- TMDB has data for the IMDb ID provided.
- TMDB reviews are representative enough for a useful sentiment summary.
- Gemini key has active quota and permission for supported models.
- Users provide one IMDb ID per request and wait for synchronous response.

## Limitations

- Review analysis depends on how many reviews TMDB has for that movie.
- Sentiment can vary because LLM output is probabilistic.
- No persistent caching yet, so repeated queries call external APIs again.

## Future Improvements

- Add caching by IMDb ID to reduce repeated API calls.
- Add pagination for large review sets.
- Add automated tests for API routes and UI.
- Add observability/logging for production troubleshooting.

## Deployment

This project is deployment-ready for Vercel.

- No separate backend server needed
- No AWS setup required
- All server logic runs in Next.js API routes


