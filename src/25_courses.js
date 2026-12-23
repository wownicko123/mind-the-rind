if (typeof require !== 'undefined' && typeof courseKit === 'undefined') Object.assign(globalThis, require('./20_kit.js'));
/* ------------------------------------------------------------------ *
 *  THE COURSES - one function per level, built from the course kit.
 *  par is a brisk time in seconds; it sets the ratings.
 * ------------------------------------------------------------------ */
const LEVELS = [
  { id: 'cheddar', name: 'Morning Cheddar', about: 'Planks, crackers, lifts and a mousetrap.', sky: 'morning', cheese: 'cheddar', par: 118, make: morningCheddar },
  { id: 'leicester', name: 'Red Leicester Sunset', about: 'Butter, rolling pins and a very keen toaster.', sky: 'sunset', cheese: 'leicester', par: 82, make: leicesterSunset },
  { id: 'brie', name: 'Brie Cold Outside', about: 'Ice, gusts and a climb round a candle.', sky: 'snow', cheese: 'brie', par: 85, make: brieCold },
  { id: 'stilton', name: 'Midnight Stilton', about: 'Swinging cheeses, vanishing planks and the moon.', sky: 'night', cheese: 'stilton', par: 95, make: midnightStilton },
  { id: 'edam', name: 'Great Balls of Edam', about: 'Things roll at you. Then something very large rolls after you.', sky: 'storm', cheese: 'edam', par: 92, make: ballsOfEdam },
  { id: 'dip', name: 'Lucky Dip', about: 'A course nobody has ridden before.', sky: 'morning', cheese: 'cheddar', par: 80, dip: true },
];

/* 1. The original. Its layout is fixed: best times depend on it. */
function morningCheddar(k) {
  const { gate, deck, row, arc, crumb, at, node, slats, corner, crackers, round, bend, lift, ring, seesaw, trap, bigTrap, finale, cur, nav } = k;
  gate('The Cheeseboard', 'Hop the gaps and pick up the crumbs.', { back: 2.6 }).place(deck(9, 15, { trim: T.yellow }));
  for (const f of [6.5, 4, 1.5]) crumb(at(-f));
  arc(1, 1.5); deck(7.5, 9, { gap: 1.5, trim: T.yellow });
  arc(3, 2.5, 0, -0.3); deck(7, 9, { gap: 2.5, dy: -0.3, trim: T.blue });
  arc(3, 3, 0, 0.3); deck(6.5, 9, { gap: 3, dy: 0.3, trim: T.red });

  arc(3, 3.2);
  gate('Mind the Slats', 'Keep your speed up and the wheel rolls right over the small gaps.').place(deck(6.5, 8, { gap: 3.2, trim: T.blue }));
  for (let i = 0; i < 9; i++) { deck(3.8, 1.15, { gap: i ? 0.5 + (i % 3) * 0.07 : 0.5, kind: 'slat', trim: T.blue, quiet: true }); if (i % 2) { node(at(-0.5)); crumb(at(-0.55)); } }
  deck(5.5, 5.5, { gap: 0.55, trim: T.blue });
  for (let i = 0; i < 8; i++) { const e = i ? (i % 2 ? 0.55 : -0.55) : 0.3; deck(2.7, 1.2, { gap: 0.56, dx: e, kind: 'slat', trim: T.blue, quiet: true }); node(at(-0.6)); if (i % 2) crumb(at(-0.6)); }
  deck(8, 8, { gap: 0.55, dx: -0.3, trim: T.blue }); corner(-1);

  arc(3, 2.8);
  gate('Hopscotch', 'Lean in the air to line up the next landing.').place(deck(6.5, 8, { gap: 2.8, trim: T.red }));
  [[2.7, -1.6, 0.4], [2.8, 2.4, 0.4], [3, -2.4, 0.45], [3.1, 2.2, 0.35], [3.2, -1.4, -0.6]].forEach(([g, dx, dy], i) => { arc(2, g, dx, dy, 1.2); deck(4.6, 5.4, { gap: g, dx, dy, trim: [T.yellow, T.red, T.green, T.red, T.yellow][i] }); });
  arc(3, 3.6, 0.6, -0.5, 1.2); deck(8, 8, { gap: 3.6, dx: 0.6, dy: -0.5, trim: T.red }); corner(1);

  arc(3, 2.6);
  gate('Cream Crackers', 'They snap. Do not hang about.').place(deck(6.5, 8, { gap: 2.6, trim: T.green }));
  crackers([[1.7, 0, 0], [1.8, 0.8, 0.1], [1.9, 1.1, 0.15], [1.9, 0.4, 0.15], [2, -0.8, 0.1], [2, -1.2, -0.1], [2.1, -0.6, -0.2], [2.2, 0, 0]]);
  arc(3, 2.4); deck(8, 7, { gap: 2.4, trim: T.green });

  gate('The Tightrope', 'Ease off, small taps, look where you want to go.').here();
  deck(2.0, 11, { gap: 0, kind: 'beam', trim: T.plum }); row(4);
  round(2.7, { gap: -0.2, trim: T.plum }); bend(-0.7);
  deck(1.8, 9, { gap: 0, kind: 'beam', trim: T.plum }); row(3);
  arc(3, 2.4); deck(1.9, 8, { gap: 2.4, kind: 'beam', trim: T.plum }); row(2);
  round(2.7, { gap: -0.2, trim: T.plum }); bend(1.0);
  deck(1.7, 9, { gap: 0, kind: 'beam', trim: T.plum, pitch: 0.12 }); row(3);

  arc(2, 2.2);
  gate('Balloon Lifts', 'Wait for the deck to swing to you, then hop.').place(deck(7, 8, { gap: 2.2, trim: T.yellow }));
  const ride = it => crumb([it.x, it.y, it.z], { ride: it });
  ride(lift(2.4, 0, 'side', 3, 5.6, 0)); arc(1, 2.4, 0, 0, 1.2);
  ride(lift(2.4, 0.3, 'up', 1.3, 4.6, 1)); arc(1, 2.5, 0, 0, 1.2);
  ride(lift(2.5, 0.3, 'side', 3.4, 5.2, 2.2, 4.8)); arc(2, 2.6, 0, 0, 1.2);
  deck(8, 8, { gap: 2.6, trim: T.yellow }); corner(1);

  arc(2, 2.4);
  gate('Lazy Susans', 'The boards turn. Let them carry you round, then hop off.').place(deck(6.5, 8, { gap: 2.4, trim: T.blue }));
  arc(1, 2);
  round(3.6, { gap: 2, spin: 0.6, trim: T.red, kind: 'susan' }); ring(4, 2.2, 0.6);
  round(3.6, { gap: 2.2, dx: 1.2, dy: 0.25, spin: -0.75, trim: T.yellow, kind: 'susan' }); ring(4, 2.2);
  round(3.3, { gap: 2.3, dx: -1.6, dy: 0.25, spin: 0.85, trim: T.blue, kind: 'susan' }); ring(4, 2, 0.6);
  arc(2, 2.6);

  gate('Seesaws', 'Roll up past the middle and your weight tips them.').place(deck(6.5, 8, { gap: 2.6, trim: T.green }));
  seesaw(2.1, 0, 0.55, T.green); seesaw(2.6, 0.8, 0.3, T.red);
  arc(2, 2.4, 0, -0.3); deck(8, 8, { gap: 2.4, dy: -0.25, trim: T.green }); corner(-1);

  arc(2, 2.4);
  trapAlley(k, 'Snap!', 'Steer round the little traps. Take the big one on purpose.', 2.4);
  bigTrap().land(9, 14, { trim: T.red });

  gate('The Big Drop', 'Flat out down the ramp, hop at the lip, aim for the mouse hole.').here();
  bigDrop(k);
}

/* a long deck with four small traps to weave between */
function trapAlley(k, name, tip, gap) {
  const { gate, deck, trap, nav, node, crumb, on } = k;
  const d = gate(name, tip).place(deck(7.5, 19, { gap, trim: T.red })); nav.pop();
  trap(d, 6.4, -1.5, 0.5); trap(d, 9.8, 1.7, -0.7); trap(d, 13.2, -1.1, 0.9); trap(d, 15.6, 2.2, 2.6);
  for (const [f, s] of [[3, 0.4], [6.4, 1.1], [9.8, -1.3], [13.2, 1.3], [16.5, 0.1], [18.7, 0]]) node(on(d, f - 9.5, s), { slow: true });
  for (const [f, s] of [[6.4, 1.1], [9.8, -1.3], [13.2, 1.3]]) crumb(on(d, f - 9.5, s));
  return d;
}
/* downhill, a kick at the end, and a leap to the finish */
function bigDrop(k, trim = T.yellow) {
  const { deck, row, nav, node, at, arc, finale } = k;
  deck(5, 20, { gap: 0, kind: 'ramp', pitch: -0.3, trim }); row(5); nav.splice(-2, 1);
  deck(5, 3, { gap: 0, kind: 'ramp', pitch: -0.08, trim, quiet: true });
  deck(5, 3.4, { gap: 0, kind: 'ramp', pitch: 0.2, trim, quiet: true }); node(at(-0.35), { jump: true });
  arc(5, 10.5, 0, -1.2, 2.7); finale({ gap: 10.5, dy: -1.6 });
}

/* 2. Butter, rolling pins and a very keen toaster. */
function leicesterSunset(k) {
  const { gate, deck, row, arc, corner, round, bend, pin, toast, seesaw, node, at, nav, finale, slats, ring } = k;
  gate('Golden Hour', 'Longer gaps this time. Take a proper run at them.', { back: 2.6 }).place(deck(8, 14, { trim: T.red })); row(3);
  arc(3, 3.2); deck(6.5, 10, { gap: 3.2, trim: T.yellow }); row(2);
  arc(3, 3.8, 0, 0.3); deck(6, 10, { gap: 3.8, dy: 0.3, trim: T.red }); row(2);
  arc(3, 4.4, 0, -0.5); deck(6, 10, { gap: 4.4, dy: -0.5, trim: T.yellow }); row(2);

  arc(2, 3);
  gate('Butter Side Up', 'Butter is slippery. Steer early and brake early.').place(deck(6.5, 8, { gap: 3, trim: T.yellow }));
  deck(6, 14, { gap: 1.8, skin: 'butter', trim: T.yellow }); row(4);
  arc(2, 2.4); deck(6, 6, { gap: 2.4, trim: T.red });
  deck(5.4, 15, { gap: 1.8, dx: 1.2, skin: 'butter', trim: T.yellow }); row(4, -0.8);
  arc(2, 2.4, -0.6); deck(8, 8, { gap: 2.4, dx: -0.6, trim: T.yellow }); corner(-1);

  arc(2, 2.6);
  gate('Rolling Pins', 'Hop the pins as they come at you.').place(deck(6.5, 8, { gap: 2.6, trim: T.green }));
  const a = deck(5.6, 20, { gap: 2.4, trim: T.green }); pin(a, { mid: 1, range: 4.5, period: 6 }); row(4);
  arc(2, 2.6); const b = deck(5.2, 18, { gap: 2.6, trim: T.blue }); pin(b, { mid: -2.5, range: 3, period: 4.8 }); pin(b, { mid: 4.4, range: 2.6, period: 4.4, phase: 2.4 }); row(4);
  arc(2, 2.6); deck(6, 7, { gap: 2.6, trim: T.green });

  arc(2, 2.4);
  gate('Pop-up Toast', 'Roll onto the toast, hold on, and it throws you up.').place(deck(6.5, 8, { gap: 2.4, trim: T.blue }));
  toast(3).land(6, 7.5, { trim: T.blue }); toast(3).land(6, 7.5, { trim: T.plum }); toast(3).land(8, 8, { trim: T.blue }); corner(1);

  arc(2, 2.4);
  gate('The Long Slide', 'All downhill on butter. Point it early and let it run.').place(deck(6.5, 8, { gap: 2.4, trim: T.yellow }));
  deck(6.2, 15, { kind: 'ramp', pitch: -0.2, skin: 'butter', trim: T.yellow }); row(4); deck(6.2, 4, { trim: T.yellow });
  arc(3, 3.6, 0, -0.9, 1.2); deck(6.2, 5, { gap: 3.6, dy: -0.9, trim: T.red }); deck(6.2, 15, { kind: 'ramp', pitch: -0.2, skin: 'butter', trim: T.yellow }); row(4); deck(6.6, 11, { trim: T.red });

  arc(2, 2.8);
  gate('Butterfingers', 'Pins on butter. Good luck.').place(deck(6.5, 8, { gap: 2.8, trim: T.plum }));
  const c = deck(6.2, 18, { gap: 1.9, skin: 'butter', trim: T.yellow }); pin(c, { mid: 1.5, range: 3.2, period: 6 }); row(4);
  arc(2, 2.2); round(3.6, { gap: 2.2, spin: 0.5, trim: T.red, kind: 'susan' }); ring(4, 2.2); arc(2, 2.4);
  const e = deck(5.8, 16, { gap: 2.4, trim: T.plum }); pin(e, { mid: -1, range: 3.4, period: 5 }); row(3);

  arc(2, 2.6);
  gate('Last Slice', 'One more pop, then flat out for the mouse hole.').place(deck(6.5, 8, { gap: 2.6, trim: T.red }));
  toast(3).land(6, 8, { trim: T.red }); bigDrop(k, T.red);
}

/* 3. Ice, gusts, and a climb round a candle. */
function brieCold(k) {
  const { gate, deck, row, arc, corner, round, bend, wind, spiral, lift, crumb, slats, ring, finale, node, at, nav, seesaw } = k;
  gate('First Frost', 'Mind the patches of snow. The planks still grip.', { back: 2.6 }).place(deck(8, 14, { trim: T.blue })); row(3);
  arc(3, 2.8); deck(6.5, 9, { gap: 2.8, trim: T.blue }); row(2);
  slats(6, 3.6, 1.15, { trim: T.blue });
  deck(6.5, 8, { gap: 0.56, trim: T.red }); row(2);

  arc(2, 2.6);
  gate('Black Ice', 'Turn in early and let it drift round.').place(deck(6.5, 8, { gap: 2.6, trim: T.blue }));
  deck(7, 13, { gap: 1.6, skin: 'ice', trim: T.blue }); row(4);
  round(4.4, { gap: -0.1, skin: 'ice', trim: T.plum }); ring(4, 2.6); bend(-0.8);
  deck(6, 12, { gap: 0, skin: 'ice', trim: T.blue }); row(3);
  arc(2, 2.4); deck(6.5, 7, { gap: 2.4, trim: T.red });
  round(4.4, { gap: 0, skin: 'ice', trim: T.plum }); bend(0.8); deck(6, 10, { skin: 'ice', trim: T.blue }); row(3);

  arc(2, 2.6);
  const w0 = gate('Crosswind', 'Watch the windsock. In the air, lean into the gust.').place(deck(7, 8, { gap: 2.6, trim: T.yellow }));
  for (const [g, dx] of [[3.2, 0.6], [3.4, -0.6], [3.6, 0.8]]) { arc(2, g, dx); deck(6, 8, { gap: g, dx, trim: T.yellow }); row(2); }
  arc(2, 3.4); const w1 = deck(8, 8, { gap: 3.4, trim: T.yellow }); wind(w0, w1, 5.5); corner(1);

  arc(2, 2.4);
  gate('Round the Candle', 'Round and up. Keep a steady lean on.').place(deck(6.5, 8, { gap: 2.4, trim: T.red }));
  deck(3.6, 5, { gap: 0, trim: T.red });
  k.candle = spiral(30, 0.185, { trim: T.red }); node(at(-0.6));
  deck(6.5, 7, { gap: 0.4, trim: T.red });

  arc(2, 2.4);
  gate('Toboggan Run', 'Ice all the way down. Steer with your landings.').place(deck(6.5, 8, { gap: 2.4, trim: T.green }));
  deck(6.4, 16, { kind: 'ramp', pitch: -0.2, skin: 'ice', trim: T.green }); row(4); deck(6.4, 4, { trim: T.green });
  arc(3, 3.4, 0.8, -0.8, 1.2); deck(6.4, 5, { gap: 3.4, dx: 0.8, dy: -0.8, trim: T.red }); deck(6.4, 16, { kind: 'ramp', pitch: -0.2, skin: 'ice', trim: T.green }); row(4); deck(6.8, 10, { trim: T.red });

  arc(2, 2.6);
  gate('Frozen Lifts', 'They swing wide up here. Wait for the deck to come to you.').place(deck(7, 8, { gap: 2.6, trim: T.blue }));
  const ride = it => crumb([it.x, it.y, it.z], { ride: it });
  ride(lift(2.4, 0, 'side', 2.4, 6, 0, 5.4)); arc(1, 2.4, 0, 0, 1.2); ride(lift(2.4, 0.2, 'fore', 1.0, 4.4, 1, 5.2)); arc(1, 2.8, 0, 0, 1.2); ride(lift(2.8, 0.2, 'side', 2.8, 5.6, 2, 5.2)); arc(2, 2.6);
  deck(8, 8, { gap: 2.6, trim: T.blue }); corner(-1);

  arc(2, 2.4);
  gate('Home for Tea', 'Down the last slope and in out of the cold.').place(deck(6.5, 8, { gap: 2.4, trim: T.red })); bigDrop(k, T.blue);
}

/* 4. Lanterns, hanging cheeses, planks of light, and the moon. */
function midnightStilton(k) {
  const { gate, deck, row, arc, corner, swing, blinks, crackers, lift, crumb, bigTrap, moon, finale, node, at, round, bend, slats } = k;
  gate('Lamplight', 'Follow the lanterns.', { back: 2.6 }).place(deck(8, 14, { trim: T.plum })); row(3);
  arc(3, 3.4); deck(6, 9, { gap: 3.4, trim: T.plum }); row(2);
  arc(3, 3.6, 1.2, 0.4); deck(5.6, 9, { gap: 3.6, dx: 1.2, dy: 0.4, trim: T.blue }); row(2);
  arc(3, 3.8, -1.4, 0.3); deck(6, 9, { gap: 3.8, dx: -1.4, dy: 0.3, trim: T.plum }); row(2);

  arc(2, 2.6);
  gate('Hanging Cheeses', 'Wait for the swing, then roll through behind it.').place(deck(6.5, 8, { gap: 2.6, trim: T.yellow }));
  const a = deck(3.4, 15, { gap: 0, trim: T.yellow }); swing(a, { mid: 0.5, period: 3.4 }); row(3);
  arc(2, 2.4); const b = deck(3.4, 19, { gap: 2.4, trim: T.yellow }); swing(b, { mid: -3.5, period: 3.2, phase: 1 }); swing(b, { mid: 4.2, period: 3.4, phase: 2.6 }); row(4);
  arc(2, 2.4); deck(8, 8, { gap: 2.4, trim: T.yellow }); corner(1);

  arc(2, 2.4);
  gate('Now You See It', 'Planks of light come in a wave. Go as the first one brightens.').place(deck(6.5, 8, { gap: 2.4, trim: T.blue }));
  blinks([[2.3], [2.2], [2.2, 0.8], [2.2, 0.6], [2.2, -0.6]]);
  arc(2, 2.3); deck(6, 8, { gap: 2.3, trim: T.blue });
  blinks([[2.3], [2.2, -0.8, 0.2], [2.2, -0.8, 0.2], [2.2, 0.6, 0.2], [2.2, 0.8, 0.2], [2.2, 0, 0]], { phase: 0.4 });
  arc(2, 2.3); deck(6.5, 7, { gap: 2.3, trim: T.blue });

  arc(2, 2.6);
  gate('Domino Crackers', 'Touch the first and they all go, one after another. Do not stop.').place(deck(6.5, 8, { gap: 2.6, trim: T.green }));
  crackers([[1.7, 0, 0], [1.6, 0.4, 0], [1.6, 0.8, 0.1], [1.7, 0.4, 0.1], [1.7, -0.4, 0.1], [1.7, -0.8, 0], [1.7, -0.6, 0], [1.8, 0, -0.1], [1.8, 0.4, -0.1], [1.8, 0, 0]], 0.86);
  arc(2, 2.2); deck(8, 8, { gap: 2.2, trim: T.green }); corner(-1);

  arc(2, 2.4);
  gate('Night Flights', 'Balloons first, then something to dodge.').place(deck(7, 8, { gap: 2.4, trim: T.red }));
  const ride = it => crumb([it.x, it.y, it.z], { ride: it });
  ride(lift(2.4, 0.1, 'up', 0.9, 5.2, 0)); arc(1, 2.4, 0, 0, 1.2); ride(lift(2.4, 0.2, 'side', 2.2, 6.2, 1.4, 5.4)); arc(1, 2.6, 0, 0, 1.2);
  const c = deck(5, 16, { gap: 2.6, trim: T.red }); swing(c, { mid: 1, period: 3.2, phase: 0.6 }); row(3);

  arc(2, 2.4);
  gate('Snap in the Dark', 'Take the trap. It is a long way up.').place(deck(6.5, 9, { gap: 2.4, trim: T.plum }));
  bigTrap().land(8, 12, { trim: T.plum });

  gate('Moon Landing', 'Light as a crumb up here. Small hops go a very long way.').here();
  for (const [g, dx, dy] of [[8.5, 0, 0.5], [9.5, 1.5, 0.8], [10, -1.5, 0.8]]) { arc(4, g, dx, dy, 2.6); round(4.2, { gap: g, dx, dy, trim: T.blue }); }
  arc(4, 9.5, 0, -0.4, 2.8); finale({ gap: 9.5, dy: -0.6 }); moon(0.42);
}

/* 5. Things roll at you, and then something very large rolls after you. */
function ballsOfEdam(k) {
  const { gate, deck, row, arc, corner, balls, chase, crackers, swing, toast, pin, round, bend, seesaw, bigTrap, finale, node, at, nav, slats, blinks } = k;
  gate('Red Sky in the Morning', "Shepherd's warning.", { back: 2.6 }).place(deck(8, 14, { trim: T.red })); row(3);
  arc(3, 3.4); const p = deck(6, 18, { gap: 3.4, trim: T.red }); pin(p, { mid: 2.6, range: 3, period: 5.2 }); row(3);
  arc(3, 3.6, 0.8); deck(6, 9, { gap: 3.6, dx: 0.8, trim: T.plum }); row(2);

  arc(2, 2.6);
  gate('Avalanche', 'Edams incoming. Dodge them or hop them.').place(deck(7, 8, { gap: 2.6, trim: T.yellow }));
  const a = deck(6.6, 22, { gap: 0, kind: 'ramp', pitch: 0.13, trim: T.yellow }); balls(a, { n: 4, every: 1.9, speed: 4.6 }); row(4); deck(7, 7, { gap: 0, trim: T.yellow });
  const b = deck(6.4, 24, { gap: 0, kind: 'ramp', pitch: 0.13, trim: T.yellow }); balls(b, { n: 5, every: 1.6, speed: 5, phase: 1, lanes: [1.5, -1.4, 0.3, -1.7, 1] }); row(4); deck(8, 8, { gap: 0, trim: T.yellow }); corner(1);

  arc(2, 2.4);
  gate('Tip and Pop', 'Tip it, pop it, land it.').place(deck(6.5, 8, { gap: 2.4, trim: T.green }));
  seesaw(2.1, 0, 0.55, T.green); arc(2, 2.4, 0, -0.3); deck(6, 7, { gap: 2.4, dy: -0.25, trim: T.green });
  toast(3).land(8, 8, { trim: T.green }); corner(-1);

  arc(2, 2.4);
  gate('Something Behind You', 'When its shadow reaches you, hurry up.').place(deck(8, 10, { gap: 2.4, trim: T.red }));
  const from = nav.length - 2;
  deck(6.4, 16, { kind: 'ramp', pitch: -0.10, trim: T.red }); row(3); deck(6.4, 5, { trim: T.red });
  arc(2, 2.6, 0, -0.3); deck(6.4, 12, { gap: 2.6, dy: -0.3, trim: T.yellow }); row(3); round(4, { gap: -0.1, trim: T.plum }); bend(0.45);
  deck(6, 14, { kind: 'ramp', pitch: -0.10, trim: T.red }); row(3); deck(6, 5, { trim: T.red });
  arc(2, 2.8, 0, -0.3); deck(6, 12, { gap: 2.8, dy: -0.3, trim: T.yellow }); row(3); round(4, { gap: -0.1, trim: T.plum }); bend(-0.45);
  deck(6, 14, { trim: T.red }); row(3); const to = nav.length - 1; deck(9, 9, { gap: 0, trim: T.red }); corner(1); chase(from, to, { start: 5 });

  arc(2, 2.4);
  gate('Falling Dominoes', 'Same as before, only bendier.').place(deck(6.5, 8, { gap: 2.4, trim: T.green }));
  crackers([[1.7], [1.7, 0.2, 0, -0.16], [1.7, 0.2, 0, -0.16], [1.7, 0.2, 0, -0.16], [1.7], [1.7, -0.2, 0, 0.16], [1.7, -0.2, 0, 0.16], [1.7, -0.2, 0, 0.16], [1.8]], 0.9);
  arc(2, 2.2); deck(6.5, 8, { gap: 2.2, trim: T.green });

  arc(2, 2.4);
  gate('Nerves of Steel', 'Narrow boards, swinging cheese. Breathe.').place(deck(6.5, 8, { gap: 2.4, trim: T.plum }));
  const s1 = deck(2.6, 14, { gap: 0, kind: 'beam', trim: T.plum }); swing(s1, { mid: 1, period: 3.4 }); row(3);
  round(2.9, { gap: -0.2, trim: T.plum }); bend(0.6); const s2 = deck(2.6, 14, { gap: 0, kind: 'beam', trim: T.plum }); swing(s2, { mid: 0.5, period: 3.2, phase: 1.5 }); row(3);

  arc(2, 2.4);
  gate('The Really Big Drop', 'Snap, soar, land, and do not touch the brakes.').place(deck(6.5, 9, { gap: 2.4, trim: T.red }));
  bigTrap().land(8, 13, { trim: T.red }); bigDrop(k, T.red);
}

/* Lucky Dip: a new course from a number. Pieces get harder as it goes. */
function luckyDip(k, seed) {
  let s = (seed * 48271 + 11) % 2147483647; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, pick = a => a[rnd() * a.length | 0], r = (a, b) => a + (b - a) * rnd(), sign = () => rnd() < 0.5 ? -1 : 1;
  const { gate, deck, row, arc, corner, round, bend, crackers, lift, ring, seesaw, bigTrap, pin, swing, toast, spiral, blinks, balls, slats, crumb, node, at, nav, finale } = k;
  const start = (name, tip, gap, trim) => { arc(2, gap); return gate(name, tip).place(deck(6.5, 8, { gap, trim })); }, ride = it => crumb([it.x, it.y, it.z], { ride: it });
  const P = [
    ['Stepping Stones', 'Line up the next one while you are still in the air.', 0, t => { for (let i = 0, d = sign(); i < 4; i++, d = -d) { const g = r(2.7, 3.4), dx = d * r(0.8, 2), dy = r(-0.3, 0.4); arc(2, g, dx, dy); deck(5, 6, { gap: g, dx, dy, trim: pick([0, 1, 2, 3]) }); } }],
    ['Loose Planks', 'Speed is your friend.', 0, t => { slats(8, r(2.8, 3.8), 1.15, { trim: t, dx: i => (i ? (i % 2 ? 1 : -1) * r(0, 0.4) : 0) }); deck(5.5, 5, { gap: 0.56, trim: t }); }],
    ['Biscuit Bridge', 'Snap, snap, snap.', 1, t => crackers(Array.from({ length: 6 }, () => [r(1.7, 2.1), r(-1, 1), r(-0.15, 0.2)]))],
    ['Domino Effect', 'Once you touch the first, keep going.', 3, t => crackers(Array.from({ length: 8 }, () => [1.7, r(-0.5, 0.5), 0]), 0.92)],
    ['Balancing Act', 'Small taps.', 1, t => { const a = r(0.4, 0.8) * sign(); deck(2, 10, { kind: 'beam', trim: t }); row(3); round(2.7, { gap: -0.2, trim: t }); bend(a); deck(1.9, 9, { kind: 'beam', trim: t }); row(3); round(2.7, { gap: -0.2, trim: t }); bend(-a); }],
    ['Up, Up and Away', 'Wait for it.', 2, t => { ride(lift(2.4, 0.1, 'side', r(2, 3), r(5.2, 6.2), r(0, 6))); arc(1, 2.4); ride(lift(2.4, 0.2, pick(['up', 'side']), r(1, 1.3), r(4.6, 5.6), r(0, 6))); }],
    ['Merry-go-rounds', 'Go with the turn.', 1, t => { round(3.6, { gap: 2.1, spin: sign() * r(0.4, 0.8), trim: t, kind: 'susan' }); ring(4, 2.2); round(3.5, { gap: 2.2, dx: r(-1.2, 1.2), dy: 0.2, spin: sign() * r(0.5, 0.85), trim: (t + 1) % 5, kind: 'susan' }); ring(4, 2.2); }],
    ['Teeter Totter', 'Up, over, down, off.', 1, t => { seesaw(2.1, 0, 0.55, t); arc(1, 2.4); deck(5.5, 6, { gap: 2.4, dy: -0.25, trim: t }); }],
    ['Buttered Up', 'Slippery when golden.', 1, t => { deck(6, r(11, 14), { gap: 1.8, skin: 'butter', trim: 0 }); row(4); }],
    ['Pin Alley', 'Hop.', 2, t => { const d = deck(5.6, 17, { gap: 2.4, trim: t }); pin(d, { mid: r(-1, 2), range: r(2.5, 4), period: r(4.8, 6), phase: r(0, 6) }); row(4); }],
    ['Cheese Pendulum', 'Tick, tock, go.', 2, t => { const d = deck(3.8, 15, { gap: 0, trim: t }); swing(d, { mid: r(-1, 2), period: r(3.1, 3.6), phase: r(0, 6) }); row(3); }],
    ['Breakfast Express', 'Next stop, upstairs.', 1, t => { toast(3).land(6, 7.5, { trim: t }); }],
    ['Trick of the Light', 'Ride the wave of planks.', 3, t => { blinks([[2.3], [2.2, r(-0.6, 0.6)], [2.2, r(-0.6, 0.6)], [2.2, r(-0.6, 0.6)]], { phase: rnd() }); }],
    ['Uphill Struggle', 'Mind the rolling stock.', 3, t => { const d = deck(6.6, 20, { kind: 'ramp', pitch: 0.12, trim: t }); balls(d, { n: 4, every: r(1.8, 2.2), speed: r(4.2, 4.8), phase: r(0, 5) }); row(4); deck(6.6, 6, { trim: t }); }],
    ['Express Delivery', 'Somebody left the trap set.', 2, t => { bigTrap(11, r(0, 0.8)).land(8, 13, { trim: t }); }],
  ];
  gate('Lucky Dip', 'Nobody has ridden this one before. Except a robot.', { back: 2.6 }).place(deck(8, 14, { trim: rnd() * 5 | 0 })); row(3);
  const n = 7, used = new Set(); let since = 0;
  for (let i = 0; i < n; i++) {
    const cap = i < 2 ? 0 : i < 4 ? 2 : 3, pool = P.filter(p => p[2] <= Math.max(1, cap) && !used.has(p[0])), p = pick(pool); used.add(p[0]); const t = rnd() * 5 | 0;
    start(p[0], p[1], r(2.4, 2.9), t); p[3](t); since++;
    if (i < n - 1 && since > 1 && rnd() < 0.75) { arc(1, 2.4); deck(8, 8, { gap: 2.4, trim: t }); corner(sign()); since = 0; }
  }
  start('The Home Straight', 'Flat out down the ramp, hop at the lip, aim for the mouse hole.', 2.5, T.yellow); bigDrop(k);
}
/* do any two far-apart pieces of the route sit on top of one another? */
function tangled(C) {
  let way = 0, last = null; const L = [];
  for (const i of C.items) { if (!(i.w || i.r) || ['pin', 'swing', 'ball', 'boulder'].includes(i.kind) || i.kind === 'trap' && !i.big) continue; if (last) way += Math.hypot(i.x - last.x, i.z - last.z); last = i; L.push({ way, x: i.x, z: i.z, r: i.r || Math.hypot(i.w, i.l) / 2 + (i.kind === 'lift' ? i.amp : 0) }); }
  for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (q.way - p.way > 45 && Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r + 5) return true; }
  return false;
}
const SKIES = ['morning', 'sunset', 'snow', 'night', 'storm'], CHEESES = ['cheddar', 'leicester', 'brie', 'stilton', 'edam'];

/* level is an index into LEVELS; seed only matters for Lucky Dip */
function buildCourse(P, level = 0, seed = 1) {
  const L = LEVELS[level], k = courseKit(P); if (L.dip) luckyDip(k, seed); else L.make(k);
  const i = Math.floor(seed * 0.7548776662 * 1000) % 5;
  return k.finish({ level, id: L.id, name: L.name, seed, sky: L.dip ? SKIES[i] : L.sky, cheese: L.dip ? CHEESES[i] : L.cheese, par: L.par, candle: k.candle });
}
if (typeof module !== 'undefined') module.exports = { LEVELS, buildCourse, tangled };
