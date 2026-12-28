/**
 * A stand-in for Gemini and Groq that answers in the same format with canned
 * text. Used by "npm run demo" and by the tests. Nothing leaves the machine.
 */
import http from 'node:http';

const REPLIES = {
  emergency:
    '**Call 112 or 108 now.** This can be serious.\n\n- Keep the person still and sitting up\n- Loosen tight clothes\n- Do not give food or water\n- Stay with them until help comes',
  usual:
    'I am sorry you feel unwell. For now:\n\n- Rest and drink water often\n- Eat light food like khichdi\n- Check your temperature twice a day\n\nHow many days have you had this?',
};

const REPORT = {
  isMedical: true,
  title: 'Complete blood count',
  summary: 'Most values are normal. Haemoglobin is lower than the range on the paper, which can make a person tired.',
  findings: [
    {
      name: 'Haemoglobin',
      value: '9.8 g/dL',
      range: '12.0 - 15.5',
      status: 'low',
      meaning: 'Blood is carrying less oxygen than usual.',
    },
    {
      name: 'White blood cells',
      value: '7,200 /µL',
      range: '4,000 - 11,000',
      status: 'normal',
      meaning: 'These cells fight infection.',
    },
    {
      name: 'Platelets',
      value: '2.4 lakh /µL',
      range: '1.5 - 4.5',
      status: 'normal',
      meaning: 'These help blood to clot.',
    },
  ],
  questions: ['Why is my haemoglobin low?', 'Do I need an iron test?'],
  seeDoctorSoon: false,
};

const chunk = (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

function chatText(messages) {
  const emergency = messages[0].content.includes('possible EMERGENCY');
  const followUp = messages.length > 2;
  const causes = emergency
    ? [
        {
          name: 'Heart problem',
          chance: 60,
          why: 'Chest pain with sweating can come from the heart.',
          check: 'Go to hospital now. Do not wait.',
          serious: true,
        },
        {
          name: 'Severe acidity',
          chance: 20,
          why: 'Acidity can also burn in the chest.',
          check: 'Only a doctor can tell it apart from the heart.',
          serious: false,
        },
        {
          name: 'Muscle strain',
          chance: 10,
          why: 'Heavy work can make the chest sore.',
          check: 'See a doctor if it hurts at rest.',
          serious: false,
        },
      ]
    : [
        {
          name: 'Common cold',
          chance: followUp ? 35 : 55,
          why: 'You told me about a runny nose and a mild fever.',
          check: 'See a doctor if breathing becomes hard.',
          serious: false,
        },
        {
          name: 'Viral fever',
          chance: followUp ? 60 : 30,
          why: 'Fever with body pain fits this.',
          check: 'See a doctor if the fever lasts more than 3 days.',
          serious: false,
        },
        {
          name: 'Flu',
          chance: 20,
          why: 'Flu starts suddenly, with fever and tiredness.',
          check: 'See a doctor if you feel confused or very weak.',
          serious: false,
        },
        {
          name: 'Dengue',
          chance: 10,
          why: 'Fever is common with dengue in the rainy season.',
          check: 'Get a blood test if there is a rash, bleeding or strong belly pain.',
          serious: true,
        },
      ];
  const meta = {
    urgency: emergency ? 'emergency' : 'routine',
    suggestions: ['Since yesterday', 'About 3 days', 'More than a week'],
    causes,
  };
  return `${emergency ? REPLIES.emergency : REPLIES.usual}\n[[META]]${JSON.stringify(meta)}`;
}

/** `state` lets a test inspect requests or make the service fail. */
export function startFakeAi({ port = 0, delayMs = 0 } = {}) {
  const state = { requests: [], failWith: null, refuse: null };
  const server = http.createServer(async (req, res) => {
    const parts = [];
    for await (const part of req) parts.push(part);
    const raw = Buffer.concat(parts);

    if (state.failWith) {
      res.writeHead(state.failWith).end('simulated failure');
      return;
    }
    if (req.url.endsWith('/audio/transcriptions')) {
      res
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ text: 'I have fever since two days', segments: [] }));
      return;
    }
    const body = JSON.parse(raw.toString());
    state.requests.push(body);
    const refused = state.refuse?.(body);
    if (refused) {
      res
        .writeHead(refused.status, { 'Content-Type': 'application/json' })
        .end(JSON.stringify([{ error: { code: refused.status, message: refused.message } }]));
      return;
    }
    if (!body.stream) {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          choices: [{ message: { content: body.response_format ? JSON.stringify(REPORT) : chatText(body.messages) } }],
        }),
      );
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    // Odd-sized pieces, so the hidden marker is split across chunks as it is in real life.
    for (const piece of chatText(body.messages).match(/[\s\S]{1,7}/g)) {
      res.write(chunk(piece));
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    res.end('data: [DONE]\n\n');
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () =>
      resolve({ url: `http://127.0.0.1:${server.address().port}`, state, close: () => server.close() }),
    );
  });
}
