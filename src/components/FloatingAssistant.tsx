import { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Send, X } from 'lucide-react';
import { optionalAuthFetch } from '../lib/firebase.ts';
import type { ChatMessageItem, CurrencyCode, LanguageCode, TripPlan } from '../types/travel.ts';

interface FloatingAssistantProps {
  open: boolean;
  onToggle: (next: boolean) => void;
  language: LanguageCode;
  currency: CurrencyCode;
  activeTrip: TripPlan | null;
  pendingPrompt?: string | null;
  onClearPendingPrompt?: () => void;
}

export function FloatingAssistant({
  open,
  onToggle,
  language,
  currency,
  activeTrip,
  pendingPrompt,
  onClearPendingPrompt,
}: FloatingAssistantProps) {
  const [threadId] = useState(() => activeTrip?.threadId || `chat-${Math.random().toString(36).slice(2, 10)}`);
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      role: 'assistant',
      content:
        'Hello! I am your TripMate AI travel assistant. Ask me about destinations, itineraries, food, hotels, transport, budgets, weather & packing, or your saved trips.',
      suggestions: [
        'Plan a 5-day trip to Goa',
        'What should I pack for Kyoto?',
        'Summarize my saved trips',
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const userMsg: ChatMessageItem = { role: 'user', content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await optionalAuthFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          threadId: activeTrip?.threadId || threadId,
          message: trimmed,
          language,
          currency,
          history: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          activeTrip: activeTrip ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant unavailable.');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          suggestions: data.suggestions,
          citations: data.citations,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Unable to reply right now. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && pendingPrompt) {
      const p = pendingPrompt;
      onClearPendingPrompt?.();
      void sendMessage(p);
    }
  }, [open, pendingPrompt]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => onToggle(true)}
        aria-label="Open AI Travel Assistant"
        className="animate-chatbot-float fixed bottom-5 right-5 z-40 px-4 py-3 rounded-full bg-[#0B1F3A] hover:bg-[#0D9488] text-white shadow-lg flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
      >
        <MessageSquare className="w-4 h-4 text-[#5EEAD4]" />
        <span className="hidden sm:inline">TripMate Assistant</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[min(94vw,400px)] h-[min(78vh,560px)] bg-white rounded-2xl border border-[#CBD5E1] shadow-2xl flex flex-col overflow-hidden">
      <div className="px-4 py-3 bg-[#0B1F3A] text-white flex items-center justify-between">
        <div>
          <div className="font-display font-bold text-sm">TripMate AI Assistant</div>
          <div className="text-[11px] text-white/65">
            {activeTrip ? `Context: ${activeTrip.destination}` : 'General travel planning'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggle(false)}
          aria-label="Close assistant"
          className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#0D9488] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#0B1F3A]'
              }`}
            >
              {m.content}
            </div>
            {m.citations && m.citations.length > 0 && (
              <div className="mt-1 text-[10px] text-[#64748B] max-w-[88%] truncate">
                Sources:{' '}
                {m.citations.slice(0, 2).map((c, ci) => (
                  <a key={c.url} href={c.url} target="_blank" rel="noreferrer" className="text-[#0D9488] hover:underline mr-2">
                    {c.title || `Source ${ci + 1}`}
                  </a>
                ))}
              </div>
            )}
            {m.suggestions && m.suggestions.length > 0 && idx === messages.length - 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                {m.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void sendMessage(s)}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-white border border-[#CBD5E1] text-[#0B1F3A] hover:border-[#0D9488] cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D9488]" /> Thinking...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="p-3 border-t border-[#E2E8F0] bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about destinations, hotels, food..."
          className="flex-1 text-sm border border-[#CBD5E1] rounded-lg px-3 py-2 focus:outline-2 focus:outline-[#0D9488]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="p-2.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
