import React, { useState } from 'react';
import { Layers, ListChecks, Network, ShieldAlert, Sparkles, X } from 'lucide-react';
import type { BoardObject, BoardRole } from '@mirro/shared';
import { canComment, canEdit } from '@mirro/shared';
import { apiFetch } from '../api';
import { clusterStickiesLocally, generateLocalDiagram, summarizeBoardLocally } from '../utils/localAi';

interface AiJobStatus {
  id: string;
  type: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  result?: {
    summary?: string;
    actionItems?: string[];
    clustersCount?: number;
    nodeCount?: number;
    critiques?: Array<{ comment: string }>;
  };
  error?: string;
}

interface AiFacilitatorPanelProps {
  boardId: string;
  role: BoardRole;
  selectedIds: string[];
  objects?: BoardObject[];
  onUpsertObject?: (obj: Partial<BoardObject> & { id: string }) => void;
  onCritiqueComplete: () => void;
  onClose: () => void;
}

export const AiFacilitatorPanel: React.FC<AiFacilitatorPanelProps> = ({
  boardId,
  role,
  selectedIds,
  objects = [],
  onUpsertObject,
  onCritiqueComplete,
  onClose,
}) => {
  const [diagramPrompt, setDiagramPrompt] = useState('Draw the architecture of a URL shortener');
  const [job, setJob] = useState<AiJobStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runJob = async (type: 'cluster' | 'diagram' | 'summary' | 'critique') => {
    setError(null);
    try {
      const res = await apiFetch<{ jobId: string; status: 'queued'; progress: number }>(
        `/api/boards/${boardId}/ai/jobs`,
        {
          method: 'POST',
          body: JSON.stringify({
            type,
            selectedIds,
            prompt: type === 'diagram' ? diagramPrompt : undefined,
          }),
        }
      );

      setJob({ id: res.jobId, type, status: 'queued', progress: 0 });

      const poll = async () => {
        const statusRes = await apiFetch<{ job: AiJobStatus }>(
          `/api/boards/${boardId}/ai/jobs/${res.jobId}`
        );
        setJob(statusRes.job);
        if (statusRes.job.status === 'queued' || statusRes.job.status === 'running') {
          window.setTimeout(() => void poll(), 500);
        } else if (statusRes.job.status === 'completed' && type === 'critique') {
          onCritiqueComplete();
        }
      };
      window.setTimeout(() => void poll(), 400);
    } catch (err) {
      if (type === 'cluster' && onUpsertObject && objects.length > 0) {
        const { patches, clustersCount } = clusterStickiesLocally(objects, selectedIds);
        if (patches.length > 0) {
          patches.forEach((p) => onUpsertObject(p));
          setJob({
            id: 'local-cluster',
            type: 'cluster',
            status: 'completed',
            progress: 100,
            result: {
              clustersCount,
              summary: `Offline local clustering organized stickies into ${clustersCount} theme(s).`,
            },
          });
          return;
        }
      }
      if (type === 'summary') {
        const res = summarizeBoardLocally(objects);
        setJob({
          id: 'local-summary',
          type: 'summary',
          status: 'completed',
          progress: 100,
          result: res,
        });
        return;
      }
      if (type === 'diagram' && onUpsertObject) {
        const nodes = generateLocalDiagram(diagramPrompt);
        nodes.forEach((n) => onUpsertObject(n));
        setJob({
          id: 'local-diagram',
          type: 'diagram',
          status: 'completed',
          progress: 100,
          result: { nodeCount: nodes.length, summary: 'Generated offline diagram template on canvas.' },
        });
        return;
      }
      setError((err as Error).message);
    }
  };

  const busy = job?.status === 'queued' || job?.status === 'running';

  return (
    <aside className="studio-panel absolute right-3 top-28 sm:top-16 bottom-20 z-30 flex w-[calc(100vw-1.5rem)] sm:w-84 flex-col rounded-2xl p-4">
      <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#5146C8]" />
          <h3 className="text-sm font-semibold text-[#17182D]">AI Facilitator</h3>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1 text-xs">
        {/* Cluster Stickies */}
        <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
          <div className="flex items-center gap-2 font-semibold text-[#17182D]">
            <Layers className="h-3.5 w-3.5 text-[#5146C8]" />
            Cluster Sticky Notes
          </div>
          <p className="mt-1 text-[11px] text-[#777A91]">
            {selectedIds.length > 0
              ? `Organize ${selectedIds.length} selected items into labelled theme frames.`
              : 'Organize all sticky notes on the board into labelled theme frames.'}
          </p>
          <button
            disabled={busy || !canEdit(role)}
            onClick={() => void runJob('cluster')}
            className="mt-2.5 w-full rounded-lg bg-[#17182D] py-1.5 font-medium text-white hover:opacity-90 disabled:opacity-40"
          >
            Cluster into Themes
          </button>
        </div>

        {/* Text to Diagram */}
        <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
          <div className="flex items-center gap-2 font-semibold text-[#17182D]">
            <Network className="h-3.5 w-3.5 text-[#5146C8]" />
            Text to Diagram
          </div>
          <textarea
            rows={2}
            value={diagramPrompt}
            onChange={(e) => setDiagramPrompt(e.target.value)}
            className="mt-2 w-full resize-none rounded-lg border border-[#E5E7F2] bg-[#F4F5FF] p-2 text-xs outline-none focus:border-[#5146C8] focus:bg-white"
          />
          <button
            disabled={busy || !canEdit(role) || !diagramPrompt.trim()}
            onClick={() => void runJob('diagram')}
            className="mt-2 w-full rounded-lg bg-[#5146C8] py-1.5 font-semibold text-white hover:bg-[#4439B0] disabled:opacity-40"
          >
            Generate Editable Diagram
          </button>
        </div>

        {/* Board Summary */}
        <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
          <div className="flex items-center gap-2 font-semibold text-[#17182D]">
            <ListChecks className="h-3.5 w-3.5 text-[#249B70]" />
            Summarize Board
          </div>
          <p className="mt-1 text-[11px] text-[#777A91]">
            Extract key takeaways and action items as an undoable board note.
          </p>
          <button
            disabled={busy || !canEdit(role)}
            onClick={() => void runJob('summary')}
            className="mt-2.5 w-full rounded-lg border border-[#E5E7F2] bg-[#F4F5FF] py-1.5 font-medium text-[#17182D] hover:bg-[#E8E9FF] disabled:opacity-40"
          >
            Summarize & Extract Actions
          </button>
        </div>

        {/* Bonus: Critique System Design */}
        <div className="rounded-xl border border-[#E5E7F2] bg-white p-3">
          <div className="flex items-center gap-2 font-semibold text-[#17182D]">
            <ShieldAlert className="h-3.5 w-3.5 text-[#5146C8]" />
            Critique System Design
          </div>
          <p className="mt-1 text-[11px] text-[#777A91]">
            Review architecture nodes for bottlenecks and post critique comments.
          </p>
          <button
            disabled={busy || !canComment(role)}
            onClick={() => void runJob('critique')}
            className="mt-2.5 w-full rounded-lg border border-[#E5E7F2] bg-[#F4F5FF] py-1.5 font-medium text-[#17182D] hover:bg-[#E8E9FF] disabled:opacity-40"
          >
            Leave Architecture Critique
          </button>
        </div>

        {/* Progress & Result */}
        {job && (
          <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-3">
            <div className="flex items-center justify-between font-medium text-[#17182D]">
              <span className="capitalize">{job.type} · {job.status}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono-tech">{job.progress}%</span>
                {busy && (
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/boards/${boardId}/ai/jobs/${job.id}/cancel`, {
                        method: 'POST',
                      }).catch(() => {});
                      setJob((prev) =>
                        prev ? { ...prev, status: 'failed', error: 'Cancelled by user' } : null
                      );
                    }}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7F2]">
              <div
                className="h-full bg-[#5146C8] transition-all duration-300"
                style={{ width: `${job.progress}%` }}
              />
            </div>
            {job.status === 'completed' && job.result?.summary && (
              <div className="mt-2.5 space-y-1 text-[11px] text-[#17182D]">
                <p className="font-semibold">Summary</p>
                <p className="text-[#777A91]">{job.result.summary}</p>
              </div>
            )}
            {job.status === 'failed' && (
              <p className="mt-2 text-[11px] text-rose-700">{job.error || 'Job failed'}</p>
            )}
          </div>
        )}

        {error && <p className="rounded-lg bg-rose-50 p-2 text-[11px] text-rose-700">{error}</p>}
      </div>
    </aside>
  );
};
