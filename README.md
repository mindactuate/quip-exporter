<img src="/public/Logo_Quip-Exporter.png" width="128">

# Quip Exporter: export all Quip documents

**Quip is shutting down.** Free accounts lose access on March 31, 2027, and paid plans can no longer be renewed after March 1, 2027 ([notice from Salesforce](https://help.salesforce.com/s/articleView?id=005299603&type=1)).

The Quip Exporter saves your whole Quip account to your computer: all private, shared and group folders at once, with images, attached files and comments. It is free, runs in your browser and needs no sign-up and no installation.

**[Open the Quip Exporter](https://mindactuate.github.io/quip-exporter/)**

Guides:

- [Export Quip to Markdown and Obsidian](https://mindactuate.github.io/quip-exporter/quip-to-markdown-obsidian/)
- [Move Quip documents to Google Drive](https://mindactuate.github.io/quip-exporter/quip-to-google-drive/)
- [Export Quip to Word, Excel and OneDrive](https://mindactuate.github.io/quip-exporter/quip-to-word-onedrive/)

## What you get

The files will be exported as

- **HTML & md** files, plus **docx** for documents, **xlsx** for spreadsheets and **pdf** for slides
- **including all of your images, attached files and comments**.

You can export **straight into a folder on your computer** (Chrome, Edge and other Chromium browsers) or **as a zip download** (every browser). In folder mode even very large accounts work, an interrupted export continues where it stopped, and a later export only downloads documents that changed.

Duplicate titles get numbered (`Notes`, `Notes (2)`), titles in any language are kept, and everything that could not be exported is listed in `_export-report.md`.

Not included: chats without a document, the recycle bin and the starred folder.

## Get started

1. Get your access token from [quip.com/dev/token](https://quip.com/dev/token).
2. Paste it into the [Quip Exporter](https://mindactuate.github.io/quip-exporter/) and choose a folder.
3. Keep the tab open until the export is finished. Quip allows 750 requests per hour, so large accounts take several hours.

## Your token and your documents

Quip does not allow websites to call its API directly. The requests therefore go through a small relay on Cloudflare ([code](cloudflare_cors-proxy-2.js)). It passes your token and your documents on between Quip and your browser and does not store or log them. When you are done, generate a new token on quip.com: this makes the old one invalid.

<img src="/public/Video_Quip-Exporter.gif">

## About me and ref to Github

My name is [Daniel Gruner](https://danielgruner.com), I am a software engineer from Germany. Find me at Github under [github.com/mindactuate](https://github.com/mindactuate) or at dev.to under [dev.to/mindactuate](https://dev.to/mindactuate).

Questions or feedback? Please use my [contact form](https://mindactuate.com/contact#form).

## Donating and a star

[<img src="/public/icon_donate.png" width=128>](https://www.paypal.me/mindactuate)

This app is a lot of work. Please consider donating just a little. :) You can [paypal me](https://www.paypal.me/mindactuate). That´s an effort of 5 seconds.

Further I would be very happy about a Github star from you. :)

## Tech Stack

- [Quip](https://quip.com/) the "thing" it's all about
- [ReactJS](https://react.dev/) and [Vite](https://vite.dev/)
- [react-easy-state](https://github.com/RisingStack/react-easy-state), an amazing simple state management tool for ReactJS
- [Cloudflare workers](https://workers.cloudflare.com/) for the CORS proxy
- [file-saver](https://github.com/eligrey/FileSaver.js)
- [JSZip](https://stuk.github.io/jszip/)
- [turndown](https://github.com/domchristie/turndown) with [turndown-plugin-gfm](https://www.npmjs.com/package/@joplin/turndown-plugin-gfm) for tables

## Development

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm start        # dev server
npm test         # tests (vitest)
npm run build    # production build into ./build, with prerendered pages
npm run deploy   # manual publish of ./build to GitHub Pages
```

Every push to `master` is tested, built and published to GitHub Pages automatically
by the workflow in `.github/workflows/deploy.yml`. Pull requests are only tested and built.
