import type { Worksheet } from "./domain/worksheet";
import { androidMessage, t } from "./i18n/messages";

export function worksheetView(plan: Worksheet, solution = false, simple = false): HTMLElement {
  const grid = document.createElement("div");
  grid.className = "worksheet";
  grid.style.setProperty("--worksheet-columns", String(plan.columns));
  const add = (element: HTMLElement, row: number, col: number, span = 1) => {
    element.style.gridRow = String(row);
    element.style.gridColumn = `${col} / span ${span}`;
    if (plan.spacedRows?.includes(row) && !element.classList.contains("work-carry")) {
      element.classList.add("worksheet-spaced-row");
    }
    grid.append(element);
    return element;
  };
  for (const mark of plan.marks) {
    const span = document.createElement("span");
    span.textContent = mark.text;
    if (mark.span) span.className = "worksheet-rule";
    if (mark.text === "│") {
      span.textContent = "";
      span.className = "worksheet-bracket";
    }
    if (!solution && mark.activeStage !== undefined) span.dataset.activeStage = String(mark.activeStage);
    if (!solution && mark.multiplicandPlace !== undefined) span.dataset.multiplicandPlace = String(mark.multiplicandPlace);
    if (!solution && mark.divisionStage !== undefined) span.dataset.divisionStage = String(mark.divisionStage);
    if (!solution && mark.divisionDivisor) span.dataset.divisionDivisor = "";
    if (!solution && mark.after !== undefined) span.dataset.stage = String(mark.after);
    add(span, mark.row, mark.col, mark.span);
  }
  plan.cells.forEach((cell, index) => {
    const carry = cell.kind === "carry" || cell.kind === "borrow";
    const box = document.createElement("span");
    box.className = `work-cell ${carry ? "work-carry" : ""} ${cell.kind === "borrow" ? "work-borrow" : ""}`;
    if (cell.overNextRow) box.classList.add("work-carry-next-row");
    box.dataset.cell = String(index);
    if (solution) {
      box.textContent = cell.optional && cell.expected === "0" ? "" : cell.expected;
      if (carry && (cell.stage > 0 && plan.cells.some((other) =>
        other.row === cell.row && other.col === cell.col && other.stage < cell.stage))) return;
      add(box, cell.row, cell.col);
      return;
    }
    if (cell.kind === "sign") {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "+";
      button.setAttribute("aria-label", t("Result sign"));
      box.append(button);
    } else {
      const field = document.createElement("input");
      field.inputMode = "numeric";
      field.autocomplete = "off";
      field.enterKeyHint = index === plan.cells.length - 1 ? "done" : "next";
      const label = cell.kind === "quotient" || cell.kind === "product" || cell.kind === "remainder"
        ? androidMessage(`division_${cell.kind}`)
        : carry ? t(cell.kind === "carry" ? "Carry" : "Borrow") : t("Your answer");
      field.setAttribute("aria-label", label);
      box.append(field);
    }
    add(box, cell.row, cell.col);
  });
  if (simple) {
    const wrapper = document.createElement("div");
    for (const [row, label] of [[1, "division_quotient"], [2, "division_remainder"]] as const) {
      const group = document.createElement("fieldset");
      group.className = "division-inline";
      const legend = document.createElement("legend");
      legend.textContent = androidMessage(label);
      group.append(legend);
      Array.from(grid.children).filter((node) => (node as HTMLElement).style.gridRow === String(row))
        .forEach((node) => group.append(node));
      wrapper.append(group);
    }
    return wrapper;
  }
  return grid;
}

export function connectWorksheet(
  root: HTMLElement, plan: Worksheet, form: HTMLFormElement,
  options: { early: boolean; auto: boolean; onDigit: () => void; onComplete: () => void; onSubmit: (correct: boolean) => void },
) {
  const fields = plan.cells.map((cell, index) => ({
    cell,
    box: root.querySelector<HTMLElement>(`[data-cell="${index}"]`)!,
    input: root.querySelector<HTMLInputElement>(`[data-cell="${index}"] input`),
  }));
  const digits = fields.filter(({ input }) => input !== null);
  const sign = root.querySelector<HTMLButtonElement>("[data-cell] button");
  const skip = document.createElement("button");
  skip.type = "button";
  skip.textContent = t("Skip box");
  skip.hidden = true;
  root.after(skip);
  let stage = 0, furthest = 0, cursor = 0;
  const value = ({ input }: typeof fields[number]) => input?.value ?? (sign?.textContent === "−" ? "-" : "+");
  const missing = () => digits.find(({ cell, input }) => !cell.optional && !input?.value);
  const paint = () => {
    for (const field of fields) {
      const { box, cell, input } = field;
      box.hidden = ((cell.kind === "carry" || cell.kind === "borrow") && cell.stage !== stage) ||
        (plan.showStages && cell.kind !== "quotient" && cell.stage > digits[furthest].cell.stage);
      if (input) input.disabled = digits.indexOf(field) > furthest;
      box.dataset.feedback = options.early && (input || sign?.dataset.touched) && value(field)
        ? value(field) === cell.expected ? "correct" : "wrong"
        : "";
    }
    root.querySelectorAll<HTMLElement>("[data-stage]").forEach((mark) => {
      mark.hidden = Number(mark.dataset.stage) > digits[furthest].cell.stage;
    });
    root.querySelectorAll<HTMLElement>("[data-active-stage]").forEach((mark) => {
      mark.classList.toggle("active-multiplier", Number(mark.dataset.activeStage) === stage);
    });
    root.querySelectorAll<HTMLElement>("[data-division-stage], [data-division-divisor]").forEach((mark) => {
      mark.classList.toggle("active-multiplier", mark.hasAttribute("data-division-divisor") ||
        Number(mark.dataset.divisionStage) === stage);
    });
    for (const field of fields) {
      field.box.classList.toggle("active-division-remainder", plan.showStages &&
        field.cell.kind === "remainder" && field.cell.stage === stage - 1);
    }
    root.querySelectorAll<HTMLElement>("[data-multiplicand-place]").forEach((mark) => {
      mark.classList.toggle("active-multiplier", digits[cursor].cell.multiplicandPlace !== undefined &&
        Number(mark.dataset.multiplicandPlace) === digits[cursor].cell.multiplicandPlace);
    });
    skip.hidden = !digits[cursor].cell.optional || cursor === digits.length - 1;
  };
  const select = (index: number) => {
    cursor = index;
    stage = digits[index].cell.stage;
    paint();
    digits[index].input!.focus();
  };
  const next = (index: number) => {
    if (index + 1 < digits.length) {
      furthest = Math.max(furthest, index + 1);
      select(index + 1);
    }
  };
  for (const [index, field] of digits.entries()) {
    const input = field.input!;
    input.onfocus = () => { cursor = index; stage = field.cell.stage; paint(); input.select(); };
    input.oninput = () => {
      input.value = (input.value.match(/[0-9]/g) ?? []).slice(-1)[0] ?? "";
      options.onDigit();
      if (input.value) {
        next(index);
      }
      paint();
      if (options.auto && !missing()) options.onComplete();
    };
    input.onkeydown = (event) => {
      options.onDigit();
      if (event.key !== "Enter") return;
      event.preventDefault();
      if (!missing()) form.requestSubmit();
      else if (field.cell.optional || input.value) next(index);
    };
  }
  if (sign) sign.onclick = () => {
    options.onDigit();
    sign.textContent = sign.textContent === "+" ? "−" : "+";
    sign.dataset.touched = "true";
    paint();
  };
  skip.onclick = () => { options.onDigit(); next(cursor); };
  form.onsubmit = (event) => {
    event.preventDefault();
    const empty = missing();
    if (empty) { select(digits.indexOf(empty)); return; }
    options.onSubmit(fields.every((field) => {
      const { cell } = field;
      if (!plan.gradeCarries && (cell.kind === "carry" || cell.kind === "borrow")) return true;
      return cell.optional && !value(field) || value(field) === cell.expected;
    }));
  };
  digits[0].input!.setAttribute("data-default-focus", "");
  select(0);
  return {
    focus: () => select(furthest),
    hint: (leading: string) => {
      const ending = digits.filter(({ cell }) => cell.kind === "quotient" ||
        (cell.kind === "digit" && cell.row === Math.max(...plan.cells.map((item) => item.row)) && !cell.optional))
        .sort((a, b) => a.cell.col - b.cell.col);
      [...leading.replace(/^-/, "")].forEach((digit, i) => { if (ending[i]) ending[i].input!.placeholder = digit; });
    },
  };
}
