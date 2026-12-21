import React, { useState } from 'react';
import { X, Plus, Trash2, Users, LogOut, Landmark, Target } from 'lucide-react';
import { GROUP_TYPES, AVATAR_COLORS, GroupTypeIcon } from '../data/constants.jsx';
import { generateId } from '../data/storage.js';
import Avatar from './Avatar.jsx';

export default function CreateGroupModal({
  existingGroup,
  isCloudMode = false,
  defaultMemberName = 'You',
  onClose,
  onSave,
  onDeleteGroup,
  onLeaveGroup,
}) {
  const isEditing = Boolean(existingGroup);

  const [name, setName] = useState(existingGroup?.name || '');
  const [type, setType] = useState(existingGroup?.type || 'trip');
  const [budget, setBudget] = useState(
    existingGroup?.budget > 0 ? String(existingGroup.budget) : ''
  );
  const [members, setMembers] = useState(
    existingGroup?.members ||
      (isCloudMode
        ? [
            {
              id: generateId('m'),
              name: defaultMemberName || 'You',
              color: AVATAR_COLORS[0],
              paymentInfo: '',
              isMe: true,
            },
          ]
        : [
            {
              id: generateId('m'),
              name: defaultMemberName || 'You',
              color: AVATAR_COLORS[0],
              paymentInfo: '',
              isMe: true,
            },
            { id: generateId('m'), name: '', color: AVATAR_COLORS[1], paymentInfo: '' },
          ])
  );
  const [expandedPaymentId, setExpandedPaymentId] = useState(null);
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
        paymentInfo: '',
      },
    ]);
    setNewMemberName('');
    setError('');
  };

  const handleUpdateMember = (id, patch) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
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
      setError('Please enter a group name.');
      return;
    }
    const cleanedMembers = members
      .map((m) => ({
        ...m,
        name: m.name.trim(),
        paymentInfo: (m.paymentInfo || '').trim(),
      }))
      .filter((m) => m.name.length > 0);

    if (cleanedMembers.length < 1) {
      setError('Enter your name to create the group.');
      return;
    }

    const budgetNum = Number(budget);
    const parsedBudget = Number.isFinite(budgetNum) && budgetNum > 0 ? Math.round(budgetNum * 100) / 100 : null;

    onSave({
      id: existingGroup?.id || generateId('grp'),
      name: name.trim(),
      type,
      budget: parsedBudget,
      simplifyDebts: existingGroup ? existingGroup.simplifyDebts : true,
      inviteCode: existingGroup?.inviteCode,
      createdAt: existingGroup?.createdAt || new Date().toISOString(),
      members: cleanedMembers,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400">
              <Users className="w-4 h-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isEditing ? 'Group Settings' : 'New Group'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Group Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g., Weekend Trip, Shared Apartment, Dinner"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-teal-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
              Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GROUP_TYPES.map((gt) => (
                <button
                  key={gt.id}
                  type="button"
                  onClick={() => setType(gt.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition cursor-pointer ${
                    type === gt.id
                      ? 'border-teal-500 bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <GroupTypeIcon type={gt.id} className="w-5 h-5" />
                  <span className="mt-1.5 text-xs font-semibold">{gt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Optional Group Budget */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              <Target className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Group Budget (optional)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                Rs.
              </span>
              <input
                type="number"
                step="100"
                min="0"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g., 50000 (leave blank for no limit)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white tabular-nums focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Members + Optional Bank / Payment Info */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Members ({members.filter((m) => m.name.trim()).length})
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
              Tap the bank icon on any member to save optional bank or payment details for 1-tap copy.
            </p>
            <div className="space-y-2.5">
              {members.map((m, idx) => {
                const hasPayment = Boolean((m.paymentInfo || '').trim());
                const showPayInput = expandedPaymentId === m.id || hasPayment;

                return (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Avatar name={m.name || `M${idx + 1}`} color={m.color} size="sm" />
                      <input
                        type="text"
                        value={m.name}
                        onChange={(e) => handleUpdateMember(m.id, { name: e.target.value })}
                        placeholder={idx === 0 ? 'Your name' : `Member ${idx + 1} name`}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-white focus:border-teal-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPaymentId((prev) => (prev === m.id ? null : m.id))
                        }
                        className={`rounded-lg p-2 transition cursor-pointer ${
                          hasPayment || expandedPaymentId === m.id
                            ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-400'
                            : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600'
                        }`}
                        title="Add bank or payment details"
                      >
                        <Landmark className="w-4 h-4" />
                      </button>
                      {!m.isMe && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 cursor-pointer"
                          title="Remove member"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {showPayInput && (
                      <div className="pl-10">
                        <input
                          type="text"
                          value={m.paymentInfo || ''}
                          onChange={(e) =>
                            handleUpdateMember(m.id, { paymentInfo: e.target.value })
                          }
                          placeholder="Bank name & account no. or LankaQR / FriMi note"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:border-teal-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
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
                placeholder="Add member name..."
                className="flex-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm text-slate-800 dark:text-white focus:border-teal-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddMember}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-700 px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {isEditing && isCloudMode && onLeaveGroup && existingGroup.members.length > 1 && (
                <button
                  type="button"
                  onClick={() => onLeaveGroup(existingGroup.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Leave
                </button>
              )}
              {isEditing && onDeleteGroup && (
                <button
                  type="button"
                  onClick={() => onDeleteGroup(existingGroup.id)}
                  className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 cursor-pointer"
                >
                  Delete
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                {isEditing ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
