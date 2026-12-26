import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FolderTree,
  Layers,
  Plus,
  RotateCcw,
  Send,
} from 'lucide-react';
import { apiFetch } from '../api';
import { MindoraLogo } from './MindoraLogo';
import { MindoraSelect } from './ui';

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

interface ParticipantStudy {
  id: string;
  type: 'card_sorting' | 'tree_testing';
  mode: 'open' | 'closed' | 'hybrid' | 'tree';
  title: string;
  description: string;
  instructions: string;
  config: {
    cards: Array<{ id: string; label: string }>;
    categories: string[];
    tree: TreeNode | null;
    tasks: Array<{ id: string; prompt: string }>;
  };
}

interface TreeTaskResult {
  taskId: string;
  prompt: string;
  pickedNodeId: string;
  pickedLabel: string;
  firstClickNodeId: string;
  path: string[];
  backtracks: number;
  elapsedMs: number;
}

export const ParticipantRunner: React.FC<{ shareToken: string }> = ({ shareToken }) => {
  const [study, setStudy] = useState<ParticipantStudy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [participantName, setParticipantName] = useState('');
  const [started, setStarted] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Card sorting state
  const [categories, setCategories] = useState<string[]>([]);
  const [newCat, setNewCat] = useState('');
  const [placements, setPlacements] = useState<Record<string, string>>({});

  // Tree testing state
  const [taskIndex, setTaskIndex] = useState(0);
  const [path, setPath] = useState<TreeNode[]>([]);
  const [visitedIds, setVisitedIds] = useState<string[]>([]);
  const [firstClickNodeId, setFirstClickNodeId] = useState<string | null>(null);
  const [backtracks, setBacktracks] = useState(0);
  const [taskStart, setTaskStart] = useState(0);
  const [taskResults, setTaskResults] = useState<TreeTaskResult[]>([]);

  useEffect(() => {
    apiFetch<{ study: ParticipantStudy }>(`/api/research/participate/${shareToken}`)
      .then((res) => {
        setStudy(res.study);
        setCategories(res.study.config.categories ?? []);
        if (res.study.config.tree) {
          setPath([res.study.config.tree]);
          setVisitedIds([res.study.config.tree.id]);
        }
      })
      .catch((err) => setError((err as Error).message));
  }, [shareToken]);

  const handleStartStudy = (e: React.FormEvent) => {
    e.preventDefault();
    setStarted(true);
    setTaskStart(performance.now());
  };

  const handleSubmitCardSort = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/research/participate/${shareToken}/submit`, {
        method: 'POST',
        body: JSON.stringify({ participantName, answers: { placements } }),
      });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectTreeNode = (node: TreeNode) => {
    if (!firstClickNodeId) setFirstClickNodeId(node.id);
    if (node.children && node.children.length > 0) {
      setPath((prev) => [...prev, node]);
      setVisitedIds((prev) => [...prev, node.id]);
    } else {
      commitTreeSelection(node);
    }
  };

  const commitTreeSelection = (node: TreeNode) => {
    if (!study) return;
    const currentTask = study.config.tasks[taskIndex];
    const finalPath =
      visitedIds[visitedIds.length - 1] === node.id ? visitedIds : [...visitedIds, node.id];

    const nextResults: TreeTaskResult[] = [
      ...taskResults,
      {
        taskId: currentTask.id,
        prompt: currentTask.prompt,
        pickedNodeId: node.id,
        pickedLabel: node.label,
        firstClickNodeId: firstClickNodeId ?? node.id,
        path: finalPath,
        backtracks,
        elapsedMs: Math.round(performance.now() - taskStart),
      },
    ];
    setTaskResults(nextResults);

    if (taskIndex + 1 < study.config.tasks.length) {
      setTaskIndex((i) => i + 1);
      if (study.config.tree) {
        setPath([study.config.tree]);
        setVisitedIds([study.config.tree.id]);
      }
      setFirstClickNodeId(null);
      setBacktracks(0);
      setTaskStart(performance.now());
    } else {
      setReviewing(true);
    }
  };

  const handleSubmitTreeTest = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/research/participate/${shareToken}/submit`, {
        method: 'POST',
        body: JSON.stringify({ participantName, answers: { taskResults } }),
      });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetakeTask = (idx: number) => {
    if (!study?.config.tree) return;
    setTaskResults((prev) => prev.slice(0, idx));
    setTaskIndex(idx);
    setPath([study.config.tree]);
    setVisitedIds([study.config.tree.id]);
    setFirstClickNodeId(null);
    setBacktracks(0);
    setReviewing(false);
    setTaskStart(performance.now());
  };

  const handleBacktrack = () => {
    if (path.length <= 1) return;
    const nextPath = path.slice(0, -1);
    setBacktracks((b) => b + 1);
    setPath(nextPath);
    setVisitedIds((prev) => [...prev, nextPath[nextPath.length - 1].id]);
  };

  if (error) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F4F5FF] p-6">
        <div className="max-w-md rounded-2xl border border-[#E5E7F2] bg-white p-8 text-center text-sm text-rose-600 shadow-sm">
          {error}
        </div>
      </div>
    );
  }

  if (!study) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F4F5FF] text-sm text-[#777A91]">
        Loading research session...
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#F4F5FF] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7F2] bg-white p-8 text-center shadow-md animate-pop-in">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#249B70]" />
          <h1 className="font-editorial mt-4 text-3xl text-[#17182D]">Thank you!</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#777A91]">
            Your responses for <strong>{study.title}</strong> have been recorded successfully. You
            can now close this window.
          </p>
        </div>
      </div>
    );
  }

  const totalTasks = study.config.tasks.length;
  const sortedCount = Object.values(placements).filter(Boolean).length;
  const totalCards = study.config.cards.length;
  const progressPct =
    study.type === 'tree_testing'
      ? reviewing
        ? 100
        : Math.round(((taskIndex + 1) / Math.max(1, totalTasks)) * 100)
      : Math.round((sortedCount / Math.max(1, totalCards)) * 100);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F4F5FF] text-[#17182D]">
      {/* Full-Screen Top Progress Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#E5E7F2] bg-white/95 px-6 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <MindoraLogo size="sm" />
          <span className="h-4 w-px bg-[#E5E7F2]" />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[#17182D]">{study.title}</div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#777A91]">
              {study.type === 'tree_testing' ? (
                <>
                  <FolderTree className="h-3 w-3 text-[#249B70]" />
                  <span>Tree Testing Session</span>
                </>
              ) : (
                <>
                  <Layers className="h-3 w-3 text-[#5146C8]" />
                  <span>Card Sorting ({study.mode})</span>
                </>
              )}
            </div>
          </div>
        </div>

        {started && (
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono-tech text-[11px] font-semibold text-[#5146C8]">
              {study.type === 'tree_testing'
                ? reviewing
                  ? 'REVIEW & SUBMIT'
                  : `TASK ${taskIndex + 1} / ${totalTasks}`
                : `${sortedCount} / ${totalCards} SORTED`}
            </span>
            <div className="hidden sm:block h-2 w-36 overflow-hidden rounded-full bg-[#E8E9FF]">
              <div
                className="h-full bg-[#5146C8] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </header>

      {/* Main Full-Screen Workspace */}
      <main className="flex flex-1 flex-col items-center justify-center p-4 sm:p-6">
        {!started ? (
          <form
            onSubmit={handleStartStudy}
            className="w-full max-w-xl rounded-2xl border border-[#E5E7F2] bg-white p-6 sm:p-8 shadow-sm space-y-5 animate-pop-in"
          >
            <div>
              <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[#E8E9FF] px-3 py-1 text-[10px] font-bold uppercase text-[#5146C8]">
                {study.type === 'tree_testing' ? 'UX Navigation Study' : 'UX Categorization Study'}
              </span>
              <h1 className="font-editorial mt-3 text-2xl sm:text-3xl text-[#17182D]">
                {study.title}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[#777A91]">
                {study.instructions ||
                  'Complete each task below based on where you would expect to find the information.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-4 text-xs text-[#777A91]">
              {study.type === 'tree_testing' ? (
                <span>
                  You will complete <strong>{totalTasks}</strong> short navigation{' '}
                  {totalTasks === 1 ? 'task' : 'tasks'}. Click through the menu structure and choose{' '}
                  <strong>&ldquo;I&apos;d find it here&rdquo;</strong> when you reach the right spot.
                </span>
              ) : (
                <span>
                  Sort <strong>{totalCards}</strong> cards into the categories that make the most
                  sense to you.
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17182D]">
                Your Name (optional)
              </label>
              <input
                autoFocus
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                placeholder="e.g., Alex"
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 text-xs outline-none focus:border-[#5146C8] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5146C8] py-3 text-xs font-semibold text-white transition hover:bg-[#4439B0]"
            >
              Begin Study
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : study.type === 'card_sorting' ? (
          <div className="w-full max-w-6xl flex-1 space-y-4">
            {(study.mode === 'open' || study.mode === 'hybrid') && (
              <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E5E7F2] bg-white p-4">
                <input
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  placeholder="Create a new category..."
                  className="flex-1 min-w-[200px] rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-xs outline-none focus:border-[#5146C8]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCat.trim() || categories.includes(newCat.trim())) return;
                    setCategories((prev) => [...prev, newCat.trim()]);
                    setNewCat('');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#17182D] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Category
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-2 rounded-2xl border border-[#E5E7F2] bg-white p-4">
                <div className="text-xs font-semibold text-[#17182D]">
                  Cards to Sort ({totalCards - sortedCount} remaining)
                </div>
                {study.config.cards.map((card) => (
                  <div
                    key={card.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', card.id)}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/60 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-[#17182D]">{card.label}</span>
                    <MindoraSelect
                      size="sm"
                      align="right"
                      ariaLabel={`Category for ${card.label}`}
                      value={placements[card.id] ?? ''}
                      onChange={(val) =>
                        setPlacements((prev) => ({ ...prev, [card.id]: val }))
                      }
                      options={[
                        { value: '', label: 'Select category...' },
                        ...categories.map((cat) => ({ value: cat, label: cat })),
                      ]}
                      className="w-44"
                    />
                  </div>
                ))}
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 gap-3 sm:grid-cols-2 content-start">
                {categories.map((cat) => (
                  <div
                    key={cat}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const cardId = e.dataTransfer.getData('text/plain');
                      if (cardId) setPlacements((prev) => ({ ...prev, [cardId]: cat }));
                    }}
                    className="min-h-32 rounded-2xl border border-dashed border-[#E5E7F2] bg-white p-4 text-xs"
                  >
                    <div className="font-semibold text-[#17182D]">{cat}</div>
                    <div className="mt-2 space-y-1.5">
                      {study.config.cards
                        .filter((c) => placements[c.id] === cat)
                        .map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg bg-[#F4F5FF] px-2.5 py-1.5 text-[11px] font-medium text-[#17182D]"
                          >
                            {c.label}
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => void handleSubmitCardSort()}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5146C8] px-6 py-3 text-xs font-semibold text-white hover:bg-[#4439B0] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Submitting...' : 'Submit Card Sort'}
              </button>
            </div>
          </div>
        ) : reviewing ? (
          <div className="w-full max-w-2xl rounded-2xl border border-[#E5E7F2] bg-white p-6 sm:p-8 shadow-sm space-y-5 animate-pop-in">
            <div>
              <span className="font-mono-tech text-[11px] font-bold uppercase text-[#249B70]">
                All {totalTasks} Tasks Completed
              </span>
              <h2 className="font-editorial mt-1 text-2xl text-[#17182D]">
                Review &amp; Submit Your Answers
              </h2>
              <p className="mt-1 text-xs text-[#777A91]">
                Confirm your selections below or click Change to revisit any task before submitting.
              </p>
            </div>

            <div className="space-y-2.5">
              {taskResults.map((res, idx) => (
                <div
                  key={res.taskId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/60 p-3.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-mono-tech text-[10px] font-bold text-[#5146C8]">
                      TASK {idx + 1}
                    </div>
                    <div className="font-medium text-[#17182D]">{res.prompt}</div>
                    <div className="mt-1 text-[11px] text-[#777A91]">
                      Selected: <strong className="text-[#249B70]">{res.pickedLabel}</strong> ·{' '}
                      {(res.elapsedMs / 1000).toFixed(1)}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRetakeTask(idx)}
                    className="rounded-lg border border-[#E5E7F2] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#17182D] hover:bg-[#E8E9FF]"
                  >
                    Change
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitTreeTest()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5146C8] py-3 text-xs font-semibold text-white transition hover:bg-[#4439B0] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Submitting Responses...' : 'Submit All Responses'}
            </button>
          </div>
        ) : (
          <div className="w-full max-w-2xl rounded-2xl border border-[#E5E7F2] bg-white p-6 sm:p-8 shadow-sm space-y-5 text-xs">
            <div className="rounded-xl border border-[#5146C8]/25 bg-[#F4F5FF] p-4">
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[#5146C8]">
                Task {taskIndex + 1} of {totalTasks}
              </div>
              <div className="mt-1 text-base font-semibold text-[#17182D]">
                {study.config.tasks[taskIndex]?.prompt}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-[#777A91]">
                {path.map((p, idx) => (
                  <React.Fragment key={`${p.id}-${idx}`}>
                    {idx > 0 && <ChevronRight className="h-3 w-3" />}
                    <span className={idx === path.length - 1 ? 'font-semibold text-[#17182D]' : ''}>
                      {p.label}
                    </span>
                  </React.Fragment>
                ))}
              </div>
              {path.length > 1 && (
                <button
                  type="button"
                  onClick={handleBacktrack}
                  className="inline-flex items-center gap-1 font-semibold text-[#5146C8] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Back
                </button>
              )}
            </div>

            <div className="space-y-2">
              {path[path.length - 1]?.children?.map((child) => {
                const hasKids = Boolean(child.children && child.children.length > 0);
                return (
                  <div
                    key={child.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/60 px-4 py-3 transition hover:border-[#5146C8]"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectTreeNode(child)}
                      className="flex flex-1 items-center justify-between text-left text-sm font-medium text-[#17182D]"
                    >
                      <span>{child.label}</span>
                      {hasKids && <ChevronRight className="h-4 w-4 text-[#777A91]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => commitTreeSelection(child)}
                      className="shrink-0 rounded-lg bg-[#5146C8] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#4439B0]"
                    >
                      I&apos;d find it here
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
