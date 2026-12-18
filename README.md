# drive-download

**English** | [Español](README.es.md)

Download a view-only Google Drive PDF to your computer, with every page at the highest resolution the Drive viewer offers.

**Website (in Spanish):** https://ag-hp.github.io/drive-download/

## What it does

1. Paste the link to the PDF.
2. Press **Descargar** (Download).
3. The PDF is saved to your downloads folder. There is nothing to install and no sign-in.

## How it gets the file

When you open a PDF in Drive, the viewer does not show you the original file: it sends you an image of each page. The website asks for those same images and joins them into a new PDF.

![Animated diagram: your browser sends the file ID to the server, the server opens the Google Drive viewer, the pages come back as images and your browser joins them into a PDF](docs/how-it-works.en.svg)

1. **The website** (`app.js`) takes the file ID from the link and sends it to the server.
2. **The server** (`server/worker.js`) opens the Drive viewer like any visitor, without an account, and finds out how many pages there are and their maximum width.
3. The website asks for the pages at that width, up to four at a time, and the server passes them along.
4. **Your browser** (`pdf.js`) builds the PDF. PNG image data is copied as it is, without compressing it again, so no quality is lost.

## Why it works this way

- **Why it needs a server:** for security, browsers do not let a website read data from another site unless that site allows it (CORS), and Drive does not. The server is a Cloudflare Worker that acts as a go-between.
- **Why images and not the original:** whoever shares a view-only file can turn off its download. The viewer's images are what Drive does show to anyone with the link.
- **Why the PDF is built in your browser:** this way the server only passes the pages along and does not need to store anything.

## Limits

- The file must be shared with "Anyone with the link". It does not open private files or get around access permissions.
- The text in the PDF cannot be selected or searched, because each page is an image.
- The maximum quality is whatever the Drive viewer offers, which depends on the file.
- If Google changes its viewer, this may stop working.

## Privacy

The pages pass through the server, but its code does not store them or log the links. The server only connects to Google Drive and rejects requests coming from other websites.

## Run your own copy

1. Fork the repository and turn on GitHub Pages for the `main` branch.
2. In `server/worker.js`, set `SITE` to your website's address without the path (for example, `https://user.github.io`).
3. Deploy the server to your Cloudflare account:

   ```bash
   cd server
   npx wrangler login
   npx wrangler deploy
   ```

4. In `app.js`, set `SERVER` to the address printed by the last command.

## Responsible use

Only use it with documents you have permission to save, and respect copyright and the terms set by whoever shares them. This is an independent project, not affiliated with Google. Google Drive is a trademark of Google LLC.

## License

[MIT](LICENSE): you can use, modify and share this code, including commercially, as long as you keep the license notice. The license covers the code, not the documents you download.
