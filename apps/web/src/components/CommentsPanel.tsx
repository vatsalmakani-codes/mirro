import React, { useState } from 'react';
import { CheckCircle2, MessageSquare, Send, X } from 'lucide-react';
import type { BoardRole } from '@mirro/shared';
import { canComment } from '@mirro/shared';

export interface BoardComment {
  id: string;
  object_id: string | null;
  parent_id: string | null;
  author_name: string;
  author_email: string;
  body: string;
  resolved: boolean;
  created_at: string;
}

interface CommentsPanelProps {
  comments: BoardComment[];
  role: BoardRole;
  selectedObjectId: string | null;
  onAddComment: (body: string, objectId: string | null) => Promise<void>;
  onToggleResolve: (commentId: string, resolved: boolean) => Promise<void>;
  onClose: () => void;
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  comments,
  role,
  selectedObjectId,
  onAddComment,
  onToggleResolve,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [filterSelected, setFilterSelected] = useState(false);

  const visible = filterSelected && selectedObjectId
    ? comments.filter((c) => c.object_id === selectedObjectId)
    : comments;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(draft.trim(), selectedObjectId);
      setDraft('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="studio-panel absolute right-3 top-28 sm:top-16 bottom-20 z-30 flex w-[calc(100vw-1.5rem)] sm:w-80 flex-col rounded-2xl p-4">
      <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#5146C8]" />
          <h3 className="text-sm font-semibold text-[#17182D]">Comments</h3>
          <span className="font-mono-tech rounded-full bg-[#E8E9FF] px-2 py-0.5 text-[11px] text-[#777A91]">
            {visible.length}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {selectedObjectId && (
        <label className="mt-2.5 flex items-center gap-2 text-xs text-[#777A91]">
          <input
            type="checkbox"
            checked={filterSelected}
            onChange={(e) => setFilterSelected(e.target.checked)}
            className="accent-[#5146C8]"
          />
          Only comments on selected object
        </label>
      )}

      <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
        {visible.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#E5E7F2] p-4 text-center text-xs text-[#777A91]">
            No comments yet. Use <span className="font-mono-tech">@name</span> to mention a teammate.
          </div>
        )}
        {visible.map((c) => (
          <div
            key={c.id}
            className={`rounded-xl border p-3 text-xs transition ${
              c.resolved
                ? 'border-[#E5E7F2]/60 bg-[#F4F5FF]/70 opacity-65'
                : 'border-[#E5E7F2] bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#17182D]">{c.author_name}</span>
              <button
                onClick={() => void onToggleResolve(c.id, !c.resolved)}
                title={c.resolved ? 'Reopen thread' : 'Resolve thread'}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] ${
                  c.resolved
                    ? 'text-[#249B70] bg-[#249B70]/10'
                    : 'text-[#777A91] hover:bg-[#E8E9FF]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {c.resolved ? 'Resolved' : 'Resolve'}
              </button>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[#17182D]">
              {c.body}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#777A91]">
              <span>{new Date(c.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              {c.object_id && <span className="font-mono-tech">Pinned to object</span>}
            </div>
          </div>
        ))}
      </div>

      {canComment(role) ? (
        <form onSubmit={handleSubmit} className="mt-3 border-t border-[#E5E7F2] pt-3">
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                selectedObjectId
                  ? 'Comment on selected object (@name)...'
                  : 'Add board comment (@name to mention)...'
              }
              className="flex-1 resize-none rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-xs text-[#17182D] outline-none focus:border-[#5146C8] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!draft.trim() || submitting}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5146C8] text-white transition hover:bg-[#4439B0] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-3 border-t border-[#E5E7F2] pt-2.5 text-center text-[11px] text-[#777A91]">
          Viewers cannot post comments.
        </p>
      )}
    </aside>
  );
};
