import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Edit3,
  FolderTree,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, getToken } from '../api';
import { ConfirmDialog } from './MindoraDialog';
import { CardSkeletonGrid, MindoraSelect, SearchInput } from './ui';
import type { TemplateId } from '../utils/templates';
import {
  DEFAULT_LOAN_TASKS,
  DEFAULT_LOAN_TREE,
  TreeStructureEditor,
  TreeTaskBuilder,
  type TreeNode,
  type TreeTask,
} from './TreeTestingBuilder';

export interface ResearchStudySummary {
  id: string;
  type: 'card_sorting' | 'tree_testing';
  mode: 'open' | 'closed' | 'hybrid' | 'tree';
  title: string;
  description: string;
  instructions?: string;
  config?: {
    cards?: Array<{ id: string; label: string }>;
    categories?: string[];
    tree?: TreeNode;
    tasks?: TreeTask[];
  };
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
    expectedLabel?: string;
    validAttempts: number;
    successRate: number;
    failureRate: number;
    directSuccessRate: number;
    indirectSuccessRate: number;
    avgTimeMs: number;
    firstClickDistribution?: Array<{ nodeId: string; label: string; count: number; pct: number }>;
    commonPaths: Array<{ path: string; count: number }>;
  }>;
}

interface ResearchStudioProps {
  workspaceId: string | null;
  onNotify: (title: string, subtitle?: string) => void;
  onLaunchTemplate?: (templateId: TemplateId, title: string) => void;
}

const DEFAULT_CARDS_TEXT = 'My Loans\nPayment History\nID & KYC Verification\nLinked Bank Accounts\nMake a Payment\nPassword & 2FA';
const DEFAULT_CATS_TEXT = 'Payments\nLoans\nAccount & Security';

export const ResearchStudio: React.FC<ResearchStudioProps> = ({
  workspaceId,
  onNotify,
  onLaunchTemplate,
}) => {
  const [studies, setStudies] = useState<ResearchStudySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingStudyId, setEditingStudyId] = useState<string | null>(null);
  const [studyType, setStudyType] = useState<'card_sorting' | 'tree_testing'>('tree_testing');
  const [mode, setMode] = useState<'open' | 'closed' | 'hybrid'>('hybrid');
  const [title, setTitle] = useState('Loan App Navigation Tree Test');
  const [instructions, setInstructions] = useState(
    'Read each task and click through the menu to where you expect to find the answer.'
  );
  const [cardsText, setCardsText] = useState(DEFAULT_CARDS_TEXT);
  const [catsText, setCatsText] = useState(DEFAULT_CATS_TEXT);
  const [treeData, setTreeData] = useState<TreeNode>(() => structuredClone(DEFAULT_LOAN_TREE));
  const [treeTasks, setTreeTasks] = useState<TreeTask[]>(() => structuredClone(DEFAULT_LOAN_TASKS));
  const [builderTab, setBuilderTab] = useState<'tree' | 'tasks'>('tree');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [studySearch, setStudySearch] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const openNewStudyModal = (type: 'card_sorting' | 'tree_testing' = 'tree_testing') => {
    setEditingStudyId(null);
    setStudyType(type);
    setTitle(type === 'tree_testing' ? 'Loan App Navigation Tree Test' : 'FinTech Navigation Card Sort');
    setInstructions(
      type === 'tree_testing'
        ? 'Read each task and click through the menu to where you expect to find the answer.'
        : 'Organize each item where you expect to find it.'
    );
    setTreeData(structuredClone(DEFAULT_LOAN_TREE));
    setTreeTasks(structuredClone(DEFAULT_LOAN_TASKS));
    setBuilderTab('tree');
    setShowCreate(true);
  };

  const openEditStudyModal = (s: ResearchStudySummary) => {
    setEditingStudyId(s.id);
    setStudyType(s.type);
    setMode(s.mode === 'tree' ? 'hybrid' : s.mode);
    setTitle(s.title);
    setInstructions(s.instructions ?? '');
    if (s.type === 'tree_testing') {
      setTreeData(s.config?.tree ? structuredClone(s.config.tree) : structuredClone(DEFAULT_LOAN_TREE));
      setTreeTasks(s.config?.tasks?.length ? structuredClone(s.config.tasks) : structuredClone(DEFAULT_LOAN_TASKS));
      setBuilderTab('tree');
    } else {
      setCardsText((s.config?.cards ?? []).map((c) => c.label).join('\n') || DEFAULT_CARDS_TEXT);
      setCatsText((s.config?.categories ?? []).join('\n') || DEFAULT_CATS_TEXT);
    }
    setShowCreate(true);
  };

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

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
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
            tree: treeData,
            tasks: treeTasks,
          };

    if (editingStudyId) {
      const res = await apiFetch<{ study: ResearchStudySummary }>(
        `/api/research/studies/${editingStudyId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ title, instructions, config }),
        }
      );
      setStudies((prev) => prev.map((s) => (s.id === editingStudyId ? res.study : s)));
      setShowCreate(false);
      onNotify('Study updated', 'Your updated tree structure and tasks are live.');
      return;
    }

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-2xl sm:text-3xl text-[#17182D]">UX Research Studio</h2>
          <p className="text-xs text-[#777A91]">
            Optimal Workshop-style Card Sorting &amp; Tree Testing with tree editor, task builder, and analytics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={studySearch}
            onChange={setStudySearch}
            placeholder="Search studies..."
            ariaLabel="Search research studies"
            className="w-44"
          />
          <button
            onClick={() => openNewStudyModal('tree_testing')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#5146C8] px-3.5 text-xs font-semibold text-white transition hover:bg-[#4439B0]"
          >
            <Plus className="h-4 w-4" />
            New Tree Test
          </button>
          <button
            onClick={() => openNewStudyModal('card_sorting')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5E7F2] bg-white px-3.5 text-xs font-semibold text-[#17182D] transition hover:bg-[#E8E9FF]"
          >
            <Layers className="h-3.5 w-3.5 text-[#5146C8]" />
            New Card Sort
          </button>
        </div>
      </div>

      {/* 6-Step Modern Connected UX Research Pipeline */}
      <div className="relative rounded-2xl border border-[#E5E7F2] bg-white p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#777A91]">
            End-to-End UX &amp; Whiteboard Workflow
          </span>
          <span className="text-[11px] text-[#777A91]">Click any stage to launch</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              num: '01',
              label: 'Card Sorting',
              sub: 'Group info',
              accent: 'bg-[#5146C8] text-white',
              onClick: () => openNewStudyModal('card_sorting'),
            },
            {
              num: '02',
              label: 'Info Architecture',
              sub: 'Build tree',
              accent: 'bg-[#5146C8]/15 text-[#5146C8]',
              onClick: () => {
                openNewStudyModal('tree_testing');
                setBuilderTab('tree');
              },
            },
            {
              num: '03',
              label: 'Tree Testing',
              sub: 'Validate nav',
              accent: 'bg-[#249B70] text-white',
              onClick: () => {
                openNewStudyModal('tree_testing');
                setBuilderTab('tasks');
              },
            },
            {
              num: '04',
              label: 'Wireframing',
              sub: 'Screen layout',
              accent: 'bg-[#5146C8]/15 text-[#5146C8]',
              onClick: () => onLaunchTemplate?.('wireframe', '04 · Wireframing Kit'),
            },
            {
              num: '05',
              label: 'Prototyping',
              sub: 'Interactive',
              accent: 'bg-[#5146C8]/15 text-[#5146C8]',
              onClick: () => onLaunchTemplate?.('prototype', '05 · Interactive Prototype Flow'),
            },
            {
              num: '06',
              label: 'Usability Test',
              sub: 'Verify UX',
              accent: 'bg-[#249B70]/15 text-[#249B70]',
              onClick: () => onLaunchTemplate?.('usability-test', '06 · Usability Test Board'),
            },
          ].map((step) => (
            <button
              key={step.num}
              type="button"
              onClick={step.onClick}
              className="group relative flex flex-col justify-between rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/50 p-2.5 text-left text-xs transition hover:-translate-y-0.5 hover:border-[#5146C8] hover:bg-white hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono-tech inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-bold ${step.accent}`}
                >
                  {step.num}
                </span>
                <span className="text-[10px] font-medium text-[#777A91] group-hover:text-[#5146C8]">
                  Launch →
                </span>
              </div>
              <div className="mt-2 font-semibold text-[#17182D] group-hover:text-[#5146C8] truncate">
                {step.label}
              </div>
              <div className="text-[10px] text-[#777A91] truncate">{step.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <CardSkeletonGrid count={3} />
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
                  onClick={() => openEditStudyModal(s)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7F2] px-2.5 py-1.5 font-medium text-[#17182D] hover:bg-[#E8E9FF]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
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
              {analytics.taskMetrics.map((t, idx) => (
                <div key={t.taskId} className="rounded-xl border border-[#E5E7F2] p-4 text-xs space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-tech text-[10px] font-bold uppercase text-[#5146C8]">
                        Task {idx + 1} · {t.validAttempts} attempt(s)
                      </span>
                      <div className="mt-0.5 font-semibold text-[#17182D]">{t.prompt}</div>
                      {t.expectedLabel && (
                        <div className="mt-0.5 text-[11px] text-[#777A91]">
                          Expected answer: <span className="font-semibold text-[#249B70]">{t.expectedLabel}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Treejack stacked success/failure bar */}
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8E9FF] flex">
                    <div
                      className="h-full bg-[#249B70]"
                      style={{ width: `${t.directSuccessRate}%` }}
                      title={`Direct Success: ${t.directSuccessRate}%`}
                    />
                    <div
                      className="h-full bg-[#54C49A]"
                      style={{ width: `${t.indirectSuccessRate}%` }}
                      title={`Indirect Success: ${t.indirectSuccessRate}%`}
                    />
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${t.failureRate}%` }}
                      title={`Failure: ${t.failureRate}%`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-lg bg-[#F4F5FF] p-2.5">
                      <div className="text-[11px] text-[#777A91]">Success Rate</div>
                      <div className="font-mono-tech text-base font-bold text-[#249B70]">
                        {t.successRate}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F4F5FF] p-2.5">
                      <div className="text-[11px] text-[#777A91]">Directness</div>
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

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-[#E5E7F2] p-2.5">
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#777A91]">
                        First Click Breakdown
                      </div>
                      {!t.firstClickDistribution || t.firstClickDistribution.length === 0 ? (
                        <div className="text-[11px] text-[#777A91]">No responses yet.</div>
                      ) : (
                        <div className="space-y-1">
                          {t.firstClickDistribution.map((fc) => (
                            <div key={fc.nodeId} className="flex items-center justify-between text-[11px]">
                              <span className="truncate text-[#17182D]">{fc.label}</span>
                              <span className="font-mono-tech font-semibold text-[#5146C8]">
                                {fc.pct}% ({fc.count})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="rounded-lg border border-[#E5E7F2] p-2.5">
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#777A91]">
                        Path Analysis (Top Routes)
                      </div>
                      {t.commonPaths.length === 0 ? (
                        <div className="text-[11px] text-[#777A91]">No paths recorded yet.</div>
                      ) : (
                        <div className="space-y-1">
                          {t.commonPaths.map((p, pIdx) => (
                            <div key={pIdx} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate text-[#17182D]" title={p.path}>
                                {p.path}
                              </span>
                              <span className="font-mono-tech shrink-0 font-semibold text-[#249B70]">
                                {p.count}x
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Study Modal (portaled to body for full-screen blur) */}
      {showCreate &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowCreate(false);
            }}
          >
            <form
              onSubmit={handleCreateOrUpdate}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E7F2] bg-white p-5 shadow-xl animate-pop-in"
            >
              <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
                <h3 className="font-editorial text-xl text-[#17182D]">
                  {editingStudyId ? 'Edit UX Research Study' : 'New UX Research Study'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 space-y-3 text-xs">
                {!editingStudyId && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStudyType('tree_testing')}
                      className={`rounded-xl border p-2.5 text-left ${
                        studyType === 'tree_testing'
                          ? 'border-[#5146C8] bg-[#5146C8]/5'
                          : 'border-[#E5E7F2]'
                      }`}
                    >
                      <div className="font-semibold text-[#17182D]">Tree Testing (Treejack)</div>
                      <div className="text-[11px] text-[#777A91]">Navigation findability &amp; paths</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudyType('card_sorting')}
                      className={`rounded-xl border p-2.5 text-left ${
                        studyType === 'card_sorting'
                          ? 'border-[#5146C8] bg-[#5146C8]/5'
                          : 'border-[#E5E7F2]'
                      }`}
                    >
                      <div className="font-semibold text-[#17182D]">Card Sorting</div>
                      <div className="text-[11px] text-[#777A91]">Open / Closed / Hybrid</div>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-[#17182D]">Study title</label>
                    <input
                      autoFocus
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none focus:border-[#5146C8]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#17182D]">Participant instructions</label>
                    <input
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none focus:border-[#5146C8]"
                    />
                  </div>
                </div>

                {studyType === 'card_sorting' ? (
                  <>
                    <div>
                      <label className="mb-1 block font-semibold">Sorting mode</label>
                      <MindoraSelect
                        ariaLabel="Sorting mode"
                        value={mode}
                        onChange={(v) => setMode(v as 'open' | 'closed' | 'hybrid')}
                        options={[
                          { value: 'open', label: 'Open (Participants create categories)' },
                          { value: 'closed', label: 'Closed (Predefined categories)' },
                          { value: 'hybrid', label: 'Hybrid (Predefined + create own)' },
                        ]}
                      />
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
                  <div className="space-y-3">
                    <div className="flex gap-1.5 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-1">
                      <button
                        type="button"
                        onClick={() => setBuilderTab('tree')}
                        className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                          builderTab === 'tree'
                            ? 'bg-white text-[#17182D] shadow-xs'
                            : 'text-[#777A91]'
                        }`}
                      >
                        1. Build Tree Structure
                      </button>
                      <button
                        type="button"
                        onClick={() => setBuilderTab('tasks')}
                        className={`flex-1 rounded-lg py-1.5 font-semibold transition ${
                          builderTab === 'tasks'
                            ? 'bg-white text-[#17182D] shadow-xs'
                            : 'text-[#777A91]'
                        }`}
                      >
                        2. Tasks &amp; Correct Answers ({treeTasks.length})
                      </button>
                    </div>
                    {builderTab === 'tree' ? (
                      <TreeStructureEditor tree={treeData} onChange={setTreeData} />
                    ) : (
                      <TreeTaskBuilder tree={treeData} tasks={treeTasks} onChange={setTreeTasks} />
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-[#E5E7F2] pt-3">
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
                  {editingStudyId ? 'Save Changes' : 'Create Study'}
                </button>
              </div>
            </form>
          </div>,
          document.body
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
