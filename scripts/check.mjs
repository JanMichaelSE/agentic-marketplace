#!/usr/bin/env node
// Checks the marketplace rules an agent or reviewer would otherwise have to
// remember. Run from anywhere:
//   node scripts/check.mjs                  # structure, metadata, links
//   node scripts/check.mjs --base origin/main   # also require version bumps
// Dependency-free so CI and local runs need only Node.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pluginsDir = join(root, "plugins");
const failures = [];
const fail = (where, message) => failures.push(`${relative(root, where) || "."}: ${message}`);

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const plugins = readdirSync(pluginsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

// --- Skills: frontmatter and Codex metadata ---------------------------------

function frontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (field) fields[field[1]] = field[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return fields;
}

for (const plugin of plugins) {
  const skillsDir = join(pluginsDir, plugin, "skills");
  if (!existsSync(skillsDir)) continue;
  for (const skill of readdirSync(skillsDir)) {
    const skillDir = join(skillsDir, skill);
    if (!statSync(skillDir).isDirectory()) continue;
    const skillFile = join(skillDir, "SKILL.md");
    if (!existsSync(skillFile)) {
      fail(skillDir, "missing SKILL.md");
      continue;
    }
    const fields = frontmatter(readFileSync(skillFile, "utf8"));
    if (!fields) {
      fail(skillFile, "no frontmatter block");
      continue;
    }
    if (fields.name !== skill) fail(skillFile, `name \`${fields.name ?? ""}\` must match folder \`${skill}\``);
    if (!fields.description) fail(skillFile, "missing `description`");

    const yamlFile = join(skillDir, "agents", "openai.yaml");
    if (!existsSync(yamlFile)) {
      fail(skillDir, "missing agents/openai.yaml");
      continue;
    }
    const yaml = readFileSync(yamlFile, "utf8");
    const userOnly = fields["disable-model-invocation"] === "true";
    const implicitOff = /allow_implicit_invocation:\s*false/.test(yaml);
    if (userOnly !== implicitOff) {
      fail(
        yamlFile,
        userOnly
          ? "SKILL.md sets `disable-model-invocation: true`, so set `policy.allow_implicit_invocation: false`"
          : "`allow_implicit_invocation: false` needs `disable-model-invocation: true` in SKILL.md",
      );
    }
    for (const key of ["display_name", "short_description"]) {
      if (!new RegExp(`^\\s+${key}:\\s*\\S`, "m").test(yaml)) fail(yamlFile, `missing \`interface.${key}\``);
    }
  }
}

// --- Plugins: manifests and versions ----------------------------------------

for (const manifest of [".claude-plugin/marketplace.json", ".agents/plugins/marketplace.json"]) {
  const path = join(root, manifest);
  const listed = readJson(path).plugins.map((plugin) => plugin.name).sort();
  const missing = plugins.filter((name) => !listed.includes(name));
  const extra = listed.filter((name) => !plugins.includes(name));
  if (missing.length) fail(path, `missing plugins: ${missing.join(", ")}`);
  if (extra.length) fail(path, `lists plugins with no folder: ${extra.join(", ")}`);
}

const versionOf = (plugin) => {
  const claude = join(pluginsDir, plugin, ".claude-plugin", "plugin.json");
  const codex = join(pluginsDir, plugin, ".codex-plugin", "plugin.json");
  for (const path of [claude, codex]) if (!existsSync(path)) fail(path, "missing plugin.json");
  if (!existsSync(claude) || !existsSync(codex)) return null;
  const [a, b] = [readJson(claude).version, readJson(codex).version];
  if (a !== b) fail(join(pluginsDir, plugin), `Claude version ${a} and Codex version ${b} differ`);
  return a;
};
const versions = Object.fromEntries(plugins.map((plugin) => [plugin, versionOf(plugin)]));

// --- Links: relative Markdown links resolve; skill files stay in their plugin
// Plugin READMEs are read on GitHub, so they may link across plugins. Skill
// files are read from the install cache, where each plugin sits in its own
// versioned folder and a cross-plugin path never resolves.

for (const plugin of plugins) {
  const pluginRoot = join(pluginsDir, plugin);
  const skillsRoot = join(pluginRoot, "skills");
  for (const file of walk(pluginRoot)) {
    if (!file.endsWith(".md")) continue;
    const inSkill = file.startsWith(skillsRoot + sep);
    const text = readFileSync(file, "utf8")
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`\n]*`/g, "");
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^([a-z]+:|#|\/)/i.test(target)) continue;
      const path = resolve(dirname(file), decodeURI(target.split("#")[0]));
      if (inSkill && path !== pluginRoot && !path.startsWith(pluginRoot + sep)) {
        fail(file, `link \`${target}\` leaves the ${plugin} plugin; installed plugins live in separate folders, so name the skill instead`);
      } else if (!existsSync(path)) {
        fail(file, `link \`${target}\` points at a missing file`);
      }
    }
  }
}

// --- Version bumps against a base ref ----------------------------------------

const baseIndex = process.argv.indexOf("--base");
const base = baseIndex === -1 ? null : process.argv[baseIndex + 1];
if (baseIndex !== -1 && !base) fail(root, "--base needs a git ref");

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(/[.-]/).slice(0, 3).map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

if (base) {
  const mergeBase = git("merge-base", base, "HEAD");
  for (const plugin of plugins) {
    const changed = git("diff", "--name-only", mergeBase, "--", `plugins/${plugin}`);
    if (!changed || !versions[plugin]) continue;
    let before;
    try {
      before = JSON.parse(git("show", `${mergeBase}:plugins/${plugin}/.claude-plugin/plugin.json`)).version;
    } catch {
      continue; // New plugin: nothing to bump from.
    }
    if (!newer(versions[plugin], before)) {
      fail(
        join(pluginsDir, plugin),
        `files changed since ${base} but version is still ${versions[plugin]}; bump both plugin.json files`,
      );
    }
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  console.error(`\n${failures.length} marketplace check failure(s).`);
  process.exit(1);
}
console.log(`Marketplace checks passed${base ? ` (version bumps checked against ${base})` : ""}.`);
