(function () {
  "use strict";

  // Hover affordances live in CSS under (hover: hover) and (pointer: fine).
  // Any future pointer-follow effects must gate on event.pointerType === "mouse".

  const STORAGE_KEY = "zaid-redis-playground-v1";
  const MAX_COMMAND_LENGTH = 4096;
  const MAX_KEY_LENGTH = 64;
  const MAX_VALUE_LENGTH = 2048;
  const MAX_KEYS = 64;
  const MAX_LINES = 160;

  const PRESETS = [
    { label: "PING", command: "PING" },
    { label: "SET greeting hello", command: "SET greeting hello" },
    { label: "GET greeting", command: "GET greeting" },
    { label: "KEYS *", command: "KEYS *" },
    { label: "SAVE", command: "SAVE" },
    { label: "DEL greeting", command: "DEL greeting" },
    { label: "HELP", command: "HELP" }
  ];

  function emptyStore() {
    return Object.create(null);
  }

  function cloneStore(store) {
    return Object.assign(emptyStore(), store);
  }

  function normalizeStore(value) {
    const normalized = emptyStore();
    if (!value || typeof value !== "object" || Array.isArray(value)) return normalized;
    for (const [key, entry] of Object.entries(value)) {
      if (Object.keys(normalized).length >= MAX_KEYS) break;
      if (!key || key.length > MAX_KEY_LENGTH) continue;
      if (typeof entry !== "string" || entry.length > MAX_VALUE_LENGTH) continue;
      normalized[key] = entry;
    }
    return normalized;
  }

  function tokenize(value) {
    return [...String(value).matchAll(/"([^"]*)"|'([^']*)'|([^\s]+)/g)].map(
      (match) => match[1] ?? match[2] ?? match[3]
    );
  }

  function escapeCrLf(text) {
    return String(text).replace(/\r/g, "\\r").replace(/\n/g, "\\n");
  }

  function encodeBulk(value) {
    const text = String(value);
    return `$${text.length}\r\n${text}\r\n`;
  }

  function encodeArray(values) {
    return `*${values.length}\r\n${values.map(encodeBulk).join("")}`;
  }

  function encodeCommand(parts) {
    return encodeArray(parts);
  }

  function encodeSimple(value) {
    return `+${value}\r\n`;
  }

  function encodeError(value) {
    return `-ERR ${value}\r\n`;
  }

  function encodeInteger(value) {
    return `:${value}\r\n`;
  }

  function encodeNil() {
    return "$-1\r\n";
  }

  function matchGlob(pattern, value) {
    const source = String(pattern)
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*")
      .replace(/\?/g, ".");
    return new RegExp(`^${source}$`).test(value);
  }

  function sortedKeys(store, pattern) {
    const keys = Object.keys(store).sort();
    if (!pattern || pattern === "*") return keys;
    return keys.filter((key) => matchGlob(pattern, key));
  }

  function execute(store, snapshot, rawCommand) {
    const raw = String(rawCommand || "").trim();
    if (!raw) {
      return {
        store,
        snapshot,
        display: "",
        requestResp: "",
        responseResp: "",
        clear: false,
        skip: true
      };
    }
    if (raw.length > MAX_COMMAND_LENGTH) {
      const message = `command exceeds ${MAX_COMMAND_LENGTH} characters`;
      return {
        store,
        snapshot,
        display: `(error) ${message}`,
        requestResp: "",
        responseResp: encodeError(message),
        clear: false,
        skip: false
      };
    }

    const parts = tokenize(raw);
    const command = (parts.shift() || "").toUpperCase();
    const nextStore = cloneStore(store);
    let nextSnapshot = cloneStore(snapshot);
    let display = "(error) unknown command — type HELP";
    let responseResp = encodeError("unknown command");
    let clear = false;

    if (command === "HELP") {
      display = "PING · SET key value · GET key · DEL key · KEYS [pattern] · SAVE · CLEAR";
      responseResp = encodeSimple(display);
    } else if (command === "CLEAR") {
      clear = true;
      display = "";
      responseResp = "";
    } else if (command === "PING") {
      display = "PONG";
      responseResp = encodeSimple("PONG");
    } else if (command === "SET") {
      const key = parts.shift();
      if (!key || !parts.length) {
        display = "(error) usage: SET key value";
        responseResp = encodeError("wrong number of arguments for 'set' command");
      } else if (key.length > MAX_KEY_LENGTH) {
        display = `(error) key exceeds ${MAX_KEY_LENGTH} characters`;
        responseResp = encodeError("key too long");
      } else if (!Object.hasOwn(nextStore, key) && Object.keys(nextStore).length >= MAX_KEYS) {
        display = `(error) sandbox is limited to ${MAX_KEYS} keys`;
        responseResp = encodeError("too many keys");
      } else {
        const value = parts.join(" ");
        if (value.length > MAX_VALUE_LENGTH) {
          display = `(error) value exceeds ${MAX_VALUE_LENGTH} characters`;
          responseResp = encodeError("value too long");
        } else {
          nextStore[key] = value;
          display = "OK";
          responseResp = encodeSimple("OK");
        }
      }
    } else if (command === "GET") {
      const key = parts[0];
      if (!key) {
        display = "(error) usage: GET key";
        responseResp = encodeError("wrong number of arguments for 'get' command");
      } else if (Object.hasOwn(nextStore, key)) {
        display = nextStore[key];
        responseResp = encodeBulk(nextStore[key]);
      } else {
        display = "(nil)";
        responseResp = encodeNil();
      }
    } else if (command === "DEL") {
      if (!parts.length) {
        display = "(error) usage: DEL key";
        responseResp = encodeError("wrong number of arguments for 'del' command");
      } else {
        let removed = 0;
        for (const key of parts) {
          if (Object.hasOwn(nextStore, key)) {
            delete nextStore[key];
            removed += 1;
          }
        }
        display = String(removed);
        responseResp = encodeInteger(removed);
      }
    } else if (command === "KEYS") {
      const pattern = parts[0] || "*";
      const keys = sortedKeys(nextStore, pattern);
      display = keys.length ? keys.join("\n") : "(empty list or set)";
      responseResp = encodeArray(keys);
    } else if (command === "SAVE") {
      nextSnapshot = cloneStore(nextStore);
      display = "OK";
      responseResp = encodeSimple("OK");
    }

    const originalParts = tokenize(raw);
    const wireParts = originalParts.length
      ? [originalParts[0].toUpperCase(), ...originalParts.slice(1)]
      : [command];

    return {
      store: nextStore,
      snapshot: nextSnapshot,
      display,
      requestResp: clear ? "" : encodeCommand(wireParts),
      responseResp: clear ? "" : responseResp,
      clear,
      skip: false
    };
  }

  function persist(store, snapshot) {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ store: normalizeStore(store), snapshot: normalizeStore(snapshot) })
      );
    } catch {}
  }

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { store: emptyStore(), snapshot: emptyStore() };
      const parsed = JSON.parse(raw);
      return {
        store: normalizeStore(parsed?.store),
        snapshot: normalizeStore(parsed?.snapshot)
      };
    } catch {
      return { store: emptyStore(), snapshot: emptyStore() };
    }
  }

  function renderMap(target, store, emptyLabel) {
    if (!target) return;
    const keys = Object.keys(store).sort();
    target.replaceChildren();
    if (!keys.length) {
      const empty = document.createElement("p");
      empty.className = "redis-map-empty";
      empty.textContent = emptyLabel;
      target.append(empty);
      return;
    }
    const table = document.createElement("table");
    table.className = "redis-map-table";
    const body = document.createElement("tbody");
    for (const key of keys) {
      const row = document.createElement("tr");
      const keyCell = document.createElement("th");
      keyCell.scope = "row";
      keyCell.textContent = key;
      const valueCell = document.createElement("td");
      valueCell.textContent = store[key];
      row.append(keyCell, valueCell);
      body.append(row);
    }
    table.append(body);
    target.append(table);
  }

  function addLine(output, kind, value) {
    const line = document.createElement("p");
    line.className = "redis-line " + kind;
    line.textContent = value;
    output.append(line);
    while (output.childElementCount > MAX_LINES) output.firstElementChild?.remove();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    output.scrollTo({ top: output.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }

  function initPlayground() {
    const root = document.querySelector("[data-redis-playground]");
    if (!root) return;

    const form = root.querySelector("[data-redis-form]");
    const input = root.querySelector("[data-redis-input]");
    const output = root.querySelector("[data-redis-output]");
    const requestView = root.querySelector("[data-redis-request]");
    const responseView = root.querySelector("[data-redis-response]");
    const storeView = root.querySelector("[data-redis-store]");
    const snapshotView = root.querySelector("[data-redis-snapshot]");
    const chips = root.querySelector("[data-redis-chips]");
    const status = root.querySelector("[data-redis-status]");

    let { store, snapshot } = loadPersisted();

    function refreshMaps() {
      renderMap(storeView, store, "In-memory store is empty.");
      renderMap(snapshotView, snapshot, "No SAVE snapshot yet.");
      if (status) {
        const live = Object.keys(store).length;
        const saved = Object.keys(snapshot).length;
        status.textContent = `${live} live key${live === 1 ? "" : "s"} · ${saved} snapshot key${saved === 1 ? "" : "s"}`;
      }
    }

    function showWire(requestResp, responseResp) {
      if (requestView) requestView.textContent = requestResp ? escapeCrLf(requestResp) : "—";
      if (responseView) responseView.textContent = responseResp ? escapeCrLf(responseResp) : "—";
    }

    function runCommand(raw) {
      const result = execute(store, snapshot, raw);
      if (result.skip) return;
      if (result.clear) {
        output.replaceChildren();
        addLine(output, "note", "Output cleared. Store and snapshot are unchanged.");
        showWire("", "");
        return;
      }
      store = result.store;
      snapshot = result.snapshot;
      persist(store, snapshot);
      addLine(output, "command", "> " + raw.trim());
      addLine(output, "response", result.display);
      showWire(result.requestResp, result.responseResp);
      refreshMaps();
    }

    if (chips) {
      for (const preset of PRESETS) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "redis-chip";
        button.textContent = preset.label;
        button.setAttribute("aria-label", `Run ${preset.command}`);
        button.addEventListener("click", () => {
          if (input) input.value = preset.command;
          runCommand(preset.command);
          input?.focus();
        });
        chips.append(button);
      }
    }

    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const raw = input?.value || "";
      if (input) input.value = "";
      runCommand(raw);
    });

    addLine(output, "note", "Mini Redis browser playground · simulated RESP");
    addLine(output, "note", "Type HELP or tap a chip. SAVE copies the live store into the snapshot pane.");
    showWire("", "");
    refreshMaps();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initPlayground, { once: true });
    } else {
      initPlayground();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      execute,
      encodeCommand,
      encodeBulk,
      encodeArray,
      encodeSimple,
      encodeNil,
      encodeInteger,
      matchGlob,
      tokenize,
      normalizeStore,
      emptyStore,
      PRESETS,
      MAX_KEYS
    };
  }
})();
