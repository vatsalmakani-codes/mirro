import React, { useState } from 'react';
import { BarChart3, CheckCircle2, ChevronRight, FolderTree, Play, RotateCcw, X } from 'lucide-react';
import type { BoardObject } from '@mirro/shared';

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

interface TreeRun {
  task: string;
  success: boolean;
  direct: boolean;
  elapsedMs: number;
  pickedLabel: string;
}

const DEFAULT_TREE: TreeNode = {
  id: 'root',
  label: 'Loan Application',
  children: [
    {
      id: 'dashboard',
      label: 'Dashboard',
      children: [
        { id: 'overview', label: 'Account Overview' },
        { id: 'alerts', label: 'Notifications & Alerts' },
      ],
    },
    {
      id: 'my-loans',
      label: 'My Loans',
      children: [
        { id: 'active-loans', label: 'Active Loans' },
        { id: 'loan-status', label: 'Application Status' },
      ],
    },
    {
      id: 'payments',
      label: 'Payments',
      children: [
        { id: 'pay-now', label: 'Make a Payment' },
        { id: 'payment-history', label: 'Payment History & Receipts' },
      ],
    },
    {
      id: 'documents',
      label: 'Documents',
      children: [
        { id: 'kyc', label: 'ID & KYC Verification' },
        { id: 'statements', label: 'Tax & Loan Statements' },
      ],
    },
    {
      id: 'profile',
      label: 'Profile',
      children: [
        { id: 'security', label: 'Password & 2FA' },
        { id: 'bank-links', label: 'Linked Bank Accounts' },
      ],
    },
  ],
};

interface TreeTestingModalProps {
  onInsertResult: (obj: Partial<BoardObject> & { id: string }) => void;
  onClose: () => void;
}

export const TreeTestingModal: React.FC<TreeTestingModalProps> = ({
  onInsertResult,
  onClose,
}) => {
  const [taskPrompt, setTaskPrompt] = useState(
    'Where would you go to download your past loan payment receipts?'
  );
  const [correctNodeId, setCorrectNodeId] = useState('payment-history');
  const [mode, setMode] = useState<'setup' | 'testing' | 'results'>('setup');
  const [path, setPath] = useState<TreeNode[]>([DEFAULT_TREE]);
  const [backtracks, setBacktracks] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [pickedNode, setPickedNode] = useState<TreeNode | null>(null);
  const [runs, setRuns] = useState<TreeRun[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mirro_tree_runs') || '[]') as TreeRun[];
    } catch {
      return [];
    }
  });

  const currentNode = path[path.length - 1];

  const startTest = () => {
    setPath([DEFAULT_TREE]);
    setBacktracks(0);
    setPickedNode(null);
    setStartTime(performance.now());
    setMode('testing');
  };

  const handleSelectChild = (child: TreeNode) => {
    if (child.children && child.children.length > 0) {
      setPath((prev) => [...prev, child]);
    } else {
      const duration = Math.round(performance.now() - startTime);
      const ok = child.id === correctNodeId;
      const direct = ok && backtracks === 0;
      setElapsedMs(duration);
      setPickedNode(child);

      const nextRuns: TreeRun[] = [
        ...runs,
        { task: taskPrompt, success: ok, direct, elapsedMs: duration, pickedLabel: child.label },
      ];
      setRuns(nextRuns);
      localStorage.setItem('mirro_tree_runs', JSON.stringify(nextRuns));
      setMode('results');
    }
  };

  const handleBacktrack = () => {
    if (path.length <= 1) return;
    setBacktracks((b) => b + 1);
    setPath((prev) => prev.slice(0, -1));
  };

  const isSuccess = pickedNode?.id === correctNodeId;
  const isDirect = isSuccess && backtracks === 0;
  const rightPct = runs.length
    ? Math.round((runs.filter((r) => r.success).length / runs.length) * 100)
    : isSuccess
      ? 100
      : 0;
  const wrongPct = 100 - rightPct;
  const directPct = runs.length
    ? Math.round((runs.filter((r) => r.direct).length / runs.length) * 100)
    : isDirect
      ? 100
      : 0;

  const handleDrawTreeOnCanvas = () => {
    const rootId = crypto.randomUUID();
    onInsertResult({
      id: rootId,
      type: 'rect',
      x: 420,
      y: 60,
      w: 200,
      h: 70,
      text: DEFAULT_TREE.label,
      color: '#FEF3C7',
      strokeColor: '#D97706',
    });

    (DEFAULT_TREE.children ?? []).forEach((branch, idx) => {
      const branchId = crypto.randomUUID();
      const bx = 60 + idx * 210;
      onInsertResult({
        id: branchId,
        type: 'rect',
        x: bx,
        y: 200,
        w: 180,
        h: 68,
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
          y: 310 + lIdx * 95,
          w: 170,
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

  const handlePostToBoard = () => {
    const summary = `UX Tree Test Report (${runs.length} runs)\nTask: ${taskPrompt}\nRight: ${rightPct}% · Wrong: ${wrongPct}%\nDirectness: ${directPct}% · Last Time: ${(elapsedMs / 1000).toFixed(1)}s`;
    onInsertResult({
      id: crypto.randomUUID(),
      type: 'sticky',
      x: 140,
      y: 140,
      w: 290,
      h: 190,
      text: summary,
      color: rightPct >= 70 ? '#BBF7D0' : '#FECDD3',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
          <div className="flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-[#5146C8]" />
            <h2 className="font-editorial text-2xl text-[#17182D]">UX Tree Testing Studio</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'setup' && (
          <div className="mt-4 space-y-4 text-xs">
            <p className="text-[#777A91]">
              100% Free Optimal Workshop-style Tree Testing: measure participant Right % vs Wrong %,
              directness, and time-to-completion, or draw the full IA tree on your canvas.
            </p>
            <div>
              <label className="block font-semibold text-[#17182D]">Participant Task</label>
              <input
                autoFocus
                value={taskPrompt}
                onChange={(e) => setTaskPrompt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-xs outline-none focus:border-[#5146C8] focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#17182D]">Expected Target Node</label>
              <select
                value={correctNodeId}
                onChange={(e) => setCorrectNodeId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-xs outline-none"
              >
                <option value="payment-history">Payments → Payment History & Receipts</option>
                <option value="pay-now">Payments → Make a Payment</option>
                <option value="loan-status">My Loans → Application Status</option>
                <option value="kyc">Documents → ID & KYC Verification</option>
                <option value="security">Profile → Password & 2FA</option>
              </select>
            </div>
            {runs.length > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#17182D]">
                  <BarChart3 className="h-3.5 w-3.5 text-[#249B70]" />
                  {runs.length} recorded run(s): {rightPct}% Right · {wrongPct}% Wrong
                </span>
                <button
                  onClick={() => {
                    setRuns([]);
                    localStorage.removeItem('mirro_tree_runs');
                  }}
                  className="text-[11px] text-[#5146C8] hover:underline"
                >
                  Clear
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={handleDrawTreeOnCanvas}
                className="flex-1 rounded-xl border border-[#E5E7F2] py-2.5 font-semibold text-[#17182D] hover:bg-[#E8E9FF]"
              >
                Draw IA Tree on Canvas
              </button>
              <button
                onClick={startTest}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5146C8] py-2.5 font-semibold text-white hover:bg-[#4439B0]"
              >
                <Play className="h-3.5 w-3.5" />
                Start Participant Test
              </button>
            </div>
          </div>
        )}

        {mode === 'testing' && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3">
              <div className="font-semibold text-[#17182D]">Task:</div>
              <p className="mt-0.5 text-[#777A91]">{taskPrompt}</p>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-[#777A91]">
                {path.map((p, idx) => (
                  <React.Fragment key={p.id}>
                    {idx > 0 && <ChevronRight className="h-3 w-3" />}
                    <span className={idx === path.length - 1 ? 'font-semibold text-[#17182D]' : ''}>
                      {p.label}
                    </span>
                  </React.Fragment>
                ))}
              </div>
              {path.length > 1 && (
                <button
                  onClick={handleBacktrack}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5146C8] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Back
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {currentNode.children?.map((child) => (
                <button
                  key={child.id}
                  onClick={() => handleSelectChild(child)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E5E7F2] bg-white px-3.5 py-2.5 text-left font-medium text-[#17182D] transition hover:border-[#5146C8] hover:bg-[#F4F5FF]"
                >
                  <span>{child.label}</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#777A91]" />
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'results' && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3 text-center">
                <div className="text-[11px] text-[#777A91]">Right / Wrong</div>
                <div className="mt-1 font-mono-tech text-sm font-bold text-[#249B70]">
                  {rightPct}% / {wrongPct}%
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3 text-center">
                <div className="text-[11px] text-[#777A91]">Directness</div>
                <div className="mt-1 font-mono-tech text-sm font-bold text-[#17182D]">
                  {directPct}%
                </div>
              </div>
              <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3 text-center">
                <div className="text-[11px] text-[#777A91]">Time ({runs.length} runs)</div>
                <div className="mt-1 font-mono-tech text-sm font-bold text-[#17182D]">
                  {(elapsedMs / 1000).toFixed(1)}s
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
              <div className="flex items-center gap-1.5 font-semibold text-[#17182D]">
                <CheckCircle2
                  className={`h-4 w-4 ${isSuccess ? 'text-[#249B70]' : 'text-rose-600'}`}
                />
                This run: {isSuccess ? 'Correct' : 'Wrong'} — Picked "{pickedNode?.label}"
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={startTest}
                className="rounded-xl border border-[#E5E7F2] px-3.5 py-2 font-medium text-[#17182D] hover:bg-[#F4F5FF]"
              >
                Run Next Participant
              </button>
              <button
                onClick={handlePostToBoard}
                className="rounded-xl bg-[#5146C8] px-4 py-2 font-semibold text-white hover:bg-[#4439B0]"
              >
                Insert Report on Canvas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
