# Patch notes for the next version

A pull request with a change users can see adds ONE file here: `notes-next/<branch-name>.txt`, holding one short
plain sentence (Kyle 18 Dec: "better explanation using less words"; no fixes or backend work).

Do not edit the version in `config.js`, `index.html`, `sw.js`, or the `GN_PROG_V`, `GN_TT_V` and `GN_FR_V` lines in `prog.js`, `tt.js` and `fr.js` (an older open page compares them with its own version to know it must reload), and do not add rows to `PATCH_NOTES` by hand.
When the change reaches main, the Deploy workflow runs `tools/stamp.js`: it sets the next version (a title that starts
with `fix` raises the last number, anything else the middle one), adds the notes to `PATCH_NOTES`, deletes these
files and commits the result to main.
