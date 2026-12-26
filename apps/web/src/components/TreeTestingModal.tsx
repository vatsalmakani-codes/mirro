import React, { useState } from 'react';
import { CheckCircle2, ChevronRight, FolderTree, Play, RotateCcw, X } from 'lucide-react';
import type { BoardObject } from '@mirro/shared';

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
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
      setElapsedMs(Math.round(performance.now() - startTime));
      setPickedNode(child);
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
  const confidenceScore = isSuccess ? (isDirect ? 100 : Math.max(60, 100 - backtracks * 15)) : 25;

  const handlePostToBoard = () => {
    const summary = `Tree Test Result\nTask: ${taskPrompt}\nOutcome: ${
      isSuccess ? 'SUCCESS' : 'FAILED'
    } (${isDirect ? 'Direct' : `${backtracks} backtracks`})\nTime: ${(elapsedMs / 1000).toFixed(
      1
    )}s · Confidence: ${confidenceScore}%\nPicked: ${pickedNode?.label ?? '-'}`;

    onInsertResult({
      id: crypto.randomUUID(),
      type: 'sticky',
      x: 140,
      y: 140,
      w: 280,
      h: 200,
      text: summary,
      color: isSuccess ? '#BBF7D0' : '#FECDD3',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#E2DFD7] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
          <div className="flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-[#D94E28]" />
            <h2 className="font-editorial text-2xl text-[#161618]">UX Tree Testing Studio</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-[#65635D] hover:bg-[#EFECE4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'setup' && (
          <div className="mt-4 space-y-4 text-xs">
            <p className="text-[#65635D]">
              Validate your Information Architecture (Optimal Workshop-style) for free—measure task
              success, directness, and time-to-completion.
            </p>
            <div>
              <label className="block font-semibold text-[#161618]">Participant Task</label>
              <input
                autoFocus
                value={taskPrompt}
                onChange={(e) => setTaskPrompt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 text-xs outline-none focus:border-[#D94E28] focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#161618]">Expected Target Node</label>
              <select
                value={correctNodeId}
                onChange={(e) => setCorrectNodeId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 text-xs outline-none"
              >
                <option value="payment-history">Payments → Payment History & Receipts</option>
                <option value="pay-now">Payments → Make a Payment</option>
                <option value="loan-status">My Loans → Application Status</option>
                <option value="kyc">Documents → ID & KYC Verification</option>
                <option value="security">Profile → Password & 2FA</option>
              </select>
            </div>
            <button
              onClick={startTest}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D94E28] py-2.5 font-semibold text-white hover:bg-[#BF411E]"
            >
              <Play className="h-3.5 w-3.5" />
              Start Participant Test
            </button>
          </div>
        )}

        {mode === 'testing' && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] p-3">
              <div className="font-semibold text-[#161618]">Task:</div>
              <p className="mt-0.5 text-[#65635D]">{taskPrompt}</p>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-[#65635D]">
                {path.map((p, idx) => (
                  <React.Fragment key={p.id}>
                    {idx > 0 && <ChevronRight className="h-3 w-3" />}
                    <span className={idx === path.length - 1 ? 'font-semibold text-[#161618]' : ''}>
                      {p.label}
                    </span>
                  </React.Fragment>
                ))}
              </div>
              {path.length > 1 && (
                <button
                  onClick={handleBacktrack}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D94E28] hover:underline"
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
                  className="flex w-full items-center justify-between rounded-xl border border-[#E2DFD7] bg-white px-3.5 py-2.5 text-left font-medium text-[#161618] transition hover:border-[#D94E28] hover:bg-[#F6F4EF]"
                >
                  <span>{child.label}</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#65635D]" />
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'results' && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] p-3 text-center">
                <div className="text-[11px] text-[#65635D]">Success</div>
                <div
                  className={`mt-1 text-base font-bold ${
                    isSuccess ? 'text-[#1F6E58]' : 'text-rose-600'
                  }`}
                >
                  {isSuccess ? '100%' : '0%'}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] p-3 text-center">
                <div className="text-[11px] text-[#65635D]">Directness</div>
                <div className="mt-1 text-base font-bold text-[#161618]">
                  {isDirect ? 'Direct' : `${backtracks} back`}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] p-3 text-center">
                <div className="text-[11px] text-[#65635D]">Time</div>
                <div className="mt-1 font-mono-tech text-base font-bold text-[#161618]">
                  {(elapsedMs / 1000).toFixed(1)}s
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2DFD7] bg-white p-3">
              <div className="flex items-center gap-1.5 font-semibold text-[#161618]">
                <CheckCircle2 className="h-4 w-4 text-[#1F6E58]" />
                Selected: {pickedNode?.label} (Confidence: {confidenceScore}%)
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={startTest}
                className="rounded-xl border border-[#E2DFD7] px-3.5 py-2 font-medium text-[#161618] hover:bg-[#F6F4EF]"
              >
                Re-test
              </button>
              <button
                onClick={handlePostToBoard}
                className="rounded-xl bg-[#D94E28] px-4 py-2 font-semibold text-white hover:bg-[#BF411E]"
              >
                Insert Result on Canvas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
