// The step-by-step guides. scripts/prerender.mjs writes one static page each.
import Link from "./Link";
import { SITE, TOKEN_PAGE } from "./links";

const app = <a href={SITE}>Quip Exporter</a>;

function ExportSteps({ children }) {
  return (
    <>
      <li>
        Get your personal access token from{" "}
        <Link href={TOKEN_PAGE}>quip.com/dev/token</Link> while you are logged
        in to Quip.
      </li>
      <li>
        Open the {app} in Chrome or Edge, paste the token and choose{" "}
        <b>Into a folder on my computer</b>. In Firefox and Safari choose the
        zip download and unpack it afterwards.
      </li>
      {children}
    </>
  );
}

const files = (
  <pre className="tree">{`Private/
  Trip.md           text, images
  Trip.html         web page
  Trip.docx         Word file
  Trip.comments.md  all comments
  Trip_files/       images, files
  Budget.xlsx       Excel file
Shared/
Group/
_export-report.md   errors, if any`}</pre>
);

export const guides = [
  {
    slug: "quip-to-markdown-obsidian",
    title: "Export Quip to Markdown and Obsidian",
    metaTitle: "Export Quip to Markdown and Obsidian (all folders, free)",
    description:
      "Save all Quip folders as Markdown files with images and comments, and open them as an Obsidian vault. Free, in the browser, step by step.",
    teaser: "Keep everything as plain text files you can open anywhere.",
    body: () => (
      <>
        <p>
          The {app} saves every Quip document as a Markdown file, keeps your
          folders and stores the images next to the text. Obsidian opens a
          folder of Markdown files directly, so there is nothing to convert.
        </p>
        <h2>Steps</h2>
        <ol>
          <ExportSteps>
            <li>
              Create an empty folder, for example <code>Quip</code>, select it
              and wait until the export is finished.
            </li>
          </ExportSteps>
          <li>
            In Obsidian choose <b>Open folder as vault</b> and select that
            folder.
          </li>
        </ol>
        <h2>What you get</h2>
        {files}
        <h2>Good to know</h2>
        <ul>
          <li>
            Obsidian only shows the file types it supports. The Word and Excel
            files stay in the folder, even if you do not see them there.
          </li>
          <li>
            Links from one Quip document to another still point to quip.com.
            They stop working when your Quip account is gone.
          </li>
          <li>
            Large tables with formulas are better kept as the{" "}
            <code>.xlsx</code> file. Markdown only holds the visible values.
          </li>
        </ul>
      </>
    ),
  },
  {
    slug: "quip-to-google-drive",
    title: "Move Quip documents to Google Drive",
    metaTitle: "Move Quip to Google Docs and Google Drive (free, in bulk)",
    description:
      "Export all Quip documents as Word and Excel files, upload the folder to Google Drive and let Google convert it to Docs and Sheets. Free, step by step.",
    teaser: "Turn documents into Google Docs and spreadsheets into Sheets.",
    body: () => (
      <>
        <p>
          Google Drive cannot import from Quip. It can convert Word and Excel
          files into Google Docs and Sheets, though, and the {app} saves exactly
          these files for all your folders at once.
        </p>
        <h2>Steps</h2>
        <ol>
          <ExportSteps>
            <li>Select an empty folder and wait until the export is finished.</li>
          </ExportSteps>
          <li>
            On a computer, open{" "}
            <Link href="https://drive.google.com/drive/settings">
              the Google Drive settings
            </Link>{" "}
            and check <b>Convert uploads to Google Docs editor format</b>.
          </li>
          <li>
            In Google Drive choose <b>New → Folder upload</b> and select the
            exported folder. Your folder structure is kept.
          </li>
          <li>Open a few documents and spreadsheets and compare them.</li>
        </ol>
        <h2>Good to know</h2>
        <ul>
          <li>
            Each document is saved in several formats. If you only want Google
            Docs and Sheets, delete the <code>.html</code> and <code>.md</code>{" "}
            files before you upload. Keep a full copy on your computer.
          </li>
          <li>
            Comments do not become Google Docs comments. They are in the{" "}
            <code>.comments.md</code> file next to each document.
          </li>
          <li>
            Sharing settings are not part of the export. Share the folders again
            in Google Drive.
          </li>
        </ul>
      </>
    ),
  },
  {
    slug: "quip-to-word-onedrive",
    title: "Export Quip to Word, Excel and OneDrive",
    metaTitle: "Export all Quip documents to Word and Excel (free, in bulk)",
    description:
      "Save all Quip documents as .docx and all spreadsheets as .xlsx, folder by folder, and put them on OneDrive or SharePoint. Free, step by step.",
    teaser: "Keep working with .docx and .xlsx files, on your PC or OneDrive.",
    body: () => (
      <>
        <p>
          The {app} saves every Quip document as a Word file and every
          spreadsheet as an Excel file, for all folders you can open. Slides are
          saved as PDF.
        </p>
        <h2>Steps</h2>
        <ol>
          <ExportSteps>
            <li>
              Select an empty folder on your computer and wait until the export
              is finished.
            </li>
          </ExportSteps>
          <li>
            Check <code>_export-report.md</code>. It lists everything that could
            not be exported.
          </li>
          <li>
            Copy the folder into your OneDrive folder, or upload it to
            SharePoint in the browser.
          </li>
        </ol>
        <h2>What you get</h2>
        {files}
        <h2>Good to know</h2>
        <ul>
          <li>
            The Word and Excel files are created by Quip itself. If one of them
            looks different from the original, compare it with the{" "}
            <code>.html</code> file next to it.
          </li>
          <li>
            Export first and copy to OneDrive afterwards. Syncing thousands of
            files while the export is still running only slows it down.
          </li>
          <li>
            Comments are in the <code>.comments.md</code> file next to each
            document.
          </li>
        </ul>
      </>
    ),
  },
];
