import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { apiFetch } from '../api';

export interface ProfileUser {
  id: string;
  email: string;
  name: string;
  bio?: string;
  role_title?: string;
  organization?: string;
}

interface ProfileModalProps {
  user: ProfileUser;
  workspaceCount: number;
  boardCount: number;
  onUpdated: (user: ProfileUser) => void;
  onNotify: (title: string, subtitle?: string) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  workspaceCount,
  boardCount,
  onUpdated,
  onNotify,
  onClose,
}) => {
  const [name, setName] = useState(user.name);
  const [roleTitle, setRoleTitle] = useState(user.role_title ?? '');
  const [organization, setOrganization] = useState(user.organization ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await apiFetch<{ user: ProfileUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          role_title: roleTitle,
          organization,
          bio,
        }),
      });
      onUpdated(res.user);
      onNotify('Your profile has been updated.', 'All changes have been saved to your account.');
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      onNotify('Password updated', 'Use your new password on next sign-in.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7F2] bg-white p-6 shadow-xl animate-fade-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E5E7F2] pb-3">
          <h2 className="font-editorial text-2xl text-[#17182D]">Profile &amp; Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close profile"
            className="rounded-lg p-1 text-[#777A91] hover:bg-[#E8E9FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#17182D]">Full name</label>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none focus:border-[#5146C8]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-[#17182D]">Role</label>
              <input
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="UX Researcher"
                className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none focus:border-[#5146C8]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#17182D]">Organization</label>
              <input
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Design Lab"
                className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none focus:border-[#5146C8]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#17182D]">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell your team what you focus on..."
              className="mt-1 w-full resize-none rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] p-2.5 outline-none focus:border-[#5146C8]"
            />
          </div>
          <div className="rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-[11px] text-[#777A91]">
            {user.email} · {workspaceCount} workspace(s) · {boardCount} board(s)
          </div>
          {error && <p className="rounded-lg bg-rose-50 p-2 text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#5146C8] py-2 font-semibold text-white hover:bg-[#4439B0] disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="mt-5 space-y-2.5 border-t border-[#E5E7F2] pt-4 text-xs"
        >
          <div className="font-semibold text-[#17182D]">Change Password</div>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl border border-[#E5E7F2] py-2 font-semibold text-[#17182D] hover:bg-[#E8E9FF]"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
};
