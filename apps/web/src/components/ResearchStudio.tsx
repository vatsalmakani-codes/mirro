import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  FolderTree,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { ConfirmDialog } from './MindoraDialog';
import { SearchInput } from './ui';

export interface ResearchStudySummary {
  id: string;
  type: 'card_sorting' | 'tree_testing';
  mode: 'open' | 'closed' | 'hybrid' | 'tree';
  title: string;
  description: string;
  share_token: string;
  status: string;
  response_count: number;
  created_at: string;
}

interface AnalyticsPayload {
  study: ResearchStudySummary;
  totalResponses: number;
  methodology: string;
  cardAgreement?: Array<{
    cardId: string;
    label: string;
    topCategory: string;
    agreementPct: number;
  }>;
  similarityPairs?: Array<{
    cardA: string;
    cardB: string;
    agreementPct: number;
  }>;
  taskMetrics?: Array<{
    taskId: string;
    prompt: string;
    validAttempts: number;
    successRate: number;
    failureRate: number;
    directSuccessRate: number;
    indirectSuccessRate: number;
    avgTimeMs: number;
    commonPaths: Array<{ path: string; count: number }>;
  }>;
}

interface ResearchStudioProps {
  workspaceId: string | null;
  onNotify: (title: string, subtitle?: string) => void;
}

const DEFAULT_CARDS_TEXT = 'My Loans\nPayment History\nID & KYC Verification\nLinked Bank Accounts\nMake a Payment\nPassword & 2FA';
const DEFAULT_CATS_TEXT = 'Payments\nLoans\nAccount & Security';

export const ResearchStudio: React.FC<ResearchStudioProps> = ({ workspaceId, onNotify }) => {
  const [studies, setStudies] = useState<ResearchStudySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [studyType, setStudyType] = useState<'card_sorting' | 'tree_testing'>('card_sorting');
  const [mode, setMode] = useState<'open' | 'closed' | 'hybrid'>('hybrid');
  const [title, setTitle] = useState('FinTech Navigation Study');
  const [instructions, setInstructions] = useState('Organize each item where you expect to find it.');
  const [cardsText, setCardsText] = useState(DEFAULT_CARDS_TEXT);
  const [catsText, setCatsText] = useState(DEFAULT_CATS_TEXT);
  const [taskPrompt, setTaskPrompt] = useState(
    'Where would you go to download past loan payment receipts?'
  );
  const [correctNodeId, setCorrectNodeId] = useState('payment-history');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [studySearch, setStudySearch] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const loadStudies = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ studies: ResearchStudySummary[] }>('/api/research/studies');
      setStudies(res.studies);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStudies();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const config =
      studyType === 'card_sorting'
        ? {
            cards: cardsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((label, idx) => ({ id: `card-${idx + 1}`, label })),
            categories: catsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean),
          }
        : {
            tree: {
              id: 'root',
              label: 'Loan Application',
              children: [
                {
                  id: 'payments',
                  label: 'Payments',
                  children: [
                    { id: 'pay-now', label: 'Make a Payment' },
                    { id: 'payment-history', label: 'Payment History & Receipts' },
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
                  id: 'documents',
                  label: 'Documents',
                  children: [{ id: 'kyc', label: 'ID & KYC Verification' }],
                },
                {
                  id: 'profile',
                  label: 'Profile',
                  children: [{ id: 'security', label: 'Password & 2FA' }],
                },
              ],
            },
            tasks: [{ id: 'task-1', prompt: taskPrompt, correctNodeId }],
          };

    const res = await apiFetch<{ study: ResearchStudySummary }>('/api/research/studies', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: workspaceId ?? undefined,
        type: studyType,
        mode: studyType === 'tree_testing' ? 'tree' : mode,
        title,
        instructions,
        config,
      }),
    });
    setStudies((prev) => [res.study, ...prev]);
    setShowCreate(false);
    onNotify('Research study created', 'Share the participant link to start collecting responses.');
  };

  const handleCopyLink = async (study: ResearchStudySummary) => {
    const url = `${window.location.origin}/?study=${study.share_token}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(study.id);
    onNotify('Participant link copied', url);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleViewAnalytics = async (studyId: string) => {
    const res = await apiFetch<AnalyticsPayload>(`/api/research/studies/${studyId}/analytics`);
    setAnalytics(res);
  };

  const handleExport = async (studyId: string, format: 'csv' | 'json') => {
    const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
    const token = getToken();
    const res = await fetch(`${apiUrl}/api/research/studies/${studyId}/export?format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mirro-study-${studyId}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    await apiFetch(`/api/research/studies/${deleteTargetId}`, { method: 'DELETE' });
    setStudies((prev) => prev.filter((s) => s.id !== deleteTargetId));
    if (analytics?.study.id === deleteTargetId) setAnalytics(null);
    setDeleteTargetId(null);
    onNotify('Study deleted', 'The research study and its responses were removed.');
  };

  const filteredStudies = studies.filter((s) =>
    s.title.toLowerCase().includes(studySearch.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl text-[#17182D]">UX Research Studio</h2>
          <p className="text-xs text-[#777A91]">
            Run participant-based Card Sorting &amp; Tree Testing studies with transparent analytics
            and CSV/JSON exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={studySearch}
            onChange={setStudySearch}
            placeholder="Search studies..."
            ariaLabel="Search research studies"
            className="w-48"
          />
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#5146C8] px-4 text-xs font-semibold text-white transition hover:bg-[#4439B0]"
          >
            <Plus className="h-4 w-4" />
            New Research Study
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-[#E5E7F2] bg-white" />
          ))}
        </div>
      ) : studies.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7F2] bg-white p-8 text-center">
          <h3 className="font-editorial text-2xl text-[#17182D]">No research studies yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#777A91]">
            Create a Card Sorting or Tree Testing study to collect real participant navigation data.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#5146C8] px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Create First Study
          </button>
        </div>
      ) : filteredStudies.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7F2] bg-white p-8 text-center">
          <h3 className="text-sm font-semibold text-[#17182D]">No matching research studies</h3>
          <p className="mt-1 text-xs text-[#777A91]">
            We couldn&apos;t find any study matching &ldquo;{studySearch}&rdquo;.
          </p>
          <button
            onClick={() => setStudySearch('')}
            className="mt-3 rounded-xl border border-[#E5E7F2] px-3.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredStudies.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-[#E5E7F2] bg-white p-5 transition hover:border-[#5146C8]/50 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {s.type === 'card_sorting' ? (
                    <Layers className="h-4 w-4 text-[#5146C8]" />
                  ) : (
                    <FolderTree className="h-4 w-4 text-[#249B70]" />
                  )}
                  <span className="font-semibold text-[#17182D]">{s.title}</span>
                </div>
                <span className="font-mono-tech rounded-md bg-[#E8E9FF] px-2 py-0.5 text-[10px] uppercase text-[#777A91]">
                  {s.type === 'card_sorting' ? `${s.mode} sort` : 'tree test'}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-[#777A91]">
                <span className="font-mono-tech">{s.response_count} participant response(s)</span>
                <span>{new Date(s.created_at).toLocaleDateString()}</span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E5E7F2] pt-3 text-xs">
                <button
                  onClick={() => void handleCopyLink(s)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7F2] px-2.5 py-1.5 font-medium text-[#17182D] hover:bg-[#E8E9FF]"
                >
                  {copiedId === s.id ? <Check className="h-3.5 w-3.5 text-[#249B70]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === s.id ? 'Copied' : 'Participant Link'}
                </button>
                <button
                  onClick={() => void handleViewAnalytics(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#17182D] px-2.5 py-1.5 font-medium text-white hover:opacity-90"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics
                </button>
                <button
                  onClick={() => void handleExport(s.id, 'csv')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7F2] px-2.5 py-1.5 font-medium text-[#17182D] hover:bg-[#E8E9FF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  onClick={() => setDeleteTargetId(s.id)}
                  title="Delete study"
                  className="ml-auto rounded-lg p-1.5 text-[#777A91] hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Analytics Drawer/Card */}
      {analytics && (
        <div className="rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-sm animate-fade-up">
          <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
            <div>
              <h3 className="font-editorial text-2xl text-[#17182D]">
                {analytics.study.title} — Analytics
              </h3>
              <p className="text-xs text-[#777A91]">
                Sample size: <span className="font-mono-tech font-semibold">{analytics.totalResponses}</span>{' '}
                valid responses · {analytics.methodology}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => void handleExport(analytics.study.id, 'json')}
                className="rounded-lg border border-[#E5E7F2] px-2.5 py-1.5 text-xs font-medium hover:bg-[#E8E9FF]"
              >
                Export JSON
              </button>
              <button
                onClick={() => setAnalytics(null)}
                className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {analytics.cardAgreement && (
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#777A91]">
                  Card Category Agreement
                </h4>
                {analytics.cardAgreement.map((item) => (
                  <div key={item.cardId} className="rounded-xl border border-[#E5E7F2] p-3 text-xs">
                    <div className="flex items-center justify-between font-medium">
                      <span>{item.label}</span>
                      <span className="font-mono-tech text-[#249B70]">
                        {item.topCategory} ({item.agreementPct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E8E9FF]">
                      <div
                        className="h-full bg-[#249B70] transition-all"
                        style={{ width: `${item.agreementPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#777A91]">
                  Top Co-Occurrence Pairs (Similarity)
                </h4>
                {analytics.similarityPairs?.length === 0 ? (
                  <p className="text-xs text-[#777A91]">Collect responses to see card similarity.</p>
                ) : (
                  analytics.similarityPairs?.map((p, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-[#E5E7F2] px-3 py-2 text-xs"
                    >
                      <span>
                        {p.cardA} + {p.cardB}
                      </span>
                      <span className="font-mono-tech font-semibold text-[#5146C8]">
                        {p.agreementPct}%
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {analytics.taskMetrics && (
            <div className="mt-4 space-y-3">
              {analytics.taskMetrics.map((t) => (
                <div key={t.taskId} className="rounded-xl border border-[#E5E7F2] p-4 text-xs">
                  <div className="font-semibold text-[#17182D]">{t.prompt}</div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg bg-[#F4F5FF] p-2.5">
                      <div className="text-[11px] text-[#777A91]">Task Success</div>
                      <div className="font-mono-tech text-base font-bold text-[#249B70]">
                        {t.successRate}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F4F5FF] p-2.5">
                      <div className="text-[11px] text-[#777A91]">Direct Success</div>
                      <div className="font-mono-tech text-base font-bold text-[#17182D]">
                        {t.directSuccessRate}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F4F5FF] p-2.5">
                      <div className="text-[11px] text-[#777A91]">Failure Rate</div>
                      <div className="font-mono-tech text-base font-bold text-rose-600">
                        {t.failureRate}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F4F5FF] p-2.5">
                      <div className="text-[11px] text-[#777A91]">Avg Time</div>
                      <div className="font-mono-tech text-base font-bold text-[#17182D]">
                        {(t.avgTimeMs / 1000).toFixed(1)}s
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create Study Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-xl animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl text-[#17182D]">New UX Research Study</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStudyType('card_sorting')}
                  className={`rounded-xl border p-3 text-left ${
                    studyType === 'card_sorting'
                      ? 'border-[#5146C8] bg-[#5146C8]/5'
                      : 'border-[#E5E7F2]'
                  }`}
                >
                  <div className="font-semibold">Card Sorting</div>
                  <div className="text-[11px] text-[#777A91]">Open / Closed / Hybrid</div>
                </button>
                <button
                  type="button"
                  onClick={() => setStudyType('tree_testing')}
                  className={`rounded-xl border p-3 text-left ${
                    studyType === 'tree_testing'
                      ? 'border-[#5146C8] bg-[#5146C8]/5'
                      : 'border-[#E5E7F2]'
                  }`}
                >
                  <div className="font-semibold">Tree Testing</div>
                  <div className="text-[11px] text-[#777A91]">Navigation findability</div>
                </button>
              </div>

              <div>
                <label className="block font-semibold">Study title</label>
                <input
                  autoFocus
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none focus:border-[#5146C8]"
                />
              </div>

              {studyType === 'card_sorting' ? (
                <>
                  <div>
                    <label className="block font-semibold">Sorting mode</label>
                    <select
                      value={mode}
                      onChange={(e) => setMode(e.target.value as 'open' | 'closed' | 'hybrid')}
                      className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2"
                    >
                      <option value="open">Open (Participants create categories)</option>
                      <option value="closed">Closed (Predefined categories)</option>
                      <option value="hybrid">Hybrid (Predefined + create own)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold">Cards (1 per line)</label>
                      <textarea
                        rows={4}
                        value={cardsText}
                        onChange={(e) => setCardsText(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-2"
                      />
                    </div>
                    {mode !== 'open' && (
                      <div>
                        <label className="block font-semibold">Categories (1 per line)</label>
                        <textarea
                          rows={4}
                          value={catsText}
                          onChange={(e) => setCatsText(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-2"
                        />
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold">Participant task prompt</label>
                    <input
                      required
                      value={taskPrompt}
                      onChange={(e) => setTaskPrompt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold">Expected destination</label>
                    <select
                      value={correctNodeId}
                      onChange={(e) => setCorrectNodeId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2"
                    >
                      <option value="payment-history">Payments → Payment History &amp; Receipts</option>
                      <option value="pay-now">Payments → Make a Payment</option>
                      <option value="loan-status">My Loans → Application Status</option>
                      <option value="kyc">Documents → ID &amp; KYC Verification</option>
                      <option value="security">Profile → Password &amp; 2FA</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-[#777A91] hover:bg-[#E8E9FF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#5146C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4439B0]"
              >
                Create Study
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete research study?"
        description="Are you sure you want to delete this research study and all collected participant responses? This action cannot be undone."
        confirmLabel="Delete study"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
