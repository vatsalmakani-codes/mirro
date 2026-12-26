import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import type { TemplateId } from '../utils/templates';

interface GuideMessage {
  id: string;
  sender: 'guide' | 'user';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ProductGuideProps {
  onOpenResearch: () => void;
  onOpenTasks: () => void;
  onStartTemplate: (tpl: TemplateId, title: string) => void;
  onOpenProfile: () => void;
}

const SUGGESTIONS = [
  'How do roles (Owner, Editor, Viewer) work?',
  'How should users organize my site navigation?',
  'How do I set a personal reminder or to-do?',
  'How do I organize messy sticky notes?',
];

export const ProductGuide: React.FC<ProductGuideProps> = ({
  onOpenResearch,
  onOpenTasks,
  onStartTemplate,
  onOpenProfile,
}) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<GuideMessage[]>([
    {
      id: 'welcome',
      sender: 'guide',
      text: 'Hi! I am the Mindora Assistant. Ask me about whiteboards, Card Sorting, Tree Testing, role permissions, or setting personal reminders.',
    },
  ]);

  const replyForIntent = (query: string): GuideMessage => {
    const q = query.toLowerCase();
    if (q.includes('role') || q.includes('owner') || q.includes('editor') || q.includes('viewer') || q.includes('permission')) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'The creator of a workspace/board is the Owner. Inside any board, Owners use the Share dropdown to generate Editor (full edit), Commenter (comments only), or Viewer (read-only) links—enforced server-side.',
      };
    }
    if (q.includes('todo') || q.includes('task') || q.includes('remind') || q.includes('schedule') || q.includes('note')) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'Open the "My Tasks & Notes" tab on your dashboard to create private to-dos, attach notes, and schedule automatic in-app reminders.',
        actionLabel: 'Open My Tasks & Notes',
        onAction: () => {
          onOpenTasks();
          setOpen(false);
        },
      };
    }
    if (q.includes('organiz') && (q.includes('nav') || q.includes('menu') || q.includes('categor'))) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'Card Sorting is ideal for discovering how users naturally group information. Use Open mode for user-created categories, Closed for fixed categories, or Hybrid for both.',
        actionLabel: 'Open UX Research Studio',
        onAction: () => {
          onOpenResearch();
          setOpen(false);
        },
      };
    }
    if (q.includes('find') || q.includes('pricing') || q.includes('tree') || q.includes('receipt')) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'Tree Testing evaluates whether participants can find a destination in your navigation hierarchy—measuring Task Success %, Directness %, and Time.',
        actionLabel: 'Launch Tree Testing Studio',
        onAction: () => {
          onOpenResearch();
          setOpen(false);
        },
      };
    }
    if (q.includes('sticky') || q.includes('cluster') || q.includes('affinity')) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'Use Affinity Mapping or a Retro board, then open the AI Facilitator inside the board to cluster sticky notes into labelled themes—undoable for everyone.',
        actionLabel: 'Start Sprint Retro Board',
        onAction: () => {
          onStartTemplate('retro', 'Affinity & Retro Workshop');
          setOpen(false);
        },
      };
    }
    if (q.includes('diagram') || q.includes('architect') || q.includes('flow')) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'Open any board, click AI → Text to Diagram, and describe your system (e.g., "draw the architecture of a URL shortener"). Mindora creates editable shapes and connectors.',
        actionLabel: 'Start System Design Board',
        onAction: () => {
          onStartTemplate('system-design', 'System Architecture');
          setOpen(false);
        },
      };
    }
    if (q.includes('profile') || q.includes('password') || q.includes('account')) {
      return {
        id: String(Date.now() + 1),
        sender: 'guide',
        text: 'You can update your name, role, organization, bio, or password in Profile Settings.',
        actionLabel: 'Open Profile Settings',
        onAction: () => {
          onOpenProfile();
          setOpen(false);
        },
      };
    }
    return {
      id: String(Date.now() + 1),
      sender: 'guide',
      text: 'Mindora connects Collaborative Whiteboarding, UX Research (Card Sorting & Tree Testing), and Personal Tasks. Try asking about "roles", "tasks", "navigation", or "diagrams".',
    };
  };

  const handleSend = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const userMsg: GuideMessage = { id: String(Date.now()), sender: 'user', text: trimmed };
    const guideMsg = replyForIntent(trimmed);
    setMessages((prev) => [...prev, userMsg, guideMsg]);
    setInput('');
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open Mindora Assistant"
          className="studio-panel group flex h-11 items-center gap-0 rounded-full p-1.5 text-xs font-semibold text-[#17182D] shadow-lg transition-all duration-300 hover:gap-2 hover:pr-3.5 hover:border-[#5146C8] hover:shadow-xl"
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#5146C8] to-[#8585F5] text-white transition-transform duration-300 group-hover:scale-105">
            <Bot className="h-4 w-4 animate-bot-bob" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#249B70] ring-2 ring-white" />
          </span>
          <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 group-hover:max-w-[160px] group-hover:opacity-100">
            Mindora Assistant
          </span>
          <Sparkles className="h-0 w-0 overflow-hidden text-[#5146C8] opacity-0 transition-all duration-300 group-hover:h-3.5 group-hover:w-3.5 group-hover:opacity-100 group-hover:rotate-12" />
        </button>
      ) : (
        <div className="studio-panel flex w-88 max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-[#E5E7F2] bg-white shadow-2xl animate-pop-in">
          <div className="flex items-center justify-between bg-gradient-to-r from-[#5146C8] to-[#4439B0] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/20 animate-bot-bob">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="text-xs font-semibold">Mindora Assistant</div>
                <div className="text-[10px] text-white/80">Instant workflow &amp; research help</div>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close guide"
              className="rounded-lg p-1 text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="max-h-72 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`animate-fade-up rounded-xl p-2.5 leading-relaxed ${
                  m.sender === 'user'
                    ? 'ml-6 bg-[#5146C8] text-white'
                    : 'mr-4 border border-[#E5E7F2] bg-[#F4F5FF] text-[#17182D]'
                }`}
              >
                <p>{m.text}</p>
                {m.actionLabel && m.onAction && (
                  <button
                    onClick={m.onAction}
                    className="mt-2 rounded-lg bg-[#17182D] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-90"
                  >
                    {m.actionLabel} →
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1 px-3 pb-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => handleSend(s)}
                className="rounded-full border border-[#E5E7F2] bg-[#F4F5FF] px-2.5 py-1 text-[10px] text-[#777A91] transition hover:border-[#5146C8] hover:text-[#17182D]"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="flex items-center gap-2 border-t border-[#E5E7F2] p-2.5"
          >
            <input
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Mindora Assistant..."
              className="h-8 flex-1 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 text-xs outline-none transition focus:border-[#5146C8] focus:bg-white"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="mindora-btn-primary flex h-8 w-8 items-center justify-center rounded-xl"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
