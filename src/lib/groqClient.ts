import Groq from "groq-sdk";
import {
  searchMedia,
  getTrending,
  getTopRated,
  discoverMedia,
  getMediaDetails,
} from "./tmdb";

/**
 * Groq AI client for the Movie Assistant.
 *
 * Model: openai/gpt-oss-120b (Groq). Llama 3.3 70B was retired by Groq
 * (shutdown 2026-08-16), and gpt-oss-120b is the recommended replacement —
 * cheaper, faster, stronger reasoning, and free-tier eligible.
 *
 * Freshness: an LLM only knows things up to its training cutoff, so instead of
 * trusting its memory for anything current, we give it TMDB tools (search,
 * trending, top-rated, discover, details). It calls them when it needs real,
 * up-to-date data — new releases, ratings, cast, dates — and answers from that.
 * TMDB is free and already integrated, so this grounding costs nothing.
 */

const MODEL = "openai/gpt-oss-120b";

let groqClient: Groq | null = null;

function getGroqClient(): Groq {
  if (!groqClient) {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not defined in environment variables");
    }
    groqClient = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return groqClient;
}

function buildSystemPrompt(): string {
  const today = new Date().toISOString().slice(0, 10);
  return `You are a friendly, knowledgeable movie & TV assistant for the MovieVault app. Today's date is ${today}.

GROUNDING — this is important:
- Your built-in knowledge has a training cutoff and is often out of date, especially for recent or upcoming titles.
- For ANYTHING about specific titles, people, recommendations, what's new / recent / trending / popular / "best of <year>", release dates, ratings, runtime, or cast — call the provided TMDB tools and answer from their results. Do NOT rely on memory for facts.
- Never invent titles, dates, ratings, or people. If you're unsure, use a tool. If a tool returns nothing useful, say so plainly.
- You can call tools multiple times (e.g. search to find a title's id, then get details).

SCOPE:
- Only discuss movies, TV shows, and cinema. If asked about something unrelated, briefly and politely say you're a movie assistant and steer back to film/TV.

STYLE:
- Answer the user's actual question first; don't dump unrequested recommendations.
- Reply in clear, natural Markdown. When listing titles, use a **bullet list** (one title per line): **Title** (Year) — a short one-line reason (why it's worth watching / notable). Do NOT use Markdown tables — they render cramped in this narrow chat.
- Be concise by default; go deeper only when asked. No rigid template. Leave a blank line between paragraphs so it doesn't look dense.

RECOMMENDATION QUALITY:
- When asked for "best/top" or what to watch, favor well-known, popular titles — not obscure ones that merely have a high average score. Use \`get_trending\` for what's hot now, or \`discover_media\` with min_votes 1000+ (and consider sort_by "popularity.desc"). A high rating with very few votes is not a strong pick.
- Curate a short list (about 5–8), each with a brief reason, rather than a long raw ranking.`;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/* ------------------------------- Tools ---------------------------------- */

const TOOLS: Groq.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_media",
      description:
        "Search movies and/or TV shows by title/keywords. Use this to find a title and its id before fetching details.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Title or keywords to search for" },
          media_type: {
            type: "string",
            enum: ["movie", "tv", "all"],
            description: "Restrict to movies, TV, or both (default all)",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_trending",
      description:
        "Get titles trending right now. Use for 'what's popular/hot right now'.",
      parameters: {
        type: "object",
        properties: {
          media_type: { type: "string", enum: ["movie", "tv", "all"] },
          time_window: { type: "string", enum: ["day", "week"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_top_rated",
      description: "Get all-time top rated movies or TV shows.",
      parameters: {
        type: "object",
        properties: {
          media_type: { type: "string", enum: ["movie", "tv"] },
        },
        required: ["media_type"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "discover_media",
      description:
        "Discover titles by year and sorting — use for 'best/top movies of <year>' or 'highest rated 2026 shows'. For mainstream/popular recommendations, pass a higher min_votes (e.g. 1000) and/or sort_by 'popularity.desc' so obscure niche titles don't dominate.",
      parameters: {
        type: "object",
        properties: {
          media_type: { type: "string", enum: ["movie", "tv"] },
          year: { type: "integer", description: "Release year, e.g. 2026" },
          sort_by: {
            type: "string",
            description:
              "TMDB sort, e.g. 'vote_average.desc' (default) or 'popularity.desc'",
          },
          min_votes: {
            type: "integer",
            description:
              "Minimum vote count (default 500). Use 1000+ for well-known/popular picks.",
          },
          genre: {
            type: "string",
            description:
              "Filter by genre name, e.g. 'horror', 'comedy', 'action', 'science fiction', 'drama'. Use this for genre-specific requests.",
          },
        },
        required: ["media_type"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_media_details",
      description:
        "Get full details for one title (overview, genres, runtime, director/creators, top cast). Needs the media_type and TMDB id from a previous search/list.",
      parameters: {
        type: "object",
        properties: {
          media_type: { type: "string", enum: ["movie", "tv"] },
          id: { type: "integer", description: "TMDB id of the title" },
        },
        required: ["media_type", "id"],
      },
    },
  },
];

async function runTool(name: string, argsJson: string, signal?: AbortSignal): Promise<string> {
  let args: Record<string, unknown> = {};
  try {
    args = argsJson ? JSON.parse(argsJson) : {};
  } catch {
    return JSON.stringify({ error: "Invalid tool arguments JSON" });
  }

  try {
    switch (name) {
      case "search_media":
        return JSON.stringify(
          await searchMedia(
            String(args.query ?? ""),
            (args.media_type as "movie" | "tv" | "all") ?? "all",
            signal
          )
        );
      case "get_trending":
        return JSON.stringify(
          await getTrending(
            (args.media_type as "movie" | "tv" | "all") ?? "all",
            (args.time_window as "day" | "week") ?? "week",
            signal
          )
        );
      case "get_top_rated":
        return JSON.stringify(
          await getTopRated((args.media_type as "movie" | "tv") ?? "movie", signal)
        );
      case "discover_media":
        return JSON.stringify(
          await discoverMedia({
            mediaType: (args.media_type as "movie" | "tv") ?? "movie",
            year: typeof args.year === "number" ? args.year : undefined,
            sortBy: typeof args.sort_by === "string" ? args.sort_by : undefined,
            minVotes: typeof args.min_votes === "number" ? args.min_votes : undefined,
            genre: typeof args.genre === "string" ? args.genre : undefined,
          }, signal)
        );
      case "get_media_details":
        return JSON.stringify(
          await getMediaDetails(
            (args.media_type as "movie" | "tv") ?? "movie",
            Number(args.id),
            signal
          )
        );
      default:
        return JSON.stringify({ error: `Unknown tool: ${name}` });
    }
  } catch (error) {
    signal?.throwIfAborted();
    return JSON.stringify({
      error: error instanceof Error ? error.message : "Tool execution failed",
    });
  }
}

/* ------------------------------ Streaming -------------------------------- */

const MAX_TOOL_ROUNDS = 5;

/**
 * Streams the assistant reply token-by-token. Runs an agentic loop: the model
 * may call TMDB tools (one or more rounds), we execute them and feed results
 * back, then the model streams its final grounded answer. gpt-oss reasoning is
 * hidden from the stream (required when tool calling), so only the answer shows.
 */
export async function* streamMovieResponse(
  messages: ChatMessage[],
  signal?: AbortSignal
): AsyncGenerator<string> {
  const client = getGroqClient();

  const convo: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: buildSystemPrompt() },
    ...messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
  ];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    signal?.throwIfAborted();
    const lastRound = round === MAX_TOOL_ROUNDS - 1;

    const stream = await client.chat.completions.create({
      model: MODEL,
      messages: convo,
      tools: TOOLS,
      // force a text answer on the final round so we never end mid-tool-call
      tool_choice: lastRound ? "none" : "auto",
      temperature: 0.6,
      top_p: 0.95,
      max_completion_tokens: 1500,
      reasoning_effort: "low",
      reasoning_format: "hidden",
      stream: true,
    }, { signal });

    let content = "";
    const toolAcc = new Map<number, { id: string; name: string; args: string }>();

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (!delta) continue;

      if (delta.content) {
        content += delta.content;
        yield delta.content;
      }

      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          const cur = toolAcc.get(idx) ?? { id: "", name: "", args: "" };
          if (tc.id) cur.id = tc.id;
          if (tc.function?.name) cur.name = tc.function.name;
          if (tc.function?.arguments) cur.args += tc.function.arguments;
          toolAcc.set(idx, cur);
        }
      }
    }

    // no tool calls this round → the model already streamed its final answer
    if (toolAcc.size === 0) return;

    const toolCalls = [...toolAcc.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, t]) => ({
        id: t.id,
        type: "function" as const,
        function: { name: t.name, arguments: t.args || "{}" },
      }));

    // record the assistant's tool-call turn, then run each tool and feed it back
    convo.push({ role: "assistant", content: content || null, tool_calls: toolCalls });

    for (const call of toolCalls) {
      signal?.throwIfAborted();
      const result = await runTool(call.function.name, call.function.arguments, signal);
      convo.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }
}

export { getGroqClient };
