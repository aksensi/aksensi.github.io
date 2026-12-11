import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
async function files(dir) {
  const list = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = dir + "/" + e.name;
    if (e.isDirectory()) list.push(...(await files(p)));
    else list.push(p);
  }
  return list;
}
test("Public build contains no backend or credentials", async () => {
  const built = await files("dist");
  assert(built.length > 30);
  for (const path of built) {
    assert(!/\/(worker|docs|tests|functions|node_modules)\//.test(path));
    assert(!/\.env|\.dev\.vars|\.pdf$/i.test(path));
    if (/\.(js|json|html|css)$/.test(path)) {
      const text = await readFile(path, "utf8");
      assert(
        !/AIza[\w-]{30,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/.test(text),
        "secret pattern in " + path,
      );
      assert(
        !text.includes(
          "You are the official informational AI portfolio assistant",
        ),
        "server prompt in " + path,
      );
    }
  }
});
