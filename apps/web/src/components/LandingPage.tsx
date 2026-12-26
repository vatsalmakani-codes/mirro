import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Code2,
  Compass,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  MessageSquare,
  Moon,
  Palette,
  Presentation,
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
  { step: '01', label: 'Discover', desc: 'Capture sticky notes, ideas & raw insights in live sessions' },
  { step: '02', label: 'Research', desc: 'Run Open, Closed & Hybrid Card Sorting studies with participants' },
  { step: '03', label: 'Organize', desc: 'Cluster messy notes into clear themes with one-click AI' },
  { step: '04', label: 'Design', desc: 'Build system diagrams, user journeys & wireframes together' },
  { step: '05', label: 'Test', desc: 'Measure navigation findability with interactive Tree Testing' },
  { step: '06', label: 'Analyze', desc: 'Review success %, directness & agreement matrices instantly' },
  { step: '07', label: 'Improve', desc: 'Turn decisions into scheduled tasks & personal reminders' },
];

const AUDIENCE_PROFILES = [
  {
    id: 'ux',
    label: 'UI/UX Designers',
    icon: <Palette className="h-4 w-4" />,
    headline: 'From messy discovery to validated information architecture',
    points: [
      'Run Open, Closed & Hybrid Card Sorting without paying for separate tools',
      'Validate navigation menus with Optimal-style Tree Testing & success metrics',
      'Export crisp PNG, SVG, and PDF boards for design reviews',
    ],
  },
  {
    id: 'facilitators',
    label: 'Facilitators & Consultants',
    icon: <Presentation className="h-4 w-4" />,
    headline: 'Run energizing workshops where every voice is heard',
    points: [
      'Time-box activities with the built-in workshop timer & emoji voting stamps',
      'Cluster dozens of sticky notes into labelled themes in seconds',
      'Generate instant board summaries and action items for clients',
    ],
  },
  {
    id: 'engineers',
    label: 'Developers & Engineers',
    icon: <Code2 className="h-4 w-4" />,
    headline: 'Design architectures together with zero-conflict live sync',
    points: [
      'Type a prompt like "draw a URL shortener" to get editable shapes & connectors',
      'Request an AI system critique that leaves actionable comments on your design',
      'Keep working offline—your edits merge automatically when you reconnect',
    ],
  },
  {
    id: 'marketers',
    label: 'Marketers & Students',
    icon: <GraduationCap className="h-4 w-4" />,
    headline: 'Visual brainstorming, campaign planning & study maps made simple',
    points: [
      'Start fast with ready-made Retro, User Journey & Affinity templates',
      'Pin comments and @mention teammates right on any sticky note or card',
      '100% free forever with no paywalls or hidden limits',
    ],
  },
  {
    id: 'pm',
    label: 'Project Managers',
    icon: <Briefcase className="h-4 w-4" />,
    headline: 'Keep sprints, decisions, and follow-ups aligned in one place',
    points: [
      'Restore any previous board checkpoint with full Version History',
      'Track personal to-dos, notes, and scheduled reminders on your dashboard',
      'Control exactly who can edit, comment, or view with role-based Share Links',
    ],
  },
  {
    id: 'teams',
    label: 'Office & Teams Users',
    icon: <Users className="h-4 w-4" />,
    headline: 'Simple enough for anyone, powerful enough for the whole org',
    points: [
      'See live teammate cursors, names, and presence in real time',
      'Switch between Light and Dark mode anytime for comfortable viewing',
      'Guided Mindora Assistant helps new teammates get started in seconds',
    ],
  },
];

const ROLE_CARDS = [
  {
    role: 'Owner',
    badge: 'bg-[#5146C8]/15 text-[#5146C8]',
    who: 'Creator of the workspace or board',
    perms: 'Full control: edit canvas, manage members, create share links, restore snapshots, and delete boards.',
  },
  {
    role: 'Editor',
    badge: 'bg-[#249B70]/15 text-[#249B70]',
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
    badge: 'bg-[#E8E9FF] text-[#777A91]',
    who: 'Invited via Viewer share link',
    perms: 'Read-only live access. All editing and mutation actions are strictly blocked.',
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
  const [activeAudience, setActiveAudience] = useState<string>('ux');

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

  const selectedAudience = AUDIENCE_PROFILES.find((a) => a.id === activeAudience) ?? AUDIENCE_PROFILES[0];

  return (
    <div className="min-h-screen w-full bg-[#F4F5FF] text-[#17182D]">
      {/* Top Navigation (64px) */}
      <header className="sticky top-0 z-30 border-b border-[#E5E7F2] bg-[#F4F5FF]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between px-6 lg:px-10">
          <div className="flex items-center gap-6">
            <MindoraLogo size="md" />
            <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#777A91]">
              <a href="#audiences" className="transition hover:text-[#17182D]">Who It&apos;s For</a>
              <a href="#workflow" className="transition hover:text-[#17182D]">7-Step Flow</a>
              <a href="#capabilities" className="transition hover:text-[#17182D]">Why Mindora</a>
              <a href="#roles" className="transition hover:text-[#17182D]">Roles &amp; Access</a>
            </nav>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="rounded-[10px] border border-[#E5E7F2] p-2 text-[#17182D] transition hover:bg-[#E8E9FF]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => openAuth('login')}
              className="rounded-[10px] px-3.5 py-2 text-xs font-semibold text-[#17182D] transition hover:bg-[#E8E9FF]"
            >
              Sign in
            </button>
            <button
              onClick={() => openAuth('register')}
              className="mindora-btn-primary inline-flex items-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold"
            >
              Start Free Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden mx-auto w-full max-w-[1440px] px-6 pt-14 pb-16 lg:px-10">
        {/* Ambient atmospheric glow */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#5146C8]/15 blur-3xl animate-ambient" />
        <div className="pointer-events-none absolute top-16 right-0 h-72 w-72 rounded-full bg-[#8585F5]/15 blur-3xl animate-ambient" style={{ animationDelay: '3s' }} />

        <div className="relative grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7F2] bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-[#777A91] shadow-2xs backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[#249B70] animate-pulse" />
              Think. Visualize. Collaborate.
            </div>
            <h1 className="font-editorial mt-5 text-5xl leading-[1.04] tracking-tight text-[#17182D] sm:text-6xl">
              Ideas become <span className="text-[#5146C8]">better</span> together.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#777A91]">
              A creative workspace for teams to think, plan, research and collaborate—combining an
              infinite multiplayer whiteboard, AI facilitator, Card Sorting, Tree Testing, and
              personal task scheduling.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={() => openAuth('register')}
                className="mindora-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold shadow-sm"
              >
                Create Free Workspace
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => openAuth('login')}
                className="rounded-xl border border-[#E5E7F2] bg-white px-6 py-3.5 text-sm font-semibold text-[#17182D] transition hover:bg-[#E8E9FF]"
              >
                Sign in to Studio
              </button>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-3 text-xs font-medium text-[#777A91]">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1.5 border border-[#E5E7F2]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#249B70]" /> 10+ Live Editors
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1.5 border border-[#E5E7F2]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#249B70]" /> Offline Auto-Merge
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/90 px-3 py-1.5 border border-[#E5E7F2]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#249B70]" /> 100% Free Forever
              </span>
            </div>
          </div>

          {/* Interactive Animated Studio Preview */}
          <div className="lg:col-span-6 animate-fade-up">
            <div className="mindora-card relative overflow-hidden rounded-2xl p-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7F2] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#5146C8] animate-pulse" />
                  <span className="text-xs font-semibold">Mindora Live Studio</span>
                </div>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  {(['brainstorm', 'diagram', 'retro', 'research'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveWorkflow(tab)}
                      className={`rounded-lg px-2.5 py-1 capitalize transition ${
                        activeWorkflow === tab
                          ? 'bg-[#17182D] text-white'
                          : 'text-[#777A91] hover:bg-[#F4F5FF]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative mt-4 h-72 overflow-hidden rounded-xl border border-dashed border-[#E5E7F2] bg-[#F4F5FF] p-4">
                {activeWorkflow === 'brainstorm' && (
                  <div className="grid grid-cols-2 gap-3 pt-4 animate-pop-in">
                    <div className="rounded-xl bg-[#FEF08A] p-3 text-[#17182D] shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Instant Live Sync</div>
                      <div className="mt-1 text-[11px] text-[#777A91]">Zero-conflict team editing</div>
                    </div>
                    <div className="rounded-xl bg-[#BBF7D0] p-3 text-[#17182D] shadow-xs transition hover:-translate-y-0.5">
                      <div className="text-xs font-semibold">Offline Merge</div>
                      <div className="mt-1 text-[11px] text-[#777A91]">Keeps working without Wi-Fi</div>
                    </div>
                    <div className="col-span-2 rounded-xl border border-[#5146C8]/30 bg-white/95 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5146C8]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Theme: Team Collaboration
                      </div>
                      <p className="mt-1 text-[11px] text-[#777A91]">
                        Clustered sticky notes into a labelled frame—synced to everyone and undoable.
                      </p>
                    </div>
                  </div>
                )}

                {activeWorkflow === 'diagram' && (
                  <div className="flex h-full flex-col items-center justify-center gap-3 animate-pop-in">
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <div className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
                        User App
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#777A91]" />
                      <div className="rounded-lg border border-sky-400 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-950">
                        Smart Router
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#777A91]" />
                      <div className="rounded-full border border-emerald-500 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950">
                        Cloud Store
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-[#777A91]">
                      Generated from: &ldquo;draw the architecture of a URL shortener&rdquo;
                    </span>
                  </div>
                )}

                {activeWorkflow === 'retro' && (
                  <div className="grid grid-cols-3 gap-2.5 pt-2 text-[11px] animate-pop-in">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                      <div className="font-semibold text-emerald-900">Went Well</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#17182D] shadow-2xs">Smooth teamwork</div>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                      <div className="font-semibold text-amber-900">Improve</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#17182D] shadow-2xs">Faster onboarding</div>
                    </div>
                    <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5">
                      <div className="font-semibold text-sky-900">Actions</div>
                      <div className="mt-2 rounded bg-white p-2 text-[#17182D] shadow-2xs">@alex Ship guide</div>
                    </div>
                  </div>
                )}

                {activeWorkflow === 'research' && (
                  <div className="flex h-full flex-col justify-center gap-3 animate-pop-in">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
                        <div className="text-[11px] font-semibold text-[#5146C8]">Card Sorting</div>
                        <div className="mt-1 text-lg font-bold text-[#17182D]">86% Agreement</div>
                        <div className="text-[10px] text-[#777A91]">Open, Closed &amp; Hybrid modes</div>
                      </div>
                      <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
                        <div className="text-[11px] font-semibold text-[#249B70]">Tree Testing</div>
                        <div className="mt-1 text-lg font-bold text-[#17182D]">92% Findability</div>
                        <div className="text-[10px] text-[#777A91]">Directness &amp; path analytics</div>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E5E7F2] bg-white px-3 py-2 text-[11px] text-[#777A91]">
                      Share participant links with one click and export CSV or JSON reports.
                    </div>
                  </div>
                )}

                {/* Animated Live Cursors */}
                <div className="animate-cursor-a pointer-events-none absolute left-14 top-12 flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#5146C8] ring-2 ring-white" />
                  <span className="rounded-md bg-[#5146C8] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                    Maya
                  </span>
                </div>
                <div className="animate-cursor-b pointer-events-none absolute right-14 bottom-10 flex items-center gap-1">
                  <span className="h-3 w-3 rounded-full bg-[#249B70] ring-2 ring-white" />
                  <span className="rounded-md bg-[#249B70] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                    Liam
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Audience Selector */}
      <section id="audiences" className="border-t border-[#E5E7F2] bg-white py-14">
        <div className="mx-auto w-full max-w-[1440px] px-6 lg:px-10">
          <h2 className="font-editorial text-3xl text-[#17182D]">Built for every mind on your team</h2>
          <p className="mt-1 text-sm text-[#777A91]">
            Select your role to see how Mindora adapts to your daily workflow.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {AUDIENCE_PROFILES.map((aud) => (
              <button
                key={aud.id}
                onClick={() => setActiveAudience(aud.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  activeAudience === aud.id
                    ? 'border-[#5146C8] bg-[#5146C8] text-white shadow-sm'
                    : 'border-[#E5E7F2] bg-[#F4F5FF] text-[#17182D] hover:border-[#5146C8]/50'
                }`}
              >
                {aud.icon}
                {aud.label}
              </button>
            ))}
          </div>

          <div key={selectedAudience.id} className="mindora-card mt-6 rounded-2xl p-6 animate-pop-in">
            <h3 className="text-lg font-semibold text-[#17182D]">{selectedAudience.headline}</h3>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {selectedAudience.points.map((pt) => (
                <div key={pt} className="flex items-start gap-2.5 rounded-xl bg-[#F4F5FF] p-3.5 text-xs text-[#17182D]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#249B70]" />
                  <span className="leading-relaxed">{pt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7-Step Connected Product Flow */}
      <section id="workflow" className="border-t border-[#E5E7F2] bg-[#F4F5FF] py-14">
        <div className="mx-auto w-full max-w-[1440px] px-6 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-editorial text-3xl text-[#17182D]">
                One connected flow: Discover to Improve
              </h2>
              <p className="mt-1 text-sm text-[#777A91]">
                Every stage shares the same workspace, permissions, and live collaboration engine.
              </p>
            </div>
            <span className="rounded-full border border-[#E5E7F2] bg-white px-3 py-1 text-[11px] font-semibold text-[#777A91]">
              7-Stage UX &amp; Product Lifecycle
            </span>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {WORKFLOW_STEPS.map((item, idx) => (
              <div
                key={item.step}
                style={{ animationDelay: `${idx * 45}ms` }}
                className="mindora-card animate-fade-up rounded-2xl p-4"
              >
                <span className="font-mono-tech text-[11px] font-bold text-[#5146C8]">{item.step}</span>
                <h3 className="mt-1.5 text-sm font-semibold text-[#17182D]">{item.label}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#777A91]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="capabilities" className="border-t border-[#E5E7F2] bg-white py-14">
        <div className="mx-auto w-full max-w-[1440px] px-6 lg:px-10">
          <h2 className="font-editorial text-3xl text-[#17182D]">How Mindora is different</h2>
          <p className="mt-1 text-sm text-[#777A91]">
            Instead of juggling separate whiteboard, diagramming, and UX research tools, Mindora unites them—100% free.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: <Users className="h-4 w-4 text-[#5146C8]" />,
                title: 'Multiplayer Infinite Canvas',
                desc: '10+ concurrent editors draw, move, and resize sticky notes, shapes, connectors, and frames with per-user Undo/Redo.',
              },
              {
                icon: <WifiOff className="h-4 w-4 text-[#249B70]" />,
                title: 'Offline-First Auto-Merge',
                desc: 'Keep working even without internet. Your edits merge cleanly without conflicts the moment you reconnect.',
              },
              {
                icon: <Sparkles className="h-4 w-4 text-[#5146C8]" />,
                title: 'Undoable AI Facilitator',
                desc: 'Cluster sticky notes into labelled themes, turn text into editable diagrams, summarize boards, and critique designs.',
              },
              {
                icon: <Compass className="h-4 w-4 text-[#249B70]" />,
                title: 'Built-in UX Research Studio',
                desc: 'Run Open/Closed/Hybrid Card Sorting & Tree Testing with shareable participant links and instant analytics.',
              },
              {
                icon: <CalendarCheck className="h-4 w-4 text-[#5146C8]" />,
                title: 'Personal To-Do & Reminders',
                desc: 'Schedule follow-ups, keep private research notes, and receive automatic in-app reminders right on your dashboard.',
              },
              {
                icon: <MessageSquare className="h-4 w-4 text-[#249B70]" />,
                title: 'Threads, @Mentions & Export',
                desc: 'Pin comments to objects, notify teammates with @mentions, restore version history, and export PNG, SVG, or PDF.',
              },
            ].map((card) => (
              <div key={card.title} className="mindora-card rounded-2xl p-5">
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

      {/* Roles & Access Control Explained */}
      <section id="roles" className="border-t border-[#E5E7F2] bg-[#F4F5FF] py-14">
        <div className="mx-auto w-full max-w-7xl px-6 lg:px-10">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#249B70]" />
            <h2 className="font-editorial text-3xl text-[#17182D]">Who defines roles &amp; permissions?</h2>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-[#777A91]">
            When you create a workspace or board, you are automatically its <strong>Owner</strong>. You define who
            gets <strong>Editor</strong>, <strong>Commenter</strong>, or <strong>Viewer</strong> access by generating
            role-scoped Share Links inside the board.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_CARDS.map((item) => (
              <div key={item.role} className="mindora-card rounded-2xl p-5">
                <span className={`inline-block rounded-lg px-2.5 py-1 text-xs font-bold ${item.badge}`}>
                  {item.role}
                </span>
                <p className="mt-3 text-[11px] font-semibold text-[#17182D]">{item.who}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#777A91]">{item.perms}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Footer Strip */}
      <section className="border-t border-[#E5E7F2] bg-white py-10">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-6 lg:px-10">
          <div className="flex items-center gap-2.5 text-xs font-medium text-[#777A91]">
            <Layers className="h-4 w-4 text-[#5146C8]" />
            <span>Infinite Whiteboard · AI Facilitator · UX Research Studio · Personal Tasks &amp; Reminders</span>
          </div>
          <button
            onClick={() => openAuth('register')}
            className="mindora-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Launch Mindora Studio
            <ArrowRight className="h-3.5 w-3.5" />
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
            className="w-full max-w-sm rounded-2xl border border-[#E5E7F2] bg-white p-7 shadow-2xl animate-pop-in"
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
                ? 'Access your workspaces, boards, research studies, and tasks.'
                : 'Start collaborating in seconds. Password min 8 characters.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-[#17182D]">Full name</label>
                  <input
                    autoFocus
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 text-sm outline-none transition focus:border-[#5146C8] focus:bg-white focus:ring-2 focus:ring-[#5146C8]/15"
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
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 text-sm outline-none transition focus:border-[#5146C8] focus:bg-white focus:ring-2 focus:ring-[#5146C8]/15"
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
                    className="h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 pr-10 text-sm outline-none transition focus:border-[#5146C8] focus:bg-white focus:ring-2 focus:ring-[#5146C8]/15"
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
                className="mindora-btn-primary h-10 w-full rounded-xl text-sm font-semibold disabled:opacity-50"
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
        </div>
      )}
    </div>
  );
};
