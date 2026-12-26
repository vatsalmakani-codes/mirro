import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  GitBranch,
  Layers,
  Lock,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { MindoraLogo } from './MindoraLogo';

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

const WORKFLOW_STEPS = [
  { step: '01', label: 'Discover', desc: 'Collect sticky notes & raw insights in live workshops' },
  { step: '02', label: 'Research', desc: 'Run Open, Closed & Hybrid Card Sorting studies' },
  { step: '03', label: 'Organize', desc: 'Cluster themes with AI & build information architecture' },
  { step: '04', label: 'Design', desc: 'Draft system diagrams, frames & user journeys' },
  { step: '05', label: 'Test', desc: 'Validate navigation findability with Tree Testing' },
  { step: '06', label: 'Analyze', desc: 'Review success rates, directness & agreement matrices' },
  { step: '07', label: 'Improve', desc: 'Track action items & personal reminders to completion' },
];

const ROLE_CARDS = [
  {
    role: 'Owner',
    badge: 'bg-[#D94E28]/15 text-[#D94E28]',
    who: 'Creator of the workspace or board',
    perms: 'Full control: edit canvas, manage members, create share links, restore snapshots, and delete boards.',
  },
  {
    role: 'Editor',
    badge: 'bg-[#1F6E58]/15 text-[#1F6E58]',
    who: 'Invited via Editor share link or workspace',
    perms: 'Create, move, resize, and delete board objects, run AI Facilitator actions, and post comments.',
  },
  {
    role: 'Commenter',
    badge: 'bg-sky-500/15 text-sky-700',
    who: 'Invited via Commenter share link',
    perms: 'View the live canvas, pin comments, reply to threads, and @mention teammates without altering shapes.',
  },
  {
    role: 'Viewer',
    badge: 'bg-[#EFECE4] text-[#65635D]',
    who: 'Invited via Viewer share link',
    perms: 'Read-only live access. All mutation APIs and WebSocket writes are strictly blocked server-side.',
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
  const [activeWorkflow, setActiveWorkflow] = useState<'brainstorm' | 'diagram' | 'retro' | 'research'>('brainstorm');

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
    <div className="min-h-screen bg-[#F6F4EF] text-[#161618]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E2DFD7] bg-[#F6F4EF]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-6">
            <MindoraLogo size="md" />
            <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#65635D]">
              <a href="#workflow" className="transition hover:text-[#161618]">Workflow</a>
              <a href="#capabilities" className="transition hover:text-[#161618]">Capabilities</a>
              <a href="#roles" className="transition hover:text-[#161618]">Roles &amp; Access</a>
              <a href="#architecture" className="transition hover:text-[#161618]">Architecture</a>
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="rounded-xl border border-[#E2DFD7] p-2 text-[#161618] transition hover:bg-[#EFECE4]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => openAuth('login')}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#161618] transition hover:bg-[#EFECE4]"
            >
              Sign in
            </button>
            <button
              onClick={() => openAuth('register')}
              className="mindora-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Start Free Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-6 pt-12 pb-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E2DFD7] bg-white px-3 py-1 text-[11px] font-semibold text-[#65635D]">
              <span className="h-2 w-2 rounded-full bg-[#1F6E58] animate-pulse" />
              Zero-Cost Collaborative Whiteboard + UX Research Studio
            </div>
            <h1 className="font-editorial mt-4 text-5xl leading-[1.05] tracking-tight text-[#161618] sm:text-6xl">
              Think visually. Validate with real users.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#65635D]">
              Mindora unites a conflict-free Yjs CRDT infinite whiteboard, an undoable AI facilitator,
              and a dedicated UX Research Studio (Card Sorting &amp; Tree Testing) in one cohesive workspace.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => openAuth('register')}
                className="mindora-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm"
              >
                Create Free Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => openAuth('login')}
                className="rounded-xl border border-[#E2DFD7] bg-white px-5 py-3 text-sm font-semibold text-[#161618] transition hover:bg-[#EFECE4]"
              >
                Sign in to Studio
              </button>
            </div>
            <div className="font-mono-tech mt-6 flex flex-wrap items-center gap-3 text-[11px] text-[#65635D]">
              <span>10+ Concurrent Editors</span>
              <span>·</span>
              <span>Offline IndexedDB Merge</span>
              <span>·</span>
              <span>&lt;2s @ 2,000 Objects</span>
              <span>·</span>
              <span>100% Free</span>
            </div>
          </div>

          {/* Interactive Animated Studio Preview */}
          <div className="lg:col-span-6 animate-fade-up">
            <div className="mindora-card relative overflow-hidden rounded-2xl p-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DFD7] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D94E28] animate-pulse" />
                  <span className="text-xs font-semibold">Mindora Live Studio</span>
                </div>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {(['brainstorm', 'diagram', 'retro', 'research'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveWorkflow(tab)}
                      className={`rounded-lg px-2.5 py-1 capitalize transition ${
                        activeWorkflow === tab
                          ? 'bg-[#161618] text-white'
                          : 'text-[#65635D] hover:bg-[#F6F4EF]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative mt-4 h-72 overflow-hidden rounded-xl border border-dashed border-[#E2DFD7] bg-[#F6F4EF] p-4">
                {activeWorkflow === 'brainstorm' && (
                  <div className="grid grid-cols-2 gap-3 pt-4 animate-pop-in">
                    <div className="rounded-xl bg-[#FEF08A] p-3 text-[#161618] shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Redis Pub/Sub</div>
                      <div className="mt-1 text-[11px] text-[#65635D]">Scale WS across instances</div>
                    </div>
                    <div className="rounded-xl bg-[#BBF7D0] p-3 text-[#161618] shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Offline Merge</div>
                      <div className="mt-1 text-[11px] text-[#65635D]">IndexedDB + StateVector</div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-[#D94E28]/30 bg-white/95 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D94E28]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Theme: Realtime Infrastructure
                      </div>
                      <p className="mt-1 text-[11px] text-[#65635D]">
                        Clustered sticky notes into an undoable CRDT frame synced to all editors.
                      </p>
                    </div>
                  </div>
                )}

                {activeWorkflow === 'diagram' && (
                  <div className="flex h-full flex-col items-center justify-center gap-3 animate-pop-in">
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
                        Client
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#65635D]" />
                      <div className="rounded-lg border border-sky-400 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-950">
                        API Gateway
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#65635D]" />
                      <div className="rounded-full border border-emerald-500 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950">
                        PostgreSQL
                      </div>
                    </div>
                    <span className="font-mono-tech text-[11px] text-[#65635D]">
                      Generated from: "draw the architecture of a URL shortener"
                    </span>
                  </div>
                )}

                {activeWorkflow === 'retro' && (
                  <div className="grid grid-cols-3 gap-2.5 pt-2 text-[11px] animate-pop-in">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                      <div className="font-semibold text-emerald-900">Went Well</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#161618] shadow-2xs">Zero-conflict CRDT</div>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                      <div className="font-semibold text-amber-900">Improve</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#161618] shadow-2xs">Faster onboarding</div>
                    </div>
                    <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5">
                      <div className="font-semibold text-sky-900">Actions</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#161618] shadow-2xs">@alex Ship docs</div>
                    </div>
                  </div>
                )}

                {activeWorkflow === 'research' && (
                  <div className="flex h-full flex-col justify-center gap-3 animate-pop-in">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#E2DFD7] bg-white p-3">
                        <div className="text-[11px] font-semibold text-[#D94E28]">Card Sorting</div>
                        <div className="mt-1 text-lg font-bold text-[#161618]">86% Agreement</div>
                        <div className="text-[10px] text-[#65635D]">Open, Closed &amp; Hybrid modes</div>
                      </div>
                      <div className="rounded-xl border border-[#E2DFD7] bg-white p-3">
                        <div className="text-[11px] font-semibold text-[#1F6E58]">Tree Testing</div>
                        <div className="mt-1 text-lg font-bold text-[#161618]">92% Findability</div>
                        <div className="text-[10px] text-[#65635D]">Directness &amp; path analytics</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E2DFD7] bg-white px-3 py-2 text-[11px] text-[#65635D]">
                      Share unauthenticated participant links and export CSV / JSON reports.
                    </div>
                  </div>
                )}

                {/* Animated Live Cursors */}
                <div className="animate-cursor-a pointer-events-none absolute left-14 top-12 flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#D94E28] ring-2 ring-white" />
                  <span className="rounded-md bg-[#D94E28] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                    Maya
                  </span>
                </div>
                <div className="animate-cursor-b pointer-events-none absolute right-14 bottom-10 flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#1F6E58] ring-2 ring-white" />
                  <span className="rounded-md bg-[#1F6E58] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                    Liam
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7-Step Connected Product Flow */}
      <section id="workflow" className="border-t border-[#E2DFD7] bg-white py-14">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-editorial text-3xl text-[#161618]">
                One connected flow: Discover to Improve
              </h2>
              <p className="mt-1 text-sm text-[#65635D]">
                Every stage shares the same workspace, permissions, and live collaboration engine.
              </p>
            </div>
            <span className="font-mono-tech rounded-full bg-[#F6F4EF] px-3 py-1 text-[11px] font-medium text-[#65635D]">
              7-Stage UX &amp; Engineering Lifecycle
            </span>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {WORKFLOW_STEPS.map((item, idx) => (
              <div
                key={item.step}
                style={{ animationDelay: `${idx * 45}ms` }}
                className="mindora-card animate-fade-up rounded-2xl p-4"
              >
                <span className="font-mono-tech text-[11px] font-bold text-[#D94E28]">{item.step}</span>
                <h3 className="mt-1.5 text-sm font-semibold text-[#161618]">{item.label}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#65635D]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="border-t border-[#E2DFD7] bg-[#F6F4EF] py-14">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-editorial text-3xl text-[#161618]">Built for designers, researchers &amp; engineers</h2>
          <p className="mt-1 text-sm text-[#65635D]">
            Zero paid subscriptions required — powered by deterministic algorithms, free-tier AI, and open standards.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: <Users className="h-4 w-4 text-[#D94E28]" />,
                title: 'Multiplayer CRDT Canvas',
                desc: '10+ concurrent editors draw, move, and resize sticky notes, shapes, connectors, and frames with per-user Undo/Redo.',
              },
              {
                icon: <WifiOff className="h-4 w-4 text-[#1F6E58]" />,
                title: 'Offline-First Merge',
                desc: 'Keep working offline via IndexedDB. State-vector sync merges changes cleanly without conflicts when you reconnect.',
              },
              {
                icon: <Sparkles className="h-4 w-4 text-[#D94E28]" />,
                title: 'Undoable AI Facilitator',
                desc: 'Cluster sticky notes into labelled themes, turn text into editable diagrams, summarize boards, and critique designs.',
              },
              {
                icon: <Compass className="h-4 w-4 text-[#1F6E58]" />,
                title: 'UX Research Studio',
                desc: 'Run Open/Closed/Hybrid Card Sorting & Optimal-Workshop-style Tree Testing with participant links and analytics.',
              },
              {
                icon: <CalendarCheck className="h-4 w-4 text-[#D94E28]" />,
                title: 'Personal To-Do & Reminders',
                desc: 'Schedule follow-ups, keep private research notes, and receive automatic in-app reminders right on your dashboard.',
              },
              {
                icon: <MessageSquare className="h-4 w-4 text-[#1F6E58]" />,
                title: 'Threads, @Mentions & Export',
                desc: 'Pin comments to objects, notify teammates with @mentions, restore snapshot history, and export PNG, SVG, or PDF.',
              },
            ].map((card) => (
              <div key={card.title} className="mindora-card rounded-2xl p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2DFD7] bg-[#F6F4EF]">
                  {card.icon}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[#161618]">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#65635D]">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roles & Access Control Explained */}
      <section id="roles" className="border-t border-[#E2DFD7] bg-white py-14">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#1F6E58]" />
            <h2 className="font-editorial text-3xl text-[#161618]">Who defines roles &amp; permissions?</h2>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-[#65635D]">
            When you create a workspace or board, you are automatically its <strong>Owner</strong>. You define who
            gets <strong>Editor</strong>, <strong>Commenter</strong>, or <strong>Viewer</strong> access by generating
            role-scoped Share Links inside the board. Every role is enforced on the backend.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_CARDS.map((item) => (
              <div key={item.role} className="mindora-card rounded-2xl p-5">
                <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-bold ${item.badge}`}>
                  {item.role}
                </span>
                <p className="mt-3 text-[11px] font-semibold text-[#161618]">{item.who}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#65635D]">{item.perms}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Strip */}
      <section id="architecture" className="border-t border-[#E2DFD7] bg-[#F6F4EF] py-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#65635D]">
            <Layers className="h-4 w-4 text-[#D94E28]" />
            <span>React 2D Canvas · Fastify + Yjs WebSockets · PostgreSQL Snapshots · Optional Redis Pub/Sub · Async AI Worker</span>
          </div>
          <button
            onClick={() => openAuth('register')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#D94E28] hover:underline"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Launch Mindora Studio →
          </button>
        </div>
      </section>

      {/* Auth Modal */}
      {authModalOpen && (
        <div
          onClick={() => setAuthModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E2DFD7] bg-white p-7 shadow-2xl animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <MindoraLogo size="sm" />
              <button
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close authentication modal"
                className="rounded-lg p-1 text-[#65635D] transition hover:bg-[#EFECE4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-3 text-lg font-semibold text-[#161618]">
              {authMode === 'login' ? 'Sign in to your studio' : 'Create your studio account'}
            </h2>
            <p className="mt-1 text-xs text-[#65635D]">
              {authMode === 'login'
                ? 'Access your workspaces, boards, research studies, and tasks.'
                : 'Start collaborating in seconds. Password min 8 characters.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#161618]">Full name</label>
                  <input
                    autoFocus
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3.5 text-sm outline-none transition focus:border-[#D94E28] focus:bg-white focus:ring-2 focus:ring-[#D94E28]/15"
                    placeholder="Alex Rivera"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#161618]">Work email</label>
                <input
                  autoFocus={authMode === 'login'}
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3.5 text-sm outline-none transition focus:border-[#D94E28] focus:bg-white focus:ring-2 focus:ring-[#D94E28]/15"
                  placeholder="alex@company.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#161618]">Password</label>
                <div className="relative mt-1">
                  <input
                    required
                    minLength={authMode === 'register' ? 8 : 1}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3.5 pr-10 text-sm outline-none transition focus:border-[#D94E28] focus:bg-white focus:ring-2 focus:ring-[#D94E28]/15"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#65635D] hover:text-[#161618]"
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
                className="mindora-btn-primary h-10 w-full rounded-xl text-sm font-semibold disabled:opacity-50"
              >
                {submitting
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#65635D]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6E58]" />
              <span>Free forever · No credit card required</span>
            </div>

            <button
              onClick={() => {
                setError(null);
                setAuthMode(authMode === 'login' ? 'register' : 'login');
              }}
              className="mt-3 w-full text-center text-xs font-medium text-[#65635D] hover:text-[#161618]"
            >
              {authMode === 'login'
                ? 'New to Mindora? Create an account'
                : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
