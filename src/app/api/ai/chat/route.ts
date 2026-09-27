import { readJson, textField, InputError, inputErrorResponse } from "@/lib/validation/api";
// app/api/ai/chat/route.ts
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { streamMovieResponse, ChatMessage } from "@/lib/groqClient";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // cap Groq usage per user: 20 messages per minute
  const limit = await rateLimit(`ai-chat:${session.user.id}`, 20, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter, limit.status);

  try {
    const body = await readJson(request, 32000);
    if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 30) throw new InputError("Send between 1 and 30 messages");
    const validMessages: ChatMessage[] = body.messages.map((message) => {
      if (!message || typeof message !== "object" || (message.role !== "user" && message.role !== "assistant")) throw new InputError("Invalid message role");
      return { role: message.role, content: textField(message.content, "Message", 4000) };
    });
    if (validMessages.reduce((total, message) => total + message.content.length, 0) > 24000) throw new InputError("Conversation is too long");

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: "AI service configuration error" },
        { status: 500 }
      );
    }

    // stream the reply so the client can render it token-by-token
    const encoder = new TextEncoder();
    const cancellation = new AbortController();
    const signal = AbortSignal.any([request.signal, cancellation.signal]);
    let cancelled = false;
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const token of streamMovieResponse(validMessages, signal)) {
            if (signal.aborted) break;
            controller.enqueue(encoder.encode(token));
          }
        } catch (error) {
          if (signal.aborted) return;
          console.error("AI stream error:", error);
          controller.enqueue(
            encoder.encode(
              "\n\nSorry, I ran into a problem generating a response."
            )
          );
        } finally {
          if (!cancelled) controller.close();
        }
      },
      cancel() { cancelled = true; cancellation.abort(); },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (error) {
    const invalid = inputErrorResponse(error);
    if (invalid) return invalid;
    console.error("AI Chat API error:", error);
    
    // check for specific Groq errors
    if (error instanceof Error) {
      if (error.message.includes("rate limit")) {
        return NextResponse.json(
          { error: "Too many requests. Please wait a moment and try again." },
          { status: 429 }
        );
      }
      if (error.message.includes("API key")) {
        return NextResponse.json(
          { error: "AI service configuration error" },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      { error: "Failed to generate response. Please try again." },
      { status: 500 }
    );
  }
}
