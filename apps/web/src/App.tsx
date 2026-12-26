import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  CalendarCheck,
  Check,
  ChevronDown,
  Circle,
  Compass,
  Copy,
  Download,
  FolderTree,
  Frame,
  Grid3x3,
  Hand,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Redo2,
  Search,
  Share2,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  Timer,
  Trash2,
  Type,
  Undo2,
  UserCheck,
  Wifi,
  WifiOff,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BoardObject, BoardRole } from '@mirro/shared';
import { canAdmin, canEdit } from '@mirro/shared';
import { apiFetch, getToken, setToken } from './api';
import { WhiteboardCanvas, type ToolType } from './components/WhiteboardCanvas';
import { Minimap } from './components/Minimap';
import { TodoSchedulePanel } from './components/TodoSchedulePanel';
import { CommentsPanel, type BoardComment } from './components/CommentsPanel';
import { AiFacilitatorPanel } from './components/AiFacilitatorPanel';
import { HelpTutorialModal } from './components/HelpTutorialModal';
import { LandingPage } from './components/LandingPage';
import { TreeTestingModal } from './components/TreeTestingModal';
import { ResearchStudio } from './components/ResearchStudio';
import { ParticipantRunner } from './components/ParticipantRunner';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { MindoraLogo } from './components/MindoraLogo';
import { ProductGuide } from './components/ProductGuide';
import { ProfileModal, type ProfileUser } from './components/ProfileModal';
import { ConfirmDialog, PromptDialog } from './components/MindoraDialog';
import { CardSkeletonGrid, MindoraSelect, SearchInput, SplashScreen, Tooltip } from './components/ui';
import { useBoardSync } from './yjs/useBoardSync';
import { useDismissible } from './hooks/useDismissible';
import { BOARD_TEMPLATES, type TemplateId } from './utils/templates';
import { downloadPng, downloadSvg, exportPdf } from './utils/exportBoard';

type User = ProfileUser;

interface Workspace {
  id: string;
  name: string;
  role: BoardRole;
}

interface BoardSummary {
  id: string;
  title: string;
  workspace_id: string;
  role: BoardRole;
  updated_at: string;
}

interface SnapshotVersion {
  id: string;
  version: number;
  label: string | null;
  created_at: string;
}

interface NotificationItem {
  id: string;
  board_id: string;
  board_title: string;
  message: string;
  read: boolean;
  created_at: string;
}

const SWATCHES = ['#FEF08A', '#FED7AA', '#FECDD3', '#BBF7D0', '#DBEAFE', '#E9D5FF', '#FFFFFF'];

function BoardView({
  boardId,
  user,
  initialTemplate,
  darkMode,
  onToggleDarkMode,
  onBack,
}: {
  boardId: string;
  user: User;
  initialTemplate?: TemplateId | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBack: () => void;
}) {
  const [boardTitle, setBoardTitle] = useState('Untitled Studio');
  const [role, setRole] = useState<BoardRole>('viewer');
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showHistory, setShowHistory] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showTreeTest, setShowTreeTest] = useState(false);
  const [showTimer, setShowTimer] = useState(false);
  const [showCheckpointPrompt, setShowCheckpointPrompt] = useState(false);
  const [showVoicePrompt, setShowVoicePrompt] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [listening, setListening] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showGrid, setShowGrid] = useState(() => localStorage.getItem('mindora_show_grid') !== 'false');
  const [showMinimap, setShowMinimap] = useState(true);
  const [confirmDeleteSelected, setConfirmDeleteSelected] = useState(false);
  const [canvasBg, setCanvasBg] = useState<'light' | 'grey' | 'dark'>(
    () => (localStorage.getItem('mindora_canvas_bg') as 'light' | 'grey' | 'dark') || 'light'
  );
  const updateCanvasBg = (bg: 'light' | 'grey' | 'dark') => {
    setCanvasBg(bg);
    localStorage.setItem('mindora_canvas_bg', bg);
  };

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) {
      if (timerSeconds === 0 && timerRunning) setTimerRunning(false);
      return;
    }
    const id = window.setInterval(() => setTimerSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerSeconds]);
  const [showExport, setShowExport] = useState(false);
  const [versions, setVersions] = useState<SnapshotVersion[]>([]);
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareRole, setShareRole] = useState<'editor' | 'commenter' | 'viewer'>('editor');

  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const templateAppliedRef = useRef(false);
  const clipboardRef = useRef<BoardObject[]>([]);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const timerMenuRef = useRef<HTMLDivElement | null>(null);

  useDismissible(exportMenuRef, showExport, () => setShowExport(false));
  useDismissible(timerMenuRef, showTimer, () => setShowTimer(false));

  const {
    objects,
    cursors,
    status,
    wakingServer,
    canUndo,
    canRedo,
    upsertObject,
    deleteObjects,
    setCursor,
    undo,
    redo,
  } = useBoardSync(boardId, user);

  useEffect(() => {
    apiFetch<{ board: { title: string }; role: BoardRole }>(`/api/boards/${boardId}`)
      .then((res) => {
        setBoardTitle(res.board.title);
        setRole(res.role);
      })
      .catch(console.error);

    apiFetch<{ comments: BoardComment[] }>(`/api/boards/${boardId}/comments`)
      .then((res) => setComments(res.comments))
      .catch(console.error);
  }, [boardId]);

  useEffect(() => {
    if (!initialTemplate || templateAppliedRef.current || !canEdit(role)) return;
    if (status !== 'connected') return;
    templateAppliedRef.current = true;
    const tpl = BOARD_TEMPLATES.find((t) => t.id === initialTemplate);
    if (tpl) {
      for (const obj of tpl.objects()) {
        upsertObject(obj);
      }
    }
  }, [initialTemplate, role, status, upsertObject]);

  // Keyboard shortcuts: tools, duplicate (Ctrl+D), copy/paste (Ctrl+C/V), layer order ([ / ]), Escape
  useEffect(() => {
    const map: Record<string, ToolType> = {
      v: 'select',
      h: 'hand',
      s: 'sticky',
      r: 'rect',
      e: 'ellipse',
      t: 'text',
      c: 'connector',
      f: 'frame',
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        if (selectedIds.length === 0) return;
        clipboardRef.current = objects.filter((o) => selectedIds.includes(o.id) && o.type !== 'connector');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        if (!canEdit(role) || clipboardRef.current.length === 0) return;
        e.preventDefault();
        const pastedIds: string[] = [];
        for (const item of clipboardRef.current) {
          const newId = crypto.randomUUID();
          upsertObject({ ...item, id: newId, x: item.x + 32, y: item.y + 32 });
          pastedIds.push(newId);
        }
        setSelectedIds(pastedIds);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (!canEdit(role) || selectedIds.length === 0) return;
        const newIds: string[] = [];
        for (const id of selectedIds) {
          const orig = objects.find((o) => o.id === id);
          if (!orig || orig.type === 'connector') continue;
          const dupId = crypto.randomUUID();
          upsertObject({
            ...orig,
            id: dupId,
            x: orig.x + 28,
            y: orig.y + 28,
          });
          newIds.push(dupId);
        }
        if (newIds.length > 0) setSelectedIds(newIds);
        return;
      }
      if (e.key === ']' && canEdit(role) && selectedIds.length > 0) {
        const maxZ = Math.max(0, ...objects.map((o) => o.zIndex ?? 0));
        selectedIds.forEach((id, idx) => upsertObject({ id, zIndex: maxZ + idx + 1 }));
        return;
      }
      if (e.key === '[' && canEdit(role) && selectedIds.length > 0) {
        const minZ = Math.min(0, ...objects.map((o) => o.zIndex ?? 0));
        selectedIds.forEach((id) => upsertObject({ id, zIndex: minZ - 1 }));
        return;
      }
      if (e.key === 'Escape') {
        setSelectedIds([]);
        setShowHelp(false);
        setShowTreeTest(false);
        return;
      }
      if (e.metaKey || e.ctrlKey) return;
      const tool = map[e.key.toLowerCase()];
      if (tool) setActiveTool(tool);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [role, selectedIds, objects, upsertObject]);

  const loadHistory = async () => {
    const res = await apiFetch<{ versions: SnapshotVersion[] }>(`/api/boards/${boardId}/history`);
    setVersions(res.versions);
  };

  const handleCreateCheckpoint = () => {
    setShowCheckpointPrompt(true);
  };

  const submitCheckpoint = async (label: string) => {
    setShowCheckpointPrompt(false);
    await apiFetch(`/api/boards/${boardId}/history`, {
      method: 'POST',
      body: JSON.stringify({ label }),
    });
    await loadHistory();
  };

  const handleRestore = async (snapshotId: string) => {
    await apiFetch(`/api/boards/${boardId}/history/${snapshotId}/restore`, { method: 'POST' });
    await loadHistory();
  };

  const handleCreateShareLink = async () => {
    const res = await apiFetch<{ shareLink: { token: string } }>(
      `/api/boards/${boardId}/share-links`,
      { method: 'POST', body: JSON.stringify({ role: shareRole }) }
    );
    const url = `${window.location.origin}/?share=${res.shareLink.token}`;
    setShareUrl(url);
    await navigator.clipboard?.writeText(url).catch(() => {});
  };

  const handleAddComment = async (body: string, objectId: string | null) => {
    const res = await apiFetch<{ comment: BoardComment }>(`/api/boards/${boardId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, objectId }),
    });
    setComments((prev) => [...prev, res.comment]);
  };

  const handleToggleResolve = async (commentId: string, resolved: boolean) => {
    const res = await apiFetch<{ comment: BoardComment }>(
      `/api/boards/${boardId}/comments/${commentId}/resolve`,
      { method: 'PATCH', body: JSON.stringify({ resolved }) }
    );
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, resolved: res.comment.resolved } : c))
    );
  };

  const tools: { id: ToolType; label: string; keyHint: string; icon: React.ReactNode }[] = [
    { id: 'select', label: 'Select', keyHint: 'V', icon: <MousePointer2 className="h-4 w-4" /> },
    { id: 'hand', label: 'Pan', keyHint: 'H', icon: <Hand className="h-4 w-4" /> },
    { id: 'sticky', label: 'Sticky Note', keyHint: 'S', icon: <StickyNote className="h-4 w-4" /> },
    { id: 'rect', label: 'Rectangle', keyHint: 'R', icon: <Square className="h-4 w-4" /> },
    { id: 'ellipse', label: 'Ellipse', keyHint: 'E', icon: <Circle className="h-4 w-4" /> },
    { id: 'text', label: 'Text', keyHint: 'T', icon: <Type className="h-4 w-4" /> },
    { id: 'connector', label: 'Connector', keyHint: 'C', icon: <ArrowRight className="h-4 w-4" /> },
    { id: 'frame', label: 'Frame', keyHint: 'F', icon: <Frame className="h-4 w-4" /> },
  ];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#F4F5FF]">
      {/* Top Studio Header */}
      <header className="pointer-events-none absolute top-3 left-3 right-3 z-40 flex flex-wrap items-center justify-between gap-2">
        <div className="studio-panel pointer-events-auto flex items-center gap-3 rounded-2xl px-3.5 py-2">
          <button
            onClick={onBack}
            title="Back to Workspace"
            className="hover:opacity-80 transition"
          >
            <MindoraLogo size="sm" />
          </button>
          <span className="h-4 w-px bg-[#E5E7F2]" />
          <span className="text-sm font-semibold text-[#17182D]">{boardTitle}</span>
          <span className="font-mono-tech rounded-md bg-[#E8E9FF] px-2 py-0.5 text-[11px] font-medium uppercase text-[#777A91]">
            {role}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              status === 'connected'
                ? 'bg-[#249B70]/10 text-[#249B70]'
                : status === 'connecting'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-rose-100 text-rose-800'
            }`}
          >
            {status === 'connected' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {status === 'connected'
              ? 'Synced'
              : status === 'connecting'
                ? wakingServer
                  ? 'Waking server…'
                  : 'Syncing…'
                : 'Offline · Saved locally'}
          </span>
        </div>

        <div className="studio-panel pointer-events-auto flex max-w-full items-center gap-1 sm:gap-1.5 overflow-x-auto rounded-2xl px-2 sm:px-2.5 py-1.5">
          <span className="font-mono-tech hidden md:inline px-2 text-[11px] text-[#777A91]">
            {objects.length} objs · {cursors.length + 1} live
          </span>

          <button
            onClick={() => {
              setShowAi((v) => !v);
              setShowComments(false);
              setShowHistory(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showAi ? 'bg-[#5146C8] text-white' : 'text-[#17182D] hover:bg-[#E8E9FF]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">AI</span>
          </button>

          <button
            onClick={() => {
              setShowComments((v) => !v);
              setShowHistory(false);
              setShowAi(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showComments ? 'bg-[#17182D] text-white' : 'text-[#17182D] hover:bg-[#E8E9FF]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{comments.filter((c) => !c.resolved).length}</span>
          </button>

          <button
            onClick={() => {
              const next = !showHistory;
              setShowHistory(next);
              setShowComments(false);
              setShowAi(false);
              if (next) void loadHistory();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
              showHistory ? 'bg-[#17182D] text-white' : 'text-[#17182D] hover:bg-[#E8E9FF]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">History</span>
          </button>

          <div ref={exportMenuRef} className="relative">
            <button
              onClick={() => setShowExport((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            {showExport && (
              <div className="studio-panel absolute right-0 top-10 z-[80] w-40 rounded-xl p-1.5 animate-fade-up">
                <button
                  onClick={() => {
                    downloadPng(canvasElRef.current, boardTitle);
                    setShowExport(false);
                  }}
                  className="w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium hover:bg-[#E8E9FF]"
                >
                  Export PNG
                </button>
                <button
                  onClick={() => {
                    downloadSvg(objects, boardTitle);
                    setShowExport(false);
                  }}
                  className="w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium hover:bg-[#E8E9FF]"
                >
                  Export SVG
                </button>
                <button
                  onClick={() => {
                    exportPdf(objects, boardTitle);
                    setShowExport(false);
                  }}
                  className="w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium hover:bg-[#E8E9FF]"
                >
                  Export PDF
                </button>
              </div>
            )}
          </div>

          <div ref={timerMenuRef} className="relative">
            <button
              onClick={() => setShowTimer((v) => !v)}
              title="Workshop Timer"
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                timerRunning
                  ? 'bg-[#249B70] text-white'
                  : 'text-[#17182D] hover:bg-[#E8E9FF]'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              {timerSeconds > 0 && (
                <span className="font-mono-tech">
                  {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, '0')}
                </span>
              )}
            </button>
            {showTimer && (
              <div className="studio-panel absolute right-0 top-10 z-[80] w-48 rounded-xl p-2.5 text-xs">
                <div className="font-semibold text-[#17182D]">Workshop Timer</div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {[60, 180, 300, 600].map((sec) => (
                    <button
                      key={sec}
                      onClick={() => {
                        setTimerSeconds(sec);
                        setTimerRunning(true);
                        setShowTimer(false);
                      }}
                      className="rounded-lg border border-[#E5E7F2] py-1 font-mono-tech hover:bg-[#E8E9FF]"
                    >
                      {sec / 60}m
                    </button>
                  ))}
                </div>
                {timerSeconds > 0 && (
                  <button
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(0);
                      setShowTimer(false);
                    }}
                    className="mt-2 w-full rounded-lg bg-rose-50 py-1 text-rose-700 hover:bg-rose-100"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>

          <Tooltip content="UX Tree Testing Studio">
            <button
              onClick={() => setShowTreeTest(true)}
              aria-label="UX Tree Testing Studio"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
            >
              <FolderTree className="h-3.5 w-3.5 text-[#249B70]" />
              <span className="hidden sm:inline">Tree Test</span>
            </button>
          </Tooltip>

          <Tooltip content={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
            <button
              onClick={() => {
                const nextDark = !darkMode;
                updateCanvasBg(nextDark ? 'dark' : 'light');
                onToggleDarkMode();
              }}
              aria-label="Toggle theme"
              className="rounded-xl p-1.5 text-[#17182D] hover:bg-[#E8E9FF]"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </Tooltip>

          <Tooltip content="Guided Tour, FAQ & Shortcuts">
            <button
              onClick={() => setShowHelp(true)}
              aria-label="Guided Tour, FAQ & Shortcuts"
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#5146C8]" />
              <span className="hidden sm:inline">Help</span>
            </button>
          </Tooltip>

          {canAdmin(role) && (
            <div className="flex items-center gap-1.5 pl-1.5 border-l border-[#E5E7F2]">
              <MindoraSelect
                size="sm"
                align="right"
                ariaLabel="Share link role"
                value={shareRole}
                onChange={(v) => setShareRole(v as 'editor' | 'commenter' | 'viewer')}
                options={[
                  { value: 'editor', label: 'Editor' },
                  { value: 'commenter', label: 'Commenter' },
                  { value: 'viewer', label: 'Viewer' },
                ]}
                className="w-28"
              />
              <button
                onClick={handleCreateShareLink}
                className="mindora-btn-primary inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-xs font-semibold"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            </div>
          )}
        </div>
      </header>

      {shareUrl && (
        <div className="studio-panel absolute top-28 sm:top-16 right-3 z-30 w-[calc(100vw-1.5rem)] sm:w-80 rounded-2xl p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#17182D]">
              Share link copied ({shareRole})
            </span>
            <button
              onClick={() => setShareUrl(null)}
              className="text-xs text-[#777A91] hover:text-[#17182D]"
            >
              Dismiss
            </button>
          </div>
          <input
            readOnly
            value={shareUrl}
            onClick={(e) => e.currentTarget.select()}
            className="font-mono-tech mt-2 w-full rounded-lg border border-[#E5E7F2] bg-[#F4F5FF] px-2.5 py-1.5 text-[11px] text-[#17182D]"
          />
        </div>
      )}

      {/* Bottom-Center Tactile Dock */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 flex flex-col items-center gap-2">
        {selectedIds.length > 0 && canEdit(role) && (
          <div className="studio-panel pointer-events-auto flex max-w-[calc(100vw-1rem)] items-center gap-1.5 overflow-x-auto rounded-full px-3 py-1.5">
            {SWATCHES.map((color) => (
              <button
                key={color}
                title={`Color ${color}`}
                onClick={() => selectedIds.forEach((id) => upsertObject({ id, color }))}
                style={{ backgroundColor: color }}
                className="h-5 w-5 rounded-full border border-black/15 transition hover:scale-110"
              />
            ))}
            <span className="mx-1 h-4 w-px bg-[#E5E7F2]" />
            {['👍', '🔥', '💡', '✅'].map((stamp) => (
              <button
                key={stamp}
                title={`Vote ${stamp}`}
                onClick={() => {
                  const target = objects.find((o) => o.id === selectedIds[0]);
                  if (!target) return;
                  upsertObject({
                    id: target.id,
                    text: `${target.text ? `${target.text} ` : ''}${stamp}`,
                  });
                }}
                className="rounded-full px-1 text-sm transition hover:scale-125"
              >
                {stamp}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-[#E5E7F2]" />
            <Tooltip label="Duplicate" shortcut="Ctrl+D">
              <button
                type="button"
                aria-label="Duplicate selected"
                onClick={() => {
                  const newIds: string[] = [];
                  for (const id of selectedIds) {
                    const orig = objects.find((o) => o.id === id);
                    if (!orig || orig.type === 'connector') continue;
                    const dupId = crypto.randomUUID();
                    upsertObject({ ...orig, id: dupId, x: orig.x + 28, y: orig.y + 28 });
                    newIds.push(dupId);
                  }
                  if (newIds.length > 0) setSelectedIds(newIds);
                }}
                className="rounded-lg p-1 text-[#17182D] hover:bg-[#E8E9FF]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip label="Bring to Front" shortcut="]">
              <button
                type="button"
                onClick={() => {
                  const maxZ = Math.max(0, ...objects.map((o) => o.zIndex ?? 0));
                  selectedIds.forEach((id, idx) => upsertObject({ id, zIndex: maxZ + idx + 1 }));
                }}
                className="rounded-lg p-1 text-[#17182D] hover:bg-[#E8E9FF]"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip label="Send to Back" shortcut="[">
              <button
                type="button"
                onClick={() => {
                  const minZ = Math.min(0, ...objects.map((o) => o.zIndex ?? 0));
                  selectedIds.forEach((id) => upsertObject({ id, zIndex: minZ - 1 }));
                }}
                className="rounded-lg p-1 text-[#17182D] hover:bg-[#E8E9FF]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip label="Delete Selected" shortcut="Del">
              <button
                type="button"
                aria-label="Delete selected"
                onClick={() => setConfirmDeleteSelected(true)}
                className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        )}

        <nav className="studio-panel pointer-events-auto flex max-w-[calc(100vw-1rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
          {tools.map((t) => {
            const disabled = !canEdit(role) && t.id !== 'select' && t.id !== 'hand';
            return (
              <button
                key={t.id}
                disabled={disabled}
                title={`${t.label} (${t.keyHint})`}
                onClick={() => setActiveTool(t.id)}
                className={`relative flex h-9 w-9 items-center justify-center rounded-xl transition ${
                  activeTool === t.id
                    ? 'bg-[#5146C8] text-white shadow-sm'
                    : disabled
                      ? 'cursor-not-allowed text-[#C8C5BC]'
                      : 'text-[#17182D] hover:bg-[#E8E9FF]'
                }`}
              >
                {t.icon}
                <span className="font-mono-tech absolute bottom-0.5 right-1 text-[8px] opacity-60">
                  {t.keyHint}
                </span>
              </button>
            );
          })}
          <div className="mx-1 h-5 w-px bg-[#E5E7F2]" />
          <button
            disabled={!canUndo || !canEdit(role)}
            onClick={undo}
            title="Undo"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#17182D] hover:bg-[#E8E9FF] disabled:text-[#C8C5BC]"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            disabled={!canRedo || !canEdit(role)}
            onClick={redo}
            title="Redo"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#17182D] hover:bg-[#E8E9FF] disabled:text-[#C8C5BC]"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <div className="mx-1 h-5 w-px bg-[#E5E7F2]" />
          <button
            disabled={!canEdit(role)}
            title="Voice to Sticky Note"
            onClick={() => {
              const SpeechRec =
                (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
                (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
              if (!SpeechRec) {
                setShowVoicePrompt(true);
                return;
              }
              const rec = new SpeechRec() as {
                lang: string;
                onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
                onerror: () => void;
                onend: () => void;
                start: () => void;
              };
              rec.lang = 'en-US';
              setListening(true);
              rec.onresult = (ev) => {
                const transcript = ev.results[0]?.[0]?.transcript?.trim();
                if (transcript) {
                  upsertObject({
                    id: crypto.randomUUID(),
                    type: 'sticky',
                    x: (window.innerWidth / 2 - pan.x) / zoom - 90,
                    y: (window.innerHeight / 2 - pan.y) / zoom - 70,
                    w: 180,
                    h: 140,
                    text: transcript,
                    color: '#FEF08A',
                  });
                }
              };
              rec.onerror = () => setListening(false);
              rec.onend = () => setListening(false);
              rec.start();
            }}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
              listening
                ? 'bg-[#5146C8] text-white animate-pulse'
                : 'text-[#17182D] hover:bg-[#E8E9FF] disabled:text-[#C8C5BC]'
            }`}
          >
            <Mic className="h-4 w-4" />
          </button>
        </nav>
      </div>

      {/* AI Facilitator Sidebar */}
      {showAi && (
        <AiFacilitatorPanel
          boardId={boardId}
          role={role}
          selectedIds={selectedIds}
          objects={objects}
          onUpsertObject={upsertObject}
          onCritiqueComplete={() => {
            apiFetch<{ comments: BoardComment[] }>(`/api/boards/${boardId}/comments`)
              .then((res) => {
                setComments(res.comments);
                setShowAi(false);
                setShowComments(true);
              })
              .catch(console.error);
          }}
          onClose={() => setShowAi(false)}
        />
      )}

      {/* Comments Sidebar */}
      {showComments && (
        <CommentsPanel
          comments={comments}
          role={role}
          selectedObjectId={selectedIds.length === 1 ? selectedIds[0] : null}
          onAddComment={handleAddComment}
          onToggleResolve={handleToggleResolve}
          onClose={() => setShowComments(false)}
        />
      )}

      {/* Version History Drawer */}
      {showHistory && (
        <aside className="studio-panel absolute right-3 top-28 sm:top-16 bottom-20 z-30 flex w-[calc(100vw-1.5rem)] sm:w-76 flex-col rounded-2xl p-4">
          <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
            <h3 className="text-sm font-semibold text-[#17182D]">Version History</h3>
            <div className="flex items-center gap-1.5">
              {canEdit(role) && (
                <button
                  onClick={handleCreateCheckpoint}
                  className="rounded-lg bg-[#17182D] px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
                >
                  + Checkpoint
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                aria-label="Close Version History"
                className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
            {versions.length === 0 && (
              <p className="text-xs text-[#777A91]">No snapshots saved yet.</p>
            )}
            {versions.map((v) => (
              <div key={v.id} className="rounded-xl border border-[#E5E7F2] bg-white p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-[#17182D]">
                  <span className="font-mono-tech">
                    v{v.version} {v.label ? `· ${v.label}` : ''}
                  </span>
                  {canEdit(role) && (
                    <button
                      onClick={() => handleRestore(v.id)}
                      className="text-[#5146C8] hover:underline"
                    >
                      Restore
                    </button>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-[#777A91]">
                  {new Date(v.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Bottom-Left Minimap */}
      {showMinimap && (
        <div className="hidden sm:block absolute bottom-4 left-3 z-20">
          <Minimap
            objects={objects}
            pan={pan}
            zoom={zoom}
            onPanTo={(wx, wy) =>
              setPan({
                x: window.innerWidth / 2 - wx * zoom,
                y: window.innerHeight / 2 - wy * zoom,
              })
            }
          />
        </div>
      )}

      {/* Bottom-Right Zoom, Grid & Minimap Controls */}
      <div className="studio-panel absolute bottom-20 sm:bottom-4 right-3 z-20 flex items-center gap-1 rounded-xl p-1">
        <Tooltip content={showGrid ? 'Grid: ON' : 'Grid: OFF'}>
          <button
            type="button"
            onClick={() =>
              setShowGrid((g) => {
                const next = !g;
                localStorage.setItem('mindora_show_grid', String(next));
                return next;
              })
            }
            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              showGrid ? 'bg-[#E8E9FF] text-[#5146C8]' : 'text-[#777A91] hover:bg-[#E8E9FF]'
            }`}
          >
            Grid
          </button>
        </Tooltip>
        <Tooltip content={showMinimap ? 'Hide Minimap' : 'Show Minimap'}>
          <button
            type="button"
            onClick={() => setShowMinimap((m) => !m)}
            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              showMinimap ? 'bg-[#E8E9FF] text-[#5146C8]' : 'text-[#777A91] hover:bg-[#E8E9FF]'
            }`}
          >
            Map
          </button>
        </Tooltip>
        <Tooltip content={snapToGrid ? 'Snap to Grid: ON' : 'Snap to Grid: OFF'}>
          <button
            type="button"
            onClick={() => setSnapToGrid((s) => !s)}
            className={`rounded-lg p-1.5 transition ${
              snapToGrid ? 'bg-[#5146C8] text-white' : 'text-[#17182D] hover:bg-[#E8E9FF]'
            }`}
          >
            <Grid3x3 className="h-4 w-4" />
          </button>
        </Tooltip>
        <div className="h-4 w-px bg-[#E5E7F2]" />
        <Tooltip label="Fit all objects">
          <button
            onClick={() => {
            const nonConn = objects.filter((o) => o.type !== 'connector');
            if (nonConn.length === 0) {
              setZoom(1);
              setPan({ x: 0, y: 0 });
              return;
            }
            const minX = Math.min(...nonConn.map((o) => o.x));
            const minY = Math.min(...nonConn.map((o) => o.y));
            const maxX = Math.max(...nonConn.map((o) => o.x + o.w));
            const maxY = Math.max(...nonConn.map((o) => o.y + o.h));
            const bw = Math.max(1, maxX - minX);
            const bh = Math.max(1, maxY - minY);
            const nextZoom = Math.min(
              1.5,
              Math.max(0.2, Math.min((window.innerWidth - 160) / bw, (window.innerHeight - 160) / bh))
            );
            setZoom(nextZoom);
            setPan({
              x: window.innerWidth / 2 - ((minX + maxX) / 2) * nextZoom,
              y: window.innerHeight / 2 - ((minY + maxY) / 2) * nextZoom,
            });
          }}
          className="rounded-lg p-1.5 text-[#17182D] hover:bg-[#E8E9FF]"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        </Tooltip>
        <div className="h-4 w-px bg-[#E5E7F2]" />
        <button
          onClick={() => setZoom((z) => Math.max(0.15, z * 0.85))}
          className="rounded-lg p-1.5 text-[#17182D] hover:bg-[#E8E9FF]"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="font-mono-tech px-2 text-xs font-medium text-[#17182D]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={() => setZoom((z) => Math.min(4, z * 1.15))}
          className="rounded-lg p-1.5 text-[#17182D] hover:bg-[#E8E9FF]"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
      </div>

      {showHelp && <HelpTutorialModal onClose={() => setShowHelp(false)} />}
      {showTreeTest && (
        <TreeTestingModal
          onInsertResult={(obj) => upsertObject(obj)}
          onClose={() => setShowTreeTest(false)}
        />
      )}
      <PromptDialog
        open={showCheckpointPrompt}
        title="Save Version Checkpoint"
        label="Checkpoint label"
        defaultValue={`Snapshot ${new Date().toLocaleTimeString()}`}
        confirmLabel="Save Checkpoint"
        onConfirm={(val) => void submitCheckpoint(val)}
        onCancel={() => setShowCheckpointPrompt(false)}
      />
      <PromptDialog
        open={showVoicePrompt}
        title="Dictate Sticky Note"
        label="Sticky note text"
        placeholder="Type or paste dictated note..."
        confirmLabel="Add Sticky Note"
        onConfirm={(spoken) => {
          setShowVoicePrompt(false);
          upsertObject({
            id: crypto.randomUUID(),
            type: 'sticky',
            x: (window.innerWidth / 2 - pan.x) / zoom - 90,
            y: (window.innerHeight / 2 - pan.y) / zoom - 70,
            w: 180,
            h: 140,
            text: spoken,
            color: '#FEF08A',
          });
        }}
        onCancel={() => setShowVoicePrompt(false)}
      />

      <ConfirmDialog
        open={confirmDeleteSelected}
        title={`Delete ${selectedIds.length} selected item(s)?`}
        description="This removes the selected objects from the shared board (you can still press Ctrl+Z to undo)."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          deleteObjects(selectedIds);
          setSelectedIds([]);
          setConfirmDeleteSelected(false);
        }}
        onCancel={() => setConfirmDeleteSelected(false)}
      />

      <WhiteboardCanvas
        objects={objects}
        cursors={cursors}
        role={role}
        activeTool={activeTool}
        selectedIds={selectedIds}
        onSelectIds={setSelectedIds}
        onToolUsed={() => setActiveTool('select')}
        onUpsertObject={upsertObject}
        onDeleteObjects={deleteObjects}
        onCursorMove={setCursor}
        zoom={zoom}
        onZoomChange={setZoom}
        pan={pan}
        onPanChange={setPan}
        canvasElementRef={canvasElRef}
        darkMode={darkMode}
        canvasBg={canvasBg}
        snapToGrid={snapToGrid}
        showGrid={showGrid}
      />
    </div>
  );
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<TemplateId | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('Sprint Retro');
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateId>('retro');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [dashboardTab, setDashboardTab] = useState<'boards' | 'research' | 'tasks'>('boards');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showWsMenu, setShowWsMenu] = useState(false);
  const [deleteBoardTarget, setDeleteBoardTarget] = useState<string | null>(null);
  const [boardsLoading, setBoardsLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent');
  const wsMenuRef = useRef<HTMLDivElement | null>(null);
  const notifsMenuRef = useRef<HTMLDivElement | null>(null);
  useDismissible(wsMenuRef, showWsMenu, () => setShowWsMenu(false));
  useDismissible(notifsMenuRef, showNotifs, () => setShowNotifs(false));

  const studyShareToken = new URLSearchParams(window.location.search).get('study');

  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('mirro_theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('mirro_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const openBoard = (boardId: string) => {
    setActiveBoardId(boardId);
    const url = new URL(window.location.href);
    url.searchParams.set('boardId', boardId);
    window.history.pushState({ boardId }, '', url.toString());
  };

  const closeBoard = () => {
    setPendingTemplate(null);
    setActiveBoardId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('boardId');
    window.history.pushState({}, '', url.toString());
  };

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setActiveBoardId(params.get('boardId'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    const urlBoard = params.get('boardId');
    if (urlToken) setToken(urlToken);

    if (!getToken()) {
      setLoading(false);
      return;
    }

    apiFetch<{ user: User }>('/api/auth/me')
      .then(async (res) => {
        setUser(res.user);
        const shareToken = params.get('share');
        if (shareToken) {
          const joined = await apiFetch<{ boardId: string }>(`/api/share/${shareToken}/join`, {
            method: 'POST',
          });
          setActiveBoardId(joined.boardId);
          window.history.replaceState({}, '', '/');
        } else if (urlBoard) {
          setActiveBoardId(urlBoard);
        }
      })
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ workspaces: Workspace[] }>('/api/workspaces')
      .then((res) => {
        setWorkspaces(res.workspaces);
        if (res.workspaces.length > 0 && !activeWorkspaceId) {
          setActiveWorkspaceId(res.workspaces[0].id);
        } else if (res.workspaces.length === 0) {
          setBoardsLoading(false);
        }
      })
      .catch((err) => {
        console.error(err);
        setBoardsLoading(false);
      });

    apiFetch<{ notifications: NotificationItem[] }>('/api/notifications')
      .then((res) => setNotifications(res.notifications))
      .catch(console.error);
  }, [user, activeWorkspaceId]);

  useEffect(() => {
    if (!user || !activeWorkspaceId) return;
    setBoardsLoading(true);
    apiFetch<{ boards: BoardSummary[] }>(`/api/workspaces/${activeWorkspaceId}/boards`)
      .then((res) => setBoards(res.boards))
      .catch(console.error)
      .finally(() => setBoardsLoading(false));
  }, [user, activeWorkspaceId]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const path = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = authMode === 'login' ? { email, password } : { email, name, password };
      const res = await apiFetch<{ user: User; token: string }>(path, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setToken(res.token);
      setUser(res.user);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ board: BoardSummary }>('/api/boards', {
      method: 'POST',
      body: JSON.stringify({
        workspaceId: activeWorkspaceId,
        title: newBoardTitle.trim() || 'Untitled Studio',
      }),
    });
    setBoards((prev) => [res.board, ...prev]);
    setPendingTemplate(selectedTemplate);
    setShowTemplateModal(false);
    setActiveBoardId(res.board.id);
  };

  const markNotificationRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  if (studyShareToken) {
    return <ParticipantRunner shareToken={studyShareToken} />;
  }

  if (loading) {
    return <SplashScreen />;
  }

  if (!user) {
    return (
      <LandingPage
        apiFetch={apiFetch}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onAuthSuccess={(loggedInUser, token, mode) => {
          setToken(token);
          setUser(loggedInUser);
          const msg =
            mode === 'register'
              ? `Your account has been created successfully. Welcome to the Mindora family, ${loggedInUser.name}!`
              : `Welcome back! Great to see you again, ${loggedInUser.name}.`;
          setToast({
            id: String(Date.now()),
            kind: 'welcome',
            title: mode === 'register' ? 'Welcome to Mindora!' : 'Welcome back!',
            subtitle: msg,
          });
        }}
      />
    );
  }

  if (activeBoardId) {
    return (
      <BoardView
        boardId={activeBoardId}
        user={user}
        initialTemplate={pendingTemplate}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onBack={closeBoard}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const filteredBoards = boards
    .filter((b) => b.title.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) =>
      sortBy === 'name'
        ? a.title.localeCompare(b.title)
        : new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );

  const handleDuplicateBoard = async (e: React.MouseEvent, boardId: string) => {
    e.stopPropagation();
    const res = await apiFetch<{ board: BoardSummary }>(`/api/boards/${boardId}/duplicate`, {
      method: 'POST',
    });
    setBoards((prev) => [res.board, ...prev]);
  };

  const handleDeleteBoard = (e: React.MouseEvent, boardId: string) => {
    e.stopPropagation();
    setDeleteBoardTarget(boardId);
  };

  const confirmDeleteBoard = async () => {
    if (!deleteBoardTarget) return;
    await apiFetch(`/api/boards/${deleteBoardTarget}`, { method: 'DELETE' });
    setBoards((prev) => prev.filter((b) => b.id !== deleteBoardTarget));
    setDeleteBoardTarget(null);
    setToast({
      id: String(Date.now()),
      kind: 'success',
      title: 'Board deleted',
      subtitle: 'The board has been removed from your workspace.',
    });
  };

  return (
    <div className="flex min-h-screen w-full bg-[#F4F5FF]">
      {/* Left Studio Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 flex-col justify-between border-r border-[#E5E7F2] bg-white transition-all duration-200 ${
          sidebarCollapsed ? 'w-[60px] p-2' : 'w-60 p-3.5'
        }`}
      >
        <div className="space-y-3.5">
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-2' : 'justify-between px-1'
            }`}
          >
            {sidebarCollapsed ? (
              <MindoraLogo size="sm" showText={false} />
            ) : (
              <MindoraLogo size="md" />
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-lg p-1.5 text-[#777A91] transition hover:bg-[#E8E9FF] hover:text-[#17182D]"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {!sidebarCollapsed && (
            <div ref={wsMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={showWsMenu}
                onClick={() => setShowWsMenu((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-xs font-semibold text-[#17182D] transition hover:border-[#5146C8]/50"
              >
                <span className="truncate">
                  {workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? 'Workspace'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#777A91]" />
              </button>
              {showWsMenu && (
                <div className="studio-panel absolute left-0 right-0 top-11 z-50 rounded-xl p-1.5 animate-pop-in">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => {
                        setActiveWorkspaceId(ws.id);
                        setShowWsMenu(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
                    >
                      <span className="truncate">{ws.name}</span>
                      {ws.id === activeWorkspaceId && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#5146C8]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setShowTemplateModal(true)}
            title="New Board"
            className={`mindora-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold ${
              sidebarCollapsed ? 'px-0' : 'px-3'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>New Board</span>}
          </button>

          <nav className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#777A91]">
                Studio
              </div>
            )}
            <button
              onClick={() => setDashboardTab('boards')}
              title="Collaborative Boards"
              className={`flex w-full items-center rounded-xl py-2.5 text-xs font-semibold transition ${
                sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              } ${
                dashboardTab === 'boards'
                  ? 'bg-[#5146C8]/10 text-[#5146C8]'
                  : 'text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]'
              }`}
            >
              <Frame className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Collaborative Boards</span>}
            </button>
            <button
              onClick={() => setDashboardTab('research')}
              title="UX Research Studio"
              className={`flex w-full items-center rounded-xl py-2.5 text-xs font-semibold transition ${
                sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              } ${
                dashboardTab === 'research'
                  ? 'bg-[#5146C8]/10 text-[#5146C8]'
                  : 'text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]'
              }`}
            >
              <FolderTree className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>UX Research Studio</span>}
            </button>
            <button
              onClick={() => setDashboardTab('tasks')}
              title="My Tasks & Notes"
              className={`flex w-full items-center rounded-xl py-2.5 text-xs font-semibold transition ${
                sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              } ${
                dashboardTab === 'tasks'
                  ? 'bg-[#249B70]/10 text-[#249B70]'
                  : 'text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]'
              }`}
            >
              <CalendarCheck className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>My Tasks &amp; Notes</span>}
            </button>
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-[#E5E7F2] pt-3">
          <button
            onClick={() => setShowProfile(true)}
            title={user.name}
            className={`flex w-full items-center rounded-xl py-2 text-left text-xs font-semibold text-[#17182D] transition hover:bg-[#E8E9FF] ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            }`}
          >
            <UserCheck className="h-4 w-4 shrink-0 text-[#249B70]" />
            {!sidebarCollapsed && <span className="truncate">{user.name}</span>}
          </button>
          <button
            onClick={() => setShowSignOutConfirm(true)}
            title="Sign out"
            className={`flex w-full items-center rounded-xl py-2 text-left text-xs font-medium text-[#777A91] transition hover:bg-[#E8E9FF] hover:text-[#17182D] ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Studio Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[#E5E7F2] bg-white/90 px-3 sm:px-6 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-xl border border-[#E5E7F2] p-2 text-[#17182D] transition hover:bg-[#F4F5FF]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="lg:hidden shrink-0">
              <MindoraLogo size="sm" />
            </div>
            <div className="hidden sm:flex lg:hidden items-center gap-1 rounded-xl bg-[#E8E9FF] p-1 text-xs">
              {(['boards', 'research', 'tasks'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setDashboardTab(t)}
                  className={`rounded-lg px-2.5 py-1 capitalize font-semibold ${
                    dashboardTab === t ? 'bg-white text-[#17182D] shadow-2xs' : 'text-[#777A91]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <span className="hidden lg:inline text-xs font-medium text-[#777A91]">
              {dashboardTab === 'boards'
                ? 'Collaborative Infinite Whiteboard'
                : dashboardTab === 'research'
                  ? 'UX Research Studio · Card Sorting & Tree Testing'
                  : 'Personal To-Do, Schedule & Private Notes'}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDashboardTab('tasks')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-1.5 text-xs font-medium text-[#17182D] transition hover:border-[#5146C8] hover:bg-[#E8E9FF]"
            >
              <CalendarCheck className="h-3.5 w-3.5 text-[#249B70]" />
              <span>
                Today&apos;s To-Do:{' '}
                {(() => {
                  try {
                    const cached = JSON.parse(localStorage.getItem('mindora_todos_cache') || '[]') as Array<{ completed?: boolean }>;
                    const pending = cached.filter((t) => !t.completed).length;
                    return pending > 0 ? `${pending} pending` : 'All clear';
                  } catch {
                    return 'Open';
                  }
                })()}
              </span>
            </button>
            <div ref={notifsMenuRef} className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                aria-label="Notifications"
                className="relative rounded-xl border border-[#E5E7F2] p-2 text-[#17182D] transition hover:bg-[#F4F5FF]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#5146C8] text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="studio-panel absolute right-0 top-12 z-40 w-[calc(100vw-1.5rem)] sm:w-80 rounded-2xl p-3 animate-pop-in">
                  <div className="border-b border-[#E5E7F2] pb-2 text-xs font-semibold text-[#17182D]">
                    Notifications
                  </div>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 && (
                      <p className="py-4 text-center text-xs text-[#777A91]">All caught up.</p>
                    )}
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          void markNotificationRead(n.id);
                          openBoard(n.board_id);
                          setShowNotifs(false);
                        }}
                        className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                          n.read
                            ? 'border-[#E5E7F2]/60 bg-[#F4F5FF]/50 text-[#777A91]'
                            : 'border-[#5146C8]/30 bg-white text-[#17182D]'
                        }`}
                      >
                        <div className="font-semibold">{n.board_title}</div>
                        <div className="mt-0.5 line-clamp-2">{n.message}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
              className="rounded-xl border border-[#E5E7F2] p-2 text-[#17182D] transition hover:bg-[#F4F5FF]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={() => setShowProfile(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7F2] px-2.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#F4F5FF]"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#249B70]" />
            </button>
          </div>
        </header>

        <main className="w-full flex-1 p-3 sm:p-4">
        {dashboardTab === 'research' ? (
          <ResearchStudio
            workspaceId={activeWorkspaceId}
            onLaunchTemplate={(tpl, title) => {
              setNewBoardTitle(title);
              setSelectedTemplate(tpl);
              setShowTemplateModal(true);
            }}
            onNotify={(title, subtitle) =>
              setToast({ id: String(Date.now()), kind: 'success', title, subtitle })
            }
          />
        ) : dashboardTab === 'tasks' ? (
          <TodoSchedulePanel
            onNotify={(title, subtitle, kind = 'success') =>
              setToast({ id: String(Date.now()), kind, title, subtitle })
            }
            onSendToBoard={async (todo) => {
              const targetBoard = boards[0];
              if (!targetBoard) {
                setShowTemplateModal(true);
                setToast({
                  id: String(Date.now()),
                  kind: 'info',
                  title: 'Create a board first',
                  subtitle: 'Launch a board to send tasks onto the canvas.',
                });
                return;
              }
              try {
                await apiFetch(`/api/boards/${targetBoard.id}/objects`, {
                  method: 'POST',
                  body: JSON.stringify({
                    type: 'sticky',
                    x: 160,
                    y: 160,
                    w: 180,
                    h: 160,
                    text: todo.notes ? `${todo.title}\n\n${todo.notes}` : todo.title,
                  }),
                });
                setToast({
                  id: String(Date.now()),
                  kind: 'success',
                  title: 'Sent to board',
                  subtitle: `Added "${todo.title}" as a sticky note on ${targetBoard.title}.`,
                });
              } catch (err) {
                setToast({
                  id: String(Date.now()),
                  kind: 'error',
                  title: 'Could not send to board',
                  subtitle: (err as Error).message,
                });
              }
            }}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial flex items-center gap-2 text-2xl sm:text-3xl text-[#17182D]">
              <LayoutDashboard className="h-5 w-5 text-[#5146C8]" />
              <span>{timeGreeting}, {user.name.split(' ')[0]}</span>
            </h1>
            <p className="text-xs text-[#777A91]">
              Create a blank canvas or launch from an engineering &amp; UX research template.
            </p>
          </div>

          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Filter boards..."
              ariaLabel="Filter boards"
              className="w-full sm:w-48"
            />
            <MindoraSelect
              ariaLabel="Sort boards"
              value={sortBy}
              onChange={(v) => setSortBy(v as 'recent' | 'name')}
              options={[
                { value: 'recent', label: 'Recently updated' },
                { value: 'name', label: 'Alphabetical' },
              ]}
              className="w-full sm:w-40"
            />
            <button
              onClick={() => setShowTemplateModal(true)}
              className="mindora-btn-primary inline-flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-[10px] px-3.5 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              New Board
            </button>
          </div>
        </div>

        {boardsLoading ? (
          <div className="mt-5">
            <CardSkeletonGrid count={6} />
          </div>
        ) : boards.length === 0 ? (
          <div className="mt-5 rounded-[14px] border border-[#E5E7F2] bg-white p-6 text-center animate-fade-up">
            <h2 className="font-editorial text-2xl text-[#17182D]">
              Welcome to your workspace, {user.name}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#777A91]">
              Pick a template below to launch your first collaborative board—or start with a blank
              infinite canvas.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
              {BOARD_TEMPLATES.filter((t) => t.id !== 'blank').map((tpl) => (
                <button
                  key={tpl.id}
                  onClick={() => {
                    setNewBoardTitle(tpl.name);
                    setSelectedTemplate(tpl.id);
                    setShowTemplateModal(true);
                  }}
                  className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/60 p-4 transition hover:border-[#5146C8] hover:bg-white hover:shadow-xs"
                >
                  <div className="text-xs font-semibold text-[#17182D]">{tpl.name}</div>
                  <div className="mt-1 text-[11px] text-[#777A91]">{tpl.description}</div>
                </button>
              ))}
            </div>
          </div>
        ) : filteredBoards.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[#E5E7F2] bg-white p-8 text-center animate-fade-up">
            <h3 className="text-sm font-semibold text-[#17182D]">No results found</h3>
            <p className="mt-1 text-xs text-[#777A91]">
              We couldn&apos;t find any board matching &ldquo;{searchQuery}&rdquo;. Try another keyword.
            </p>
            <button
              onClick={() => setSearchQuery('')}
              className="mt-3 rounded-xl border border-[#E5E7F2] px-3.5 py-1.5 text-xs font-medium text-[#17182D] hover:bg-[#E8E9FF]"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBoards.map((b) => (
              <div
                key={b.id}
                onClick={() => openBoard(b.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') openBoard(b.id);
                }}
                className="group cursor-pointer rounded-2xl border border-[#E5E7F2] bg-white p-5 text-left transition hover:border-[#5146C8]/60 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-[#17182D] group-hover:text-[#5146C8]">
                    {b.title}
                  </span>
                  <span className="font-mono-tech shrink-0 rounded-md bg-[#E8E9FF] px-2 py-0.5 text-[10px] uppercase text-[#777A91]">
                    {b.role}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-[#777A91]">
                  <span>Updated {new Date(b.updated_at).toLocaleDateString()}</span>
                  <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      title="Duplicate board"
                      onClick={(e) => void handleDuplicateBoard(e, b.id)}
                      className="rounded-lg p-1 hover:bg-[#E8E9FF] hover:text-[#17182D]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {b.role === 'owner' && (
                      <button
                        type="button"
                        title="Delete board"
                        onClick={(e) => void handleDeleteBoard(e, b.id)}
                        className="rounded-lg p-1 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
            {/* Explore your next workshop (always visible for discovery) */}
            <section className="mt-6 border-t border-[#E5E7F2] pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-editorial text-2xl text-[#17182D]">
                    Explore your next workshop
                  </h2>
                  <p className="text-xs text-[#777A91]">
                    Launch a structured board or UX research method in one click.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    title: 'Sprint Retrospective',
                    desc: 'Reflect on wins, blockers, and action items with your team.',
                    meta: '15–30 min · All levels',
                    action: () => {
                      setNewBoardTitle('Sprint Retrospective');
                      setSelectedTemplate('retro');
                      setShowTemplateModal(true);
                    },
                  },
                  {
                    title: 'Card Sorting Study',
                    desc: 'Discover how users group navigation items (Open/Closed/Hybrid).',
                    meta: 'UX Research · Live link',
                    action: () => setDashboardTab('research'),
                  },
                  {
                    title: 'Tree Testing Study',
                    desc: 'Measure navigation findability, directness %, and time.',
                    meta: 'UX Research · Analytics',
                    action: () => setDashboardTab('research'),
                  },
                  {
                    title: 'System Design Review',
                    desc: 'Map services, caches, and databases with AI critique.',
                    meta: 'Architecture · AI Ready',
                    action: () => {
                      setNewBoardTitle('System Architecture');
                      setSelectedTemplate('system-design');
                      setShowTemplateModal(true);
                    },
                  },
                ].map((w) => (
                  <div
                    key={w.title}
                    className="flex flex-col justify-between rounded-2xl border border-[#E5E7F2] bg-white p-4 transition hover:border-[#5146C8]/50 hover:shadow-sm"
                  >
                    <div>
                      <div className="font-mono-tech text-[10px] uppercase text-[#249B70]">
                        {w.meta}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#17182D]">{w.title}</h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#777A91]">{w.desc}</p>
                    </div>
                    <button
                      onClick={w.action}
                      className="mt-3 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] py-1.5 text-xs font-semibold text-[#17182D] transition hover:border-[#5146C8] hover:text-[#5146C8]"
                    >
                      Start Workshop →
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <ProductGuide
        onOpenResearch={() => setDashboardTab('research')}
        onOpenTasks={() => setDashboardTab('tasks')}
        onStartTemplate={(tpl, title) => {
          setNewBoardTitle(title);
          setSelectedTemplate(tpl);
          setShowTemplateModal(true);
        }}
        onOpenProfile={() => setShowProfile(true)}
      />

      {showTemplateModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowTemplateModal(false);
            }}
          >
            <form
              onSubmit={handleCreateBoard}
              className="w-full max-w-lg rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-xl animate-pop-in"
            >
              <h2 className="font-editorial text-2xl text-[#17182D]">Create a new board</h2>
              <div className="mt-4">
                <label className="block text-xs font-medium text-[#17182D]">Board title</label>
                <input
                  autoFocus
                  required
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3.5 py-2 text-sm outline-none focus:border-[#5146C8] focus:bg-white"
                />
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-[#17182D]">Template</label>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BOARD_TEMPLATES.map((tpl) => (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={() => setSelectedTemplate(tpl.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        selectedTemplate === tpl.id
                          ? 'border-[#5146C8] bg-[#5146C8]/5'
                          : 'border-[#E5E7F2] hover:bg-[#F4F5FF]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#17182D]">{tpl.name}</div>
                      <div className="mt-0.5 text-[11px] text-[#777A91]">{tpl.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#777A91] hover:bg-[#E8E9FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146C8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4439B0]"
                >
                  Launch Studio
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
      {mobileMenuOpen &&
        createPortal(
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-[100] flex lg:hidden bg-black/50 backdrop-blur-xs"
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-[#E5E7F2] bg-white p-4 shadow-2xl"
            >
              <div className="space-y-4 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <MindoraLogo size="sm" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation menu"
                    className="rounded-lg p-1.5 text-[#777A91] hover:bg-[#E8E9FF]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <div className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#777A91]">
                    Workspace
                  </div>
                  <div className="space-y-1">
                    {workspaces.map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          setActiveWorkspaceId(ws.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                          ws.id === activeWorkspaceId
                            ? 'bg-[#E8E9FF] text-[#5146C8] font-semibold'
                            : 'text-[#17182D] hover:bg-[#F4F5FF]'
                        }`}
                      >
                        <span className="truncate">{ws.name}</span>
                        {ws.id === activeWorkspaceId && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#5146C8]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowTemplateModal(true);
                  }}
                  className="mindora-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Board</span>
                </button>

                <nav className="space-y-1">
                  <div className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#777A91]">
                    Studio
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardTab('boards');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      dashboardTab === 'boards'
                        ? 'bg-[#5146C8]/10 text-[#5146C8]'
                        : 'text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]'
                    }`}
                  >
                    <Frame className="h-4 w-4 shrink-0" />
                    <span>Collaborative Boards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardTab('research');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      dashboardTab === 'research'
                        ? 'bg-[#5146C8]/10 text-[#5146C8]'
                        : 'text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]'
                    }`}
                  >
                    <FolderTree className="h-4 w-4 shrink-0" />
                    <span>UX Research Studio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardTab('tasks');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      dashboardTab === 'tasks'
                        ? 'bg-[#249B70]/10 text-[#249B70]'
                        : 'text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]'
                    }`}
                  >
                    <CalendarCheck className="h-4 w-4 shrink-0" />
                    <span>My Tasks &amp; Notes</span>
                  </button>
                </nav>
              </div>

              <div className="space-y-1.5 border-t border-[#E5E7F2] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowProfile(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#17182D] transition hover:bg-[#E8E9FF]"
                >
                  <UserCheck className="h-4 w-4 shrink-0 text-[#249B70]" />
                  <span className="truncate">{user.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowSignOutConfirm(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#777A91] transition hover:bg-[#E8E9FF] hover:text-[#17182D]"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Sign out</span>
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}
      {showProfile && (
        <ProfileModal
          user={user}
          workspaceCount={workspaces.length}
          boardCount={boards.length}
          onUpdated={(updated) => setUser(updated)}
          onNotify={(title, subtitle) =>
            setToast({ id: String(Date.now()), kind: 'success', title, subtitle })
          }
          onClose={() => setShowProfile(false)}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleteBoardTarget)}
        title="Delete board?"
        description="Are you sure you want to delete this board? This action cannot be undone."
        confirmLabel="Delete board"
        variant="danger"
        onConfirm={() => void confirmDeleteBoard()}
        onCancel={() => setDeleteBoardTarget(null)}
      />
      <ConfirmDialog
        open={showSignOutConfirm}
        title="Sign out of Mindora?"
        description="Are you sure you want to sign out? Any unsaved local drafts are cached, and you can sign back in anytime."
        confirmLabel="Sign out"
        variant="danger"
        onConfirm={() => {
          setShowSignOutConfirm(false);
          setToken(null);
          setUser(null);
          setToast(null);
        }}
        onCancel={() => setShowSignOutConfirm(false)}
      />
      <footer className="mt-4 w-full border-t border-[#E5E7F2] px-4 py-2.5 text-center text-[11px] text-[#777A91]">
        © 2026 Mindora Studio · Collaborative Whiteboard &amp; UX Research Platform · All rights reserved.
      </footer>
      </div>
    </div>
  );
}

export default App;
