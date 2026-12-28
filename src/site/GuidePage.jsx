import logo from "../assets/Logo_Quip-Exporter.png";
import { guides } from "./guides";
import Link from "./Link";
import { AUTHOR, FEEDBACK, LEGAL, PRIVACY, SITE } from "./links";

/** One static guide page, it works without JavaScript. */
export default function GuidePage({ guide }) {
  return (
    <div className="page guide-page">
      <a className="guide-brand" href={SITE}>
        <img src={logo} alt="" />
        Quip Exporter
      </a>
      <main className="card">
        <h1>{guide.title}</h1>
        {guide.body()}
        <p>
          <a className="btn btn-primary btn-link" href={SITE}>
            Open the Quip Exporter
          </a>
        </p>
      </main>
      <section className="card">
        <h2>More guides</h2>
        <ul>
          {guides
            .filter((g) => g !== guide)
            .map((g) => (
              <li key={g.slug}>
                <a href={`${SITE}${g.slug}/`}>{g.title}</a>
              </li>
            ))}
        </ul>
        <p>
          Stuck somewhere? <Link href={FEEDBACK}>Write to me</Link>.
        </p>
      </section>
      <footer className="footer">
        <span>
          Made by <Link href={AUTHOR}>Daniel Gruner</Link>
        </span>
        <Link href={LEGAL}>Legal notice (Impressum)</Link>
        <Link href={PRIVACY}>Privacy policy</Link>
        <span>Not affiliated with Quip or Salesforce.</span>
      </footer>
    </div>
  );
}
