/* Kyle 19 Dec: the live app.js has no comments (app.js was at its 345 KB gzip budget). The deploy step and the
   speed budget test both run this, so the test measures the file people download. Code and names stay as written.
   22 Dec: line breaks and indents go too (about 25 KB less gzip). The live file is then a few very long lines, so an
   error report gives a column: run this on the same commit and read the code at that column.
   node tools/strip.js app.js _site/app.js   (needs esbuild: npm install --no-save esbuild@0.24.0) */
const fs = require('fs');
exports.strip = src => require('esbuild').transformSync(src, { loader: 'js', legalComments: 'none', charset: 'utf8', minifyWhitespace: true }).code;
if (require.main === module) fs.writeFileSync(process.argv[3], exports.strip(fs.readFileSync(process.argv[2], 'utf8')));
