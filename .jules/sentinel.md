## 2024-05-18 - Prevent Command Injection in Node Scripts
**Vulnerability:** Found a command injection vulnerability in `scripts/batchGenerate.ts` where unvalidated external input (`obj.code` derived from parsing a markdown file) was interpolated into a shell string and executed via `execSync`.
**Learning:** `execSync` runs commands in a shell environment, which parses shell metacharacters. Directly interpolating user-controlled or external data allows an attacker to manipulate the command, executing arbitrary code.
**Prevention:** Always use APIs that pass arguments as an array instead of executing a combined string within a shell, such as using `execFileSync` or `spawnSync` in child_process. Avoid using `exec` and `execSync` unless strictly necessary (and if so, properly escape inputs).
