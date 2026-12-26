import React, { useState } from 'react';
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E2DFD7] bg-white p-6 shadow-xl animate-fade-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E2DFD7] pb-3">
          <h2 className="font-editorial text-2xl text-[#161618]">Profile &amp; Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close profile"
            className="rounded-lg p-1 text-[#65635D] hover:bg-[#EFECE4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#161618]">Full name</label>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 outline-none focus:border-[#D94E28]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-[#161618]">Role</label>
              <input
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="UX Researcher"
                className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 outline-none focus:border-[#D94E28]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#161618]">Organization</label>
              <input
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Design Lab"
                className="mt-1 w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 outline-none focus:border-[#D94E28]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#161618]">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell your team what you focus on..."
              className="mt-1 w-full resize-none rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] p-2.5 outline-none focus:border-[#D94E28]"
            />
          </div>
          <div className="rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 text-[11px] text-[#65635D]">
            {user.email} · {workspaceCount} workspace(s) · {boardCount} board(s)
          </div>
          {error && <p className="rounded-lg bg-rose-50 p-2 text-rose-700">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#D94E28] py-2 font-semibold text-white hover:bg-[#BF411E] disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="mt-5 space-y-2.5 border-t border-[#E2DFD7] pt-4 text-xs"
        >
          <div className="font-semibold text-[#161618]">Change Password</div>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 outline-none"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full rounded-xl border border-[#E2DFD7] bg-[#F6F4EF] px-3 py-2 outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl border border-[#E2DFD7] py-2 font-semibold text-[#161618] hover:bg-[#EFECE4]"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};
