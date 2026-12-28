/**
 * First aid guide in English: shown offline on the first aid pages, and given to
 * the assistant so its advice matches them.
 *
 * Follows widely published public guidance (WHO on snakebite, rabies and oral
 * rehydration; Red Cross / resuscitation council basics for the rest). It gives
 * no medicine doses on purpose. Have a clinician review any change here, and
 * change the Hindi text in src/content/firstAid.ts with it.
 *
 * title: name of the page. signs: what the person will see. steps: in order.
 */

/** Shown with a "call now" banner. */
export const CALL_FIRST = new Set([
  'heart-attack',
  'unconscious',
  'breathing',
  'choking',
  'stroke',
  'seizure',
  'bleeding',
  'poisoning',
  'snakebite',
  'heatstroke',
  'pregnancy',
]);

export const guidesEn = {
  'heart-attack': {
    title: 'Chest pain or heart attack',
    signs:
      'Pain, tightness or pressure in the chest. It may spread to the arm, jaw or back, with sweating or breathlessness.',
    steps: [
      'Call 112 or 108 now.',
      'Make the person sit down and rest. Loosen tight clothes.',
      'Ask if they are allergic to aspirin, and tell the 112 or 108 operator. Give it only if they say so.',
      'Stay with them. If they stop breathing, start pressing on the chest (see "Not waking up").',
    ],
    avoid: ['Do not let them walk or drive to hospital.', 'Do not wait to see if it passes. Do not treat it as gas.'],
  },
  unconscious: {
    title: 'Not waking up',
    signs: 'The person does not answer or move when you tap and shout.',
    steps: [
      'Call 112 or 108 now. Put the phone on speaker.',
      'Look at the chest for 10 seconds. Is it rising and falling normally?',
      'If breathing: roll them onto their side and tilt the head back a little.',
      'If not breathing, or only gasping: put both hands on the centre of the chest. Press hard and fast, about 2 presses every second.',
      'Do not stop until help comes or they start to breathe. Change places with someone every 2 minutes.',
    ],
    avoid: ['Do not give water or food.', 'Do not splash water or make them sit up.'],
  },
  breathing: {
    title: 'Trouble breathing',
    signs: 'Fast or noisy breathing, cannot finish a sentence, blue lips, or swelling of the face or throat.',
    steps: [
      'Call 112 or 108 now.',
      'Help them sit up and lean a little forward.',
      'Loosen tight clothes. Open windows. Move away from smoke.',
      'If they have their own inhaler, help them use it.',
      'Stay with them and keep them calm.',
    ],
    avoid: ['Do not make them lie flat.', 'Do not give food or water.'],
  },
  choking: {
    title: 'Something stuck in the throat',
    signs: 'Cannot speak, cough or breathe. Holds the throat.',
    steps: [
      'If they can cough, tell them to keep coughing.',
      'If they cannot: bend them forward. Hit firmly between the shoulder blades, 5 times.',
      'Still stuck: stand behind, put a fist above the navel, pull in and up, 5 times.',
      'Repeat 5 and 5 until it comes out. Ask someone to call 112 or 108.',
      'Baby under 1 year: lay face down along your arm, 5 back slaps. Then turn over, 5 pushes with two fingers on the middle of the chest.',
      'If they faint, start pressing on the chest (see "Not waking up").',
    ],
    avoid: [
      'Do not push your finger blindly into the mouth.',
      'Do not press the belly of a baby or a pregnant woman. Press on the chest.',
    ],
  },
  stroke: {
    title: 'Stroke',
    signs: 'Face drops on one side, one arm is weak, or speech is unclear. It starts suddenly.',
    steps: [
      'Call 112 or 108 now. Say you think it is a stroke.',
      'Note the time it started. The doctor will ask.',
      'Lay them on their side with the head a little raised.',
      'Go to a large hospital that has a CT scan. Treatment works best in the first few hours.',
    ],
    avoid: ['Do not give food, water or any medicine.', 'Do not wait for it to get better. Do not massage.'],
  },
  seizure: {
    title: 'Fits (seizure)',
    signs: 'The body stiffens and shakes. The person does not answer.',
    steps: [
      'Move hard and sharp things away. Put something soft under the head.',
      'Look at the clock.',
      'When the shaking stops, roll them onto their side.',
      'Call 112 or 108 if it lasts more than 5 minutes, comes again, is the first time, or the person is pregnant or hurt.',
    ],
    avoid: [
      'Do not put a spoon, cloth or finger in the mouth.',
      'Do not hold them down.',
      'Do not make them smell a shoe or onion.',
    ],
  },
  bleeding: {
    title: 'Heavy bleeding or bad injury',
    signs: 'Blood keeps flowing, or soaks through a cloth.',
    steps: [
      'Press hard on the wound with a clean cloth. Do not lift it to look.',
      'If blood soaks through, put another cloth on top and keep pressing.',
      'Call 112 or 108.',
      'Lay the person down and keep them warm.',
      'After a fall or road accident, keep the neck still.',
    ],
    avoid: ['Do not pull out anything stuck in the wound. Press around it.', 'Do not put mud, ash or powder on it.'],
  },
  poisoning: {
    title: 'Poison or pesticide',
    signs: 'Someone drank, ate, breathed or touched something poisonous, or took too many tablets.',
    steps: [
      'Call 112 or 108 now.',
      'Keep the bottle or packet and take it to the hospital.',
      'If it is on the skin or clothes: take off the clothes and wash with plenty of water. Wear gloves or a plastic bag.',
      'If it was breathed in, move to fresh air.',
      'If they are drowsy, lay them on their side.',
    ],
    avoid: ['Do not make them vomit.', 'Do not give milk, salt water or oil.'],
  },
  snakebite: {
    title: 'Snake or scorpion bite',
    signs: 'A bite mark, pain or swelling. Some bites hardly hurt but are still deadly.',
    steps: [
      'Call 108 or 112. Go to a hospital with anti-venom straight away.',
      'Keep the person still and calm. Moving spreads the poison.',
      'Take off rings, bangles, shoes and tight clothes near the bite.',
      'Tie a stick or board along the arm or leg so it cannot bend. Carry the person.',
      'Lay them on their side if they feel sick or drowsy.',
    ],
    avoid: [
      'Do not cut, suck or burn the bite.',
      'Do not tie a tight cloth or rope around the limb.',
      'Do not go to a snake charmer or use herbs. Do not try to catch the snake.',
    ],
  },
  heatstroke: {
    title: 'Heatstroke (loo)',
    signs: 'Very hot body after being in the heat, with confusion, fainting or fits.',
    steps: [
      'Call 112 or 108 now.',
      'Move to shade or a cool room. Take off extra clothes.',
      'Pour or sponge cool water over the whole body and fan them.',
      'Put wet cloths on the neck, armpits and groin.',
      'If fully awake, give small sips of water or ORS.',
    ],
    avoid: [
      'Do not give water to someone who is drowsy or confused.',
      'Do not rely on fever tablets. They do not help heatstroke.',
    ],
  },
  burns: {
    title: 'Burns',
    signs: 'Skin burnt by fire, hot water, steam, oil, electricity or chemicals.',
    steps: [
      'Hold the burn under cool running water for 20 minutes.',
      'Take off rings and clothes near it, unless they are stuck.',
      'Cover loosely with a clean cloth or plastic wrap.',
      'See a doctor today if it is bigger than the palm, blistered, or on the face, hands or private parts. Do the same for any burn in a child.',
      'Electric burn: switch off the power before you touch them. Always go to hospital.',
    ],
    avoid: ['Do not use toothpaste, oil, ghee, turmeric or ice.', 'Do not burst blisters.'],
  },
  'animal-bite': {
    title: 'Dog, cat or monkey bite',
    signs: 'Any bite or scratch, even a small one. Rabies kills, but the vaccine prevents it.',
    steps: [
      'Wash the wound with soap under running water for 15 minutes.',
      'Put on an antiseptic such as povidone iodine if you have it.',
      'Go to a government hospital or health centre today for the rabies vaccine.',
      'Take every dose on the dates they give you.',
    ],
    avoid: ['Do not put chilli, salt, oil or turmeric on it.', 'Do not wait to see if the animal falls sick.'],
  },
  diarrhoea: {
    title: 'Loose motions and vomiting',
    signs: 'Watery stools many times a day. The danger is losing too much water.',
    steps: [
      'Give ORS after every loose motion. Mix one full packet in the amount of clean water written on it.',
      'No packet? Mix 6 level teaspoons of sugar and half a level teaspoon of salt in 1 litre of clean water.',
      'Give small sips often. If they vomit, wait 10 minutes and start again slowly.',
      'Keep breastfeeding and keep giving food.',
      'For children, ask the ASHA worker or health centre for zinc tablets.',
      'Go to a doctor today if there is blood, very little urine, sunken eyes, a very sleepy child, or they cannot drink.',
    ],
    avoid: [
      'Do not stop food or water.',
      'Do not add extra salt or sugar. Do not use medicines that stop motions in children.',
    ],
  },
  fever: {
    title: 'Fever in adults',
    signs: 'Temperature of 100.4 °F (38 °C) or more.',
    steps: [
      'Rest and drink plenty: water, ORS, dal water, coconut water.',
      'Wear light clothes. Sponge with room-temperature water if you feel very hot.',
      'Paracetamol can help. Follow the packet or your health worker.',
      'Get a blood test for malaria and dengue if fever lasts more than 2 days, or if there are cases nearby.',
      'See a doctor today for a stiff neck, rash, bleeding, bad stomach pain, breathlessness, confusion, or fever over 3 days.',
    ],
    avoid: [
      'Do not take aspirin or ibuprofen if it could be dengue. They can cause bleeding.',
      'Do not take antibiotics on your own.',
    ],
  },
  'child-fever': {
    title: 'Sick baby or child',
    signs: 'Fever, not feeding, or unusually sleepy.',
    steps: [
      'Baby under 3 months with a fever of 100.4 °F (38 °C) or more: go to a doctor now.',
      'Keep breastfeeding. Give small drinks often.',
      'Dress the child lightly.',
      'Go to hospital now if the child cannot drink or feed, vomits everything, has fits, is very hard to wake, or the chest pulls in when breathing.',
      'Ask your ASHA worker to visit.',
    ],
    avoid: ['Do not wrap the child in blankets.', 'Never give aspirin to a child. Do not guess medicine doses.'],
  },
  pregnancy: {
    title: 'Danger signs in pregnancy',
    signs:
      'Bleeding, fits, bad headache with blurred vision, swollen face or hands, high fever, severe belly pain, water breaking early, or the baby moving less.',
    steps: [
      'Any one of these is an emergency. Call 108 or 112.',
      'Lie on the left side while you wait.',
      'Take the pregnancy card (MCP card) and someone who can stay with you.',
      'Tell your ASHA worker or ANM.',
      'Go to a hospital that can do an operation and give blood.',
    ],
    avoid: ['Do not wait until morning.', 'Do not take any medicine or herb to start or stop the pains.'],
  },
  'mental-health': {
    title: 'Very sad, or thinking of self-harm',
    signs:
      'Feeling hopeless, or having thoughts of dying or hurting yourself. It can happen to anyone, and help works.',
    steps: [
      'Call Tele-MANAS on 14416. It is free, day and night, in many Indian languages.',
      'In immediate danger, call 112.',
      'Tell one person you trust how you feel. Ask them to stay with you.',
      'Move pesticides, medicines, ropes and sharp things out of reach.',
      'Helping someone? Listen calmly, ask directly, and do not leave them alone.',
    ],
    avoid: ['Do not call it weakness or drama.', 'Do not promise to keep it secret.'],
  },
};
