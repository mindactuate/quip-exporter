// Connects the Exporter with the UI state (pause, donation reminder, ZIP download).
import globalStore from "../globalStore";
import { buildApiUrl } from "../config";
import { Exporter } from "./exporter";
import { QuipClient } from "./quipClient";
import { RateLimiter } from "./rateLimiter";
import { DirectoryWriter, ZipWriter } from "./writers";

// https://quip.com/api/personal-token

const NUM_API_CALLS_TO_PAUSE = 20;

/** Never write the full access token into the (visible) log. */
export function maskToken(token) {
  if (!token || token.length <= 8) {
    return "****";
  }
  return `${token.substr(0, 4)}****${token.substr(-4)}`;
}

function zipRootName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `Quip-Export_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(
    d.getHours()
  )}-${pad(d.getMinutes())}`;
}

function waitForUnpause() {
  return new Promise((resolve) => {
    const interval = setInterval(() => {
      if (!globalStore.exportPaused && !globalStore.exportPausedByUser) {
        clearInterval(interval);
        resolve();
      }
    }, 500);
  });
}

async function offerZip(writer, suffix) {
  if (!(writer instanceof ZipWriter)) {
    return;
  }
  globalStore.zipFile = null;
  globalStore.zipFileFinished = false;
  globalStore.addToLog("Creating zip file");
  const blob = await writer.generate();
  globalStore.zipFile = blob;
  globalStore.rootDir = writer.rootName + suffix;
  globalStore.zipFileFinished = true;
  globalStore.addToLog(`Zip file ${globalStore.rootDir}.zip created`);
}

/**
 * @param {object} options
 * @param {string} options.token Quip personal access token
 * @param {FileSystemDirectoryHandle} [options.dirHandle] export into this folder instead of a ZIP
 */
export async function startExporting({ token, dirHandle }) {
  token = (token || "").trim();
  if (!token) {
    globalStore.addToLog("No access token delivered");
    globalStore.addToLog("Please deliver access token");
    return;
  }

  globalStore.running = true;
  globalStore.finished = false;
  globalStore.zipFile = null;
  globalStore.zipFileFinished = false;
  globalStore.failures = [];
  globalStore.error = null;
  globalStore.progress = null;
  globalStore.addToLog(`Got access token: ${maskToken(token)}`);
  globalStore.addToLog("Start exporting");

  const writer = dirHandle ? new DirectoryWriter(dirHandle) : new ZipWriter(zipRootName());
  const limiter = new RateLimiter({
    onWait: (ms, at) => {
      if (ms >= 5000) {
        globalStore.addToLog(
          `Waiting until ${new Date(at).toLocaleTimeString()} (${Math.round(
            ms / 1000
          )} seconds) due to the API rate limits of quip.com`
        );
      }
    },
  });
  const client = new QuipClient({
    token,
    limiter,
    buildUrl: buildApiUrl,
    log: (msg) => globalStore.addToLog(msg),
  });

  const checkpoint = async () => {
    if (!globalStore.donated && !globalStore.exportPaused && client.totalCalls > NUM_API_CALLS_TO_PAUSE) {
      // friendly reminder to donate; the user can look at the files so far
      globalStore.numAPIcalls = client.totalCalls;
      globalStore.exportPaused = true;
      globalStore.running = false;
      await offerZip(writer, "_demo");
      await waitForUnpause();
      globalStore.running = true;
    }
    if (globalStore.exportPausedByUser) {
      await offerZip(writer, "_interim");
      await waitForUnpause();
      globalStore.running = true;
    }
  };

  const exporter = new Exporter({
    client,
    writer,
    includeComments: globalStore.includeComments,
    log: (msg) => globalStore.addToLog(msg),
    checkpoint,
    onProgress: (stats) => {
      globalStore.progress = { ...stats, apiCalls: client.totalCalls };
    },
  });

  try {
    const { failures } = await exporter.run();
    globalStore.failures = failures;
  } catch (err) {
    globalStore.error = err.message;
    globalStore.failures = exporter.failures;
    globalStore.addToLog(`Export stopped: ${err.message}`);
  }
  globalStore.progress = { ...exporter.stats, apiCalls: client.totalCalls };

  try {
    await offerZip(writer, "");
  } catch (err) {
    globalStore.addToLog(`Could not create the zip file: ${err.message}`);
  }
  globalStore.running = false;
  globalStore.finished = true;
}
