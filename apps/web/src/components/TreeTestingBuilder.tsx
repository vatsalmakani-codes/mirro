import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FolderTree, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { MindoraSelect, Tooltip } from './ui';

export interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

export interface TreeTask {
  id: string;
  prompt: string;
  correctNodeId: string;
  correctNodeIds?: string[];
}

export const DEFAULT_LOAN_TREE: TreeNode = {
  id: 'root',
  label: 'Loan Management App',
  children: [
    { id: 'dashboard', label: 'Dashboard' },
    {
      id: 'my-loans',
      label: 'My Loans',
      children: [
        { id: 'active-loans', label: 'Active Loans' },
        { id: 'loan-history', label: 'Loan History' },
        { id: 'loan-statements', label: 'Loan Statements' },
      ],
    },
    {
      id: 'payments',
      label: 'Payments',
      children: [
        { id: 'pay-emi', label: 'Pay EMI' },
        { id: 'payment-history', label: 'Payment History' },
        { id: 'due-payments', label: 'Due Payments' },
      ],
    },
    {
      id: 'documents',
      label: 'Documents',
      children: [
        { id: 'upload-documents', label: 'Upload Documents' },
        { id: 'download-documents', label: 'Download Documents' },
      ],
    },
    {
      id: 'profile',
      label: 'Profile',
      children: [
        { id: 'personal-details', label: 'Personal Details' },
        { id: 'bank-details', label: 'Bank Details' },
      ],
    },
  ],
};

export const DEFAULT_LOAN_TASKS: TreeTask[] = [
  {
    id: 'task-1',
    prompt: 'You need to check how much EMI you have already paid. Where would you go?',
    correctNodeId: 'payment-history',
  },
  {
    id: 'task-2',
    prompt: 'You want to download your previous loan statement. Where would you look?',
    correctNodeId: 'loan-statements',
  },
  {
    id: 'task-3',
    prompt: 'You need to update your bank details for repayments. Where would you go?',
    correctNodeId: 'bank-details',
  },
];

export function flattenTreeOptions(
  node: TreeNode,
  prefix: string[] = []
): Array<{ value: string; label: string }> {
  const out: Array<{ value: string; label: string }> = [];
  for (const child of node.children ?? []) {
    const path = [...prefix, child.label];
    out.push({ value: child.id, label: path.join(' → ') });
    if (child.children && child.children.length > 0) {
      out.push(...flattenTreeOptions(child, path));
    }
  }
  return out;
}

export function findNodePath(node: TreeNode, targetId: string, trail: string[] = []): string[] | null {
  const current = [...trail, node.label];
  if (node.id === targetId) return current;
  for (const child of node.children ?? []) {
    const found = findNodePath(child, targetId, current);
    if (found) return found;
  }
  return null;
}

function updateNodeInTree(
  node: TreeNode,
  targetId: string,
  updater: (n: TreeNode) => TreeNode
): TreeNode {
  if (node.id === targetId) return updater(node);
  return {
    ...node,
    children: node.children?.map((c) => updateNodeInTree(c, targetId, updater)),
  };
}

function removeNodeFromTree(node: TreeNode, targetId: string): TreeNode {
  return {
    ...node,
    children: (node.children ?? [])
      .filter((c) => c.id !== targetId)
      .map((c) => removeNodeFromTree(c, targetId)),
  };
}

interface TreeStructureEditorProps {
  tree: TreeNode;
  onChange: (next: TreeNode) => void;
}

export const TreeStructureEditor: React.FC<TreeStructureEditorProps> = ({ tree, onChange }) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ root: true });
  const [addingUnder, setAddingUnder] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');

  const handleAddChild = (parentId: string) => {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    const childId = `node-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    onChange(
      updateNodeInTree(tree, parentId, (n) => ({
        ...n,
        children: [...(n.children ?? []), { id: childId, label: trimmed }],
      }))
    );
    setExpanded((prev) => ({ ...prev, [parentId]: true }));
    setNewLabel('');
    setAddingUnder(null);
  };

  const renderNode = (node: TreeNode, depth = 0) => {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isOpen = expanded[node.id] ?? depth < 2;
    const isRoot = depth === 0;

    return (
      <div key={node.id} className="select-none">
        <div
          className="group flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs hover:bg-[#F4F5FF]"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
        >
          <button
            type="button"
            onClick={() => setExpanded((prev) => ({ ...prev, [node.id]: !isOpen }))}
            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded text-[#777A91] ${
              hasChildren ? 'hover:bg-[#E8E9FF]' : 'opacity-30'
            }`}
          >
            {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>

          <input
            value={node.label}
            onChange={(e) =>
              onChange(updateNodeInTree(tree, node.id, (n) => ({ ...n, label: e.target.value })))
            }
            aria-label={`Node label for ${node.label}`}
            className={`min-w-0 flex-1 rounded bg-transparent px-1.5 py-0.5 text-xs outline-none focus:bg-white focus:ring-1 focus:ring-[#5146C8] ${
              isRoot ? 'font-bold text-[#5146C8]' : hasChildren ? 'font-semibold text-[#17182D]' : 'text-[#17182D]'
            }`}
          />

          <Tooltip content="Add child item">
            <button
              type="button"
              onClick={() => {
                setAddingUnder(node.id);
                setNewLabel('');
                setExpanded((prev) => ({ ...prev, [node.id]: true }));
              }}
              className="rounded p-1 text-[#5146C8] opacity-70 hover:bg-[#E8E9FF] hover:opacity-100"
            >
              <Plus className="h-3 w-3" />
            </button>
          </Tooltip>

          {!isRoot && (
            <Tooltip content="Delete node">
              <button
                type="button"
                onClick={() => onChange(removeNodeFromTree(tree, node.id))}
                className="rounded p-1 text-[#777A91] opacity-60 hover:bg-rose-50 hover:text-rose-600 hover:opacity-100"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </Tooltip>
          )}
        </div>

        {addingUnder === node.id && (
          <div
            className="my-1 flex items-center gap-1.5"
            style={{ paddingLeft: `${(depth + 1) * 16 + 24}px` }}
          >
            <input
              autoFocus
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddChild(node.id);
                } else if (e.key === 'Escape') {
                  setAddingUnder(null);
                }
              }}
              placeholder="New category or page..."
              className="flex-1 rounded-lg border border-[#5146C8] bg-white px-2.5 py-1 text-xs outline-none"
            />
            <button
              type="button"
              onClick={() => handleAddChild(node.id)}
              className="rounded-lg bg-[#5146C8] px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              Add
            </button>
          </div>
        )}

        {isOpen && node.children?.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17182D]">
          <FolderTree className="h-3.5 w-3.5 text-[#249B70]" />
          Information Architecture Tree
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(structuredClone(DEFAULT_LOAN_TREE))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7F2] px-2 py-1 text-[11px] font-medium text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]"
          >
            <RotateCcw className="h-3 w-3" />
            Loan App Sample
          </button>
          <button
            type="button"
            onClick={() =>
              onChange({
                id: 'root',
                label: 'Home',
                children: [{ id: 'cat-1', label: 'Category 1', children: [{ id: 'page-1', label: 'Page 1' }] }],
              })
            }
            className="rounded-lg border border-[#E5E7F2] px-2 py-1 text-[11px] font-medium text-[#777A91] hover:bg-[#E8E9FF] hover:text-[#17182D]"
          >
            Blank Tree
          </button>
        </div>
      </div>
      <div className="max-h-56 overflow-y-auto rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/50 p-2">
        {renderNode(tree, 0)}
      </div>
    </div>
  );
};

interface TreeTaskBuilderProps {
  tree: TreeNode;
  tasks: TreeTask[];
  onChange: (next: TreeTask[]) => void;
}

export const TreeTaskBuilder: React.FC<TreeTaskBuilderProps> = ({ tree, tasks, onChange }) => {
  const nodeOptions = flattenTreeOptions(tree);
  const fallbackNodeId = nodeOptions[0]?.value ?? '';

  const addTask = () => {
    onChange([
      ...tasks,
      {
        id: `task-${Date.now().toString(36)}`,
        prompt: 'Where would you go to complete this task?',
        correctNodeId: fallbackNodeId,
      },
    ]);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#17182D]">
          Testing Tasks &amp; Expected Answers ({tasks.length})
        </span>
        <button
          type="button"
          onClick={addTask}
          className="inline-flex items-center gap-1 rounded-lg bg-[#E8E9FF] px-2.5 py-1 text-[11px] font-semibold text-[#5146C8] hover:bg-[#5146C8] hover:text-white transition"
        >
          <Plus className="h-3 w-3" />
          Add Task
        </button>
      </div>

      <div className="max-h-56 space-y-2.5 overflow-y-auto pr-0.5">
        {tasks.map((task, idx) => {
          const validTarget = nodeOptions.some((o) => o.value === task.correctNodeId)
            ? task.correctNodeId
            : fallbackNodeId;
          return (
            <div
              key={task.id}
              className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF]/50 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] font-bold uppercase text-[#5146C8]">
                  Task {idx + 1}
                </span>
                {tasks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onChange(tasks.filter((t) => t.id !== task.id))}
                    className="rounded p-1 text-[#777A91] hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
              <input
                required
                value={task.prompt}
                onChange={(e) =>
                  onChange(
                    tasks.map((t) => (t.id === task.id ? { ...t, prompt: e.target.value } : t))
                  )
                }
                placeholder="e.g., You need to check how much EMI you have already paid. Where would you go?"
                className="w-full rounded-lg border border-[#E5E7F2] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#5146C8]"
              />
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#777A91]">
                  Expected Correct Answer
                </label>
                <MindoraSelect
                  size="sm"
                  ariaLabel={`Expected answer for task ${idx + 1}`}
                  value={validTarget}
                  onChange={(val) =>
                    onChange(
                      tasks.map((t) => (t.id === task.id ? { ...t, correctNodeId: val } : t))
                    )
                  }
                  options={
                    nodeOptions.length > 0
                      ? nodeOptions
                      : [{ value: '', label: 'Add nodes to the tree first' }]
                  }
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
