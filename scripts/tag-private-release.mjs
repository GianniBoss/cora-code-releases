import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const source = resolve(process.env.SOURCE_PATH ?? "source");
const version = process.env.RELEASE_VERSION ?? "";
const sourceSha = process.env.RELEASE_SOURCE_SHA ?? "";
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
  throw new Error("Desktop releases require a stable X.Y.Z version");
}
if (!/^[0-9a-f]{40}$/.test(sourceSha)) {
  throw new Error("The release source SHA is missing or invalid");
}

function git(args) {
  const result = spawnSync("git", args, {
    cwd: source,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || `git ${args.join(" ")} failed`);
  }
  return result.stdout.trim();
}

git(["fetch", "origin", "--tags", "--prune"]);
const tag = `v${version}`;
const existing = spawnSync("git", ["rev-parse", "--verify", `${tag}^{commit}`], {
  cwd: source,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});
if (existing.status === 0) {
  if (existing.stdout.trim() !== sourceSha) {
    throw new Error(`${tag} already points to a different source commit`);
  }
  console.log(`Verified existing private source tag ${tag}`);
} else {
  git([
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "tag",
    "-a",
    tag,
    sourceSha,
    "-m",
    `Cora Code ${version}`,
  ]);
  git(["push", "origin", `refs/tags/${tag}`]);
  console.log(`Created private source tag ${tag}`);
}
