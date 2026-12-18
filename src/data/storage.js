import { createInitialData } from './sampleData.js';

const STORAGE_KEY = 'splitlkr_data_v1';

/**
 * Local-First Storage Adapter
 *
 * Notice how all persistence lives in one tiny file!
 * In Stage 2 (Cloud Sync), we only need to swap or sync this adapter with Supabase/Firebase
 * without touching our UI or math engine.
 */

export function loadAppData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialData();
      saveAppData(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.groups) || !Array.isArray(parsed.expenses)) {
      const seed = createInitialData();
      saveAppData(seed);
      return seed;
    }
    return {
      version: 1,
      groups: parsed.groups,
      expenses: parsed.expenses,
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
    };
  } catch {
    return createInitialData();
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
