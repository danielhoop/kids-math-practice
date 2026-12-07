import { t } from "./i18n/messages";
import { PracticeClock, historyTrophies } from "./domain/clock";
import { dialog } from "./dialog";
import type { Clock, Profile } from "./storage/repository";

type Kind = Clock["kind"];
const clockName = (kind: Kind) =>
  kind === "timer" ? t("Timer") : t("Stopwatch");
const format = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export class ClockUI {
  private controller: PracticeClock | null = null;
  private lastSaved = 0;
  private baseline: Clock | null = null;
  constructor(
    private app: HTMLElement,
    private profile: () => Profile,
    private save: (fn: (p: Profile) => void, retry?: boolean) => boolean,
    private home: () => void,
    private writable: () => boolean,
    private back: (action: () => void) => void,
  ) {
    setInterval(() => {
      if (
        this.controller &&
        !this.expire() &&
        performance.now() - this.lastSaved >= 10000
      )
        this.checkpoint();
      this.renderClock();
    }, 250);
  }

  restore(owned = true): void {
    const stored = owned ? this.profile().clock : null;
    this.baseline = stored ? { ...stored } : null;
    this.controller = stored ? new PracticeClock(stored) : null;
    this.lastSaved = performance.now();
    this.renderClock();
  }

  private renderClock(): void {
    const element = document.querySelector<HTMLElement>("#clock-display");
    if (!element) return;
    element.textContent = this.controller
      ? `${clockName(this.controller.clock.kind)} ${format(this.controller.displaySeconds())}`
      : "";
  }

  private snapshot(): Clock | null {
    const clock = this.controller?.clock;
    return clock ? { ...clock, elapsed: Math.round(clock.elapsed) } : null;
  }

  private merge(latest: Clock, snapshot: Clock, baseline: Clock): Clock {
    const elapsed = latest.elapsed + snapshot.elapsed - baseline.elapsed;
    return {
      ...latest,
      elapsed: Math.min(latest.duration ?? Number.MAX_SAFE_INTEGER, elapsed),
      correct: latest.correct + snapshot.correct - baseline.correct,
      total: latest.total + snapshot.total - baseline.total,
    };
  }

  private checkpoint(): void {
    const snapshot = this.snapshot(),
      baseline = this.baseline;
    if (!snapshot || !baseline) return;
    if (
      snapshot.elapsed !== baseline.elapsed ||
      snapshot.total !== baseline.total
    ) {
      this.save((p) => {
        if (p.clock?.id === snapshot.id)
          p.clock = this.merge(p.clock, snapshot, baseline);
      });
      this.baseline = snapshot;
    }
    this.lastSaved = performance.now();
  }

  pause(): void {
    this.controller?.pause();
    if (!this.expire()) this.checkpoint();
  }

  input(): void {
    if (!this.expire()) this.controller?.input();
    this.renderClock();
  }

  renew(): void {
    if (!this.expire()) this.controller?.renew();
  }

  submit(correct: boolean): void {
    if (!this.expire() && this.controller && !this.controller.submit(correct))
      this.expire();
    this.renderClock();
  }

  private expire(): boolean {
    if (!this.controller?.settle()) return false;
    this.finish(null);
    dialog({
      title: t("Time is up!"),
      body: "",
      priority: 3,
      mandatory: true,
      actions: [{ label: t("Continue"), run: () => {} }],
    });
    return true;
  }

  private finish(replacement: Clock | null, minutes?: number): boolean {
    this.controller?.pause();
    const snapshot = this.snapshot(),
      baseline = this.baseline;
    const id = snapshot?.id,
      finishedAt = Date.now();
    const saved = this.save(
      (p) => {
        if ((p.clock?.id ?? undefined) !== id) return;
        if (snapshot && baseline && p.clock) {
          const settled = this.merge(p.clock, snapshot, baseline);
          if (settled.elapsed > 1000 && !p.history.some((h) => h.id === id))
            p.history.push({ ...settled, finishedAt });
        }
        p.clock = replacement;
        if (minutes !== undefined) p.timerMinutes = minutes;
      },
      replacement ? false : true,
    );
    if (saved || !replacement) {
      this.controller = replacement ? new PracticeClock(replacement) : null;
      this.baseline = replacement ? { ...replacement } : null;
    }
    this.lastSaved = performance.now();
    this.renderClock();
    return saved;
  }

  open(kind: Kind): void {
    this.back(this.home);
    const p = this.profile();
    const canWrite = this.writable();
    const startMarkup =
      kind === "timer"
        ? `<form id="start"><label>${t("Minutes")} <input name="minutes" type="number" min="1" max="1440" value="${p.timerMinutes}" required></label><button>${t("Start timer")}</button></form>`
        : `<button id="start-watch">${t("Start stopwatch")}</button>`;
    this.app.innerHTML = `<button id="back">${t("← Home")}</button><h1>${clockName(kind)}</h1>${canWrite ? startMarkup : ""}
      <p id="clock-display"></p>${canWrite && this.controller ? `<button id="stop">${t("Stop current clock")}</button>` : ""}
      <button id="history">${t("History")}</button>`;
    this.app.querySelector<HTMLButtonElement>("#back")!.onclick = this.home;
    this.app.querySelector<HTMLButtonElement>("#history")!.onclick = () =>
      this.history(kind);
    const stop = this.app.querySelector<HTMLButtonElement>("#stop");
    if (stop)
      stop.onclick = () => {
        if (!this.expire()) this.finish(null);
        this.open(kind);
      };
    const start = (minutes: number) => {
      this.expire();
      const arm = () => {
        const clock: Clock = {
          id: crypto.randomUUID(),
          kind,
          duration: kind === "timer" ? minutes * 60000 : null,
          elapsed: 0,
          correct: 0,
          total: 0,
        };
        if (this.finish(clock, kind === "timer" ? minutes : undefined))
          this.home();
      };
      if (this.controller)
        dialog({
          title: t("Replace the current clock?"),
          body: "",
          priority: 1,
          actions: [
            { label: t("Keep current clock"), run: () => {} },
            { label: t("Replace"), run: arm },
          ],
        });
      else arm();
    };
    const form = this.app.querySelector<HTMLFormElement>("#start");
    if (form)
      form.onsubmit = (event) => {
        event.preventDefault();
        start(Number(new FormData(form).get("minutes")));
      };
    const watch = this.app.querySelector<HTMLButtonElement>("#start-watch");
    if (watch) watch.onclick = () => start(0);
    this.renderClock();
  }

  private history(kind: Kind): void {
    this.back(() => this.open(kind));
    const profile = this.profile();
    const rows = [...profile.history].sort(
      (a, b) => b.finishedAt - a.finishedAt || a.id.localeCompare(b.id),
    );
    const date = new Intl.DateTimeFormat(profile.settings.language, {
      dateStyle: "medium",
      timeStyle: "short",
    });
    this.app.innerHTML = `<button id="back">${t("← Back")}</button><h1>${t("History")}</h1>${
      rows.length
        ? `<ol>${rows.map((row) => `<li>${date.format(row.finishedAt)} · ${clockName(row.kind)} · ${format(Math.floor(row.elapsed / 1000))} · ${row.correct}/${row.total} ${"🏆".repeat(historyTrophies(row.correct, row.total))}</li>`).join("")}</ol>`
        : `<p>${t("No completed sessions yet.")}</p>`
    }`;
    this.app.querySelector<HTMLButtonElement>("#back")!.onclick = () =>
      this.open(kind);
  }
}
