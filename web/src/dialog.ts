interface Action {
  label: string;
  run: () => void;
}
interface Request {
  id?: string;
  title?: string;
  equation?: boolean;
  content?: HTMLElement;
  body: string;
  actions: Action[];
  priority: number;
  mandatory?: boolean;
  monospace?: boolean;
}

let active:
  | { request: Request; element: HTMLDialogElement; close: () => void }
  | undefined;
let pending: Request[] = [];
let returnFocus: HTMLElement | null = null;

export function clearDialogs(): void {
  active?.element.remove();
  active = undefined;
  pending = [];
  returnFocus = null;
}

export function dialog(request: Request): void {
  if (
    request.id &&
    (active?.request.id === request.id ||
      pending.some((entry) => entry.id === request.id))
  ) {
    return;
  }
  if (active && request.priority <= active.request.priority) {
    pending.push(request);
    return;
  }
  if (active) {
    pending.unshift(active.request);
    active.element.remove();
  } else {
    returnFocus ??=
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }
  const element = document.createElement("dialog");
  if (request.id) element.dataset.dialog = request.id;
  const body = document.createElement(request.monospace ? "pre" : "p");
  body.textContent = request.body;
  if (request.equation) body.className = "dialog-equation";
  if (request.title) {
    const title = document.createElement("h2");
    title.id = "modal-title";
    title.textContent = request.title;
    element.setAttribute("aria-labelledby", title.id);
    element.append(title);
  } else {
    body.id = "modal-equation";
    element.setAttribute("aria-labelledby", body.id);
  }
  element.append(body);
  if (request.content) element.append(request.content);
  const actions = document.createElement("div");
  actions.className = "actions";
  const close = (action?: Action) => {
    element.close();
    element.remove();
    active = undefined;
    action?.run();
    if (active) return;
    pending.sort((a, b) => b.priority - a.priority);
    const next = pending.shift();
    if (next) dialog(next);
    else {
      if (returnFocus?.isConnected) returnFocus.focus();
      else document.querySelector<HTMLElement>("[data-default-focus]")?.focus();
      returnFocus = null;
    }
  };
  for (const action of request.actions) {
    const button = document.createElement("button");
    button.textContent = action.label;
    button.onclick = () => close(action);
    actions.append(button);
  }
  element.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (!request.mandatory) close();
  });
  if (request.actions.length) element.append(actions);
  document.body.append(element);
  active = { request, element, close };
  element.showModal();
  element.querySelector<HTMLElement>("[autofocus]")?.focus();
}

export function dialogOpen(id?: string): boolean {
  return active !== undefined && (id === undefined || active.request.id === id);
}

export function dismissDialog(id: string): void {
  pending = pending.filter((entry) => entry.id !== id);
  if (active?.request.id === id) active.close();
}
