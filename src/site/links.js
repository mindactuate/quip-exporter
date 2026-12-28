// Every address used on the page and in the guides, in one place.
export const SITE = "https://mindactuate.github.io/quip-exporter/";
export const REPO = "https://github.com/mindactuate/quip-exporter";
export const PROXY_CODE = `${REPO}/blob/master/cloudflare_cors-proxy-2.js`;
export const TOKEN_PAGE = "https://quip.com/dev/token";
export const RETIREMENT_NOTICE =
  "https://help.salesforce.com/s/articleView?id=005299603&type=1";
export const AUTHOR = "https://danielgruner.com";
export const FEEDBACK = "https://mindactuate.com/contact#form";
export const LEGAL = "https://mindactuate.com/impressum";
export const PRIVACY = "https://mindactuate.com/datenschutz#quip-exporter";

const PAYPAL = "https://paypal.me/mindactuate";
/** PayPal page, with the amount already filled in if one is given. */
export const paypalUrl = (amount) => (amount ? `${PAYPAL}/${amount}EUR` : PAYPAL);

export const DONATION_OPTIONS = [
  { label: "For me personally", amounts: [10, 20, 50] },
  { label: "For my company", amounts: [100, 200, 500] },
];
