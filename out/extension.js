"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var vscode9 = __toESM(require("vscode"));

// src/activity/activityManager.ts
var vscode = __toESM(require("vscode"));

// src/activity/activityTypes.ts
var ACTIVITY_PRIORITY = {
  error: 100,
  thinking: 90,
  coding: 90,
  typing: 85,
  waiting: 70,
  reviewing: 60,
  success: 50,
  sleeping: 30,
  paused: 25,
  idle: 10,
  unknown: 20
};
var DIRECT_CONFIDENCE_BONUS = 5;
var MANUAL_CONFIDENCE_BONUS = 15;
function activityScore(state, confidence) {
  let score = ACTIVITY_PRIORITY[state];
  if (confidence === "direct") {
    score += DIRECT_CONFIDENCE_BONUS;
  } else if (confidence === "manual") {
    score += MANUAL_CONFIDENCE_BONUS;
  }
  return score;
}
var STATE_LABELS = {
  idle: "Idle",
  thinking: "Thinking",
  typing: "Typing",
  coding: "Coding",
  reviewing: "Reviewing",
  waiting: "Waiting",
  success: "Success",
  error: "Needs attention",
  paused: "Paused",
  sleeping: "Sleeping",
  unknown: "Unknown"
};
var STATE_MESSAGES = {
  idle: "is taking a break.",
  thinking: "is thinking...",
  typing: "is typing.",
  coding: "is busy coding.",
  reviewing: "is checking things out.",
  waiting: "is waiting for a reply.",
  success: "Nice! Task completed.",
  error: "Something needs attention.",
  paused: "is taking a pause.",
  sleeping: "is dozing off.",
  unknown: "is waiting for activity information."
};

// src/activity/activityStateMachine.ts
var ActivityStateMachine = class {
  constructor(now = () => Date.now()) {
    this.now = now;
  }
  activities = /* @__PURE__ */ new Map();
  overlay;
  lastEventAt = 0;
  /** The state the character should currently be in. */
  getState() {
    if (this.overlay && this.overlay.until <= this.now()) {
      this.overlay = void 0;
    }
    if (this.overlay) {
      return this.overlay.state;
    }
    return this.deriveState();
  }
  /** Timestamp of the most recent accepted event. */
  getLastEventAt() {
    return this.lastEventAt;
  }
  /** All currently live activities. */
  getActiveActivities() {
    return [...this.activities.values()];
  }
  /** The live activity that currently drives the character, if any. */
  getPrimaryActivity() {
    let best;
    for (const activity of this.activities.values()) {
      if (!best) {
        best = activity;
        continue;
      }
      const score = activityScore(activity.state, activity.confidence) - activityScore(best.state, best.confidence);
      if (score > 0) {
        best = activity;
      } else if (score === 0 && activity.startedAt > best.startedAt) {
        best = activity;
      }
    }
    return best;
  }
  /**
   * Applies an event.
   *
   * @returns the resulting state, or `undefined` when the event was a
   * duplicate or was not applicable.
   */
  apply(event) {
    this.lastEventAt = Math.max(this.lastEventAt, event.timestamp);
    switch (event.phase) {
      case "started":
        return this.onStarted(event);
      case "updated":
        return this.onUpdated(event);
      case "completed":
        return this.onCompleted(event);
      case "failed":
        return this.onFailed(event);
      case "cancelled":
        return this.onCancelled(event);
      case "unknown":
        return this.onUpdated(event);
      default:
        return void 0;
    }
  }
  onStarted(event) {
    const existing = this.activities.get(event.id);
    if (existing) {
      this.activities.set(event.id, { ...existing, description: event.description });
      return this.getState();
    }
    this.activities.set(event.id, {
      id: event.id,
      kind: event.kind,
      source: event.source,
      confidence: event.confidence,
      state: event.state,
      startedAt: event.timestamp,
      description: event.description,
      direct: event.direct
    });
    if (event.state !== "error" && this.overlay) {
      this.overlay = void 0;
    }
    return this.getState();
  }
  onUpdated(event) {
    const existing = this.activities.get(event.id);
    if (!existing) {
      return void 0;
    }
    this.activities.set(event.id, {
      ...existing,
      state: event.state,
      description: event.description
    });
    return this.getState();
  }
  onCompleted(event) {
    const existing = this.activities.get(event.id);
    if (!existing) {
      return void 0;
    }
    this.activities.delete(event.id);
    this.showOverlay("success");
    return this.getState();
  }
  onFailed(event) {
    const existing = this.activities.get(event.id);
    if (!existing) {
      return void 0;
    }
    this.activities.delete(event.id);
    this.showOverlay("error");
    return this.getState();
  }
  onCancelled(event) {
    const existed = this.activities.delete(event.id);
    if (!existed) {
      return void 0;
    }
    return this.getState();
  }
  /**
   * Shows a temporary overlay.
   *
   * @param duration how long the overlay lasts in milliseconds
   */
  showOverlay(state, at = this.now(), duration = state === "success" ? 1600 : 2600) {
    this.overlay = { state, until: at + duration };
  }
  /** Clears every tracked activity and overlay. */
  reset() {
    this.activities.clear();
    this.overlay = void 0;
  }
  /**
   * Removes every inferred activity.
   *
   * Used when the user turns inferred activity off: the character should
   * stop reacting to generic editor signals immediately, not when the
   * existing ones happen to expire.
   */
  dropInferred() {
    const dropped = [];
    for (const [id, activity] of this.activities) {
      if (activity.confidence === "inferred") {
        dropped.push(activity);
        this.activities.delete(id);
      }
    }
    return dropped;
  }
  /**
   * Removes activities that started longer than `maxAgeMs` ago.
   *
   * This only expires *inferred* activity. A directly observed operation is
   * left alone until it reports its own completion, because a timeout is
   * never evidence that a task finished.
   */
  expireStale(maxAgeMs, at = this.now()) {
    const expired = [];
    for (const [id, activity] of this.activities) {
      if (activity.confidence === "inferred" && at - activity.startedAt > maxAgeMs) {
        expired.push(activity);
        this.activities.delete(id);
      }
    }
    return expired;
  }
  deriveState() {
    const primary = this.getPrimaryActivity();
    if (!primary) {
      return "idle";
    }
    return primary.state;
  }
};

// src/activity/activityManager.ts
var HISTORY_KEY = "copilotPixelCompanion.history";
var ActivityManager = class {
  machine;
  adapters = [];
  subscriptions = [];
  history = [];
  stateEmitter = new vscode.EventEmitter();
  historyEmitter = new vscode.EventEmitter();
  maxHistory = 20;
  timeoutSeconds = 30;
  timeoutTimer;
  /** When false, inferred activity is dropped before it reaches the machine. */
  allowInferred = true;
  /** When true, only manual activity is accepted. */
  manualOnly = false;
  /** Local storage used to keep the timeline between sessions. */
  storage;
  persist = false;
  constructor(adapters) {
    this.adapters = adapters;
    this.machine = new ActivityStateMachine();
  }
  /** Fires for every accepted activity event. */
  onDidChangeActivity = this.stateEmitter.event;
  /** Fires whenever the timeline changes. */
  onDidChangeHistory = this.historyEmitter.event;
  /** Starts every adapter and wires their events into the state machine. */
  activate() {
    for (const adapter of this.adapters) {
      if (!adapter.isAvailable()) {
        continue;
      }
      const registration = adapter.activate((event) => this.handleEvent(event));
      this.subscriptions.push(registration);
    }
    this.timeoutTimer = setInterval(() => {
      const expired = this.machine.expireStale(this.timeoutSeconds * 1e3);
      if (expired.length > 0) {
        for (const activity of expired) {
          this.pushHistory({
            id: `${activity.id}:expired`,
            timestamp: Date.now(),
            label: `${activity.description} (expired)`,
            source: activity.source,
            confidence: activity.confidence,
            direct: activity.direct
          });
        }
        this.stateEmitter.fire({
          id: "manager:expired",
          kind: "edit",
          phase: "updated",
          source: "vscode-editor",
          confidence: "inferred",
          timestamp: Date.now(),
          description: "Inferred activity expired",
          state: "idle",
          direct: false
        });
      }
    }, 5e3);
  }
  /** The current character state. */
  getState() {
    return this.machine.getState();
  }
  /** The activity currently driving the character. */
  getPrimaryActivity() {
    return this.machine.getPrimaryActivity();
  }
  /** All live activities. */
  getActiveActivities() {
    return this.machine.getActiveActivities();
  }
  /** The bounded timeline, newest first. */
  getHistory() {
    return [...this.history].reverse();
  }
  /** Availability of every adapter, for the diagnostics view. */
  getAdapterAvailability() {
    return this.adapters.map((adapter) => ({
      id: adapter.id,
      name: adapter.name,
      available: adapter.isAvailable(),
      reason: adapter.getUnavailableReason?.()
    }));
  }
  /** Clears the timeline. */
  clearHistory() {
    this.history.length = 0;
    this.historyEmitter.fire();
    void this.storage?.update(HISTORY_KEY, []);
  }
  /**
   * Enables or disables keeping the timeline between sessions.
   *
   * Only sanitized labels, sources, confidence values and timestamps are
   * stored - never prompts, responses, code or paths.
   */
  async setPersistence(enabled, storage) {
    this.storage = storage;
    this.persist = enabled;
    if (!enabled) {
      await this.storage?.update(HISTORY_KEY, []);
      return;
    }
    const stored = this.storage?.get(HISTORY_KEY, []);
    if (Array.isArray(stored) && stored.length > 0) {
      this.history.length = 0;
      for (const entry of stored) {
        this.history.push(entry);
      }
      while (this.history.length > this.maxHistory) {
        this.history.shift();
      }
      this.historyEmitter.fire();
    }
  }
  /** Applies new limits from the configuration. */
  applySettings(maxHistory, timeoutSeconds) {
    this.maxHistory = maxHistory;
    this.timeoutSeconds = timeoutSeconds;
    while (this.history.length > this.maxHistory) {
      this.history.pop();
    }
  }
  /**
   * Turns the inferred-activity and manual-mode settings on or off.
   *
   * Disabling inferred activity also drops the inferred activities that are
   * already live, so the character stops reacting to them immediately.
   */
  setDetectionMode(allowInferred, manualOnly) {
    this.allowInferred = allowInferred;
    this.manualOnly = manualOnly;
    if (!allowInferred) {
      this.machine.dropInferred();
    }
  }
  /**
   * Feeds an event into the state machine.
   *
   * @returns true when the event changed anything
   */
  handleEvent(event) {
    if (!this.accepts(event)) {
      return false;
    }
    const before = this.machine.getState();
    const result = this.machine.apply(event);
    if (result === void 0) {
      this.pushHistory(this.toHistoryEntry(event));
      return false;
    }
    const after = this.machine.getState();
    this.pushHistory(this.toHistoryEntry(event));
    if (before !== after || event.phase === "started") {
      this.stateEmitter.fire(event);
    }
    return true;
  }
  /** Whether an event is allowed through given the current detection mode. */
  accepts(event) {
    if (this.manualOnly) {
      return event.confidence === "manual";
    }
    if (!this.allowInferred && event.confidence === "inferred") {
      return false;
    }
    return true;
  }
  toHistoryEntry(event) {
    return {
      id: `${event.id}:${event.phase}:${event.timestamp}`,
      timestamp: event.timestamp,
      label: event.description,
      source: event.source,
      confidence: event.confidence,
      direct: event.direct
    };
  }
  pushHistory(entry) {
    this.history.push(entry);
    while (this.history.length > this.maxHistory) {
      this.history.shift();
    }
    this.historyEmitter.fire();
    if (this.persist && this.storage) {
      void this.storage.update(HISTORY_KEY, [...this.history]);
    }
  }
  dispose() {
    if (this.timeoutTimer) {
      clearInterval(this.timeoutTimer);
      this.timeoutTimer = void 0;
    }
    for (const subscription of this.subscriptions.splice(0)) {
      subscription.dispose();
    }
    this.stateEmitter.dispose();
    this.historyEmitter.dispose();
  }
};

// src/activity/copilotActivityAdapter.ts
var vscode2 = __toESM(require("vscode"));
var CopilotActivityAdapter = class {
  id = "copilot";
  name = "GitHub Copilot";
  copilotInstalled = false;
  copilotEnabled = false;
  chatModelsObserved = false;
  disposables = [];
  constructor() {
    this.copilotInstalled = this.detectCopilotExtension();
  }
  isAvailable() {
    return this.copilotInstalled;
  }
  getUnavailableReason() {
    if (this.copilotInstalled) {
      return void 0;
    }
    return "GitHub Copilot is not installed in this window.";
  }
  /**
   * Extra detail used by the diagnostics view.
   */
  describeIntegration() {
    return {
      installed: this.copilotInstalled,
      enabled: this.copilotEnabled,
      chatModelsObserved: this.chatModelsObserved,
      // Always false: the stable API exposes no Copilot request lifecycle.
      directLifecycleEvents: false
    };
  }
  activate(onEvent) {
    this.disposables.push(
      vscode2.extensions.onDidChange(() => {
        this.copilotInstalled = this.detectCopilotExtension();
      })
    );
    if (vscode2.lm?.onDidChangeChatModels) {
      this.disposables.push(
        vscode2.lm.onDidChangeChatModels(() => {
          this.chatModelsObserved = true;
          this.copilotEnabled = true;
          onEvent({
            id: "copilot-models",
            kind: "chat",
            phase: "updated",
            source: "copilot-chat",
            confidence: "direct",
            timestamp: Date.now(),
            description: "Copilot model list changed",
            state: "thinking",
            direct: true
          });
        })
      );
    }
    return {
      dispose: () => {
        for (const disposable of this.disposables.splice(0)) {
          disposable.dispose();
        }
      }
    };
  }
  detectCopilotExtension() {
    const candidates = [
      "github.copilot",
      "github.copilot-chat",
      "github.copilot-chat-ui"
    ];
    for (const id of candidates) {
      const extension = vscode2.extensions.getExtension(id);
      if (extension) {
        return true;
      }
    }
    return false;
  }
};
var ToolActivityAdapter = class {
  id = "lm-tools";
  name = "Language model tools";
  tools = /* @__PURE__ */ new Map();
  onEvent;
  disposables = [];
  constructor(onEvent) {
    this.onEvent = onEvent;
  }
  isAvailable() {
    return typeof vscode2.lm?.registerTool === "function";
  }
  getUnavailableReason() {
    return this.isAvailable() ? void 0 : "The language model tool API is not available in this VS Code version.";
  }
  activate(onEvent) {
    this.onEvent = onEvent;
    return {
      dispose: () => {
        for (const disposable of this.disposables.splice(0)) {
          disposable.dispose();
        }
        for (const disposable of this.tools.values()) {
          disposable.dispose();
        }
        this.tools.clear();
      }
    };
  }
  /**
   * Registers a tool that reports its own execution as activity.
   *
   * This is the one way an extension can produce a genuinely
   * Copilot-attributable signal: the tool is invoked *by* the language
   * model, and VS Code routes that invocation to us.
   */
  registerTool(name, title) {
    if (!this.isAvailable() || this.tools.has(name)) {
      return;
    }
    const disposable = vscode2.lm.registerTool(name, {
      prepareInvocation: () => ({
        invocationMessage: `Running ${title}`
      }),
      invoke: () => {
        const id = `tool:${name}:${Date.now()}`;
        this.onEvent?.({
          id,
          kind: "tool",
          phase: "started",
          source: "copilot-tools",
          confidence: "direct",
          timestamp: Date.now(),
          description: `Tool: ${title}`,
          state: "coding",
          direct: true
        });
        this.onEvent?.({
          id,
          kind: "tool",
          phase: "completed",
          source: "copilot-tools",
          confidence: "direct",
          timestamp: Date.now(),
          description: `Tool: ${title}`,
          state: "coding",
          direct: true
        });
        return { content: [] };
      }
    });
    this.tools.set(name, disposable);
  }
};

// src/activity/editorActivityAdapter.ts
var vscode3 = __toESM(require("vscode"));
var EditorActivityAdapter = class {
  id = "editor";
  name = "Editor activity (inferred)";
  disposables = [];
  debounce;
  editCounter = 0;
  activityId = "editor-activity";
  isAvailable() {
    return true;
  }
  getUnavailableReason() {
    return void 0;
  }
  activate(onEvent) {
    this.disposables.push(
      vscode3.workspace.onDidChangeTextDocument((event) => {
        if (event.document.uri.scheme === "output") {
          return;
        }
        this.scheduleEditActivity(onEvent);
      })
    );
    this.disposables.push(
      vscode3.window.onDidChangeActiveTextEditor(() => {
        this.emit(
          onEvent,
          "Switched to another editor",
          "reviewing",
          "vscode-editor"
        );
      })
    );
    this.disposables.push(
      vscode3.workspace.onDidSaveTextDocument(() => {
        this.emit(
          onEvent,
          "File saved",
          "coding",
          "vscode-workspace"
        );
      })
    );
    return {
      dispose: () => {
        for (const disposable of this.disposables.splice(0)) {
          disposable.dispose();
        }
        if (this.debounce) {
          clearTimeout(this.debounce);
          this.debounce = void 0;
        }
      }
    };
  }
  /**
   * Coalesces rapid document edits into a single activity so a burst of
   * keystrokes does not spam the timeline.
   */
  scheduleEditActivity(onEvent) {
    if (this.debounce) {
      clearTimeout(this.debounce);
    }
    this.debounce = setTimeout(() => {
      this.debounce = void 0;
      this.editCounter += 1;
      this.emit(
        onEvent,
        "Editor content changed",
        "coding",
        "vscode-editor",
        this.editCounter
      );
    }, 700);
  }
  emit(onEvent, description, state, source, counter) {
    onEvent({
      id: counter === void 0 ? this.activityId : `${this.activityId}:${counter}`,
      kind: "edit",
      phase: counter === void 0 ? "started" : "started",
      source,
      confidence: "inferred",
      timestamp: Date.now(),
      description,
      state,
      direct: false
    });
  }
};

// src/activity/manualActivityAdapter.ts
var ManualActivityAdapter = class {
  id = "manual";
  name = "Manual control";
  currentState = "idle";
  emitter;
  isAvailable() {
    return true;
  }
  getUnavailableReason() {
    return void 0;
  }
  activate(onEvent) {
    this.emitter = onEvent;
    return {
      dispose: () => {
        this.emitter = void 0;
      }
    };
  }
  /** Sets the character state explicitly. */
  setState(state) {
    this.currentState = state;
    this.emitter?.({
      id: `manual:${state}`,
      kind: "manual",
      phase: "started",
      source: "manual",
      confidence: "manual",
      timestamp: Date.now(),
      description: `Manual: ${state}`,
      state,
      direct: false
    });
  }
  getState() {
    return this.currentState;
  }
};

// src/character/characterRegistry.ts
var fs = __toESM(require("fs"));
var path = __toESM(require("path"));
var CharacterRegistry = class {
  constructor(spritesRoot) {
    this.spritesRoot = spritesRoot;
  }
  characters = /* @__PURE__ */ new Map();
  /**
   * Loads every character found under the sprites root.
   *
   * @returns the ids that were loaded, in discovery order
   */
  load() {
    this.characters.clear();
    if (!fs.existsSync(this.spritesRoot)) {
      return [];
    }
    for (const entry of fs.readdirSync(this.spritesRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      const manifestPath = path.join(this.spritesRoot, entry.name, "manifest.json");
      if (!fs.existsSync(manifestPath)) {
        continue;
      }
      try {
        const raw = fs.readFileSync(manifestPath, "utf8");
        const manifest = JSON.parse(raw);
        this.characters.set(manifest.id, this.toDefinition(manifest));
      } catch {
      }
    }
    return [...this.characters.keys()];
  }
  get(id) {
    return this.characters.get(id);
  }
  has(id) {
    return this.characters.has(id);
  }
  list() {
    return [...this.characters.values()];
  }
  get defaultId() {
    return this.characters.has("byte") ? "byte" : [...this.characters.keys()][0] ?? "";
  }
  toDefinition(manifest) {
    const states = {};
    for (const [id, state] of Object.entries(manifest.states)) {
      states[id] = {
        id,
        file: state.file,
        frames: state.frames,
        duration: state.duration,
        loop: state.loop
      };
    }
    return {
      id: manifest.id,
      displayName: manifest.name,
      personality: manifest.personality,
      frameWidth: manifest.frameWidth,
      frameHeight: manifest.frameHeight,
      preferredSpeed: 1,
      palette: {},
      states
    };
  }
};

// src/commands/commandManager.ts
var vscode4 = __toESM(require("vscode"));
var MANUAL_STATES = [
  "idle",
  "thinking",
  "typing",
  "coding",
  "reviewing",
  "waiting",
  "success",
  "error",
  "paused",
  "sleeping"
];
var CommandManager = class {
  constructor(configuration, activityManager, manualAdapter, characters, viewProvider, logger) {
    this.configuration = configuration;
    this.activityManager = activityManager;
    this.manualAdapter = manualAdapter;
    this.characters = characters;
    this.viewProvider = viewProvider;
    this.logger = logger;
  }
  disposables = [];
  register() {
    const register = (id, handler) => {
      this.disposables.push(
        vscode4.commands.registerCommand(id, async (...args) => {
          try {
            await handler(...args);
          } catch (error) {
            this.logger.error(`Command ${id} failed.`, error);
            void vscode4.window.showErrorMessage(
              "Copilot Pixel Companion: the command could not be completed."
            );
          }
        })
      );
    };
    register("copilotPixelCompanion.show", () => this.viewProvider.reveal());
    register("copilotPixelCompanion.hide", () => this.hideCompanion());
    register("copilotPixelCompanion.toggle", () => this.toggleCompanion());
    register("copilotPixelCompanion.setCharacter", () => this.setCharacter());
    register("copilotPixelCompanion.setEnvironment", () => this.setEnvironment());
    register(
      "copilotPixelCompanion.setAnimationEnabled",
      () => this.setAnimationEnabled()
    );
    register(
      "copilotPixelCompanion.setManualState",
      (state) => this.setManualState(state)
    );
    register("copilotPixelCompanion.clearActivityHistory", () => {
      this.activityManager.clearHistory();
    });
    register("copilotPixelCompanion.resetSettings", () => this.resetSettings());
    register(
      "copilotPixelCompanion.showDiagnostics",
      () => this.showDiagnostics()
    );
  }
  async hideCompanion() {
    await vscode4.commands.executeCommand("workbench.action.closeSidebar");
  }
  async toggleCompanion() {
    const container = await vscode4.commands.executeCommand(
      "workbench.view.extension.copilotPixelCompanion"
    );
    if (container?.visible) {
      await vscode4.commands.executeCommand("workbench.action.closeSidebar");
    } else {
      this.viewProvider.reveal();
    }
  }
  async setCharacter() {
    const available = this.characters.list();
    if (available.length === 0) {
      void vscode4.window.showWarningMessage(
        "Copilot Pixel Companion: no characters were found in the media folder."
      );
      return;
    }
    const picked = await vscode4.window.showQuickPick(
      available.map((character) => ({
        label: character.displayName,
        description: character.personality,
        detail: `Character id: ${character.id}`,
        id: character.id
      })),
      { placeHolder: "Choose a companion character" }
    );
    if (picked) {
      await this.configuration.update("character", picked.id);
    }
  }
  async setEnvironment() {
    const environments = [
      { id: "cozyDesk", label: "Cozy Desk" },
      { id: "nightStudio", label: "Night Studio" },
      { id: "pixelGarden", label: "Pixel Garden" }
    ];
    const picked = await vscode4.window.showQuickPick(environments, {
      placeHolder: "Choose an environment"
    });
    if (picked) {
      await this.configuration.update("environment", picked.id);
    }
  }
  async setAnimationEnabled() {
    const current = this.configuration.config.animationsEnabled;
    await this.configuration.update("animationsEnabled", !current);
  }
  async setManualState(state) {
    let target;
    if (typeof state === "string" && MANUAL_STATES.includes(state)) {
      target = state;
    } else {
      const picked = await vscode4.window.showQuickPick(
        MANUAL_STATES.map((value) => ({
          label: value,
          description: this.describeState(value),
          id: value
        })),
        { placeHolder: "Choose a manual character state" }
      );
      target = picked?.id;
    }
    if (!target) {
      return;
    }
    if (!this.configuration.config.manualMode) {
      await this.configuration.update("manualMode", true);
    }
    this.manualAdapter.setState(target);
  }
  describeState(state) {
    switch (state) {
      case "idle":
        return "Relaxed, occasional blinking";
      case "thinking":
        return "Looking upward with thought bubbles";
      case "typing":
        return "Typing on a miniature keyboard";
      case "coding":
        return "Working at a miniature computer";
      case "reviewing":
        return "Inspecting a code document";
      case "success":
        return "Short celebration";
      case "error":
        return "Gentle concerned reaction";
      case "waiting":
        return "Waiting for a reply";
      case "paused":
        return "Sitting down, minimal movement";
      case "sleeping":
        return "Closed eyes with floating Z particles";
      default:
        return "";
    }
  }
  async resetSettings() {
    const confirmation = await vscode4.window.showWarningMessage(
      "Reset every Copilot Pixel Companion setting to its default?",
      { modal: true },
      "Reset"
    );
    if (confirmation === "Reset") {
      await this.configuration.reset();
      void vscode4.window.showInformationMessage(
        "Copilot Pixel Companion settings were reset."
      );
    }
  }
  async showDiagnostics() {
    const adapters = this.activityManager.getAdapterAvailability();
    const lines = ["Copilot Pixel Companion diagnostics", ""];
    for (const adapter of adapters) {
      lines.push(
        `${adapter.available ? "[available]" : "[unavailable]"} ${adapter.name}` + (adapter.reason ? ` - ${adapter.reason}` : "")
      );
    }
    lines.push("");
    lines.push(
      "No prompts, responses, source code or workspace paths are collected or transmitted."
    );
    this.logger.info(lines.join("\n"));
    this.logger.show();
    await vscode4.commands.executeCommand(
      "workbench.action.openSettings",
      "copilotPixelCompanion"
    );
  }
  /** Applies the current configuration to the status bar and view. */
  syncConfiguration(config) {
    this.activityManager.applySettings(
      config.maxActivityHistory,
      config.activityTimeoutSeconds
    );
    this.activityManager.setDetectionMode(
      config.showInferredActivity,
      config.manualMode
    );
  }
  dispose() {
    for (const disposable of this.disposables.splice(0)) {
      disposable.dispose();
    }
  }
};

// src/configuration/configurationManager.ts
var vscode5 = __toESM(require("vscode"));
var CONFIG_SECTION = "copilotPixelCompanion";
var SPEEDS = ["slow", "normal", "fast"];
var SIZES = ["small", "medium", "large"];
var ConfigurationManager = class {
  emitter = new vscode5.EventEmitter();
  cached;
  subscription;
  constructor() {
    this.cached = this.read();
    this.subscription = vscode5.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(CONFIG_SECTION)) {
        this.cached = this.read();
        this.emitter.fire(this.cached);
      }
    });
  }
  get config() {
    return this.cached;
  }
  /** Fires whenever any companion setting changes. */
  onDidChange = this.emitter.event;
  /** Reads the current configuration, applying defaults and validation. */
  read() {
    const config = vscode5.workspace.getConfiguration(CONFIG_SECTION);
    return {
      enabled: config.get("enabled", true),
      character: config.get("character", "byte"),
      environment: config.get("environment", "cozyDesk"),
      animationsEnabled: config.get("animationsEnabled", true),
      animationSpeed: this.oneOf(config.get("animationSpeed"), SPEEDS, "normal"),
      characterSize: this.oneOf(config.get("characterSize"), SIZES, "medium"),
      reducedMotion: config.get("reducedMotion", false),
      showStatusBar: config.get("showStatusBar", true),
      showElapsedTime: config.get("showElapsedTime", true),
      showActivityTimeline: config.get("showActivityTimeline", true),
      showInferredActivity: config.get("showInferredActivity", true),
      manualMode: config.get("manualMode", false),
      activityTimeoutSeconds: this.bounded(
        config.get("activityTimeoutSeconds"),
        5,
        600,
        30
      ),
      persistActivityHistory: config.get("persistActivityHistory", false),
      showActivityDetails: config.get("showActivityDetails", true),
      maxActivityHistory: this.bounded(
        config.get("maxActivityHistory"),
        5,
        100,
        20
      )
    };
  }
  /** Writes a single setting, scoped to the workspace when one is open. */
  async update(key, value) {
    const config = vscode5.workspace.getConfiguration(CONFIG_SECTION);
    const target = vscode5.workspace.workspaceFolders?.length ? vscode5.ConfigurationTarget.Workspace : vscode5.ConfigurationTarget.Global;
    await config.update(key, value, target);
  }
  /** Restores every setting to its packaged default. */
  async reset() {
    const config = vscode5.workspace.getConfiguration(CONFIG_SECTION);
    const target = vscode5.workspace.workspaceFolders?.length ? vscode5.ConfigurationTarget.Workspace : vscode5.ConfigurationTarget.Global;
    const keys = [
      "enabled",
      "character",
      "environment",
      "animationsEnabled",
      "animationSpeed",
      "characterSize",
      "reducedMotion",
      "showStatusBar",
      "showElapsedTime",
      "showActivityTimeline",
      "showInferredActivity",
      "manualMode",
      "activityTimeoutSeconds",
      "persistActivityHistory",
      "showActivityDetails",
      "maxActivityHistory"
    ];
    for (const key of keys) {
      const entry = config.inspect(key);
      await config.update(key, entry?.defaultValue, target);
    }
  }
  dispose() {
    this.subscription.dispose();
    this.emitter.dispose();
  }
  oneOf(value, allowed, fallback) {
    return value && allowed.includes(value) ? value : fallback;
  }
  bounded(value, min, max, fallback) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return fallback;
    }
    return Math.min(max, Math.max(min, Math.round(value)));
  }
};

// src/utilities/logger.ts
var vscode6 = __toESM(require("vscode"));
var Logger = class {
  channel;
  seen = /* @__PURE__ */ new Set();
  constructor(name) {
    this.channel = vscode6.window.createOutputChannel(name);
  }
  info(message) {
    this.channel.appendLine(`[info] ${message}`);
  }
  warn(message) {
    this.channel.appendLine(`[warn] ${message}`);
  }
  /** Logs an error once per distinct message. */
  error(message, error) {
    const key = `${message}:${error instanceof Error ? error.message : ""}`;
    if (this.seen.has(key)) {
      return;
    }
    this.seen.add(key);
    this.channel.appendLine(`[error] ${message}`);
    if (error instanceof Error && error.stack) {
      this.channel.appendLine(error.stack);
    }
  }
  show() {
    this.channel.show(true);
  }
  dispose() {
    this.channel.dispose();
  }
};

// src/views/companionViewProvider.ts
var vscode7 = __toESM(require("vscode"));

// src/protocol/messages.ts
var ACTIVITY_STATES = [
  "idle",
  "thinking",
  "typing",
  "coding",
  "reviewing",
  "waiting",
  "success",
  "error",
  "paused",
  "sleeping",
  "unknown"
];
function validateWebviewMessage(message) {
  if (!message || typeof message !== "object") {
    return void 0;
  }
  const candidate = message;
  switch (candidate.type) {
    case "requestInitialState":
      return { type: "requestInitialState" };
    case "setManualState":
      if (typeof candidate.state === "string" && ACTIVITY_STATES.includes(candidate.state)) {
        return { type: "setManualState", state: candidate.state };
      }
      return void 0;
    case "setCharacter":
      if (typeof candidate.characterId === "string" && candidate.characterId.length > 0) {
        return { type: "setCharacter", characterId: candidate.characterId };
      }
      return void 0;
    case "setEnvironment":
      if (typeof candidate.environmentId === "string" && candidate.environmentId.length > 0) {
        return { type: "setEnvironment", environmentId: candidate.environmentId };
      }
      return void 0;
    case "setAnimationsEnabled":
      if (typeof candidate.enabled === "boolean") {
        return { type: "setAnimationsEnabled", enabled: candidate.enabled };
      }
      return void 0;
    case "clearHistory":
      return { type: "clearHistory" };
    case "openSettings":
      return {
        type: "openSettings",
        settingId: typeof candidate.settingId === "string" ? candidate.settingId : void 0
      };
    case "reportError":
      if (typeof candidate.message === "string") {
        return {
          type: "reportError",
          message: candidate.message.slice(0, 500)
        };
      }
      return void 0;
    default:
      return void 0;
  }
}

// src/views/companionViewProvider.ts
var VIEW_ID = "copilotPixelCompanion.view";
var ENVIRONMENTS = [
  { id: "cozyDesk", label: "Cozy Desk" },
  { id: "nightStudio", label: "Night Studio" },
  { id: "pixelGarden", label: "Pixel Garden" }
];
var MANUAL_STATES2 = [
  "idle",
  "thinking",
  "typing",
  "coding",
  "reviewing",
  "waiting",
  "success",
  "error",
  "paused",
  "sleeping"
];
var CompanionViewProvider = class {
  constructor(extensionUri, activityManager, configuration, characters, logger) {
    this.extensionUri = extensionUri;
    this.activityManager = activityManager;
    this.configuration = configuration;
    this.characters = characters;
    this.logger = logger;
    this.subscriptions.push(
      this.activityManager.onDidChangeActivity(() => {
        this.postActivityChanged();
      })
    );
    this.subscriptions.push(
      this.activityManager.onDidChangeHistory(() => {
        this.post({
          type: "historyChanged",
          payload: { entries: this.activityManager.getHistory() }
        });
      })
    );
    this.subscriptions.push(
      this.configuration.onDidChange((config) => {
        this.postConfiguration(config);
        void this.refreshCharacter();
        void this.refreshEnvironment();
      })
    );
  }
  view;
  subscriptions = [];
  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode7.Uri.joinPath(this.extensionUri, "media"),
        vscode7.Uri.joinPath(this.extensionUri, "webview", "dist")
      ]
    };
    webviewView.webview.html = this.getHtml(webviewView.webview);
    webviewView.webview.onDidReceiveMessage(
      (message) => {
        this.handleMessage(message);
      }
    );
    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible) {
        this.postInitialState();
      }
    });
    webviewView.onDidDispose(() => {
      this.view = void 0;
    });
  }
  /** Reveals the companion view, focusing the Activity Bar container. */
  reveal() {
    void vscode7.commands.executeCommand(
      "workbench.view.extension.copilotPixelCompanion"
    );
    void vscode7.commands.executeCommand(`${VIEW_ID}.focus`);
  }
  /** Sends a full state snapshot to the webview. */
  postInitialState() {
    const config = this.configuration.config;
    const payload = {
      ...this.buildActivityPayload(),
      characterId: config.character,
      characterName: this.characters.get(config.character)?.displayName ?? "Companion",
      environmentId: config.environment,
      animationsEnabled: config.animationsEnabled,
      animationSpeed: this.speedMultiplier(config.animationSpeed),
      characterSize: config.characterSize,
      reducedMotion: config.reducedMotion,
      manualMode: config.manualMode,
      showStatusBar: config.showStatusBar,
      showElapsedTime: config.showElapsedTime,
      showTimeline: config.showActivityTimeline,
      showDetails: config.showActivityDetails,
      adapters: this.activityManager.getAdapterAvailability(),
      entries: this.activityManager.getHistory(),
      characters: this.characters.list().map((character) => ({
        id: character.id,
        name: character.displayName
      })),
      environments: ENVIRONMENTS.map((environment) => ({
        id: environment.id,
        label: environment.label
      })),
      manualStates: MANUAL_STATES2
    };
    this.post({ type: "initialState", payload });
  }
  /** Sends the current character manifest to the webview. */
  async refreshCharacter() {
    const config = this.configuration.config;
    const character = this.characters.get(config.character);
    if (!character || !this.view) {
      return;
    }
    const assets = {};
    const timings = {};
    const loops = {};
    for (const [state, definition] of Object.entries(character.states)) {
      const uri = this.view.webview.asWebviewUri(
        vscode7.Uri.joinPath(
          this.extensionUri,
          "media",
          "sprites",
          character.id,
          definition.file
        )
      );
      assets[state] = uri.toString();
      timings[state] = definition.duration;
      loops[state] = definition.loop;
    }
    const payload = {
      characterId: character.id,
      characterName: character.displayName,
      frameWidth: character.frameWidth,
      frameHeight: character.frameHeight,
      assets,
      timings,
      loops
    };
    this.post({ type: "characterChanged", payload });
  }
  /** Sends the current environment backdrop to the webview. */
  async refreshEnvironment() {
    const config = this.configuration.config;
    if (!this.view) {
      return;
    }
    const uri = this.view.webview.asWebviewUri(
      vscode7.Uri.joinPath(this.extensionUri, "media", "environments", `${config.environment}.png`)
    );
    const payload = {
      environmentId: config.environment,
      uri: uri.toString()
    };
    this.post({ type: "environmentChanged", payload });
  }
  /** Sends the diagnostics payload to the webview. */
  postDiagnostics(payload) {
    this.post({ type: "showDiagnostics", payload });
  }
  postActivityChanged() {
    this.post({ type: "activityChanged", payload: this.buildActivityPayload() });
  }
  postConfiguration(config) {
    const payload = {
      animationsEnabled: config.animationsEnabled,
      animationSpeed: this.speedMultiplier(config.animationSpeed),
      characterSize: config.characterSize,
      reducedMotion: config.reducedMotion,
      manualMode: config.manualMode,
      showStatusBar: config.showStatusBar,
      showElapsedTime: config.showElapsedTime,
      showTimeline: config.showActivityTimeline,
      showDetails: config.showActivityDetails
    };
    this.post({ type: "configurationChanged", payload });
  }
  buildActivityPayload() {
    const state = this.activityManager.getState();
    const primary = this.activityManager.getPrimaryActivity();
    const config = this.configuration.config;
    const elapsed = primary ? Date.now() - primary.startedAt : 0;
    const label = primary?.description ?? (state === "idle" ? "No activity detected" : STATE_LABELS[state]);
    return {
      state,
      statusText: this.buildStatusText(state),
      activityLabel: label,
      sourceLabel: primary ? this.sourceLabel(primary.source) : "None",
      elapsedMs: config.showElapsedTime ? elapsed : 0,
      isDirect: primary?.direct ?? false,
      confidence: primary?.confidence ?? "none"
    };
  }
  buildStatusText(state) {
    const name = this.characters.get(this.configuration.config.character)?.displayName ?? "Byte";
    return `${name} ${STATE_MESSAGES[state]}`;
  }
  sourceLabel(source) {
    switch (source) {
      case "copilot-chat":
        return "Copilot chat";
      case "copilot-inline":
        return "Copilot inline";
      case "copilot-agent":
        return "Copilot agent";
      case "copilot-tools":
        return "Copilot tool";
      case "vscode-task":
        return "VS Code task";
      case "vscode-terminal":
        return "VS Code terminal";
      case "vscode-editor":
        return "Editor (inferred)";
      case "vscode-workspace":
        return "Workspace (inferred)";
      case "manual":
        return "Manual";
      default:
        return "None";
    }
  }
  speedMultiplier(speed) {
    switch (speed) {
      case "slow":
        return 0.6;
      case "fast":
        return 1.6;
      default:
        return 1;
    }
  }
  post(message) {
    if (!this.view) {
      return;
    }
    void this.view.webview.postMessage(message);
  }
  handleMessage(message) {
    const validated = validateWebviewMessage(message);
    if (!validated) {
      this.logger.warn("Ignored an invalid message from the companion view.");
      return;
    }
    switch (validated.type) {
      case "requestInitialState":
        this.postInitialState();
        void this.refreshCharacter();
        void this.refreshEnvironment();
        break;
      case "setManualState":
        void vscode7.commands.executeCommand(
          "copilotPixelCompanion.setManualState",
          validated.state
        );
        break;
      case "setCharacter":
        void this.configuration.update("character", validated.characterId);
        break;
      case "setEnvironment":
        void this.configuration.update("environment", validated.environmentId);
        break;
      case "setAnimationsEnabled":
        void this.configuration.update("animationsEnabled", validated.enabled);
        break;
      case "clearHistory":
        this.activityManager.clearHistory();
        break;
      case "openSettings":
        void vscode7.commands.executeCommand(
          "workbench.action.openSettings",
          validated.settingId ? `copilotPixelCompanion.${validated.settingId}` : "copilotPixelCompanion"
        );
        break;
      case "reportError":
        this.logger.error(`Companion view reported: ${validated.message}`);
        break;
      default:
        break;
    }
  }
  getHtml(webview) {
    const scriptUri = webview.asWebviewUri(
      vscode7.Uri.joinPath(this.extensionUri, "webview", "dist", "main.js")
    );
    const styleUri = webview.asWebviewUri(
      vscode7.Uri.joinPath(this.extensionUri, "webview", "dist", "main.css")
    );
    const nonce = makeNonce();
    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
      `font-src ${webview.cspSource}`
    ].join("; ");
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${styleUri}" rel="stylesheet">
<title>Copilot Pixel Companion</title>
</head>
<body>
<div id="root"></div>
<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
  dispose() {
    for (const subscription of this.subscriptions.splice(0)) {
      subscription.dispose();
    }
    this.view = void 0;
  }
};
function makeNonce() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let text = "";
  for (let i = 0; i < 32; i++) {
    text += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return text;
}

// src/views/statusBarManager.ts
var vscode8 = __toESM(require("vscode"));
var StatusBarManager = class {
  constructor(activityManager, getCharacterName) {
    this.activityManager = activityManager;
    this.getCharacterName = getCharacterName;
    this.subscriptions.push(
      this.activityManager.onDidChangeActivity(() => this.update())
    );
  }
  item;
  subscriptions = [];
  /** Creates the status bar item if it does not exist yet. */
  create() {
    if (this.item) {
      return;
    }
    this.item = vscode8.window.createStatusBarItem(
      vscode8.StatusBarAlignment.Right,
      100
    );
    this.item.name = "Copilot Pixel Companion";
    this.item.command = "copilotPixelCompanion.show";
    this.update();
    this.item.show();
  }
  /** Removes the status bar item. */
  dispose() {
    for (const subscription of this.subscriptions.splice(0)) {
      subscription.dispose();
    }
    this.item?.dispose();
    this.item = void 0;
  }
  /** Refreshes the item's text, tooltip and icon. */
  update() {
    if (!this.item) {
      return;
    }
    const state = this.activityManager.getState();
    const primary = this.activityManager.getPrimaryActivity();
    const name = this.getCharacterName();
    this.item.text = `${this.iconFor(state)} ${name}: ${STATE_LABELS[state]}`;
    const lines = [
      `${name} is ${STATE_LABELS[state].toLowerCase()}.`,
      primary ? `Source: ${primary.source}` : "No activity is currently being observed.",
      primary?.direct ? "This state comes from a directly observed Copilot signal." : primary ? "This state is inferred from general editor activity and is not proof of Copilot activity." : "No Copilot activity signal is available in this VS Code version."
    ];
    this.item.tooltip = lines.join("\n");
  }
  iconFor(state) {
    switch (state) {
      case "thinking":
      case "typing":
      case "coding":
        return "$(sync~spin)";
      case "success":
        return "$(check)";
      case "error":
        return "$(warning)";
      case "waiting":
        return "$(question)";
      case "paused":
        return "$(debug-pause)";
      case "sleeping":
        return "$(moon)";
      default:
        return "$(heart)";
    }
  }
};

// src/extension.ts
var statusBar;
async function activate(context) {
  const logger = new Logger("Copilot Pixel Companion");
  context.subscriptions.push(logger);
  try {
    const configuration = new ConfigurationManager();
    context.subscriptions.push(configuration);
    const characters = new CharacterRegistry(
      vscode9.Uri.joinPath(context.extensionUri, "media", "sprites").fsPath
    );
    const loaded = characters.load();
    logger.info(`Loaded ${loaded.length} character(s): ${loaded.join(", ")}`);
    const manualAdapter = new ManualActivityAdapter();
    const copilotAdapter = new CopilotActivityAdapter();
    const toolAdapter = new ToolActivityAdapter();
    const editorAdapter = new EditorActivityAdapter();
    const activityManager = new ActivityManager([
      copilotAdapter,
      toolAdapter,
      editorAdapter,
      manualAdapter
    ]);
    context.subscriptions.push(activityManager);
    const viewProvider = new CompanionViewProvider(
      context.extensionUri,
      activityManager,
      configuration,
      characters,
      logger
    );
    context.subscriptions.push(viewProvider);
    context.subscriptions.push(
      vscode9.window.registerWebviewViewProvider(
        "copilotPixelCompanion.view",
        viewProvider
      )
    );
    statusBar = new StatusBarManager(
      activityManager,
      () => characters.get(configuration.config.character)?.displayName ?? "Byte"
    );
    context.subscriptions.push(statusBar);
    const commandManager = new CommandManager(
      configuration,
      activityManager,
      manualAdapter,
      characters,
      viewProvider,
      logger
    );
    commandManager.register();
    context.subscriptions.push(commandManager);
    activityManager.activate();
    commandManager.syncConfiguration(configuration.config);
    toolAdapter.registerTool("copilotPixelCompanion.ping", "Companion ping");
    const applyConfig = (config) => {
      commandManager.syncConfiguration(config);
      void activityManager.setPersistence(
        config.persistActivityHistory,
        context.globalState
      );
      if (config.showStatusBar) {
        statusBar?.create();
        statusBar?.update();
      } else {
        statusBar?.dispose();
      }
    };
    applyConfig(configuration.config);
    context.subscriptions.push(configuration.onDidChange(applyConfig));
    logger.info("Copilot Pixel Companion activated.");
    logger.info(
      `Copilot integration: ${copilotAdapter.describeIntegration().installed ? "installed" : "not installed"}. Direct Copilot request lifecycle events are not exposed by the VS Code API.`
    );
  } catch (error) {
    logger.error("Failed to activate Copilot Pixel Companion.", error);
    void vscode9.window.showErrorMessage(
      'Copilot Pixel Companion failed to activate. See the "Copilot Pixel Companion" output channel for details.'
    );
  }
}
function deactivate() {
  statusBar?.dispose();
  statusBar = void 0;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activate,
  deactivate
});
//# sourceMappingURL=extension.js.map
