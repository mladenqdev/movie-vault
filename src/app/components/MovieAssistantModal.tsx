"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown, { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import BaseModal from "./BaseModal";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface MovieAssistantModalProps {
  onClose: () => void;
}

// render the assistant's Markdown with dark-theme styling.
// modern models format cleanly on their own, so we no longer hand-parse lines.
const markdownComponents: Components = {
  p: ({ children }) => <p className="text-sm leading-relaxed my-1.5">{children}</p>,
  strong: ({ children }) => (
    <strong className="font-semibold text-white">{children}</strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  ul: ({ children }) => (
    <ul className="list-disc pl-5 my-1.5 space-y-0.5 text-sm">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 my-1.5 space-y-0.5 text-sm">{children}</ol>
  ),
  li: ({ children }) => <li className="text-sm text-gray-200">{children}</li>,
  h1: ({ children }) => <h1 className="text-base font-bold mt-3 mb-1">{children}</h1>,
  h2: ({ children }) => <h2 className="text-base font-semibold mt-3 mb-1">{children}</h2>,
  h3: ({ children }) => <h3 className="text-sm font-semibold mt-2 mb-1">{children}</h3>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-400 underline hover:text-blue-300"
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code className="bg-neutral-800 rounded px-1 py-0.5 text-xs">{children}</code>
  ),
  hr: () => <hr className="my-2 border-gray-700" />,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-gray-600 pl-3 my-1.5 text-gray-300">
      {children}
    </blockquote>
  ),
  // tables can be wide — let them scroll horizontally instead of cramming
  table: ({ children }) => (
    <div className="overflow-x-auto my-2">
      <table className="w-full text-sm border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead>{children}</thead>,
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => <tr>{children}</tr>,
  th: ({ children }) => (
    <th className="text-left font-semibold px-2 py-1.5 border-b border-gray-700 whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-2 py-1.5 border-b border-gray-800 align-top">{children}</td>
  ),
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

  const requestRef = useRef<AbortController | null>(null);
  const nearBottomRef = useRef(true);
  const stop = () => { requestRef.current?.abort(); requestRef.current = null; setIsLoading(false); };
  const close = () => { requestRef.current?.abort(); onClose(); };

  useEffect(() => () => { requestRef.current?.abort(); }, []);
  useEffect(() => {
    if (nearBottomRef.current) messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [messages]);

  // keep focus in the input; re-focus once a response finishes streaming
  // (the input is never disabled, so typing focus isn't lost mid-send)
  useEffect(() => {
    if (!isLoading) inputRef.current?.focus();
  }, [isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    const outgoing: Message[] = [
      ...messages,
      { role: "user", content: userMessage },
    ];
    setMessages(outgoing);
    setIsLoading(true);
    nearBottomRef.current = true;
    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: outgoing }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || "Failed to get response");
      }

      if (controller.signal.aborted) return;
      // append an empty assistant message, then stream tokens into it
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done || controller.signal.aborted) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: acc };
          return copy;
        });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("Failed to get response:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "I'm sorry, I encountered an error. Please try again.",
        },
      ]);
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      if (!controller.signal.aborted) setIsLoading(false);
    }
  };

  const lastMessage = messages[messages.length - 1];
  // show the thinking indicator while waiting, including the brief window where
  // the model is calling tools and hasn't streamed any answer text yet
  const showThinking =
    isLoading &&
    (!lastMessage ||
      lastMessage.role === "user" ||
      (lastMessage.role === "assistant" && lastMessage.content.trim() === ""));

  return (
    <BaseModal
      onClose={close}
      backdropClassName="bg-black/70 overscroll-none"
      ariaLabel="Movie assistant"
    >
      <div
        style={{ background: "linear-gradient(20deg, #111, #111 70%, #333)" }}
        className="relative w-full max-w-[90%] sm:max-w-3xl h-[450px] sm:h-[700px] text-white rounded-lg border border-gray-700 flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-gray-700 flex items-center justify-between">
          <h2 className="text-lg font-bold">Movie Assistant</h2>
          <button
            onClick={close}
            className="text-gray-400 hover:text-gray-200 text-2xl"
          >
            &times;
          </button>
        </div>

        {/* messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3" onScroll={(event) => { const el = event.currentTarget; nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100; }}>
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-3 py-1.5 ${
                  message.role === "user"
                    ? "bg-neutral-800 text-white"
                    : "bg-neutral-900 text-white"
                }`}
              >
                {message.role === "assistant" ? (
                  message.content ? (
                    <div className="prose-invert">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={markdownComponents}
                      >
                        {message.content}
                      </ReactMarkdown>
                    </div>
                  ) : null
                ) : (
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                )}
              </div>
            </div>
          ))}
          {showThinking && (
            <div className="flex justify-start">
              <div className="bg-neutral-900 text-white max-w-[80%] rounded-lg px-3 py-1.5 text-sm">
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
            />
            {isLoading && <button type="button" onClick={stop} className="px-4 py-1.5 rounded-lg bg-neutral-700 hover:bg-neutral-600">Stop</button>}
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
    </BaseModal>
  );
};

export default MovieAssistantModal;
