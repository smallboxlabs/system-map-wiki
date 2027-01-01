import { spawnSync } from "node:child_process";
import { defineConfig } from "vitest/config";

// Some editors on Windows open a terminal in "c:\" instead of "C:\". It is the same folder, but Vitest takes it for two, loads itself twice
// and finds no tests. So it starts again from the other spelling.
const large = (path: string) => path.replace(/^[a-z]:/, (drive) => drive.toUpperCase());
if (process.platform === "win32" && process.cwd() !== large(process.cwd())) {
  const again = spawnSync(process.execPath, process.argv.slice(1).map(large), { cwd: large(process.cwd()), stdio: "inherit" });
  process.exit(again.status ?? 1);
}

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    testTimeout: 60_000, // some tests start real programs, and on a computer that is busy with something else each of them takes four times as long
  },
});
