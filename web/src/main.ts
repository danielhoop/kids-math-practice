import { androidButton, androidMessage, t, mistakeMessage } from "./i18n/messages";
import "./style.css";
import "./theme";
import {
  addition,
  subtraction,
  limitedMultiplication,
  limitedDivision,
  allowedNumbers,
  tableRound,
  answer,
  expression,
  hints,
  leadingDigits,
  reviewNumbers,
  key,
  type Mode,
  type Question,
} from "./domain/engine";
import {
  Repository,
  LOCK_NAME,
  STORE_KEY,
  createProfile,
  type Profile,
  type TableMode,
} from "./storage/repository";

import { openSettings } from "./settings";
import { clearDialogs, dialog, dialogOpen, dismissDialog } from "./dialog";
import { Navigation } from "./navigation";
import { ClockUI } from "./clock-ui";
import { worksheet } from "./domain/worksheet";
import { connectWorksheet, worksheetView } from "./worksheet-ui";

const app = document.querySelector<HTMLElement>("#app")!;
const navigation = new Navigation();
let mode: Mode = "multiplication";
let separate = false;
let detailed = false, early = false, remainderEntry = false, resultColumns = 0;
let carryFirst = true;
const hasTableRound = () => !separate && (mode === "multiplication" || mode === "division" || mode === "mixed");
let questions: Question[] = [];
let index = 0;
let mistakes = 0;
let missed = false;
let locked = false;
let tableBase = 0,
  tableBases: number[] = [],
  tableSeconds: number[] = [],
  tableOptions = { highest: 10, ordered: false, swap: false },
  firstRound: Question[] = [],
  wrong: Question[] = [],
  reviewing = false,
  autoEnter = false,
  submitTimer: ReturnType<typeof setTimeout> | undefined;
const repo = new Repository({
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
});
let profileId = "";
let writable = false;
let clock: ClockUI;
let release: (() => void) | undefined;
let acquiring = false;
let storageIssue = "";
const pending: { id: string; change: Parameters<Repository["mutate"]>[1] }[] =
  [];
const temporary = createProfile("temporary", navigator.language);
function profile(): Profile {
  return profileId ? repo.snapshot().profilesById[profileId] : temporary;
}
function signs() {
  return {
    multiplication: profile().settings.multiplicationSign,
    division: profile().settings.divisionSign,
  };
}
function status(): void {
  const message =
    storageIssue ||
    (writable
      ? ""
      : "Read-only in this tab. You can practice temporarily without saving.");
  document.querySelector("#storage-status")!.textContent = t(message);
  document.querySelector("#storage-about")!.textContent = t(
    "Progress is saved in this browser. Clearing site data removes it.",
  );
  document.querySelector("#retry-storage")!.textContent = t("Retry saving");
  (document.querySelector("#retry-storage") as HTMLButtonElement).hidden =
    writable && !pending.length;
}
function flush(): boolean {
  while (pending.length) {
    const { id, change } = pending[0];
    try {
      repo.mutate(id, change);
    } catch {
      storageIssue =
        "Progress could not be saved. It is still available to retry in this tab.";
      status();
      return false;
    }
    pending.shift();
  }
  storageIssue = "";
  status();
  return true;
}
function save(
  change: Parameters<Repository["mutate"]>[1],
  retry = true,
): boolean {
  if (!writable) return false;
  if (retry) {
    pending.push({ id: profileId, change });
    return flush();
  }
  if (!flush()) return false;
  try {
    repo.mutate(profileId, change);
    return true;
  } catch {
    storageIssue =
      "The change could not be saved. Check browser storage and try again.";
    status();
    return false;
  }
}
function load(create: boolean): void {
  profileId = repo.load(navigator.language, create).activeProfileId;
  document.documentElement.lang = profile().settings.language;
}
function refreshReadOnly(): void {
  if (writable) return;
  try {
    load(false);
  } catch {
    /* The next owner reports read failures. */
  }
  if (document.querySelector("#home-screen")) home();
}
function acquire(): void {
  if (!navigator.locks || writable || acquiring || document.hidden) return;
  acquiring = true;
  void navigator.locks
    .request(LOCK_NAME, async (lock) => {
      acquiring = false;
      if (!lock || document.hidden) return;
      try {
        load(true);
      } catch {
        storageIssue =
          "Saved data could not be opened. Existing data has been preserved. Practice is temporary.";
        status();
        return;
      }
      writable = true;
      flush();
      clock.restore();
      if (document.querySelector("#home-screen")) home();
      await new Promise<void>((resolve) => {
        release = resolve;
      });
    })
    .catch(() => {
      acquiring = false;
      storageIssue =
        "Storage coordination is unavailable. Practice is temporary.";
      status();
    });
}
function relinquish(): void {
  clearTimeout(submitTimer);
  if (!writable) return;
  clock.pause();
  writable = false;
  if (
    app.querySelector("#settings, #pin, #cancel") &&
    !document.querySelector("#home-screen")
  )
    home();
  const settings = app.querySelector<HTMLButtonElement>(
    "#home-screen ~ .home-actions #settings",
  );
  if (settings) settings.disabled = true;
  clock.restore(false);
  release?.();
  release = undefined;
  status();
}
function initialize(): void {
  document.documentElement.lang = temporary.settings.language;
  clock = new ClockUI(
    app,
    profile,
    save,
    home,
    () => writable,
    (action) => navigation.guard(action),
  );
  home();
  refreshReadOnly();
  if (!navigator.locks) {
    storageIssue =
      "Storage coordination is unavailable. Practice is temporary.";
    status();
  }
  acquire();
  document.addEventListener("visibilitychange", () =>
    document.hidden ? relinquish() : acquire(),
  );
  addEventListener("pagehide", relinquish);
  addEventListener("pageshow", acquire);
  addEventListener("storage", (event) => {
    if (event.key === STORE_KEY || event.key === null) refreshReadOnly();
  });
}
const labels: Record<Mode, string> = {
  addition: "Addition",
  subtraction: "Subtraction",
  multiplication: "Multiplication",
  division: "Division",
  mixed: "Mixed",
};
function home() {
  clearDialogs();
  navigation.home();
  document.querySelector("#practice-status")!.textContent = "";
  status();
  const operatorButton = (operation: Mode) =>
    `<button data-mode="${operation}" aria-label="${t(labels[operation])}"><span aria-hidden="true" class="sign">${modeSign(operation)}</span></button>`;
  const separateButton = (operation: "multiplication" | "division") =>
    `<button data-calculator="${operation}" aria-label="${t(operation === "multiplication" ? "Multiplication practice" : "Division practice")}"><span aria-hidden="true" class="sign">${modeSign(operation)}</span> <span aria-hidden="true" class="calculator-icon"></span></button>`;
  const basicModes = [
    "addition",
    "subtraction",
    "multiplication",
    "division",
  ] as const;
  const actionLabel = (key: Parameters<typeof androidButton>[0]) => {
    const { icon, label } = androidButton(key);
    return `<span aria-hidden="true">${icon}</span> ${label}`;
  };
  app.innerHTML = `<h1 id="home-screen">${t("Times Tables")}</h1><p>${t("Choose an operation")}</p>
    <div class="operator-picker">
      <div class="operator-grid">${basicModes.map(operatorButton).join("")}${separateButton("multiplication")}${separateButton("division")}</div>
      ${operatorButton("mixed")}
    </div>
    <div class="home-actions">
      <div class="home-clocks">
        <button id="timer">${actionLabel("timer_button")}</button>
        <button id="stopwatch">${actionLabel("stopwatch_button")}</button>
      </div>
      <button id="settings" ${writable ? "" : "disabled"}>${actionLabel("settings_button")}</button>
    </div><p id="clock-display"></p>`;
  app.querySelector<HTMLButtonElement>("#timer")!.onclick = () =>
    clock.open("timer");
  app.querySelector<HTMLButtonElement>("#stopwatch")!.onclick = () =>
    clock.open("stopwatch");
  app.querySelector<HTMLButtonElement>("#settings")!.onclick = () => {
    if (writable) {
      navigation.guard(home);
      openSettings(app, profile, (change) => save(change, false), home);
    }
  };
  app.querySelectorAll<HTMLButtonElement>("[data-mode], [data-calculator]").forEach(
    (b) =>
      (b.onclick = () => {
        mode = (b.dataset.calculator ?? b.dataset.mode) as Mode;
        separate = b.hasAttribute("data-calculator");
        setup();
      }),
  );
}
function modeSign(m: Mode): string {
  const { multiplication, division } = signs();
  return {
    addition: "+",
    subtraction: "-",
    multiplication,
    division,
    mixed: `${multiplication} ${division}`,
  }[m];
}
function setup() {
  document.body.classList.remove("practice-wrong");
  document.querySelector("#practice-status")!.textContent = "";
  navigation.guard(home);
  const p = profile(),
    selected = mode;
  const table =
    !separate && (selected === "multiplication" || selected === "division" || selected === "mixed")
      ? selected
      : null;
  const saved = table ? p.tableSetup[table] : null;
  const checkbox = (name: string, label: string, checked: boolean) =>
    `<label><input type="checkbox" name="${name}" ${checked ? "checked" : ""}> ${t(label)}</label>`;
  const number = (
    name: string,
    label: string,
    value: number | null,
    max: number,
    min = 1,
  ) =>
    `<label class="outlined-field"><span class="outlined-field__label">${t(label)}</span><input name="${name}" inputmode="numeric" type="number" min="${min}" max="${max}" value="${value ?? ""}" aria-describedby="error"></label>`;
  const score = (tableMode: TableMode, base: number) =>
    p.scores[tableMode][base || "wildcard"];
  const tile = (tableMode: TableMode, base: number) => {
    const mistakes = score(tableMode, base);
    const label = base || "?";
    const trophies = mistakes === undefined ? null : Math.max(0, 3 - mistakes);
    const blocked = base
      ? !p.settings.tables[tableMode].includes(base)
      : !p.settings.tables[tableMode].length;
    return `<button name="base" value="${base}" aria-label="${label}" ${trophies === null ? "" : `aria-description="${t("Trophies")}: ${trophies}"`} ${blocked ? "disabled" : ""}>${label}
      ${trophies ? `<small aria-hidden="true">${"🏆".repeat(trophies)}</small>` : ""}</button>`;
  };
  const advanced: Profile["wideMultiplication"] | null = selected === "multiplication"
    ? p.wideMultiplication ?? { minimum: 1, highestInput: null, highestResult: null, autoEnter: false }
    : null;
  const wideDivision: NonNullable<Profile["wideDivision"]> = p.wideDivision ?? { maxDividend: 999, maxDivisor: 9, remainders: false, autoEnter: false, detailed: true };
  const details = selected === "addition" ? p.addition : selected === "subtraction" ? p.subtraction
    : separate ? selected === "division" ? wideDivision : advanced : selected === "multiplication" ? saved : null;
  const detailFields = details ? checkbox("detailed", "Detailed mode", details.detailed ?? false) +
    `<div id="early-options" ${details.detailed ? "" : "hidden"}>
      ${checkbox("early", "Early error detection", details.early ?? true)}
      ${checkbox("carryFirst", "Enter the carry before the main digit", details.carryFirst ?? true)}
    </div>` : "";
  const slots =
    table && saved
      ? `
    <fieldset class="table-picker"><legend class="visually-hidden">${t("Table")}</legend><div class="tiles">
      ${Array.from({ length: 13 }, (_, i) => tile(table, (i + 1) % 13)).join("")}
    </div></fieldset>
    ${number("highest", "Highest number", saved.highest, 1000)}
    <p role="alert" id="error"></p>
    ${checkbox("ordered", "Ordered numbers", saved.ordered)}
    ${table === "division" ? "" : checkbox("swap", "Swap multiplication factors", saved.swap)}
    ${checkbox("exclude", "Exclude 1 and 10", saved.exclude)}
    ${checkbox("autoEnter", "Auto-enter", saved.autoEnter)}${detailFields}`
      : `
    ${
      separate && selected === "division"
        ? number("highest", "Highest dividend", wideDivision.maxDividend, 999999) +
          number("maxDivisor", "Highest divisor", wideDivision.maxDivisor, 999999) +
          checkbox("remainders", "Allow remainders", wideDivision.remainders)
      : separate && advanced
        ? number("minimum", "Lowest number in the calculation", advanced.minimum, 2147483647, 0) +
          number("highest", "Highest input", advanced.highestInput, 1000) +
          number("highestResult", "Highest result", advanced.highestResult, 2147483647, 0)
      : selected === "addition"
        ? number("highest", "Highest input", p.addition.highestInput, 1000) +
          number(
            "highestResult",
            "Highest result",
            p.addition.highestResult,
            2147483647,
          ) + number("operandCount", "Number of addends", p.addition.operandCount ?? 2, 5, 2)
        : number(
            "highest",
            "Highest minuend",
            p.subtraction.highestInput,
            1000,
          ) +
          number("lowest", "Lowest result", p.subtraction.lowestResult, 999, -2147483648)
    }
    ${checkbox("autoEnter", "Auto-enter", details?.autoEnter ?? false)}${detailFields}
    <p role="alert" id="error"></p><button>${t("Start")}</button>`;
  const heading = separate
    ? t(selected === "division" ? "Division with large numbers" : "Multiplication with large numbers")
    : t(labels[selected]);
  app.innerHTML = `<button id="back">${t("← Home")}</button><h1 class="mode-heading">${modeSign(selected)} ${separate ? '<span class="calculator-icon" aria-hidden="true"></span> ' : ""}${heading}</h1><form novalidate>${slots}</form>`;
  app.querySelector<HTMLButtonElement>("#back")!.onclick = home;
  const form = app.querySelector("form")!;
  const detailToggle = form.querySelector<HTMLInputElement>('[name="detailed"]');
  if (detailToggle) detailToggle.onchange = () => {
    form.querySelector<HTMLElement>("#early-options")!.hidden = !detailToggle.checked;
  };
  function field(data: FormData, name: string, errorKey?: Parameters<typeof androidMessage>[0]): number | undefined {
    const element = form.elements.namedItem(name) as HTMLInputElement;
    const value = String(data.get(name) ?? "");
    if (
      element.validity.badInput ||
      (value && (!/^[-]?\d+$/.test(value) || !element.validity.valid))
    ) {
      element.focus();
      throw new Error(errorKey ? androidMessage(errorKey).replace("%1$,d", "999,999") : "Enter a number within the allowed range.");
    }
    return value ? Number(value) : undefined;
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(form, event.submitter);
    const automatic = data.has("autoEnter");
    const detail = { detailed: data.has("detailed"), early: data.has("early"), carryFirst: data.has("carryFirst") };
    let columns = 0, remainders = false;
    try {
      const highest = field(data, "highest", separate && selected === "division" ? "division_invalid_max_dividend"
        : selected === "addition" || selected === "subtraction" || separate ? "multiplication_invalid_maximum_input" : undefined);
      let update: Parameters<typeof save>[0];
      if (separate && selected === "multiplication") {
        const minimum = field(data, "minimum", "multiplication_invalid_minimum");
        const highestResult = field(data, "highestResult", "multiplication_invalid_maximum_result");
        if (minimum === undefined) throw new Error(androidMessage("multiplication_invalid_minimum"));
        if (highest === undefined && highestResult === undefined) throw new Error(androidMessage("multiplication_missing_maximum"));
        if (highest !== undefined && minimum > highest) throw new Error(androidMessage("multiplication_minimum_above_maximum"));
        if (highestResult !== undefined && minimum * minimum > highestResult) throw new Error(androidMessage("multiplication_product_above_result"));
        questions = limitedMultiplication(minimum, highest, highestResult);
        columns = String(Math.min(highestResult ?? Infinity, highest === undefined ? Infinity : highest ** 2)).length;
        update = (p) => { p.wideMultiplication = { minimum, highestInput: highest ?? null, highestResult: highestResult ?? null, autoEnter: automatic, ...detail }; };
      } else if (separate && selected === "division") {
        const maxDivisor = field(data, "maxDivisor", "division_invalid_max_divisor");
        if (highest === undefined) throw new Error(androidMessage("division_invalid_max_dividend").replace("%1$,d", "999,999"));
        if (maxDivisor === undefined) throw new Error(androidMessage("division_invalid_max_divisor").replace("%1$,d", "999,999"));
        remainders = data.has("remainders");
        questions = limitedDivision(highest, maxDivisor, remainders, Math.random, detail.detailed);
        update = (p) => { p.wideDivision = { maxDividend: highest, maxDivisor, remainders, autoEnter: automatic, ...detail }; };
      } else if (selected === "addition") {
        const highestResult = field(data, "highestResult", "multiplication_invalid_maximum_result");
        const operandCount = field(data, "operandCount") ?? 2;
        if (highest === undefined && highestResult === undefined) throw new Error(androidMessage("addition_missing_limit"));
        if (highest !== undefined && highestResult !== undefined) throw new Error(androidMessage("addition_both_limits"));
        const minimumResult = profile().settings.minimumAddition;
        if (highestResult !== undefined && highestResult < operandCount)
          throw new Error(androidMessage("addition_result_too_small").replace("%1$d", String(operandCount)));
        if (highestResult !== undefined && highestResult < minimumResult)
          throw new Error(androidMessage("addition_result_below_minimum").replace("%1$d", String(minimumResult)));
        if (highest !== undefined && highest * operandCount < minimumResult)
          throw new Error(androidMessage("addition_minimum_exceeds_sum"));
        columns = String(highestResult ?? highest! * operandCount).length;
        questions = addition({
          highestInput: highest,
          highestResult,
          minimumResult,
          operandCount,
        });
        update = (p) => {
          p.addition = {
            highestInput: highest ?? null,
            highestResult: highestResult ?? null,
            autoEnter: automatic, operandCount, ...detail,
          };
        };
      } else if (selected === "subtraction") {
        const lowest = field(data, "lowest", "subtraction_invalid_lowest_result");
        const { minimumMinuend, maximumSubtraction } = profile().settings;
        if (highest === undefined) throw new Error(androidMessage("multiplication_invalid_maximum_input"));
        if (lowest === undefined) throw new Error(androidMessage("subtraction_invalid_lowest_result"));
        if (lowest >= highest) throw new Error(androidMessage("subtraction_lowest_above_input"));
        columns = String(highest).length;
        if (minimumMinuend !== null && highest < minimumMinuend)
          throw new Error("The minuend is below the educator minimum.");
        if (maximumSubtraction !== null && lowest > maximumSubtraction)
          throw new Error("The lowest result is above the educator limit.");
        questions = subtraction(highest, lowest);
        update = (p) => {
          p.subtraction = {
            highestInput: highest,
            lowestResult: lowest,
            autoEnter: automatic, ...detail,
          };
        };
      } else {
        const base = Number(data.get("base"));
        const available = profile().settings.tables[selected];
        if (base && !available.includes(base))
          throw new Error("This table is disabled.");
        const exclude = data.has("exclude");
        if (highest === undefined || (exclude && highest < 3))
          throw new Error("Enter a valid highest number.");
        const seconds = allowedNumbers(highest, exclude);
        const bases = base
          ? [base]
          : available.filter((n) => seconds.includes(n));
        const config = {
          highest,
          exclude,
          ordered: data.has("ordered"),
          swap: data.has("swap"),
          autoEnter: automatic,
        };
        questions = tableRound(selected, bases, seconds, {
          ...config,
          wildcard: !base,
        });
        tableBase = base;
        tableBases = bases;
        tableSeconds = seconds;
        tableOptions = config;
        update = (p) => {
          p.tableSetup[selected] = selected === "multiplication" ? { ...config, ...detail } : config;
        };
      }
      if (!questions.length)
        throw new Error("No questions are available for these settings.");
      save(update);
      autoEnter = automatic;
      detailed = detail.detailed;
      early = detail.early;
      carryFirst = detail.carryFirst;
      remainderEntry = remainders;
      resultColumns = columns;
      index = mistakes = 0;
      missed = reviewing = false;
      wrong = [];
      firstRound = [...questions];
      practice();
    } catch (error) {
      app.querySelector("#error")!.textContent = t(
        error instanceof Error
          ? error.message
          : "Enter a valid highest number.",
      );
    }
  };
}
function practice() {
  navigation.guard(requestLeave);
  const q = questions[index];
  const position = reviewing ? firstRound.length + index + 1 : index + 1;
  const progress = () => {
    const hasReview = hasTableRound();
    const reviewLength =
      profile().settings.mixCorrectReview === false ? wrong.length * profile().settings.repeat :
      wrong.length && tableBase && mode !== "mixed"
        ? tableOptions.highest
        : firstRound.length;
    const total = reviewing
      ? firstRound.length + questions.length
      : hasReview
        ? firstRound.length + reviewLength
        : questions.length;
    return t("Question {index} of {total}")
      .replace("{index}", String(position))
      .replace("{total}", String(total));
  };
  locked = false;
  app.innerHTML = `<button id="leave">${t("← Leave")}</button><p id="question-progress">${progress()}</p><p id="clock-display"></p><h1 class="equation">${expression(q, signs())} = ?</h1><form><label for="answer">${t("Your answer")}</label><input data-default-focus id="answer" name="answer" type="text" inputmode="numeric" autocomplete="off" aria-describedby="feedback"><p id="feedback" role="alert"></p><button>${t("Submit")}</button> <button type="button" id="hint">${t("Hint")}</button> <button type="button" id="digits">${t("Leading digits")}</button></form>`;
  const form = app.querySelector("form")!;
  const input = form.querySelector<HTMLInputElement>("#answer")!;
  input.focus();
  const useWorksheet = detailed || remainderEntry;
  const automatic = autoEnter && !(detailed && q.operation === "subtraction");
  const tableColumns = mode === "multiplication" ? String(tableOptions.highest * Math.max(1, ...tableBases)).length : 0;
  const plan = useWorksheet ? worksheet(q, signs(), resultColumns || tableColumns, automatic, !detailed, carryFirst) : null;
  const board = plan && worksheetView(plan, false, !detailed);
  let controls: ReturnType<typeof connectWorksheet> | undefined;
  if (board) {
    input.hidden = true;
    input.removeAttribute("data-default-focus");
    form.querySelector("label")!.hidden = true;
    form.prepend(board);
    if (detailed) app.querySelector(".equation")!.classList.add("visually-hidden");
  } else if (q.operation === "addition" && (q.addends?.length ?? 0) > 2) {
    const equation = app.querySelector(".equation")!;
    equation.classList.add("stacked-addition");
    equation.textContent = q.addends!.map((n, i) => i === q.addends!.length - 1 ? `+ ${n}` : String(n)).join("\n");
  }
  const hintLines = separate && q.operation === "division" ? [] : hints(q, signs());
  app.querySelector<HTMLButtonElement>("#hint")!.onclick = () => {
    dialog({
      title: t("Hint"),
      body: hintLines.join("\n"),
      monospace: true,
      priority: 0,
      actions: [{ label: androidMessage("ok"), run: () => controls ? controls.focus() : input.focus() }],
    });
  };
  function watchAnswer(field: HTMLInputElement, available: () => boolean) {
    field.addEventListener("input", () => {
      document.querySelector("#practice-status")!.textContent = "";
      clearTimeout(submitTimer);
      clock.input();
      if (
        autoEnter &&
        /^-?\d+$/.test(field.value) &&
        field.value.replace(/^-/, "").length === String(Math.abs(answer(q))).length
      ) {
        submitTimer = setTimeout(() => {
          if (field.isConnected && available()) field.form?.requestSubmit();
        }, 80);
      }
    });
    field.addEventListener("keydown", () => clock.input());
    field.addEventListener("blur", () => clearTimeout(submitTimer));
  }
  watchAnswer(input, () => !dialogOpen());
  app.querySelector<HTMLButtonElement>("#hint")!.hidden =
    !hintLines.length ||
    !(q.operation === "multiplication" || q.operation === "division") ||
    !profile().settings.strategyHints[
      q.operation as "multiplication" | "division"
    ];
  const digits = app.querySelector<HTMLButtonElement>("#digits")!;
  digits.hidden =
    !leadingDigits(q) || !profile().settings.leadingHints[q.operation];
  digits.onclick = () => {
    if (controls) {
      controls.hint(leadingDigits(q));
      digits.disabled = true;
      controls.focus();
      return;
    }
    input.value = leadingDigits(q);
    digits.disabled = true;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  };
  app.querySelector<HTMLButtonElement>("#leave")!.onclick = requestLeave;
  function showCorrection() {
    document.body.classList.add("practice-wrong");
    dialog({
      id: "correction",
      body: androidMessage("correct_answer_format")
        .replace("%1$s", expression(q, signs()))
        .replace("%2$d", String(answer(q))),
      equation: true,
      content: plan ? worksheetView(plan, true, !detailed) : undefined,
      priority: 1,
      mandatory: true,
      actions: [{ label: androidMessage("ok_smile"), run: showRetry }],
    });
  }
  function showRetry() {
    document.body.classList.remove("practice-wrong");
    if (plan) { practice(); return; }
    const retry = document.createElement("form");
    retry.innerHTML = `<label for="retry-answer">${t("Your answer")}</label><input id="retry-answer" name="answer" inputmode="numeric" autocomplete="off" aria-describedby="retry-feedback" autofocus><button>${t("Submit")}</button><p id="retry-feedback" role="alert"></p>`;
    if (q.operation === "subtraction" && Number(profile().subtraction.lowestResult) < 0) retry.querySelector("input")!.inputMode = "text";
    const field = retry.querySelector("input")!;
    watchAnswer(field, () => dialogOpen("retry"));
    retry.onsubmit = (event) => {
      event.preventDefault();
      if (dialogOpen("retry"))
        submit(field, retry.querySelector("#retry-feedback")!);
    };
    dialog({
      id: "retry",
      body: q.operation === "addition" && (q.addends?.length ?? 0) > 2
        ? q.addends!.map((n, i) => i === q.addends!.length - 1 ? `+ ${n}` : String(n)).join("\n")
        : expression(q, signs()),
      equation: true,
      monospace: q.operation === "addition" && (q.addends?.length ?? 0) > 2,
      content: retry,
      priority: 1,
      mandatory: true,
      actions: [],
    });
  }
  if (plan && board) {
    controls = connectWorksheet(board, plan, form, {
      early: detailed && early, auto: automatic, onDigit: () => clock.input(),
      onComplete: () => {
        clearTimeout(submitTimer);
        submitTimer = setTimeout(() => { if (form.isConnected && !dialogOpen()) form.requestSubmit(); }, 80);
      },
      onSubmit: (correct) => { if (!dialogOpen()) submitValue(correct); },
    });
  } else {
    if (q.operation === "subtraction" && Number(profile().subtraction.lowestResult) < 0) input.inputMode = "text";
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!dialogOpen()) submit(input, form.querySelector("#feedback")!);
    };
  }
  function submit(field: HTMLInputElement, feedback: HTMLElement) {
    clearTimeout(submitTimer);
    if (locked) return;
    const value = field.value;
    if (!(q.operation === "subtraction" ? /^-?\d+$/ : /^\d+$/).test(value) || Number(value) > 2147483647 || Number(value) < -2147483648) {
      feedback.textContent = t("Enter a whole number.");
      return;
    }
    submitValue(Number(value) === answer(q));
  }
  function submitValue(correct: boolean) {
    clearTimeout(submitTimer);
    if (locked) return;
    if (missed) {
      clock.renew();
      dismissDialog("retry");
    } else {
      clock.submit(correct);
    }
    if (!correct) {
      if (!missed) {
        mistakes++;
        wrong.push(q);
        app.querySelector("#question-progress")!.textContent = progress();
      }
      missed = true;
      input.value = "";
        showCorrection();
      return;
    }
    locked = true;
    missed = false;
    document.querySelector("#practice-status")!.textContent = t("Correct");
    index++;
    if (
      index === questions.length &&
      !reviewing &&
      !separate && (mode === "multiplication" || mode === "division" || mode === "mixed")
    ) {
      reviewing = true;
      const tableMode = mode;
      const repeat = profile().settings.repeat;
      const nums = reviewNumbers(
        tableSeconds,
        wrong.map((item) => item.second),
        {
          repeat,
          size:
            tableBase && mode !== "mixed"
              ? wrong.length
                ? tableOptions.highest
                : tableSeconds.length
              : firstRound.length,
          previous: q.second,
          ordered: tableOptions.ordered,
        },
      );
      if (profile().settings.mixCorrectReview === false)
        questions = wrong.flatMap((item) => Array.from({ length: repeat }, () => item));
      else if (tableBase)
        questions = nums.map(
          (second) =>
            tableRound(tableMode, [tableBase], [second], {
              swap: tableOptions.swap,
            })[0],
        );
      else {
        const excluded = new Set(
          firstRound.filter((item) => !wrong.includes(item)).map(key),
        );
        questions = tableRound(
          tableMode,
          tableBases,
          wrong.length ? nums : tableSeconds,
          {
            wildcard: true,
            excludeKeys: excluded,
            count: firstRound.length,
            swap: tableOptions.swap,
          },
        );
      }
      index = 0;
      if (questions.length) practice();
      else results();
    } else if (index === questions.length) results();
    else practice();
  }
}
function requestLeave() {
  clearTimeout(submitTimer);
  const input = app.querySelector<HTMLInputElement>("#answer");
  dialog({
    id: "leave",
    title: t("Leave this practice set?"),
    body: t("Your current round will be discarded."),
    priority: 2,
    actions: [
      { label: t("Continue"), run: () => input?.focus() },
      {
        label: t("Leave"),
        run: () => {
          clearDialogs();
          clock.pause();
          setup();
        },
      },
    ],
  });
}
function results() {
  navigation.guard(setup);
  clock?.pause();
  if (!separate && (mode === "multiplication" || mode === "division" || mode === "mixed")) {
    const m = mode;
    const tableKey = tableBase ? String(tableBase) : "wildcard",
      score = mistakes;
    save((p) => {
      p.scores[m][tableKey] = score;
    });
  }
  app.innerHTML = `<h1>${t("Practice complete")}</h1><p>${mistakes === 0 ? t("Perfect round!") : mistakeMessage(mistakes)}</p><p aria-label="${t("Trophies")}">${"🏆".repeat(Math.max(0, 3 - mistakes))}</p><button>${t("Continue")}</button>`;
  app.querySelector("button")!.onclick = setup;
}
document.querySelector<HTMLButtonElement>("#retry-storage")!.onclick = () =>
  writable ? flush() : acquire();
initialize();
if ("serviceWorker" in navigator && import.meta.env.PROD && import.meta.env.MODE !== "local-preview") {
  void navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      const ready = () => {
        document.querySelector("#offline-status")!.textContent = t(
          "Ready for offline practice",
        );
      };
      if (navigator.serviceWorker.controller) ready();
      else
        navigator.serviceWorker.addEventListener("controllerchange", ready, {
          once: true,
        });
    })
    .catch(() => {
      /* The static app remains available online. */
    });
}
