var V = Object.defineProperty;
var N = (o, e, t) => e in o ? V(o, e, { enumerable: !0, configurable: !0, writable: !0, value: t }) : o[e] = t;
var d = (o, e, t) => N(o, typeof e != "symbol" ? e + "" : e, t);
const z = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
function D(o) {
  const e = new URL(o), t = e.pathname.split("/").slice(0, -1), r = t[t.length - 1] ?? "", s = z.test(r) && t[t.length - 2] === "sdk" ? "../../" : "../";
  return new URL(s, e).href;
}
class f extends Error {
  constructor(t, r, s, i) {
    super(r);
    d(this, "code");
    /** HTTP status, when there was an answer. */
    d(this, "status");
    /** Seconds to wait, with `rate_limited`. */
    d(this, "retryAfter");
    this.name = "IfcCloudError", this.code = t, this.status = s, this.retryAfter = i;
  }
}
const w = "ifc-connect:", G = 10 * 6e4, R = (o) => btoa(String.fromCharCode(...Array.from(o))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), P = (o) => R(crypto.getRandomValues(new Uint8Array(o))), b = async (o) => new Uint8Array(await crypto.subtle.digest("SHA-256", o)), E = (o) => Array.from(o, (e) => e.toString(16).padStart(2, "0")).join(""), C = () => new DOMException("The operation was aborted", "AbortError"), O = (o, e) => ({ loaded: o, total: e, percent: e ? Math.min(100, o / e * 100) : 0 }), v = (o) => ({
  id: String(o.id),
  name: String(o.name),
  version: Number(o.version),
  fileName: String(o.file_name),
  fileHash: String(o.file_hash),
  sizeBytes: Number(o.size_bytes),
  state: o.state,
  score: o.score ?? null,
  createdAt: new Date(String(o.created_at))
});
let j = class {
  constructor(e, t = "https://www.ifcvieweronline.eu/") {
    /** Settles once a sign-in that came back to this page has been finished. Await it before reading `isSignedIn`. */
    d(this, "ready");
    d(this, "clientId");
    d(this, "scopes");
    d(this, "redirectUri");
    d(this, "baseUrl");
    d(this, "keep");
    d(this, "session", null);
    d(this, "service", null);
    d(this, "renewing", null);
    d(this, "stopWaiting", null);
    d(this, "listeners", /* @__PURE__ */ new Set());
    if (!/^ifca_[A-Za-z0-9_-]{24}$/.test(e?.clientId ?? "")) throw new Error('IfcCloud: clientId must be the "ifca_…" id of your registered app');
    this.clientId = e.clientId, this.scopes = e.scopes?.length ? [...e.scopes] : ["models:read"], this.redirectUri = e.redirectUri ?? location.origin + location.pathname, this.baseUrl = (e.baseUrl ?? t).replace(/\/*$/, "/"), this.keep = e.storage !== "memory", this.session = this.keep ? this.load("") : null, this.ready = this.comeBack(), this.ready.catch(() => {
    });
  }
  /** Whether there is a session. It may still turn out to have ended on the next call (`signed_out`). */
  get isSignedIn() {
    return this.session !== null;
  }
  /** Called with `true` or `false` when the customer signs in or out, or the session ends. Returns a function that stops it. */
  onChange(e) {
    return this.listeners.add(e), () => {
      this.listeners.delete(e);
    };
  }
  /**
   * Ask the customer to sign in and approve. Call it directly inside a click,
   * or the browser blocks the window. Resolves once signed in.
   *
   * `mode: 'redirect'` leaves this page and comes back to it: safer on phones
   * and in embedded browsers. The promise then never settles; use `ready` on return.
   */
  async signIn(e = {}) {
    const t = e.mode === "redirect", r = t ? null : window.open("", `ifc-connect-${this.clientId}`, "popup,width=480,height=760");
    if (!t && !r) throw new f("popup_blocked", 'The browser blocked the sign-in window. Call signIn() directly inside a click, or use { mode: "redirect" }.');
    try {
      const s = await this.discover(), i = { state: `${t ? "r" : "p"}.${P(24)}`, verifier: P(32), redirectUri: this.redirectUri }, n = new URL(s.authorize), c = R(await b(new TextEncoder().encode(i.verifier)));
      for (const [l, u] of Object.entries({
        response_type: "code",
        client_id: this.clientId,
        redirect_uri: i.redirectUri,
        scope: this.scopes.join(" "),
        state: i.state,
        code_challenge: c,
        code_challenge_method: "S256"
      })) n.searchParams.set(l, u);
      if (!r)
        return this.save(":pending", i), location.assign(n.href), await new Promise(() => {
        });
      const a = this.waitForPopup(r, i);
      r.location.href = n.href, await this.exchange(await a, i);
    } catch (s) {
      try {
        r?.close();
      } catch {
      }
      throw s;
    }
  }
  /** End the connection here and on the server. Never fails: the session is gone from this page either way. */
  async signOut() {
    const e = this.session;
    if (this.setSession(null), !!e)
      try {
        const { api: t } = await this.discover();
        await fetch(`${t}/oauth/revoke`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: e.refresh }) });
      } catch {
      }
  }
  /** Who is connected: plan, role, permissions, workspace and space left. */
  async getAccount() {
    const e = await this.call("GET", "/v1/me"), t = e.storage;
    return {
      plan: String(e.plan),
      role: e.role,
      scopes: e.scopes,
      workspace: e.workspace,
      storage: { usedBytes: t.used_bytes, limitBytes: t.limit_bytes },
      maxFileBytes: Number(e.max_file_bytes)
    };
  }
  /** The newest version of each model, by name. Pass `next` back as `after` for the following page. */
  async listModels(e = {}) {
    const t = new URLSearchParams();
    e.search && t.set("q", e.search), e.limit && t.set("limit", String(e.limit)), e.after && t.set("after", e.after);
    const r = await this.call("GET", `/v1/models${String(t) ? `?${t}` : ""}`, void 0, e.signal);
    return { models: r.models.map(v), next: r.next ?? null };
  }
  /** Every version of a model, newest first. */
  async getVersions(e) {
    return (await this.call("GET", `/v1/models/${encodeURIComponent(T(e))}/versions`)).versions.map(v);
  }
  /** The bytes of a model, checked against its SHA-256. */
  async download(e, t = {}) {
    const r = await this.call("GET", `/v1/models/${encodeURIComponent(T(e))}/file`, void 0, t.signal);
    let s;
    try {
      const i = await fetch(String(r.url), { signal: t.signal });
      if (!i.ok) throw new f("network", `The file could not be downloaded (${i.status})`, i.status);
      s = await W(i, Number(r.size_bytes), t.onProgress);
    } catch (i) {
      throw F(i, "The file could not be downloaded");
    }
    if (E(await b(s)) !== r.file_hash) throw new f("corrupt_download", "The file that arrived is not the one that was stored");
    return { name: String(r.file_name), bytes: s };
  }
  /**
   * Store an IFC in the customer's workspace (needs `models:write`). A file with
   * the `name` of an existing model becomes its next version; the very same file
   * is not uploaded again.
   */
  async upload(e, t = {}) {
    const r = "bytes" in e && !(e instanceof Blob) ? e.bytes : e, s = new Blob([r]), i = await this.call("POST", "/v1/models", {
      file_name: e.name,
      file_hash: E(await b(await s.arrayBuffer())),
      size_bytes: s.size,
      ...t.name ? { name: t.name } : {}
    }, t.signal), n = i.upload;
    return n ? (await H(n.url, s, t), v((await this.call("POST", `/v1/models/${String(i.model.id)}/uploaded`, {}, t.signal)).model)) : v(i.model);
  }
  /** Download a model and show it: `cloud.open(viewer, model)`. Resolves with what `viewer.add()` does. */
  async open(e, t, r = {}) {
    const { name: s, bytes: i } = await this.download(t, r);
    return e.add(s, i);
  }
  // ── Session ────────────────────────────────────────────────────────────────
  load(e) {
    try {
      return JSON.parse(sessionStorage.getItem(w + this.clientId + e) ?? "null");
    } catch {
      return null;
    }
  }
  save(e, t) {
    try {
      t === null ? sessionStorage.removeItem(w + this.clientId + e) : sessionStorage.setItem(w + this.clientId + e, JSON.stringify(t));
    } catch {
    }
  }
  setSession(e) {
    const t = this.session !== null;
    this.session = e, this.keep && this.save("", e), t !== (e !== null) && this.listeners.forEach((r) => {
      try {
        r(e !== null);
      } catch (s) {
        console.error(s);
      }
    });
  }
  /** If this page load is the return from the sign-in, take the answer out of the address and use it. */
  async comeBack() {
    const e = new URL(location.href), t = e.searchParams, r = t.get("state") ?? "", s = t.get("code"), i = t.get("error");
    if (!/^[pr]\.[A-Za-z0-9_-]{32}$/.test(r) || !s && !i) return;
    const n = this.load(":pending");
    if (!(r[0] === "r" && n?.state !== r)) {
      for (const c of ["code", "state", "error"]) t.delete(c);
      if (history.replaceState(history.state, "", e.href), r[0] === "p") {
        const c = new BroadcastChannel(w + this.clientId);
        c.postMessage({ state: r, code: s, error: i }), c.close(), window.close();
        return;
      }
      if (this.save(":pending", null), !s) throw new f("access_denied", "The customer did not give access");
      await this.exchange(s, n);
    }
  }
  /**
   * The answer of the sign-in window. Closing it rejects with `cancelled`, but
   * that is a guess (see below), so a late answer still signs the customer in:
   * the app hears it through onChange().
   */
  waitForPopup(e, t) {
    return this.stopWaiting?.(), new Promise((r, s) => {
      const i = new BroadcastChannel(w + this.clientId), n = Date.now();
      let c = 0, a = !1;
      const l = this.stopWaiting = () => {
        clearInterval(u), i.close(), a || (a = !0, s(I()));
      }, u = setInterval(() => {
        if (Date.now() - n > G) {
          l();
          return;
        }
        c = e.closed && document.hasFocus() ? c + 1 : 0, c >= 4 && !a && (a = !0, s(I()));
      }, 500);
      i.onmessage = (h) => {
        if (h.data?.state !== t.state) return;
        const { code: p } = h.data, x = a;
        a = !0, l(), p ? x ? this.exchange(p, t).catch(() => {
        }) : r(p) : x || s(new f("access_denied", "The customer did not give access"));
      };
    });
  }
  async exchange(e, t) {
    await this.token({ grant_type: "authorization_code", code: e, redirect_uri: t.redirectUri, code_verifier: t.verifier });
  }
  async token(e) {
    const { api: t } = await this.discover(), r = await k(`${t}/oauth/token`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ ...e, client_id: this.clientId }) });
    this.setSession({ access: String(r.access_token), refresh: String(r.refresh_token), expires: Date.now() + Number(r.expires_in) * 1e3 });
  }
  /** One renewal at a time: calls made together share it. */
  renew() {
    return this.renewing ?? (this.renewing = (async () => {
      const e = this.session;
      if (!e) throw g();
      try {
        await this.token({ grant_type: "refresh_token", refresh_token: e.refresh });
      } catch (t) {
        throw !(t instanceof f) || t.status !== 400 ? t : (this.setSession(null), g());
      }
    })().finally(() => {
      this.renewing = null;
    }));
  }
  /** Where the service is, asked once. Kept out of the SDK file, so a pinned SDK follows it if it moves. */
  discover() {
    return this.service ?? (this.service = k(`${this.baseUrl}.well-known/ifc-connect.json`, {}).then((e) => {
      if (!e.open) throw new f("service_disabled", "Sign-in for apps is not open yet");
      return e;
    }).catch((e) => {
      throw this.service = null, e;
    }));
  }
  async call(e, t, r, s) {
    if (await this.ready, !this.session) throw g();
    const { api: i } = await this.discover();
    this.session.expires - Date.now() < 6e4 && await this.renew();
    const n = () => k(`${i}${t}`, {
      method: e,
      signal: s,
      headers: { Authorization: `Bearer ${this.session?.access ?? ""}`, ...r ? { "Content-Type": "application/json" } : {} },
      body: r && JSON.stringify(r)
    });
    try {
      return await n();
    } catch (c) {
      if (!(c instanceof f) || c.status !== 401) throw c;
      await this.renew();
      try {
        return await n();
      } catch (a) {
        throw a instanceof f && a.status === 401 ? (this.setSession(null), g()) : a;
      }
    }
  }
};
const I = () => new f("cancelled", "The sign-in window was closed"), g = () => new f("signed_out", "Not signed in, or the connection has ended: call signIn()", 401), T = (o) => typeof o == "string" ? o : o.id;
function F(o, e) {
  return o instanceof f || o?.name === "AbortError" ? o : new f("network", `${e}: ${o instanceof Error ? o.message : String(o)}`);
}
async function k(o, e) {
  let t, r;
  try {
    t = await fetch(o, { ...e, cache: "no-store", credentials: "omit" });
  } catch (n) {
    throw F(n, "No answer from IFC Viewer Online");
  }
  try {
    r = await t.json();
  } catch {
    r = null;
  }
  if (t.ok && r) return r;
  const s = r?.error, i = Number(t.headers.get("Retry-After"));
  throw new f(s?.code ?? "internal", s?.message ?? `Unexpected answer (${t.status})`, t.status, i > 0 ? i : void 0);
}
async function W(o, e, t) {
  if (!t || !o.body) return o.arrayBuffer();
  const r = o.body.getReader(), s = new Uint8Array(e);
  let i = 0;
  for (; ; ) {
    const { done: n, value: c } = await r.read();
    if (n) break;
    if (i + c.length > e) throw new f("corrupt_download", "The file is larger than the stored one");
    s.set(c, i), i += c.length, t(O(i, e));
  }
  return i === e ? s.buffer : s.buffer.slice(0, i);
}
function H(o, e, { signal: t, onProgress: r }) {
  return new Promise((s, i) => {
    if (t?.aborted) {
      i(C());
      return;
    }
    const n = new XMLHttpRequest(), c = () => n.abort(), a = (u) => () => {
      t?.removeEventListener("abort", c), u();
    }, l = () => i(new f("network", `The file could not be uploaded${n.status ? ` (${n.status})` : ""}`, n.status || void 0));
    n.open("PUT", o), r && (n.upload.onprogress = (u) => r(O(u.loaded, e.size))), n.onload = a(() => n.status >= 200 && n.status < 300 ? s() : l()), n.onerror = a(l), n.onabort = a(() => i(C())), t?.addEventListener("abort", c, { once: !0 }), n.send(e);
  });
}
const $ = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "pt", label: "Português" },
  { code: "it", label: "Italiano" },
  { code: "ca", label: "Català" },
  { code: "zh", label: "中文" },
  { code: "ja", label: "日本語" },
  { code: "th", label: "ไทย" }
], J = "1.22.0", Q = 12e4, K = 3e4, A = $.map((o) => o.code);
function L(o) {
  const { source: e, type: t, requestId: r, ...s } = o;
  return s;
}
async function Z(o, e = 16e3) {
  const t = new TextEncoder().encode(JSON.stringify(o)), s = new ReadableStream({ start(h) {
    h.enqueue(t), h.close();
  } }).pipeThrough(new CompressionStream("deflate-raw")).getReader(), i = [];
  let n = 0;
  for (; ; ) {
    const { done: h, value: p } = await s.read();
    if (h) break;
    i.push(p), n += p.length;
  }
  const c = new Uint8Array(n);
  let a = 0;
  for (const h of i)
    c.set(h, a), a += h.length;
  let l = "";
  for (let h = 0; h < c.length; h += 32768) l += String.fromCharCode(...c.subarray(h, h + 32768));
  const u = btoa(l).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return u.length <= e ? u : null;
}
function B() {
  try {
    return D(import.meta.url);
  } catch {
    return "/";
  }
}
function X(o) {
  try {
    return new URL(o).origin;
  } catch {
    return "";
  }
}
function U(o) {
  if (o instanceof ArrayBuffer) return o;
  if (o instanceof Uint8Array)
    return o.byteOffset === 0 && o.byteLength === o.buffer.byteLength ? o.buffer : o.slice().buffer;
  throw new TypeError("IfcViewer: expected an ArrayBuffer or Uint8Array");
}
function Y(o) {
  return o.replace(/["\\\n\r]/g, (e) => encodeURIComponent(e));
}
function ee(o) {
  const e = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(o);
  if (!e) return null;
  const t = e[4] === void 0 ? 1 : e[4].endsWith("%") ? parseFloat(e[4]) / 100 : parseFloat(e[4]);
  return [parseFloat(e[1]), parseFloat(e[2]), parseFloat(e[3]), t];
}
function q(o) {
  let e = o;
  for (; e; ) {
    const t = ee(getComputedStyle(e).backgroundColor);
    if (t && t[3] > 0.5) {
      const [r, s, i] = t.map((n) => n / 255);
      return 0.2126 * r + 0.7152 * s + 0.0722 * i > 0.5;
    }
    e = e.parentElement;
  }
  return !(window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? !1);
}
function y(o, e) {
  return o == null ? e : typeof o == "number" ? `${o}px` : o;
}
const _ = (o) => /\.([^.]+)$/.exec(o)?.[1].toLowerCase() ?? "", te = {
  ifc: "model",
  las: "pointcloud",
  laz: "pointcloud",
  ply: "pointcloud",
  pcd: "pointcloud",
  xyz: "pointcloud",
  pts: "pointcloud",
  asc: "pointcloud",
  txt: "pointcloud",
  glb: "mesh",
  gltf: "mesh",
  obj: "mesh",
  geojson: "layer",
  ids: "ids"
}, M = (o) => te[_(o)], re = /* @__PURE__ */ new Set(["bin", "mtl", "png", "jpg", "jpeg", "webp", "ktx2"]), m = class m {
  constructor(e, t = {}) {
    d(this, "version", J);
    d(this, "iframe");
    /** The box the article kit draws around the frame (poster, aspect ratio, expand button), if any. */
    d(this, "box", null);
    d(this, "src");
    d(this, "activated", !1);
    d(this, "mountEl", null);
    d(this, "activationQueue", []);
    d(this, "posterEl", null);
    d(this, "cleanups", []);
    d(this, "baseUrl");
    d(this, "appOrigin");
    d(this, "opts");
    d(this, "loadTimeout");
    d(this, "_ready", !1);
    d(this, "languages", []);
    d(this, "readyResolvers", []);
    // Correlate each load with the iframe's echoed requestId so app-initiated loads
    // (URL param, in-iframe upload) never resolve a host add() promise.
    d(this, "pending", /* @__PURE__ */ new Map());
    // Generic query (request/response) correlation, keyed by requestId.
    d(this, "requests", /* @__PURE__ */ new Map());
    // Serialize loads so they land in call order and each add() settles before
    // the next is sent. The viewer itself queues concurrent loads (it no longer
    // rejects a second one), so this is about predictable ordering for hosts.
    d(this, "loadChain", Promise.resolve());
    d(this, "reqCounter", 0);
    d(this, "listeners", /* @__PURE__ */ new Map());
    d(this, "disposed", !1);
    d(this, "onMessage", (e) => {
      if (e.source !== this.iframe.contentWindow || !this.appOrigin || e.origin !== this.appOrigin) return;
      const t = e.data;
      if (!(!t || t.source !== "ifc-validator" || typeof t.type != "string"))
        switch (t.type) {
          case "ready": {
            this._ready = !0, Array.isArray(t.languages) && (this.languages = t.languages.filter((r) => typeof r == "string")), this.readyResolvers.splice(0).forEach((r) => r()), this.emit("ready", { languages: this.getLanguages() });
            break;
          }
          case "model-loaded": {
            const r = t;
            t.requestId && this.settle(t.requestId, !0, r), this.emit("model-loaded", r);
            break;
          }
          case "model-error": {
            const r = t;
            t.requestId && this.settle(t.requestId, !1, new Error(r.message || "Model failed to load")), this.emit("model-error", r);
            break;
          }
          case "model-progress":
            this.emit("model-progress", t);
            break;
          case "validation-completed":
            this.emit("validation-completed", t);
            break;
          case "validation-started":
            this.emit("validation-started", t);
            break;
          case "validation-failed":
            this.emit("validation-failed", t);
            break;
          case "element-selected":
            this.emit("element-selected", t);
            break;
          case "pointcloud-picked":
            this.emit("pointcloud-picked", t);
            break;
          case "map-feature-picked":
            this.emit("map-feature-picked", t);
            break;
          case "walk-changed":
            this.emit("walk-changed", { active: !!t.active, speed: Number(t.speed) });
            break;
          case "measurements-changed":
            this.emit("measurements-changed", t);
            break;
          case "tour-started":
            this.emit("tour-started", t);
            break;
          case "tour-step":
            this.emit("tour-step", t);
            break;
          case "tour-ended":
            this.emit("tour-ended", { completed: !!t.completed });
            break;
          case "presentation-progress":
            this.emit("presentation-progress", t);
            break;
          case "layer-feature-picked":
            this.emit("layer-feature-picked", L(t));
            break;
          case "alert":
            this.emit("alert", L(t));
            break;
          case "result": {
            const r = t.requestId;
            if (!r) break;
            const s = this.requests.get(r);
            if (!s) break;
            clearTimeout(s.timer), this.requests.delete(r), t.ok ? s.resolve(t.data) : s.reject(new Error(typeof t.error == "string" ? t.error : "request failed"));
            break;
          }
        }
    });
    const r = typeof e == "string" ? document.querySelector(e) : e;
    if (!r) throw new Error(`IfcViewer: mount target not found: ${String(e)}`);
    this.opts = t, this.baseUrl = t.baseUrl ?? B(), this.loadTimeout = t.loadTimeout ?? Q, this.mountEl = r;
    const s = this.buildSrc();
    this.appOrigin = X(s);
    const i = document.createElement("iframe");
    if (i.style.border = "0", i.setAttribute("allow", "fullscreen"), i.setAttribute("loading", "lazy"), i.title = t.title ?? "IFC model viewer", t.className && (i.className = t.className), this.iframe = i, this.src = s, !!(t.lazy || t.poster || t.aspectRatio || t.fullscreenButton)) {
      const a = document.createElement("div");
      a.className = "ifcv-figure", Object.assign(a.style, {
        position: "relative",
        overflow: "hidden",
        width: y(t.width, "100%"),
        background: "#0d0d10",
        borderRadius: "inherit"
      }), t.aspectRatio ? a.style.aspectRatio = t.aspectRatio : a.style.height = y(t.height, "100%"), Object.assign(i.style, { position: "absolute", inset: "0", width: "100%", height: "100%" }), a.appendChild(i), r.appendChild(a), this.box = a, (t.poster || t.lazy) && this.mountPoster(a), t.fullscreenButton && this.mountFullscreenButton(a);
    } else
      i.style.width = y(t.width, "100%"), i.style.height = y(t.height, "100%"), r.appendChild(i);
    if (t.lazy === "visible" && typeof IntersectionObserver < "u") {
      const a = new IntersectionObserver((l) => {
        l.some((u) => u.isIntersecting) && (a.disconnect(), this.activate());
      }, { rootMargin: "300px 0px" });
      a.observe(this.box ?? i), this.cleanups.push(() => a.disconnect());
    } else t.lazy || this.activate();
    if ((t.pauseOffscreen ?? t.ui === "article") && typeof IntersectionObserver < "u") {
      let a = !0;
      const l = new IntersectionObserver((u) => {
        const h = u.some((p) => p.isIntersecting);
        h !== a && (a = h, this._ready && this.post({ type: "ifcviewer:set-paused", paused: !h }));
      });
      l.observe(this.box ?? i), this.cleanups.push(() => l.disconnect());
    }
    t.background === "auto" && this.watchHostTheme(r), window.addEventListener("message", this.onMessage), t.onReady && this.on("ready", t.onReady), t.onModelLoaded && this.on("model-loaded", t.onModelLoaded), t.onModelError && this.on("model-error", t.onModelError), t.onProgress && this.on("model-progress", t.onProgress), t.model && this.addFromUrl(t.model);
  }
  /** Create a viewer and resolve once it is ready to accept commands. */
  static async create(e, t = {}) {
    const r = new m(e, t);
    return await r.whenReady(), r;
  }
  // ── Article kit (since v1.15.0) ────────────────────────────────────────────
  /**
   * Boot the viewer now (with `lazy`, what the poster's button does). Calls
   * made before were queued and run once it is ready. Safe to call twice.
   */
  activate() {
    if (!(this.activated || this.disposed)) {
      if (this.activated = !0, this.iframe.src = this.src, this.posterEl) {
        const e = this.posterEl.querySelector("button");
        e && (e.disabled = !0, e.textContent = "…");
      }
      this.activationQueue.splice(0).forEach((e) => e());
    }
  }
  /** True once the viewer has been asked to boot. */
  get isActive() {
    return this.activated;
  }
  /**
   * Expand the figure to the whole screen, or back. Uses the box the article
   * kit draws (so the expand button stays), else the iframe itself.
   */
  async toggleFullscreen() {
    const e = this.box ?? this.iframe;
    document.fullscreenElement ? await document.exitFullscreen() : await e.requestFullscreen();
  }
  /**
   * A slow idle orbit (degrees per second; `false` stops it). It stops at the
   * visitor's first touch and never runs under prefers-reduced-motion.
   */
  setTurntable(e = !0) {
    const t = typeof e == "number" ? e : 6;
    return this.request("ifcviewer:set-turntable", { enabled: e !== !1 && t > 0, speed: t });
  }
  /** Stop or resume painting frames. `pauseOffscreen` does this for you. */
  setPaused(e) {
    return this.request("ifcviewer:set-paused", { paused: e });
  }
  /**
   * Scrollytelling: bind steps of a story to paragraphs of your page. While a
   * step's element crosses the middle of the screen the viewer frames, isolates,
   * moves the sun or runs whatever the step says. Returns a function that
   * unbinds. The first step is applied once the viewer is ready.
   *
   * ```js
   * viewer.bindSteps([
   *   { el: '#intro', frame: { view: 'iso' } },
   *   { el: '#walls', isolate: 'IfcWall', frame: { azimuth: 200, elevation: 20 } },
   *   { el: '#sun', isolate: null, solar: { active: true, time: '19:30' } },
   * ])
   * ```
   */
  bindSteps(e, t = {}) {
    if (typeof IntersectionObserver > "u" || e.length === 0) return () => {
    };
    const r = e.map((a) => typeof a.el == "string" ? document.querySelector(a.el) : a.el);
    let s = -1;
    const i = async (a) => {
      if (a === s) return;
      s = a;
      const l = e[a];
      if (await this.whenReady(), await this.loadChain, !(this.disposed || s !== a))
        try {
          l.isolate !== void 0 && this.isolate(l.isolate ?? void 0, { frame: !l.frame && !l.camera }), l.background !== void 0 && await this.setBackground(l.background), l.solar && await this.setSolar(l.solar), l.camera ? await this.lookAt(l.camera.position, l.camera.target) : l.frame && await this.frame(l.frame), l.run && await l.run(this);
        } catch (u) {
          console.warn("IfcViewer.bindSteps: step", a, "failed:", u);
        }
    }, n = new IntersectionObserver((a) => {
      for (const l of a) {
        if (!l.isIntersecting) continue;
        const u = r.indexOf(l.target);
        u >= 0 && i(u);
      }
    }, { rootMargin: t.rootMargin ?? "-45% 0px -45% 0px" });
    r.forEach((a) => {
      a && n.observe(a);
    }), i(0);
    const c = () => n.disconnect();
    return this.cleanups.push(c), c;
  }
  // ── Public API ─────────────────────────────────────────────────────────────
  /** True once the iframe viewer has signalled readiness. */
  get isReady() {
    return this._ready;
  }
  /** Resolves when the viewer is ready to accept commands. */
  whenReady() {
    return this._ready ? Promise.resolve() : new Promise((e) => this.readyResolvers.push(e));
  }
  /** Load IFC bytes from the host app. Resolves once the model is rendered. */
  add(e, t) {
    const r = U(t);
    return this.enqueueLoad(
      (s) => this.post({ type: "ifcviewer:load-bytes", requestId: s, name: e, bytes: r }, [r])
    );
  }
  /** Load a model from a public (CORS-enabled) URL. */
  addFromUrl(e, t) {
    return this.enqueueLoad(
      (r) => this.post({ type: "ifcviewer:load", requestId: r, url: e, name: t })
    );
  }
  /**
   * Load whatever the user picked or dropped (since v1.22.0): IFC models, scans
   * (LAS, LAZ, PLY, PCD, XYZ, PTS, ASC, TXT), 3D models (GLB, glTF, OBJ — pick
   * their .bin, .mtl and textures too), GeoJSON layers and IDS requirements.
   *
   * One after another, and one that fails does not stop the rest: the answer
   * has a result for every file, in the order they were given.
   *
   * ```js
   * input.onchange = async () => {
   *   const results = await viewer.addFiles(input.files)
   *   for (const r of results) if (!r.ok) showError(r.name, r.error.message)
   * }
   * ```
   */
  async addFiles(e) {
    const t = Array.from(e), r = t.filter((n) => re.has(_(n.name))), s = t.filter((n) => M(n.name) === "mesh"), i = [];
    for (const n of t) {
      const c = n.name, a = M(c);
      try {
        if (a === "model") i.push({ name: c, ok: !0, kind: a, model: await this.add(c, await n.arrayBuffer()) });
        else if (a === "pointcloud") i.push({ name: c, ok: !0, kind: a, id: await this.addPointCloud(c, await n.arrayBuffer()) });
        else if (a === "mesh") {
          const l = _(c) === "glb" ? [n] : [n, ...r];
          i.push({ name: c, ok: !0, kind: a, id: await this.addMesh(await Promise.all(l.map(async (u) => ({ name: u.name, bytes: await u.arrayBuffer() })))) });
        } else if (a === "layer") i.push({ name: c, ok: !0, kind: a, layer: await this.addLayer({ geojson: await n.text(), name: c.replace(/\.[^.]+$/, "") }) });
        else if (a === "ids") i.push({ name: c, ok: !0, kind: a, ids: await this.checkIds(await n.text()) });
        else if (r.includes(n) && s.length) i.push({ name: c, ok: !0, kind: "part" });
        else throw new Error(`${c}: this kind of file cannot be loaded`);
      } catch (l) {
        i.push({ name: c, ok: !1, error: l instanceof Error ? l : new Error(String(l)) });
      }
    }
    return i;
  }
  /**
   * Select + frame an element by its IFC expressID, or by its GlobalId (a
   * 22-character string, since v1.18.0) — which also finds its model.
   */
  select(e, t) {
    this.send({ type: "ifcviewer:select", ...typeof e == "string" ? { globalId: e } : { expressId: e }, modelId: t });
  }
  /** Isolate a category by IFC class (e.g. "IfcWall"); omit to clear. */
  isolate(e, t = {}) {
    this.send({ type: "ifcviewer:isolate", ifcType: e, ...t.frame === !1 ? { frame: !1 } : {} });
  }
  /**
   * Frame the active model from the current angle, with a margin (it fills
   * about 80 % of the frame) — small models included. Since v1.18.0 it no
   * longer fits the model edge to edge.
   */
  fit() {
    this.send({ type: "ifcviewer:fit" });
  }
  /** Reset the camera to its default position. */
  reset() {
    this.send({ type: "ifcviewer:reset" });
  }
  /**
   * Fly to a named view of the scene — `'iso'`, `'front'`, `'back'`,
   * `'left'`, `'right'`, `'top'`, `'bottom'` — with the whole scope in frame
   * (its bounding sphere plus a margin). Fire-and-forget; use
   * {@link IfcViewer.frame} to await the move or frame tighter. (Between
   * v1.14.0 and v1.17.0 this sent the command but the viewer ignored it.)
   */
  setView(e, t) {
    this.send({ type: "ifcviewer:view", preset: e, ...t ? { scope: t } : {} });
  }
  frame(e = {}, t, r = {}) {
    const s = typeof e == "number" ? { ...r, elementId: e, modelId: t } : e, { view: i, scope: n, fill: c, azimuth: a, elevation: l, animate: u, elementId: h } = s;
    return h !== void 0 ? this.request("ifcviewer:view", {
      elementId: h,
      ...s.modelId ? { modelId: s.modelId } : {},
      ...i ? { preset: i } : {},
      ...c !== void 0 ? { fill: c } : {},
      ...a !== void 0 ? { azimuth: a } : {},
      ...l !== void 0 ? { elevation: l } : {},
      ...u !== void 0 ? { animate: u } : {}
    }) : this.request("ifcviewer:view", {
      preset: i ?? "iso",
      ...n ? { scope: n } : {},
      fill: c ?? 0.85,
      ...a !== void 0 ? { azimuth: a } : {},
      ...l !== void 0 ? { elevation: l } : {},
      ...u !== void 0 ? { animate: u } : {}
    });
  }
  /** Change the UI language at runtime (no-ops for unsupported codes). */
  setLanguage(e) {
    this.send({ type: "ifcviewer:set-language", lang: e });
  }
  /** Remove all loaded models from the scene. */
  clear() {
    this.send({ type: "ifcviewer:clear" });
  }
  /** Restore full visibility (clear hidden elements + category/element isolation). */
  showAll() {
    this.send({ type: "ifcviewer:show-all" });
  }
  /**
   * Language codes the viewer supports. Reflects what the iframe advertised on
   * `ready`; falls back to the bundled list before then. See `IfcViewer.LANGUAGES`
   * for code + native label pairs to build a picker.
   */
  getLanguages() {
    return this.languages.length ? this.languages.slice() : A.slice();
  }
  // ── Queries (request → response) ───────────────────────────────────────────
  /** List the models currently loaded in the scene. */
  getModels() {
    return this.request("ifcviewer:get-models");
  }
  /**
   * Fetch an element's IFC data — by expressID, or by GlobalId — or null when
   * there is no such element:
   * attributes (with the GlobalId), its own property sets and quantities,
   * and its type's — `typeName`, `typeProperties` — with units. For a
   * catalogue object the type is where the manufacturer's data lives; read
   * `effectivePropertySets` for what applies to this element (its own value
   * wins where both define a property).
   *
   * ```js
   * const el = await viewer.getElement(67, modelId)
   * const u = el.typeProperties.find((s) => s.name === 'Pset_WindowCommon')
   *   ?.properties.find((p) => p.name === 'ThermalTransmittance')   // { value: 1.2, unit: 'W/(m²·K)' }
   * ```
   */
  getElement(e, t) {
    return this.request(
      "ifcviewer:get-element",
      typeof e == "string" ? { globalId: e, modelId: t } : { expressId: e, modelId: t }
    );
  }
  /**
   * Find elements by IFC class, GlobalId and/or name across the loaded models
   * — for a page that knows its product as "the window" or by its GlobalId,
   * not by the file's expressIDs. Each hit carries what getElement(), select()
   * and frame() take. Since v1.18.0.
   *
   * ```js
   * const [win] = await viewer.findElements({ ifcClass: 'IfcWindow' })
   * const data = await viewer.getElement(win.expressId, win.modelId)
   * ```
   */
  findElements(e = {}) {
    return this.request("ifcviewer:find-elements", { ...e });
  }
  /**
   * Specs and quantities of the loaded model(s) for a product page: counts per
   * IFC class, one row per type with key properties, materials, and length /
   * area / volume / weight (base quantities, then authoring-tool psets, then
   * volume x 7850 for steel only). Read in batches inside the viewer.
   *
   * ```js
   * const data = await viewer.getProductData({ properties: ['FireRating'] })
   * ```
   */
  getProductData(e = {}) {
    return this.request("ifcviewer:get-product-data", { ...e }, 12e4);
  }
  /**
   * The validation result on screen, or null.
   *
   * - Before any run has produced a result — including while the FIRST run
   *   is still going, and after it failed — `null`. Ask
   *   {@link IfcViewer.getValidationStatus} which of those it is.
   * - After a run: `{ qualityScore, errors, warnings, info, total, status:
   *   'done', modelId }`. With several models, the aggregate of all
   *   (`modelId: null`); `validate(modelId)` gives one model's own numbers.
   * - While a newer run is going: the previous numbers, `status: 'running'`.
   * - After a newer run failed: the previous numbers, `status: 'error'`, `error`.
   */
  getValidation() {
    return this.request("ifcviewer:get-validation");
  }
  /**
   * Validate a model now — default the active one — and resolve with ITS
   * result: the Health Score and the issue counts. Waits for loads still in
   * flight and for any validation already running, so `add()` then
   * `validate()` needs no await in between. Emits `validation-started` and
   * `validation-completed` (or `validation-failed`, and the promise rejects
   * with the reason: no model, unknown id, model data unavailable,
   * cancelled, or the validator's own error). A model validated before
   * resolves from the cached result unless `force` is set. Since v1.18.0.
   *
   * ```js
   * await viewer.add('V-70-PR.ifc', bytes)
   * const { qualityScore, errors } = await viewer.validate()
   * ```
   */
  async validate(e, t = {}) {
    return await this.loadChain, this.request("ifcviewer:validate", {
      ...e ? { modelId: e } : {},
      ...t.force ? { force: !0 } : {}
    }, 10 * 6e4);
  }
  /** Where validation stands right now: idle, running (with progress), done or error. Since v1.18.0. */
  getValidationStatus() {
    return this.request("ifcviewer:get-validation-status");
  }
  /** Capture the current 3D view as a PNG data URL. */
  screenshot() {
    return this.request("ifcviewer:screenshot");
  }
  /** Aggregate model stats (element counts per category) for dashboard charts. */
  getStats() {
    return this.request("ifcviewer:get-stats");
  }
  /**
   * Validation issues for a dashboard table. Optionally filter by severity or
   * by model (`modelId`, since v1.18.0) and cap the count.
   */
  getIssues(e = {}) {
    return this.request("ifcviewer:get-issues", e);
  }
  // ── Point clouds ────────────────────────────────────────────────────────────
  // Requires the host build to enable them (VITE_FEATURE_POINTCLOUD); every call
  // rejects with a clear reason when it does not. Scans are parsed in the
  // visitor's browser exactly like an IFC — nothing is uploaded.
  /**
   * Add a scan from bytes. LAS, LAZ, COPC, PLY and delimited text (.xyz/.pts/
   * .csv). Resolves with the new cloud's id.
   *
   * The buffer is TRANSFERRED, not copied, so it is neutered in the caller
   * afterwards — that is what makes handing over a multi-gigabyte scan free.
   * The generous timeout is deliberate: a large file legitimately parses for
   * minutes, and a wrapper that gives up before the parser has any hope of
   * finishing would report failure on a working load.
   */
  addPointCloud(e, t) {
    const r = U(t);
    return this.request(
      "ifcviewer:add-pointcloud",
      { name: e, bytes: r },
      15 * 6e4,
      [r]
    ).then((s) => s.cloudId);
  }
  /**
   * Add a scan the viewer fetches itself. The URL must allow CORS. Without a
   * `fileName` the viewer names the scan from the URL's path — a signed URL's
   * query is never part of the name (its extension is what picks the reader).
   */
  addPointCloudFromUrl(e, t) {
    return this.request(
      "ifcviewer:add-pointcloud",
      t ? { url: e, name: t } : { url: e },
      15 * 6e4
    ).then((r) => r.cloudId);
  }
  /** Every scan currently loaded. See PointCloudInfo on reading the counts. */
  listPointClouds() {
    return this.request("ifcviewer:get-pointclouds").then((e) => e.clouds);
  }
  /** Remove one scan and free its GPU buffers. */
  removePointCloud(e) {
    return this.request("ifcviewer:remove-pointcloud", { cloudId: e }).then(() => {
    });
  }
  /** Remove every scan. */
  clearPointClouds() {
    return this.request("ifcviewer:clear-pointclouds").then(() => {
    });
  }
  /** Show or hide one scan without unloading it. */
  setPointCloudVisible(e, t) {
    return this.request("ifcviewer:pointcloud-visible", { cloudId: e, visible: t }).then(() => {
    });
  }
  /** Frame the camera on a scan (or the first one loaded). */
  fitPointCloud(e) {
    return this.request("ifcviewer:fit-pointcloud", { cloudId: e }).then(() => {
    });
  }
  /**
   * Appearance, shared by every scan. Each setting is a shader uniform or a
   * draw-range change, so these are instant even on a 20-million-point cloud.
   */
  setPointCloudDisplay(e, t) {
    return this.request("ifcviewer:pointcloud-display", { display: e, renderBudget: t }).then(() => {
    });
  }
  /**
   * Arm (or disarm) click-to-read on the scan. While armed, clicking a point
   * emits `pointcloud-picked` — which carries the point's coordinates IN THE
   * FILE alongside the scene ones, since that is the number a survey record
   * will already hold. Clicks are read in the capture phase, so inspecting a
   * scan never doubles as selecting the IFC element behind it.
   */
  inspectPointCloud(e = !0) {
    return this.request("ifcviewer:inspect-pointcloud", { inspect: e }).then(() => {
    });
  }
  /**
   * Nudge a scan by hand: position, yaw, levelling, scale. Partial — anything
   * omitted is left alone. Values are clamped by the viewer, so a host cannot
   * put a scan somewhere only a reset escapes from.
   *
   * This sits on top of the derived alignment rather than replacing it, so it
   * survives a re-alignment and is persisted per file.
   */
  setPointCloudPlacement(e, t) {
    return this.request("ifcviewer:pointcloud-placement", { placement: e, cloudId: t }).then(() => {
    });
  }
  /**
   * Correct which axis the scan's own coordinates treat as up, and re-derive the
   * placement from it.
   *
   * Worth exposing because the formats a phone or a photogrammetry pipeline
   * emits — PLY, PCD, plain text — declare no orientation at all, so the viewer
   * has to infer it from the shape of the data and can be wrong. `upAxisSource`
   * on PointCloudInfo tells you whether it was inferred.
   *
   * This re-runs the whole alignment rather than patching the transform: the up
   * axis feeds the bounding-box comparisons the local rung makes, so the
   * placement can legitimately change once it is right.
   */
  setPointCloudUpAxis(e, t) {
    return this.request("ifcviewer:pointcloud-upaxis", { upAxis: e, cloudId: t }).then(() => {
    });
  }
  // ── Imported 3D models ──────────────────────────────────────────────────────
  // Requires the host build to enable them (VITE_FEATURE_MESH); every call
  // rejects with a clear reason when it does not. Models are decoded in the
  // visitor's browser — nothing is uploaded.
  /**
   * Import a model from bytes. GLB, glTF and OBJ.
   *
   * Takes a LIST because two of the three formats need one: a `.gltf` points at
   * its `.bin` and its images by relative path, an `.obj` points at its `.mtl`.
   * Send only the entry file and you get grey geometry — which is the failure
   * that makes an import worthless for showing someone what a place looks like.
   * References resolve by basename, so a flat list is fine.
   *
   * Every buffer is TRANSFERRED, not copied, so it is neutered in the caller
   * afterwards. That is what makes handing over a textured model free.
   */
  addMesh(e) {
    const t = e.map((r) => r.bytes);
    return this.request(
      "ifcviewer:add-mesh",
      { files: e },
      15 * 6e4,
      t
    ).then((r) => r.meshId);
  }
  /**
   * Import a model the viewer fetches itself. Pass every URL the model needs —
   * the `.gltf` AND its `.bin` and textures; they are downloaded one after
   * another, with progress in the viewer's Loading Center. The entry is the
   * first URL whose path names a .glb / .gltf / .obj. All must allow CORS.
   */
  addMeshFromUrl(e) {
    return this.request(
      "ifcviewer:add-mesh",
      { urls: Array.isArray(e) ? e : [e] },
      15 * 6e4
    ).then((t) => t.meshId);
  }
  /** Every model currently imported. See MeshInfo on trusting unit and axis. */
  listMeshes() {
    return this.request("ifcviewer:get-meshes").then((e) => e.meshes);
  }
  /** Remove one import and free its geometry, materials and textures. */
  removeMesh(e) {
    return this.request("ifcviewer:remove-mesh", { meshId: e }).then(() => {
    });
  }
  /** Remove every import. */
  clearMeshes() {
    return this.request("ifcviewer:clear-meshes").then(() => {
    });
  }
  /** Show or hide an import without unloading it. */
  setMeshVisible(e, t) {
    return this.request("ifcviewer:mesh-visible", { visible: e, meshId: t }).then(() => {
    });
  }
  /** Frame the camera on an import (or on all of them). */
  fitMesh(e) {
    return this.request("ifcviewer:fit-mesh", { meshId: e }).then(() => {
    });
  }
  /**
   * Place an import by hand: position, yaw, levelling, scale. Partial — anything
   * omitted is left alone, and the viewer clamps what it is given.
   *
   * An import starts centred on the IFC and sitting on its floor, so this is a
   * correction rather than the only thing standing between the model and the
   * world origin.
   */
  setMeshPlacement(e, t) {
    return this.request("ifcviewer:mesh-placement", { placement: e, meshId: t }).then(() => {
    });
  }
  /**
   * Correct which axis the source treats as up.
   *
   * Only meaningful for OBJ: glTF's specification mandates Y-up, so a `.glb` or
   * `.gltf` reports `upAxisSource: 'declared'` and this has nothing to fix.
   */
  setMeshUpAxis(e, t) {
    return this.request("ifcviewer:mesh-upaxis", { upAxis: e, meshId: t }).then(() => {
    });
  }
  /**
   * Correct the source unit — 1 for metres, 0.01 centimetres, 0.001
   * millimetres, 0.3048 feet.
   *
   * None of these formats records a unit, so the viewer infers one from the size
   * of the model: a 12-metre building arriving as 12 000 units is
   * indistinguishable from a 12 km one except by plausibility. When that guess
   * is wrong, this is the fix.
   */
  setMeshUnit(e, t) {
    return this.request("ifcviewer:mesh-unit", { unitScale: e, meshId: t }).then(() => {
    });
  }
  /** Check the loaded model against a buildingSMART IDS (.ids XML string). */
  checkIds(e) {
    return this.request("ifcviewer:check-ids", { idsXml: e }, 12e4);
  }
  /**
   * Check the loaded model against an EIR / BIM Validation profile (ISO 19650-style).
   * Accepts a profile object or its JSON string; the compact shorthand
   * (`{ entity, requiredProperties: [...] }`) is also accepted, and so is the
   * id of a built-in profile (`'builtin-en14351-1'`, since v1.18.0). Returns
   * the same IdsResult shape as checkIds (the profile compiles to IDS
   * internally). Since v1.7.0.
   */
  checkEir(e) {
    return this.request("ifcviewer:check-eir", { profile: e }, 12e4);
  }
  // ── Mutating commands ──────────────────────────────────────────────────────
  /** Unload a specific model by id (see getModels()). */
  removeModel(e) {
    this.send({ type: "ifcviewer:remove-model", modelId: e });
  }
  /** Hide a set of elements (by IFC expressID). Defaults to the active model. */
  hideElements(e, t) {
    this.send({ type: "ifcviewer:hide-elements", expressIds: e, modelId: t });
  }
  /** Show a previously hidden set of elements. Defaults to the active model. */
  showElements(e, t) {
    this.send({ type: "ifcviewer:show-elements", expressIds: e, modelId: t });
  }
  /** Place the camera at `position` looking along `direction`. */
  setCamera(e, t) {
    this.send({ type: "ifcviewer:camera", position: e, direction: t });
  }
  // ── Look (since v1.11.0) ────────────────────────────────────────────────
  // Set from outside, these are NOT saved as the visitor's own preference:
  // the iframe shares storage with the app, and a blog's white background
  // should not follow a reader into their own viewer.
  /**
   * Change the scene background. A preset (`'white'`, `'paper'`, `'blueprint'`,
   * `'sky'`, `'studio'`), `'#rrggbb'`, `'#top,#bottom'` or `{ top, bottom? }`.
   * Rejects on anything else rather than painting a guess.
   */
  setBackground(e) {
    return this.request("ifcviewer:set-background", { background: e });
  }
  /** The current scene background. */
  getBackground() {
    return this.request("ifcviewer:get-background");
  }
  /** Re-theme the viewer's UI accent at runtime (`#rrggbb`). */
  setAccent(e) {
    return this.request("ifcviewer:set-accent", { accent: e }).then(() => {
    });
  }
  /**
   * Switch the client skin on or off — the stakeholder view: no technical
   * panels, a clean Health Score badge. Same as `ui: 'client'`, at runtime.
   */
  setClientMode(e) {
    return this.request("ifcviewer:set-client-mode", { enabled: e }).then(() => {
    });
  }
  /**
   * `'quality'` turns on the heavier rendering (ambient occlusion, softer
   * shadows) — for a hero shot or a screenshot; `'standard'` for everyday.
   */
  setRenderQuality(e) {
    return this.request("ifcviewer:set-render-quality", { quality: e }).then(() => {
    });
  }
  // ── Camera & walk (since v1.11.0) ───────────────────────────────────────
  /** Where the camera is and what it looks at — save it, restore it with lookAt. */
  getCamera() {
    return this.request("ifcviewer:get-camera");
  }
  /**
   * Fly the camera to `position`, looking at `target` (scene metres, Y up).
   * Pairs with getCamera() for "saved views" in your own UI.
   */
  lookAt(e, t, r = !0) {
    return this.request("ifcviewer:look-at", { position: e, target: t, animate: r }).then(() => {
    });
  }
  /**
   * First-person walk mode: WASD / arrows to move, drag to look, Esc to leave.
   * `speed` is metres per second. Emits `walk-changed`.
   */
  setWalkMode(e, t = {}) {
    return this.request("ifcviewer:set-walk", { enabled: e, ...t });
  }
  /** Whether walk mode is on, and at what speed. */
  getWalkState() {
    return this.request("ifcviewer:get-walk");
  }
  // ── Sun study (since v1.11.0) ───────────────────────────────────────────
  /**
   * Start or change the sun & moon study: real shadows at a site-local date and
   * time. The site comes from the IFC's georeference, then the map placement;
   * pass `location` for a model that has none — without one, this rejects
   * instead of lighting the model as if it stood in some default city.
   *
   *   await viewer.setSolar({ date: '06-21', time: '18:00' })
   */
  setSolar(e = {}) {
    return this.request("ifcviewer:set-solar", { solar: e }, 9e4);
  }
  /** The sun study's state: date, time and zone, and where the site is. */
  getSolar() {
    return this.request("ifcviewer:get-solar");
  }
  // ── Map mode (since v1.11.0) ────────────────────────────────────────────
  /**
   * Put the model on the map, with terrain and its OpenStreetMap surroundings.
   *
   * CONSENT: map tiles, elevation and OSM data come from third parties, so the
   * visitor's browser talks to them. Calling this is YOUR page declaring that
   * consent for its visitors — the viewer does not show its own consent sheet
   * inside someone else's page. Show `attributions` wherever the map is shown.
   *
   * Resolves once the map (and the surroundings, when asked) are up; the first
   * OpenStreetMap query for a place can take tens of seconds.
   */
  setSiteContext(e = {}) {
    return this.request("ifcviewer:set-site", { site: e }, 2e5);
  }
  /** Map mode's state, placement and the attributions you must display. */
  getSiteContext() {
    return this.request("ifcviewer:get-site");
  }
  // ── Scenes (since v1.17.0) ──────────────────────────────────────────────
  // A scene document is the whole scene — models by URL, data layers, live
  // device bindings, map and camera — in one JSON (docs/SCENE_FORMAT.md).
  /**
   * Open another scene in this viewer: the URL of a `.scene.json`, or a
   * scene document. A document travels packed in the frame's address, so it
   * must fit a link (about 16 000 characters compressed); host a bigger one
   * and pass its URL. The viewer reloads with the scene: what was loaded
   * before is gone, calls still waiting are rejected, and `ready` fires
   * again. Resolves once it has.
   */
  async openScene(e) {
    if (this.disposed) throw new Error("IfcViewer disposed");
    let t = "";
    if (typeof e == "string") {
      if (!e.trim()) throw new Error("openScene: empty URL");
      this.opts = { ...this.opts, scene: e.trim() };
    } else {
      if (!e || e.format !== "ifc-viewer-scene") throw new Error('openScene: not a scene document (format "ifc-viewer-scene")');
      const n = await Z(e);
      if (!n) throw new Error("openScene: the scene is too big for a link — host the JSON and pass its URL");
      this.opts = { ...this.opts, scene: void 0 }, t = `#scene=${n}`;
    }
    this.abortInFlight(new Error("IfcViewer: another scene was opened")), this._ready = !1;
    const r = this.whenReady(), s = this.buildSrc() + t, i = s.split("#")[0] === this.src.split("#")[0];
    if (this.src = s, this.activated)
      if (!i) this.iframe.src = s;
      else {
        const n = () => {
          this.iframe.removeEventListener("load", n), !this.disposed && this.src === s && (this.iframe.src = s);
        };
        this.iframe.addEventListener("load", n), this.iframe.src = "about:blank";
      }
    await r;
  }
  /**
   * The scene on screen as a scene document — what Share → Digital-twin
   * scene builds — with the sources it reads and a link that carries it.
   * Models opened from bytes cannot travel (`skippedModels`); keys never do.
   */
  exportScene(e = {}) {
    return this.request("ifcviewer:get-scene", { ...e });
  }
  // ── Data layers (since v1.17.0) ─────────────────────────────────────────
  // Live and static GeoJSON over the map, as the Data layers panel adds
  // them. Layers a host adds are this page view's: they are not saved into
  // the visitor's own layers.
  /** The catalogue of live public sources, with what each needs to work in a browser. */
  getLayerPresets() {
    return this.request("ifcviewer:get-layer-presets");
  }
  /**
   * Add a data layer: a catalogue source (`{ preset: 'bicing' }`), GeoJSON or
   * a live feed at a URL (`{ url, live: 60 }`), or GeoJSON you already have
   * (`{ geojson }`). Resolves with the layer once its data is in.
   */
  addLayer(e) {
    return this.request("ifcviewer:add-layer", { layer: e }, 12e4);
  }
  /** Every data layer in the scene. */
  getLayers() {
    return this.request("ifcviewer:get-layers");
  }
  setLayerVisible(e, t) {
    return this.request("ifcviewer:layer-visible", { id: e, visible: t });
  }
  /** Fly the camera to a layer's features. */
  async frameLayer(e) {
    await this.request("ifcviewer:frame-layer", { id: e });
  }
  async removeLayer(e) {
    await this.request("ifcviewer:remove-layer", { id: e });
  }
  /** The operational twin: device sources and what every binding shows now. */
  getTwin() {
    return this.request("ifcviewer:get-twin");
  }
  // ── Sections (since v1.11.0) ────────────────────────────────────────────
  // The same cuts the Section panel makes — a visitor can open it and drag
  // what the host placed.
  /**
   * Add a section plane. `{ level: 'Level 1' }` is a floor plan at that storey;
   * `{ axis: 'x', offset: 4.5 }` a section at 4.5 m. Resolves with the new
   * plane's `id` and every plane now in the scene.
   */
  addSection(e = {}) {
    return this.request("ifcviewer:add-section", { ...e });
  }
  /** Move, toggle or flip a plane. */
  updateSection(e, t) {
    return this.request("ifcviewer:update-section", { id: e, ...t });
  }
  /** Remove one plane, or every cut (planes and box) when `id` is omitted. */
  removeSection(e) {
    return this.request("ifcviewer:remove-section", e ? { id: e } : {});
  }
  /**
   * A section box around the whole model, or around the selected element;
   * `false` removes it.
   */
  setSectionBox(e = "model") {
    return this.request("ifcviewer:section-box", { fit: e });
  }
  /** Every plane, the box, and the model's storeys (for level cuts). */
  getSections() {
    return this.request("ifcviewer:get-sections");
  }
  // ── Measurements (since v1.11.0) ────────────────────────────────────────
  /**
   * Arm a measuring tool for the visitor (opens the Measure panel so they see
   * what to click), or `'none'` to stand down. Results arrive on
   * `measurements-changed`.
   */
  setMeasureTool(e) {
    return this.request("ifcviewer:set-measure-tool", { tool: e }).then(() => {
    });
  }
  /** Every measurement on screen, with SI values. */
  getMeasurements() {
    return this.request("ifcviewer:get-measurements");
  }
  /** Remove one measurement, or all of them when `id` is omitted. */
  clearMeasurements(e) {
    return this.request("ifcviewer:clear-measurements", e ? { id: e } : {});
  }
  // ── Federated scenes (since v1.11.0) ───────────────────────────────────
  /** Show or hide one model (see getModels()) without unloading it. */
  setModelVisible(e, t) {
    return this.request("ifcviewer:model-visible", { modelId: e, visible: t }).then(() => {
    });
  }
  /** Ghost a model (0.05–1) — e.g. the architecture around the MEP. Omit the id for the active model. */
  setModelOpacity(e, t) {
    return this.request("ifcviewer:model-opacity", { opacity: e, modelId: t }).then(() => {
    });
  }
  /** Show only this model; pass `null` to show them all again. */
  isolateModel(e) {
    return this.request("ifcviewer:isolate-model", { modelId: e }).then(() => {
    });
  }
  // ── Tours (since v1.12.0) ───────────────────────────────────────────────
  // Played by the viewer's own tour bar, so a host-started tour looks exactly
  // like one the visitor started: captions, arrows, share link.
  /**
   * Start a built-in tour. `social` and `client-walkthrough` show the model off
   * (a handful of framed views); `technical-review` walks the validation
   * issues, worst first, and needs validation to have run.
   */
  startTour(e = "client-walkthrough", t = {}) {
    return this.request("ifcviewer:start-tour", { template: e, ...t }, 6e4);
  }
  /**
   * Play a tour you authored: camera stops with a caption, and optionally the
   * elements to highlight or the classes to isolate. Build the stops with
   * getCamera(), or replay one saved from getTour().
   *
   *   await viewer.playTour({ title: 'Walkthrough', steps: [
   *     { position: { x: 30, y: 20, z: 30 }, target: { x: 0, y: 0, z: 0 }, caption: 'The site' },
   *     { position: …, target: …, caption: 'Structure', isolate: ['IfcColumn', 'IfcBeam'] },
   *   ] }, { autoplay: 5000 })
   */
  playTour(e, t = {}) {
    return this.request("ifcviewer:play-tour", { tour: e, ...t });
  }
  /** Jump to a stop (0-based). */
  goToTourStep(e) {
    return this.request("ifcviewer:tour-step", { index: e });
  }
  /** Next stop. */
  nextTourStep() {
    return this.request("ifcviewer:tour-step", { delta: 1 });
  }
  /** Previous stop. */
  prevTourStep() {
    return this.request("ifcviewer:tour-step", { delta: -1 });
  }
  /** Turn self-running on (true / ms per stop) or off (false) for the tour playing now. */
  setTourAutoplay(e) {
    return this.request("ifcviewer:set-tour-autoplay", { autoplay: e });
  }
  /** Stop the tour and give the camera back. */
  stopTour() {
    return this.request("ifcviewer:stop-tour");
  }
  /** The tour loaded now, its position, and its stops in playTour() shape. */
  getTour() {
    return this.request("ifcviewer:get-tour");
  }
  // ── Presentation director (since v1.12.0) ──────────────────────────────
  // A recipe turns the model into an edited video: shots planned from the
  // IFC itself (storeys, systems, issues), captions, music, transitions.
  // Everything renders and encodes in the visitor's browser.
  /** The built-in recipes — ids for createPresentation(). */
  getPresentationRecipes() {
    return this.request("ifcviewer:get-recipes");
  }
  /**
   * Generate a presentation from a recipe. Opens the viewer's Clip Studio with
   * the result, where the visitor can still edit it. Resolves once the shots
   * are rendered — that takes a while (tens of seconds to minutes); follow it
   * on `presentation-progress`.
   */
  createPresentation(e = "meeting-demo", t = {}) {
    return this.request("ifcviewer:create-presentation", { recipe: e, options: t }, 15 * 6e4);
  }
  /**
   * Encode the current presentation to a video file and hand its bytes to the
   * host — to upload to your CMS, attach to a report, or play in a <video>:
   *
   *   const { bytes, mimeType } = await viewer.exportPresentation()
   *   video.src = URL.createObjectURL(new Blob([bytes], { type: mimeType }))
   */
  exportPresentation(e = {}) {
    return this.request("ifcviewer:export-presentation", { ...e }, 30 * 6e4);
  }
  /**
   * Export a loaded model as GLB, built in the visitor's browser from the IFC
   * geometry (no server). Defaults to the first model. Since v1.19.0.
   * `{ ar: true }` makes a phone-sized AR model; `{ format: 'usdz' }` the iOS
   * Quick Look file of it.
   *
   *   const { bytes, fileName } = await viewer.exportModel()
   */
  exportModel(e = {}) {
    const t = e.format ?? "glb";
    return this.request("ifcviewer:export-model", {
      format: t,
      modelId: e.modelId,
      ar: t === "usdz" || e.ar === !0,
      maxTriangles: e.maxTriangles,
      includeSite: e.includeSite === !0
    }, 5 * 6e4);
  }
  /** Close Clip Studio (the generated project is kept until the next one). */
  closePresentation() {
    return this.request("ifcviewer:close-presentation").then(() => {
    });
  }
  // ── Cover Studio (since v1.13.0) ────────────────────────────────────────
  // Stills of the model laid out as covers, posters, carousels and sheets —
  // rendered in the visitor's browser.
  /** The recipes, templates, formats and palettes Cover Studio offers. */
  getCoverOptions() {
    return this.request("ifcviewer:get-cover-options");
  }
  /**
   * Make a cover. Opens Cover Studio (the visitor can keep editing), runs the
   * recipe if one is given — it captures the views it needs — then applies the
   * template, format, palette and texts. Resolves when it is ready to export.
   *
   *   await viewer.createCover({ recipe: 'pinterest', text: { title: 'Casa Poblenou', location: 'Barcelona' } })
   */
  createCover(e = {}) {
    return this.request("ifcviewer:create-cover", { ...e }, 5 * 6e4);
  }
  /**
   * Compare two deliveries by URL and open the comparison workspace on the
   * result. Head files that are also loaded in the scene can be framed in 3D.
   *
   *   await viewer.compare({ base: lastWeekUrl, head: thisWeekUrl })
   */
  compare(e) {
    return this.request("ifcviewer:compare", { ...e }, 5 * 6e4);
  }
  /** The cover as it stands, or null when Cover Studio is closed. */
  getCover() {
    return this.request("ifcviewer:get-cover", {}, 5 * 6e4);
  }
  /**
   * Export the cover. `png` / `jpeg` give one page (`slide`, default the first);
   * `pdf` and `pptx` the whole document; `zip` every page as PNG.
   */
  exportCover(e = {}) {
    return this.request("ifcviewer:export-cover", { fileType: e.type ?? "png", slide: e.slide }, 5 * 6e4);
  }
  /** Close Cover Studio. */
  closeCover() {
    return this.request("ifcviewer:close-cover").then(() => {
    });
  }
  // ── Scene groups (since v1.13.0) ────────────────────────────────────────
  // The viewer groups files by the building they belong to (IFC project,
  // site, location); users — and now hosts — add their own groups on top.
  // User groups are remembered per file name on the visitor's device.
  /** Every group in the scene, inferred and user-made. */
  getGroups() {
    return this.request("ifcviewer:get-groups");
  }
  /** Create a group, optionally filling it with models. Resolves with its id. */
  createGroup(e, t = []) {
    return this.request("ifcviewer:create-group", { name: e, modelIds: t }).then((r) => r.id);
  }
  /** Rename a user group. */
  renameGroup(e, t) {
    return this.request("ifcviewer:rename-group", { groupId: e, name: t }).then(() => {
    });
  }
  /** Delete a user group; its files go back to automatic grouping. */
  deleteGroup(e) {
    return this.request("ifcviewer:delete-group", { groupId: e }).then(() => {
    });
  }
  /**
   * Move a model or point cloud into a user group. `null` hands it back to
   * automatic grouping; `'loose'` keeps it in no group.
   */
  assignToGroup(e, t) {
    return this.request("ifcviewer:assign-group", { itemId: e, groupId: t }).then(() => {
    });
  }
  /** Show or hide every model of a group. */
  setGroupVisible(e, t) {
    return this.request("ifcviewer:group-visible", { groupId: e, visible: t }).then(() => {
    });
  }
  /** Show only this group's models; `null` shows every model again. */
  isolateGroup(e) {
    return this.request("ifcviewer:isolate-group", { groupId: e }).then(() => {
    });
  }
  /** Fit the camera to a group — hidden members included, which is how you find where it went. */
  frameGroup(e) {
    return this.request("ifcviewer:frame-group", { groupId: e }).then(() => {
    });
  }
  // ── Panels ──────────────────────────────────────────────────────────────
  // The viewer's tools live on a rail, one open at a time. Until now a host
  // could load a scan but not open the panel that configures it, could not ask
  // which tool the user had open, and could not scope the rail without
  // reloading the iframe with a different `panels=`.
  /**
   * Open a tool panel, or pass `null` to close whatever is open.
   *
   * A panel that is not available — the chrome hides it, or nothing is loaded
   * for it to act on — is a no-op rather than an error. Use {@link getPanels}
   * to ask what is available before offering it in your own UI.
   */
  openPanel(e) {
    this.send({ type: "ifcviewer:open-panel", panel: e });
  }
  /** Close whichever panel is open. Same as `openPanel(null)`. */
  closePanel() {
    this.openPanel(null);
  }
  /** Which panel is open, and which are available right now. */
  getPanels() {
    return this.request("ifcviewer:get-panels");
  }
  /**
   * Limit the rail to these panels, at runtime.
   *
   * The same vocabulary as the `panels=` URL parameter, and it outranks it: a
   * host that scopes the rail after load meant to. It narrows what the viewer
   * is offering and never adds — naming a panel the viewer is not rendering
   * does not conjure it. An empty array means no rail at all.
   */
  setPanels(e) {
    this.send({ type: "ifcviewer:set-panels", panels: e });
  }
  /** Subscribe to a viewer event. Returns an unsubscribe function. */
  on(e, t) {
    let r = this.listeners.get(e);
    return r || (r = /* @__PURE__ */ new Set(), this.listeners.set(e, r)), r.add(t), () => this.off(e, t);
  }
  off(e, t) {
    this.listeners.get(e)?.delete(t);
  }
  /** Tear down the viewer and remove the iframe. */
  dispose() {
    this.disposed || (this.disposed = !0, window.removeEventListener("message", this.onMessage), this.cleanups.splice(0).forEach((e) => {
      try {
        e();
      } catch {
      }
    }), this.iframe.remove(), this.box?.remove(), this.abortInFlight(new Error("IfcViewer disposed")), this.readyResolvers.splice(0).forEach((e) => e()), this.listeners.clear());
  }
  // ── Internals ───────────────────────────────────────────────────────────────
  buildSrc() {
    const e = new URL(this.baseUrl, typeof window < "u" ? window.location.href : void 0);
    e.search = "", e.hash = "", e.searchParams.set("embed", "1");
    const t = typeof window < "u" ? window.location?.origin : void 0;
    t && t !== "null" && e.searchParams.set("origin", t);
    const r = this.opts.ui ?? "minimal";
    if (r !== "minimal" && e.searchParams.set("ui", r), this.opts.validate === !1 && e.searchParams.set("validate", "0"), this.opts.panel && e.searchParams.set("panel", "1"), this.opts.toolbar !== void 0 && e.searchParams.set("toolbar", this.opts.toolbar ? "1" : "0"), this.opts.tools && e.searchParams.set("tools", this.opts.tools.join(",")), this.opts.autoFrame === !1 && e.searchParams.set("autoframe", "0"), this.opts.panels && e.searchParams.set("panels", this.opts.panels.join(",")), this.opts.lang && e.searchParams.set("lang", this.opts.lang), this.opts.accent && e.searchParams.set("accent", this.opts.accent.replace(/^#/, "")), this.opts.background === "auto")
      e.searchParams.set("bg", this.mountEl && q(this.mountEl) ? "paper" : "studio");
    else if (this.opts.background) {
      const s = this.opts.background, i = typeof s == "string" ? s : "preset" in s ? s.preset : s.bottom ? `${s.top},${s.bottom}` : s.top;
      e.searchParams.set("bg", i.replace(/#/g, ""));
    }
    return this.opts.map && e.searchParams.set("map", this.opts.map === !0 || this.opts.map.length === 0 ? "1" : this.opts.map.join(",")), this.opts.solar && e.searchParams.set("solar", this.opts.solar), this.opts.moon && e.searchParams.set("moon", "1"), this.opts.scans?.length && e.searchParams.set("scan", this.opts.scans.join(",")), this.opts.layers && e.searchParams.set("layers", this.opts.layers), this.opts.scene && e.searchParams.set("scene", this.opts.scene), this.opts.view && e.searchParams.set("view", this.opts.view), this.opts.fill !== void 0 && e.searchParams.set("fill", String(this.opts.fill)), this.opts.wheel && e.searchParams.set("wheel", this.opts.wheel), this.opts.turntable && e.searchParams.set("turntable", this.opts.turntable === !0 ? "1" : String(this.opts.turntable)), this.opts.grid === !1 && e.searchParams.set("grid", "0"), this.opts.analytics === !1 && e.searchParams.set("analytics", "0"), (this.opts.finish === "clay" || this.opts.finish === "daylight") && e.searchParams.set("finish", this.opts.finish), this.opts.rule && e.searchParams.set("rule", this.opts.rule), this.opts.flood && e.searchParams.set("flood", this.opts.flood), this.opts.analysis && e.searchParams.set("analysis", this.opts.analysis), this.opts.site && e.searchParams.set("site", `${this.opts.site.lat},${this.opts.site.lon}`), this.opts.explore !== void 0 && e.searchParams.set("explore", this.opts.explore ? "1" : "0"), this.opts.drawings && e.searchParams.set("drawings", this.opts.drawings === !0 ? "1" : this.opts.drawings), e.toString();
  }
  /** Queue a load so only one runs at a time; resolves with that load's result. */
  enqueueLoad(e) {
    if (this.disposed) return Promise.reject(new Error("IfcViewer disposed"));
    const t = () => this.runLoad(e), r = this.loadChain.then(t, t);
    return this.loadChain = r.then(() => {
    }, () => {
    }), r;
  }
  runLoad(e) {
    return new Promise((t, r) => {
      if (this.disposed) {
        r(new Error("IfcViewer disposed"));
        return;
      }
      const s = this.nextRequestId(), i = { resolve: t, reject: r, timer: null };
      this.pending.set(s, i), this.loadTimeout > 0 && this.whenActive(() => {
        i.timer = setTimeout(() => {
          this.pending.delete(s), r(new Error(`IfcViewer: load timed out after ${this.loadTimeout}ms`));
        }, this.loadTimeout);
      }), this.whenReady().then(() => {
        if (!this.disposed)
          try {
            e(s);
          } catch (n) {
            this.settle(s, !1, n instanceof Error ? n : new Error(String(n)));
          }
      });
    });
  }
  /** Reject every load and query still waiting (a new scene, or dispose). */
  abortInFlight(e) {
    for (const t of this.pending.values())
      t.timer && clearTimeout(t.timer), t.reject(e);
    this.pending.clear();
    for (const t of this.requests.values())
      clearTimeout(t.timer), t.reject(e);
    this.requests.clear();
  }
  settle(e, t, r) {
    const s = this.pending.get(e);
    s && (s.timer && clearTimeout(s.timer), this.pending.delete(e), t ? s.resolve(r) : s.reject(r));
  }
  nextRequestId() {
    return `r${Date.now().toString(36)}-${++this.reqCounter}`;
  }
  /** Fire-and-forget command, sent once the viewer is ready. */
  send(e) {
    this.whenReady().then(() => {
      this.disposed || this.post(e);
    });
  }
  /** Send a query and resolve with the iframe's `result` payload. */
  request(e, t = {}, r = K, s = []) {
    return this.disposed ? Promise.reject(new Error("IfcViewer disposed")) : new Promise((i, n) => {
      const c = this.nextRequestId(), a = { resolve: i, reject: n, timer: void 0 };
      this.requests.set(c, a), this.whenActive(() => {
        a.timer = setTimeout(() => {
          this.requests.delete(c), n(new Error(`IfcViewer: "${e}" timed out after ${r}ms`));
        }, r);
      }), this.whenReady().then(() => {
        this.disposed || this.post({ type: e, requestId: c, ...t }, s);
      });
    });
  }
  /** Run now if the viewer has been asked to boot, else when it is. */
  whenActive(e) {
    this.activated ? e() : this.activationQueue.push(e);
  }
  /** The poster the article kit shows until the model is in. */
  mountPoster(e) {
    const t = this.opts, r = document.createElement("div");
    if (r.className = "ifcv-poster", Object.assign(r.style, {
      position: "absolute",
      inset: "0",
      display: "flex",
      flexDirection: "column",
      justifyContent: "flex-end",
      alignItems: "flex-start",
      gap: "10px",
      padding: "24px",
      boxSizing: "border-box",
      color: "#fff",
      font: "14px/1.5 system-ui, -apple-system, Segoe UI, sans-serif",
      transition: "opacity 400ms ease",
      zIndex: "2",
      background: t.poster ? `linear-gradient(to top, rgba(9,9,13,.94), rgba(9,9,13,.55) 55%, rgba(9,9,13,.1)), center / cover no-repeat url("${Y(t.poster)}")` : "linear-gradient(135deg, #15151c, #0d0d10)"
    }), t.posterTitle) {
      const i = document.createElement("div");
      i.textContent = t.posterTitle, Object.assign(i.style, { fontSize: "20px", fontWeight: "600", letterSpacing: "-0.01em" }), r.appendChild(i);
    }
    if (t.posterText) {
      const i = document.createElement("div");
      i.textContent = t.posterText, Object.assign(i.style, { maxWidth: "60ch", opacity: "0.85" }), r.appendChild(i);
    }
    if (t.lazy) {
      const i = document.createElement("button");
      i.type = "button", i.textContent = t.launchLabel ?? "▶ Open the 3D model", Object.assign(i.style, {
        marginTop: "6px",
        padding: "10px 16px",
        border: "0",
        borderRadius: "8px",
        cursor: "pointer",
        background: t.accent ?? "var(--ifcv-accent, #0a8481)",
        color: "#fff",
        font: "600 13px system-ui, sans-serif"
      }), i.addEventListener("click", () => this.activate()), r.appendChild(i);
    }
    e.appendChild(r), this.posterEl = r;
    const s = () => {
      r.style.opacity = "0", r.style.pointerEvents = "none", setTimeout(() => r.remove(), 450), this.posterEl = null;
    };
    this.on("model-loaded", s), this.on("ready", () => {
      !t.model && !t.scans?.length && setTimeout(s, 300);
    });
  }
  /** The expand button of the article kit. */
  mountFullscreenButton(e) {
    const t = document.createElement("button");
    t.type = "button", t.setAttribute("aria-label", "Full screen"), t.title = "Full screen", t.textContent = "⤢", Object.assign(t.style, {
      position: "absolute",
      top: "10px",
      right: "10px",
      zIndex: "3",
      width: "32px",
      height: "32px",
      border: "0",
      borderRadius: "8px",
      cursor: "pointer",
      color: "#fff",
      font: "16px/1 system-ui",
      background: "rgba(9,9,13,.6)",
      backdropFilter: "blur(6px)"
    }), t.addEventListener("click", () => {
      this.toggleFullscreen();
    }), e.appendChild(t);
  }
  /**
   * `background: 'auto'`: paper on a light page, the dark studio on a dark one,
   * read from the page itself (the first opaque background up from the mount)
   * and followed when the reader switches theme.
   */
  watchHostTheme(e) {
    let t = q(e) ? "paper" : "studio";
    const r = () => {
      const n = q(e) ? "paper" : "studio";
      n !== t && (t = n, this._ready && this.setBackground(n).catch(() => {
      }));
    }, s = new MutationObserver(() => requestAnimationFrame(r));
    s.observe(document.documentElement, { attributes: !0, attributeFilter: ["class", "style", "data-theme"] }), document.body && s.observe(document.body, { attributes: !0, attributeFilter: ["class", "style", "data-theme"] });
    const i = window.matchMedia?.("(prefers-color-scheme: dark)");
    i?.addEventListener?.("change", r), this.cleanups.push(() => {
      s.disconnect(), i?.removeEventListener?.("change", r);
    });
  }
  post(e, t = []) {
    const r = this.iframe.contentWindow;
    if (r) {
      if (!this.appOrigin) {
        console.error("IfcViewer: cannot resolve the viewer origin from baseUrl; command not sent");
        return;
      }
      r.postMessage(e, this.appOrigin, t);
    }
  }
  emit(e, t) {
    this.listeners.get(e)?.forEach((r) => {
      try {
        r(t);
      } catch (s) {
        console.error("[IfcViewer] listener error:", s);
      }
    });
  }
};
/** Languages the viewer ships with (code + native label). */
d(m, "LANGUAGES", $), /** Just the language codes, for convenience. */
d(m, "SUPPORTED_LANGUAGES", A);
let S = m;
const se = [
  "ready",
  "model-loaded",
  "model-error",
  "model-progress",
  "validation-completed",
  "validation-started",
  "validation-failed",
  "element-selected",
  "pointcloud-picked",
  "map-feature-picked",
  "walk-changed",
  "measurements-changed",
  "tour-started",
  "tour-step",
  "tour-ended",
  "presentation-progress",
  "layer-feature-picked",
  "alert"
];
class ie extends HTMLElement {
  constructor() {
    super(...arguments);
    d(this, "_viewer", null);
  }
  static get observedAttributes() {
    return ["model", "lang", "accent", "background"];
  }
  /** The underlying IfcViewer instance (null before connected). */
  get viewer() {
    return this._viewer;
  }
  connectedCallback() {
    if (this._viewer) return;
    this.style.display || (this.style.display = "block");
    const t = document.createElement("div");
    t.style.cssText = this.hasAttribute("aspect-ratio") ? "width:100%" : "width:100%;height:100%", this.appendChild(t);
    const r = (n) => this.getAttribute(n) ?? void 0, s = (n) => {
      if (!this.hasAttribute(n)) return;
      const c = this.getAttribute(n);
      return c !== "false" && c !== "0" && c !== "no";
    }, i = new S(t, {
      ui: r("ui"),
      panels: r("panels")?.split(",").map((n) => n.trim()).filter(Boolean),
      lang: r("lang"),
      accent: r("accent"),
      validate: s("validate"),
      panel: s("panel"),
      // v1.18: <ifc-viewer ui="embed" tools="measure" toolbar="false" auto-frame="false">
      toolbar: s("toolbar"),
      tools: this.hasAttribute("tools") ? (this.getAttribute("tools") ?? "").split(",").map((n) => n.trim()).filter(Boolean) : void 0,
      autoFrame: s("auto-frame"),
      baseUrl: r("base-url"),
      model: r("model"),
      background: r("background"),
      // `map` alone (or map="1") is the map; a list names the layers.
      map: this.hasAttribute("map") ? (() => {
        const n = (this.getAttribute("map") ?? "").trim();
        if (n === "" || n === "1" || n === "true") return !0;
        if (!(n === "0" || n === "false"))
          return n.split(",").map((c) => c.trim()).filter(Boolean);
      })() : void 0,
      solar: r("solar"),
      moon: s("moon"),
      scans: r("scans")?.split(",").map((n) => n.trim()).filter(Boolean),
      layers: r("layers"),
      scene: r("scene"),
      // Article kit (v1.15): <ifc-viewer ui="article" lazy poster="…" aspect-ratio="16/10">
      view: r("view"),
      fill: r("fill") !== void 0 ? Number(r("fill")) : void 0,
      wheel: r("wheel"),
      lazy: r("lazy") === "visible" ? "visible" : s("lazy"),
      poster: r("poster"),
      posterTitle: r("poster-title"),
      posterText: r("poster-text"),
      launchLabel: r("launch-label"),
      aspectRatio: r("aspect-ratio"),
      turntable: this.hasAttribute("turntable") ? Number(this.getAttribute("turntable")) > 0 ? Number(this.getAttribute("turntable")) : s("turntable") : void 0,
      // Deep links (v1.19): <ifc-viewer rule="RULE_MISSING_TYPE" drawings="plan" site="41.38,2.17">
      rule: r("rule"),
      flood: r("flood"),
      analysis: r("analysis"),
      site: (() => {
        const [n, c] = (r("site") ?? "").split(",").map(Number);
        return Number.isFinite(n) && Number.isFinite(c) && r("site") ? { lat: n, lon: c } : void 0;
      })(),
      explore: s("explore"),
      drawings: r("drawings") === "plan" ? "plan" : s("drawings") || void 0,
      pauseOffscreen: s("pause-offscreen"),
      fullscreenButton: s("fullscreen-button"),
      height: this.hasAttribute("aspect-ratio") ? void 0 : "100%"
    });
    this._viewer = i;
    for (const n of se)
      i.on(n, (c) => this.dispatchEvent(new CustomEvent(`ifcviewer:${n}`, { detail: c, bubbles: !0, composed: !0 })));
  }
  disconnectedCallback() {
    this._viewer?.dispose(), this._viewer = null, this.innerHTML = "";
  }
  attributeChangedCallback(t, r, s) {
    !this._viewer || s == null || (t === "lang" ? this._viewer.setLanguage(s) : t === "model" ? this._viewer.addFromUrl(s) : t === "accent" ? this._viewer.setAccent(s).catch(() => {
    }) : t === "background" && this._viewer.setBackground(s).catch(() => {
    }));
  }
  // ── Convenience proxies to the underlying viewer ──────────────────────────
  add(t, r) {
    return this._viewer.add(t, r);
  }
  addFromUrl(t, r) {
    return this._viewer.addFromUrl(t, r);
  }
  select(t, r) {
    this._viewer?.select(t, r);
  }
  findElements(t) {
    return this._viewer.findElements(t);
  }
  getProductData(t) {
    return this._viewer.getProductData(t);
  }
  isolate(t) {
    this._viewer?.isolate(t);
  }
  activate() {
    this._viewer?.activate();
  }
  frame(t) {
    return this._viewer.frame(t);
  }
  fit() {
    this._viewer?.fit();
  }
  getElement(t, r) {
    return this._viewer.getElement(t, r);
  }
  validate(t, r) {
    return this._viewer.validate(t, r);
  }
  getValidation() {
    return this._viewer.getValidation();
  }
  getValidationStatus() {
    return this._viewer.getValidationStatus();
  }
  toggleFullscreen() {
    return this._viewer.toggleFullscreen();
  }
  setTurntable(t) {
    return this._viewer.setTurntable(t);
  }
  bindSteps(t, r) {
    return this._viewer.bindSteps(t, r);
  }
  getStats() {
    return this._viewer.getStats();
  }
  getIssues(t) {
    return this._viewer.getIssues(t);
  }
  screenshot() {
    return this._viewer.screenshot();
  }
  addFiles(t) {
    return this._viewer.addFiles(t);
  }
  addPointCloud(t, r) {
    return this._viewer.addPointCloud(t, r);
  }
  addPointCloudFromUrl(t, r) {
    return this._viewer.addPointCloudFromUrl(t, r);
  }
  listPointClouds() {
    return this._viewer.listPointClouds();
  }
  removePointCloud(t) {
    return this._viewer.removePointCloud(t);
  }
  clearPointClouds() {
    return this._viewer.clearPointClouds();
  }
  setPointCloudVisible(t, r) {
    return this._viewer.setPointCloudVisible(t, r);
  }
  fitPointCloud(t) {
    return this._viewer.fitPointCloud(t);
  }
  setPointCloudDisplay(t, r) {
    return this._viewer.setPointCloudDisplay(t, r);
  }
  inspectPointCloud(t) {
    return this._viewer.inspectPointCloud(t);
  }
  setBackground(t) {
    return this._viewer.setBackground(t);
  }
  setSolar(t) {
    return this._viewer.setSolar(t);
  }
  setSiteContext(t) {
    return this._viewer.setSiteContext(t);
  }
  openScene(t) {
    return this._viewer.openScene(t);
  }
  exportScene(t) {
    return this._viewer.exportScene(t);
  }
  getLayerPresets() {
    return this._viewer.getLayerPresets();
  }
  addLayer(t) {
    return this._viewer.addLayer(t);
  }
  getLayers() {
    return this._viewer.getLayers();
  }
  setLayerVisible(t, r) {
    return this._viewer.setLayerVisible(t, r);
  }
  frameLayer(t) {
    return this._viewer.frameLayer(t);
  }
  removeLayer(t) {
    return this._viewer.removeLayer(t);
  }
  getTwin() {
    return this._viewer.getTwin();
  }
  setWalkMode(t, r) {
    return this._viewer.setWalkMode(t, r);
  }
  addSection(t) {
    return this._viewer.addSection(t);
  }
  removeSection(t) {
    return this._viewer.removeSection(t);
  }
  setMeasureTool(t) {
    return this._viewer.setMeasureTool(t);
  }
  getMeasurements() {
    return this._viewer.getMeasurements();
  }
  setView(t, r) {
    this._viewer?.setView(t, r);
  }
  startTour(t, r) {
    return this._viewer.startTour(t, r);
  }
  playTour(t, r) {
    return this._viewer.playTour(t, r);
  }
  stopTour() {
    return this._viewer.stopTour();
  }
  createPresentation(t, r) {
    return this._viewer.createPresentation(t, r);
  }
  exportPresentation(t) {
    return this._viewer.exportPresentation(t);
  }
  exportModel(t) {
    return this._viewer.exportModel(t);
  }
  createCover(t) {
    return this._viewer.createCover(t);
  }
  exportCover(t) {
    return this._viewer.exportCover(t);
  }
  getGroups() {
    return this._viewer.getGroups();
  }
  isolateGroup(t) {
    return this._viewer.isolateGroup(t);
  }
  frameGroup(t) {
    return this._viewer.frameGroup(t);
  }
}
class ce extends j {
  constructor(e) {
    super(e, B());
  }
}
function ne(o = "ifc-viewer") {
  typeof customElements < "u" && !customElements.get(o) && customElements.define(o, ie);
}
if (typeof window < "u")
  try {
    ne();
  } catch {
  }
export {
  ce as IfcCloud,
  f as IfcCloudError,
  S as IfcViewer,
  ie as IfcViewerElement,
  $ as LANGUAGES,
  S as default,
  ne as defineIfcViewerElement,
  Z as packScene
};
