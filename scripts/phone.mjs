/**
 * Serves the site to phones on the same home network and prints its address. For development only.
 * Everyone on that network can open the site while this runs. Ctrl+C ends it.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { networkInterfaces } from "node:os";

const PORTS = [3000, 3002, 3003, 3004, 3005];

/** Adapters of Docker, WSL and virtual machines have addresses that a phone cannot reach. */
const VIRTUAL = /vethernet|wsl|docker|virtualbox|vmware|hyper-v|vpn|tailscale|loopback/i;
const found = Object.entries(networkInterfaces())
  .filter(([name]) => !VIRTUAL.test(name))
  .flatMap(([name, all]) => (all ?? []).filter((a) => a.family === "IPv4" && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address)).map((a) => ({ name, address: a.address })))
  // Wi-Fi first: that is where the phone is.
  .sort((a, b) => Number(/wi-?fi|wlan/i.test(b.name)) - Number(/wi-?fi|wlan/i.test(a.name)));
if (!found.length) {
  console.error("This computer has no address on a home network. Connect it to the same Wi-Fi as the phone.");
  process.exit(1);
}
const host = found[0].address;

const isFree = (port) => new Promise((done) => {
  const probe = createServer().once("error", () => done(false)).once("listening", () => probe.close(() => done(true)));
  probe.listen(port, "0.0.0.0");
});
let port;
for (const candidate of PORTS) if (await isFree(candidate)) { port = candidate; break; }
if (!port) {
  console.error(`The ports ${PORTS.join(", ")} are all in use.`);
  process.exit(1);
}

console.log(`\nOn the phone, on the same Wi-Fi, open:  http://${host}:${port}\n`);
console.log("If Next.js says that another server is running, end \"npm run dev\" first: a project has one at a time.");
console.log("If the phone cannot open the page, the Windows firewall is probably blocking Node.js.\n");
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-H", "0.0.0.0", "-p", String(port)], { stdio: "inherit", env: { ...process.env, PHONE_HOST: host } });
next.on("exit", (code) => process.exit(code ?? 0));
