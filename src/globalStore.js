import { store } from "@risingstack/react-easy-state";

let globalStore = store({
  log: [],
  addToLog: (string) => {
    globalStore.log.unshift(`${new Date().toLocaleString()}: ${string}`);
    if (globalStore.log.length > 2000) {
      globalStore.log.length = 2000; // keep the page responsive on long exports
    }
  },
  clearLog: () => {
    globalStore.log = [];
  },
  // "folder": write straight to disk (Chrome/Edge), "zip": download a ZIP
  target: "zip",
  includeComments: true,
  folderName: null,
  zipFile: null,
  rootDir: null,
  exportPaused: false,
  exportPausedByUser: false,
  donated: false,
  running: false,
  finished: false,
  zipFileFinished: false,
  numAPIcalls: 0,
  progress: null, // see Exporter.progress()
  waitingUntil: null, // waiting for Quip's rate limit until this time (ms)
  failures: [],
  error: null,
});

export default globalStore;
