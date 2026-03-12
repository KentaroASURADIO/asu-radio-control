const { spawn } = require("child_process");
const readline = require("readline");
const {
  writeState, writePid, cloudflaredBin, tokenFilePath, readPid
} = require("./tunnel_common");

const existingPid = readPid();
if (existingPid) {
  console.log(`[tunnel] NOTE: existing pid file found (${existingPid}). If it's not running, you can run: npm run tunnel:stop`);
}

let token = process.env.CLOUDFLARED_TOKEN;
if (!token && fs.existsSync(tokenFilePath())) {
  token = fs.readFileSync(tokenFilePath(), "utf-8").trim();
}

if (!token) {
  console.error("[tunnel] ERROR: no token. Set env CLOUDFLARED_TOKEN or save token file:");
  console.error(`  mkdir -p ~/.asu-radio-control && chmod 700 ~/.asu-radio-control`);
  console.error(`  (echo "PASTE_TOKEN_HERE" > ${tokenFilePath()}) && chmod 600 ${tokenFilePath()}`);
  process.exit(1);
}

writeState({ status: "starting", mode: "token" });

const bin = cloudflaredBin();
const args = ["tunnel", "--no-autoupdate", "run", "--token", token];

console.log("[tunnel] starting:", bin, "tunnel run --token ***");
const proc = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
writePid(proc.pid);

const rlOut = readline.createInterface({ input: proc.stdout });
const rlErr = readline.createInterface({ input: proc.stderr });

rlOut.on("line", (line) => {
  // tokenモードはURLが固定なのでここではログのみ（必要ならパース拡張）
  // console.log("[cloudflared]", line);
});

rlErr.on("line", (line) => {
  // console.error("[cloudflared][err]", line);
});

proc.on("exit", (code, signal) => {
  writeState({ status: "stopped", mode: "token", exit: { code, signal } });
  console.log(`[tunnel] exited code=${code} signal=${signal}`);
});
