/* Kyle 19 Dec: the live app.js has no comments (app.js was at its 345 KB gzip budget). The deploy step and the
   speed budget test both run this, so the test measures the file people download. Code and names stay as written.
   node tools/strip.js app.js _site/app.js   (needs esbuild: npm install --no-save esbuild@0.24.0) */
const fs = require('fs');
exports.strip = src => require('esbuild').transformSync(src, { loader: 'js', legalComments: 'none', charset: 'utf8' }).code;
if (require.main === module) fs.writeFileSync(process.argv[3], exports.strip(fs.readFileSync(process.argv[2], 'utf8')));
