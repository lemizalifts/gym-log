# How cards/ is made

cards/ holds every card piece Kyle accepted in the Card Lab. It is made from the lab build, not written by hand.

1. Restore the lab build from the newest card backup in project files ("App motion/_working/card-lab/wave56-lab2/", `tar xzf <file> -C /`).
2. Build the lab with markers in place of the card text: `CARD_EXPORT=1 python3 /tmp/cl/build5.py`, then rename
   `/home/user/cardlab5/index.html` to `export.html` (sentinel.py is the marker step that `final.py` runs in this mode).
3. `python3 tools/cards/export.py` picks the accepted pieces (the YES list plus the decided picks named in it).
4. Serve /home/user/cardlab5 on port 8765 and run `node tools/cards/prune.js`: it keeps only the CSS the pieces use and scopes it under `.gcard`.
5. `python3 tools/cards/assemble.py` writes cards/pieces.json, cards/cards.css and copies the pictures and effect pages.
6. `node tools/test/cases/cards-hidden.js` checks the result.
