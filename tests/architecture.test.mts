import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const src = fileURLToPath(new URL("../src", import.meta.url));
type Import = { from: string; to: string; typeOnly: boolean };

const imports: Import[] = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file)).flatMap((file) =>
  [...readFileSync(join(src, file), "utf8").matchAll(/^import\s+(type\s+)?[^"]*"([^"]+)"/gm)].flatMap(([, typeOnly, path]) => {
    const to = path.startsWith("@/") ? path.slice(2) : path.startsWith(".") ? relative(src, join(src, dirname(file), path)) : null;
    return to ? [{ from: file, to, typeOnly: Boolean(typeOnly) }] : [];
  }));
const layer = (path: string) => path.split("/")[0];
const broken = (rule: (item: Import) => boolean) => imports.filter(rule).map((item) => `${item.from} -> ${item.to}`);

test("the domain depends only on itself and small helpers", () => {
  assert.deepEqual(broken((item) => layer(item.from) === "domain" && !["domain", "lib"].includes(layer(item.to))), []);
});

test("services know repository interfaces only, never a concrete class or a screen", () => {
  assert.deepEqual(broken((item) => layer(item.from) === "services" && !["domain", "lib", "services"].includes(layer(item.to)) && !(layer(item.to) === "repositories" && item.typeOnly)), []);
});

test("screens never import a repository or a seed file", () => {
  assert.deepEqual(broken((item) => ["app", "features", "components"].includes(layer(item.from)) && ["repositories", "data"].includes(layer(item.to))), []);
});

test("only the composition root reads the seed files", () => {
  assert.deepEqual(broken((item) => layer(item.to) === "data" && layer(item.from) !== "composition"), []);
});
