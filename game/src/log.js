// Starfall Survey — log.js
// The discovery log: every scan writes one dated line, and the panel shows
// the latest six. The log is what proves a survey happened.

export function createLog() {
  return {
    entries: [],
    add(clockLeft, text) {
      const total = Math.max(0, Math.round(clockLeft));
      const mm = String(Math.floor(total / 60)).padStart(2, '0');
      const ss = String(total % 60).padStart(2, '0');
      this.entries.push({ stamp: `T-${mm}:${ss}`, text });
      if (this.entries.length > 40) this.entries.shift();
    },
    latest(count) {
      return this.entries.slice(-count);
    },
    count() {
      return this.entries.length;
    },
  };
}
