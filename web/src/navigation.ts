// A single same-document entry protects the active screen. The underlying
// entry remains the home boundary, so Back from home can exit normally.
export class Navigation {
  private backAction: (() => void) | undefined;
  private guarded = false;
  private returningHome = false;
  constructor() {
    history.replaceState(null, "");
    window.addEventListener("popstate", () => {
      const back = this.backAction;
      const returningHome = this.returningHome;
      this.returningHome = false;
      this.guarded = false;
      if (!returningHome) back?.();
      if (this.backAction && !this.guarded) this.guard(this.backAction);
    });
  }
  guard(back: () => void): void {
    this.backAction = back;
    if (!this.guarded && !this.returningHome) {
      history.pushState({ practiceScreen: true }, "");
      this.guarded = true;
    }
  }
  home(): void {
    this.backAction = undefined;
    if (this.guarded) {
      this.guarded = false;
      this.returningHome = true;
      history.back();
    }
  }
}
