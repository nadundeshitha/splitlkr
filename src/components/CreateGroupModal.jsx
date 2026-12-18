import React, { useState } from 'react';
import { X, Plus, Trash2, Users } from 'lucide-react';
import { GROUP_TYPES, AVATAR_COLORS } from '../data/constants.js';
import { generateId } from '../data/storage.js';
import Avatar from './Avatar.jsx';

export default function CreateGroupModal({
  existingGroup,
  isCloudMode = false,
  defaultMemberName = 'You',
  onClose,
  onSave,
  onDeleteGroup,
}) {
  const isEditing = Boolean(existingGroup);

  const [name, setName] = useState(existingGroup?.name || '');
  const [type, setType] = useState(existingGroup?.type || 'trip');
  const [members, setMembers] = useState(
    existingGroup?.members ||
      (isCloudMode
        ? [{ id: generateId('m'), name: defaultMemberName || 'You', color: AVATAR_COLORS[0], isMe: true }]
        : [
            { id: generateId('m'), name: defaultMemberName || 'You', color: AVATAR_COLORS[0], isMe: true },
            { id: generateId('m'), name: '', color: AVATAR_COLORS[1] },
          ])
  );
  const [newMemberName, setNewMemberName] = useState('');
  const [error, setError] = useState('');

  const handleAddMember = () => {
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    setMembers((prev) => [
      ...prev,
      {
        id: generateId('m'),
        name: trimmed,
        color: AVATAR_COLORS[prev.length % AVATAR_COLORS.length],
      },
    ]);
    setNewMemberName('');
    setError('');
  };

  const handleMemberNameChange = (id, val) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, name: val } : m)));
  };

  const handleRemoveMember = (id) => {
    if (members.length <= 1) {
      setError('A group needs at least 1 member.');
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a group name (e.g., "Mirissa Surf Trip").');
      return;
    }
    const cleanedMembers = members
      .map((m) => ({ ...m, name: m.name.trim() }))
      .filter((m) => m.name.length > 0);

    if (cleanedMembers.length < 1) {
      setError('Enter your name to create the group.');
      return;
    }

    onSave({
      id: existingGroup?.id || generateId('grp'),
      name: name.trim(),
      type,
      simplifyDebts: existingGroup ? existingGroup.simplifyDebts : true,
      createdAt: existingGroup?.createdAt || new Date().toISOString(),
      members: cleanedMembers,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-slate-900">
              {isEditing ? 'Edit Group & Members' : 'Create a New Group'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Group Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g., Mirissa Weekend Trip or Nugegoda Boarding"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Group Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GROUP_TYPES.map((gt) => (
                <button
                  key={gt.id}
                  type="button"
                  onClick={() => setType(gt.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition cursor-pointer ${
                    type === gt.id
                      ? 'border-teal-500 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xl">{gt.emoji}</span>
                  <span className="mt-1 text-xs font-bold">{gt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Members List */}
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Members ({members.filter((m) => m.name.trim()).length})
            </label>
            <p className="text-[11px] text-slate-500 mb-2">
              {isCloudMode
                ? 'Start with just yourself and share the invite link after creating — or add friends manually below.'
                : 'Add friends now or edit the group later to add more people.'}
            </p>
            <div className="space-y-2">
              {members.map((m, idx) => (
                <div key={m.id} className="flex items-center gap-2">
                  <Avatar name={m.name || `M${idx + 1}`} color={m.color} size="sm" />
                  <input
                    type="text"
                    value={m.name}
                    onChange={(e) => handleMemberNameChange(m.id, e.target.value)}
                    placeholder={idx === 0 ? 'Your name' : `Friend ${idx} name`}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                  {m.isMe && (
                    <span className="rounded-lg bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-700">
                      YOU
                    </span>
                  )}
                  {!m.isMe && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Remove member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Quick Add Member */}
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddMember();
                  }
                }}
                placeholder="Add another friend's name..."
                className="flex-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddMember}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-900 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
            {isEditing && onDeleteGroup ? (
              <button
                type="button"
                onClick={() => onDeleteGroup(existingGroup.id)}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                Delete Group
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-700 cursor-pointer"
              >
                {isEditing ? 'Save Changes' : 'Create Group'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
