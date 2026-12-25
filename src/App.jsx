import React from "react";
import { view } from "@risingstack/react-easy-state";
import globalStore from "./globalStore";
import avatar from "./assets/pf_sq_low-res.jpg";
import logo from "./assets/Logo_Quip-Exporter.png";
import donateIcon from "./assets/icon_donate.png";
import { saveAs } from "file-saver";

import { startExporting } from "./exporter/controller";
import { DirectoryWriter } from "./exporter/writers";
import { formatDuration } from "./exporter/progress";

// https://quip.com/api/personal-token

const folderSupported = DirectoryWriter.isSupported();
if (folderSupported) {
  globalStore.target = "folder";
}

const ProgressBox = view(() => {
  const p = globalStore.progress;
  if (
    !p ||
    !(
      globalStore.running ||
      globalStore.exportPaused ||
      globalStore.exportPausedByUser
    )
  ) {
    return null;
  }
  const paused = globalStore.exportPaused || globalStore.exportPausedByUser;
  const waiting =
    !paused &&
    globalStore.waitingUntil &&
    globalStore.waitingUntil > Date.now();

  if (p.phase === "scan") {
    return (
      <div id="progressbox">
        <progress />
        <p>
          Reading your folders: {p.scannedFolders} folders and{" "}
          {p.scannedDocuments.toLocaleString()} documents found so far…
        </p>
      </div>
    );
  }

  const percent = p.total > 0 ? Math.floor((p.done / p.total) * 100) : 100;
  return (
    <div id="progressbox">
      <progress value={p.done} max={Math.max(p.total, 1)} />
      <p>
        <b>
          {p.done.toLocaleString()} of {p.total.toLocaleString()} documents (
          {percent}%)
        </b>
        {p.unchanged > 0 && (
          <> · {p.unchanged.toLocaleString()} unchanged since the last export</>
        )}
        {p.failed > 0 && (
          <span className="warning">
            {" "}
            · {p.failed.toLocaleString()} with errors
          </span>
        )}
        <br />
        {paused ? (
          "Paused"
        ) : (
          <>
            {p.remainingMs !== null && (
              <>About {formatDuration(p.remainingMs)} left. </>
            )}
            {waiting ? (
              <>
                Waiting for Quip's rate limit until{" "}
                {new Date(globalStore.waitingUntil).toLocaleTimeString()}.
              </>
            ) : (
              p.current && <>Exporting “{p.current}”</>
            )}
          </>
        )}
      </p>
    </div>
  );
});

class App extends React.Component {
  async startExporting() {
    if (globalStore.exportPausedByUser) {
      globalStore.exportPausedByUser = false;
      globalStore.running = true;
      return;
    }
    if (globalStore.running || globalStore.exportPaused) {
      return;
    }
    const token = document.getElementById("accesstoken").value;
    if (!token.trim()) {
      globalStore.addToLog("Please paste your Quip access token first");
      return;
    }
    let dirHandle;
    if (globalStore.target === "folder") {
      try {
        dirHandle = await window.showDirectoryPicker({
          id: "quip-export",
          mode: "readwrite",
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          globalStore.addToLog(`Could not open the folder: ${err.message}`);
        }
        return;
      }
      globalStore.folderName = dirHandle.name;
    }
    globalStore.zipFileFinished = false;
    globalStore.finished = false;
    startExporting({ token, dirHandle });
  }

  donateAndContinue() {
    window.open(
      "https://paypal.me/mindactuate",
      "_blank",
      "noopener,noreferrer",
    );
    globalStore.donated = true;
    globalStore.exportPaused = false;
  }

  downloadZip() {
    saveAs(globalStore.zipFile, `${globalStore.rootDir}.zip`);
  }

  pauseExportingByUser() {
    globalStore.zipFileFinished = false;
    globalStore.exportPausedByUser = true;
    globalStore.running = false;
  }

  render() {
    return (
      <div className="page">
        <header className="topbar">
          <img src={logo} alt="" className="topbar-logo" />
          <div>
            <h1>The Quip Exporter</h1>
            <p className="tagline">
              Export your whole Quip account: documents, spreadsheets, slides,
              images and comments.
            </p>
          </div>
        </header>
        <div id="container">
          <div id="content-left">
            <section className="card">
              <h2>What it does</h2>
              <div>
                <p>
                  Quip is a great tool to create well formatted documents on
                  desktop as well as on mobile devices. Unfortunately it lacks
                  two important features:
                </p>
                <ol>
                  <li>To export all documents at once</li>
                  <li>To export to html or md including image files</li>
                </ol>
                <p>This tool will perform a</p>
                <ul>
                  <li>
                    <span className="highlight">full export</span> of your Quip
                    account's{" "}
                  </li>
                  <li>
                    <span className="highlight">
                      private, shared &amp; group folders
                    </span>
                    .
                  </li>
                </ul>
                <p>The files will be exported as</p>
                <ul>
                  <li>
                    <span className="highlight">HTML &amp; md</span> files, plus{" "}
                    <span className="highlight">docx</span> for documents,{" "}
                    <span className="highlight">xlsx</span> for spreadsheets and{" "}
                    <span className="highlight">pdf</span> for slides
                  </li>
                  <li>
                    <span className="highlight">
                      including all of your images
                    </span>
                    , attached files and comments.
                  </li>
                </ul>
                <p>
                  Please keep in mind that it will not loop through your recycle
                  bin and starred folder.
                </p>
              </div>
            </section>
            <section className="card">
              <h2>About me and ref to Github</h2>
              <div className="media">
                <div className="media-image">
                  <img src={avatar} alt="Daniel Gruner" className="avatar" />
                </div>
                <div className="media-body">
                  <p>
                    My name is Daniel Gruner, I am a software engineer from
                    Germany. Find me at Github under{" "}
                    <a
                      href="https://github.com/mindactuate"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      github.com/mindactuate
                    </a>{" "}
                    or at dev.to under{" "}
                    <a
                      href="https://dev.to/mindactuate"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      dev.to/mindactuate
                    </a>
                    .
                  </p>
                  <p>Or you can send me an email to dnlgrnr911[at]gmail.com.</p>
                  <p>
                    You can find the code repository of this app{" "}
                    <a
                      href="https://github.com/mindactuate/quip-exporter"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      here
                    </a>
                    .
                  </p>
                </div>
              </div>
            </section>
            <section className="card card-muted">
              <h2>Legal notice and privacy</h2>
              <p>
                <a
                  href="https://mindactuate.com/impressum"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Legal notice (Impressum)
                </a>
                <br />
                <a
                  href="https://mindactuate.com/datenschutz#quip-exporter"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Privacy policy
                </a>
              </p>
            </section>
          </div>
          <div id="content-right">
            <section className="card card-donate">
              <h2>Donating</h2>
              <div className="media">
                <div className="media-image">
                  <a
                    href="https://paypal.me/mindactuate"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <img
                      src={donateIcon}
                      alt="donateIcon"
                      className="donate-icon"
                    />
                  </a>
                </div>
                <div className="media-body">
                  <p>
                    This app is a lot of work. Please consider donating just a
                    little. :) You can{" "}
                    <a
                      href="https://paypal.me/mindactuate"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      paypal me
                    </a>
                    . That´s an effort of 5 seconds.
                  </p>
                </div>
              </div>
            </section>
            <section className="card card-main">
              <h2>Access token</h2>
              <p>
                Please get your Quip access token from{" "}
                <a
                  href="https://quip.com/dev/token"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  quip.com/dev/token
                </a>{" "}
                and paste it into the form input.
              </p>
              <p>
                <s>
                  You can be sure that your token is used only locally in your
                  web browser and is not transmitted anywhere else but{" "}
                  <a
                    href="https://quip.com/dev/automation/documentation"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    platform.quip.com
                  </a>{" "}
                  Therefore you can check the network traffic with help of the
                  developer tools from your browser.
                </s>
              </p>
              <div className="callout">
                <b>Important note:</b> I am currently in contact with Quip to
                get a CORS trust for my github page. Temporarily I have
                implemented a Cloudflare cors-proxy as man-in-the-middle. You
                can find the code for the cors-proxy in my repository.
                Unfortunately I only have 100.000 free calls per day on
                Cloudflare. I hope to find a solution with Quip soon.
              </div>
              <div id="tokenform">
                <label htmlFor="accesstoken">Quip access token</label>
                <input
                  type="password"
                  id="accesstoken"
                  name="accesstoken"
                  className="textinput"
                  placeholder="Paste your token here"
                  autoComplete="off"
                />
              </div>
              <h2>Start exporting</h2>
              <p>
                After hitting the button the exporter starts to export. Please
                have an eye on the Logs. Depending on how many documents and how
                many images you have, the export process can last multiple hours
                or even days. The reason is that Quip limits the number of API
                requests per minute and per hour for each API token. Please keep
                this window open and your PC running.
              </p>
              <p>
                <b className="warning">
                  Do not close or refresh this window / tab while exporting.
                </b>{" "}
                (When exporting into a folder, you can continue an interrupted
                export later.)
              </p>
              <p>
                If something cannot be exported, it is retried several times and
                otherwise listed in <code>_export-report.md</code> and below.
              </p>
              <h3>Where should the files go?</h3>
              <div id="exportoptions">
                <label
                  className={
                    folderSupported ? "option" : "option option-unavailable"
                  }
                  title={
                    folderSupported
                      ? undefined
                      : "Your browser does not support this. Please use Chrome or Edge."
                  }
                >
                  <input
                    type="radio"
                    name="target"
                    value="folder"
                    disabled={!folderSupported || globalStore.running}
                    checked={globalStore.target === "folder"}
                    onChange={() => (globalStore.target = "folder")}
                  />
                  <span>
                    <b>Into a folder on my computer</b>{" "}
                    {folderSupported ? (
                      <span className="badge">recommended</span>
                    ) : (
                      <span className="badge badge-muted">
                        Chrome &amp; Edge only
                      </span>
                    )}
                    <span className="optionhint">
                      {folderSupported ? (
                        <>
                          Files are written directly to disk, so even very large
                          accounts work. If the export is interrupted, choose
                          the same folder again: it continues where it stopped
                          and skips documents that did not change.
                        </>
                      ) : (
                        <>
                          Only available in Chrome, Edge and other Chromium
                          browsers.
                        </>
                      )}
                    </span>
                  </span>
                </label>
                <label className="option">
                  <input
                    type="radio"
                    name="target"
                    value="zip"
                    disabled={globalStore.running}
                    checked={globalStore.target === "zip"}
                    onChange={() => (globalStore.target = "zip")}
                  />
                  <span>
                    <b>As a zip download</b>
                    <span className="optionhint">
                      Works in every browser. The zip is built in your browser's
                      memory, so very large accounts may not fit. An interrupted
                      export has to start again.
                    </span>
                  </span>
                </label>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    disabled={globalStore.running}
                    checked={globalStore.includeComments}
                    onChange={(e) =>
                      (globalStore.includeComments = e.target.checked)
                    }
                  />
                  <span>
                    Export comments (one more API call per document, so it takes
                    a bit longer)
                  </span>
                </label>
              </div>
              <div hidden={globalStore.running}>
                <input
                  type="button"
                  value="Start exporting"
                  disabled={globalStore.exportPaused}
                  className="btn btn-primary btn-block"
                  onClick={() => this.startExporting()}
                />
              </div>
              <div hidden={!globalStore.running}>
                <input
                  type="button"
                  value={
                    globalStore.target === "zip"
                      ? "Pause exporting and download zip"
                      : "Pause exporting"
                  }
                  className="btn btn-secondary btn-block"
                  onClick={() => this.pauseExportingByUser()}
                />
                <p className="status-line">
                  <span className="status-running">Export running</span>
                  {globalStore.target === "folder" &&
                    globalStore.folderName && (
                      <>
                        {" "}
                        into the folder <b>{globalStore.folderName}</b>
                      </>
                    )}
                </p>
              </div>
              <ProgressBox />
              <div hidden={!globalStore.exportPausedByUser}>
                <p>
                  You paused your export.{" "}
                  {globalStore.target === "zip"
                    ? "You can download your current zip or continue with exporting."
                    : "The files exported so far are already in your folder."}
                </p>
                {globalStore.target === "zip" && (
                  <input
                    type="button"
                    disabled={!globalStore.zipFileFinished}
                    value={`${globalStore.zipFileFinished ? "Download zip" : "Wait for zip..."}`}
                    className="btn btn-secondary"
                    onClick={() => this.downloadZip()}
                  />
                )}
                <input
                  type="button"
                  value="Continue exporting"
                  className="btn btn-secondary"
                  onClick={() => this.startExporting()}
                />
              </div>
              <div hidden={!globalStore.exportPaused}>
                <p>
                  You exported <b>{globalStore.numAPIcalls}</b> documents and
                  images now. A friendly reminder:{" "}
                  <b>Please donate just a little.</b>{" "}
                  {globalStore.target === "zip"
                    ? "You can also download the current zip and have a look at the files."
                    : "You can already have a look at the files in your folder."}
                </p>
                {globalStore.target === "zip" && (
                  <input
                    type="button"
                    disabled={!globalStore.zipFileFinished}
                    value={`${globalStore.zipFileFinished ? "Download zip" : "Wait for zip..."}`}
                    className="btn btn-secondary"
                    onClick={() => this.downloadZip()}
                  />
                )}
                <input
                  type="button"
                  value="Donate and continue"
                  className="btn btn-donate"
                  onClick={() => this.donateAndContinue()}
                />
              </div>
              <div hidden={!globalStore.finished}>
                <p>
                  {globalStore.error
                    ? `Your export stopped: ${globalStore.error}`
                    : "Your export is finished."}{" "}
                  {globalStore.progress && (
                    <>
                      {globalStore.progress.exported} documents exported
                      {globalStore.progress.unchanged > 0 &&
                        `, ${globalStore.progress.unchanged} unchanged since the last export`}
                      {globalStore.progress.failed > 0 &&
                        `, ${globalStore.progress.failed} with errors`}
                      .
                    </>
                  )}
                  {globalStore.target === "folder" &&
                    globalStore.folderName && (
                      <>
                        {" "}
                        The files are in the folder{" "}
                        <b>{globalStore.folderName}</b>.
                      </>
                    )}
                </p>
                {globalStore.failures.length > 0 && (
                  <div id="failures">
                    <p>
                      <b className="warning">
                        {globalStore.failures.length === 1
                          ? "1 item could not be exported:"
                          : `${globalStore.failures.length} items could not be exported:`}
                      </b>
                      {globalStore.target === "folder" &&
                        " start the export again with the same folder to retry them."}
                    </p>
                    <ul>
                      {globalStore.failures.map((f, i) => (
                        <li key={i}>
                          {f.what}: {f.message}{" "}
                          {f.link && (
                            <a
                              href={f.link}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              open in Quip
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {globalStore.target === "zip" && (
                  <input
                    type="button"
                    disabled={!globalStore.zipFileFinished}
                    value={`${globalStore.zipFileFinished ? "Download zip" : "Wait for zip..."}`}
                    className="btn btn-primary btn-block"
                    onClick={() => this.downloadZip()}
                  />
                )}
              </div>
            </section>
          </div>
        </div>
        <section className="card">
          <h2>Log</h2>
          <div id="logarea">
            {globalStore.log.map((val, i) => (
              <pre key={globalStore.log.length - i}>{val}</pre>
            ))}
          </div>
        </section>
      </div>
    );
  }
}

export default view(App);
