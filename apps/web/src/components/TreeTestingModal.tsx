import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  FolderTree,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import type { BoardObject } from '@mirro/shared';
import {
  DEFAULT_LOAN_TASKS,
  DEFAULT_LOAN_TREE,
  findNodePath,
  TreeStructureEditor,
  TreeTaskBuilder,
  type TreeNode,
  type TreeTask,
} from './TreeTestingBuilder';

interface TreeTaskRun {
  taskId: string;
  prompt: string;
  expectedId: string;
  pickedId: string;
  pickedLabel: string;
  firstClickId: string;
  firstClickLabel: string;
  pathLabels: string[];
  success: boolean;
  direct: boolean;
  elapsedMs: number;
}

interface TreeTestingModalProps {
  onInsertResult: (obj: Partial<BoardObject> & { id: string }) => void;
  onClose: () => void;
}

export const TreeTestingModal: React.FC<TreeTestingModalProps> = ({
  onInsertResult,
  onClose,
}) => {
  const [tree, setTree] = useState<TreeNode>(() => structuredClone(DEFAULT_LOAN_TREE));
  const [tasks, setTasks] = useState<TreeTask[]>(() => structuredClone(DEFAULT_LOAN_TASKS));
  const [mode, setMode] = useState<'tree' | 'tasks' | 'testing' | 'results'>('tree');

  // Active participant test state
  const [taskIdx, setTaskIdx] = useState(0);
  const [path, setPath] = useState<TreeNode[]>([tree]);
  const [visitedIds, setVisitedIds] = useState<string[]>([tree.id]);
  const [firstClickId, setFirstClickId] = useState<string | null>(null);
  const [backtracks, setBacktracks] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [sessionRuns, setSessionRuns] = useState<TreeTaskRun[]>([]);

  const [allRuns, setAllRuns] = useState<TreeTaskRun[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mirro_tree_runs_v2') || '[]') as TreeTaskRun[];
    } catch {
      return [];
    }
  });

  const currentNode = path[path.length - 1] ?? tree;
  const activeTask = tasks[taskIdx] ?? tasks[0];

  const startTest = () => {
    setTaskIdx(0);
    setPath([tree]);
    setVisitedIds([tree.id]);
    setFirstClickId(null);
    setBacktracks(0);
    setSessionRuns([]);
    setStartTime(performance.now());
    setMode('testing');
  };

  const labelForId = (id: string): string => {
    const p = findNodePath(tree, id);
    return p ? p[p.length - 1] : id;
  };

  const commitSelection = (node: TreeNode) => {
    if (!activeTask) return;
    const duration = Math.round(performance.now() - startTime);
    const ok = node.id === activeTask.correctNodeId;
    const direct = ok && backtracks === 0;
    const fcId = firstClickId ?? node.id;
    const finalPathIds =
      visitedIds[visitedIds.length - 1] === node.id ? visitedIds : [...visitedIds, node.id];

    const run: TreeTaskRun = {
      taskId: activeTask.id,
      prompt: activeTask.prompt,
      expectedId: activeTask.correctNodeId,
      pickedId: node.id,
      pickedLabel: node.label,
      firstClickId: fcId,
      firstClickLabel: labelForId(fcId),
      pathLabels: finalPathIds.map(labelForId),
      success: ok,
      direct,
      elapsedMs: duration,
    };

    const nextSession = [...sessionRuns, run];
    setSessionRuns(nextSession);

    if (taskIdx + 1 < tasks.length) {
      setTaskIdx((i) => i + 1);
      setPath([tree]);
      setVisitedIds([tree.id]);
      setFirstClickId(null);
      setBacktracks(0);
      setStartTime(performance.now());
    } else {
      const updated = [...allRuns, ...nextSession];
      setAllRuns(updated);
      localStorage.setItem('mirro_tree_runs_v2', JSON.stringify(updated));
      setMode('results');
    }
  };

  const handleSelectChild = (child: TreeNode) => {
    if (!firstClickId) setFirstClickId(child.id);
    if (child.children && child.children.length > 0) {
      setPath((prev) => [...prev, child]);
      setVisitedIds((prev) => [...prev, child.id]);
    } else {
      commitSelection(child);
    }
  };

  const handleBacktrack = () => {
    if (path.length <= 1) return;
    const nextPath = path.slice(0, -1);
    setBacktracks((b) => b + 1);
    setPath(nextPath);
    setVisitedIds((prev) => [...prev, nextPath[nextPath.length - 1].id]);
  };

  const handleDrawTreeOnCanvas = () => {
    const rootId = crypto.randomUUID();
    const topBranches = tree.children ?? [];
    const totalW = Math.max(1, topBranches.length) * 210;
    onInsertResult({
      id: rootId,
      type: 'rect',
      x: 60 + totalW / 2 - 100,
      y: 60,
      w: 200,
      h: 68,
      text: tree.label,
      color: '#FEF3C7',
      strokeColor: '#D97706',
    });

    topBranches.forEach((branch, idx) => {
      const branchId = crypto.randomUUID();
      const bx = 60 + idx * 210;
      onInsertResult({
        id: branchId,
        type: 'rect',
        x: bx,
        y: 190,
        w: 185,
        h: 66,
        text: branch.label,
        color: '#DBEAFE',
        strokeColor: '#2563EB',
      });
      onInsertResult({
        id: crypto.randomUUID(),
        type: 'connector',
        x: 0,
        y: 0,
        w: 0,
        h: 0,
        fromId: rootId,
        toId: branchId,
        text: '',
      });
      (branch.children ?? []).forEach((leaf, lIdx) => {
        const leafId = crypto.randomUUID();
        onInsertResult({
          id: leafId,
          type: 'sticky',
          x: bx + 5,
          y: 300 + lIdx * 95,
          w: 175,
          h: 80,
          text: leaf.label,
          color: '#DCFCE7',
        });
        onInsertResult({
          id: crypto.randomUUID(),
          type: 'connector',
          x: 0,
          y: 0,
          w: 0,
          h: 0,
          fromId: branchId,
          toId: leafId,
          text: '',
        });
      });
    });
    onClose();
  };

  const runsToAnalyze = allRuns.length > 0 ? allRuns : sessionRuns;
  const totalCount = runsToAnalyze.length;
  const successPct = totalCount
    ? Math.round((runsToAnalyze.filter((r) => r.success).length / totalCount) * 100)
    : 0;
  const directPct = totalCount
    ? Math.round((runsToAnalyze.filter((r) => r.direct).length / totalCount) * 100)
    : 0;
  const avgSec = totalCount
    ? (runsToAnalyze.reduce((sum, r) => sum + r.elapsedMs, 0) / totalCount / 1000).toFixed(1)
    : '0.0';

  const handlePostToBoard = () => {
    const summary = `Treejack Report (${totalCount} task runs)\nTree: ${tree.label}\nSuccess Rate: ${successPct}% · Directness: ${directPct}%\nAvg Time: ${avgSec}s`;
    onInsertResult({
      id: crypto.randomUUID(),
      type: 'sticky',
      x: 140,
      y: 140,
      w: 300,
      h: 185,
      text: summary,
      color: successPct >= 70 ? '#BBF7D0' : '#FECDD3',
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E7F2] bg-white p-5 shadow-xl animate-pop-in">
        <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
          <div className="flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-[#5146C8]" />
            <h2 className="font-editorial text-xl text-[#17182D]">
              Tree Testing Studio (Treejack)
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Tree Testing Studio"
            className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Navigation */}
        {mode !== 'testing' && (
          <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode('tree')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                mode === 'tree' ? 'bg-white text-[#17182D] shadow-xs' : 'text-[#777A91]'
              }`}
            >
              1. Tree Structure
            </button>
            <button
              type="button"
              onClick={() => setMode('tasks')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                mode === 'tasks' ? 'bg-white text-[#17182D] shadow-xs' : 'text-[#777A91]'
              }`}
            >
              2. Tasks ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('results')}
              className={`rounded-lg py-1.5 font-semibold transition ${
                mode === 'results' ? 'bg-white text-[#17182D] shadow-xs' : 'text-[#777A91]'
              }`}
            >
              3. Results ({totalCount})
            </button>
          </div>
        )}

        {mode === 'tree' && (
          <div className="mt-4 space-y-4 text-xs">
            <TreeStructureEditor tree={tree} onChange={setTree} />
            <div className="flex flex-wrap gap-2 border-t border-[#E5E7F2] pt-3">
              <button
                type="button"
                onClick={handleDrawTreeOnCanvas}
                className="flex-1 rounded-xl border border-[#E5E7F2] py-2 font-semibold text-[#17182D] hover:bg-[#E8E9FF]"
              >
                Draw IA Tree on Canvas
              </button>
              <button
                type="button"
                onClick={() => setMode('tasks')}
                className="flex-1 rounded-xl bg-[#17182D] py-2 font-semibold text-white hover:opacity-90"
              >
                Next: Configure Tasks →
              </button>
              <button
                type="button"
                onClick={startTest}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#5146C8] py-2 font-semibold text-white hover:bg-[#4439B0]"
              >
                <Play className="h-3.5 w-3.5" />
                Run Participant Test
              </button>
            </div>
          </div>
        )}

        {mode === 'tasks' && (
          <div className="mt-4 space-y-4 text-xs">
            <TreeTaskBuilder tree={tree} tasks={tasks} onChange={setTasks} />
            <div className="flex gap-2 border-t border-[#E5E7F2] pt-3">
              <button
                type="button"
                onClick={() => setMode('tree')}
                className="rounded-xl border border-[#E5E7F2] px-4 py-2 font-semibold text-[#17182D] hover:bg-[#E8E9FF]"
              >
                ← Edit Tree
              </button>
              <button
                type="button"
                onClick={startTest}
                disabled={tasks.length === 0}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5146C8] py-2 font-semibold text-white hover:bg-[#4439B0] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Start Participant Test ({tasks.length} tasks)
              </button>
            </div>
          </div>
        )}

        {mode === 'testing' && activeTask && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[11px] font-bold text-[#5146C8]">
                TASK {taskIdx + 1} OF {tasks.length}
              </span>
              <button
                type="button"
                onClick={() => setMode('tree')}
                className="text-[11px] text-[#777A91] hover:underline"
              >
                Exit Test
              </button>
            </div>
            <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3.5">
              <div className="text-sm font-semibold text-[#17182D]">{activeTask.prompt}</div>
            </div>

            <div className="flex items-center justify-between">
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
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5146C8] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Back
                </button>
              )}
            </div>

            <div className="space-y-2">
              {(currentNode.children ?? []).map((child) => {
                const hasKids = Boolean(child.children && child.children.length > 0);
                return (
                  <div
                    key={child.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E7F2] bg-white px-3 py-2 transition hover:border-[#5146C8]"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectChild(child)}
                      className="flex flex-1 items-center justify-between text-left font-medium text-[#17182D]"
                    >
                      <span>{child.label}</span>
                      {hasKids && <ChevronRight className="h-3.5 w-3.5 text-[#777A91]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => commitSelection(child)}
                      className="shrink-0 rounded-lg bg-[#5146C8] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#4439B0]"
                    >
                      I&apos;d find it here
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'results' && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3 text-center">
                <div className="text-[11px] text-[#777A91]">Success Rate</div>
                <div className="mt-1 font-mono-tech text-base font-bold text-[#249B70]">
                  {successPct}%
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3 text-center">
                <div className="text-[11px] text-[#777A91]">Directness</div>
                <div className="mt-1 font-mono-tech text-base font-bold text-[#17182D]">
                  {directPct}%
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3 text-center">
                <div className="text-[11px] text-[#777A91]">Avg Time ({totalCount})</div>
                <div className="mt-1 font-mono-tech text-base font-bold text-[#17182D]">
                  {avgSec}s
                </div>
              </div>
            </div>

            {runsToAnalyze.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E7F2] p-4 text-center text-[#777A91]">
                No participant runs yet. Click &ldquo;Run Participant Test&rdquo; to collect data.
              </div>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {runsToAnalyze.slice(-8).reverse().map((r, idx) => (
                  <div key={idx} className="rounded-xl border border-[#E5E7F2] bg-white p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-[#17182D]">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            r.success ? 'text-[#249B70]' : 'text-rose-600'
                          }`}
                        />
                        {r.success ? (r.direct ? 'Direct Success' : 'Indirect Success') : 'Failure'} —{' '}
                        {r.pickedLabel}
                      </span>
                      <span className="font-mono-tech text-[11px] text-[#777A91]">
                        {(r.elapsedMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <div className="text-[11px] text-[#777A91]">
                      First click: <strong className="text-[#17182D]">{r.firstClickLabel}</strong> ·
                      Path: {r.pathLabels.join(' → ')}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7F2] pt-3">
              {allRuns.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAllRuns([]);
                    setSessionRuns([]);
                    localStorage.removeItem('mirro_tree_runs_v2');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Clear Runs
                </button>
              )}
              <div className="ml-auto flex gap-2">
                <button
                  type="button"
                  onClick={startTest}
                  className="rounded-xl border border-[#E5E7F2] px-3.5 py-2 font-medium text-[#17182D] hover:bg-[#F4F5FF]"
                >
                  Run Next Participant
                </button>
                <button
                  type="button"
                  onClick={handlePostToBoard}
                  className="rounded-xl bg-[#5146C8] px-4 py-2 font-semibold text-white hover:bg-[#4439B0]"
                >
                  Insert Report on Canvas
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
