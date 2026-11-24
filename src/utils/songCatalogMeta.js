/**
 * Shared catalog helpers for filtering, labels and stable ordering.
 *
 * Ordering is intentionally Easy -> Medium -> Hard -> Beta. Beta is a
 * release channel, so those charts sort after Hard regardless of their
 * internal difficulty score.
 */
const DIFFICULTY_RANK = { Easy: 0, Medium: 1, Hard: 2 };

export function getSongDifficulty(song) {
  if (song?.playability === 'needs-arrangement') return 'Hard';
  if (song?.difficulty) return song.difficulty;
  const text = `${song?.hint || ''} ${(song?.tags || []).join(' ')}`;
  if (/hard/i.test(text)) return 'Hard';
  if (/medium/i.test(text)) return 'Medium';
  return 'Easy';
}

export function getCatalogRank(song) {
  if (song?.releaseChannel === 'beta') return 3;
  return DIFFICULTY_RANK[getSongDifficulty(song)] ?? 1;
}

export function compareCatalogSongs(a, b) {
  const rankDiff = getCatalogRank(a) - getCatalogRank(b);
  if (rankDiff !== 0) return rankDiff;
  return (a.label || '').localeCompare(b.label || '');
}
