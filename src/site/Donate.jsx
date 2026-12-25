import Link from "./Link";
import { DONATION_OPTIONS, paypalUrl } from "./links";

/**
 * Amounts to choose from. PayPal opens in a new tab; `onChoose` runs on every
 * click. The app cannot know whether somebody really paid.
 */
export default function Donate({ onChoose }) {
  return (
    <div className="donate">
      {DONATION_OPTIONS.map(({ label, amounts }) => (
        <div className="donate-row" role="group" aria-label={label} key={label}>
          <span className="donate-label">{label}</span>
          <span className="donate-amounts">
            {amounts.map((amount) => (
              <Link
                key={amount}
                href={paypalUrl(amount)}
                className="btn-amount"
                onClick={onChoose}
              >
                €{amount}
              </Link>
            ))}
          </span>
        </div>
      ))}
      <Link href={paypalUrl()} className="donate-other" onClick={onChoose}>
        Another amount
      </Link>
    </div>
  );
}
