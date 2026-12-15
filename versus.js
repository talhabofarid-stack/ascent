(() => {
  'use strict';

  const ROOM_SESSION_KEY = 'ascent-versus-room-v1';
  const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const ROUND_LENGTH_SECONDS = 25;
  const POLL_PLAYING_MS = 650;
  const POLL_IDLE_MS = 1200;

  const CATEGORIES = Object.freeze({
    facial_expressions: {
      title: 'FACIAL EXPRESSIONS',
      hint: 'Angry, happy, surprised … name an emotion or expression.',
      answers: ['angry','happy','sad','surprised','scared','afraid','confused','disgusted','worried','bored','excited','nervous','embarrassed','proud','relieved','shocked','sleepy','curious','frustrated','calm','annoyed','delighted','grumpy','puzzled','ashamed','amused','serious','smug','jealous','lonely','hopeful'],
      aliases: {mad:'angry', frightened:'scared', terrified:'scared', thrilled:'excited', joyful:'happy', glad:'happy', upset:'sad'}
    },
    animals: {
      title: 'ANIMALS',
      hint: 'Name a living animal.',
      answers: ['dog','cat','horse','cow','sheep','pig','lion','tiger','elephant','giraffe','zebra','monkey','gorilla','bear','wolf','fox','rabbit','mouse','rat','deer','camel','hippopotamus','panda','koala','kangaroo','penguin','eagle','owl','parrot','shark','whale','dolphin','octopus','turtle','snake','crocodile','frog','butterfly','bee'],
      aliases: {puppy:'dog', kitten:'cat', hippo:'hippopotamus'}
    },
    fruits: {
      title: 'FRUITS',
      hint: 'Name an edible fruit.',
      answers: ['apple','banana','orange','pear','peach','plum','grape','strawberry','blueberry','raspberry','blackberry','cherry','lemon','lime','mango','pineapple','watermelon','melon','kiwi','papaya','coconut','pomegranate','apricot','fig','date','avocado','grapefruit','guava','lychee','passion fruit'],
      aliases: {berries:'blueberry', clementine:'orange', satsuma:'orange'}
    },
    sports: {
      title: 'SPORTS',
      hint: 'Name an organised sport.',
      answers: ['football','basketball','baseball','tennis','volleyball','golf','cricket','rugby','hockey','ice hockey','badminton','table tennis','boxing','wrestling','swimming','cycling','running','athletics','gymnastics','skiing','snowboarding','surfing','skateboarding','karate','judo','fencing','handball','water polo','rowing','sailing','archery','climbing','padel','pickleball'],
      aliases: {soccer:'football', pingpong:'table tennis', 'ping pong':'table tennis', biking:'cycling'}
    },
    countries: {
      title: 'COUNTRIES',
      hint: 'Name an internationally recognised country or territory.',
      answers: ['netherlands','belgium','france','germany','spain','portugal','italy','switzerland','austria','sweden','norway','denmark','finland','ireland','poland','greece','turkey','ukraine','united kingdom','united states','canada','mexico','brazil','argentina','chile','colombia','peru','japan','china','india','south korea','thailand','vietnam','indonesia','australia','new zealand','egypt','morocco','south africa','nigeria','kenya','saudi arabia','united arab emirates'],
      aliases: {uk:'united kingdom', britain:'united kingdom', england:'united kingdom', usa:'united states', us:'united states', america:'united states', korea:'south korea', uae:'united arab emirates'}
    },
    instruments: {
      title: 'MUSICAL INSTRUMENTS',
      hint: 'Name a standard musical instrument.',
      answers: ['guitar','piano','violin','cello','viola','double bass','drums','flute','trumpet','trombone','tuba','saxophone','clarinet','oboe','bassoon','harp','ukulele','banjo','mandolin','accordion','harmonica','recorder','keyboard','organ','xylophone','tambourine','triangle','cymbals','maracas','conga','gong','sitar','bagpipes'],
      aliases: {drum:'drums', sax:'saxophone', 'bass guitar':'guitar', 'electric guitar':'guitar', 'acoustic guitar':'guitar'}
    },
    kitchen_items: {
      title: 'KITCHEN ITEMS',
      hint: 'Name something normally found in a kitchen.',
      answers: ['spoon','fork','knife','plate','bowl','cup','glass','mug','pan','pot','kettle','toaster','oven','stove','fridge','freezer','microwave','blender','mixer','whisk','grater','colander','cutting board','spatula','ladle','peeler','can opener','bottle opener','tongs','rolling pin','measuring cup','napkin'],
      aliases: {refrigerator:'fridge', cooker:'stove', saucepan:'pan', fryingpan:'pan', 'frying pan':'pan'}
    }
  });

  const GAME_ICON_SVG = Object.freeze({"word_sprint": "<text x=\"16\" y=\"22\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"800\" fill=\"currentColor\" stroke=\"none\" font-family=\"monospace\">Aa</text>", "letter_lock": "<rect x=\"7\" y=\"14\" width=\"18\" height=\"13\" rx=\"2\"/><path d=\"M11 14V10a5 5 0 0 1 10 0v4\"/>", "word_chain": "<circle cx=\"8\" cy=\"16\" r=\"4\"/><circle cx=\"24\" cy=\"16\" r=\"4\"/><path d=\"M12 16h8\"/>", "signal_scramble": "<path d=\"M4 9h6l12 14h6M4 23h6l12-14h6\"/>", "math_dash": "<path d=\"M7 9h9M11.5 4.5v9\"/><path d=\"M19 23l7-7M26 23l-7-7\"/>", "number_sequence": "<path d=\"M5 24l7-8 6 4 9-10\"/><circle cx=\"27\" cy=\"10\" r=\"2\" fill=\"currentColor\"/>", "memory_matrix": "<rect x=\"5\" y=\"5\" width=\"7\" height=\"7\"/><rect x=\"20\" y=\"5\" width=\"7\" height=\"7\" fill=\"currentColor\"/><rect x=\"12.5\" y=\"12.5\" width=\"7\" height=\"7\"/><rect x=\"5\" y=\"20\" width=\"7\" height=\"7\"/><rect x=\"20\" y=\"20\" width=\"7\" height=\"7\" fill=\"currentColor\"/>", "cipher_pulse": "<circle cx=\"10\" cy=\"16\" r=\"5\"/><path d=\"M15 16h13M24 16v5M28 16v3\"/>", "prime_pulse": "<circle cx=\"16\" cy=\"16\" r=\"11\"/><text x=\"16\" y=\"21\" text-anchor=\"middle\" font-size=\"13\" font-weight=\"800\" fill=\"currentColor\" stroke=\"none\">7</text>", "reaction_gate": "<rect x=\"10\" y=\"4\" width=\"12\" height=\"24\" rx=\"3\"/><circle cx=\"16\" cy=\"10\" r=\"2\"/><circle cx=\"16\" cy=\"16\" r=\"2\"/><circle cx=\"16\" cy=\"22\" r=\"2\" fill=\"currentColor\"/>"});
  const GAME_MODES = Object.freeze({
    word_sprint: Object.freeze({key: 'word_sprint', title: 'WORD SPRINT', label: 'WORD SPRINT', description: 'Name valid words fast. 25 seconds.', tag: 'FAST WORDS · 25 SEC'}),
    letter_lock: Object.freeze({key: 'letter_lock', title: 'LETTER LOCK', label: 'LETTER LOCK', description: 'Words that start with the signal letter.', tag: 'CATEGORY + LETTER'}),
    word_chain: Object.freeze({key: 'word_chain', title: 'WORD CHAIN', label: 'WORD CHAIN', description: 'Each word starts where the last one ended.', tag: 'KEEP THE CHAIN ALIVE'}),
    signal_scramble: Object.freeze({key: 'signal_scramble', title: 'SIGNAL SCRAMBLE', label: 'SIGNAL SCRAMBLE', description: 'Unscramble the word first.', tag: 'UNSCRAMBLE FIRST'}),
    math_dash: Object.freeze({key: 'math_dash', title: 'MATH DASH', label: 'MATH DASH', description: 'Solve it first.', tag: 'CRUNCH THE NUMBERS'}),
    number_sequence: Object.freeze({key: 'number_sequence', title: 'NUMBER SEQUENCE', label: 'NUMBER SEQUENCE', description: 'Find the next number.', tag: 'FIND THE NEXT STEP'}),
    memory_matrix: Object.freeze({key: 'memory_matrix', title: 'MEMORY MATRIX', label: 'MEMORY MATRIX', description: 'Watch the signal, then repeat it.', tag: 'WATCH · REPEAT'}),
    cipher_pulse: Object.freeze({key: 'cipher_pulse', title: 'CIPHER PULSE', label: 'CIPHER PULSE', description: 'Break the shifted code.', tag: 'BREAK THE CODE'}),
    prime_pulse: Object.freeze({key: 'prime_pulse', title: 'PRIME PULSE', label: 'PRIME PULSE', description: 'Prime or composite?', tag: 'PRIME OR COMPOSITE'}),
    reaction_gate: Object.freeze({key: 'reaction_gate', title: 'REACTION GATE', label: 'REACTION GATE', description: 'Wait for green, then tap.', tag: 'WAIT FOR GREEN'})
  });
  const GAME_PREFERENCE_KEY = 'ascent-versus-game-v1';

  const DRONES = Object.freeze({
    aurora: Object.freeze({key: 'aurora', name: 'AURORA', model: 'ARC-01 · LIGHT RUNNER', flavor: 'Lights up the lane.'}),
    comet: Object.freeze({key: 'comet', name: 'COMET', model: 'BRN-02 · BREAKAWAY', flavor: 'First into the opening.'}),
    vector: Object.freeze({key: 'vector', name: 'VECTOR', model: 'VEC-03 · ANGLE FINDER', flavor: 'Finds the line, locks it in.'}),
    orbit: Object.freeze({key: 'orbit', name: 'ORBIT', model: 'ORB-04 · COOL SPIN', flavor: 'Calm in every turn.'}),
    pulse: Object.freeze({key: 'pulse', name: 'PULSE', model: 'PLS-05 · RHYTHM CORE', flavor: 'Never misses a beat.'}),
    sentry: Object.freeze({key: 'sentry', name: 'SENTRY', model: 'SNT-06 · SIGNAL GUARD', flavor: 'Keeps the channel clear.'})
  });
  const DRONE_ART = Object.freeze({
    aurora: '<svg class="drone-art" viewBox="0 0 120 76" aria-hidden="true" focusable="false"><path class="drone-trail" d="M11 57C32 57 34 43 49 38"/><path class="drone-wing" d="M20 48 49 32 43 53 18 58Z"/><path class="drone-wing" d="M67 30 104 19 82 43 62 45Z"/><path class="drone-shell" d="M40 49 57 19 79 30 68 51 51 57Z"/><path class="drone-frame" d="m55 37 11-9 8 8-10 10Z"/><circle class="drone-core" cx="64" cy="35" r="4"/><path class="drone-accent" d="m28 57 19-4-5 7Z"/></svg>',
    comet: '<svg class="drone-art" viewBox="0 0 120 76" aria-hidden="true" focusable="false"><path class="drone-trail" d="M8 48c19-4 27 0 46-11"/><path class="drone-trail" d="M15 57c17-4 25-1 43-13"/><path class="drone-wing" d="m37 40 25-24 5 17-17 15Z"/><path class="drone-shell" d="m43 48 28-26 21 14-28 21Z"/><path class="drone-frame" d="m63 37 12-8 8 6-13 10Z"/><circle class="drone-core" cx="75" cy="36" r="4"/><path class="drone-wing" d="m64 54 31-4-18 15-23-6Z"/><path class="drone-accent" d="m42 50-13 13 23-7Z"/></svg>',
    vector: '<svg class="drone-art" viewBox="0 0 120 76" aria-hidden="true" focusable="false"><path class="drone-trail" d="M16 16 43 37 16 58"/><path class="drone-wing" d="m25 37 35-27-4 23-21 9Z"/><path class="drone-wing" d="m26 38 31 28-3-23-20-8Z"/><path class="drone-shell" d="m44 37 27-19 30 19-29 19Z"/><path class="drone-frame" d="m65 37 12-9 13 9-13 9Z"/><circle class="drone-core" cx="77" cy="37" r="4"/><path class="drone-accent" d="m91 30 17 7-17 8Z"/></svg>',
    orbit: '<svg class="drone-art" viewBox="0 0 120 76" aria-hidden="true" focusable="false"><path class="drone-trail" d="M15 51c3-28 42-42 74-23 13 8 14 22 5 31"/><path class="drone-wing" d="m29 50 21-31 8 20-14 20Z"/><path class="drone-wing" d="m63 35 26-19-4 23-18 12Z"/><path class="drone-shell" d="m42 50 16-27 26 7 1 25-24 5Z"/><path class="drone-frame" d="m56 42 13-10 10 8-11 12Z"/><circle class="drone-core" cx="68" cy="40" r="4"/><path class="drone-accent" d="m76 57 24 3-17 8Z"/></svg>',
    pulse: '<svg class="drone-art" viewBox="0 0 120 76" aria-hidden="true" focusable="false"><path class="drone-trail" d="M9 46h15l6-12 10 25 12-32 9 19h17"/><path class="drone-wing" d="m47 36 14-26 11 21-11 14Z"/><path class="drone-wing" d="m42 43 13 22 13-22-13-9Z"/><path class="drone-shell" d="m49 42 15-19 26 9 1 21-26 8Z"/><path class="drone-frame" d="m65 42 11-8 8 7-10 9Z"/><circle class="drone-core" cx="76" cy="41" r="4"/><path class="drone-accent" d="m84 32 20 8-18 6Z"/></svg>',
    sentry: '<svg class="drone-art" viewBox="0 0 120 76" aria-hidden="true" focusable="false"><path class="drone-trail" d="M20 15v46M10 38h25"/><path class="drone-wing" d="m28 27 29-15-8 24-19 7Z"/><path class="drone-wing" d="m29 48 27 17-8-24-18-7Z"/><path class="drone-shell" d="m44 38 19-24 29 16-17 26-27-4Z"/><path class="drone-frame" d="m60 38 12-11 10 9-11 12Z"/><circle class="drone-core" cx="72" cy="37" r="4"/><path class="drone-accent" d="m85 22 18-2-10 14Z"/></svg>'
  });
  const DEFAULT_DRONE_KEY = 'aurora';
  const DRONE_PREFERENCE_KEY = 'ascent-versus-drone-v1';

  const config = Object.freeze({
    url: String(window.ASCENT_MULTIPLAYER?.url || '').replace(/\/$/, ''),
    anonKey: String(window.ASCENT_MULTIPLAYER?.anonKey || '')
  });
  const $ = id => document.getElementById(id);
  const screens = ['config','entry','lobby','round','results'];
  let session = readSession();
  let selectedDroneKey = readDronePreference();
  let selectedGameKey = readGamePreference();
  let roomState = null;
  let memoryRevealUntil = 0;
  let reactionLocked = false;
  let reactionFalseStart = false;
  let syncTimer = null;
  let clockTimer = null;
  let syncInFlight = false;
  let realtimeSocket = null;
  let realtimeReconnectTimer = null;
  let realtimeTopic = '';
  let realtimeJoinRef = '';
  let realtimeRef = 0;
  let realtimeConnected = false;
  let serverClockOffsetMs = 0;
  let lastRoundNumber = null;
  let localAnswerKeys = new Set();

  const answerMaps = Object.freeze(Object.fromEntries(Object.entries(CATEGORIES).map(([key, category]) => {
    const map = new Map(category.answers.map(answer => [normaliseWord(answer), answer]));
    Object.entries(category.aliases || {}).forEach(([alias, answer]) => map.set(normaliseWord(alias), answer));
    return [key, map];
  })));

  function normaliseWord(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function resolveWord(categoryKey, value) {
    return answerMaps[categoryKey]?.get(normaliseWord(value)) || null;
  }

  function configIsReady() {
    return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url) && config.anonKey.length >= 20;
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    if (window.crypto?.getRandomValues) return window.crypto.getRandomValues(bytes);
    for (let index = 0; index < bytes.length; index++) bytes[index] = Math.floor(Math.random() * 256);
    return bytes;
  }

  function makeRoomCode() {
    const bytes = randomBytes(6);
    return Array.from(bytes, byte => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
  }

  function makePlayerSecret() {
    const bytes = randomBytes(32);
    let binary = '';
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function cleanName(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  }

  function cleanRoomCode(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
  }

  function droneFor(key) {
    return DRONES[String(key || '').toLowerCase()] || DRONES[DEFAULT_DRONE_KEY];
  }

  function readDronePreference() {
    try {
      return droneFor(localStorage.getItem(DRONE_PREFERENCE_KEY)).key;
    } catch (error) {
      return DEFAULT_DRONE_KEY;
    }
  }

  function storeDronePreference(key) {
    try { localStorage.setItem(DRONE_PREFERENCE_KEY, droneFor(key).key); } catch (error) {}
  }

  function gameModeFor(key) {
    return GAME_MODES[String(key || '').toLowerCase()] || GAME_MODES.word_sprint;
  }

  function readGamePreference() {
    try {
      const stored = localStorage.getItem(GAME_PREFERENCE_KEY);
      return GAME_MODES[stored] ? stored : 'word_sprint';
    } catch (error) {
      return 'word_sprint';
    }
  }

  function storeGamePreference(key) {
    try { localStorage.setItem(GAME_PREFERENCE_KEY, gameModeFor(key).key); } catch (error) {}
  }

  function renderGamePicker() {
    const picker = $('gamePicker');
    if (!picker) return;
    const fragment = document.createDocumentFragment();
    Object.values(GAME_MODES).forEach((mode, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'game-card';
      button.dataset.gameKey = mode.key;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', `${mode.title}. ${mode.description}`);
      button.innerHTML = `<span class="game-card-index">${String(index + 1).padStart(2, '0')}</span><span class="game-card-icon" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${GAME_ICON_SVG[mode.key] || ''}</svg></span><strong>${mode.title}</strong><span class="game-card-description">${mode.description}</span><small>${mode.tag}</small>`;
      button.addEventListener('click', () => selectGame(mode.key));
      fragment.appendChild(button);
    });
    picker.replaceChildren(fragment);
    updateGamePicker();
  }

  function updateGamePicker() {
    const mode = gameModeFor(selectedGameKey);
    document.querySelectorAll('.game-card[data-game-key]').forEach(button => {
      const selected = button.dataset.gameKey === mode.key;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const note = $('gameSelectionNote');
    if (note) note.textContent = `${mode.title} SELECTED · ${mode.description}`;
  }

  function selectGame(key) {
    selectedGameKey = gameModeFor(key).key;
    storeGamePreference(selectedGameKey);
    updateGamePicker();
  }

  function droneSvg(key) {
    return DRONE_ART[droneFor(key).key];
  }

  function renderDronePicker() {
    const picker = $('dronePicker');
    if (!picker) return;
    const fragment = document.createDocumentFragment();
    Object.values(DRONES).forEach(drone => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'drone-card';
      button.dataset.drone = drone.key;
      button.dataset.droneKey = drone.key;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', `Choose ${drone.name}, ${drone.model}. ${drone.flavor} Cosmetic only.`);
      button.innerHTML = `<span class="drone-stage">${droneSvg(drone.key)}</span><span class="drone-copy"><span class="drone-name">${drone.name}</span><span class="drone-model">${drone.model}</span></span><span class="drone-flavor">${drone.flavor}</span><span class="drone-picked">SELECTED</span>`;
      button.addEventListener('click', () => selectDrone(drone.key));
      fragment.appendChild(button);
    });
    picker.replaceChildren(fragment);
    updateDronePicker();
  }

  function updateDronePicker() {
    const drone = droneFor(selectedDroneKey);
    document.querySelectorAll('.drone-card[data-drone-key]').forEach(button => {
      const selected = button.dataset.droneKey === drone.key;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const note = $('droneSelectionNote');
    if (note) note.textContent = `${drone.name} SELECTED · ${drone.model} · “${drone.flavor}”`;
  }

  function selectDrone(key) {
    selectedDroneKey = droneFor(key).key;
    storeDronePreference(selectedDroneKey);
    updateDronePicker();
  }

  function renderDroneBadge(target, key) {
    if (!target) return;
    const drone = droneFor(key);
    target.className = 'pilot-badge';
    target.dataset.drone = drone.key;
    target.setAttribute('aria-hidden', 'true');
    target.innerHTML = droneSvg(drone.key);
  }

  function renderEmptyDroneBadge(target) {
    if (!target) return;
    target.className = 'pilot-badge pilot-badge--empty';
    target.removeAttribute('data-drone');
    target.setAttribute('aria-hidden', 'true');
    target.textContent = '…';
  }

  function playerDrone(player) {
    const localPilot = player?.id && player.id === roomState?.you?.id ? session?.pilotKey : null;
    return droneFor(player?.pilot_key || localPilot);
  }

  function playerIdentity(player, fallback) {
    if (!player) return fallback;
    return `${String(player.name || '').toUpperCase()} · ${playerDrone(player).name}`;
  }

  function readSession() {
    try {
      const value = JSON.parse(sessionStorage.getItem(ROOM_SESSION_KEY) || 'null');
      return value && typeof value.roomCode === 'string' && typeof value.playerSecret === 'string' ? value : null;
    } catch (error) {
      return null;
    }
  }

  function storeSession(nextSession) {
    session = nextSession;
    try {
      if (session) sessionStorage.setItem(ROOM_SESSION_KEY, JSON.stringify(session));
      else sessionStorage.removeItem(ROOM_SESSION_KEY);
    } catch (error) {}
  }

  function showScreen(name) {
    screens.forEach(screen => $(`${screen}Screen`)?.classList.toggle('is-hidden', screen !== name));
    document.body.dataset.screen = name;
    // The waiting scene in the lobby only renders while the lobby is on screen.
    window.AscentWaitScene?.setActive(name === 'lobby');
  }

  function setStatus(message = '', tone = '') {
    ['versusStatus','lobbyStatus','roundStatus','resultStatus'].forEach(id => {
      const status = $(id);
      if (!status) return;
      status.textContent = message;
      status.dataset.tone = tone;
      status.classList.toggle('is-empty', !message);
    });
  }

  function friendlyError(error) {
    const message = String(error?.message || error || 'Room service unavailable.');
    return message.replace(/^Error:\s*/i, '').replace(/\s+/g, ' ').trim();
  }

  async function rpc(functionName, argumentsObject) {
    if (!configIsReady()) throw new Error('The room service has not been configured yet.');
    const response = await fetch(`${config.url}/rest/v1/rpc/${functionName}`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Client-Info': 'ascent-versus/1.0'
      },
      body: JSON.stringify(argumentsObject)
    });
    const text = await response.text();
    let payload = null;
    try { payload = text ? JSON.parse(text) : null; } catch (error) { payload = null; }
    if (!response.ok) throw new Error(payload?.message || payload?.hint || text || 'The room service rejected that request.');
    return payload;
  }

  function realtimeEndpoint() {
    const endpoint = new URL(config.url);
    endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
    endpoint.pathname = '/realtime/v1/websocket';
    endpoint.search = '';
    endpoint.searchParams.set('apikey', config.anonKey);
    endpoint.searchParams.set('vsn', '1.0.0');
    return endpoint.toString();
  }

  function realtimeMessage(event, payload) {
    if (!realtimeSocket || realtimeSocket.readyState !== WebSocket.OPEN || !realtimeTopic) return;
    realtimeRef += 1;
    realtimeSocket.send(JSON.stringify([realtimeJoinRef, String(realtimeRef), realtimeTopic, event, payload]));
  }

  function stopRealtime() {
    clearTimeout(realtimeReconnectTimer);
    realtimeReconnectTimer = null;
    realtimeConnected = false;
    realtimeTopic = '';
    realtimeJoinRef = '';
    const socket = realtimeSocket;
    realtimeSocket = null;
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      try { socket.close(1000, 'room session finished'); } catch (error) {}
    }
  }

  function scheduleRealtimeReconnect() {
    clearTimeout(realtimeReconnectTimer);
    if (!session || !configIsReady()) return;
    realtimeReconnectTimer = setTimeout(startRealtime, 3500);
  }

  function startRealtime() {
    if (!session || !configIsReady() || !('WebSocket' in window)) return;
    const topic = `realtime:ascent-${session.roomCode}`;
    if (realtimeSocket && realtimeTopic === topic && (realtimeSocket.readyState === WebSocket.OPEN || realtimeSocket.readyState === WebSocket.CONNECTING)) return;
    stopRealtime();
    realtimeTopic = topic;
    try {
      const socket = new WebSocket(realtimeEndpoint());
      realtimeSocket = socket;
      socket.addEventListener('open', () => {
        if (socket !== realtimeSocket) return;
        realtimeJoinRef = `join-${Date.now()}`;
        realtimeRef = 1;
        socket.send(JSON.stringify([realtimeJoinRef, String(realtimeRef), realtimeTopic, 'phx_join', {
          config: {broadcast: {ack: false, self: false}, presence: {key: ''}, postgres_changes: []},
          access_token: config.anonKey
        }]));
      });
      socket.addEventListener('message', event => {
        if (socket !== realtimeSocket) return;
        let message;
        try { message = JSON.parse(event.data); } catch (error) { return; }
        const [, , topicName, eventName, payload] = message;
        if (topicName !== realtimeTopic) return;
        if (eventName === 'phx_reply' && payload?.status === 'ok') {
          realtimeConnected = true;
          return;
        }
        if (eventName === 'broadcast' && payload?.event === 'ascent-state') void syncRoom();
      });
      socket.addEventListener('close', () => {
        if (socket !== realtimeSocket) return;
        realtimeSocket = null;
        realtimeConnected = false;
        scheduleRealtimeReconnect();
      });
      socket.addEventListener('error', () => {
        // Polling continues even when a project has Broadcast disabled or a network blocks WebSockets.
      });
    } catch (error) {
      realtimeSocket = null;
      scheduleRealtimeReconnect();
    }
  }

  function pokeRealtime() {
    if (!realtimeConnected) return;
    realtimeMessage('broadcast', {type: 'broadcast', event: 'ascent-state', payload: {}});
  }

  function playerFor(id) {
    return roomState?.players?.find(player => player.id === id) || null;
  }

  function ownPlayer() {
    return playerFor(roomState?.you?.id);
  }

  function opponent() {
    return roomState?.players?.find(player => player.id !== roomState?.you?.id) || null;
  }

  function labelForAnswer(answer) {
    const value = String(answer || '');
    if (/^[UDLR]{6}$/i.test(value)) return [...value.toUpperCase()].map(signal => ({U:'↑',D:'↓',L:'←',R:'→'}[signal])).join(' ');
    return value.replace(/\b\w/g, character => character.toUpperCase());
  }

  function renderChips(target, answers) {
    target.replaceChildren();
    (answers || []).forEach(answer => {
      const chip = document.createElement('li');
      chip.textContent = labelForAnswer(answer);
      target.appendChild(chip);
    });
  }

  function renderPlayerSlots() {
    const slots = $('lobbyPlayers');
    slots.replaceChildren();
    const players = roomState?.players || [];
    for (let index = 0; index < 2; index++) {
      const player = players[index];
      const item = document.createElement('li');
      item.className = player ? `player-slot connected${player.is_connected === false ? ' reconnecting' : ''}` : 'player-slot';
      const badge = document.createElement('span');
      const copy = document.createElement('div');
      copy.className = 'player-copy';
      const name = document.createElement('strong');
      const note = document.createElement('small');
      const callsign = document.createElement('span');
      callsign.className = 'player-callsign';
      if (player) {
        const drone = playerDrone(player);
        renderDroneBadge(badge, drone.key);
        name.textContent = playerIdentity(player, 'PILOT');
        note.textContent = player.is_connected === false ? 'SIGNAL LOST / RECONNECTING' : player.is_host ? 'HOST / FLIGHT CONTROL' : 'CONNECTED / READY';
        callsign.textContent = `${drone.model} · ${drone.flavor.toUpperCase()}`;
      } else {
        renderEmptyDroneBadge(badge);
        name.textContent = 'WAITING FOR PLAYER';
        note.textContent = 'SHARE THE SIX-CHARACTER ROOM CODE';
        callsign.textContent = 'AN OPEN FLIGHT BAY IS WAITING.';
      }
      copy.append(name, note, callsign);
      item.append(badge, copy);
      slots.appendChild(item);
    }
  }

  function renderLobby() {
    const mode = gameModeFor(roomState.game_key);
    $('roomCode').textContent = roomState.room_code;
    $('roomCodeCopy').dataset.code = roomState.room_code;
    $('lobbyModeLabel').textContent = mode.title;
    $('lobbyGameCopy').textContent = mode.description;
    renderPlayerSlots();
    const twoPlayers = roomState.players.length === 2;
    const twoConnected = twoPlayers && roomState.players.every(player => player.is_connected !== false);
    const host = Boolean(roomState.you?.is_host);
    $('startSprintButton').classList.toggle('is-hidden', !host);
    $('lobbyGuestNote').classList.toggle('is-hidden', host);
    $('startSprintButton').disabled = !twoConnected;
    $('startSprintButton').querySelector('span').textContent = twoConnected ? `START ${mode.title}` : twoPlayers ? 'OPPONENT RECONNECTING' : 'WAITING FOR OPPONENT';
    $('lobbyGuestNote').textContent = twoConnected ? 'HOST IS ARMING THE FIRST ROUND.' : twoPlayers ? 'HOST IS WAITING FOR YOUR SIGNAL TO RETURN.' : 'WAITING FOR THE HOST TO SHARE THIS ROOM.';
    showScreen('lobby');
  }

  function renderRound() {
    const mode = gameModeFor(roomState.game_key);
    const category = CATEGORIES[roomState.category_key];
    const self = ownPlayer();
    const other = opponent();
    const gameKey = mode.key;
    if (lastRoundNumber !== roomState.round_number) {
      lastRoundNumber = roomState.round_number;
      localAnswerKeys = new Set();
      reactionLocked = false;
      reactionFalseStart = false;
      $('sprintAnswer').value = '';
      memoryRevealUntil = gameKey === 'memory_matrix'
        ? (Date.parse(roomState.round_starts_at || '') || 0)
        : 0;
      renderChips($('liveAnswers'), []);
    }

    $('roundNumber').textContent = `ROUND ${String(roomState.round_number).padStart(2, '0')}`;
    $('roundGameLabel').textContent = mode.title;
    const wordCategoryMode = ['word_sprint', 'letter_lock', 'word_chain'].includes(gameKey);
    $('roundCategory').textContent = wordCategoryMode
      ? (category?.title || roomState.category_title || 'CATEGORY SIGNAL')
      : mode.title;
    $('roundHint').textContent = gameKey === 'word_chain'
      ? roomState.challenge_data?.chain_complete
        ? `The shared chain ends at ${String(roomState.challenge_data.last_word || '').toUpperCase()}; no unused category word continues it.`
        : `${category?.hint || roomState.category_hint || 'Name an accepted category word.'} ${roomState.challenge_data?.last_word ? `The chain is at ${String(roomState.challenge_data.last_word).toUpperCase()}. ` : 'Start the shared chain. '}Next word begins with ${roomState.challenge_data?.letter || 'the signal letter'}.`
      : ['word_sprint', 'letter_lock'].includes(gameKey)
        ? (category?.hint || roomState.category_hint || 'Name as many accepted words as you can.')
        : ({
            signal_scramble: category?.title ? `${category.title} · ${category.hint} Decode the word for one point.` : 'Rebuild the hidden word from its scrambled letters.',
            math_dash: 'Solve the arithmetic signal. The room server checks your answer.',
            number_sequence: 'Spot the fixed-size jump between each number, then complete the pattern.',
            memory_matrix: 'Watch the arrows, then type the matching U, D, L and R sequence.',
            cipher_pulse: category?.title ? `${category.title} · ${category.hint} Move each cipher letter backward by the number shown.` : 'Move each cipher letter backward by the number shown.',
            prime_pulse: 'Decide whether the server-picked number is prime or composite.',
            reaction_gate: 'Wait for the green flash. Tap as fast as you can; an early tap locks zero points.'
          }[gameKey] || 'Name as many accepted words as you can.');

    const challengeCard = $('challengeCard');
    const challengeTitle = $('challengeTitle');
    const challengeValue = $('challengeValue');
    challengeCard.classList.toggle('is-hidden', gameKey === 'word_sprint' || gameKey === 'reaction_gate');
    challengeValue.classList.remove('is-concealed', 'is-letter');
    if (gameKey === 'letter_lock' || gameKey === 'word_chain') {
      const chainComplete = gameKey === 'word_chain' && Boolean(roomState.challenge_data?.chain_complete);
      challengeTitle.textContent = chainComplete ? 'CHAIN COMPLETE' : gameKey === 'word_chain' ? 'NEXT WORD MUST START WITH' : 'LOCK ON THIS STARTING LETTER';
      challengeValue.textContent = chainComplete
        ? String(roomState.challenge_data?.last_word || '—').toUpperCase()
        : roomState.challenge_data?.letter || '—';
      if (gameKey === 'letter_lock' || !chainComplete) challengeValue.classList.add('is-letter');
    } else if (gameKey === 'signal_scramble') {
      challengeTitle.textContent = 'UNSCRAMBLE THE SIGNAL';
      challengeValue.textContent = String(roomState.challenge_data?.scramble || '').split('').join(' ');
    } else if (gameKey === 'math_dash') {
      challengeTitle.textContent = 'CRACK THE EQUATION';
      challengeValue.textContent = roomState.challenge_prompt || '—';
    } else if (gameKey === 'number_sequence') {
      challengeTitle.textContent = 'FIND THE NEXT NUMBER';
      challengeValue.textContent = roomState.challenge_prompt || '—';
    } else if (gameKey === 'memory_matrix') {
      challengeTitle.textContent = 'MEMORIZE THIS FLIGHT PATH';
      const sequence = String(roomState.challenge_data?.sequence || '');
      challengeValue.textContent = sequence
        ? sequence.split('').map(signal => ({U:'↑',D:'↓',L:'←',R:'→'}[signal] || signal)).join('  ')
        : 'SEQUENCE HIDDEN';
    } else if (gameKey === 'cipher_pulse') {
      challengeTitle.textContent = `CAESAR SHIFT · MOVE BACK ${roomState.challenge_data?.shift || '—'}`;
      challengeValue.textContent = String(roomState.challenge_data?.cipher || '—').split('').join(' ');
    } else if (gameKey === 'prime_pulse') {
      challengeTitle.textContent = 'PRIME OR COMPOSITE?';
      challengeValue.textContent = roomState.challenge_prompt || '—';
    } else {
      challengeValue.textContent = '—';
    }

    $('answerForm').classList.toggle('is-hidden', gameKey === 'reaction_gate');
    $('reactionCard').classList.toggle('is-hidden', gameKey !== 'reaction_gate');
    $('sprintAnswer').placeholder = ({
      word_sprint: 'TYPE A CATEGORY WORD…',
      letter_lock: `WORD STARTING WITH ${roomState.challenge_data?.letter || '…'}…`,
      word_chain: `WORD STARTING WITH ${roomState.challenge_data?.letter || '…'}…`,
      signal_scramble: 'TYPE THE UNSCRAMBLED WORD…',
      math_dash: 'TYPE THE NUMBER…',
      number_sequence: 'ENTER THE NEXT NUMBER…',
      memory_matrix: 'TYPE THE U D L R SEQUENCE…',
      cipher_pulse: 'TYPE THE DECODED WORD…',
      prime_pulse: 'TYPE PRIME OR COMPOSITE…'
    }[gameKey] || 'TYPE YOUR ANSWER…');
    $('answerSubmit').textContent = ({
      word_sprint: 'LOCK +1',
      letter_lock: 'LOCK +1',
      word_chain: 'CHAIN +1',
      signal_scramble: 'DECODE',
      math_dash: 'SOLVE',
      number_sequence: 'COMPLETE',
      memory_matrix: 'REPLAY',
      cipher_pulse: 'DECODE',
      prime_pulse: 'CLASSIFY'
    }[gameKey] || 'SUBMIT');
    $('roundFoot').textContent = gameKey === 'word_sprint'
      ? 'Only words in the displayed category count. Rejected typing stays on your device; only accepted words reach the room service.'
      : gameKey === 'letter_lock'
        ? 'Every answer must belong to the displayed English category and start with the glowing letter. Accepted words are checked again by Supabase.'
        : gameKey === 'word_chain'
          ? 'Both players add to one shared chain. Use a unique category word that starts with the current letter; the room server advances the signal after each lock.'
          : gameKey === 'signal_scramble' || gameKey === 'cipher_pulse'
            ? 'The target stays hidden on the room server until results. Your guess is checked there; rejected guesses are not stored.'
            : gameKey === 'math_dash' || gameKey === 'number_sequence' || gameKey === 'prime_pulse'
              ? 'The puzzle is generated for this round and validated by Supabase. Rejected guesses are not stored.'
              : gameKey === 'memory_matrix'
                ? 'Memorize the arrow path, then type its U, D, L and R codes in order. The room service checks the full sequence.'
                : 'Reaction time and round points are measured by the Supabase server clock.';

    const reactionButton = $('reactionButton');
    reactionButton.disabled = true;
    reactionButton.classList.remove('is-live', 'is-false-start');
    reactionButton.textContent = reactionFalseStart ? 'FALSE START · ZERO' : reactionLocked ? 'REACTION LOCKED' : 'WAIT FOR GREEN';
    $('reactionSignal').textContent = reactionFalseStart ? 'FALSE START' : reactionLocked ? 'LOCKED' : 'STANDBY';
    if (self) renderDroneBadge($('yourDrone'), playerDrone(self).key); else renderEmptyDroneBadge($('yourDrone'));
    if (other) renderDroneBadge($('opponentDrone'), playerDrone(other).key); else renderEmptyDroneBadge($('opponentDrone'));
    $('yourName').textContent = playerIdentity(self, 'YOU');
    $('opponentName').textContent = playerIdentity(other, 'OPPONENT');
    $('yourScore').textContent = String(self?.round_score || 0).padStart(2, '0');
    $('opponentScore').textContent = String(other?.round_score || 0).padStart(2, '0');
    renderChips($('liveAnswers'), [...localAnswerKeys]);
    showScreen('round');
    updateRoundClock();
  }

  function renderResults() {
    const mode = gameModeFor(roomState.game_key);
    const self = ownPlayer();
    const other = opponent();
    const ownRound = Number(self?.round_score || 0);
    const otherRound = Number(other?.round_score || 0);
    const headline = ownRound === otherRound ? 'DEAD<br><em>EVEN.</em>' : ownRound > otherRound ? 'YOU TOOK<br><em>THE ROUND.</em>' : 'THEY TOOK<br><em>THE ROUND.</em>';
    $('resultHeadline').innerHTML = headline;
    $('resultRound').textContent = `ROUND ${String(roomState.round_number).padStart(2, '0')} · ${mode.title}`;
    const wordRace = ['word_sprint', 'letter_lock', 'word_chain'].includes(mode.key);
    $('resultListYouTitle').textContent = mode.key === 'reaction_gate' ? 'YOUR REACTION' : wordRace ? 'YOUR LOCKED WORDS' : 'YOUR ANSWER';
    $('resultListOpponentTitle').textContent = mode.key === 'reaction_gate' ? 'THEIR REACTION' : wordRace ? 'THEIR LOCKED WORDS' : 'THEIR ANSWER';
    if (self) renderDroneBadge($('resultYouDrone'), playerDrone(self).key); else renderEmptyDroneBadge($('resultYouDrone'));
    if (other) renderDroneBadge($('resultOpponentDrone'), playerDrone(other).key); else renderEmptyDroneBadge($('resultOpponentDrone'));
    $('resultYouName').textContent = playerIdentity(self, 'YOU');
    $('resultOpponentName').textContent = playerIdentity(other, 'OPPONENT');
    $('resultYouScore').textContent = String(ownRound).padStart(2, '0');
    $('resultOpponentScore').textContent = String(otherRound).padStart(2, '0');
    $('resultTotal').textContent = `TOTAL POINTS · ${String(self?.score || 0)} — ${String(other?.score || 0)}`;
    const answerMap = roomState.answers || {};
    renderChips($('resultYourAnswers'), answerMap[self?.id] || []);
    renderChips($('resultOpponentAnswers'), answerMap[other?.id] || []);
    const host = Boolean(roomState.you?.is_host);
    const series = roomState.series || null;
    const finished = Boolean(series?.finished);
    const wins = series?.wins || {};
    const ownWins = Number(wins[self?.id] || 0);
    const otherWins = Number(wins[other?.id] || 0);
    if (series) {
      const banner = $('seriesBanner');
      banner.classList.remove('is-hidden');
      if (finished) {
        const verdict = series.draw ? 'BEST-OF-THREE DRAWN.' : series.winner_id === self?.id ? 'YOU WON THE BEST-OF-THREE.' : 'THEY WON THE BEST-OF-THREE.';
        banner.textContent = `${verdict} ROUNDS WON · ${ownWins} — ${otherWins}`;
      } else {
        banner.textContent = `BEST OF ${series.length} · ROUND ${String(Number(series.rounds_done) + 1).padStart(2, '0')} OF ${series.length} · ROUNDS WON ${ownWins} — ${otherWins}`;
      }
    } else {
      $('seriesBanner').classList.add('is-hidden');
    }
    $('nextSprintButton').classList.toggle('is-hidden', !host || finished);
    $('nextSprintButton').querySelector('span').textContent = `NEXT ${mode.title}`;
    $('rematchButton').classList.toggle('is-hidden', !finished);
    $('resultGuestNote').classList.toggle('is-hidden', host && !finished);
    $('resultGuestNote').textContent = finished ? 'PRESS REMATCH TO PLAY A NEW BEST-OF-THREE.' : 'HOST IS ARMING THE NEXT ROUND.';
    showScreen('results');
  }

  function updateServerClock(nextState) {
    const serverNow = Date.parse(nextState?.server_now || '');
    if (Number.isFinite(serverNow)) serverClockOffsetMs = serverNow - Date.now();
  }

  function roomNow() {
    return Date.now() + serverClockOffsetMs;
  }

  function renderState(nextState) {
    updateServerClock(nextState);
    roomState = nextState;
    if (!roomState || roomState.phase === 'closed') {
      resetToEntry('This room is closed.');
      return;
    }
    if (roomState.phase === 'lobby') renderLobby();
    else if (roomState.phase === 'playing') renderRound();
    else if (roomState.phase === 'results') renderResults();
    else resetToEntry('This room is no longer available.');
    scheduleSync(roomState.phase === 'playing' ? POLL_PLAYING_MS : POLL_IDLE_MS);
  }

  function updateRoundClock() {
    if (!roomState || roomState.phase !== 'playing') return;
    const mode = gameModeFor(roomState.game_key);
    const startsAt = Date.parse(roomState.round_starts_at || '');
    const endsAt = Date.parse(roomState.round_ends_at || '');
    const now = roomNow();
    const beforeStart = Number.isFinite(startsAt) && now < startsAt;
    const remaining = Number.isFinite(endsAt) ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : ROUND_LENGTH_SECONDS;
    const input = $('sprintAnswer');
    const submit = $('answerSubmit');

    if (mode.key === 'reaction_gate') {
      const goAt = Date.parse(roomState.challenge_data?.go_at || '');
      const waitingForGreen = Number.isFinite(goAt) && now < goAt;
      const live = !beforeStart && !waitingForGreen && remaining > 0 && !reactionLocked;
      const canTap = !beforeStart && remaining > 0 && !reactionLocked;
      $('reactionButton').disabled = !canTap;
      $('reactionButton').classList.toggle('is-live', live);
      $('reactionButton').classList.toggle('is-false-start', reactionFalseStart);
      if (reactionLocked) {
        $('reactionButton').textContent = reactionFalseStart ? 'FALSE START · ZERO' : 'REACTION LOCKED';
      } else if (live) {
        $('reactionButton').textContent = 'TAP NOW';
        $('reactionSignal').textContent = 'GO';
      } else if (canTap) {
        $('reactionButton').textContent = 'TOO SOON · WAIT';
        $('reactionSignal').textContent = 'HOLD';
      } else {
        $('reactionButton').textContent = 'WAIT FOR GREEN';
        $('reactionSignal').textContent = 'STANDBY';
      }
      if (beforeStart) {
        $('roundTimer').textContent = String(Math.max(0, Math.ceil((startsAt - now) / 1000))).padStart(2, '0');
        $('roundTimerLabel').textContent = 'ARMING';
        $('roundStateText').textContent = 'HOLD STEADY. THE SIGNAL IS RANDOMIZED.';
      } else if (waitingForGreen) {
        $('roundTimer').textContent = String(Math.max(0, Math.ceil((goAt - now) / 1000))).padStart(2, '0');
        $('roundTimerLabel').textContent = 'HOLD';
        $('roundStateText').textContent = 'WAIT FOR GREEN. DO NOT FALSE-START.';
      } else {
        $('roundTimer').textContent = String(remaining).padStart(2, '0');
        $('roundTimerLabel').textContent = remaining ? 'REACT' : 'LOCKING';
        $('roundStateText').textContent = remaining ? 'GREEN SIGNAL. TAP NOW — THE SERVER CLOCK TIMES YOUR LOCK.' : 'TIME. LOCKING BOTH REACTION SCORES.';
      }
      if (remaining === 0) void syncRoom();
      return;
    }

    if (mode.key === 'memory_matrix') {
      const concealed = !memoryRevealUntil || now >= memoryRevealUntil;
      const challengeValue = $('challengeValue');
      challengeValue.classList.remove('is-concealed');
      challengeValue.setAttribute('aria-hidden', 'false');
      $('challengeTitle').textContent = concealed ? 'REBUILD THIS FLIGHT PATH FROM MEMORY' : 'MEMORIZE THIS FLIGHT PATH';
      if (concealed) {
        challengeValue.textContent = 'SEQUENCE HIDDEN';
        if (roomState.challenge_data?.sequence) {
          const {sequence, ...safeChallengeData} = roomState.challenge_data;
          roomState.challenge_data = safeChallengeData;
        }
      }
    }

    if (beforeStart) {
      $('roundTimer').textContent = String(Math.max(0, Math.ceil((startsAt - now) / 1000))).padStart(2, '0');
      $('roundTimerLabel').textContent = 'GET READY';
      $('roundStateText').textContent = 'SAME ROOM. SAME SERVER CLOCK. GO ON ZERO.';
      input.disabled = true;
      submit.disabled = true;
      return;
    }

    $('roundTimer').textContent = String(remaining).padStart(2, '0');
    $('roundTimerLabel').textContent = remaining ? 'SECONDS' : 'LOCKING';
    const chainComplete = mode.key === 'word_chain' && Boolean(roomState.challenge_data?.chain_complete);
    $('roundStateText').textContent = chainComplete
      ? 'CHAIN COMPLETE · WAITING FOR ROUND RESULTS.'
      : remaining
        ? mode.key === 'word_sprint' ? 'TYPE VALID WORDS · KEEP MOVING.'
          : mode.key === 'letter_lock' ? `LOCK CATEGORY WORDS THAT START WITH ${roomState.challenge_data?.letter || 'THE SIGNAL LETTER'}.`
            : mode.key === 'word_chain' ? `ADD A UNIQUE CATEGORY WORD STARTING WITH ${roomState.challenge_data?.letter || 'THE CURRENT LETTER'}.`
              : mode.key === 'signal_scramble' ? 'UNSCRAMBLE IT BEFORE YOUR RIVAL.'
                : mode.key === 'math_dash' ? 'CRACK THE EQUATION · SUBMIT YOUR NUMBER.'
                  : mode.key === 'number_sequence' ? 'FIND THE CONSTANT STEP · COMPLETE THE SERIES.'
                    : mode.key === 'cipher_pulse' ? 'SHIFT EACH LETTER BACK · DECODE THE SIGNAL.'
                      : mode.key === 'prime_pulse' ? 'PRIME OR COMPOSITE? LOCK YOUR CLASSIFICATION.'
                        : 'THE SEQUENCE IS HIDDEN · REBUILD IT FROM MEMORY.'
        : 'TIME. LOCKING BOTH SCOREBOARDS.';
    const oneAnswer = ['signal_scramble', 'math_dash', 'number_sequence', 'memory_matrix', 'cipher_pulse', 'prime_pulse'].includes(mode.key);
    const answered = oneAnswer && localAnswerKeys.size > 0;
    input.disabled = remaining === 0 || answered || chainComplete;
    submit.disabled = remaining === 0 || answered || chainComplete;
    if (remaining === 0) void syncRoom();
  }

  function scheduleClock() {
    clearInterval(clockTimer);
    clockTimer = setInterval(updateRoundClock, 120);
  }

  function scheduleSync(delay = POLL_IDLE_MS) {
    clearTimeout(syncTimer);
    if (!session || !configIsReady()) return;
    syncTimer = setTimeout(syncRoom, delay);
  }

  async function syncRoom() {
    if (!session || syncInFlight || !configIsReady()) return;
    syncInFlight = true;
    try {
      const next = await rpc('ascent_room_state', {p_room_code: session.roomCode, p_player_secret: session.playerSecret});
      renderState(next);
      setStatus('');
    } catch (error) {
      const message = friendlyError(error);
      if (/not found|expired|participant|closed/i.test(message)) resetToEntry(message);
      else {
        setStatus(message, 'error');
        scheduleSync(POLL_IDLE_MS * 2);
      }
    } finally {
      syncInFlight = false;
    }
  }

  function resetToEntry(message = '') {
    clearTimeout(syncTimer);
    clearInterval(clockTimer);
    stopRealtime();
    roomState = null;
    serverClockOffsetMs = 0;
    lastRoundNumber = null;
    localAnswerKeys = new Set();
    memoryRevealUntil = 0;
    reactionLocked = false;
    reactionFalseStart = false;
    storeSession(null);
    showScreen('entry');
    setStatus(message, message ? 'error' : '');
  }

  async function createRoom(event) {
    event.preventDefault();
    const name = cleanName($('createName').value);
    if (name.length < 2) {
      setStatus('ENTER A NAME WITH AT LEAST TWO CHARACTERS.', 'error');
      return;
    }
    const button = $('createRoomButton');
    button.disabled = true;
    setStatus('OPENING A ROOM…');
    try {
      const playerSecret = makePlayerSecret();
      const drone = droneFor(selectedDroneKey);
      let next = null;
      let lastError = null;
      for (let attempt = 0; attempt < 6 && !next; attempt++) {
        const roomCode = makeRoomCode();
        try {
          next = await rpc('ascent_create_game_room', {p_room_code: roomCode, p_player_name: name, p_player_secret: playerSecret, p_pilot_key: drone.key, p_game_key: gameModeFor(selectedGameKey).key});
        } catch (error) {
          lastError = error;
          if (!/duplicate|unique/i.test(friendlyError(error))) throw error;
        }
      }
      if (!next) throw lastError || new Error('Could not reserve a room code.');
      storeSession({roomCode: next.room_code, playerSecret, playerName: name, pilotKey: drone.key});
      startRealtime();
      renderState(next);
      pokeRealtime();
      setStatus('ROOM CREATED. SHARE THE CODE.', 'success');
    } catch (error) {
      setStatus(friendlyError(error), 'error');
    } finally {
      button.disabled = false;
    }
  }

  async function joinRoom(event) {
    event.preventDefault();
    const name = cleanName($('joinName').value);
    const roomCode = cleanRoomCode($('joinCode').value);
    if (name.length < 2 || roomCode.length !== 6) {
      setStatus('ENTER YOUR NAME AND ALL SIX ROOM-CODE CHARACTERS.', 'error');
      return;
    }
    const button = $('joinRoomButton');
    button.disabled = true;
    setStatus('JOINING ROOM…');
    try {
      const playerSecret = makePlayerSecret();
      const drone = droneFor(selectedDroneKey);
      const next = await rpc('ascent_join_room', {p_room_code: roomCode, p_player_name: name, p_player_secret: playerSecret, p_pilot_key: drone.key});
      storeSession({roomCode: next.room_code, playerSecret, playerName: name, pilotKey: drone.key});
      startRealtime();
      renderState(next);
      pokeRealtime();
      setStatus('CONNECTED. WAIT FOR THE HOST.', 'success');
    } catch (error) {
      setStatus(friendlyError(error), 'error');
    } finally {
      button.disabled = false;
    }
  }

  async function startSprint() {
    if (!session || !roomState?.you?.is_host) return;
    const button = $('startSprintButton');
    button.disabled = true;
    setStatus('SYNCING THE NEXT ROUND…');
    try {
      const next = await rpc('ascent_start_round', {
        p_room_code: session.roomCode,
        p_player_secret: session.playerSecret
      });
      renderState(next);
      pokeRealtime();
      setStatus('');
    } catch (error) {
      setStatus(friendlyError(error), 'error');
      button.disabled = false;
    }
  }

  async function requestRematch() {
    if (!session) return;
    const button = $('rematchButton');
    button.disabled = true;
    setStatus('STARTING A NEW BEST-OF-THREE…');
    try {
      const next = await rpc('ascent_versus_rematch', {
        p_room_code: session.roomCode,
        p_player_secret: session.playerSecret
      });
      renderState(next);
      pokeRealtime();
      setStatus('');
    } catch (error) {
      setStatus(friendlyError(error), 'error');
    } finally {
      button.disabled = false;
    }
  }

  async function submitAnswer(event) {
    event.preventDefault();
    if (!session || roomState?.phase !== 'playing') return;
    const mode = gameModeFor(roomState.game_key);
    const input = $('sprintAnswer');
    let answerKey = input.value.trim();

    const wordRace = ['word_sprint', 'letter_lock', 'word_chain'].includes(mode.key);
    if (wordRace) {
      answerKey = resolveWord(roomState.category_key, input.value);
      if (!answerKey) {
        setStatus('NOT IN THIS CATEGORY. TRY ANOTHER WORD.', 'error');
        input.select();
        return;
      }
      if (mode.key !== 'word_sprint' && !answerKey.toLowerCase().startsWith(String(roomState.challenge_data?.letter || '').toLowerCase())) {
        setStatus(`WRONG STARTING LETTER. FIND A WORD THAT STARTS WITH ${roomState.challenge_data?.letter || 'THE SIGNAL'}.`, 'error');
        input.select();
        return;
      }
      if (localAnswerKeys.has(answerKey)) {
        setStatus('YOU ALREADY USED THAT WORD THIS ROUND.', 'error');
        input.select();
        return;
      }
    } else if (['signal_scramble', 'cipher_pulse'].includes(mode.key)) {
      answerKey = answerKey.toLowerCase().replace(/\s+/g, ' ');
      if (!/^[a-z]{4,10}$/.test(answerKey)) {
        setStatus('TYPE THE DECODED WORD USING LETTERS ONLY.', 'error');
        input.select();
        return;
      }
    } else if (['math_dash', 'number_sequence'].includes(mode.key)) {
      if (!/^-?\d{1,3}$/.test(answerKey)) {
        setStatus('ENTER A WHOLE NUMBER FROM −999 TO 999.', 'error');
        input.select();
        return;
      }
    } else if (mode.key === 'prime_pulse') {
      answerKey = answerKey.toLowerCase();
      if (!['prime', 'composite'].includes(answerKey)) {
        setStatus('TYPE PRIME OR COMPOSITE.', 'error');
        input.select();
        return;
      }
    } else if (mode.key === 'memory_matrix') {
      answerKey = answerKey.toUpperCase().replace(/\s+/g, '');
      if (!/^[UDLR]{6}$/.test(answerKey)) {
        setStatus('TYPE SIX SIGNALS USING ONLY U, D, L AND R.', 'error');
        input.select();
        return;
      }
    }

    const startsAt = Date.parse(roomState.round_starts_at || '');
    const endsAt = Date.parse(roomState.round_ends_at || '');
    if ((Number.isFinite(startsAt) && roomNow() < startsAt) || (Number.isFinite(endsAt) && roomNow() > endsAt)) {
      setStatus('THE ANSWER WINDOW IS CLOSED.', 'error');
      return;
    }

    const button = $('answerSubmit');
    button.disabled = true;
    try {
      const result = await rpc('ascent_submit_answer', {
        p_room_code: session.roomCode,
        p_player_secret: session.playerSecret,
        p_round_number: roomState.round_number,
        p_answer_key: answerKey
      });
      if (!result?.accepted) {
        setStatus(result?.reason || 'ANSWER NOT LOCKED. TRY AGAIN.', 'error');
        input.select();
        if (mode.key === 'word_chain') void syncRoom();
        return;
      }
      localAnswerKeys.add(answerKey);
      if (wordRace) {
        input.value = '';
        setStatus(mode.key === 'word_chain' ? 'CHAIN LINK ADDED · +1 POINT.' : '+1 LOCKED IN.', 'success');
      } else {
        setStatus(`PUZZLE SOLVED · +${result.points || 1} POINT.`, 'success');
      }
      renderChips($('liveAnswers'), [...localAnswerKeys]);
      updateRoundClock();
      pokeRealtime();
      void syncRoom();
    } catch (error) {
      setStatus(friendlyError(error), 'error');
    } finally {
      if ((roomState?.phase === 'playing' && localAnswerKeys.size === 0) || wordRace) {
        button.disabled = false;
        if (!input.disabled) input.focus({preventScroll: true});
      }
    }
  }

  async function submitReaction() {
    if (!session || roomState?.phase !== 'playing' || gameModeFor(roomState.game_key).key !== 'reaction_gate' || reactionLocked) return;
    const button = $('reactionButton');
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = 'LOCKING TIME…';
    try {
      const result = await rpc('ascent_react', {
        p_room_code: session.roomCode,
        p_player_secret: session.playerSecret,
        p_round_number: roomState.round_number
      });
      if (result?.false_start) {
        reactionLocked = true;
        reactionFalseStart = true;
        $('reactionSignal').textContent = 'FALSE START';
        setStatus('FALSE START · ZERO POINTS. HOLD FOR GREEN NEXT TIME.', 'error');
      } else if (result?.accepted) {
        reactionLocked = true;
        localAnswerKeys.add(result.answer_key || `${result.reaction_ms} MS`);
        $('reactionSignal').textContent = `${result.reaction_ms} MS`;
        setStatus(`${result.reaction_ms} MS · +${result.points} POINTS.`, 'success');
        renderChips($('liveAnswers'), [...localAnswerKeys]);
      } else {
        reactionLocked = true;
        $('reactionSignal').textContent = 'LOCKED';
        setStatus(result?.reason || 'REACTION ALREADY LOCKED.', 'error');
      }
      updateRoundClock();
      pokeRealtime();
      void syncRoom();
    } catch (error) {
      reactionLocked = false;
      setStatus(friendlyError(error), 'error');
      updateRoundClock();
    }
  }

  async function copyRoomCode() {
    const code = $('roomCodeCopy').dataset.code || roomState?.room_code || '';
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setStatus('ROOM CODE COPIED.', 'success');
    } catch (error) {
      setStatus(`ROOM CODE: ${code}`, 'success');
    }
  }

  async function leaveRoom() {
    const oldSession = session;
    clearTimeout(syncTimer);
    clearInterval(clockTimer);
    if (oldSession) {
      try {
        await rpc('ascent_leave_room', {p_room_code: oldSession.roomCode, p_player_secret: oldSession.playerSecret});
        pokeRealtime();
      } catch (error) {}
    }
    resetToEntry('YOU LEFT THE ROOM.');
  }

  function wireEvents() {
    $('createForm').addEventListener('submit', createRoom);
    $('joinForm').addEventListener('submit', joinRoom);
    $('joinCode').addEventListener('input', event => { event.target.value = cleanRoomCode(event.target.value); });
    $('startSprintButton').addEventListener('click', startSprint);
    $('nextSprintButton').addEventListener('click', startSprint);
    $('rematchButton').addEventListener('click', requestRematch);
    $('answerForm').addEventListener('submit', submitAnswer);
    $('reactionButton').addEventListener('click', submitReaction);
    $('roomCodeCopy').addEventListener('click', copyRoomCode);
    $('leaveRoomButton').addEventListener('click', leaveRoom);
    $('leaveResultRoomButton').addEventListener('click', leaveRoom);
    window.addEventListener('visibilitychange', () => { if (!document.hidden) void syncRoom(); });
  }

  function init() {
    renderDronePicker();
    renderGamePicker();
    wireEvents();
    scheduleClock();
    if (!configIsReady()) {
      showScreen('config');
      setStatus('ONLINE ROOM SERVICE IS BEING CONNECTED.');
      return;
    }
    if (session) {
      setStatus('RECONNECTING TO YOUR ROOM…');
      startRealtime();
      void syncRoom();
    } else {
      showScreen('entry');
    }
  }

  window.ASCENT_VERSUS_DEBUG = Object.freeze({
    CATEGORIES,
    GAME_MODES,
    DRONES,
    gameModeFor,
    selectGame,
    droneFor,
    normaliseWord,
    resolveWord,
    makeRoomCode,
    makePlayerSecret,
    cleanRoomCode,
    configIsReady
  });

  init();
})();
