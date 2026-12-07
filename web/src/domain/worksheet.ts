import { answer, type Question, type Signs } from "./engine";

type Kind = "digit" | "carry" | "borrow" | "quotient" | "product" | "remainder" | "sign";
export interface Cell { row: number; col: number; expected: string; kind: Kind; stage: number; optional: boolean; multiplicandPlace?: number; overNextRow?: boolean }
export interface Mark { row: number; col: number; text: string; span?: number; after?: number; activeStage?: number; multiplicandPlace?: number; divisionStage?: number; divisionDivisor?: boolean }
export interface Worksheet { columns: number; cells: Cell[]; marks: Mark[]; showStages: boolean; gradeCarries: boolean; spacedRows?: number[] }

const digits = (n: number) => String(Math.abs(n)).split("").map(Number);
const at = (n: number, place: number) => Math.floor(n / 10 ** place) % 10;
const width = (n: number) => digits(n).length;

export function worksheet(q: Question, signs: Signs, resultColumns: number, auto: boolean, simple = false, carryFirst = true): Worksheet {
  const cells: Cell[] = [], marks: Mark[] = [];
  const result = answer(q);
  const display = (row: number, end: number, value: number, shift = 0) =>
    [...String(value)].forEach((digit, i, all) => marks.push({ row, col: end - all.length + i + 1 - shift, text: digit }));
  const cell = (row: number, col: number, expected: number | string, kind: Kind, stage = 0, optional = false) =>
    cells.push({ row, col, expected: String(expected), kind, stage, optional });
  const rule = (row: number, columns: number, col = 2) => marks.push({ row, col, text: "", span: columns });

  if (q.operation === "division") {
    const dividend = q.base * q.second + (q.remainder ?? 0);
    if (simple) {
      const columns = Math.max(width(result), width(q.remainder ?? 0));
      digits(result).forEach((digit, i) => cell(1, i + 1, digit, "quotient"));
      digits(q.remainder ?? 0).forEach((digit, i) => cell(2, i + 1, digit, "remainder"));
      return { columns, cells, marks, showStages: false, gradeCarries: true };
    }
    const offset = width(q.base) + 1, columns = offset + width(dividend);
    display(3, offset - 1, q.base);
    for (const mark of marks) mark.divisionDivisor = true;
    display(3, columns, dividend);
    rule(2, columns - offset, offset + 1);
    marks.push({ row: 3, col: offset, text: "│" });
    let partial = 0, stage = 0;
    digits(dividend).forEach((digit, i, dividendDigits) => {
      partial = partial * 10 + digit;
      if (!stage && partial < q.base && i < dividendDigits.length - 1) return;
      const col = offset + i + 1, row = 4 + stage * 3;
      if (stage === 0) {
        for (const mark of marks) if (mark.row === 3 && mark.col > offset && mark.col <= col) mark.divisionStage = 0;
      }
      const quotient = Math.floor(partial / q.base), product = quotient * q.base;
      cell(1, col, quotient, "quotient", stage);
      marks.push({ row, col: col - width(partial), text: "−", after: stage });
      digits(product).forEach((d, j, ds) => cell(row, col - ds.length + j + 1, d, "product", stage));
      rule(row + 1, width(partial), col - width(partial) + 1);
      marks[marks.length - 1].after = stage;
      partial -= product;
      digits(partial).forEach((d, j, ds) => cell(row + 2, col - ds.length + j + 1, d, "remainder", stage));
      if (i < dividendDigits.length - 1)
        marks.push({ row: row + 2, col: col + 1, text: String(dividendDigits[i + 1]), after: stage + 1, divisionStage: stage + 1 });
      stage++;
    });
    return { columns, cells, marks, showStages: true, gradeCarries: true };
  }

  const multiply = q.operation === "multiplication";
  const subtract = q.operation === "subtraction";
  const operands = multiply ? (q.swapped ? [q.base, q.second] : [q.second, q.base]) : q.addends ?? [q.base, q.second];
  const maxOperand = Math.max(...operands.map(width));
  const columns = 1 + Math.max(maxOperand, width(result), resultColumns);
  operands.forEach((n, i) => display(i + 1, columns, n));
  marks.push({ row: operands.length, col: 1, text: multiply ? signs.multiplication : subtract ? "−" : "+" });
  const topRule = operands.length + 1;
  rule(topRule, columns - 1);

  const digitRow = (
    row: number, carryRow: number, value: number, maxDigits: number, carryWidth: number,
    carryAt: (place: number, carry: number) => number, stage: number, shift = 0, multiplicationRow = false,
  ) => {
    const valueWidth = width(value);
    // An overflow from the leftmost operand digit is written directly in the result row.
    const leadingCarryPlace = carryFirst && valueWidth === carryWidth + 1 ? carryWidth : -1;
    const resultDigit = (place: number, sourcePlace = place) => {
      cell(row, columns - shift - place, at(Math.abs(value), place), "digit", stage, place >= valueWidth);
      if (multiplicationRow && sourcePlace < carryWidth) cells[cells.length - 1].multiplicandPlace = sourcePlace;
    };
    let carry = 0;
    for (let place = 0; place < maxDigits; place++) {
      const nextPlace = place + 1;
      if (!carryFirst) resultDigit(place);
      carry = carryAt(place, carry);
      if (nextPlace < Math.min(maxDigits, carryWidth)) {
        cell(carryRow, columns - shift - nextPlace, carry, subtract ? "borrow" : "carry", stage, true);
        if (multiplicationRow && shift > 0) cells[cells.length - 1].overNextRow = true;
        if (multiplicationRow) cells[cells.length - 1].multiplicandPlace = place;
      } else if (nextPlace === leadingCarryPlace) {
        resultDigit(nextPlace, place);
      }
      if (carryFirst && place !== leadingCarryPlace) resultDigit(place);
    }
  };
  const addCarry = (numbers: number[]) => (place: number, carry: number) =>
    Math.floor((numbers.reduce((sum, n) => sum + at(n, place), carry)) / 10);
  if (multiply) {
    const [top, factor] = operands;
    const multiplierDigits = digits(factor).reverse();
    for (const mark of marks) if (mark.row === 2 && mark.col > 1) mark.activeStage = columns - mark.col;
    for (const mark of marks) if (mark.row === 1 && mark.col > 1) mark.multiplicandPlace = columns - mark.col;
    const products = multiplierDigits.map((d, i) => top * d * 10 ** i);
    const multiple = products.length > 1;
    multiplierDigits.forEach((d, i) => {
      const row = topRule + 1 + i, value = top * d;
      digitRow(row, row - 1, value, multiple || auto ? width(value) : Math.max(width(value), resultColumns),
        width(top), (place, carry) => Math.floor((at(top, place) * d + carry) / 10), i, i, true);
      for (let at = 0; at < i; at++) marks.push({ row, col: columns - at, text: "0" });
    });
    if (multiple) {
      const sumRule = topRule + products.length + 1;
      marks.push({ row: sumRule - 1, col: 1, text: "+" });
      rule(sumRule, columns - 1);
      digitRow(sumRule + 1, sumRule, result, auto ? width(result) : Math.max(width(result), resultColumns),
        Math.max(...products.map(width)), addCarry(products), products.length);
    }
    return {
      columns, cells, marks, showStages: false, gradeCarries: true,
      spacedRows: multiplierDigits.slice(1).map((_, index) => topRule + 2 + index),
    };
  }
  if (subtract) cell(topRule + 1, 1, result < 0 ? "-" : "+", "sign");
  const borrow = (place: number, carry: number) =>
    Number(at(Math.max(...operands), place) - carry < at(Math.min(...operands), place));
  digitRow(topRule + 1, topRule, result, auto ? width(result) : Math.max(width(result), resultColumns),
    maxOperand, subtract ? borrow : addCarry(operands), 0);
  return { columns, cells, marks, showStages: false, gradeCarries: false };
}
