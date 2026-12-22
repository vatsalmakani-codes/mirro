import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Circle,
  Frame,
  Hand,
  History,
  LogOut,
  MousePointer2,
  Plus,
  Redo2,
  Share2,
  Square,
  StickyNote,
  Type,
  Undo2,
  Wifi,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BoardRole } from '@mirro/shared';
import { canAdmin, canEdit } from '@mirro/shared';
import { apiFetch, getToken, setToken } from './api';
import { WhiteboardCanvas, type ToolType } from './components/WhiteboardCanvas';
import { useBoardSync } from './yjs/useBoardSync';

interface User {
  id: string;
  email: string;
  name: string;
}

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
  created_by_name: string | null;
}

function BoardView({
  boardId,
  user,
  onBack,
}: {
  boardId: string;
  user: User;
  onBack: () => void;
}) {
  const [boardTitle, setBoardTitle] = useState('Board');
  const [role, setRole] = useState<BoardRole>('viewer');
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [showHistory, setShowHistory] = useState(false);
  const [versions, setVersions] = useState<SnapshotVersion[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareRole, setShareRole] = useState<'editor' | 'commenter' | 'viewer'>('editor');

  const {
    objects,
    cursors,
    status,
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
  }, [boardId]);

  const loadHistory = async () => {
    const res = await apiFetch<{ versions: SnapshotVersion[] }>(
      `/api/boards/${boardId}/history`
    );
    setVersions(res.versions);
  };

  const handleCreateCheckpoint = async () => {
    const label = window.prompt('Checkpoint name:', `Snapshot ${new Date().toLocaleTimeString()}`);
    if (label === null) return;
    await apiFetch(`/api/boards/${boardId}/history`, {
      method: 'POST',
      body: JSON.stringify({ label }),
    });
    await loadHistory();
  };

  const handleRestore = async (snapshotId: string) => {
    await apiFetch(`/api/boards/${boardId}/history/${snapshotId}/restore`, {
      method: 'POST',
    });
    await loadHistory();
  };

  const handleCreateShareLink = async () => {
    const res = await apiFetch<{ shareLink: { token: string } }>(
      `/api/boards/${boardId}/share-links`,
      {
        method: 'POST',
        body: JSON.stringify({ role: shareRole }),
      }
    );
    const url = `${window.location.origin}/?share=${res.shareLink.token}`;
    setShareUrl(url);
    await navigator.clipboard?.writeText(url).catch(() => {});
  };

  const tools: { id: ToolType; label: string; icon: React.ReactNode }[] = [
    { id: 'select', label: 'Select', icon: <MousePointer2 className="h-4 w-4" /> },
    { id: 'hand', label: 'Pan', icon: <Hand className="h-4 w-4" /> },
    { id: 'sticky', label: 'Sticky Note', icon: <StickyNote className="h-4 w-4" /> },
    { id: 'rect', label: 'Rectangle', icon: <Square className="h-4 w-4" /> },
    { id: 'ellipse', label: 'Ellipse', icon: <Circle className="h-4 w-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="h-4 w-4" /> },
    { id: 'connector', label: 'Connector', icon: <ArrowRight className="h-4 w-4" /> },
    { id: 'frame', label: 'Frame', icon: <Frame className="h-4 w-4" /> },
  ];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-50">
      {/* Top Bar */}
      <header className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 shadow-sm backdrop-blur">
          <button
            onClick={onBack}
            className="text-sm font-bold tracking-tight text-indigo-600 hover:text-indigo-700"
          >
            Mirro
          </button>
          <span className="text-slate-300">/</span>
          <span className="text-sm font-semibold text-slate-800">{boardTitle}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 capitalize">
            {role}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
              status === 'connected'
                ? 'bg-emerald-50 text-emerald-700'
                : status === 'connecting'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-rose-50 text-rose-700'
            }`}
          >
            {status === 'connected' ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            {status}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 shadow-sm backdrop-blur">
          <span className="text-xs text-slate-500">
            {objects.length} objects · {cursors.length + 1} online
          </span>
          <button
            onClick={() => {
              const next = !showHistory;
              setShowHistory(next);
              if (next) void loadHistory();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <History className="h-3.5 w-3.5" />
            History
          </button>
          {canAdmin(role) && (
            <div className="flex items-center gap-1">
              <select
                value={shareRole}
                onChange={(e) => setShareRole(e.target.value as 'editor' | 'commenter' | 'viewer')}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
              >
                <option value="editor">Editor</option>
                <option value="commenter">Commenter</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                onClick={handleCreateShareLink}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            </div>
          )}
        </div>
      </header>

      {shareUrl && (
        <div className="absolute top-16 right-3 z-30 w-80 rounded-xl border border-indigo-200 bg-white p-3 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              Share link copied! ({shareRole})
            </span>
            <button
              onClick={() => setShareUrl(null)}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              Close
            </button>
          </div>
          <input
            readOnly
            value={shareUrl}
            onClick={(e) => e.currentTarget.select()}
            className="mt-2 w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600"
          />
        </div>
      )}

      {/* Left Toolbar */}
      <aside className="absolute left-3 top-1/2 z-20 -translate-y-1/2 flex flex-col gap-1 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-md backdrop-blur">
        {tools.map((t) => {
          const disabled = !canEdit(role) && t.id !== 'select' && t.id !== 'hand';
          return (
            <button
              key={t.id}
              disabled={disabled}
              title={t.label}
              onClick={() => setActiveTool(t.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
                activeTool === t.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : disabled
                    ? 'text-slate-300 cursor-not-allowed'
                    : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t.icon}
            </button>
          );
        })}
        <div className="my-1 h-px bg-slate-200" />
        <button
          disabled={!canUndo || !canEdit(role)}
          onClick={undo}
          title="Undo"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:text-slate-300"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          disabled={!canRedo || !canEdit(role)}
          onClick={redo}
          title="Redo"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 disabled:text-slate-300"
        >
          <Redo2 className="h-4 w-4" />
        </button>
      </aside>

      {/* Version History Drawer */}
      {showHistory && (
        <aside className="absolute right-3 top-16 bottom-16 z-20 w-72 flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-800">Version History</h3>
            {canEdit(role) && (
              <button
                onClick={handleCreateCheckpoint}
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
              >
                + Checkpoint
              </button>
            )}
          </div>
          <div className="mt-3 flex-1 overflow-y-auto space-y-2">
            {versions.length === 0 && (
              <p className="text-xs text-slate-400">No snapshots saved yet.</p>
            )}
            {versions.map((v) => (
              <div
                key={v.id}
                className="rounded-lg border border-slate-200 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>v{v.version} {v.label ? `· ${v.label}` : ''}</span>
                  {canEdit(role) && (
                    <button
                      onClick={() => handleRestore(v.id)}
                      className="text-indigo-600 hover:underline"
                    >
                      Restore
                    </button>
                  )}
                </div>
                <div className="mt-1 text-slate-400">
                  {new Date(v.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Zoom Controls */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm backdrop-blur">
        <button
          onClick={() => setZoom((z) => Math.max(0.15, z * 0.85))}
          className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
          className="px-2 text-xs font-medium text-slate-700"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={() => setZoom((z) => Math.min(4, z * 1.15))}
          className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
      </div>

      {/* Infinite Canvas */}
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
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    const urlBoard = params.get('boardId');
    if (urlToken) {
      setToken(urlToken);
    }

    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    apiFetch<{ user: User }>('/api/auth/me')
      .then(async (res) => {
        setUser(res.user);
        const shareToken = params.get('share');
        if (shareToken) {
          const joined = await apiFetch<{ boardId: string }>(
            `/api/share/${shareToken}/join`,
            { method: 'POST' }
          );
          setActiveBoardId(joined.boardId);
          window.history.replaceState({}, '', '/');
        } else if (urlBoard) {
          setActiveBoardId(urlBoard);
        }
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ workspaces: Workspace[] }>('/api/workspaces')
      .then((res) => {
        setWorkspaces(res.workspaces);
        if (res.workspaces.length > 0 && !activeWorkspaceId) {
          setActiveWorkspaceId(res.workspaces[0].id);
        }
      })
      .catch(console.error);
  }, [user, activeWorkspaceId]);

  useEffect(() => {
    if (!user || !activeWorkspaceId) return;
    apiFetch<{ boards: BoardSummary[] }>(`/api/workspaces/${activeWorkspaceId}/boards`)
      .then((res) => setBoards(res.boards))
      .catch(console.error);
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

  const handleCreateBoard = async () => {
    const title = window.prompt('Board title:', 'Sprint Retro');
    if (!title) return;
    const res = await apiFetch<{ board: BoardSummary }>('/api/boards', {
      method: 'POST',
      body: JSON.stringify({ workspaceId: activeWorkspaceId, title }),
    });
    setBoards((prev) => [res.board, ...prev]);
    setActiveBoardId(res.board.id);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-slate-500">
        Loading Mirro...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mirro</h1>
          <p className="mt-1 text-sm text-slate-500">
            Realtime collaborative whiteboard with AI facilitator
          </p>

          <form onSubmit={handleAuth} className="mt-6 space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  placeholder="Alex Rivera"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                placeholder="alex@company.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                placeholder="••••••••"
              />
            </div>
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {authMode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <button
            onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            className="mt-4 w-full text-center text-xs text-indigo-600 hover:underline"
          >
            {authMode === 'login'
              ? "Don't have an account? Register"
              : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    );
  }

  if (activeBoardId) {
    return (
      <BoardView
        boardId={activeBoardId}
        user={user}
        onBack={() => setActiveBoardId(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-xl font-bold text-indigo-600">Mirro</span>
          <select
            value={activeWorkspaceId ?? ''}
            onChange={(e) => setActiveWorkspaceId(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-600">{user.name}</span>
          <button
            onClick={() => {
              setToken(null);
              setUser(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Boards</h2>
          <button
            onClick={handleCreateBoard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Board
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((b) => (
            <button
              key={b.id}
              onClick={() => setActiveBoardId(b.id)}
              className="group rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 group-hover:text-indigo-600">
                  {b.title}
                </span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs capitalize text-slate-600">
                  {b.role}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Updated {new Date(b.updated_at).toLocaleDateString()}
              </p>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

export default App;
