import { androidButton, androidMessage, t } from "./i18n/messages";
import {
  makePin,
  verifyPin,
  locales,
  type Profile,
  type TableMode,
  type ConcreteOperation,
} from "./storage/repository";
export function openSettings(
  app: HTMLElement,
  profile: () => Profile,
  save: (fn: (p: Profile) => void) => boolean,
  home: () => void,
): void {
  let generation = 0;
  function gate(): void {
    const creating = !profile().pin;
    app.innerHTML = `<button id="cancel">${t("Cancel")}</button><h1>${androidButton("settings_button").label}</h1><p>${creating ? t("Create a numeric PIN to protect settings.") : t("Enter your PIN.")}</p><form><label>PIN <input name="pin" type="password" inputmode="numeric" autocomplete="off" required></label>${creating ? `<label>${t("Confirm PIN")} <input name="confirm" type="password" inputmode="numeric" autocomplete="off" required></label>` : ""}<p role="alert"></p><button>${t("Continue")}</button></form><p>${t("This PIN is a local deterrent; anyone with access to browser data can alter or clear it.")}</p>`;
    app.querySelector<HTMLButtonElement>("#cancel")!.onclick = () => {
      generation++;
      home();
    };
    const gateForm = app.querySelector<HTMLFormElement>("form")!;
    gateForm.addEventListener("input", async () => {
      const token = ++generation;
      const verifier = profile().pin;
      const value = String(new FormData(gateForm).get("pin"));
      if (creating || !verifier || !/^\d+$/.test(value)) return;
      try {
        if (
          (await verifyPin(value, verifier)) &&
          generation === token &&
          gateForm.isConnected
        )
          controls();
      } catch {
        /* Explicit submission reports verifier errors. */
      }
    });
    app.querySelector<HTMLFormElement>("form")!.onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget as HTMLFormElement,
        data = new FormData(form),
        pin = String(data.get("pin"));
      const token = ++generation;
      const feedback = app.querySelector("[role=alert]")!;
      if (!/^\d+$/.test(pin)) {
        feedback.textContent = t("Enter a numeric PIN.");
        return;
      }
      if (creating && pin !== data.get("confirm")) {
        feedback.textContent = t("PINs do not match.");
        return;
      }
      try {
        const verifier = profile().pin;
        if (creating) {
          const value = await makePin(pin);
          if (token !== generation || !form.isConnected) return;
          if (
            !save((p) => {
              p.pin = value;
            })
          )
            return;
        } else if (!verifier || !(await verifyPin(pin, verifier))) {
          if (token === generation && form.isConnected)
            feedback.textContent = t("Incorrect PIN.");
          return;
        }
        if (token === generation && form.isConnected) controls();
      } catch {
        if (token === generation && form.isConnected)
          feedback.textContent = t("Unable to verify PIN.");
      }
    };
  }
  function controls(): void {
    const operation = (m: string) => t(m[0].toUpperCase() + m.slice(1));
    const p = profile(),
      s = p.settings,
      modes: TableMode[] = ["multiplication", "division", "mixed"],
      ops: ConcreteOperation[] = [
        "multiplication",
        "division",
        "addition",
        "subtraction",
      ];
    app.innerHTML = `<button id="back">${t("← Home")}</button><h1>${androidButton("settings_button").label}</h1><form id="settings"><label>${t("Language")} <select name="language">${locales.map((l) => `<option ${l === s.language ? "selected" : ""}>${l}</option>`).join("")}</select></label><label>${t("Repeat errors")} <input name="repeat" type="number" min="0" max="5" value="${s.repeat}"></label><label><input type="checkbox" name="mixCorrectReview" ${s.mixCorrectReview !== false ? "checked" : ""}>${t("Mix correct calculations into review")}</label><button type="button" id="change-pin">${t("Change PIN")}</button><label>${t("Minimum addition result")} <input name="minimumAddition" type="number" min="0" max="2147483647" value="${s.minimumAddition}" required></label><label>${t("Minimum subtraction minuend")} <input name="minimumMinuend" type="number" min="1" max="1000" value="${s.minimumMinuend ?? ""}"></label><label>${t("Maximum subtraction result")} <input name="maximumSubtraction" type="number" min="0" max="999" value="${s.maximumSubtraction ?? ""}"></label><label>${t("Multiplication sign")} <select name="multiplicationSign">${["×", "·"].map((x) => `<option ${x === s.multiplicationSign ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>${t("Division sign")} <select name="divisionSign">${["÷", ":", "/"].map((x) => `<option ${x === s.divisionSign ? "selected" : ""}>${x}</option>`).join("")}</select></label>${modes.map((m) => `<fieldset><legend>${operation(m)} · ${t("Table")}</legend><div class="choices">${Array.from({ length: 12 }, (_, i) => `<label><input type="checkbox" name="table-${m}" value="${i + 1}" ${s.tables[m].includes(i + 1) ? "checked" : ""}>${i + 1}</label>`).join("")}</div></fieldset>`).join("")}<fieldset><legend>${t("Strategy hints")}</legend>${(["multiplication", "division"] as const).map((m) => `<label><input type="checkbox" name="strategy-${m}" ${s.strategyHints[m] ? "checked" : ""}>${operation(m)}</label>`).join("")}</fieldset><fieldset><legend>${t("Leading digits")}</legend>${ops.map((m) => `<label><input type="checkbox" name="leading-${m}" ${s.leadingHints[m] ? "checked" : ""}>${operation(m)}</label>`).join("")}</fieldset><p role="alert"></p><button>${t("Save settings")}</button></form><dialog id="change-pin-dialog" aria-labelledby="change-pin-title"><h2 id="change-pin-title">${androidMessage("create_settings_pin")}</h2><form id="pin" novalidate><label>${androidMessage("pin")} <input name="pin" type="password" inputmode="numeric" autocomplete="new-password"></label><label>${t("Confirm PIN")} <input name="confirm" type="password" inputmode="numeric" autocomplete="new-password"></label><p role="alert"></p><div class="actions"><button>${t("Continue")}</button><button type="button" id="cancel-pin">${t("Cancel")}</button></div></form></dialog>`;
    app.querySelector<HTMLButtonElement>("#back")!.onclick = () => {
      generation++;
      home();
    };
    app.querySelector<HTMLFormElement>("#settings")!.onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget as HTMLFormElement),
        min = f.get("minimumMinuend") ? Number(f.get("minimumMinuend")) : null,
        max = f.get("maximumSubtraction")
          ? Number(f.get("maximumSubtraction"))
          : null;
      if (min !== null && max !== null && max >= min) {
        app.querySelector("#settings [role=alert]")!.textContent = t(
          "Maximum result must be below minimum minuend.",
        );
        return;
      }
      if (
        !save((p) => {
          const s = p.settings;
          s.language = String(f.get("language"));
          s.repeat =
            f.get("repeat") === "" ? s.repeat : Number(f.get("repeat"));
          s.mixCorrectReview = f.has("mixCorrectReview");
          s.minimumAddition = Number(f.get("minimumAddition"));
          s.minimumMinuend = min;
          s.maximumSubtraction = max;
          s.multiplicationSign = f.get("multiplicationSign") as "×" | "·";
          s.divisionSign = f.get("divisionSign") as "÷" | ":" | "/";
          for (const m of modes)
            s.tables[m] = f.getAll(`table-${m}`).map(Number);
          for (const m of ["multiplication", "division"] as const)
            s.strategyHints[m] = f.has(`strategy-${m}`);
          for (const m of ops) s.leadingHints[m] = f.has(`leading-${m}`);
        })
      )
        return;
      document.documentElement.lang = String(f.get("language"));
      controls();
      app.querySelector("#settings [role=alert]")!.textContent =
        t("Settings saved.");
    };
    const pinDialog = app.querySelector<HTMLDialogElement>("#change-pin-dialog")!;
    const pinForm = app.querySelector<HTMLFormElement>("#pin")!;
    app.querySelector<HTMLButtonElement>("#change-pin")!.onclick = () => {
      pinForm.reset();
      pinForm.querySelector("[role=alert]")!.textContent = "";
      pinDialog.showModal();
      pinForm.querySelector<HTMLInputElement>('input[name="pin"]')!.focus();
    };
    app.querySelector<HTMLButtonElement>("#cancel-pin")!.onclick = () => pinDialog.close();
    pinDialog.addEventListener("close", () => generation++);
    app
      .querySelector<HTMLFormElement>("#pin")!
      .addEventListener("input", () => generation++);
    app.querySelector<HTMLFormElement>("#pin")!.onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget as HTMLFormElement,
        f = new FormData(form),
        pin = String(f.get("pin")),
        token = ++generation;
      if (!/^\d+$/.test(pin)) {
        form.querySelector("[role=alert]")!.textContent = t("Enter a numeric PIN.");
        return;
      }
      if (pin !== f.get("confirm")) {
        form.querySelector("[role=alert]")!.textContent = t("PINs do not match.");
        return;
      }
      try {
        const verifier = await makePin(pin);
        if (token !== generation || !form.isConnected) return;
        if (
          !save((p) => {
            p.pin = verifier;
          })
        )
          return;
        pinDialog.close();
      } catch {
        form.querySelector("[role=alert]")!.textContent = t(
          "Unable to change PIN.",
        );
      }
    };
  }
  gate();
}
