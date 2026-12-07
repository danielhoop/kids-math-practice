/** Arithmetic models are independent of presentation and browser APIs. */
export type Mode =
  | "addition"
  | "subtraction"
  | "multiplication"
  | "division"
  | "mixed";
export type Operation = Exclude<Mode, "mixed">;
export interface Question {
  mode: Mode;
  operation: Operation;
  base: number;
  second: number;
  swapped: boolean;
  addends?: number[];
  remainder?: number;
}
export type Random = () => number;
export interface Signs {
  multiplication: string;
  division: string;
}
export const defaultSigns: Signs = { multiplication: "×", division: "÷" };
export function answer(q: Question): number {
  switch (q.operation) {
    case "addition":
      return (q.addends ?? [q.base, q.second]).reduce((sum, n) => sum + n, 0);
    case "subtraction":
      return q.base - q.second;
    case "multiplication":
      return q.base * q.second;
    case "division":
      return q.second;
  }
}
export function expression(q: Question, signs = defaultSigns): string {
  switch (q.operation) {
    case "addition":
      return (q.addends ?? [q.base, q.second]).join(" + ");
    case "subtraction":
      return `${q.base} - ${q.second}`;
    case "multiplication":
      return `${q.swapped ? q.base : q.second} ${signs.multiplication} ${q.swapped ? q.second : q.base}`;
    case "division":
      return `${q.base * q.second + (q.remainder ?? 0)} ${signs.division} ${q.base}`;
  }
}
export function key(q: Question): string {
  const [a, b] =
    q.operation === "multiplication"
      ? [Math.min(q.base, q.second), Math.max(q.base, q.second)]
      : [q.base, q.second];
  return `${q.operation}:${a}:${b}`;
}
export function shuffle<T>(
  values: readonly T[],
  random: Random = Math.random,
): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function allowedNumbers(highest: number, exclude: boolean): number[] {
  if (
    !Number.isInteger(highest) ||
    highest < 1 ||
    highest > 1000 ||
    (exclude && highest < 3)
  )
    throw new RangeError("Invalid highest number");
  return Array.from({ length: highest }, (_, i) => i + 1).filter(
    (n) => !exclude || (n !== 1 && n !== 10),
  );
}
export function tableRound(
  mode: "multiplication" | "division" | "mixed",
  bases: number[],
  seconds: number[],
  options: {
    wildcard?: boolean;
    ordered?: boolean;
    swap?: boolean;
    excludeKeys?: Set<string>;
    count?: number;
    random?: Random;
  } = {},
): Question[] {
  if (options.count === 0) return [];
  const random = options.random ?? Math.random;
  const operations: Operation[] =
    mode === "mixed" ? ["multiplication", "division"] : [mode];
  let candidates = bases.flatMap((base) =>
    seconds.flatMap((second) =>
      operations.map((operation) => ({
        mode,
        operation,
        base,
        second,
        swapped: false,
      })),
    ),
  );
  if (!options.ordered || mode === "mixed" || options.wildcard)
    candidates = shuffle(candidates, random);
  const seen = new Set(options.excludeKeys);
  const result: Question[] = [];
  for (const q of candidates) {
    const k = key(q);
    if (seen.has(k)) continue;
    seen.add(k);
    result.push({
      ...q,
      swapped:
        q.operation === "multiplication" && !!options.swap && random() < 0.5,
    });
    if (
      result.length >=
      (options.count ??
        (options.wildcard || mode === "mixed" ? 10 : candidates.length))
    )
      break;
  }
  return result;
}
/** Sample distinct ranks without allocating the pool. */
function sampleRanks(total: bigint, count: number, random: Random): bigint[] {
  const size = total < BigInt(count) ? total : BigInt(count);
  const selected = new Set<bigint>();
  const range = 1n << 62n;
  // Floyd sampling never retries duplicate ranks, even for tiny pools or fixture RNGs.
  for (let upper = total - size; upper < total; upper++) {
    const bound = upper + 1n,
      limit = range - (range % bound);
    let value = 0n;
    for (let attempt = 0; attempt < 16; attempt++) {
      value =
        (BigInt(Math.floor(random() * 2 ** 31)) << 31n) |
        BigInt(Math.floor(random() * 2 ** 31));
      if (value < limit) break;
    }
    const rank = value % bound;
    selected.add(selected.has(rank) ? upper : rank);
  }
  return shuffle([...selected], random);
}
function unrankTriangular(rank: bigint, max: number): [number, number] {
  let lo = 1,
    hi = max;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const cumulative = (BigInt(mid) * BigInt(mid + 1)) / 2n;
    if (rank < cumulative) hi = mid;
    else lo = mid + 1;
  }
  const before = (BigInt(lo - 1) * BigInt(lo)) / 2n;
  return [lo, Number(rank - before) + 1];
}
export function addition(options: {
  highestInput?: number;
  highestResult?: number;
  minimumResult?: number;
  operandCount?: number;
  random?: Random;
}): Question[] {
  const {
    highestInput: h,
    highestResult: cap,
    minimumResult = 0,
    operandCount = 2,
    random = Math.random,
  } = options;
  if ((h === undefined) === (cap === undefined))
    throw new RangeError("Choose exactly one addition limit");
  if (operandCount > 2) {
    if (operandCount > 5 || !Number.isInteger(operandCount)) throw new RangeError("Use between 2 and 5 addends.");
    if (h !== undefined && (!Number.isInteger(h) || h < 1 || h > 1000)) throw new RangeError("Invalid input limit");
    if (cap !== undefined && (!Number.isInteger(cap) || cap < 1 || cap > 2147483647)) throw new RangeError("Invalid result limit");
    const maxFactor = h ?? cap!, limit = cap ?? maxFactor * operandCount;
    const minSum = Math.max(operandCount, minimumResult);
    if (minSum > limit) return [];
    function* enumerate(prefix: number[], sum: number): Generator<number[]> {
      const remaining = operandCount - prefix.length;
      if (!remaining) { yield prefix; return; }
      const low = Math.max(1, minSum - sum - (remaining - 1) * maxFactor);
      const high = Math.min(maxFactor, limit - sum - remaining + 1);
      for (let n = low; n <= high; n++) yield* enumerate([...prefix, n], sum + n);
    }
    const randomRow = () => {
      const values: number[] = [];
      let sum = 0;
      for (let remaining = operandCount - 1; remaining >= 0; remaining--) {
        const low = Math.max(1, minSum - sum - remaining * maxFactor);
        const high = Math.min(maxFactor, limit - sum - remaining);
        const n = randomBetween(low, high, random);
        values.push(n);
        sum += n;
      }
      return values;
    };
    return boundedSample(randomRow, () => enumerate([], 0)).map((addends) => ({
      mode: "addition", operation: "addition", base: addends[0], second: addends[1], swapped: false, addends,
    }));
  }
  const min = Math.max(2, minimumResult);
  let pairs: [number, number][];
  if (h !== undefined) {
    if (!Number.isInteger(h) || h < 1 || h > 1000)
      throw new RangeError("Invalid input limit");
    const counts = Array.from({ length: h }, (_, i) =>
      Math.max(0, h - Math.max(1, min - i - 1) + 1),
    );
    const total = BigInt(counts.reduce((a, b) => a + b, 0));
    if (!total) return [];
    pairs = sampleRanks(total, 20, random).map((rank) => {
      let r = Number(rank),
        first = 1;
      while (r >= counts[first - 1]) r -= counts[first++ - 1];
      return [first, Math.max(1, min - first) + r];
    });
  } else {
    if (!Number.isInteger(cap) || cap! < 1 || cap! > 2147483647)
      throw new RangeError("Invalid result limit");
    const tri = (n: number) => (n < 2 ? 0n : (BigInt(n - 1) * BigInt(n)) / 2n);
    const offset = tri(min - 1),
      total = tri(cap!) - offset;
    if (total <= 0n) return [];
    pairs = sampleRanks(total, 20, random).map((rank) => {
      const [row, second] = unrankTriangular(rank + offset, cap! - 1);
      return [row + 1 - second, second];
    });
  }
  return pairs.map(([base, second]) => ({
    mode: "addition",
    operation: "addition",
    base,
    second,
    swapped: false,
  }));
}
export function subtraction(
  highest: number,
  lowest: number,
  random: Random = Math.random,
): Question[] {
  if (
    !Number.isInteger(highest) ||
    highest < 1 ||
    highest > 1000 ||
    !Number.isInteger(lowest) ||
    lowest < -2147483648 ||
    lowest >= highest
  )
    throw new RangeError("Invalid subtraction limits");
  const start = Math.max(1, lowest + 1);
  const counts = Array.from({ length: highest - start + 1 }, (_, i) => Math.min(highest, start + i - lowest));
  const total = BigInt(counts.reduce((sum, n) => sum + n, 0));
  return sampleRanks(total, 20, random).map((rank) => {
    let row = 0, remainder = Number(rank);
    while (remainder >= counts[row]) remainder -= counts[row++];
    return {
      mode: "subtraction",
      operation: "subtraction",
      base: start + row,
      second: remainder + 1,
      swapped: false,
    };
  });
}

const randomBetween = (min: number, max: number, random: Random) =>
  min + Math.floor(random() * (max - min + 1));

function boundedSample<T extends number[]>(draw: () => T, enumerate: () => Iterable<T>): T[] {
  const items = new Map<string, T>();
  const add = (item: T) => items.set(item.join(","), item);
  for (let attempt = 0; attempt < 400 && items.size < 20; attempt++) add(draw());
  if (items.size < 20) {
    for (const item of enumerate()) {
      add(item);
      if (items.size === 20) break;
    }
  }
  return [...items.values()];
}

export function limitedMultiplication(min: number, maxInput?: number, maxResult?: number, random: Random = Math.random): Question[] {
  const factor = maxInput ?? maxResult ?? 0;
  const product = maxResult ?? factor * factor;
  if (factor < min || product < min * min || min < 0) return [];
  const firstLimit = Math.min(factor, Math.floor(Math.sqrt(product)));
  const upper = (n: number) => n === 0 ? factor : Math.min(factor, Math.floor(product / n));
  function* enumerate(): Generator<[number, number]> {
    for (let a = min; a <= firstLimit; a++) for (let b = min; b <= upper(a); b++) {
      yield [a, b];
      if (a !== b) yield [b, a];
    }
  }
  return boundedSample<[number, number]>(() => {
    const a = randomBetween(min, firstLimit, random), b = randomBetween(min, upper(a), random);
    return random() < 0.5 ? [a, b] : [b, a];
  }, enumerate).map(([base, second]) => ({ mode: "multiplication", operation: "multiplication", base, second, swapped: false }));
}

export function limitedDivision(maxDividend: number, maxDivisor: number, remainders: boolean, random: Random = Math.random, detailed = false): Question[] {
  const max = Math.min(maxDividend, maxDivisor);
  if (max < 1) return [];
  const skipEqual = maxDividend > 1 && !(detailed && maxDivisor > 1 && maxDividend < (remainders ? 3 : 4));
  const minimumDivisor = detailed && maxDivisor > 1 ? 2 : 1;
  const valid = new Uint8Array(maxDividend + 1);
  for (let divisor = minimumDivisor; divisor <= max; divisor++) {
    const first = divisor + (skipEqual ? remainders ? 1 : divisor : 0);
    if (remainders) {
      if (divisor === minimumDivisor) valid.fill(1, first);
    } else {
      for (let dividend = first; dividend <= maxDividend; dividend += divisor) valid[dividend] = 1;
    }
  }
  const dividends = Array.from({ length: maxDividend }, (_, i) => i + 1).filter((value) => valid[value]);
  if (!dividends.length) return [];
  function* enumerate(): Generator<[number, number]> {
    for (let divisor = minimumDivisor; divisor <= max; divisor++)
      for (let dividend = divisor + (skipEqual ? remainders ? 1 : divisor : 0); dividend <= maxDividend; dividend += remainders ? 1 : divisor)
        yield [divisor, dividend];
  }
  return boundedSample<[number, number]>(() => {
    const dividend = dividends[randomBetween(0, dividends.length - 1, random)];
    const limit = Math.min(maxDivisor, dividend - Number(skipEqual));
    if (remainders) return [randomBetween(minimumDivisor, limit, random), dividend];
    const divisors: number[] = [];
    for (let candidate = 1; candidate <= dividend / candidate; candidate++) {
      if (dividend % candidate === 0) {
        if (candidate >= minimumDivisor && candidate <= limit) divisors.push(candidate);
        const paired = dividend / candidate;
        if (paired !== candidate && paired >= minimumDivisor && paired <= limit) divisors.push(paired);
      }
    }
    return [divisors[randomBetween(0, divisors.length - 1, random)], dividend];
  }, enumerate).map(([base, dividend]) => ({
    mode: "division", operation: "division", base, second: Math.floor(dividend / base), swapped: false, remainder: dividend % base,
  }));
}
export function leadingDigits(q: Question): string {
  return String(answer(q)).slice(0, -1);
}

/** Construct a review number plan, prioritizing distinct errors while avoiding neighbors. */
export function reviewNumbers(
  pool: number[],
  wrong: number[],
  options: {
    repeat?: number;
    size?: number;
    ordered?: boolean;
    previous?: number;
    random?: Random;
  } = {},
): number[] {
  const random = options.random ?? Math.random,
    repeat = options.repeat ?? 3;
  if (!Number.isInteger(repeat) || repeat < 0 || repeat > 5 || !pool.length)
    throw new RangeError("Invalid review options");
  const valid = [...new Set(wrong)].filter((n) => pool.includes(n));
  const size = options.size ?? (valid.length ? Math.max(...pool) : pool.length);
  if (size <= 0) return [];
  if (pool.length === 1) return Array(size).fill(pool[0]);
  const repetitions = Math.min(repeat, Math.ceil(size / 2));
  const important = (
    options.ordered ? valid.sort((a, b) => a - b) : shuffle(valid, random)
  ).slice(0, repetitions ? Math.floor(size / repetitions) : 0);
  if (!important.length && options.ordered)
    return Array.from({ length: size }, (_, i) => pool[i % pool.length]);
  const bag = important.flatMap((n) => Array(repetitions).fill(n) as number[]);
  const others = pool.filter((n) => !important.includes(n));
  const source = others.length ? others : pool;
  while (bag.length < size)
    bag.push(...shuffle(source, random).slice(0, size - bag.length));
  const counts = new Map<number, number>();
  for (const n of bag) counts.set(n, (counts.get(n) ?? 0) + 1);
  const result: number[] = [];
  let previous = options.previous;
  while (counts.size) {
    const choices = [...counts.keys()].filter((n) => n !== previous);
    const ordered = options.ordered
      ? choices.sort((a, b) => a - b)
      : shuffle(choices, random);
    const selected = ordered.reduce<number | undefined>(
      (best, n) =>
        best === undefined || counts.get(n)! > counts.get(best)! ? n : best,
      undefined,
    );
    if (selected === undefined) {
      const start = Math.max(
        0,
        pool.findIndex((n) => n !== options.previous),
      );
      return Array.from(
        { length: size },
        (_, i) => pool[(start + i) % pool.length],
      );
    }
    result.push(selected);
    const left = counts.get(selected)! - 1;
    if (left) counts.set(selected, left);
    else counts.delete(selected);
    previous = selected;
  }
  return result;
}
export function hints(q: Question, signs = defaultSigns): string[] {
  if (q.operation === "division") {
    const d = q.base,
      dividend = d * q.second,
      result = q.second,
      anchor = [4, 6, 7].includes(result)
        ? 5
        : [8, 9].includes(result)
          ? 10
          : 0;
    const width = Math.max(d, dividend, result, anchor).toString().length,
      n = (v: number) => String(v).padStart(width, " "),
      blank = "_".repeat(width);
    const lines = [`${n(d)} ${signs.multiplication} ${blank} = ${n(dividend)}`];
    if (anchor) {
      const op = result < anchor ? "-" : "+";
      const times = Math.abs(result - anchor);
      lines.push(
        "",
        "----------------",
        "",
        `${n(anchor * d)} ${signs.division} ${n(d)} = ${n(anchor)}`,
        `${n(anchor)} ${Array(times)
          .fill(`${op} ${n(1)}`)
          .join(" ")} = ${blank}`,
      );
    }
    return lines;
  }
  if (q.operation !== "multiplication") return [];
  const factors = [q.base, q.second],
    priority = [2, 6, 4, 9, 7, 3, 8],
    targets = priority.filter(
      (t) =>
        factors.includes(t) &&
        !(factors.includes(5) && [4, 6, 7, 8].includes(t)),
    );
  const approaches: string[][] = targets.map((target) => {
    const x = factors.find((n) => n !== target) ?? target,
      anchor = target <= 7 ? 5 : 10,
      value = anchor * x,
      width = Math.max(x, target * x, target <= 3 ? 0 : value).toString()
        .length,
      n = (v: number) => String(v).padStart(width, " "),
      blank = "_".repeat(width);
    if (target === 2 || target === 3)
      return [`${Array(target).fill(n(x)).join(" + ")} = ${blank}`];
    const op = target < anchor ? "-" : "+";
    return [
      `${anchor} ${signs.multiplication} ${n(x)} = ${n(value)}`,
      `${n(value)} ${Array(Math.abs(target - anchor))
        .fill(`${op} ${n(x)}`)
        .join(" ")} = ${blank}`,
    ];
  });
  if (factors.includes(5)) {
    const other = factors[0] === 5 ? factors[1] : factors[0],
      complement = ({ 3: 2, 5: 4, 7: 6, 9: 8 } as Record<number, number>)[
        other
      ];
    if (complement) {
      const a = complement * 5,
        b = a + 5,
        width = Math.max(complement, 5, a, b).toString().length,
        n = (v: number) => String(v).padStart(width, " ");
      approaches.push([
        `${n(complement)} ${signs.multiplication} ${n(5)} = ${n(a)}`,
        `${n(a)} + ${n(5)} = ${n(b)}`,
      ]);
    }
  }
  return approaches.flatMap((lines, i) =>
    i ? ["", "----------------", "", ...lines] : lines,
  );
}
