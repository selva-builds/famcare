// A pretend WhatsApp: the real chat code with its own clock and memory. Used by the demo, the terminal chat and the tests.
import { handle, newChat, onTimer, type Chat, type Lang, type Note, type Result, type Saved, type Timer } from "./conversation.ts";
import type { Out } from "./messages.ts";
import type { Told } from "./profile.ts";
import type { Report } from "./photo.ts";

export type Line = { from: "parent" | "famcare"; text: string; buttons?: string[]; at: string };
export class Practice {
  chat: Chat; t: number; saved: Saved[] = []; notes: (Note & { at: string })[] = []; timers: (Timer & { due: number })[] = []; lines: Line[] = []; reports: Report[] = [];
  last = ""; buttons: string[] = []; erased = false;
  constructor(parent = "Meena", child = "Arun", start = Date.parse("2026-12-19T04:00:00Z"), told?: Told, lang?: Lang) { this.chat = newChat(parent, child, told, lang); this.t = start; }
  private use(r: Result) {
    const at = new Date(this.t).toISOString();
    this.chat = JSON.parse(JSON.stringify(r.chat)); // as it would be after a trip through the database
    if (r.erase) { this.erased = true; this.saved = []; this.notes = []; }
    if (r.erase) this.reports = [];
    this.reports.push(...(r.reports ?? []));
    this.saved.push(...r.save); this.notes.push(...r.notes.map(n => ({ ...n, at }))); this.timers.push(...r.timers.map(x => ({ ...x, due: this.t + x.minutes * 60_000 })));
    this.lines.push(...r.replies.map((o: Out) => ({ from: "famcare" as const, ...o, at })));
    this.last = r.replies.map(o => o.text).join("\n---\n"); this.buttons = r.replies.at(-1)?.buttons ?? [];
  }
  say(...texts: string[]) {
    for (const text of texts) {
      this.lines.push({ from: "parent", text, at: new Date(this.t).toISOString() });
      this.use(handle(this.chat, { text, now: new Date(this.t), past: this.saved.map(s => ({ reading: s.reading, takenOn: s.takenOn })) }));
    }
    return this;
  }
  // A report the AI read from a photo arrives.
  report(report: Report) { this.lines.push({ from: "parent", text: "(photo of a report)", at: new Date(this.t).toISOString() }); this.use(handle(this.chat, { report, now: new Date(this.t) })); return this; }
  wait(minutes: number) {
    const end = this.t + minutes * 60_000;
    for (;;) {
      this.timers.sort((a, b) => a.due - b.due);
      if (!this.timers.length || this.timers[0].due > end) break;
      const x = this.timers.shift()!; this.t = x.due;
      const r = onTimer(this.chat, x, new Date(this.t)); if (r) this.use(r);
    }
    this.t = end; return this;
  }
}
