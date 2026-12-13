/* Gym Nut scoring constants (1.37.0). Every number here is a PLACEHOLDER until the research thread
   "Research: Rep curves, calves and variants" delivers its file in Strength Standards/_working. Swap the values,
   keep the shape. app.js reads only window.GN_RULES; nothing else in the app hard-codes these numbers.
   placeholder: true makes the app show "provisional" next to an estimated 1RM range. */
window.GN_RULES = {
  placeholder: true,
  // e1RM (feedback item 5, agreed 13 Dec 14:12)
  e1: {
    // L1: reps in reserve added to reps. Full credit up to 2 RIR; each RIR from 3 to 5 adds this much more; above 5 adds nothing.
    rirFull: 2, rirPart: 0.25, rirMax: 5,
    // L2: per-lift curves. 1RM = load x (1 + (reps - 1) / k). Larger k = more reps per % of 1RM (lower body, machines).
    // Classes: barbell/dumbbell upper body, lower body, machines and cables. Machines borrow the nearest curve.
    k: { upper: 29, lower: 35, machine: 33, machineLower: 37 },
    // taper: reps above taperAt count this fraction each; total counted reps never above maxReps
    taperAt: 12, taperRate: 0.5, maxReps: 30,
    // L3: soft ceiling. Above ceilAt x the record for the lift at this bodyweight, each counted rep after the first adds perRepKg.
    ceilAt: 0.9, perRepKg: 1.5,
    // confidence of one set: spread (fraction of the estimate) = base + perRep x (counted reps - 1) + perRir x RIR above 2 (+ noRir if RIR blank)
    sd: { base: 0.02, perRep: 0.006, perRir: 0.02, noRir: 0.03 },
    // blend: sets within this fraction of the best estimate in the window count, weighted by 1 / spread^2
    near: 0.9, halfLife: 7
  },
  // calves (feedback item 2, agreed 13 Dec 14:15): standing calf raise load = machine + bodyweight.
  // calf.M / calf.F: rows like standards.js (bodyweight 50..140 kg, Beginner..Elite, total kg incl. bodyweight).
  // Until the research table arrives (null), the app builds one from the old machine-only table: row x scale + bodyweight,
  // scale rising from 1 at Beginner to topScale at Elite (a much higher top end).
  calf: { M: null, F: null, scale0: 1, topScale: 1.35, grade: "D",
    // a muscle with no calf lift logged takes this fraction of the leg press / hack squat score as a striped estimate
    fromLegs: 1.0 },
  // machine dips (seated dip machine): total kg on the machine, no bodyweight. Placeholder = dip table (bodyweight + added) x factor.
  machineDip: { factor: 1.0, grade: "D" },
  // lift variants (feedback item 11): own table = parent table x ratio. Keys match the variant tag ids in app.js.
  variants: {
    bench: { paused: 0.96, closegrip: 0.92, larsen: 0.93, spoto: 0.93, feetup: 0.95, tempo: 0.85, pin: 0.95, board: 1.05 },
    squat: { paused: 0.9, tempo: 0.82, box: 0.97, pin: 0.88, highbar: 0.97, lowbar: 1.0 },
    deadlift: { paused: 0.9, deficit: 0.92, block: 1.05, sumo: 1.0, conventional: 1.0, tempo: 0.85 },
    ohp: { paused: 0.95, pushpress: 1.15, seated: 0.95 },
    any: { paused: 0.93, tempo: 0.85, closegrip: 0.93, widegrip: 0.97 }
  }
};
