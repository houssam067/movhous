// The work behind "Start MOVhous.bat" and "Stop MOVhous.bat". No administrator rights and no change to Windows.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, rmSync, statfsSync, statSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const NEXT = join(ROOT, "node_modules", "next", "dist", "bin", "next");
/** Left by the stop file, so that the window of the start file knows it was meant. */
const STOPPED = join(tmpdir(), "movhous-stopped");
/** Tried in this order for a new start. A site that runs already is found on any port. */
const PORTS = [3000, 3002, 3003, 3004];
const LOW_DISK = 1024 ** 3;
const DOCKER_WAIT_S = Number(process.env.MOVHOUS_DOCKER_WAIT ?? 150);
const SITE_WAIT_S = 120;

const say = (text) => console.log(`  ${text}`);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const quiet = (command, args, timeout = 15_000) => spawnSync(command, args, { cwd: ROOT, encoding: "utf8", timeout, windowsHide: true });

const dockerAnswers = () => quiet("docker", ["info", "--format", "{{.ServerVersion}}"]).status === 0;

/** Something listens there, on either kind of local address. */
export const isTaken = async (port) =>
  (await Promise.all(["127.0.0.1", "::1"].map((host) => new Promise((done) => {
    const socket = connect({ host, port, timeout: 1500 });
    const end = (taken) => { socket.destroy(); done(taken); };
    socket.once("connect", () => end(true)).once("error", () => end(false)).once("timeout", () => end(false));
  })))).some(Boolean);

/** Whether the program on this port is MOVhous. A first page can take a while. */
async function isMovhous(port, ms = 20_000) {
  try {
    const response = await fetch(`http://localhost:${port}/manifest.webmanifest`, { signal: AbortSignal.timeout(ms) });
    return (await response.json()).name === "MOVhous";
  } catch {
    return false;
  }
}

/** The first port that no program uses. */
export async function freePort(ports = PORTS, taken = isTaken) {
  for (const port of ports) if (!(await taken(port))) return port;
  return null;
}

/** The site of this folder and no other program: Next.js from exactly this folder's packages. */
export function isSiteProcess(commandLine, root = ROOT) {
  const plain = (text) => text.replaceAll("/", "\\").toLowerCase();
  const line = plain(commandLine ?? "");
  return line.includes(`${plain(root)}\\node_modules\\`) && /\\next\\dist\\(bin\\next|server\\lib\\start-server)/.test(line);
}

/** Every process of this folder's site, however it was started, with the ports it listens on. */
function siteProcesses() {
  const script = `$ports = @{}; Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $ports[[int]$_.OwningProcess] += @([int]$_.LocalPort) };
    ConvertTo-Json -Compress -Depth 3 @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | ForEach-Object { @{ pid = [int]$_.ProcessId; line = $_.CommandLine; ports = @($ports[[int]$_.ProcessId]) } })`;
  const { status, stdout } = quiet("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], 30_000);
  if (status !== 0) throw new Error("The list of running programs could not be read.");
  return [JSON.parse(stdout.trim() || "[]")].flat().filter((p) => p.pid !== process.pid && isSiteProcess(p.line)).map(({ pid, ports }) => ({ pid, ports: ports.filter(Boolean) }));
}

/** The port of a site that runs already, also when it was started by hand. It may still be warming up. */
async function runningPort() {
  const end = Date.now() + 45_000;
  for (let found = siteProcesses(); found.length; found = siteProcesses()) {
    for (const port of new Set(found.flatMap((p) => p.ports))) if (await isMovhous(port)) return port;
    if (Date.now() > end) throw new Error('MOVhous is running but does not answer. Double-click "Stop MOVhous.bat", then start it again.');
    await pause(1500);
  }
  return null;
}

async function startDatabase() {
  if (!dockerAnswers()) {
    const app = [
      join(process.env.LOCALAPPDATA ?? "", "Programs", "DockerDesktop", "Docker Desktop.exe"),
      join(process.env.ProgramFiles ?? "", "Docker", "Docker", "Docker Desktop.exe"),
    ].find(existsSync);
    if (!app) return "Docker Desktop is not installed.";
    say(`Starting Docker Desktop. This can take up to ${DOCKER_WAIT_S} seconds...`);
    spawn(app, [], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
    const end = Date.now() + DOCKER_WAIT_S * 1000;
    while (!dockerAnswers()) {
      if (Date.now() > end) return "Docker Desktop did not answer in time.";
      await pause(3000);
    }
  }
  say("Starting the accounts database...");
  const { status } = spawnSync(process.execPath, [join("scripts", "db.mjs"), "up"], { cwd: ROOT, stdio: "inherit" });
  return status === 0 ? null : "The database did not start.";
}

function openBrowser(port) {
  if (process.env.MOVHOUS_NO_BROWSER) return;
  spawn("explorer.exe", [`http://localhost:${port}`], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

async function start() {
  const { bavail, bsize } = statfsSync(ROOT);
  if (bavail * bsize < LOW_DISK) say("WARNING: less than 1 GB is free on this disk. Make some room soon.");
  if (!existsSync(join(ROOT, "node_modules"))) {
    say("Installing packages. This happens once and takes a few minutes...");
    // One fixed line: npm is a command file on Windows, which only a shell can run.
    if (spawnSync("npm install --no-audit --no-fund", { cwd: ROOT, stdio: "inherit", shell: true }).status !== 0) throw new Error("The packages could not be installed. Check the internet connection and try again.");
  }
  const trouble = await startDatabase();
  if (trouble) say(`${trouble} ACCOUNTS ARE OFF. The rest of the site works.`);

  const running = await runningPort();
  if (running) {
    say(`MOVhous already runs: http://localhost:${running}`);
    return openBrowser(running);
  }
  const port = await freePort();
  if (!port) throw new Error(`Other programs use the ports ${PORTS.join(", ")}. Close one of them and try again.`);
  if (port !== PORTS[0]) say(`Port ${PORTS[0]} is used by another program, so MOVhous takes ${port}.`);
  say("Starting MOVhous...");
  rmSync(STOPPED, { force: true });
  // Links in mails and in this window must lead to the port that is really used.
  const site = spawn(process.execPath, [NEXT, "dev", "-p", String(port)], { cwd: ROOT, stdio: "inherit", env: { ...process.env, SITE_URL: `http://localhost:${port}` } });
  let ended = false;
  const exit = new Promise((done, fail) => { site.on("error", fail); site.on("exit", (code) => { ended = true; done(code); }); });
  const ready = (async () => {
    const end = Date.now() + SITE_WAIT_S * 1000;
    while (!ended && Date.now() < end) {
      if (await isMovhous(port)) {
        console.log(`\n  MOVhous is ready: http://localhost:${port}\n  Keep this window open. To stop, double-click "Stop MOVhous.bat".\n`);
        return openBrowser(port);
      }
      await pause(1000);
    }
    if (!ended) say("MOVhous has not answered yet. Look at the messages above.");
  })();
  const code = await exit;
  await ready;
  const meant = existsSync(STOPPED) && Date.now() - statSync(STOPPED).mtimeMs < 60_000;
  rmSync(STOPPED, { force: true });
  if (code && !meant) throw new Error("MOVhous stopped because of an error. Look at the messages above.");
  say("MOVhous has stopped.");
}

function stop() {
  const found = siteProcesses();
  if (found.length) {
    writeFileSync(STOPPED, "");
    // A process may be gone already because the one that started it was stopped first.
    for (const { pid } of found) quiet("taskkill.exe", ["/PID", String(pid), "/T", "/F"]);
    say("The site is stopped.");
  } else say("The site was not running.");

  if (!dockerAnswers()) return say("Docker is not running, so the database is off already.");
  if (quiet("docker", ["compose", "stop", "db"], 60_000).status !== 0) throw new Error("The site is stopped, but the database did not stop.");
  say("The accounts database is stopped. Its data is kept.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv[2] === "start") await start();
    else if (process.argv[2] === "stop") stop();
    else throw new Error("Use start or stop.");
  } catch (error) {
    console.error(`\n  ${error.message}`);
    process.exitCode = 1;
  }
}
