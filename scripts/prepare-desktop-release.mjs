import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const source = resolve(process.env.SOURCE_PATH ?? "source");
const publicRepository = process.env.PUBLIC_REPOSITORY ?? "";
const output = process.env.GITHUB_OUTPUT;
const { changelogNotes } = await import(
  pathToFileURL(resolve(source, "scripts/release/changelog-notes.mjs")).href
);

function run(command, args, cwd = source) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || `${command} failed`);
  }
  return result.stdout.trim();
}

function parseVersion(version) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  if (!match) throw new Error(`Invalid stable version: ${version}`);
  return match.slice(1).map(Number);
}

function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

if (publicRepository !== "GianniBoss/cora-code-releases") {
  throw new Error("This workflow must run in GianniBoss/cora-code-releases");
}
if (!process.env.GH_TOKEN) throw new Error("The public release token is missing");

// A Windows-only release is deliberately non-latest. Its published version
// still reserves a tag, so the next full release must not reuse it.
const publishedVersions = run(
  "gh",
  [
    "api",
    `repos/${publicRepository}/releases?per_page=100`,
    "--paginate",
    "--jq",
    '.[] | select(.draft == false and .prerelease == false) | .tag_name',
  ],
  process.cwd(),
)
  .split(/\r?\n/)
  .map((tag) => tag.replace(/^v/, ""))
  .filter((version) => /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version));
if (!publishedVersions.length) throw new Error("No published stable desktop version found");
const latestVersion = publishedVersions.reduce((highest, version) =>
  compareVersions(version, highest) > 0 ? version : highest,
);

const manifestPath = resolve(source, "package.json");
const currentVersion = JSON.parse(readFileSync(manifestPath, "utf8")).version;
parseVersion(currentVersion);
const desktopVersion = JSON.parse(
  readFileSync(resolve(source, "apps/desktop/package.json"), "utf8"),
).version;
const configVersion = JSON.parse(
  readFileSync(resolve(source, "packages/config/package.json"), "utf8"),
).version;
const pluginVersion = JSON.parse(
  readFileSync(resolve(source, "packages/plugin-sdk/package.json"), "utf8"),
).version;
const chart = readFileSync(resolve(source, "charts/cora/Chart.yaml"), "utf8");
const chartField = (name) =>
  chart.match(new RegExp(`^${name}:\\s*[\"']?([^\\s\"']+)[\"']?\\s*$`, "m"))?.[1];
const versions = [
  desktopVersion,
  configVersion,
  pluginVersion,
  chartField("version"),
  chartField("appVersion"),
];
if (
  versions.some((value) => value !== currentVersion)
) {
  throw new Error("Package and Helm versions must match before release");
}
const version =
  compareVersions(currentVersion, latestVersion) > 0
    ? currentVersion
    : (() => {
        const [major, minor, patch] = parseVersion(latestVersion);
        return `${major}.${minor}.${patch + 1}`;
      })();

const changelogPath = resolve(source, "CHANGELOG.md");
let changelog = readFileSync(changelogPath, "utf8");
if (version !== currentVersion) {
  const unreleased = /^## Unreleased\s*$/m;
  if (!unreleased.test(changelog)) {
    throw new Error(
      `Add a top-level "## Unreleased" section to CHANGELOG.md before preparing ${version}.`,
    );
  }
  changelog = changelog.replace(
    unreleased,
    `## ${version} (${new Date().toISOString().slice(0, 10)})`,
  );
  if (!changelogNotes(changelog, version)) {
    throw new Error(
      `Add Novedades or Correcciones under "## Unreleased" before preparing ${version}.`,
    );
  }
  run(process.execPath, ["scripts/release/apply-version.mjs", version]);
  writeFileSync(changelogPath, changelog);

  run("git", [
    "add", "--", "package.json", "apps/desktop/package.json",
    "packages/config/package.json", "packages/plugin-sdk/package.json",
    "charts/cora/Chart.yaml", "CHANGELOG.md",
  ]);
  run("git", [
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit",
    "-m",
    `chore(release): ${version}`,
  ]);
  run("git", ["push", "origin", "HEAD:main"]);
}

if (!changelogNotes(readFileSync(changelogPath, "utf8"), version)) {
  throw new Error(
    `CHANGELOG.md has no public Novedades or Correcciones for ${version}.`,
  );
}

const sourceSha = run("git", ["rev-parse", "HEAD"]);
if (output)
  appendFileSync(output, `version=${version}\nsource_sha=${sourceSha}\n`);
console.log(`Prepared desktop release ${version} from ${sourceSha}`);
