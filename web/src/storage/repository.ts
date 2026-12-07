export const STORE_KEY = "times-tables:store";
export const LOCK_NAME = "times-tables:owner";
export type TableMode = "multiplication" | "division" | "mixed";
export type ConcreteOperation =
  | Exclude<TableMode, "mixed">
  | "addition"
  | "subtraction";
export interface DetailedSettings {
  detailed?: boolean;
  early?: boolean;
  carryFirst?: boolean;
}
export interface TableSetup extends DetailedSettings {
  highest: number;
  swap: boolean;
  exclude: boolean;
  ordered: boolean;
  autoEnter: boolean;
}
export interface Clock {
  id: string;
  kind: "timer" | "stopwatch";
  duration: number | null;
  elapsed: number;
  correct: number;
  total: number;
}
export interface HistoryRecord extends Clock {
  finishedAt: number;
}
export interface PinVerifier {
  salt: string;
  hash: string;
  iterations: number;
}
export interface Profile {
  id: string;
  tableSetup: Record<TableMode, TableSetup>;
  addition: DetailedSettings & {
    highestInput: number | null;
    highestResult: number | null;
    operandCount?: number;
    autoEnter: boolean;
  };
  subtraction: DetailedSettings & {
    highestInput: number | null;
    lowestResult: number | null;
    autoEnter: boolean;
  };
  wideMultiplication?: DetailedSettings & { minimum: number; highestInput: number | null; highestResult: number | null; autoEnter: boolean };
  wideDivision?: DetailedSettings & { maxDividend: number; maxDivisor: number; remainders: boolean; autoEnter: boolean };
  settings: {
    language: string;
    tables: Record<TableMode, number[]>;
    repeat: number;
    mixCorrectReview?: boolean;
    minimumAddition: number;
    minimumMinuend: number | null;
    maximumSubtraction: number | null;
    multiplicationSign: "×" | "·";
    divisionSign: "÷" | ":" | "/";
    strategyHints: Record<"multiplication" | "division", boolean>;
    leadingHints: Record<ConcreteOperation, boolean>;
  };
  pin: PinVerifier | null;
  scores: Record<TableMode, Record<string, number>>;
  timerMinutes: number;
  clock: Clock | null;
  history: HistoryRecord[];
}
export interface Store {
  schemaVersion: 1;
  revision: number;
  activeProfileId: string;
  profilesById: Record<string, Profile>;
}
export const locales = [
  "en-US",
  "de-CH",
  "de-DE",
  "de-AT",
  "es-ES",
  "fr-FR",
  "it-IT",
  "nl-NL",
];
export function defaultLanguage(language: string): string {
  const value = language.toLowerCase();
  if (value.startsWith("de"))
    return value.startsWith("de-ch")
      ? "de-CH"
      : value.startsWith("de-at")
        ? "de-AT"
        : "de-DE";
  return (
    (
      { es: "es-ES", fr: "fr-FR", it: "it-IT", nl: "nl-NL" } as Record<
        string,
        string
      >
    )[value.split("-")[0]] ?? "en-US"
  );
}
export function createProfile(id: string, language = "en-US"): Profile {
  const setup = (swap: boolean): TableSetup => ({
    highest: 10,
    swap,
    exclude: true,
    ordered: false,
    autoEnter: false,
  });
  const tables = () => Array.from({ length: 12 }, (_, i) => i + 1);
  return {
    id,
    tableSetup: {
      multiplication: setup(true),
      division: setup(false),
      mixed: setup(true),
    },
    addition: { highestInput: null, highestResult: null, autoEnter: false },
    subtraction: { highestInput: null, lowestResult: null, autoEnter: false },
    settings: {
      language: defaultLanguage(language),
      tables: { multiplication: tables(), division: tables(), mixed: tables() },
      repeat: 3,
      mixCorrectReview: true,
      minimumAddition: 0,
      minimumMinuend: null,
      maximumSubtraction: null,
      multiplicationSign: "×",
      divisionSign: "÷",
      strategyHints: { multiplication: true, division: true },
      leadingHints: {
        multiplication: true,
        division: true,
        addition: true,
        subtraction: true,
      },
    },
    pin: null,
    scores: { multiplication: {}, division: {}, mixed: {} },
    timerMinutes: 30,
    clock: null,
    history: [],
  };
}
const integer = (n: unknown, min: number, max: number): n is number =>
  Number.isSafeInteger(n) && (n as number) >= min && (n as number) <= max;
const object = (x: unknown): x is Record<string, any> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
function validClock(c: unknown): c is Clock {
  return (
    object(c) &&
    typeof c.id === "string" &&
    !!c.id &&
    (c.kind === "timer" || c.kind === "stopwatch") &&
    (c.kind === "timer"
      ? integer(c.duration, 1, 86400000)
      : c.duration === null) &&
    integer(c.elapsed, 0, c.duration ?? Number.MAX_SAFE_INTEGER) &&
    integer(c.total, 0, Number.MAX_SAFE_INTEGER) &&
    integer(c.correct, 0, c.total)
  );
}
export function validateStore(value: unknown): Store {
  if (
    !object(value) ||
    value.schemaVersion !== 1 ||
    !integer(value.revision, 0, Number.MAX_SAFE_INTEGER) ||
    typeof value.activeProfileId !== "string" ||
    !value.activeProfileId ||
    !object(value.profilesById) ||
    !Object.prototype.hasOwnProperty.call(
      value.profilesById,
      value.activeProfileId,
    ) ||
    !object(value.profilesById[value.activeProfileId])
  )
    throw new Error("Unreadable or unsupported storage document");
  for (const [id, p] of Object.entries(value.profilesById)) {
    if (
      !object(p) ||
      p.id !== id ||
      !object(p.settings) ||
      !locales.includes(p.settings.language) ||
      !integer(p.settings.repeat, 0, 5) ||
      (p.settings.mixCorrectReview !== undefined && typeof p.settings.mixCorrectReview !== "boolean") ||
      !object(p.tableSetup) ||
      !object(p.settings.tables) ||
      !object(p.scores) ||
      !integer(p.timerMinutes, 1, 1440) ||
      !Array.isArray(p.history) ||
      !("clock" in p) ||
      (p.clock !== null && !validClock(p.clock))
    )
      throw new Error("Invalid profile");
    for (const m of ["multiplication", "division", "mixed"] as const) {
      const t = p.tableSetup[m],
        available = p.settings.tables[m];
      if (
        !object(t) ||
        !integer(t.highest, 1, 1000) ||
        !["swap", "exclude", "ordered", "autoEnter"].every(
          (k) => typeof t[k] === "boolean",
        ) ||
        !Array.isArray(available) ||
        available.some((n: unknown) => !integer(n, 1, 12)) ||
        new Set(available).size !== available.length ||
        !object(p.scores[m]) ||
        Object.entries(p.scores[m]).some(
          ([k, v]) =>
            !(k === "wildcard" || /^(?:[1-9]|1[0-2])$/.test(k)) ||
            !integer(v, 0, Number.MAX_SAFE_INTEGER),
        )
      )
        throw new Error("Invalid table data");
    }
    if (
      p.history.some(
        (c: unknown) =>
          !validClock(c) ||
          !integer((c as HistoryRecord).finishedAt, 0, 8640000000000000),
      ) ||
      new Set(p.history.map((c: HistoryRecord) => c.id)).size !==
        p.history.length ||
      !object(p.addition) ||
      !object(p.subtraction) ||
      !object(p.settings.strategyHints) ||
      !object(p.settings.leadingHints) ||
      !["×", "·"].includes(p.settings.multiplicationSign) ||
      !["÷", ":", "/"].includes(p.settings.divisionSign)
    )
      throw new Error("Invalid profile data");
    const nullableInt = (v: unknown, min: number, max: number) =>
      v === null || integer(v, min, max);
    if (
      !nullableInt(p.addition.highestInput, 1, 1000) ||
      !nullableInt(p.addition.highestResult, 1, 2147483647) ||
      (p.addition.highestInput !== null && p.addition.highestResult !== null) ||
      typeof p.addition.autoEnter !== "boolean" ||
      !nullableInt(p.subtraction.highestInput, 1, 1000) ||
      !nullableInt(p.subtraction.lowestResult, -2147483648, 999) ||
      typeof p.subtraction.autoEnter !== "boolean" ||
      !integer(p.settings.minimumAddition, 0, 2147483647) ||
      !nullableInt(p.settings.minimumMinuend, 1, 1000) ||
      !nullableInt(p.settings.maximumSubtraction, 0, 999) ||
      (p.settings.minimumMinuend !== null &&
        p.settings.maximumSubtraction !== null &&
        p.settings.maximumSubtraction >= p.settings.minimumMinuend) ||
      !["multiplication", "division"].every(
        (k) => typeof p.settings.strategyHints[k] === "boolean",
      ) ||
      !["multiplication", "division", "addition", "subtraction"].every(
        (k) => typeof p.settings.leadingHints[k] === "boolean",
      )
    )
      throw new Error("Invalid settings");
    const detailed = (v: unknown) => object(v) && ["detailed", "early", "carryFirst"].every((k) => v[k] === undefined || typeof v[k] === "boolean");
    if (!detailed(p.addition) || !detailed(p.subtraction) || !detailed(p.tableSetup.multiplication) ||
        (p.addition.operandCount !== undefined && !integer(p.addition.operandCount, 2, 5))) {
      throw new Error("Invalid worksheet settings");
    }
    const mult = p.wideMultiplication, div = p.wideDivision;
    if (mult !== undefined && (!object(mult) || !detailed(mult) || !integer(mult.minimum, 0, 2147483647) ||
        !nullableInt(mult.highestInput, 1, 1000) || !nullableInt(mult.highestResult, 0, 2147483647) ||
        typeof mult.autoEnter !== "boolean")) throw new Error("Invalid multiplication settings");
    if (div !== undefined && (!object(div) || !detailed(div) || !integer(div.maxDividend, 1, 999999) ||
        !integer(div.maxDivisor, 1, 999999) || typeof div.remainders !== "boolean" ||
        typeof div.autoEnter !== "boolean")) throw new Error("Invalid division settings");
    if (
      p.pin !== null &&
      (!object(p.pin) ||
        typeof p.pin.salt !== "string" ||
        !/^[a-f0-9]{32}$/.test(p.pin.salt) ||
        typeof p.pin.hash !== "string" ||
        !/^[a-f0-9]{64}$/.test(p.pin.hash) ||
        !integer(p.pin.iterations, 1, 10000000))
    )
      throw new Error("Invalid PIN verifier");
  }
  return value as unknown as Store;
}
/** The early single-profile document predates the profile map. */
export function migrateStore(value: unknown): Store {
  if (
    object(value) &&
    value.schemaVersion === 0 &&
    object(value.profile) &&
    typeof value.profile.id === "string"
  ) {
    const id = value.profile.id;
    return validateStore({
      schemaVersion: 1,
      revision: value.revision ?? 0,
      activeProfileId: id,
      profilesById: { [id]: value.profile },
    });
  }
  return validateStore(value);
}

/** One adapter owns all access to browser storage. Failed writes never update the confirmed snapshot. */
export class Repository {
  private confirmed: Store | null = null;
  constructor(
    private storage: Pick<Storage, "getItem" | "setItem">,
    private id: () => string = () => crypto.randomUUID(),
  ) {}
  load(language = "en-US", create = true): Store {
    const raw = this.storage.getItem(STORE_KEY);
    if (raw === null) {
      if (!create) throw new Error("No saved learner");
      const id = this.id();
      const profile = createProfile(id, language);
      const store: Store = {
        schemaVersion: 1,
        revision: 0,
        activeProfileId: id,
        profilesById: { [id]: profile },
      };
      this.storage.setItem(STORE_KEY, JSON.stringify(store));
      this.confirmed = store;
    } else {
      const parsed: unknown = JSON.parse(raw);
      const next = migrateStore(parsed);
      if (
        object(parsed) &&
        parsed.schemaVersion !== next.schemaVersion &&
        create
      ) {
        this.storage.setItem(STORE_KEY, JSON.stringify(next));
      }
      this.confirmed = next;
    }
    return structuredClone(this.confirmed);
  }
  mutate(profileId: string, change: (profile: Profile) => void): Store {
    if (!this.confirmed) throw new Error("Repository is not loaded");
    const next = structuredClone(this.confirmed);
    const profile = next.profilesById[profileId];
    if (!profile) throw new Error("Unknown profile");
    change(profile);
    next.revision++;
    validateStore(next);
    this.storage.setItem(STORE_KEY, JSON.stringify(next));
    this.confirmed = next;
    return structuredClone(next);
  }
  snapshot(): Store {
    if (!this.confirmed) throw new Error("Repository is not loaded");
    return structuredClone(this.confirmed);
  }
}
export async function makePin(pin: string): Promise<PinVerifier> {
  if (!/^\d+$/.test(pin)) throw new Error("PIN must contain digits");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 210000;
  const hash = await derivePin(pin, salt, iterations);
  return { salt: hex(salt), hash: hex(hash), iterations };
}
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
async function derivePin(
  pin: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      material,
      256,
    ),
  );
}
export async function verifyPin(
  pin: string,
  verifier: PinVerifier,
): Promise<boolean> {
  if (
    !/^\d+$/.test(pin) ||
    !/^[\da-f]{32}$/i.test(verifier.salt) ||
    !/^[\da-f]{64}$/i.test(verifier.hash)
  )
    return false;
  const salt = Uint8Array.from(verifier.salt.match(/../g)!, (x) =>
    parseInt(x, 16),
  );
  const actual = hex(await derivePin(pin, salt, verifier.iterations));
  let difference = 0;
  for (let i = 0; i < actual.length; i++)
    difference |= actual.charCodeAt(i) ^ verifier.hash.charCodeAt(i);
  return difference === 0;
}
