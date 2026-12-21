import { supabase } from './supabaseClient.js';
import { generateId } from './storage.js';
import { AVATAR_COLORS } from './constants.js';

/**
 * Cloud Storage Adapter (Supabase Postgres + Realtime)
 *
 * Mirrors the exact data shape our React components already expect:
 *   { groups: [...], expenses: [...], activities: [...] }
 * Because we kept UI & Math cleanly separated from storage, plugging in
 * live multi-user cloud sync only requires mapping rows in this one file!
 */

export function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function mapExpenseRow(row) {
  return {
    id: row.id,
    groupId: row.group_id,
    description: row.description,
    amount: Number(row.amount),
    category: row.category,
    splitType: row.split_type,
    paidBy: row.paid_by || {},
    splits: row.splits || {},
    items: row.items || undefined,
    serviceChargePercent: Number(row.service_charge_percent || 0),
    taxPercent: Number(row.tax_percent || 0),
    paymentMethod: row.payment_method || undefined,
    date: row.date,
    notes: row.notes || '',
    receiptImage: row.receipt_image || undefined,
    isSettlement: Boolean(row.is_settlement),
  };
}

function toExpenseRow(exp, userId) {
  return {
    id: exp.id,
    group_id: exp.groupId,
    description: exp.description,
    amount: exp.amount,
    category: exp.category || 'general',
    split_type: exp.splitType || 'equal',
    paid_by: exp.paidBy || {},
    splits: exp.splits || {},
    items: exp.items || null,
    service_charge_percent: exp.serviceChargePercent || 0,
    tax_percent: exp.taxPercent || 0,
    payment_method: exp.paymentMethod || null,
    date: exp.date,
    notes: exp.notes || '',
    receipt_image: exp.receiptImage || null,
    is_settlement: Boolean(exp.isSettlement),
    created_by: userId,
  };
}

/**
 * Fetch all cloud groups, members, expenses, and activities the signed-in user belongs to.
 */
export async function fetchCloudData(userId) {
  if (!supabase || !userId) {
    return { groups: [], expenses: [], activities: [] };
  }

  const [groupsRes, membersRes, expensesRes, activitiesRes] = await Promise.all([
    supabase.from('groups').select('*').order('created_at', { ascending: false }),
    supabase.from('group_members').select('*').order('created_at', { ascending: true }),
    supabase.from('expenses').select('*').order('date', { ascending: false }),
    supabase.from('activities').select('*').order('timestamp', { ascending: false }).limit(200),
  ]);

  if (groupsRes.error) throw groupsRes.error;
  if (membersRes.error) throw membersRes.error;
  if (expensesRes.error) throw expensesRes.error;
  if (activitiesRes.error) throw activitiesRes.error;

  const membersByGroup = {};
  for (const m of membersRes.data || []) {
    if (!membersByGroup[m.group_id]) membersByGroup[m.group_id] = [];
    membersByGroup[m.group_id].push({
      id: m.id,
      name: m.name,
      color: m.color,
      paymentInfo: m.payment_info || '',
      userId: m.user_id,
      isMe: m.user_id === userId,
    });
  }

  const groups = (groupsRes.data || []).map((g) => ({
    id: g.id,
    name: g.name,
    type: g.type,
    simplifyDebts: Boolean(g.simplify_debts),
    budget: g.budget != null ? Number(g.budget) : null,
    inviteCode: g.invite_code,
    createdAt: g.created_at,
    members: membersByGroup[g.id] || [],
  }));

  const expenses = (expensesRes.data || []).map(mapExpenseRow);
  const activities = (activitiesRes.data || []).map((a) => ({
    id: a.id,
    groupId: a.group_id,
    type: a.type,
    text: a.text,
    timestamp: a.timestamp,
  }));

  return { groups, expenses, activities };
}

/**
 * Create or update a cloud group and sync its members list.
 */
export async function upsertCloudGroup(groupObj, userId, isEditing) {
  if (!supabase) throw new Error('Supabase is not configured.');

  const inviteCode = groupObj.inviteCode || generateInviteCode();

  if (!isEditing) {
    const { error: grpErr } = await supabase.from('groups').insert({
      id: groupObj.id,
      name: groupObj.name,
      type: groupObj.type,
      simplify_debts: groupObj.simplifyDebts,
      budget: groupObj.budget > 0 ? groupObj.budget : null,
      invite_code: inviteCode,
      created_by: userId,
    });
    if (grpErr) throw grpErr;

    const memberRows = groupObj.members.map((m, idx) => ({
      id: m.id,
      group_id: groupObj.id,
      user_id: m.isMe || idx === 0 ? userId : m.userId || null,
      name: m.name,
      color: m.color || AVATAR_COLORS[idx % AVATAR_COLORS.length],
      payment_info: m.paymentInfo || '',
    }));

    const { error: memErr } = await supabase.from('group_members').insert(memberRows);
    if (memErr) throw memErr;
  } else {
    const { error: grpErr } = await supabase
      .from('groups')
      .update({
        name: groupObj.name,
        type: groupObj.type,
        simplify_debts: groupObj.simplifyDebts,
        budget: groupObj.budget > 0 ? groupObj.budget : null,
      })
      .eq('id', groupObj.id);
    if (grpErr) throw grpErr;

    // Fetch existing members to detect removals vs additions/updates
    const { data: existingRows, error: fetchErr } = await supabase
      .from('group_members')
      .select('id')
      .eq('group_id', groupObj.id);
    if (fetchErr) throw fetchErr;

    const nextIds = new Set(groupObj.members.map((m) => m.id));
    const toDelete = (existingRows || []).filter((r) => !nextIds.has(r.id)).map((r) => r.id);

    if (toDelete.length > 0) {
      const { error: delErr } = await supabase
        .from('group_members')
        .delete()
        .in('id', toDelete);
      if (delErr) throw delErr;
    }

    const upsertRows = groupObj.members.map((m, idx) => ({
      id: m.id,
      group_id: groupObj.id,
      user_id: m.userId ?? (m.isMe ? userId : null),
      name: m.name,
      color: m.color || AVATAR_COLORS[idx % AVATAR_COLORS.length],
      payment_info: m.paymentInfo || '',
    }));

    const { error: upErr } = await supabase.from('group_members').upsert(upsertRows);
    if (upErr) throw upErr;
  }

  return { ...groupObj, inviteCode };
}

export async function toggleCloudSimplify(groupId, nextSimplify) {
  if (!supabase) return;
  const { error } = await supabase
    .from('groups')
    .update({ simplify_debts: nextSimplify })
    .eq('id', groupId);
  if (error) throw error;
}

export async function deleteCloudGroup(groupId) {
  if (!supabase) return;
  const { error } = await supabase.from('groups').delete().eq('id', groupId);
  if (error) throw error;
}

/**
 * Leave a cloud group without deleting it for other members.
 * Unlinks the user's account from their member row so historical expense balances stay intact.
 */
export async function leaveCloudGroup(groupId, userId, displayName) {
  if (!supabase || !userId) return;
  const { error } = await supabase
    .from('group_members')
    .update({ user_id: null })
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw error;

  await addCloudActivity(
    groupId,
    'group_updated',
    `${displayName || 'A member'} left the group`
  ).catch(() => {});
}

export async function upsertCloudExpense(expenseObj, userId) {
  if (!supabase) return;
  const { error } = await supabase
    .from('expenses')
    .upsert(toExpenseRow(expenseObj, userId));
  if (error) throw error;
}

export async function deleteCloudExpense(expenseId) {
  if (!supabase) return;
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  if (error) throw error;
}

export async function addCloudActivity(groupId, type, text) {
  if (!supabase) return;
  const { error } = await supabase.from('activities').insert({
    id: generateId('act'),
    group_id: groupId,
    type,
    text,
    timestamp: new Date().toISOString(),
  });
  if (error) throw error;
}

/**
 * Join an existing friend's group using a 6-character invite code (e.g., "ELLA92").
 */
export async function joinCloudGroupByCode(inviteCode, displayName) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const { data, error } = await supabase.rpc('join_group_by_code', {
    p_invite_code: inviteCode.trim().toUpperCase(),
    p_display_name: displayName.trim() || 'Friend',
    p_color: color,
  });
  if (error) throw error;
  return data; // { group_id, group_name, already_member }
}

/**
 * Upload an existing local group (plus all its expenses) into Cloud Sync in one click!
 */
export async function uploadLocalGroupToCloud(localGroup, localExpenses, userId) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const newGroupId = generateId('grp');
  const memberIdMap = {};

  const clonedMembers = localGroup.members.map((m) => {
    const newId = generateId('m');
    memberIdMap[m.id] = newId;
    return { ...m, id: newId };
  });

  const remapMap = (obj) => {
    const out = {};
    for (const [oldId, val] of Object.entries(obj || {})) {
      if (memberIdMap[oldId]) out[memberIdMap[oldId]] = val;
    }
    return out;
  };

  const createdGroup = await upsertCloudGroup(
    {
      ...localGroup,
      id: newGroupId,
      inviteCode: generateInviteCode(),
      members: clonedMembers,
    },
    userId,
    false
  );

  if (localExpenses.length > 0) {
    const rows = localExpenses.map((exp) =>
      toExpenseRow(
        {
          ...exp,
          id: generateId('exp'),
          groupId: newGroupId,
          paidBy: remapMap(exp.paidBy),
          splits: remapMap(exp.splits),
          items: exp.items
            ? exp.items.map((it) => ({
                ...it,
                assignedTo: (it.assignedTo || []).map((oldId) => memberIdMap[oldId]).filter(Boolean),
              }))
            : undefined,
        },
        userId
      )
    );
    const { error } = await supabase.from('expenses').insert(rows);
    if (error) throw error;
  }

  await addCloudActivity(
    newGroupId,
    'group_updated',
    `Uploaded "${localGroup.name}" to Cloud Sync (${localExpenses.length} expenses)`
  );

  return createdGroup;
}

/**
 * Subscribe to live changes across groups, members, expenses, and activities.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToCloudChanges(onChange) {
  if (!supabase) return () => {};

  const channel = supabase
    .channel('splitlkr-live-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'activities' }, onChange)
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
