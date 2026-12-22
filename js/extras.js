// Moods and DNF reasons: the lists you pick from (moods can be changed in Settings)
import { lib } from './store.js?v=202612011845';

// your starting moods (change them any time in Settings › Your moods)
export const DEFAULT_MOODS = ['Butterflies', 'Yearning', 'Soft', 'Obsessed', 'Unhinged', 'Brain-rot', 'Spicy', 'Heartbroken', 'Sobbing', 'Betrayed', 'Haunted', 'Bittersweet', 'Rage-reading', 'Angry', 'Unsettled', 'Morally grey brain', 'Comfort read', 'Catfished by the blurb', 'Annoyed', 'Meh', 'Disappointed', 'Bored', 'Confused'];
export const DNF_WHY = ['Too slow', 'The ick', 'The writing', 'Wrong time', 'Not for me', 'Too dark', 'Bored', 'Lost the thread'];
export const moodList = () => {
  const s = lib().settings?.moods;
  return Array.isArray(s) && s.length ? s : DEFAULT_MOODS;
};
// one soft colour per mood, picked from a palette that sits well in every theme (no yellow)
const MOOD_COLS = ['#c2185b', '#9b6fd6', '#4aa3a0', '#e8a0bf', '#5b7fd6', '#d46a8c', '#7d4fa8', '#3f8f7a', '#b05aa0', '#6f8fbf', '#e07a9a', '#8a6fc4'];
export const moodColour = (m) => {
  const all = moodList(); let i = all.findIndex((x) => x.toLowerCase() === String(m).toLowerCase());
  if (i < 0) { i = 0; for (const c of String(m)) i = (i * 31 + c.charCodeAt(0)) % MOOD_COLS.length; }
  return MOOD_COLS[i % MOOD_COLS.length];
};
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
