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
