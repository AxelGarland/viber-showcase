// Which packs are closed, tearing or open, and whether the scene should auto-open pack 1 for someone who just scrolls.
export const AUTO_OPEN_MS = 1500;

export function createGiftState({ packCount = 3 } = {}) {
  const states = Array(packCount).fill('closed');
  let wasTouched = false, autoDone = false;
  const check = i => { if (!Number.isInteger(i) || i < 0 || i >= packCount) throw new RangeError(`no pack ${i}`); };
  return {
    state(i) { check(i); return states[i]; },
    tear(i) { check(i); if (states[i] !== 'closed') return false; states[i] = 'tearing'; return true; },
    opened(i) { check(i); if (states[i] === 'tearing') states[i] = 'open'; },
    close(i) { check(i); states[i] = 'closed'; }, // also cancels a tear in progress
    touched() { wasTouched = true; },
    tick(msInPin) {
      if (wasTouched || autoDone || msInPin < AUTO_OPEN_MS) return null;
      autoDone = true;
      return states[0] === 'closed' ? 0 : null;
    },
  };
}
