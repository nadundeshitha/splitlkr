import { createInitialData } from './sampleData.js';

const STORAGE_KEY = 'splitlkr_data_v1';

export function createEmptyData() {
  return {
    version: 1,
    groups: [],
    expenses: [],
    activities: [],
  };
}

/**
 * Detect if stored data is ONLY the untouched old v1 demo seed
 * so existing testers who haven't added their own groups yet also get a clean slate.
 */
function isUntouchedDemoSeed(parsed) {
  if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.expenses)) {
    return false;
  }
  const demoGroupIds = new Set(['grp_ella_trip', 'grp_boarding']);
  const demoExpIds = new Set(['exp_1', 'exp_2', 'exp_3', 'exp_4', 'exp_5', 'exp_6', 'exp_7']);
  return (
    parsed.groups.length === 2 &&
    parsed.expenses.length === 7 &&
    parsed.groups.every((g) => demoGroupIds.has(g.id)) &&
    parsed.expenses.every((e) => demoExpIds.has(e.id))
  );
}

/**
 * Local-First Storage Adapter
 *
 * Notice how all persistence lives in one tiny file!
 * Starts completely clean on first open — no random demo groups unless requested.
 */
export function loadAppData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyData();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.expenses)) {
      return createEmptyData();
    }
    if (isUntouchedDemoSeed(parsed)) {
      const empty = createEmptyData();
      saveAppData(empty);
      return empty;
    }
    return {
      version: 1,
      groups: parsed.groups,
      expenses: parsed.expenses,
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    return createEmptyData();
  }
}

export function saveAppData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Failed to save to localStorage (maybe image too large?):', err);
    return false;
  }
}

export function resetToSampleData() {
  const seed = createInitialData();
  saveAppData(seed);
  return seed;
}

export function validateBackupJSON(jsonString) {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.expenses)) {
      return { data: null, error: 'Invalid SplitLKR backup file (missing groups or expenses).' };
    }
    return {
      data: {
        version: 1,
        groups: parsed.groups,
        expenses: parsed.expenses,
        activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      },
      error: null,
    };
  } catch {
    return { data: null, error: 'Could not parse JSON file. Make sure it is a valid SplitLKR backup.' };
  }
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
