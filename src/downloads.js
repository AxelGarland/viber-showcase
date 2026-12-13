// The one download on the page: a ZIP of the whole assignment, set in content/downloads.json ("assignment").
// A missing or unsafe link gives null, and the page shows the button disabled.
function safe(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try { const u = new URL(url.trim()); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null; }
  catch { return null; }
}

export function assignmentUrl(json = {}) {
  return safe(json.assignment) || safe(json.everything); // "everything" was the old key for the same ZIP
}
