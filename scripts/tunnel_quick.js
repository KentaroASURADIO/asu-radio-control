const { spawn } = require("child_process");
const readline = require("readline");
const {
  writeState, writePid, writeUrl, cloudflaredBin
} = require("./tunnel_common");

function extractUrl(line) {
  const m = line.match(/https:\/\/[-a-z0-9]+\.trycloudflare\.com/i);
  return m ? m[0] : null;
}

function maybeSaveUrl(line, localUrl) {
  const url = extractUrl(line);
  if (url) {
    writeUrl(url);
    writeState({ status: "running", mode: "quick", localUrl, publicUrl: url });
    console.log("[tunnel] PUBLIC URL:", url);
  }
}

const localUrl = process.env.TUNNEL_LOCAL_URL || "http://127.0.0.1:8080";
writeState({ status: "starting", mode: "quick", localUrl });

const bin = cloudflaredBin();
const args = ["tunnel", "--no-autoupdate", "--url", localUrl];

console.log("[tunnel] starting:", bin, args.join(" "));
const proc = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
writePid(proc.pid);

const rlOut = readline.createInterface({ input: proc.stdout });
const rlErr = readline.createInterface({ input: proc.stderr });

rlOut.on("line", (line) => {
  console.log("[cloudflared][out]", line);
  maybeSaveUrl(line, localUrl);
});

rlErr.on("line", (line) => {
  console.log("[cloudflared][err]", line);
  maybeSaveUrl(line, localUrl);
});

proc.on("exit", (code, signal) => {
  writeState({ status: "stopped", mode: "quick", localUrl, exit: { code, signal } });
  console.log(`[tunnel] exited code=${code} signal=${signal}`);
});
