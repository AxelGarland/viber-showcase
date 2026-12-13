// Pure parts of the chat mock-up, kept apart from the DOM so they can be tested.

// One keyboard tab per pack, holding only the stickers that exist. The tab icon is the pack's first sticker.
export function chatPacks(manifest) {
  return manifest.packs.map(p => {
    const stickers = p.stickers.filter(s => s.src).map(s => ({ n: s.n, src: s.src }));
    return { id: p.id, name: p.name, tint: p.tint, icon: stickers[0]?.src ?? null, stickers };
  });
}

// Messages in the thread, oldest first. add() returns whatever fell off the top.
export function createThread(cap = 40) {
  const list = [];
  return {
    add(msg) { list.push(msg); return list.length > cap ? list.splice(0, list.length - cap) : []; },
    list() { return list.slice(); },
  };
}

export function clockTime(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
