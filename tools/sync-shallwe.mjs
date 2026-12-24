// Builds the app's ShallWe tab from the website's guide page, so the two never drift apart (Hannah, Dec 22, 2026: the app's ShallWe was far behind).
// Run after any change to the website's guide page:  node tools/sync-shallwe.mjs ../hermitage_house
// It copies the website's own files into www/shallwe/ unchanged, and writes www/shallwe.html from the page's own sections.
// It also writes www/walks-saved.js, the walk times a phone shows before it has reached the site, from the website's one list (src/walks.js).
// Never edit those by hand: change the website, then run this. What is only for the app lives in www/shallwe-app.js and www/shallwe-app.css.
// Guests get a change here only with a new app build. The places themselves come live from the site and need no build.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const www = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'www');
const site = path.join(process.argv[2] || '../hermitage_house', 'public');
const FILES = ['site.css', 'places.css', 'hh-back.js', 'geo.js', 'guide.js', 'evening.js'];
fs.mkdirSync(path.join(www, 'shallwe'), { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(site, f), path.join(www, 'shallwe', f));
fs.copyFileSync(path.join(site, 'stay-weeks.js'), path.join(www, 'stay-weeks.js'));   // My Stay uses this one too

const { walksJson } = await import(pathToFileURL(path.resolve(site, '..', 'src', 'walks.js')));
fs.writeFileSync(path.join(www, 'walks-saved.js'), `// Made by tools/sync-shallwe.mjs from the website's list of walk times. Do not edit by hand.
var WALKS_FALLBACK = ${JSON.stringify(walksJson().stops, null, 1)};
`);

const html = fs.readFileSync(path.join(site, 'guide.html'), 'utf8');
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('guide.html has changed shape: ' + from); return html.slice(a, b + to.length); };
fs.writeFileSync(path.join(www, 'shallwe.html'), `<!doctype html>
<!-- Made by tools/sync-shallwe.mjs from the website's guide page. Do not edit by hand. -->
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>ShallWe</title>
<link rel="stylesheet" href="shallwe/site.css"><link rel="stylesheet" href="shallwe/places.css"><link rel="stylesheet" href="shallwe-app.css"></head>
<body class="swbrand places">
${cut('<svg width="0" height="0"', '</svg>')}
${cut('<main>', '</main>')}
<script src="app.js"></script><script src="shallwe-app.js"></script><script src="shallwe/hh-back.js"></script><script src="shallwe/geo.js"></script><script src="stay-weeks.js"></script><script src="shallwe/guide.js"></script><script src="shallwe/evening.js"></script>
</body></html>
`);
console.log('ShallWe tab built from', site);
