import type { Clock, HistoryRecord } from "../storage/repository";
/** Active time only: monotonic time advances at most to the idle deadline. */
export class PracticeClock {
  private started: number | null = null;
  private deadline = 0;
  constructor(
    public clock: Clock,
    private now: () => number = () => performance.now(),
  ) {}
  settle(): boolean {
    if (this.started === null) return this.expired;
    const current = this.now();
    const end = Math.max(this.started, Math.min(current, this.deadline));
    this.clock.elapsed += end - this.started;
    if (this.clock.duration !== null)
      this.clock.elapsed = Math.min(this.clock.elapsed, this.clock.duration);
    this.started = current >= this.deadline || this.expired ? null : current;
    return this.expired;
  }
  get expired(): boolean {
    return (
      this.clock.duration !== null && this.clock.elapsed >= this.clock.duration
    );
  }
  input(): void {
    this.renew();
  }
  renew(): void {
    if (this.settle()) return;
    this.started = this.now();
    this.deadline = this.started + 30000;
  }
  submit(correct: boolean): boolean {
    if (this.settle()) return false;
    this.clock.total++;
    if (correct) this.clock.correct++;
    this.renew();
    return true;
  }
  pause(): void {
    this.settle();
    this.started = null;
  }
  record(finishedAt: number): HistoryRecord | null {
    this.pause();
    return this.clock.elapsed > 1000 || this.expired
      ? { ...this.clock, finishedAt }
      : null;
  }
  displaySeconds(): number {
    this.settle();
    return this.clock.kind === "timer"
      ? Math.ceil(
          Math.max(0, (this.clock.duration ?? 0) - this.clock.elapsed) / 1000,
        )
      : Math.floor(this.clock.elapsed / 1000);
  }
}
export function historyTrophies(correct: number, total: number): number {
  if (!total) return 0;
  const ratio = correct / total;
  return ratio >= 0.98 ? 3 : ratio >= 0.95 ? 2 : ratio >= 0.9 ? 1 : 0;
}
