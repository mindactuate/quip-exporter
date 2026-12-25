// The information below the export form. It is also prerendered into
// index.html, so search engines and AI assistants can read it without JavaScript.
import Link from "./Link";
import { guides } from "./guides";
import { REPO, PROXY_CODE, RETIREMENT_NOTICE, SITE, TOKEN_PAGE } from "./links";

const COMPARISON = [
  {
    name: "Quip Exporter (this tool)",
    all: "Yes, with subfolders",
    comments: "Yes",
    setup: "None, runs in the browser",
    price: "Free, donations welcome",
  },
  {
    name: "Quip's own export menu",
    all: "By hand",
    comments: "No",
    setup: "None",
    price: "Included",
  },
  {
    name: <Link href="https://github.com/sonnenkern/quip-export">quip-export</Link>,
    all: "Yes",
    comments: "In HTML files",
    setup: "Node.js and command line",
    price: "Free, no longer developed",
  },
  {
    name: "Hosted migration services",
    all: "Usually",
    comments: "Depends on the service",
    setup: "Your documents go through their servers",
    price: "Often paid",
  },
];

const COLUMNS = [
  ["all", "All folders at once"],
  ["comments", "Comments"],
  ["setup", "Setup"],
  ["price", "Price"],
];

const FAQ = [
  {
    q: "Is Quip shutting down?",
    a: (
      <>
        Yes. Salesforce is retiring Quip. Subscriptions cannot be renewed after
        March 1, 2027, and free accounts lose access on March 31, 2027. After a
        paid subscription ends, the site is read-only for 90 days, then logins
        are blocked and the data is deleted. Please check the{" "}
        <Link href={RETIREMENT_NOTICE}>notice from Salesforce</Link> for your
        own contract.
      </>
    ),
  },
  {
    q: "How do I export all Quip documents at once?",
    a: (
      <>
        Get a personal access token from{" "}
        <Link href={TOKEN_PAGE}>quip.com/dev/token</Link>, paste it above, choose
        a folder and start. The Quip Exporter goes through your private, shared
        and group folders and saves every document with its images, attached
        files and comments.
      </>
    ),
  },
  {
    q: "What happens to my access token and my documents?",
    a: (
      <>
        Quip does not allow websites to call its API directly. That is why the
        requests go through a small relay that I run on Cloudflare. It passes
        your token and your documents on between Quip and your browser and does
        not store or log them. <Link href={PROXY_CODE}>Its code is public</Link>.
        When you are done, generate a new token on quip.com: this makes the old
        one invalid. If these are company documents, ask your IT first.
      </>
    ),
  },
  {
    q: "How long does the export take?",
    a: (
      <>
        Roughly one hour for every 150 to 250 documents. Quip allows 750
        requests per hour, and most documents need three to five. The remaining
        time is shown while the export is running. In a folder, an interrupted
        export continues where it stopped.
      </>
    ),
  },
  {
    q: "What is not exported?",
    a: (
      <>
        Chats that do not belong to a document, the recycle bin, the starred
        folder, sharing settings and older versions of a document. You also only
        get what your own account can open, not the whole company. Links between
        documents still point to quip.com.
      </>
    ),
  },
];

export default function Content() {
  return (
    <>
      <section className="card" id="compare">
        <h2>Ways to export from Quip</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                {COLUMNS.map(([key, label]) => (
                  <th scope="col" key={key}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row, i) => (
                <tr key={i}>
                  <th scope="row">{row.name}</th>
                  {COLUMNS.map(([key, label]) => (
                    <td key={key} data-label={label}>
                      {row[key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        <p className="hint">
          As of December 2026. You need chats or a whole company account? Then
          this tool is not the right one, a migration service fits better.
        </p>
      </section>

      <section id="guides">
        <h2>Where do you want to go from Quip?</h2>
        <div className="guide-cards">
          {guides.map((g) => (
            <a key={g.slug} className="card guide-card" href={`${SITE}${g.slug}/`}>
              <b>{g.title}</b>
              <span>{g.teaser}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="card" id="faq">
        <h2>Questions and answers</h2>
        {FAQ.map(({ q, a }) => (
          <div key={q}>
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
        <p>
          Something does not work?{" "}
          <Link href={`${REPO}/issues`}>Open an issue on GitHub</Link>.
        </p>
      </section>
    </>
  );
}
