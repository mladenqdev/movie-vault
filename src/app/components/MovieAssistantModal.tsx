"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface MovieAssistantModalProps {
  onClose: () => void;
}

// Call the server-side AI API
async function generateMovieResponse(messages: Message[]): Promise<string> {
  const response = await fetch("/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to get response");
  }

  const data = await response.json();
  return data.response;
}

// helper function to format message content with proper line breaks
const formatMessageContent = (content: string) => {
  // pplit content into lines and remove empty lines
  const lines = content.split("\n").filter((line) => line.trim() !== "");

  return lines.map((line, i) => {
    // check if this is a movie title line (contains year in parentheses)
    const isTitle = /\(\d{4}\)$/.test(line);
    // check if this is a director line
    const isDirector = line.startsWith("Director:");
    // check if this is a description line
    const isDescription = line.startsWith("Description:");
    // check if this is a "Notable for:" line
    const isNotableHeader = line === "Notable for:";
    // check if this is a bullet point
    const isBullet = line.startsWith("- ");
    // check if this is a biographical intro (first line of a bio response)
    const isBioIntro = i === 0 && line.includes(" is ") && !isTitle;

    // add appropriate styling based on line type
    let className = "py-0.5 text-sm ";
    if (isTitle) {
      className += "text-base font-semibold mt-3";
    } else if (isDirector) {
      className += "text-xs text-gray-300";
    } else if (isDescription) {
      className += "mt-2";
    } else if (isNotableHeader) {
      className += "mt-3 text-xs font-medium text-gray-300";
    } else if (isBullet) {
      className += "ml-4 text-xs text-gray-300";
    } else if (isBioIntro) {
      className += "mb-2";
    }

    return (
      <div key={i} className={className}>
        {line}
      </div>
    );
  });
};

const MovieAssistantModal = ({ onClose }: MovieAssistantModalProps) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm your movie assistant. I can help you discover movies and TV shows, analyze them, or discuss anything about cinema. What would you like to know?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // prevent background scrolling when modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
    inputRef.current?.focus();
  }, [messages]);

  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const response = await generateMovieResponse([
        ...messages,
        { role: "user", content: userMessage },
      ]);
      if (response) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: response },
        ]);
      }
    } catch (error) {
      console.error("Failed to get response:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "I'm sorry, I encountered an error. Please try again.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 overscroll-none"
      onClick={onClose}
    >
      <div
        style={{ background: "linear-gradient(20deg, #111, #111 70%, #333)" }}
        className="relative w-full max-w-[90%] sm:max-w-3xl h-[450px] sm:h-[700px] text-white rounded-lg border border-gray-700 flex flex-col"
        onClick={stopPropagation}
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-gray-700 flex items-center justify-between">
          <h2 className="text-lg font-bold">Movie Assistant</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200 text-2xl"
          >
            &times;
          </button>
        </div>

        {/* messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-3 py-1 ${
                  message.role === "user"
                    ? "bg-neutral-800 text-white"
                    : "bg-neutral-900 text-white"
                }`}
              >
                {formatMessageContent(message.content)}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-neutral-900 text-white max-w-[80%] rounded-lg px-3 py-1 text-sm">
                Thinking...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* input area */}
        <form onSubmit={handleSubmit} className="p-3 border-t border-gray-700">
          <div className="flex space-x-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about movies or TV shows..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-neutral-800 text-[16px] sm:text-sm text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-600"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-4 py-1.5 bg-neutral-700 text-sm text-white rounded-lg hover:bg-neutral-600 disabled:bg-neutral-800 disabled:cursor-not-allowed transition-colors"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default MovieAssistantModal;
