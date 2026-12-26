import React, { useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Keyboard,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

interface HelpTutorialModalProps {
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    title: '1. Infinite Canvas & Quick Tools',
    body: 'Pan anywhere by holding Space + Drag (or using the Hand tool H). Zoom with Ctrl/Cmd + Scroll, or click Fit-to-Screen in the bottom-right bar to center all objects.',
    tip: 'Double-click any sticky note, shape, or frame to edit its text inline.',
  },
  {
    title: '2. Conflict-Free Realtime & Offline Sync',
    body: 'Every edit is stored in a Yjs CRDT document and cached locally in IndexedDB. If you go offline and edit, your changes merge automatically with teammates when you reconnect.',
    tip: 'Per-user Undo/Redo ensures your Ctrl+Z never undoes another teammate’s work.',
  },
  {
    title: '3. Roles & Share Links',
    body: 'Board owners can generate role-scoped share links (Editor, Commenter, Viewer). Permissions are enforced on both REST endpoints and WebSocket sync frames.',
    tip: 'Viewers can pan, zoom, and export, while Commenters can also post threads.',
  },
  {
    title: '4. Threaded Comments & @Mentions',
    body: 'Select an object (or none for a board-level note) and open Comments. Type @name to notify a collaborator in their notification bell.',
    tip: 'Click Resolve on any thread to keep workshops tidy.',
  },
  {
    title: '5. AI Facilitator & Voice-to-Sticky',
    body: 'Open the AI panel to cluster sticky notes into theme frames, turn text into editable diagrams, summarize action items, or critique your system design. Use the Mic button to dictate sticky notes.',
    tip: 'AI edits land as normal CRDT transactions—synced to everyone and undoable!',
  },
  {
    title: '6. Version History & Export',
    body: 'Snapshots are compacted automatically every 50 updates. Open History to save named checkpoints or restore any previous version live. Export anytime to PNG, SVG, or PDF.',
    tip: 'Use the bottom-left Minimap to jump across large 2,000+ object boards.',
  },
];

const FAQS = [
  {
    q: 'Why are drawing tools disabled for me?',
    a: 'Check your role badge next to the board title. Viewers and Commenters have read-only canvas access enforced by the server. Ask the board Owner for an Editor share link.',
  },
  {
    q: 'How do I undo an AI-generated diagram or cluster?',
    a: 'Click Undo in the bottom dock (or press Ctrl/Cmd + Z). AI edits are tagged with a shared "ai" origin so every connected editor can undo them cleanly.',
  },
  {
    q: 'What happens if I lose internet connection while editing?',
    a: 'Your edits continue saving to local IndexedDB. The status badge switches to "offline" and automatically syncs via Yjs state-vectors as soon as WebSocket reconnects.',
  },
  {
    q: 'How do I duplicate or delete selected objects?',
    a: 'Select one or more objects (Shift+Click or drag a marquee box), then press Ctrl/Cmd + D to duplicate or Delete/Backspace to remove.',
  },
  {
    q: 'How do I connect two shapes with an arrow?',
    a: 'Select the Connector tool (C), press down on the source shape, drag to the target shape, and release. Moving either shape keeps the connector attached.',
  },
];

const SHORTCUTS = [
  ['V', 'Select / Marquee'],
  ['H / Space+Drag', 'Pan Canvas'],
  ['S', 'Sticky Note'],
  ['R', 'Rectangle'],
  ['E', 'Ellipse'],
  ['T', 'Text Box'],
  ['C', 'Connector Arrow'],
  ['F', 'Frame'],
  ['Ctrl/Cmd + D', 'Duplicate Selected'],
  ['Delete / Backspace', 'Delete Selected'],
  ['Ctrl/Cmd + Scroll', 'Zoom In / Out'],
];

export const HelpTutorialModal: React.FC<HelpTutorialModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'tour' | 'faq' | 'shortcuts'>('tour');
  const [step, setStep] = useState(0);
  const [faqQuery, setFaqQuery] = useState('');

  const filteredFaqs = FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(faqQuery.toLowerCase()) ||
      f.a.toLowerCase().includes(faqQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-[#4F46E5]" />
            <h2 className="font-editorial text-2xl text-[#0F172A]">Mindora Guide & Help</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-xs">
          <button
            onClick={() => setTab('tour')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
              tab === 'tour' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Guided Tour
          </button>
          <button
            onClick={() => setTab('faq')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
              tab === 'faq' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            FAQ & Solutions
          </button>
          <button
            onClick={() => setTab('shortcuts')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition ${
              tab === 'shortcuts' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            Shortcuts
          </button>
        </div>

        {tab === 'tour' && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="font-mono-tech text-[11px] text-[#4F46E5]">
                STEP {step + 1} OF {TOUR_STEPS.length}
              </div>
              <h3 className="mt-1 text-base font-semibold text-[#0F172A]">
                {TOUR_STEPS[step].title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                {TOUR_STEPS[step].body}
              </p>
              <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[11px] text-[#0F172A]">
                <span className="font-semibold text-[#0D9488]">Pro Tip: </span>
                {TOUR_STEPS[step].tip}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <div className="flex gap-1">
                {TOUR_STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setStep(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === step ? 'w-5 bg-[#4F46E5]' : 'w-1.5 bg-[#E2E8F0]'
                    }`}
                  />
                ))}
              </div>
              {step < TOUR_STEPS.length - 1 ? (
                <button
                  onClick={() => setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  onClick={onClose}
                  className="rounded-xl bg-[#0D9488] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  Start Creating
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'faq' && (
          <div className="mt-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]" />
              <input
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search questions or issues..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-8 pr-3 py-2 text-xs outline-none focus:border-[#4F46E5] focus:bg-white"
              />
            </div>
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {filteredFaqs.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs">
                  <div className="font-semibold text-[#0F172A]">{item.q}</div>
                  <p className="mt-1 leading-relaxed text-[#475569]">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-[#E2E8F0]">
                {SHORTCUTS.map(([key, desc]) => (
                  <tr key={key}>
                    <td className="px-3.5 py-2">
                      <kbd className="font-mono-tech rounded bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-medium text-[#0F172A]">
                        {key}
                      </kbd>
                    </td>
                    <td className="px-3.5 py-2 text-[#475569]">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
