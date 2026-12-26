import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FolderTree,
  Frame,
  GitMerge,
  Layers,
  Mail,
  MessageSquare,
  Moon,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { MindoraLogo } from './MindoraLogo';
import { DemoWhiteboardModal } from './DemoWhiteboardModal';
import { Tooltip } from './ui';

interface LandingPageProps {
  onAuthSuccess: (
    user: { id: string; email: string; name: string },
    token: string,
    mode: 'login' | 'register'
  ) => void;
  apiFetch: <T>(path: string, options?: RequestInit) => Promise<T>;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const UX_STEPS = [
  {
    step: '01',
    title: 'Card Sorting',
    tag: 'Group info',
    desc: 'Run Open, Closed & Hybrid card sorts to discover how users group concepts.',
  },
  {
    step: '02',
    title: 'Info Architecture',
    tag: 'Build tree',
    desc: 'Structure parent categories & child pages in an interactive IA tree editor.',
  },
  {
    step: '03',
    title: 'Tree Testing',
    tag: 'Validate nav',
    desc: 'Measure Success %, Directness, First Click, Time & Paths with Treejack.',
  },
  {
    step: '04',
    title: 'Wireframing',
    tag: 'Screen layout',
    desc: 'Sketch low-fidelity screen layouts directly on the infinite whiteboard.',
  },
  {
    step: '05',
    title: 'Prototyping',
    tag: 'Interactive',
    desc: 'Connect screens and flows with live connectors, frames & AI critique.',
  },
  {
    step: '06',
    title: 'Usability Test',
    tag: 'Verify UX',
    desc: 'Capture observations, friction points & action items together in real time.',
  },
];

const ARCHITECTURE_PILLARS = [
  {
    icon: <GitMerge className="h-4 w-4 text-[#5146C8]" />,
    title: 'Conflict-Free CRDT Sync (Yjs)',
    desc: '10+ concurrent editors draw, move, and resize simultaneously without overwrites. Per-user Undo/Redo ensures your Ctrl+Z never undoes a teammate’s work.',
  },
  {
    icon: <Database className="h-4 w-4 text-[#249B70]" />,
    title: 'Snapshot Compaction & History',
    desc: 'Incremental CRDT updates compact into binary snapshots so 2,000-object boards load in under 2 seconds with instant version restore.',
  },
  {
    icon: <Sparkles className="h-4 w-4 text-[#5146C8]" />,
    title: 'Undoable Async AI Facilitator',
    desc: 'Cluster sticky notes into labelled themes, turn text into editable diagrams, summarize action items, or critique system designs—synced & undoable for everyone.',
  },
  {
    icon: <WifiOff className="h-4 w-4 text-[#249B70]" />,
    title: 'Offline-First Auto-Merge',
    desc: 'Keep working even when disconnected. Local IndexedDB edits automatically merge via Yjs state vectors the moment you reconnect.',
  },
  {
    icon: <FolderTree className="h-4 w-4 text-[#5146C8]" />,
    title: 'Built-in UX Research Add-ons',
    desc: 'Card Sorting & Optimal-style Tree Testing live right beside your boards—no switching tools or extra subscriptions.',
  },
  {
    icon: <MessageSquare className="h-4 w-4 text-[#249B70]" />,
    title: 'Comments, @Mentions & Exports',
    desc: 'Pin threaded discussions to any shape, notify teammates via @mentions, use Voice-to-Sticky, and export crisp PNG, SVG, or PDF.',
  },
];

const ROLE_CARDS = [
  {
    role: 'Owner',
    badge: 'bg-[#5146C8]/15 text-[#5146C8]',
    who: 'Workspace or board creator',
    perms: 'Full control: edit canvas, manage studies, create share links, restore snapshots, and delete.',
  },
  {
    role: 'Editor',
    badge: 'bg-[#249B70]/15 text-[#249B70]',
    who: 'Invited via Editor share link',
    perms: 'Create, move, resize objects, run AI Facilitator actions, and post comments live.',
  },
  {
    role: 'Commenter',
    badge: 'bg-sky-500/15 text-sky-700',
    who: 'Invited via Commenter share link',
    perms: 'View live canvas, pin comments, reply to threads, and @mention teammates.',
  },
  {
    role: 'Viewer',
    badge: 'bg-[#E8E9FF] text-[#777A91]',
    who: 'Invited via Viewer share link',
    perms: 'Read-only live access. All editing and mutation actions are blocked server-side.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onAuthSuccess,
  apiFetch,
  darkMode,
  onToggleDarkMode,
}) => {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeCanvasTab, setActiveCanvasTab] = useState<
    'whiteboard' | 'diagram' | 'retro' | 'research'
  >('whiteboard');
  const [demoOpen, setDemoOpen] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen]);

  const openAuth = (mode: 'login' | 'register') => {
    setError(null);
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const path = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = authMode === 'login' ? { email, password } : { email, name, password };
      const res = await apiFetch<{
        user: { id: string; email: string; name: string };
        token: string;
      }>(path, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      onAuthSuccess(res.user, res.token, authMode);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#F4F5FF] text-[#17182D]">
      {/* Full-page subtle 3D perspective animated dot-grid background */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-85">
        <div className="bg-3d-grid absolute -inset-x-24 -top-24 h-[140%]" />
      </div>
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7F2] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Scroll to top"
              className="transition hover:opacity-80"
            >
              <MindoraLogo size="md" />
            </button>
            <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#777A91]">
              {[
                ['whiteboard', 'Whiteboard & AI'],
                ['workflow', '6-Step UX Flow'],
                ['architecture', 'CRDT & Scale'],
                ['roles', 'Roles & Access'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="transition hover:text-[#17182D]"
                >
                  {label}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Tooltip label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'} position="bottom">
              <button
                onClick={onToggleDarkMode}
                aria-label="Toggle theme"
                className="rounded-xl border border-[#E5E7F2] p-2 text-[#17182D] transition hover:bg-[#E8E9FF]"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </Tooltip>
            <button
              onClick={() => setDemoOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-1.5 text-xs font-semibold text-[#5146C8] transition hover:border-[#5146C8] hover:bg-[#E8E9FF]"
            >
              <Play className="h-3 w-3" />
              Live Demo
            </button>
            <button
              onClick={() => openAuth('login')}
              className="whitespace-nowrap rounded-xl px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-[#17182D] transition hover:bg-[#E8E9FF]"
            >
              Sign in
            </button>
            <button
              onClick={() => openAuth('register')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#5146C8] px-3 sm:px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#4439B0]"
            >
              <span className="sm:hidden">Launch</span>
              <span className="hidden sm:inline">Launch Whiteboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section: Realtime Collaborative Whiteboard + AI Facilitator (Full-Screen Multi-Color Animated Backdrop) */}
      <section
        id="whiteboard"
        className="relative flex min-h-[calc(100vh-3.5rem)] w-full items-center overflow-hidden bg-gradient-to-br from-[#5146C8]/12 via-[#F4F5FF] to-[#249B70]/12 px-4 py-10 sm:px-6 lg:py-12"
      >
        {/* Multi-color animated gradient orbs */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[#5146C8]/25 blur-3xl animate-ambient" />
        <div
          className="pointer-events-none absolute top-1/4 right-0 h-88 w-88 rounded-full bg-[#249B70]/20 blur-3xl animate-ambient"
          style={{ animationDelay: '2.5s' }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-[#8585F5]/25 blur-3xl animate-ambient"
          style={{ animationDelay: '5s' }}
        />

        <div className="relative z-10 mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-5 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7F2] bg-white px-3.5 py-1 text-[11px] font-semibold text-[#5146C8] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#249B70] animate-pulse" />
              Realtime Collaborative Whiteboard · AI Facilitator · UX Research
            </div>
            <h1 className="font-editorial text-4xl leading-[1.05] tracking-tight text-[#17182D] sm:text-5xl lg:text-[54px]">
              One infinite whiteboard for{' '}
              <span className="text-[#5146C8]">teams, AI &amp; UX research.</span>
            </h1>
            <p className="max-w-xl text-sm sm:text-base leading-relaxed text-[#777A91]">
              Run retros, brainstorms, system design sessions, and full UX workshops together.
              10+ concurrent editors collaborate on an infinite canvas with zero conflicts (Yjs CRDT),
              offline auto-merge, an undoable AI facilitator, plus built-in Card Sorting &amp; Tree Testing.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                onClick={() => openAuth('register')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5146C8] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4439B0]"
              >
                Open Free Whiteboard Studio
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => setDemoOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#5146C8]/40 bg-white px-4 py-2.5 text-sm font-semibold text-[#5146C8] transition hover:bg-[#E8E9FF]"
              >
                <Play className="h-3.5 w-3.5" />
                Try Live Demo (No Login)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium text-[#777A91]">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7F2] bg-white px-2.5 py-1">
                <Users className="h-3.5 w-3.5 text-[#5146C8]" /> 10+ Concurrent Editors
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7F2] bg-white px-2.5 py-1">
                <Cpu className="h-3.5 w-3.5 text-[#249B70]" /> 2,000+ Objects &lt; 2s
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7F2] bg-white px-2.5 py-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#249B70]" /> Offline Auto-Merge
              </span>
            </div>
          </div>

          {/* Animated Multiplayer Whiteboard Preview */}
          <div className="lg:col-span-6 animate-fade-up">
            <div className="rounded-2xl border border-[#E5E7F2] bg-white p-4 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7F2] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#249B70] animate-pulse" />
                  <span className="text-xs font-semibold text-[#17182D]">
                    Live Workshop Canvas · 12 Editors Online
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {(
                    [
                      ['whiteboard', 'Whiteboard & AI'],
                      ['diagram', 'Text-to-Diagram'],
                      ['retro', 'Sprint Retro'],
                      ['research', 'UX Add-ons'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setActiveCanvasTab(id)}
                      className={`rounded-lg px-2.5 py-1 font-medium transition ${
                        activeCanvasTab === id
                          ? 'bg-[#5146C8] text-white'
                          : 'text-[#777A91] hover:bg-[#F4F5FF]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative mt-3 min-h-[16rem] h-auto sm:h-72 overflow-hidden rounded-xl border border-dashed border-[#E5E7F2] bg-[#F4F5FF] p-4 pb-12">
                {activeCanvasTab === 'whiteboard' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-pop-in">
                    <div className="rounded-xl bg-[#FEF08A] p-3 text-slate-900 shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Sticky Notes &amp; Shapes</div>
                      <div className="mt-1 text-[11px] text-slate-700">
                        Pan, zoom, resize &amp; connect infinitely
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#BBF7D0] p-3 text-slate-900 shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Zero-Conflict CRDT</div>
                      <div className="mt-1 text-[11px] text-slate-700">
                        Per-user Undo/Redo + offline merge
                      </div>
                    </div>
                    <div className="sm:col-span-2 rounded-xl border border-[#5146C8]/30 bg-white p-3 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#5146C8]">
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                          AI Facilitator: Clustered 14 Sticky Notes into 3 Themes
                        </span>
                        <span className="font-mono-tech rounded bg-[#E8E9FF] px-1.5 py-0.5 text-[10px] text-[#5146C8]">
                          UNDOABLE
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#777A91]">
                        AI edits commit through the same Yjs CRDT so every collaborator sees them live.
                      </p>
                    </div>
                  </div>
                )}

                {activeCanvasTab === 'diagram' && (
                  <div className="flex h-full flex-col items-center justify-center gap-3 py-2 animate-pop-in">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
                        Web Client (Yjs)
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#777A91]" />
                      <div className="rounded-lg border border-sky-400 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-950">
                        WS Sync + Redis
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#777A91]" />
                      <div className="rounded-full border border-emerald-500 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950">
                        Postgres Snapshots
                      </div>
                    </div>
                    <span className="rounded-lg border border-[#E5E7F2] bg-white px-3 py-1.5 text-center text-[11px] text-[#777A91]">
                      Prompt: &ldquo;Draw the architecture of a URL shortener&rdquo; → Editable shapes &amp; AI critique
                    </span>
                  </div>
                )}

                {activeCanvasTab === 'retro' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-[11px] animate-pop-in">
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-50 p-2.5">
                      <div className="font-semibold text-emerald-900">Went Well</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#17182D] shadow-2xs">
                        6 browsers synced cleanly
                      </div>
                    </div>
                    <div className="rounded-lg border border-amber-500/30 bg-amber-50 p-2.5">
                      <div className="font-semibold text-amber-900">To Improve</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#17182D] shadow-2xs">
                        Test nav labels first
                      </div>
                    </div>
                    <div className="rounded-lg border border-sky-500/30 bg-sky-50 p-2.5">
                      <div className="font-semibold text-sky-900">Action Items</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#17182D] shadow-2xs">
                        @maya Run Tree Test
                      </div>
                    </div>
                  </div>
                )}

                {activeCanvasTab === 'research' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 animate-pop-in">
                    <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5146C8]">
                        <Layers className="h-3.5 w-3.5" /> Card Sorting
                      </div>
                      <div className="mt-1 text-base font-bold text-[#17182D]">86% Agreement</div>
                      <div className="text-[11px] text-[#777A91]">Open, Closed &amp; Hybrid modes</div>
                    </div>
                    <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#249B70]">
                        <BarChart3 className="h-3.5 w-3.5" /> Tree Testing
                      </div>
                      <div className="mt-1 text-base font-bold text-[#17182D]">88% Success · 74% Direct</div>
                      <div className="text-[11px] text-[#777A91]">First Click, Time &amp; Path Analysis</div>
                    </div>
                    <div className="sm:col-span-2 rounded-xl border border-[#E5E7F2] bg-white px-3 py-2 text-[11px] text-[#777A91]">
                      Insert IA trees &amp; Treejack reports directly onto your whiteboard canvas in one click.
                    </div>
                  </div>
                )}

                {/* Animated Live Remote Cursors (anchored in bottom margin so card text stays clear) */}
                {activeCanvasTab !== 'research' && (
                  <>
                    <div className="animate-cursor-a pointer-events-none absolute left-3 bottom-2 flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#5146C8] ring-2 ring-white" />
                      <span className="rounded-md bg-[#5146C8] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                        Maya (Designer)
                      </span>
                    </div>
                    <div className="animate-cursor-b pointer-events-none absolute right-3 bottom-2 flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#249B70] ring-2 ring-white" />
                      <span className="rounded-md bg-[#249B70] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                        Liam (Architect)
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Second Animated Screen: Offline-First & Online Auto-Merge */}
            <div className="mt-4 rounded-2xl border border-[#E5E7F2] bg-white p-4 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7F2] pb-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#17182D]">
                  <WifiOff className="h-3.5 w-3.5 text-[#5146C8]" />
                  <span>Offline-First &amp; Online Auto-Merge</span>
                </div>
                <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[#249B70]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#249B70]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#249B70] animate-pulse" />
                  IndexedDB → Yjs State Vector Sync
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-[11px]">
                <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-2.5">
                  <div className="font-mono-tech text-[10px] font-bold text-amber-600">1. OFFLINE EDIT</div>
                  <div className="mt-1 font-medium text-[#17182D]">Saved locally in IndexedDB</div>
                </div>
                <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-2.5">
                  <div className="font-mono-tech text-[10px] font-bold text-[#5146C8]">2. RECONNECT</div>
                  <div className="mt-1 font-medium text-[#17182D]">WebSocket state-vector diff</div>
                </div>
                <div className="rounded-xl border border-[#249B70]/40 bg-emerald-50 p-2.5">
                  <div className="font-mono-tech text-[10px] font-bold text-[#249B70]">3. AUTO-MERGED</div>
                  <div className="mt-1 font-medium text-emerald-900">Zero conflicts across 10+ tabs</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modern Connected 6-Step Workshop & UX Process */}
      <section id="workflow" className="border-t border-[#E5E7F2] bg-white py-12">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#5146C8]">
                Integrated Workshop &amp; UX Add-Ons
              </span>
              <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl sm:text-3xl text-[#17182D]">
                <Layers className="h-5 w-5 text-[#5146C8]" />
                <span>From Discovery to Validated Design on One Platform</span>
              </h2>
            </div>
            <span className="rounded-full border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-1 text-[11px] font-semibold text-[#777A91]">
              6-Step Connected Workflow
            </span>
          </div>

          <div className="relative mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {UX_STEPS.map((item, idx) => (
              <div
                key={item.step}
                style={{ animationDelay: `${idx * 50}ms` }}
                className="group relative animate-fade-up rounded-2xl border border-[#E5E7F2] bg-[#F4F5FF]/60 p-4 transition hover:-translate-y-0.5 hover:border-[#5146C8] hover:bg-white hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#5146C8] text-[11px] font-bold text-white">
                    {item.step}
                  </span>
                  <span className="text-[10px] font-semibold text-[#249B70]">{item.tag}</span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[#17182D] group-hover:text-[#5146C8]">
                  {item.title}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#777A91]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture & Scale Pillars */}
      <section id="architecture" className="border-t border-[#E5E7F2] bg-[#F4F5FF] py-12">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#249B70]">
              Engineered for Multi-Team Scale
            </span>
            <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl sm:text-3xl text-[#17182D]">
              <Cpu className="h-5 w-5 text-[#249B70]" />
              <span>Realtime CRDT Sync, Persistence &amp; AI Architecture</span>
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#777A91]">
              Built with a dedicated 2D canvas client, WebSocket CRDT sync server, PostgreSQL snapshot compaction, Redis pub/sub, and an async AI worker.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ARCHITECTURE_PILLARS.map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-[#E5E7F2] bg-white p-5 transition hover:border-[#5146C8]/50 hover:shadow-xs"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]">
                  {card.icon}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[#17182D]">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#777A91]">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Server-Enforced Role-Based Access */}
      <section id="roles" className="border-t border-[#E5E7F2] bg-white py-12">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#249B70]" />
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#17182D]">
              Server-Enforced Roles &amp; Share Links
            </h2>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_CARDS.map((item) => (
              <div key={item.role} className="rounded-2xl border border-[#E5E7F2] bg-[#F4F5FF]/50 p-4">
                <span className={`inline-block rounded-lg px-2.5 py-0.5 text-xs font-bold ${item.badge}`}>
                  {item.role}
                </span>
                <p className="mt-2.5 text-[11px] font-semibold text-[#17182D]">{item.who}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#777A91]">{item.perms}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Creative Contact & Workshop Launch Section */}
      <section className="relative overflow-hidden border-t border-[#E5E7F2] bg-[#F4F5FF] py-10">
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-[#5146C8]/15 blur-3xl animate-ambient" />
        <div
          className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-[#249B70]/15 blur-3xl animate-ambient"
          style={{ animationDelay: '2.5s' }}
        />
        <div className="relative mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-6 rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-sm lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E8E9FF] px-3 py-1 text-[11px] font-semibold text-[#5146C8]">
                <Mail className="h-3.5 w-3.5" />
                Connect &amp; Team Onboarding
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl text-[#17182D]">
                Ready to run your next 10+ person workshop?
              </h2>
              <p className="text-xs leading-relaxed text-[#777A91]">
                Try the interactive no-login whiteboard sandbox right now, or drop us a quick note for team onboarding, architecture walkthroughs, or feedback.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  onClick={() => setDemoOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#5146C8]/40 bg-[#F4F5FF] px-4 py-2 text-xs font-semibold text-[#5146C8] hover:bg-[#E8E9FF]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Open Interactive Demo
                </button>
                <button
                  onClick={() => openAuth('register')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4439B0]"
                >
                  Create Free Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!contactEmail.trim() || !contactMsg.trim()) return;
                setContactSent(true);
                setContactEmail('');
                setContactMsg('');
              }}
              className="lg:col-span-6 space-y-2.5 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/70 p-4 text-xs"
            >
              <div className="flex items-center justify-between font-semibold text-[#17182D]">
                <span>Quick Contact / Feedback</span>
                {contactSent && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#249B70]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Note received!
                  </span>
                )}
              </div>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => {
                  setContactSent(false);
                  setContactEmail(e.target.value);
                }}
                placeholder="Your work email (team@company.com)"
                className="h-9 w-full rounded-xl border border-[#E5E7F2] bg-white px-3 text-xs outline-none focus:border-[#5146C8]"
              />
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  required
                  value={contactMsg}
                  onChange={(e) => {
                    setContactSent(false);
                    setContactMsg(e.target.value);
                  }}
                  placeholder="Tell us about your team or workshop goals..."
                  className="h-9 flex-1 rounded-xl border border-[#E5E7F2] bg-white px-3 text-xs outline-none focus:border-[#5146C8]"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-[#17182D] px-4 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Compact CTA Footer */}
      <footer className="border-t border-[#E5E7F2] bg-white py-5">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 text-xs text-[#777A91]">
            <Frame className="h-4 w-4 text-[#5146C8]" />
            <span>Mindora Studio · Realtime Collaborative Whiteboard, AI Facilitator &amp; UX Research</span>
          </div>
          <button
            onClick={() => openAuth('register')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4439B0]"
          >
            Launch Whiteboard
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </footer>

      {demoOpen && (
        <DemoWhiteboardModal
          darkMode={darkMode}
          onToggleDarkMode={onToggleDarkMode}
          onSignUp={() => openAuth('register')}
          onClose={() => setDemoOpen(false)}
        />
      )}

      {/* Portaled Auth Modal */}
      {authModalOpen &&
        createPortal(
          <div
            onClick={() => setAuthModalOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-2xl animate-pop-in"
            >
              <div className="flex items-center justify-between">
                <MindoraLogo size="sm" />
                <button
                  onClick={() => setAuthModalOpen(false)}
                  aria-label="Close authentication modal"
                  className="rounded-lg p-1 text-[#777A91] transition hover:bg-[#E8E9FF]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h2 className="mt-3 text-lg font-semibold text-[#17182D]">
                {authMode === 'login' ? 'Sign in to your studio' : 'Create your studio account'}
              </h2>
              <p className="mt-1 text-xs text-[#777A91]">
                {authMode === 'login'
                  ? 'Access your workspaces, whiteboards, research studies, and tasks.'
                  : 'Start collaborating in seconds. Password min 8 characters.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-[#17182D]">Full name</label>
                    <input
                      autoFocus
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 text-sm outline-none transition focus:border-[#5146C8] focus:bg-white"
                      placeholder="Alex Rivera"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-[#17182D]">Work email</label>
                  <input
                    autoFocus={authMode === 'login'}
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 text-sm outline-none transition focus:border-[#5146C8] focus:bg-white"
                    placeholder="alex@company.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17182D]">Password</label>
                  <div className="relative mt-1">
                    <input
                      required
                      minLength={authMode === 'register' ? 8 : 1}
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 pr-10 text-sm outline-none transition focus:border-[#5146C8] focus:bg-white"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#777A91] hover:text-[#17182D]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                {error && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 w-full rounded-xl bg-[#5146C8] text-sm font-semibold text-white transition hover:bg-[#4439B0] disabled:opacity-50"
                >
                  {submitting
                    ? 'Please wait...'
                    : authMode === 'login'
                      ? 'Sign in'
                      : 'Create account'}
                </button>
              </form>

              <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#777A91]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#249B70]" />
                <span>Free forever · No credit card required</span>
              </div>

              <button
                onClick={() => {
                  setError(null);
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                }}
                className="mt-3 w-full text-center text-xs font-medium text-[#777A91] hover:text-[#17182D]"
              >
                {authMode === 'login'
                  ? 'New to Mindora? Create an account'
                  : 'Already have an account? Sign in'}
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
