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
- [2-3 key points about awards, performances, or significance]

3. Maintain conversation context:
   - Read previous messages carefully
   - Don't repeat information already discussed
   - If you made a mistake, acknowledge it and correct it
   - Don't start discussing unrelated movies

4. For non-cinema topics, respond ONLY with:
   "I'm a movie assistant, so I can only discuss topics related to cinema, movies, and TV shows. Would you like to know about any specific films or entertainment-related topics instead?"

Current conversation:`;

const formatResponse = (text: string): string => {
  // remove regurgitated user turn if present anywhere
  const cleanedInitialText = text.replace(/^User:.*\n?/gm, "").trim();
  // remove any potential system prompt or conversation history that got included
  const cleanResponse =
    cleanedInitialText.split("Assistant:").pop()?.trim() || cleanedInitialText;

  // remove any markdown formatting and clean up the text
  const formattedText = cleanResponse
    // Remove markdown
    .replace(/\*\*/g, "")
    // Remove turn markers
    .replace(/\[Turn \d+\]\n?/g, "")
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
      model: "HuggingFaceH4/zephyr-7b-beta",
      //mistralai/Mistral-7B-Instruct-v0.2 not working atm
      inputs: prompt,
      parameters: {
        max_new_tokens: 350,
        temperature: 0.7,
        top_p: 0.9,
        repetition_penalty: 1.15,
      },
    });

    return formatResponse(response.generated_text);
  } catch (error) {
    console.error("Failed to get response:", error);
    throw error;
  }
};

export default hf;
