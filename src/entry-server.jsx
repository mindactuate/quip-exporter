// Used by scripts/prerender.mjs only: every page as {path, title, description, html}.
import { renderToStaticMarkup } from "react-dom/server";
import App from "./App";
import GuidePage from "./site/GuidePage";
import { guides } from "./site/guides";
import { APP_PAGE } from "./site/head";
import { SITE } from "./site/links";

export const pages = [
  { ...APP_PAGE, path: "", html: renderToStaticMarkup(<App />) },
  ...guides.map((guide) => ({
    path: `${guide.slug}/`,
    url: `${SITE}${guide.slug}/`,
    title: guide.metaTitle,
    description: guide.description,
    html: renderToStaticMarkup(<GuidePage guide={guide} />),
  })),
];

export const image = `${SITE}preview.png`;
