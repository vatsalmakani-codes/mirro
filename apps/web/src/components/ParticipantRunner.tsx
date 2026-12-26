import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Plus, RotateCcw } from 'lucide-react';
import { apiFetch } from '../api';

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

export const ParticipantRunner: React.FC<{ shareToken: string }> = ({ shareToken }) => {
  const [study, setStudy] = useState<ParticipantStudy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [participantName, setParticipantName] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // Card sorting state
  const [categories, setCategories] = useState<string[]>([]);
  const [newCat, setNewCat] = useState('');
  const [placements, setPlacements] = useState<Record<string, string>>({});

  // Tree testing state
  const [taskIndex, setTaskIndex] = useState(0);
  const [path, setPath] = useState<TreeNode[]>([]);
  const [backtracks, setBacktracks] = useState(0);
  const [taskStart, setTaskStart] = useState(0);
  const [taskResults, setTaskResults] = useState<
    Array<{
      taskId: string;
      pickedNodeId: string;
      path: string[];
      backtracks: number;
      elapsedMs: number;
    }>
  >([]);

  useEffect(() => {
    apiFetch<{ study: ParticipantStudy }>(`/api/research/participate/${shareToken}`)
      .then((res) => {
        setStudy(res.study);
        setCategories(res.study.config.categories ?? []);
        if (res.study.config.tree) {
          setPath([res.study.config.tree]);
          setTaskStart(performance.now());
        }
      })
      .catch((err) => setError((err as Error).message));
  }, [shareToken]);

  const handleSubmitCardSort = async () => {
    await apiFetch(`/api/research/participate/${shareToken}/submit`, {
      method: 'POST',
      body: JSON.stringify({ participantName, answers: { placements } }),
    });
    setSubmitted(true);
  };

  const handleSelectTreeNode = async (node: TreeNode) => {
    if (!study) return;
    if (node.children && node.children.length > 0) {
      setPath((prev) => [...prev, node]);
      return;
    }

    const currentTask = study.config.tasks[taskIndex];
    const nextResults = [
      ...taskResults,
      {
        taskId: currentTask.id,
        pickedNodeId: node.id,
        path: [...path.map((p) => p.id), node.id],
        backtracks,
        elapsedMs: Math.round(performance.now() - taskStart),
      },
    ];
    setTaskResults(nextResults);

    if (taskIndex + 1 < study.config.tasks.length) {
      setTaskIndex((i) => i + 1);
      if (study.config.tree) setPath([study.config.tree]);
      setBacktracks(0);
      setTaskStart(performance.now());
    } else {
      await apiFetch(`/api/research/participate/${shareToken}/submit`, {
        method: 'POST',
        body: JSON.stringify({ participantName, answers: { taskResults: nextResults } }),
      });
      setSubmitted(true);
    }
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-rose-600">
          {error}
        </div>
      </div>
    );
  }

  if (!study) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#475569]">
        Loading research session...
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm animate-fade-up">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#0D9488]" />
          <h1 className="font-editorial mt-3 text-3xl text-[#0F172A]">Thank you!</h1>
          <p className="mt-2 text-xs text-[#475569]">
            Your response has been recorded for <strong>{study.title}</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="font-editorial text-xl text-[#4F46E5]">Mindora Research</div>
          <h1 className="mt-1 text-xl font-semibold text-[#0F172A]">{study.title}</h1>
          <p className="mt-1 text-xs text-[#475569]">
            {study.instructions || 'Complete the task below. Your responses help improve navigation.'}
          </p>
          <div className="mt-4">
            <label className="block text-[11px] font-medium text-[#475569]">
              Your name (optional)
            </label>
            <input
              autoFocus
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="Participant name"
              className="mt-1 w-full max-w-xs rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs outline-none focus:border-[#4F46E5]"
            />
          </div>
        </header>

        {study.type === 'card_sorting' ? (
          <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
            {(study.mode === 'open' || study.mode === 'hybrid') && (
              <div className="flex gap-2">
                <input
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  placeholder="Create a new category..."
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCat.trim() || categories.includes(newCat.trim())) return;
                    setCategories((prev) => [...prev, newCat.trim()]);
                    setNewCat('');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Category
                </button>
              </div>
            )}

            <div className="space-y-2">
              {study.config.cards.map((card) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', card.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-3 text-xs"
                >
                  <span className="font-semibold text-[#0F172A]">{card.label}</span>
                  <select
                    aria-label={`Category for ${card.label}`}
                    value={placements[card.id] ?? ''}
                    onChange={(e) =>
                      setPlacements((prev) => ({ ...prev, [card.id]: e.target.value }))
                    }
                    className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Select category...</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {categories.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {categories.map((cat) => (
                  <div
                    key={cat}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      const cardId = e.dataTransfer.getData('text/plain');
                      if (cardId) setPlacements((prev) => ({ ...prev, [cardId]: cat }));
                    }}
                    className="min-h-24 rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="font-semibold text-[#0F172A]">{cat}</div>
                    <div className="mt-2 space-y-1">
                      {study.config.cards
                        .filter((c) => placements[c.id] === cat)
                        .map((c) => (
                          <div key={c.id} className="rounded bg-white px-2 py-1 text-[11px]">
                            {c.label}
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => void handleSubmitCardSort()}
              className="w-full rounded-xl bg-[#4F46E5] py-2.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
            >
              Submit Card Sort
            </button>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 text-xs">
            <div className="font-mono-tech text-[11px] text-[#4F46E5]">
              TASK {taskIndex + 1} OF {study.config.tasks.length}
            </div>
            <div className="text-sm font-semibold text-[#0F172A]">
              {study.config.tasks[taskIndex]?.prompt}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-[#475569]">
                {path.map((p, idx) => (
                  <React.Fragment key={p.id}>
                    {idx > 0 && <ChevronRight className="h-3 w-3" />}
                    <span>{p.label}</span>
                  </React.Fragment>
                ))}
              </div>
              {path.length > 1 && (
                <button
                  onClick={() => {
                    setBacktracks((b) => b + 1);
                    setPath((prev) => prev.slice(0, -1));
                  }}
                  className="inline-flex items-center gap-1 text-[#4F46E5] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Back
                </button>
              )}
            </div>

            <div className="space-y-2">
              {path[path.length - 1]?.children?.map((child) => (
                <button
                  key={child.id}
                  onClick={() => void handleSelectTreeNode(child)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-3 text-left font-medium hover:border-[#4F46E5]"
                >
                  <span>{child.label}</span>
                  <ChevronRight className="h-4 w-4 text-[#475569]" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
