const { readPid, writeState } = require("./tunnel_common");

const pid = readPid();
if (!pid) {
  console.log("[tunnel] no pid file. already stopped?");
  process.exit(0);
}

try {
  process.kill(pid, "SIGTERM");
  writeState({ status: "stopping", pid });
  console.log("[tunnel] sent SIGTERM to", pid);
} catch (e) {
  console.log("[tunnel] could not kill pid", pid, e.message);
  writeState({ status: "unknown", pid, error: e.message });
}
