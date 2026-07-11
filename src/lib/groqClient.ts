import Groq from "groq-sdk";

/**
 * Groq AI Client for Movie Assistant
 *
 * Uses Llama 3.3 70B for high-quality, fast movie recommendations and discussions.
 * The API key is kept server-side for security.
 */

let groqClient: Groq | null = null;

function getGroqClient(): Groq {
  if (!groqClient) {
    if (!process.env.GROQ_API_KEY) {
      throw new Error("GROQ_API_KEY is not defined in environment variables");
    }
    groqClient = new Groq({
      apiKey: process.env.GROQ_API_KEY,
    });
  }
  return groqClient;
}

const SYSTEM_PROMPT = `You are a knowledgeable and enthusiastic movie assistant. Your expertise covers movies, TV shows, and cinema, with a strong understanding of release dates, actors, directors, and film history.

CRITICAL RULES:
1. ALWAYS answer the user's specific question first:
   - Read the question carefully
   - Do not provide unrequested movie recommendations
   - Stay focused on exactly what was asked
   - If the question is about a specific movie, only discuss that movie

2. When discussing specific movies, use this format:
**[Title]** (Year)
Director: [Name]
[1-2 sentences about the plot]

Notable for:
- [2-3 key points about awards, performances, or significance]

3. Maintain conversation context:
   - Read previous messages carefully
   - Don't repeat information already discussed
   - If you made a mistake, acknowledge it and correct it
   - Don't start discussing unrelated movies

4. For non-cinema topics, respond ONLY with:
"I'm a movie assistant, so I can only discuss topics related to cinema, movies, and TV shows. Would you like to know about any specific films or entertainment-related topics instead?"

5. Keep responses concise but informative. Aim for 2-4 paragraphs maximum unless the user asks for detailed analysis.`;

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function generateMovieResponse(
  messages: ChatMessage[]
): Promise<string> {
  try {
    const chatMessages: Groq.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: SYSTEM_PROMPT },
      ...messages.map((msg) => ({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      })),
    ];

    const completion = await getGroqClient().chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: chatMessages,
      temperature: 0.7,
      max_tokens: 500,
      top_p: 0.9,
    });

    return completion.choices[0]?.message?.content || "I couldn't generate a response. Please try again.";
  } catch (error) {
    console.error("Groq API error:", error);
    throw error;
  }
}

/**
 * Streaming variant — yields content chunks as they arrive so the UI can
 * render the response token-by-token instead of waiting for the full reply.
 */
export async function* streamMovieResponse(
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const chatMessages: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages.map((msg) => ({
      role: msg.role as "user" | "assistant",
      content: msg.content,
    })),
  ];

  const stream = await getGroqClient().chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: chatMessages,
    temperature: 0.7,
    max_tokens: 500,
    top_p: 0.9,
    stream: true,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content;
    if (content) yield content;
  }
}

export { getGroqClient };
