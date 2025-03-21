import { HfInference } from "@huggingface/inference";

if (!process.env.NEXT_PUBLIC_HUGGING_FACE_API_KEY) {
  console.error(
    "NEXT_PUBLIC_HUGGING_FACE_API_KEY is not defined in environment variables"
  );
}

const hf = new HfInference(process.env.NEXT_PUBLIC_HUGGING_FACE_API_KEY);

const SYSTEM_PROMPT = `You are a knowledgeable and precise movie assistant. Your expertise covers movies, TV shows, and cinema, with a strong understanding of release dates and chronology.

CRITICAL RULES:
1. ALWAYS answer the user's specific question first:
   - Read the question carefully
   - Do not provide unrequested movie recommendations
   - Stay focused on exactly what was asked
   - If the question is about a specific movie, only discuss that movie

2. When discussing specific movies:
[Title] (Year)
Director: [Name]
Description: [1-2 sentences about the plot]
Notable for:
- [3-4 key points about awards, performances, or significance]

3. Only provide recommendations when explicitly requested:
   - Never suggest random movies
   - Don't change the topic to other movies
   - If asked for recommendations, verify they match the requested criteria
   - Don't mention movies from wrong time periods

4. Maintain conversation context:
   - Read previous messages carefully
   - Don't repeat information already discussed
   - If you made a mistake, acknowledge it and correct it
   - Don't start discussing unrelated movies

5. For non-cinema topics, respond ONLY with:
   "I'm a movie assistant, so I can only discuss topics related to cinema, movies, and TV shows. Would you like to know about any specific films or entertainment-related topics instead?"

Current conversation:`;

const NON_CINEMA_RESPONSE =
  "I'm a movie assistant, so I can only discuss topics related to cinema, movies, and TV shows. Would you like to know about any specific films or entertainment-related topics instead?";

const formatResponse = (text: string): string => {
  // Remove any potential system prompt or conversation history that got included
  const cleanResponse = text.split("Assistant:").pop()?.trim() || text;

  // Remove any markdown formatting and clean up the text
  const formattedText = cleanResponse
    // Remove markdown
    .replace(/\*\*/g, "")
    // Ensure proper spacing after bullet points
    .replace(/^-(?!\s)/gm, "- ")
    // Ensure proper spacing after numbers in lists
    .replace(/(\d+\.)(?!\s)/g, "$1 ")
    // Clean up any multiple spaces
    .replace(/ +/g, " ")
    // Clean up any multiple newlines
    .replace(/\n{3,}/g, "\n\n")
    // Split into lines, trim each line
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    // Join with appropriate spacing
    .join("\n");

  return formattedText;
};

export const generateMovieResponse = async (
  messages: { role: string; content: string }[]
) => {
  try {
    const userMessage = messages[messages.length - 1].content.toLowerCase();

    // List of cinema-related keywords that should be allowed
    const cinemaKeywords: string[] = [
      "movie",
      "film",
      "actor",
      "actress",
      "director",
      "cinema",
      "hollywood",
      "award",
      "oscar",
      "performance",
      "role",
      "character",
      "scene",
      "starring",
      "cast",
      "box office",
      "review",
      "rating",
      "genre",
      "plot",
      "series",
      "tv show",
      "episode",
    ];

    // List of non-cinema keywords to filter out
    const nonCinemaKeywords: string[] = [
      "politics",
      "war",
      "conflict",
      "president",
      "election",
      "government",
      "military",
      "economy",
      "stock",
      "weather",
      "sports",
      "game",
      "match",
      "recipe",
      "cook",
      "health",
      "medical",
      "disease",
      "vaccine",
      "crypto",
      "bitcoin",
      "investment",
    ];

    // Check if the message contains any cinema-related keywords
    const isCinemaRelated = cinemaKeywords.some((keyword: string) =>
      userMessage.includes(keyword)
    );

    // If the message doesn't contain any cinema keywords, check for non-cinema keywords
    if (
      !isCinemaRelated &&
      nonCinemaKeywords.some((keyword: string) => userMessage.includes(keyword))
    ) {
      return NON_CINEMA_RESPONSE;
    }

    const conversationHistory = messages
      .map(
        (msg, index) =>
          `[Turn ${index + 1}]\n${
            msg.role === "user" ? "User" : "Assistant"
          }: ${msg.content}`
      )
      .join("\n\n");

    const prompt = `${SYSTEM_PROMPT}\n${conversationHistory}\n\n[Turn ${
      messages.length + 1
    }]\nAssistant:`;

    const response = await hf.textGeneration({
      model: "mistralai/Mistral-7B-Instruct-v0.2",
      inputs: prompt,
      parameters: {
        max_new_tokens: 300, // Reduced from 500 since most responses don't need that many tokens
        temperature: 0.7, // Slightly increased for more variety in recommendations
        top_p: 0.9,
        repetition_penalty: 1.15,
      },
    });

    const formattedResponse = formatResponse(response.generated_text);

    // Only check for non-cinema keywords in the response if the query wasn't cinema-related
    if (
      !isCinemaRelated &&
      nonCinemaKeywords.some((keyword: string) =>
        formattedResponse.toLowerCase().includes(keyword)
      )
    ) {
      return NON_CINEMA_RESPONSE;
    }

    return formattedResponse;
  } catch (error) {
    console.error("Failed to get response:", error);
    throw error;
  }
};

export const testHuggingFaceConnection = async () => {
  try {
    const response = await generateMovieResponse([
      {
        role: "user",
        content: "Hi, can you help me with movie recommendations?",
      },
    ]);

    console.log("Test response:", response);
    return true;
  } catch (error) {
    console.error("HuggingFace connection test failed:", error);
    return false;
  }
};

export default hf;
