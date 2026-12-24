# Kinds of fault that an earlier check missed (gym-log)

Go through every line. Write one word for each in the result under `Tried without a fault` or `Not checked`: run, or
does not apply. When a checker finds a fault that the first check missed, one line for its KIND goes here.

- Other readers of a changed function. List every place that calls it (Grep), then test each screen that shows the
  result. A change to how Progress reads sets also changed the coach's next load (PR 432).
- A damaged copy of a stored value, on the phone and in the sheet, against a good copy on the other side (PR 401).
- A saved value that lives on one phone only: open a second phone, or sign out and in, then undo (PR 468).
- A button that is drawn again while a finger is on it: press for 300 ms, not only click() (PR 428).
- A name rule (a word in an exercise name): run it over every name in exercises.js and read the hits (PR 428).
- An open window or an unsent entry when the app reads the sheet again: save after the read, then look at the phone and
  the sheet (PRs 391, 427).
- A full-screen layer after it ends: can every button under it be tapped (PR 390)?
- Impossible input in each new box: -20, 0, 99999, text (PR 396).
- A real training habit that looks like a mistake: warm-up sets, drop sets, one light day (PR 490).
- Coach view (a coach opens another person's sheet): does it write into the coach's own record on the phone or in the
  coach's own sheet (PR 401)?
- The two days when the clock changes: count days and weeks over the last Sunday of October and of March (PR 401).
- A friend's phone (not the owner's) with no signal: does each note, report or save arrive when the signal is back
  (PR 426)?
- A one-time move of saved data: is the move and its "done" mark one write? Stop the app between the two, open it again,
  and look if the data moves a second time (PR 406).
