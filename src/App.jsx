import React from "react";
import { view } from "@risingstack/react-easy-state";
import globalStore from "./globalStore";
import avatar from "./assets/pf_sq_low-res.jpg";
import logo from "./assets/Logo_Quip-Exporter.png";
import { saveAs } from "file-saver";

import { startExporting } from "./exporter/controller";
import { DirectoryWriter } from "./exporter/writers";
import { formatDuration, hoursByHand } from "./exporter/progress";
import Content from "./site/Content";
import Donate from "./site/Donate";
import Link from "./site/Link";
import {
  AUTHOR,
  FEEDBACK,
  LEGAL,
  PRIVACY,
  PROXY_CODE,
  REPO,
  RETIREMENT_NOTICE,
  TOKEN_PAGE,
} from "./site/links";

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

/** The pause after the first documents: what was found and what it saves. */
const DonationReason = view(() => {
  const p = globalStore.progress;
  if (!p) {
    return null;
  }
  const byHand = hoursByHand(p.total);
  return (
    <>
      <h3>
        {p.total.toLocaleString()} {p.total === 1 ? "document" : "documents"}{" "}
        found
        {p.exported > 0 && `, the first ${p.exported.toLocaleString()} saved`}.
      </h3>
      {byHand && (
        <p>
          By hand, at one minute per document, that would be{" "}
          <b>about {byHand} hours of work</b>.
        </p>
      )}
      <p>
        This tool is free and a lot of work. If it saves you time, please choose
        a donation. PayPal opens in a new tab and your export continues right
        away.
      </p>
    </>
  );
});

/** After a successful export: ask for a donation once, or say thank you. */
const Goodbye = view(({ onChoose }) => {
  const p = globalStore.progress;
  const saved = p ? p.exported + p.unchanged : 0;
  if (!globalStore.finished || globalStore.error || saved === 0) {
    return null;
  }
  const feedback = (
    <p>
      Would you tell me in one or two sentences{" "}
      <Link href={FEEDBACK}>how it went</Link>? It helps me and others who still
      have their export ahead of them.
    </p>
  );
  return (
    <div className="donate-box" id="donate-finished">
      {globalStore.donated ? (
        <>
          <h3>Thank you!</h3>
          {feedback}
        </>
      ) : (
        <>
          <h3>
            {saved.toLocaleString()} {saved === 1 ? "document" : "documents"}{" "}
            saved. Was that worth a coffee?
          </h3>
          <Donate onChoose={onChoose} />
          {feedback}
        </>
      )}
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

  /** PayPal opens through the link itself; a paused export goes on. */
  donationChosen() {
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
            <h1>Quip Export: save all your documents</h1>
            <p className="tagline">
              The free Quip Exporter saves your whole Quip account to your
              computer: every folder, with images, attached files and comments,
              as Markdown, HTML, Word, Excel and PDF. No sign-up and nothing to
              install.
            </p>
            <p className="deadline">
              <b>Quip is shutting down.</b> Free accounts lose access on March
              31, 2027, and paid plans can no longer be renewed after March 1,
              2027. <Link href={RETIREMENT_NOTICE}>Notice from Salesforce</Link>
            </p>
          </div>
        </header>
        <div id="container">
          <div id="content-main">
            <section className="card card-main">
              <h2>1. Paste your access token</h2>
              <p>
                Get it from <Link href={TOKEN_PAGE}>quip.com/dev/token</Link>{" "}
                while you are logged in to Quip.
              </p>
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
              <p className="hint">
                Quip does not allow websites to call its API directly. Your
                token and your documents therefore pass through a small relay
                that I run. It stores and logs nothing, and{" "}
                <Link href={PROXY_CODE}>its code is public</Link>. When you are
                done, generate a new token: this makes the old one invalid.
              </p>
              <h2>2. Choose where the files go</h2>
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
              <h2>3. Start</h2>
              <p>
                Keep this tab open until the export is finished. Quip limits
                the number of requests, so large accounts can take several
                hours. You always see how much time is left.
              </p>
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
              <div
                hidden={!globalStore.exportPaused}
                className="donate-box"
                id="donate-pause"
              >
                <DonationReason />
                <Donate onChoose={() => this.donationChosen()} />
                {globalStore.target === "zip" && (
                  <input
                    type="button"
                    disabled={!globalStore.zipFileFinished}
                    value={`${globalStore.zipFileFinished ? "Have a look at the first files (zip)" : "Wait for zip..."}`}
                    className="btn btn-secondary btn-block"
                    onClick={() => this.downloadZip()}
                  />
                )}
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
                <Goodbye onChoose={() => this.donationChosen()} />
              </div>
            </section>
            <section className="card">
              <h2>Log</h2>
              <div id="logarea">
                {globalStore.log.map((val, i) => (
                  <pre key={globalStore.log.length - i}>{val}</pre>
                ))}
              </div>
            </section>
          </div>
          <aside id="content-side">
            <section className="card">
              <h2>What you get</h2>
              <ul>
                <li>
                  All <b>private, shared and group folders</b>, with the same
                  folder structure
                </li>
                <li>
                  Every document as <b>Markdown and HTML</b>, plus{" "}
                  <b>Word</b> for documents, <b>Excel</b> for spreadsheets and{" "}
                  <b>PDF</b> for slides
                </li>
                <li>
                  <b>Images, attached files and comments</b>
                </li>
                <li>
                  A report of everything that could not be exported
                </li>
              </ul>
              <p className="hint">
                Not included: chats without a document, the recycle bin and the
                starred folder.
              </p>
            </section>
            <section className="card card-donate">
              <h2>Donate</h2>
              <p>
                This tool is free. If it saves you or your company work, I am
                happy about a donation.
              </p>
              <Donate onChoose={() => this.donationChosen()} />
            </section>
            <section className="card">
              <h2>Who is behind this?</h2>
              <div className="media">
                <div className="media-image">
                  <img src={avatar} alt="Daniel Gruner" className="avatar" />
                </div>
                <div className="media-body">
                  <p>
                    I am <Link href={AUTHOR}>Daniel Gruner</Link>, a software
                    engineer from Germany. I have been maintaining this tool
                    since 2019.
                  </p>
                  <p>
                    <Link href="https://mindactuate.com">mindactuate.com</Link>
                    {" · "}
                    <Link href={REPO}>Code on GitHub</Link>
                    {" · "}
                    <Link href={FEEDBACK}>Contact</Link>
                  </p>
                </div>
              </div>
            </section>
          </aside>
        </div>
        <Content />
        <footer className="footer">
          <Link href={LEGAL}>Legal notice (Impressum)</Link>
          <Link href={PRIVACY}>Privacy policy</Link>
          <span>Not affiliated with Quip or Salesforce.</span>
        </footer>
      </div>
    );
  }
}

export default view(App);
