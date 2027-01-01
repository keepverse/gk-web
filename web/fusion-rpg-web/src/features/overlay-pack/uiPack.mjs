// Shared declarative UI-pack schema, validator and runtime expression helpers.
// Pure ESM, no dependencies: imported by the Node bridge (validation/loading) and the Vite HUD
// (defensive parse + binding/condition evaluation). See docs/web-overlay-ui-design.md §6.2.
// No JavaScript/eval inside packs: only path bindings, closed condition AST, pure formatters,
// and allowlisted action names.

export const UI_SCHEMA_VERSION = 1;
export const UI_LAYERS = Object.freeze(["hud", "panel", "modal"]);
export const UI_NAMESPACES = Object.freeze(["character", "inventory", "skills", "session", "narrative", "cultivation", "mapLayers"]);
export const UI_ACTION_NAMES = Object.freeze([
  "ui.close",
  "ui.open",
  "ui.emit",
  "encounter.answer",
  "encounter.cancel",
  "onboarding.starter_pack.close",
  "onboarding.starter_pack.retry",
  "onboarding.starter_pack.dismiss",
]);

export const UI_LIMITS = Object.freeze({
  maxScreens: 64,
  maxNodesPerScreen: 400,
  maxDepth: 24,
  maxStringLength: 2000,
  maxArrayLength: 200,
  maxTabs: 8,
  maxConditionDepth: 8,
  maxConditionNodes: 32,
  maxDataNamespaces: 8,
});

const GAP_VALUES = ["none", "xs", "sm", "md", "lg", "xl"];
const ALIGN_VALUES = ["start", "center", "end", "stretch"];
const JUSTIFY_VALUES = ["start", "center", "end", "between"];
const TONE_VALUES = ["default", "muted", "danger", "success", "accent"];
const TEXT_VARIANTS = ["h1", "h2", "h3", "body", "caption", "label"];
const ANCHOR_VALUES = ["top-left", "top-right", "top-center", "bottom-left", "bottom-right", "bottom-center"];
const ID_RE = /^[a-z][a-z0-9._-]{1,63}$/;
const NAMESPACE_RE = /^[a-z][a-z0-9_-]{0,31}$/;
const NAME_RE = /^[a-zA-Z_$][a-zA-Z0-9_$-]*$/;
const WIDTH_RE = /^(min\(\d{2,4}px,\s*\d{1,3}(vw|%)\)|\d{2,4}px|\d{1,3}(vw|%))$/;
const ASSET_RE = /^\/hud\/assets\/[A-Za-z0-9._/-]+$/;
const ICON_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;

export const UI_FORMATTERS = Object.freeze([
  "number",
  "percent",
  "template",
  "date",
  "upper",
  "lower",
  "length",
  "count",
]);

const prop = (spec) => Object.freeze(spec);
const EXPR = prop({ kind: "expr" });
const STR = prop({ kind: "string" });
const BOOL = prop({ kind: "bool" });

// Component descriptors: props schema + whether children/item are allowed.
// `kind: "expr"` accepts literals or `{bind}` / `{format,args}` value expressions.
export const UI_COMPONENTS = Object.freeze({
  panel: { props: { gap: prop({ kind: "enum", values: GAP_VALUES }), padding: prop({ kind: "enum", values: GAP_VALUES }), tone: prop({ kind: "enum", values: ["default", "raised"] }) }, children: true },
  stack: { props: { gap: prop({ kind: "enum", values: GAP_VALUES }), padding: prop({ kind: "enum", values: GAP_VALUES }), align: prop({ kind: "enum", values: ALIGN_VALUES }) }, children: true },
  row: { props: { gap: prop({ kind: "enum", values: GAP_VALUES }), padding: prop({ kind: "enum", values: GAP_VALUES }), align: prop({ kind: "enum", values: ALIGN_VALUES }), justify: prop({ kind: "enum", values: JUSTIFY_VALUES }) }, children: true },
  grid: { props: { gap: prop({ kind: "enum", values: GAP_VALUES }), columns: prop({ kind: "int", min: 1, max: 12 }) }, children: true },
  scroll: { props: { gap: prop({ kind: "enum", values: GAP_VALUES }), padding: prop({ kind: "enum", values: GAP_VALUES }) }, children: true },
  spacer: { props: { size: prop({ kind: "enum", values: ["xs", "sm", "md", "lg"] }) }, children: false },
  divider: { props: {}, children: false },
  text: { props: { text: prop({ kind: "expr", required: true }), variant: prop({ kind: "enum", values: TEXT_VARIANTS }), tone: prop({ kind: "enum", values: TONE_VALUES }) }, children: false },
  badge: { props: { text: prop({ kind: "expr", required: true }), icon: prop({ kind: "icon" }), tone: prop({ kind: "enum", values: TONE_VALUES }) }, children: false },
  icon: { props: { name: prop({ kind: "icon", required: true }), size: prop({ kind: "enum", values: ["sm", "md", "lg"] }) }, children: false },
  image: { props: { src: prop({ kind: "asset", required: true }), alt: prop({ kind: "expr" }), fit: prop({ kind: "enum", values: ["cover", "contain"] }) }, children: false },
  card: { props: { title: prop({ kind: "expr" }), body: prop({ kind: "expr" }), tone: prop({ kind: "enum", values: TONE_VALUES }) }, children: false },
  portrait: { props: { src: prop({ kind: "asset" }), size: prop({ kind: "enum", values: ["sm", "md", "lg"] }) }, children: false },
  "stat-bar": { props: { label: prop({ kind: "expr", required: true }), value: prop({ kind: "expr", required: true }), max: prop({ kind: "expr", required: true }), tone: prop({ kind: "enum", values: ["default", "hp", "xp", "mp"] }), compact: prop({ kind: "bool" }) }, children: false },
  "stat-list": { props: { items: prop({ kind: "expr", required: true }), empty: prop({ kind: "expr" }) }, children: false },
  button: { props: { label: prop({ kind: "expr", required: true }), variant: prop({ kind: "enum", values: ["primary", "secondary", "ghost", "danger"] }), action: prop({ kind: "action", required: true }), disabledWhen: prop({ kind: "condition" }), icon: prop({ kind: "icon" }) }, children: false },
  list: { props: { items: prop({ kind: "expr", required: true }), empty: prop({ kind: "expr" }) }, children: false, item: "required" },
  "hud-bar": { props: { anchor: prop({ kind: "enum", values: ANCHOR_VALUES }) }, children: true },
  "toast-area": { props: { anchor: prop({ kind: "enum", values: ANCHOR_VALUES }) }, children: false },
  tabs: { props: { tabs: prop({ kind: "tabs", required: true }) }, children: false, skipPropCheck: ["tabs"] },
  dialog: { props: {
    title: prop({ kind: "expr" }),
    body: prop({ kind: "expr" }),
    speaker: prop({ kind: "expr" }),
    portrait: prop({ kind: "asset" }),
    options: prop({ kind: "expr" }),
    onChoose: prop({ kind: "action" }),
    onContinue: prop({ kind: "action" }),
    onDismiss: prop({ kind: "action" }),
    dismissible: prop({ kind: "bool" }),
  }, children: false },
  "inventory-grid": { props: { items: prop({ kind: "expr", required: true }), capacity: prop({ kind: "expr" }), columns: prop({ kind: "int", min: 1, max: 12 }), rows: prop({ kind: "int", min: 1, max: 12 }), iconBase: prop({ kind: "assetBase" }), onSelect: prop({ kind: "action" }), onActivate: prop({ kind: "action" }), activateLabel: prop({ kind: "expr" }) }, children: false },
  "skill-tree": { props: { nodes: prop({ kind: "expr", required: true }), columns: prop({ kind: "int", min: 1, max: 8 }), tiers: prop({ kind: "stringArray", max: 8 }), onSelect: prop({ kind: "action" }), action: prop({ kind: "action" }) }, children: false },
  "cultivation-panel": { props: { characterId: prop({ kind: "expr", required: true }), cultivation: prop({ kind: "expr", required: true }) }, children: false },
  "adventure-map": { props: { layers: prop({ kind: "expr", required: true }) }, children: false },
});

const CONDITION_OPS = ["all", "any", "not", "eq", "ne", "gt", "gte", "lt", "lte", "in", "contains", "exists"];
const COMPARISON_OPS = ["eq", "ne", "gt", "gte", "lt", "lte", "in", "contains"];

function isObj(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

export function isValueExpr(v) {
  if (!isObj(v)) return false;
  const keys = Object.keys(v);
  if (keys.length === 1 && keys[0] === "bind") return typeof v.bind === "string";
  if (keys.includes("format")) return keys.every((k) => k === "format" || k === "args");
  return false;
}

export function isCondition(v) {
  if (!isObj(v)) return false;
  const keys = Object.keys(v);
  return keys.length === 1 && CONDITION_OPS.includes(keys[0]);
}

export function isValidPath(path) {
  if (typeof path !== "string" || path.length === 0 || path.length > 200) return false;
  return path.split(".").every((seg) => seg === "$event" || NAMESPACE_RE.test(seg) || /^\d+$/.test(seg) || NAME_RE.test(seg));
}

// ---------------------------------------------------------------------------
// Runtime evaluation (used by the HUD; shared so tests match actual behaviour)
// ---------------------------------------------------------------------------

export function resolvePath(path, scope) {
  if (typeof path !== "string") return undefined;
  let current = scope;
  for (const segment of path.split(".")) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== "object") return undefined;
    current = current[segment];
  }
  return current;
}

function applyFormatter(format, args) {
  switch (format) {
    case "number": {
      const n = Number(args[0]);
      return Number.isFinite(n) ? n.toLocaleString("en-US") : "";
    }
    case "percent": {
      const value = Number(args[0]);
      const max = Number(args[1]);
      if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return "0%";
      return `${Math.round(Math.max(0, Math.min(1, value / max)) * 100)}%`;
    }
    case "template": {
      const template = typeof args[0] === "string" ? args[0] : "";
      return template.replace(/\{(\d+)\}/g, (match, index) => {
        const value = args[Number(index) + 1];
        return value === undefined || value === null ? "" : String(value);
      });
    }
    case "date": {
      const date = new Date(args[0]);
      return Number.isNaN(date.getTime()) ? String(args[0] ?? "") : date.toLocaleDateString("en-US");
    }
    case "upper":
      return args[0] === undefined || args[0] === null ? "" : String(args[0]).toUpperCase();
    case "lower":
      return args[0] === undefined || args[0] === null ? "" : String(args[0]).toLowerCase();
    case "length":
    case "count": {
      const v = args[0];
      if (Array.isArray(v) || typeof v === "string") return v.length;
      if (isObj(v)) return Object.keys(v).length;
      return 0;
    }
    default:
      return "";
  }
}

export function evalExpr(value, scope) {
  if (!isObj(value)) return value;
  if (typeof value.bind === "string" && Object.keys(value).length === 1) {
    return resolvePath(value.bind, scope);
  }
  if (typeof value.format === "string") {
    const args = Array.isArray(value.args) ? value.args.map((arg) => evalExpr(arg, scope)) : [];
    return applyFormatter(value.format, args);
  }
  return value;
}

export function evalCondition(cond, scope) {
  if (!isObj(cond)) return true;
  const [op] = Object.keys(cond);
  const arg = cond[op];
  switch (op) {
    case "all":
      return Array.isArray(arg) && arg.every((c) => evalCondition(c, scope));
    case "any":
      return Array.isArray(arg) && arg.some((c) => evalCondition(c, scope));
    case "not":
      return !evalCondition(arg, scope);
    case "exists": {
      const v = evalExpr(arg, scope);
      return v !== undefined && v !== null && v !== "";
    }
    case "eq":
      return evalExpr(arg[0], scope) === evalExpr(arg[1], scope);
    case "ne":
      return evalExpr(arg[0], scope) !== evalExpr(arg[1], scope);
    case "gt":
      return Number(evalExpr(arg[0], scope)) > Number(evalExpr(arg[1], scope));
    case "gte":
      return Number(evalExpr(arg[0], scope)) >= Number(evalExpr(arg[1], scope));
    case "lt":
      return Number(evalExpr(arg[0], scope)) < Number(evalExpr(arg[1], scope));
    case "lte":
      return Number(evalExpr(arg[0], scope)) <= Number(evalExpr(arg[1], scope));
    case "in": {
      const needle = evalExpr(arg[0], scope);
      const haystack = evalExpr(arg[1], scope);
      return Array.isArray(haystack) ? haystack.includes(needle) : typeof haystack === "string" && typeof needle === "string" && haystack.includes(needle);
    }
    case "contains": {
      const haystack = evalExpr(arg[0], scope);
      const needle = evalExpr(arg[1], scope);
      if (Array.isArray(haystack)) return haystack.includes(needle);
      if (typeof haystack === "string") return haystack.includes(String(needle ?? ""));
      return false;
    }
    default:
      return false;
  }
}

export function evalActionArgs(action, scope) {
  const args = isObj(action?.args) ? action.args : {};
  const out = {};
  for (const [key, value] of Object.entries(args)) out[key] = evalExpr(value, scope);
  return out;
}

// ---------------------------------------------------------------------------
// Static validation
// ---------------------------------------------------------------------------

function error(list, file, screenId, nodePath, field, message) {
  list.push({ file: file ?? null, screenId: screenId ?? null, nodePath: nodePath ?? null, field, message });
}

function validateExpr(value, ctx, nodePath, field, depth = 0) {
  if (depth > 12) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "value expression too deep");
    return;
  }
  if (typeof value === "string") {
    if (value.length > UI_LIMITS.maxStringLength) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `string longer than ${UI_LIMITS.maxStringLength}`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > UI_LIMITS.maxArrayLength) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `array longer than ${UI_LIMITS.maxArrayLength}`);
    value.forEach((item, i) => validateExpr(item, ctx, nodePath, `${field}[${i}]`, depth + 1));
    return;
  }
  if (!isObj(value)) return;
  const keys = Object.keys(value);
  if (keys.includes("bind") || keys.includes("format")) {
    if (keys.includes("bind")) {
      if (keys.length !== 1) {
        error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "bind expression must not have other keys");
        return;
      }
      if (!isValidPath(value.bind)) error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.bind`, `invalid binding path "${String(value.bind)}"`);
      return;
    }
    if (!UI_FORMATTERS.includes(value.format)) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.format`, `unknown formatter "${String(value.format)}"`);
      return;
    }
    for (const k of keys) {
      if (k !== "format" && k !== "args") error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `unexpected key "${k}" in formatter expression`);
    }
    if (value.args !== undefined && !Array.isArray(value.args)) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.args`, "formatter args must be an array");
      return;
    }
    if (value.format === "template" && typeof value.args?.[0] !== "string") {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.args`, "template formatter needs a string template as args[0]");
    }
    (value.args ?? []).forEach((arg, i) => validateExpr(arg, ctx, nodePath, `${field}.args[${i}]`, depth + 1));
    return;
  }
  for (const [k, v] of Object.entries(value)) validateExpr(v, ctx, nodePath, `${field}.${k}`, depth + 1);
}

function validateCondition(cond, ctx, nodePath, field, depth, counter) {
  if (depth > UI_LIMITS.maxConditionDepth) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `condition deeper than ${UI_LIMITS.maxConditionDepth}`);
    return;
  }
  counter.nodes += 1;
  if (counter.nodes > UI_LIMITS.maxConditionNodes) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `condition exceeds ${UI_LIMITS.maxConditionNodes} nodes`);
    return;
  }
  if (!isObj(cond)) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "condition must be an object");
    return;
  }
  const keys = Object.keys(cond);
  if (keys.length !== 1 || !CONDITION_OPS.includes(keys[0])) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `condition must have exactly one operator of ${CONDITION_OPS.join("|")}`);
    return;
  }
  const op = keys[0];
  const arg = cond[op];
  if (op === "all" || op === "any") {
    if (!Array.isArray(arg) || arg.length < 1 || arg.length > 16) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.${op}`, `${op} needs 1..16 conditions`);
      return;
    }
    arg.forEach((c, i) => validateCondition(c, ctx, nodePath, `${field}.${op}[${i}]`, depth + 1, counter));
    return;
  }
  if (op === "not") {
    validateCondition(arg, ctx, nodePath, `${field}.not`, depth + 1, counter);
    return;
  }
  if (op === "exists") {
    validateExpr(arg, ctx, nodePath, `${field}.exists`);
    return;
  }
  if (COMPARISON_OPS.includes(op)) {
    if (!Array.isArray(arg) || arg.length !== 2) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.${op}`, `${op} needs exactly 2 operands`);
      return;
    }
    arg.forEach((operand, i) => validateExpr(operand, ctx, nodePath, `${field}.${op}[${i}]`));
  }
}

function validateAction(action, ctx, nodePath, field) {
  if (!isObj(action)) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "action must be an object {name,args?}");
    return;
  }
  const allowed = new Set(["name", "args"]);
  for (const k of Object.keys(action)) {
    if (!allowed.has(k)) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `unexpected action key "${k}"`);
  }
  if (typeof action.name !== "string" || !UI_ACTION_NAMES.includes(action.name)) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.name`, `action name must be one of ${UI_ACTION_NAMES.join("|")}`);
  }
  if (action.args !== undefined) {
    if (!isObj(action.args)) error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.args`, "action args must be an object");
    else {
      const bytes = JSON.stringify(action.args).length;
      if (bytes > 2048) error(ctx.errors, ctx.file, ctx.screenId, nodePath, `${field}.args`, "action args larger than 2048 bytes");
      validateExpr(action.args, ctx, nodePath, `${field}.args`);
    }
  }
}

function validatePropValue(spec, value, ctx, nodePath, field) {
  switch (spec.kind) {
    case "expr":
      validateExpr(value, ctx, nodePath, field);
      return;
    case "condition":
      validateCondition(value, ctx, nodePath, field, 0, { nodes: 0 });
      return;
    case "action":
      validateAction(value, ctx, nodePath, field);
      return;
    case "enum":
      if (!spec.values.includes(value)) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `must be one of ${spec.values.join("|")}`);
      return;
    case "int":
      if (!Number.isInteger(value) || (spec.min !== undefined && value < spec.min) || (spec.max !== undefined && value > spec.max)) {
        error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, `must be an integer in [${spec.min ?? "-"}, ${spec.max ?? "-"}]`);
      }
      return;
    case "bool":
      if (typeof value !== "boolean") error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "must be a boolean");
      return;
    case "string":
      if (typeof value !== "string" || value.length > UI_LIMITS.maxStringLength) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "must be a string");
      return;
    case "icon":
      if (typeof value !== "string" || !ICON_RE.test(value)) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "must be an icon key [a-z0-9-]");
      return;
    case "asset":
      if (isValueExpr(value)) return validateExpr(value, ctx, nodePath, field);
      if (typeof value !== "string" || !ASSET_RE.test(value) || value.includes("..")) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "must be an asset path /hud/assets/... or a binding");
      return;
    case "assetBase":
      if (isValueExpr(value)) return validateExpr(value, ctx, nodePath, field);
      if (typeof value !== "string" || (!ASSET_RE.test(value + "x") && !ASSET_RE.test(value)) || value.includes("..")) error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "must be an asset base path /hud/assets/...");
      return;
    case "stringArray":
      if (!Array.isArray(value) || value.length > (spec.max ?? 16) || value.some((v) => typeof v !== "string" || v.length > 80)) {
        error(ctx.errors, ctx.file, ctx.screenId, nodePath, field, "must be an array of short strings");
      }
      return;
    default:
      return;
  }
}

function validateNode(node, ctx, nodePath, depth) {
  if (depth > UI_LIMITS.maxDepth) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "type", `component tree deeper than ${UI_LIMITS.maxDepth}`);
    return;
  }
  ctx.nodes += 1;
  if (ctx.nodes > UI_LIMITS.maxNodesPerScreen) {
    if (!ctx.nodeLimitReported) {
      ctx.nodeLimitReported = true;
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, "type", `screen has more than ${UI_LIMITS.maxNodesPerScreen} component nodes`);
    }
    return;
  }
  if (!isObj(node)) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "type", "component node must be an object");
    return;
  }
  const allowedKeys = new Set(["type", "id", "props", "children", "item", "visibleWhen"]);
  for (const k of Object.keys(node)) {
    if (!allowedKeys.has(k)) error(ctx.errors, ctx.file, ctx.screenId, nodePath, k, `unexpected component key "${k}"`);
  }
  const type = node.type;
  const desc = typeof type === "string" ? UI_COMPONENTS[type] : null;
  if (!desc) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "type", `unknown component type "${String(type)}"`);
    return;
  }
  if (node.id !== undefined && (typeof node.id !== "string" || !/^[a-zA-Z0-9._-]{1,64}$/.test(node.id))) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "id", "component id must match [a-zA-Z0-9._-]{1,64}");
  }
  if (node.visibleWhen !== undefined) {
    validateCondition(node.visibleWhen, ctx, nodePath, "visibleWhen", 0, { nodes: 0 });
  }
  const props = node.props ?? {};
  if (!isObj(props)) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "props", "props must be an object");
    return;
  }
  const skip = new Set(desc.skipPropCheck ?? []);
  for (const [key, value] of Object.entries(props)) {
    if (skip.has(key)) continue;
    const spec = desc.props[key];
    if (!spec) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `props.${key}`, `unknown prop "${key}" for component "${type}"`);
      continue;
    }
    validatePropValue(spec, value, ctx, nodePath, `props.${key}`);
  }
  for (const [key, spec] of Object.entries(desc.props)) {
    if (spec.required && props[key] === undefined) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, `props.${key}`, `missing required prop "${key}" for component "${type}"`);
    }
  }
  if (type === "tabs") {
    const tabs = props.tabs;
    if (!Array.isArray(tabs) || tabs.length < 1 || tabs.length > UI_LIMITS.maxTabs) {
      error(ctx.errors, ctx.file, ctx.screenId, nodePath, "props.tabs", `tabs must be an array of 1..${UI_LIMITS.maxTabs} tabs`);
    } else {
      const seen = new Set();
      tabs.forEach((tab, i) => {
        const tabPath = `${nodePath}.props.tabs[${i}]`;
        if (!isObj(tab)) {
          error(ctx.errors, ctx.file, ctx.screenId, tabPath, "tabs", "tab must be an object {id,label,children}");
          return;
        }
        for (const k of Object.keys(tab)) {
          if (!["id", "label", "children"].includes(k)) error(ctx.errors, ctx.file, ctx.screenId, tabPath, k, `unexpected tab key "${k}"`);
        }
        if (typeof tab.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(tab.id)) error(ctx.errors, ctx.file, ctx.screenId, tabPath, "id", "tab id must match [a-z][a-z0-9_-]{0,31}");
        else if (seen.has(tab.id)) error(ctx.errors, ctx.file, ctx.screenId, tabPath, "id", `duplicate tab id "${tab.id}"`);
        else seen.add(tab.id);
        if (typeof tab.label !== "string" || !tab.label || tab.label.length > 80) error(ctx.errors, ctx.file, ctx.screenId, tabPath, "label", "tab label must be a non-empty string");
        if (!Array.isArray(tab.children) || tab.children.length === 0) error(ctx.errors, ctx.file, ctx.screenId, tabPath, "children", "tab needs a non-empty children array");
        else tab.children.forEach((child, j) => validateNode(child, ctx, `${tabPath}.children[${j}]`, depth + 1));
      });
    }
  }
  if (Array.isArray(node.children)) {
    if (!desc.children) error(ctx.errors, ctx.file, ctx.screenId, nodePath, "children", `component "${type}" does not accept children`);
    node.children.forEach((child, i) => validateNode(child, ctx, `${nodePath}.children[${i}]`, depth + 1));
  } else if (node.children !== undefined) {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "children", "children must be an array");
  } else if (desc.children && type !== "hud-bar") {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "children", `component "${type}" needs a children array`);
  }
  if (node.item !== undefined) {
    if (desc.item !== "required") error(ctx.errors, ctx.file, ctx.screenId, nodePath, "item", `component "${type}" does not accept an item template`);
    validateNode(node.item, ctx, `${nodePath}.item`, depth + 1);
  } else if (desc.item === "required") {
    error(ctx.errors, ctx.file, ctx.screenId, nodePath, "item", `component "${type}" needs an item template`);
  }
}

export function validateScreen(screen, { file = null } = {}) {
  const errors = [];
  if (!isObj(screen)) return { ok: false, errors: [{ file, screenId: null, nodePath: null, field: "screen", message: "screen must be an object" }] };
  const id = typeof screen.id === "string" ? screen.id : null;
  const ctx = { errors, file, screenId: id, nodes: 0, nodeLimitReported: false };
  const allowed = new Set(["schemaVersion", "id", "title", "layer", "pause", "frame", "escapeAction", "data", "root"]);
  for (const k of Object.keys(screen)) {
    if (!allowed.has(k)) error(errors, file, id, "screen", k, `unexpected screen key "${k}"`);
  }
  if (screen.schemaVersion !== UI_SCHEMA_VERSION) error(errors, file, id, "screen", "schemaVersion", `must be ${UI_SCHEMA_VERSION}`);
  if (typeof screen.id !== "string" || !ID_RE.test(screen.id)) error(errors, file, id, "screen", "id", "must match [a-z][a-z0-9._-]{1,63}");
  if (screen.title !== undefined && (typeof screen.title !== "string" || !screen.title || screen.title.length > 120)) {
    error(errors, file, id, "screen", "title", "must be a non-empty string up to 120 chars");
  }
  if (!UI_LAYERS.includes(screen.layer)) error(errors, file, id, "screen", "layer", `must be one of ${UI_LAYERS.join("|")}`);
  if (screen.pause !== undefined && typeof screen.pause !== "boolean") error(errors, file, id, "screen", "pause", "must be a boolean");
  if (screen.layer === "modal" && screen.pause === false) error(errors, file, id, "screen", "pause", "modal screens must pause VCMI");
  if (screen.layer === "hud" && screen.pause === true) error(errors, file, id, "screen", "pause", "hud screens must not pause VCMI");
  if (screen.escapeAction !== undefined) validateAction(screen.escapeAction, ctx, "screen", "escapeAction");
  if (screen.data !== undefined) {
    if (!Array.isArray(screen.data) || screen.data.length > UI_LIMITS.maxDataNamespaces) {
      error(errors, file, id, "screen", "data", `data must be an array of up to ${UI_LIMITS.maxDataNamespaces} namespaces`);
    } else {
      const seen = new Set();
      for (const ns of screen.data) {
        if (typeof ns !== "string" || !UI_NAMESPACES.includes(ns)) error(errors, file, id, "screen", "data", `unknown data namespace "${String(ns)}"`);
        else if (seen.has(ns)) error(errors, file, id, "screen", "data", `duplicate data namespace "${ns}"`);
        else seen.add(ns);
      }
    }
  }
  if (screen.frame !== undefined) {
    if (!isObj(screen.frame)) error(errors, file, id, "screen", "frame", "frame must be an object");
    else {
      const f = screen.frame;
      const allowedFrame = screen.layer === "modal" ? ["size", "width"] : ["side", "width"];
      for (const k of Object.keys(f)) {
        if (!allowedFrame.includes(k)) error(errors, file, id, "screen", `frame.${k}`, `unexpected frame key "${k}"`);
      }
      if (screen.layer === "modal" && f.size !== undefined && !["center", "bottom"].includes(f.size)) {
        error(errors, file, id, "screen", "frame.size", "must be center|bottom");
      }
      if (screen.layer === "panel" && f.side !== undefined && !["right", "left", "full", "center"].includes(f.side)) {
        error(errors, file, id, "screen", "frame.side", "must be right|left|full|center");
      }
      if (screen.layer === "hud" && Object.keys(f).length > 0) error(errors, file, id, "screen", "frame", "hud screens do not use frame");
      if (f.width !== undefined && (typeof f.width !== "string" || !WIDTH_RE.test(f.width))) {
        error(errors, file, id, "screen", "frame.width", "width must look like 420px, 90vw or min(420px, 92vw)");
      }
    }
  }
  if (screen.root === undefined) {
    error(errors, file, id, "screen", "root", "root component is required");
  } else {
    validateNode(screen.root, ctx, "root", 1);
  }
  return { ok: errors.length === 0, errors };
}

export function validateManifest(manifest, { file = "manifest.json" } = {}) {
  const errors = [];
  if (!isObj(manifest)) return { ok: false, errors: [{ file, screenId: null, nodePath: null, field: "manifest", message: "manifest must be an object" }] };
  const allowed = new Set(["schemaVersion", "packId", "version", "theme", "screens"]);
  for (const k of Object.keys(manifest)) {
    if (!allowed.has(k)) error(errors, file, null, "manifest", k, `unexpected manifest key "${k}"`);
  }
  if (manifest.schemaVersion !== UI_SCHEMA_VERSION) error(errors, file, null, "manifest", "schemaVersion", `must be ${UI_SCHEMA_VERSION}`);
  if (typeof manifest.packId !== "string" || !ID_RE.test(manifest.packId)) error(errors, file, null, "manifest", "packId", "must match [a-z][a-z0-9._-]{1,63}");
  if (typeof manifest.version !== "string" || !/^[a-z0-9][a-z0-9._-]{0,15}$/.test(manifest.version)) error(errors, file, null, "manifest", "version", "must match [a-z0-9][a-z0-9._-]{0,15}");
  if (manifest.theme !== undefined && (typeof manifest.theme !== "string" || manifest.theme.includes("..") || !manifest.theme.endsWith(".json"))) {
    error(errors, file, null, "manifest", "theme", "theme must be a relative .json filename");
  }
  if (!Array.isArray(manifest.screens) || manifest.screens.length === 0 || manifest.screens.length > UI_LIMITS.maxScreens) {
    error(errors, file, null, "manifest", "screens", `screens must be an array of 1..${UI_LIMITS.maxScreens} entries`);
  } else {
    const seen = new Set();
    manifest.screens.forEach((entry, i) => {
      const field = `screens[${i}]`;
      if (!isObj(entry)) {
        error(errors, file, null, "manifest", field, "screen entry must be {id,file}");
        return;
      }
      for (const k of Object.keys(entry)) {
        if (!["id", "file"].includes(k)) error(errors, file, null, "manifest", `${field}.${k}`, `unexpected key "${k}"`);
      }
      if (typeof entry.id !== "string" || !ID_RE.test(entry.id)) error(errors, file, null, "manifest", `${field}.id`, "invalid screen id");
      else if (seen.has(entry.id)) error(errors, file, null, "manifest", `${field}.id`, `duplicate screen id "${entry.id}"`);
      else seen.add(entry.id);
      if (typeof entry.file !== "string" || !/^screens\/[a-z0-9._/-]+\.json$/.test(entry.file) || entry.file.includes("..")) {
        error(errors, file, null, "manifest", `${field}.file`, "file must be screens/<name>.json");
      }
    });
  }
  return { ok: errors.length === 0, errors };
}

export function validateTheme(theme, { file = "theme.json" } = {}) {
  const errors = [];
  if (!isObj(theme)) return { ok: false, errors: [{ file, screenId: null, nodePath: null, field: "theme", message: "theme must be an object" }] };
  for (const [key, value] of Object.entries(theme)) {
    if (!/^[a-zA-Z0-9_-]{1,48}$/.test(key)) errors.push({ file, screenId: null, nodePath: null, field: `theme.${key}`, message: "invalid token name" });
    else if (typeof value !== "string" || value.length > 120 || /[;{}<>]|url\s*\(/i.test(value)) {
      errors.push({ file, screenId: null, nodePath: null, field: `theme.${key}`, message: "token value must be a short CSS value without ; { } < > or url()" });
    }
  }
  return { ok: errors.length === 0, errors };
}

export function uiPackVersion(pack) {
  return `${pack.packId}@${pack.version}`;
}
