'use strict';
// Run against a local copy of the CURRENT staging directory, not the older ZIP.
// The output contains only the overlay files and an updated staging index.
const fs = require('node:fs');
const path = require('node:path');

function prepare(html, app) {
  if (!/<meta\b(?=[^>]*\bname=["']robots["'])(?=[^>]*\bcontent=["'][^"']*\bnoindex\b)[^>]*>/i.test(html) ||
      !/Staging build/i.test(html) || !/Seller Profit Intelligence/i.test(html)) {
    throw Error('Expected a noindex Seller Profit staging page.');
  }
  if (!/id=["']content["']/.test(html) || !/<\/head>/i.test(html) || !/<\/body>/i.test(html) ||
      !['calcForm','calcOut','kpi-label','kpi-value','adCost','price'].every(key => app.includes(key))) {
    throw Error('Dashboard markup changed. Check the current controls before preparing this overlay.');
  }
  if (/profit-overview\.(css|js)/.test(html)) throw Error('The staging page already includes an overlay.');
  return html
    .replace(/<\/head>/i, '<link rel="stylesheet" href="profit-overview.css">\n</head>')
    .replace(/<\/body>/i, '<script src="profit-overview.js"></script>\n</body>');
}

module.exports = { prepare };
if (require.main === module) {
  const [, , input, output] = process.argv;
  if (!input || !output) throw Error('Usage: node prepare-staging.cjs <current-staging-copy> <new-output-directory>');
  const read = file => fs.readFileSync(path.join(input, file), 'utf8');
  const updated = prepare(read('index.html'), read('app.js'));
  fs.mkdirSync(output); // must not already exist
  for (const name of ['profit-overview.css', 'profit-overview.js']) {
    fs.copyFileSync(path.join(__dirname, name), path.join(output, name), fs.constants.COPYFILE_EXCL);
  }
  fs.writeFileSync(path.join(output, 'index.html'), updated, {flag: 'wx'});
}
