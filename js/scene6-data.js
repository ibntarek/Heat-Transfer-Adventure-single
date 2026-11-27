/* Scene 6 content (all English; Arabic versions live in lang-ar.js) */
const S6_DATA = {
  rounds: [
    { type: 'sort', title: 'Round 1: Which method of heat transfer?',
      desc: 'Drag each situation into the correct box (or tap a card, then tap a box).',
      topicOf: { cond: 'cond', conv: 'conv', rad: 'rad' },
      bins: [{ id: 'cond', label: 'Conduction' }, { id: 'conv', label: 'Convection' }, { id: 'rad', label: 'Radiation' }],
      bad: 'Not quite. Does the heat move through a solid, with a moving liquid or gas, or as waves?',
      items: [
        { t: 'A metal spoon gets hot in a cup of hot tea', b: 'cond', why: 'Correct! Heat moves through the solid metal as its particles vibrate.' },
        { t: 'Warm air rises above a space heater', b: 'conv', why: 'Correct! Warm air is less dense and rises. That is a convection current.' },
        { t: 'Heat from the Sun reaches the Earth', b: 'rad', why: 'Correct! The waves cross empty space. No air is needed.' },
        { t: 'You feel warmth from a campfire without touching it', b: 'rad', why: 'Correct! Infrared radiation carries the heat to you without any contact.' },
        { t: 'A sea breeze blows from the sea to the land', b: 'conv', why: 'Correct! Cool air moves in to replace the warm air rising over the land.' },
        { t: 'A frying pan handle gets hot from the stove', b: 'cond', why: 'Correct! Heat is conducted along the solid metal handle.' }
      ] },
    { type: 'sort', title: 'Round 2: Conductor or insulator?',
      desc: 'Drag each object into the correct box (or tap a card, then tap a box).',
      topicOf: { c: 'mat', i: 'mat' },
      bins: [{ id: 'c', label: 'Thermal conductor' }, { id: 'i', label: 'Thermal insulator' }],
      bad: 'Not quite. Metals conduct heat well. Wood, plastic and rubber do not.',
      items: [
        { t: 'Copper wire', b: 'c', why: 'Correct! Metals are good thermal conductors.' },
        { t: 'Wooden handle', b: 'i', why: 'Correct! Wood is a thermal insulator, so heat passes through it slowly.' },
        { t: 'Plastic cup', b: 'i', why: 'Correct! Plastic is a thermal insulator.' },
        { t: 'Iron nail', b: 'c', why: 'Correct! Iron is a metal, so it conducts heat.' },
        { t: 'Silver spoon', b: 'c', why: 'Correct! Silver is one of the best thermal conductors.' },
        { t: 'Rubber glove', b: 'i', why: 'Correct! Rubber is a thermal insulator.' }
      ] },
    { type: 'mcq', title: 'Round 3: Think like a scientist',
      desc: 'Choose the best answer.',
      qs: [
        { t: 'conv', q: 'In which of these can convection happen?', o: ['A solid iron bar', 'A pan of water being heated', 'A wooden spoon'], a: 1,
          ok: 'Well done! Convection needs a liquid or a gas that can flow.', bad: 'Try again! Convection needs particles that can move around.' },
        { t: 'conv', q: 'Why does the warm water at the bottom of a heated pot rise?', o: ['It becomes less dense than the cooler water around it', 'It becomes heavier than the cooler water', 'The pot pushes it upwards'], a: 0,
          ok: 'Correct! Warmer water is less dense, so the cooler, denser water pushes it up.', bad: 'Not quite. Think about what happens to the density of heated water.' },
        { t: 'rad', q: 'How does heat from the Sun cross the empty space to the Earth?', o: ['Radiation', 'Conduction', 'Convection'], a: 0,
          ok: 'Excellent! Radiation does not need any particles.', bad: 'Think about how energy travels through empty space.' }
      ] },
    { type: 'mcq', title: 'Round 4: Everyday science',
      desc: 'Choose the best answer.',
      qs: [
        { t: 'rad', q: 'Why are the pipes of a solar water heater painted black?', o: ['Black surfaces absorb more radiation', 'Black surfaces reflect more radiation', 'Black paint is a thermal insulator'], a: 0,
          ok: 'Correct! Dark, dull surfaces absorb radiation well, so they heat up quickly.', bad: 'Not quite. Remember the black can and the shiny can.' },
        { t: 'rad', q: 'Why do firefighters wear shiny silver suits near a fire?', o: ['Shiny surfaces reflect heat radiation', 'Shiny surfaces absorb more heat', 'Silver makes the suit heavier'], a: 0,
          ok: 'Correct! Shiny surfaces reflect most of the radiation from the fire.', bad: 'Try again! Which kind of surface reflects radiation?' },
        { t: 'mat', q: 'Why are cooking pots made of metal, but have plastic or wooden handles?', o: ['Metal conducts heat well, and plastic and wood are insulators', 'Plastic and wood are heavier than metal', 'Metal is a thermal insulator'], a: 0,
          ok: 'Correct! The pot conducts heat to the food, and the handle stays cool enough to hold.', bad: 'Not quite. Think about conductors and insulators.' }
      ] },
    { type: 'mcq', title: 'Round 5: True or false?',
      desc: 'Decide if each statement is true or false.',
      qs: [
        { t: 'rad', q: 'Radiation needs air to travel.', o: ['True', 'False'], a: 1, ok: 'Correct! Radiation can travel through empty space.', bad: 'Not quite. Look at the statement again and think about the experiments you did.' },
        { t: 'cond', q: 'In conduction, the particles of a solid travel along the rod.', o: ['True', 'False'], a: 1, ok: 'Correct! They vibrate in place and pass energy to their neighbours.', bad: 'Not quite. Look at the statement again and think about the experiments you did.' },
        { t: 'conv', q: 'Warm fluids are less dense, so they rise.', o: ['True', 'False'], a: 0, ok: 'Correct! This is why convection currents form.', bad: 'Not quite. Look at the statement again and think about the experiments you did.' },
        { t: 'conv', q: 'Convection can happen in solids.', o: ['True', 'False'], a: 1, ok: 'Correct! Convection needs a liquid or a gas.', bad: 'Not quite. Look at the statement again and think about the experiments you did.' },
        { t: 'rad', q: 'Shiny surfaces reflect more radiation than dark surfaces.', o: ['True', 'False'], a: 0, ok: 'Correct! Dark surfaces absorb more.', bad: 'Not quite. Look at the statement again and think about the experiments you did.' }
      ] }
  ]
};

S6_DATA.topics = {
  cond: { name: 'Conduction', scene: 3, lab: 'Open the Conduction Lab',
    tip: 'In conduction, heat passes through a solid as its particles vibrate and pass energy on. The particles themselves do not travel along the material.' },
  conv: { name: 'Convection', scene: 4, lab: 'Open the Convection Lab',
    tip: 'Convection happens only in liquids and gases. Warmer fluid is less dense and rises, cooler and denser fluid sinks, and this forms a convection current.' },
  rad: { name: 'Radiation', scene: 5, lab: 'Open the Radiation Lab',
    tip: 'Radiation needs no material, so it can cross empty space. Dark, dull surfaces absorb more radiation, and shiny surfaces reflect more.' },
  mat: { name: 'Conductors and insulators', scene: 3, lab: 'Open the Conduction Lab',
    tip: 'Metals are good thermal conductors. Wood, plastic and rubber are thermal insulators, so they are used for handles and gloves.' }
};
