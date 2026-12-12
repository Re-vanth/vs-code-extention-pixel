"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => {
    __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
    return value;
  };

  // webview/src/renderer/animationController.ts
  var AnimationController = class {
    constructor(speed = 1, reducedMotion = false) {
      this.speed = speed;
      this.reducedMotion = reducedMotion;
      __publicField(this, "current");
      __publicField(this, "elapsed", 0);
      __publicField(this, "finished", false);
      __publicField(this, "onComplete");
    }
    /** Sets the playback speed multiplier. */
    setSpeed(speed) {
      this.speed = speed > 0 ? speed : 1;
    }
    /** Sets reduced-motion mode. */
    setReducedMotion(reduced) {
      this.reducedMotion = reduced;
    }
    /** The animation currently playing. */
    getCurrent() {
      return this.current;
    }
    /** True once a non-looping animation has played to its end. */
    hasFinished() {
      return this.finished;
    }
    /**
     * Starts an animation.
     *
     * @param onComplete called when a non-looping animation ends
     */
    play(animation, onComplete) {
      const isSame = this.current?.id === animation.id;
      if (!isSame) {
        this.elapsed = 0;
        this.finished = false;
      }
      this.current = animation;
      this.onComplete = onComplete;
      if (!animation.loop) {
        this.finished = false;
      }
    }
    /** Stops the current animation without firing the completion callback. */
    stop() {
      this.current = void 0;
      this.elapsed = 0;
      this.finished = false;
      this.onComplete = void 0;
    }
    /**
     * Advances the animation by `deltaMs` and returns the frame to draw.
     *
     * @returns the frame index, or `undefined` when no animation is playing
     */
    update(deltaMs) {
      const animation = this.current;
      if (!animation) {
        return void 0;
      }
      if (this.reducedMotion) {
        return 0;
      }
      this.elapsed += deltaMs * this.speed;
      const frames = animation.source.frameCount;
      if (frames <= 0) {
        return void 0;
      }
      const frameDuration = animation.duration / frames;
      const total = animation.duration;
      if (this.elapsed >= total) {
        if (animation.loop) {
          this.elapsed %= total;
        } else {
          this.elapsed = total;
          if (!this.finished) {
            this.finished = true;
            const callback = this.onComplete;
            this.onComplete = void 0;
            callback?.();
          }
          return frames - 1;
        }
      }
      return Math.min(frames - 1, Math.floor(this.elapsed / frameDuration));
    }
    /** The frames of the current animation, used by tests. */
    getFrames() {
      const animation = this.current;
      if (!animation) {
        return [];
      }
      const frameDuration = animation.duration / animation.source.frameCount;
      return Array.from({ length: animation.source.frameCount }, (_, index) => ({
        index,
        duration: frameDuration
      }));
    }
  };

  // webview/src/renderer/particleSystem.ts
  var PALETTE = ["#A78BFA", "#67E8F9", "#86EFAC", "#FDE68A", "#E5E7EB"];
  var ParticleSystem = class {
    constructor(maxParticles = 160) {
      this.maxParticles = maxParticles;
      __publicField(this, "particles", []);
      __publicField(this, "enabled", true);
      __publicField(this, "reducedMotion", false);
    }
    setEnabled(enabled) {
      this.enabled = enabled;
      if (!enabled) {
        this.particles.length = 0;
      }
    }
    setReducedMotion(reduced) {
      this.reducedMotion = reduced;
      if (reduced) {
        this.particles.length = 0;
      }
    }
    get count() {
      return this.particles.length;
    }
    /** Emits a burst of particles for the given animation state. */
    emit(kind, originX, originY, intensity = 1) {
      if (!this.enabled || this.reducedMotion) {
        return;
      }
      const counts = {
        sparkle: 3,
        confetti: 12,
        code: 4,
        thought: 2,
        zzz: 1
      };
      const total = Math.round(counts[kind] * intensity);
      for (let i = 0; i < total; i++) {
        if (this.particles.length >= this.maxParticles) {
          break;
        }
        const angle = Math.random() * Math.PI * 2;
        const speed = kind === "confetti" ? 0.9 + Math.random() * 1.4 : 0.3 + Math.random() * 0.7;
        this.particles.push({
          x: originX + (Math.random() - 0.5) * 14,
          y: originY + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: kind === "zzz" ? -0.5 - Math.random() * 0.4 : Math.sin(angle) * speed - 0.3,
          life: 0,
          maxLife: kind === "confetti" ? 70 + Math.random() * 50 : 45 + Math.random() * 40,
          size: kind === "confetti" ? 3 : 2,
          kind,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          glyph: kind === "code" ? ["{}", "<>", "01", "()", ";"][Math.floor(Math.random() * 5)] : kind === "thought" ? "?" : kind === "zzz" ? "Z" : void 0
        });
      }
    }
    /** Advances and draws every live particle. */
    update(deltaMs, context) {
      if (!this.enabled || this.reducedMotion) {
        return;
      }
      const step = deltaMs / 16.67;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const particle = this.particles[i];
        particle.life += step;
        if (particle.life >= particle.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        particle.x += particle.vx * step;
        particle.y += particle.vy * step;
        if (particle.kind === "zzz") {
          particle.x += Math.sin(particle.life / 8) * 0.4 * step;
        } else if (particle.kind === "confetti") {
          particle.vy += 0.05 * step;
          particle.vx += Math.sin(particle.life / 6) * 0.03 * step;
        } else if (particle.kind === "thought") {
          particle.vy = -0.25;
        } else {
          particle.vy += 0.012 * step;
        }
        this.drawParticle(particle, context);
      }
    }
    /** Removes every particle. */
    clear() {
      this.particles.length = 0;
    }
    drawParticle(particle, context) {
      const progress = particle.life / particle.maxLife;
      const alpha = Math.max(0, 1 - progress);
      context.globalAlpha = alpha;
      if (particle.glyph) {
        context.fillStyle = particle.color;
        context.font = "8px monospace";
        context.textAlign = "center";
        context.fillText(particle.glyph, particle.x, particle.y);
      } else {
        context.fillStyle = particle.color;
        context.fillRect(
          Math.round(particle.x),
          Math.round(particle.y),
          particle.size,
          particle.size
        );
      }
      context.globalAlpha = 1;
    }
  };

  // webview/src/renderer/spriteRenderer.ts
  var SpriteRenderer = class {
    constructor(context) {
      this.context = context;
      __publicField(this, "cache", /* @__PURE__ */ new Map());
    }
    /**
     * Loads a sprite strip.
     *
     * @returns the sheet, or `undefined` when the image could not be loaded.
     */
    async load(uri, frameWidth, frameHeight) {
      const key = `${uri}`;
      const cached = this.cache.get(key);
      if (cached) {
        return cached;
      }
      const image = new Image();
      const loaded = await new Promise((resolve) => {
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = uri;
      });
      if (!loaded) {
        return void 0;
      }
      const frameCount = Math.max(
        1,
        Math.floor(image.naturalWidth / Math.max(1, frameWidth))
      );
      const sheet = {
        uri: key,
        frameWidth,
        frameHeight,
        frameCount,
        image
      };
      this.cache.set(key, sheet);
      return sheet;
    }
    /** Draws one frame of a sheet at the given destination rectangle. */
    drawFrame(sheet, frameIndex, x, y, size) {
      const frame = Math.max(0, Math.min(sheet.frameCount - 1, frameIndex));
      const sx = frame * sheet.frameWidth;
      const sy = 0;
      const sw = sheet.frameWidth;
      const sh = sheet.frameHeight;
      this.context.imageSmoothingEnabled = false;
      this.context.clearRect(x, y, size, size);
      this.context.drawImage(sheet.image, sx, sy, sw, sh, x, y, size, size);
    }
    /** Releases every cached image. */
    dispose() {
      this.cache.clear();
    }
  };

  // webview/src/components/companionApp.ts
  var CHARACTER_SIZE_PX = {
    small: 72,
    medium: 104,
    large: 144
  };
  var CompanionApp = class {
    constructor(root2) {
      __publicField(this, "vscode");
      __publicField(this, "spriteRenderer");
      __publicField(this, "animation", new AnimationController());
      __publicField(this, "particles", new ParticleSystem());
      __publicField(this, "root");
      __publicField(this, "canvas");
      __publicField(this, "context");
      __publicField(this, "sheets", /* @__PURE__ */ new Map());
      __publicField(this, "timings", {});
      __publicField(this, "loops", {});
      __publicField(this, "activity");
      __publicField(this, "config");
      __publicField(this, "entries", []);
      __publicField(this, "adapters", []);
      __publicField(this, "running", false);
      __publicField(this, "lastFrameTime", 0);
      __publicField(this, "rafId");
      __publicField(this, "elapsedTimer");
      __publicField(this, "lastParticleState");
      __publicField(this, "diagnosticsOpen", false);
      this.root = root2;
      this.vscode = acquireVsCodeApi();
    }
    /** Builds the DOM and starts listening for extension messages. */
    initialize() {
      this.root.innerHTML = this.template();
      this.canvas = this.root.querySelector("#cpc-canvas");
      this.context = this.canvas.getContext("2d");
      this.spriteRenderer = new SpriteRenderer(this.context);
      this.bindControls();
      this.bindMessages();
      window.addEventListener("message", (event) => {
        this.handleMessage(event.data);
      });
      this.vscode.postMessage({ type: "requestInitialState" });
    }
    template() {
      return `
<div class="cpc">
  <header class="cpc-header">
    <span class="cpc-logo" aria-hidden="true"></span>
    <span class="cpc-name" id="cpc-name">Companion</span>
    <span class="cpc-badge" id="cpc-badge" title="Activity detection mode">\u2026</span>
  </header>

  <div class="cpc-stage">
    <canvas id="cpc-canvas" width="160" height="160"
            role="img" aria-label="Animated pixel art companion"></canvas>
  </div>

  <p class="cpc-status" id="cpc-status" aria-live="polite">Byte is taking a break.</p>

  <div class="cpc-meta" id="cpc-meta">
    <span class="cpc-meta-item" id="cpc-activity">No activity detected</span>
    <span class="cpc-meta-item" id="cpc-elapsed" hidden></span>
    <span class="cpc-meta-item cpc-confidence" id="cpc-confidence" hidden></span>
  </div>

  <section class="cpc-timeline" id="cpc-timeline-section" hidden>
    <div class="cpc-timeline-head">
      <span>Recent activity</span>
      <button type="button" class="cpc-link" id="cpc-clear">Clear</button>
    </div>
    <ul class="cpc-timeline-list" id="cpc-timeline"></ul>
  </section>

  <section class="cpc-controls">
    <label class="cpc-field">
      <span>Character</span>
      <select id="cpc-character" aria-label="Companion character"></select>
    </label>
    <label class="cpc-field">
      <span>Scene</span>
      <select id="cpc-environment" aria-label="Environment"></select>
    </label>
    <label class="cpc-field">
      <span>State</span>
      <select id="cpc-state" aria-label="Manual character state"></select>
    </label>
    <div class="cpc-buttons">
      <button type="button" id="cpc-animations" class="cpc-toggle" aria-pressed="true">
        Animations on
      </button>
      <button type="button" id="cpc-settings" class="cpc-toggle">Settings</button>
      <button type="button" id="cpc-diagnostics" class="cpc-toggle" aria-expanded="false">
        Detection info
      </button>
    </div>
    <div class="cpc-diagnostics" id="cpc-diagnostics" hidden></div>
  </section>
</div>`;
    }
    bindControls() {
      const byId = (id) => this.root.querySelector(id);
      byId("#cpc-character").addEventListener("change", (event) => {
        const value = event.target.value;
        this.vscode.postMessage({ type: "setCharacter", characterId: value });
      });
      byId("#cpc-environment").addEventListener("change", (event) => {
        const value = event.target.value;
        this.vscode.postMessage({ type: "setEnvironment", environmentId: value });
      });
      byId("#cpc-state").addEventListener("change", (event) => {
        const value = event.target.value;
        this.vscode.postMessage({ type: "setManualState", state: value });
      });
      byId("#cpc-animations").addEventListener("click", () => {
        const enabled = !this.config?.animationsEnabled;
        this.vscode.postMessage({ type: "setAnimationsEnabled", enabled });
      });
      byId("#cpc-clear").addEventListener("click", () => {
        this.vscode.postMessage({ type: "clearHistory" });
      });
      byId("#cpc-settings").addEventListener("click", () => {
        this.vscode.postMessage({ type: "openSettings" });
      });
      const diagnosticsButton = byId("#cpc-diagnostics");
      const diagnosticsPanel = byId("#cpc-diagnostics");
      diagnosticsButton.addEventListener("click", () => {
        this.diagnosticsOpen = !this.diagnosticsOpen;
        diagnosticsPanel.hidden = !this.diagnosticsOpen;
        diagnosticsButton.setAttribute("aria-expanded", String(this.diagnosticsOpen));
        if (this.diagnosticsOpen) {
          this.renderDiagnostics();
        }
      });
    }
    bindMessages() {
    }
    handleMessage(data) {
      if (!data || typeof data !== "object") {
        return;
      }
      const message = data;
      switch (message.type) {
        case "initialState":
          this.applyInitialState(message.payload);
          break;
        case "activityChanged":
          this.applyActivity(message.payload);
          break;
        case "configurationChanged":
          this.applyConfiguration(message.payload);
          break;
        case "characterChanged":
          void this.applyCharacter(message.payload);
          break;
        case "environmentChanged":
          this.applyEnvironment(message.payload);
          break;
        case "historyChanged":
          this.entries = message.payload.entries ?? [];
          this.renderTimeline();
          break;
        case "clearHistory":
          this.entries = [];
          this.renderTimeline();
          break;
        case "manualStateChanged":
          this.applyActivity({
            ...this.activity,
            state: message.payload.state
          });
          break;
        case "showDiagnostics":
          this.renderDiagnosticsPayload(message.payload);
          break;
        default:
          break;
      }
    }
    applyInitialState(payload) {
      const config = {
        animationsEnabled: payload.animationsEnabled,
        animationSpeed: payload.animationSpeed,
        characterSize: payload.characterSize,
        reducedMotion: payload.reducedMotion,
        manualMode: payload.manualMode,
        showStatusBar: payload.showStatusBar,
        showElapsedTime: payload.showElapsedTime,
        showTimeline: payload.showActivityTimeline,
        showDetails: payload.showActivityDetails
      };
      this.applyConfiguration(config);
      this.applyActivity(payload);
      this.adapters = payload.adapters ?? [];
      this.entries = payload.entries ?? [];
      const nameEl = this.root.querySelector("#cpc-name");
      nameEl.textContent = payload.characterName ?? "Companion";
      this.populateSelect(
        "#cpc-character",
        (payload.characters ?? []).map(
          (character) => ({ value: character.id, label: character.name })
        )
      );
      this.populateSelect(
        "#cpc-environment",
        (payload.environments ?? []).map(
          (environment) => ({ value: environment.id, label: environment.label })
        )
      );
      this.populateSelect(
        "#cpc-state",
        (payload.manualStates ?? []).map((state) => ({
          value: state,
          label: state
        }))
      );
      const characterSelect = this.root.querySelector(
        "#cpc-character"
      );
      characterSelect.value = payload.characterId;
      const environmentSelect = this.root.querySelector(
        "#cpc-environment"
      );
      environmentSelect.value = payload.environmentId;
      this.renderTimeline();
      this.renderDiagnostics();
      this.updateBadge();
    }
    applyActivity(payload) {
      this.activity = payload;
      const statusEl = this.root.querySelector("#cpc-status");
      statusEl.textContent = payload.statusText;
      const activityEl = this.root.querySelector("#cpc-activity");
      activityEl.textContent = payload.activityLabel;
      const elapsedEl = this.root.querySelector("#cpc-elapsed");
      const showElapsed = this.config?.showElapsedTime ?? true;
      elapsedEl.hidden = !showElapsed || payload.elapsedMs <= 0;
      const confidenceEl = this.root.querySelector("#cpc-confidence");
      const showDetails = this.config?.showDetails ?? true;
      confidenceEl.hidden = !showDetails || !payload.confidence || payload.confidence === "none";
      confidenceEl.textContent = payload.isDirect ? "directly observed" : payload.confidence === "manual" ? "manual" : "inferred";
      confidenceEl.classList.toggle("cpc-direct", payload.isDirect);
      this.updateElapsed(payload.elapsedMs);
      this.updateBadge();
      void this.playState(payload.state);
    }
    applyConfiguration(payload) {
      this.config = payload;
      this.animation.setSpeed(payload.animationSpeed);
      this.animation.setReducedMotion(payload.reducedMotion);
      this.particles.setReducedMotion(payload.reducedMotion);
      const size = CHARACTER_SIZE_PX[payload.characterSize] ?? CHARACTER_SIZE_PX.medium;
      this.canvas.style.width = `${size}px`;
      this.canvas.style.height = `${size}px`;
      const toggle = this.root.querySelector("#cpc-animations");
      toggle.setAttribute("aria-pressed", String(payload.animationsEnabled));
      toggle.textContent = payload.animationsEnabled ? "Animations on" : "Animations off";
      const timelineSection = this.root.querySelector(
        "#cpc-timeline-section"
      );
      timelineSection.hidden = !payload.showTimeline;
      if (!payload.animationsEnabled) {
        this.animation.stop();
        this.stop();
      } else if (this.activity) {
        void this.playState(this.activity.state);
      }
      if (payload.showElapsedTime && this.activity) {
        this.updateElapsed(this.activity.elapsedMs);
      }
    }
    async applyCharacter(payload) {
      const nameEl = this.root.querySelector("#cpc-name");
      nameEl.textContent = payload.characterName;
      const sheets = /* @__PURE__ */ new Map();
      for (const [state, uri] of Object.entries(payload.assets)) {
        const sheet = await this.spriteRenderer.load(
          uri,
          payload.frameWidth,
          payload.frameHeight
        );
        if (sheet) {
          sheets.set(state, sheet);
        }
      }
      this.sheets = sheets;
      this.timings = payload.timings ?? {};
      this.loops = payload.loops ?? {};
      if (this.activity) {
        await this.playState(this.activity.state);
      }
    }
    applyEnvironment(payload) {
      const select = this.root.querySelector("#cpc-environment");
      select.value = payload.environmentId;
      this.root.style.setProperty("--cpc-environment", `url("${payload.uri}")`);
      this.root.classList.add("cpc-has-environment");
    }
    /** Chooses the animation for a state and starts the render loop if needed. */
    async playState(state) {
      const sheet = this.sheets.get(state) ?? this.sheets.get("idle");
      if (!sheet) {
        return;
      }
      const animationsEnabled = this.config?.animationsEnabled ?? true;
      const animation = {
        id: state,
        source: sheet,
        // The manifest stores the length of a whole loop; the controller
        // derives the per-frame time from the frame count.
        duration: this.timings[state] ?? 1e3,
        loop: this.loops[state] ?? state !== "success"
      };
      this.animation.play(animation, () => {
        this.vscode.postMessage({ type: "requestInitialState" });
      });
      if (animationsEnabled) {
        this.start();
      } else {
        this.drawOnce();
      }
      if (state !== this.lastParticleState) {
        this.lastParticleState = state;
        this.emitParticles(state);
      }
    }
    emitParticles(state) {
      const size = this.canvas.clientWidth || 104;
      const centerX = size / 2;
      const centerY = size / 2;
      switch (state) {
        case "success":
          this.particles.emit("confetti", centerX, centerY, 1);
          this.particles.emit("sparkle", centerX, centerY, 1);
          break;
        case "thinking":
          this.particles.emit("thought", centerX + 10, centerY - 18, 1);
          break;
        case "typing":
          this.particles.emit("code", centerX, centerY + 18, 1);
          break;
        case "coding":
          this.particles.emit("code", centerX, centerY + 18, 1.4);
          break;
        case "error":
          this.particles.emit("sparkle", centerX, centerY - 20, 0.6);
          break;
        case "sleeping":
          this.particles.emit("zzz", centerX + 12, centerY - 10, 1);
          break;
        default:
          break;
      }
    }
    start() {
      if (this.running) {
        return;
      }
      this.running = true;
      this.lastFrameTime = performance.now();
      const loop = (time) => {
        if (!this.running) {
          return;
        }
        const delta = Math.min(64, time - this.lastFrameTime);
        this.lastFrameTime = time;
        this.render(delta);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
      this.elapsedTimer = window.setInterval(() => {
        if (this.activity && this.config?.showElapsedTime) {
          this.activity = {
            ...this.activity,
            elapsedMs: this.activity.elapsedMs + 1e3
          };
          this.updateElapsed(this.activity.elapsedMs);
        }
      }, 1e3);
    }
    stop() {
      this.running = false;
      if (this.rafId !== void 0) {
        cancelAnimationFrame(this.rafId);
        this.rafId = void 0;
      }
      if (this.elapsedTimer !== void 0) {
        clearInterval(this.elapsedTimer);
        this.elapsedTimer = void 0;
      }
    }
    render(deltaMs) {
      const frame = this.animation.update(deltaMs);
      const sheet = this.sheets.get(this.activity?.state ?? "idle") ?? this.sheets.get("idle");
      if (!sheet) {
        return;
      }
      const size = this.canvas.width;
      this.context.clearRect(0, 0, size, size);
      if (frame !== void 0) {
        this.spriteRenderer.drawFrame(sheet, frame, 0, 0, size);
      }
      this.particles.update(deltaMs, this.context);
    }
    drawOnce() {
      const sheet = this.sheets.get(this.activity?.state ?? "idle") ?? this.sheets.get("idle");
      if (!sheet) {
        return;
      }
      this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.spriteRenderer.drawFrame(sheet, 0, 0, this.canvas.width, this.canvas.width);
    }
    updateElapsed(elapsedMs) {
      const elapsedEl = this.root.querySelector("#cpc-elapsed");
      if (elapsedEl.hidden) {
        return;
      }
      const seconds = Math.floor(elapsedMs / 1e3);
      elapsedEl.textContent = `Working for ${seconds}s`;
    }
    updateBadge() {
      const badge = this.root.querySelector("#cpc-badge");
      const manual = this.config?.manualMode ?? false;
      const direct = this.activity?.isDirect ?? false;
      badge.textContent = manual ? "manual" : direct ? "observed" : "inferred";
      badge.title = manual ? "The character state is being set by hand." : direct ? "This state comes from a directly observed Copilot signal." : "This state is inferred from general editor activity. It is not proof of Copilot activity.";
      badge.classList.toggle("cpc-badge-direct", direct);
      badge.classList.toggle("cpc-badge-manual", manual);
    }
    renderTimeline() {
      const list = this.root.querySelector("#cpc-timeline");
      list.innerHTML = "";
      if (this.entries.length === 0) {
        const empty = document.createElement("li");
        empty.className = "cpc-timeline-empty";
        empty.textContent = "No activity observed yet.";
        list.appendChild(empty);
        return;
      }
      for (const entry of this.entries.slice(0, 20)) {
        const item = document.createElement("li");
        item.className = "cpc-timeline-item";
        const time = document.createElement("span");
        time.className = "cpc-timeline-time";
        time.textContent = new Date(entry.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        });
        const label = document.createElement("span");
        label.className = "cpc-timeline-label";
        label.textContent = entry.label;
        const marker = document.createElement("span");
        marker.className = `cpc-timeline-marker ${entry.direct ? "is-direct" : "is-inferred"}`;
        marker.title = entry.direct ? "Directly observed" : "Inferred from general activity";
        marker.textContent = entry.direct ? "\u25CF" : "\u25CB";
        item.append(time, label, marker);
        list.appendChild(item);
      }
    }
    renderDiagnostics() {
      const panel = this.root.querySelector("#cpc-diagnostics");
      if (!this.adapters.length) {
        panel.textContent = "Detection information is not available yet.";
        return;
      }
      this.renderDiagnosticsPayload({
        adapters: this.adapters,
        copilotInstalled: this.adapters.some((a) => a.id === "copilot" && a.available),
        chatModelsObserved: false,
        directLifecycleEvents: false,
        notes: []
      });
    }
    renderDiagnosticsPayload(payload) {
      const panel = this.root.querySelector("#cpc-diagnostics");
      panel.innerHTML = "";
      const adapters = payload.adapters ?? [];
      for (const adapter of adapters) {
        const row = document.createElement("div");
        row.className = "cpc-diag-row";
        const dot = document.createElement("span");
        dot.className = `cpc-diag-dot ${adapter.available ? "is-on" : "is-off"}`;
        const name = document.createElement("span");
        name.className = "cpc-diag-name";
        name.textContent = adapter.name;
        row.append(dot, name);
        if (!adapter.available && adapter.reason) {
          const reason = document.createElement("span");
          reason.className = "cpc-diag-reason";
          reason.textContent = adapter.reason;
          row.appendChild(reason);
        }
        panel.appendChild(row);
      }
      const note = document.createElement("p");
      note.className = "cpc-diag-note";
      note.textContent = "The VS Code API does not expose Copilot request lifecycle events, so no genuine completion or progress signal is available. The companion never reports an invented progress percentage.";
      panel.appendChild(note);
    }
    populateSelect(selector, options) {
      const select = this.root.querySelector(selector);
      select.innerHTML = "";
      for (const option of options) {
        const element = document.createElement("option");
        element.value = option.value;
        element.textContent = option.label;
        select.appendChild(element);
      }
    }
    /** Exposed so the extension can drive the state selector. */
    setManualStateOptions(states) {
      const select = this.root.querySelector("#cpc-state");
      select.innerHTML = "";
      for (const state of states) {
        const element = document.createElement("option");
        element.value = state;
        element.textContent = state;
        select.appendChild(element);
      }
    }
  };

  // webview/src/main.ts
  var root = document.getElementById("root");
  if (root) {
    const app = new CompanionApp(root);
    app.initialize();
  }
})();
//# sourceMappingURL=main.js.map
