import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Layers,
  Lock,
  MessageSquare,
  Moon,
  Sparkles,
  Sun,
  Timer,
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
  const [activeWorkflow, setActiveWorkflow] = useState<'brainstorm' | 'diagram' | 'retro'>('brainstorm');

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
      <header className="sticky top-0 z-30 border-b border-[#E2DFD7] bg-[#F6F4EF]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-6">
            <MindoraLogo size="md" />
            <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#65635D]">
              <a href="#workflow" className="hover:text-[#161618]">Workflow</a>
              <a href="#capabilities" className="hover:text-[#161618]">Capabilities</a>
              <a href="#architecture" className="hover:text-[#161618]">Architecture</a>
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="rounded-xl border border-[#E2DFD7] p-2 text-[#161618] hover:bg-[#EFECE4]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => openAuth('login')}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#161618] hover:bg-[#EFECE4]"
            >
              Sign in
            </button>
            <button
              onClick={() => openAuth('register')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D94E28] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#BF411E]"
            >
              Start Free Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-6 pt-14 pb-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 animate-fade-up">
            <h1 className="font-editorial text-5xl leading-[1.06] tracking-tight text-[#161618] sm:text-6xl">
              Visual thinking, built for realtime engineering teams.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#65635D]">
              Run retros, brainstorms, and system design reviews on an infinite canvas. Edits sync
              conflict-free via Yjs CRDT, merge cleanly after offline work, and an AI facilitator
              clusters notes and draws editable diagrams.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => openAuth('register')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D94E28] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#BF411E]"
              >
                Create Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => openAuth('login')}
                className="rounded-xl border border-[#E2DFD7] bg-white px-5 py-3 text-sm font-semibold text-[#161618] transition hover:bg-[#EFECE4]"
              >
                Sign in to Existing Board
              </button>
            </div>
            <div className="font-mono-tech mt-6 flex flex-wrap items-center gap-4 text-[11px] text-[#65635D]">
              <span>10+ Concurrent Editors</span>
              <span>·</span>
              <span>Offline IndexedDB Merge</span>
              <span>·</span>
              <span>&lt;2s @ 2,000 Objects</span>
            </div>
          </div>

          {/* Interactive Animated Canvas Preview */}
          <div className="lg:col-span-6 animate-fade-up">
            <div className="relative overflow-hidden rounded-2xl border border-[#E2DFD7] bg-white p-5 shadow-md">
              <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D94E28]" />
                  <span className="text-xs font-semibold">Q4 Architecture & Retro</span>
                </div>
                <div className="flex gap-1 text-[11px]">
                  {(['brainstorm', 'diagram', 'retro'] as const).map((tab) => (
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

              <div className="relative mt-4 h-72 rounded-xl border border-dashed border-[#E2DFD7] bg-[#F6F4EF] p-4">
                {activeWorkflow === 'brainstorm' && (
                  <div className="grid grid-cols-2 gap-3 pt-4">
                    <div className="rounded-lg bg-[#FEF08A] p-3 shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Redis Pub/Sub</div>
                      <div className="mt-1 text-[11px] text-[#65635D]">Scale WS across 2 nodes</div>
                    </div>
                    <div className="rounded-lg bg-[#BBF7D0] p-3 shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Offline Merge</div>
                      <div className="mt-1 text-[11px] text-[#65635D]">IndexedDB + StateVector</div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-[#D94E28]/30 bg-white/90 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D94E28]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Theme: Realtime Infrastructure
                      </div>
                      <p className="mt-1 text-[11px] text-[#65635D]">
                        Clustered 2 sticky notes into an undoable CRDT frame.
                      </p>
                    </div>
                  </div>
                )}

                {activeWorkflow === 'diagram' && (
                  <div className="flex h-full flex-col items-center justify-center gap-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold">
                        Client
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#65635D]" />
                      <div className="rounded-lg border border-sky-400 bg-sky-50 px-3 py-2 text-xs font-semibold">
                        API Gateway
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#65635D]" />
                      <div className="rounded-full border border-emerald-500 bg-emerald-50 px-3 py-2 text-xs font-semibold">
                        Postgres
                      </div>
                    </div>
                    <span className="font-mono-tech text-[11px] text-[#65635D]">
                      Generated from: "draw the architecture of a URL shortener"
                    </span>
                  </div>
                )}

                {activeWorkflow === 'retro' && (
                  <div className="grid grid-cols-3 gap-2.5 pt-2 text-[11px]">
                    <div className="rounded-lg bg-emerald-50 p-2.5 border border-emerald-200">
                      <div className="font-semibold text-emerald-900">Went Well</div>
                      <div className="mt-2 rounded bg-white p-2 shadow-2xs">Zero-conflict CRDT</div>
                    </div>
                    <div className="rounded-lg bg-amber-50 p-2.5 border border-amber-200">
                      <div className="font-semibold text-amber-900">Improve</div>
                      <div className="mt-2 rounded bg-white p-2 shadow-2xs">Faster onboarding</div>
                    </div>
                    <div className="rounded-lg bg-sky-50 p-2.5 border border-sky-200">
                      <div className="font-semibold text-sky-900">Actions</div>
                      <div className="mt-2 rounded bg-white p-2 shadow-2xs">@alex Ship docs</div>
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

      {/* Workflow & Capabilities */}
      <section id="workflow" className="border-t border-[#E2DFD7] bg-white py-14">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-editorial text-3xl text-[#161618]">How teams work in Mindora</h2>
          <p className="mt-1 text-sm text-[#65635D]">
            Everything you expect from modern whiteboards, engineered for conflict-free scale.
          </p>

          <div id="capabilities" className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: <Users className="h-4 w-4 text-[#D94E28]" />,
                title: 'Multiplayer CRDT Canvas',
                desc: '10+ concurrent editors draw, move, and resize shapes with live cursors and per-user Undo/Redo.',
              },
              {
                icon: <WifiOff className="h-4 w-4 text-[#1F6E58]" />,
                title: 'Offline-First Merge',
                desc: 'Keep working without Wi-Fi via IndexedDB. State-vector sync merges changes cleanly on reconnect.',
              },
              {
                icon: <Sparkles className="h-4 w-4 text-[#D94E28]" />,
                title: 'Undoable AI Facilitator',
                desc: 'Cluster sticky notes, turn text into editable diagrams, summarize boards, and critique designs.',
              },
              {
                icon: <Lock className="h-4 w-4 text-[#161618]" />,
                title: 'Server-Enforced RBAC',
                desc: 'Owner, Editor, Commenter, and Viewer roles verified on every REST call and WebSocket frame.',
              },
              {
                icon: <MessageSquare className="h-4 w-4 text-[#D94E28]" />,
                title: 'Threads, @Mentions & Stamps',
                desc: 'Pin comments to objects, mention teammates with instant notifications, and vote with emoji stamps.',
              },
              {
                icon: <Timer className="h-4 w-4 text-[#1F6E58]" />,
                title: 'Workshop Timer & Export',
                desc: 'Time-box sprints with a built-in workshop timer, restore snapshots, and export to PNG, SVG, or PDF.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-[#E2DFD7] bg-[#F6F4EF]/50 p-5 transition hover:bg-white hover:shadow-sm"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2DFD7] bg-white">
                  {card.icon}
                </div>
                <h3 className="mt-3 text-sm font-semibold text-[#161618]">{card.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#65635D]">{card.desc}</p>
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
            <span>React 2D Canvas · Fastify + Yjs WebSockets · PostgreSQL Snapshots · Redis Pub/Sub · Gemini Worker</span>
          </div>
          <button
            onClick={() => openAuth('register')}
            className="text-xs font-semibold text-[#D94E28] hover:underline"
          >
            Launch Mindora Studio →
          </button>
        </div>
      </section>

      {/* Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[#E2DFD7] bg-white p-7 shadow-xl animate-fade-up">
            <div className="flex items-center justify-between">
              <span className="font-editorial text-2xl text-[#D94E28]">Mindora</span>
              <button
                onClick={() => setAuthModalOpen(false)}
                className="rounded-lg p-1 text-[#65635D] hover:bg-[#EFECE4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-2 text-lg font-semibold text-[#161618]">
              {authMode === 'login' ? 'Sign in to your studio' : 'Create your studio account'}
            </h2>
            <p className="mt-1 text-xs text-[#65635D]">
              {authMode === 'login'
                ? 'Access your workspaces, boards, and notifications.'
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
                    className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3.5 py-2 text-sm outline-none focus:border-[#D94E28] focus:bg-white"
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
                  className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3.5 py-2 text-sm outline-none focus:border-[#D94E28] focus:bg-white"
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
                    className="w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3.5 py-2 pr-10 text-sm outline-none focus:border-[#D94E28] focus:bg-white"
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
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#D94E28] py-2.5 text-sm font-semibold text-white transition hover:bg-[#BF411E] disabled:opacity-50"
              >
                {submitting
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </button>
            </form>

            <button
              onClick={() => {
                setError(null);
                setAuthMode(authMode === 'login' ? 'register' : 'login');
              }}
              className="mt-4 w-full text-center text-xs font-medium text-[#65635D] hover:text-[#161618]"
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
