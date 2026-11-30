import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

const testFiles = (await readdir(new URL(".", import.meta.url)))
  .filter((name) => name.endsWith(".test.mjs"))
  .sort()
  .map((name) => fileURLToPath(new URL(name, import.meta.url)));

let replSet;

try {
  replSet = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });

  const child = spawn(
    process.execPath,
    [
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "--conditions=react-server",
      "--import",
      "tsx",
      "--test",
      "--test-concurrency=1",
      ...testFiles,
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        JWT_SECRET: "yorai-integration-test-secret",
        MONGODB_URI: replSet.getUri("yorai_test"),
        NODE_ENV: "test",
      },
    }
  );

  const exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      resolve(code ?? (signal ? 1 : 0));
    });
  });
  process.exitCode = exitCode;
} catch (error) {
  console.error("Unable to start the isolated MongoDB integration test replica set.");
  console.error(error instanceof Error ? error.message : "Unknown test database startup error.");
  process.exitCode = 1;
} finally {
  await replSet?.stop();
}
