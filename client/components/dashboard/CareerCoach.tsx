"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  FiArrowUp,
  FiMessageCircle,
  FiMinimize2,
  FiX,
  FiZap,
} from "react-icons/fi";
import { auth } from "@/app/firebase/firebase";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const welcome: Message = {
  role: "assistant",
  content:
    "Hi, I’m Orbit. Ask me about your resume, target role, job match, or how to prepare for an interview.",
};

export default function CareerCoach() {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || loading) return;

    const userMessage: Message = { role: "user", content };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setDraft("");
    setError("");
    setLoading(true);

    try {
      const user = auth.currentUser;
      if (!user)
        throw new Error("Please sign in again to use the career coach.");

      const token = await user.getIdToken();
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ messages: conversation }),
        },
      );
      const data = await response.json();

      if (!response.ok)
        throw new Error(data.message || "Orbit could not reply right now.");

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Orbit could not reply right now.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl bg-[#191932] px-4 py-3 text-left text-white shadow-[0_18px_45px_-14px_rgba(16,42,67,0.55)] transition hover:-translate-y-0.5 hover:bg-[#163a5f] sm:bottom-7 sm:right-7"
        aria-label="Open Orbit career coach"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c8ff77] text-[#191932]">
          <FiZap size={18} />
        </span>
        <span className="hidden pr-1 sm:block">
          <span className="block text-sm font-semibold">Ask Orbit</span>
          <span className="block text-xs text-white/65">
            Your career co-pilot
          </span>
        </span>
      </button>
    );
  }

  return (
    <section
      id="career-coach"
      aria-label="Orbit career coach"
      className="fixed bottom-4 right-4 z-50 flex h-[min(680px,calc(100vh-2rem))] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-[1.25rem] border border-[#dfdeef] bg-white shadow-[0_28px_80px_-24px_rgba(16,42,67,0.4)] sm:bottom-7 sm:right-7"
    >
      <header className="flex items-center justify-between bg-[#191932] px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#c8ff77] text-[#191932]">
            <FiZap size={19} />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold">Orbit</h2>
            <p className="text-xs text-white/65">Career co-pilot · online</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-2 text-white/75 transition hover:bg-white/10 hover:text-white"
            aria-label="Minimize career coach"
          >
            <FiMinimize2 size={17} />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-2 text-white/75 transition hover:bg-white/10 hover:text-white"
            aria-label="Close career coach"
          >
            <FiX size={18} />
          </button>
        </div>
      </header>

      <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top,#e5faf4,transparent_40%)] px-4 py-5">
        <div className="mx-auto mb-5 max-w-[285px] rounded-xl border border-[#d9eee7] bg-white/80 px-3 py-2 text-center text-xs leading-5 text-[#53706b]">
          Orbit can use your latest profile and scores to keep guidance
          relevant.
        </div>
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <p
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm ${
                message.role === "user"
                  ? "rounded-br-md bg-[#191932] text-white"
                  : "rounded-bl-md border border-[#e1ebe7] bg-white text-[#29434d]"
              }`}
            >
              {message.content}
            </p>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="flex gap-1 rounded-2xl rounded-bl-md border border-[#e1ebe7] bg-white px-4 py-4">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c8ff77]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c8ff77] [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#c8ff77] [animation-delay:240ms]" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={sendMessage}
        className="border-t border-[#e1ebe7] bg-white p-3"
      >
        {error && (
          <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2 rounded-2xl border border-[#dfdeef] bg-[#fcfdfc] p-2 focus-within:border-[#c8ff77] focus-within:ring-2 focus-within:ring-[#c8ff77]/20">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={1}
            maxLength={1600}
            placeholder="Ask about your next move…"
            className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-5 text-[#19313e] outline-none placeholder:text-[#8ba09a]"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || loading}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#191932] text-white transition hover:bg-[#163a5f] disabled:cursor-not-allowed disabled:bg-[#b8c5c1]"
            aria-label="Send message"
          >
            {loading ? (
              <FiMessageCircle className="animate-pulse" size={16} />
            ) : (
              <FiArrowUp size={18} />
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
