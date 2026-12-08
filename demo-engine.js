/* 体验版前端规则引擎（对应本地完整版后端引擎的等价前端实现）
 * ---------------------------------------------------------------
 * 为什么需要它：本地版本把「世界因果 / 门槛 / 物品用途 / 事件」放在 Python 后端，
 * GitHub Pages 只能托管静态文件，所以这里把同一套规则用前端重写一遍，
 * 并通过拦截 fetch('/api/v2/*') 把页面与本地后端隔开。
 *
 * 边界：
 * - 只读 DEMO_WORLD / DEMO_PROFILE（虚构演示数据），不读真实档案；
 * - 不联网、不调模型；对话一律走「规则兜底 + 模拟回复」，界面按「模拟」标注；
 * - 状态只存在内存里，刷新即回到初始状态；不写 localStorage / sessionStorage / Cookie。
 */
(function (global) {
  'use strict';

  const W = global.DEMO_WORLD;
  const PROFILE = global.DEMO_PROFILE;

  /* ---------------------------------------------------------- 工具 */
  const pad = n => String(n).padStart(2, '0');
  const clone = o => JSON.parse(JSON.stringify(o));

  function nowStr() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  const todayStr = () => nowStr().slice(0, 10);
  const placeOf = id => W.places.find(p => p.id === id) || null;
  const hasItem = (st, id) => (st.inventory || []).some(i => i.id === id);
  const hasClue = (st, id) => (st.clues || []).some(c => c.id === id);
  const charName = id => {
    for (const p of W.places) if (p.character && p.character.id === id) return p.character.name;
    return id;
  };
  const flagLabel = f => (W.flag_labels || {})[f] || '这里有了新的变化';

  function blankState() {
    return {
      version: 2, world: null, place: null, turn: 0, visits: 0,
      inventory: [], clues: [], relations: {}, flags: {}, open_events: [],
      seen: [], visit_gained: [], visit_clues: [], visit_places: [], visit_flags: [],
      threads: [], updated_at: null
    };
  }
  function newStore() {
    return { version: 2, state: blankState(), records: [], memory: [], cards: [], turns: [] };
  }
  let store = newStore();

  /* ---------------------------------------------------------- 门槛与效果 */
  function gateOk(gate, st) {
    if (!gate) return { ok: true, hint: '' };
    const hint = gate.hint || '';
    for (const id of gate.items || []) if (!hasItem(st, id)) return { ok: false, hint };
    for (const id of gate.clues || []) if (!hasClue(st, id)) return { ok: false, hint };
    for (const f of gate.flags || []) if (st.flags[f] !== true) return { ok: false, hint };
    return { ok: true, hint: '' };
  }

  function addItem(st, item) {
    if (typeof item === 'string') {
      const meta = (W.items || {})[item];
      if (!meta) return null;
      item = { id: item, name: meta.name, text: meta.text || '', props: meta.props || [] };
    }
    if (hasItem(st, item.id)) return null;
    st.inventory.push({ id: item.id, name: item.name, text: item.text || '', props: item.props || [] });
    st.visit_gained.push(item.name);
    return '带走：' + item.name;
  }

  function addClue(st, clue) {
    if (!clue || hasClue(st, clue.id)) return null;
    st.clues.push({ id: clue.id, text: clue.text });
    st.visit_clues.push(clue.text);
    return '线索：' + clue.text;
  }

  function effect(st, eff) {
    const out = [];
    if (!eff) return out;
    if (eff.item) { const t = addItem(st, eff.item); if (t) out.push(t); }
    if (eff.clue) { const t = addClue(st, eff.clue); if (t) out.push(t); }
    if (eff.flag) {
      if (st.flags[eff.flag] !== true) {
        st.flags[eff.flag] = true;
        st.visit_flags.push(eff.flag);
        out.push('变化：' + flagLabel(eff.flag));
      }
    }
    if (eff.event) {
      const ev = eff.event;
      if (!(st.open_events || []).some(e => e.id === ev.id)) {
        st.open_events.push({ id: ev.id, text: ev.text });
        out.push('未完成的事：' + ev.text);
      }
    }
    if (eff.relation) {
      const cid = eff.character || 'keeper';
      st.relations[cid] = (st.relations[cid] || 0) + Number(eff.relation);
      out.push('关系：和' + charName(cid) + '更熟了');
    }
    return out;
  }

  function keeperLine(place, st) {
    const ch = place.character;
    if (!ch) return '';
    if (st.flags.book_returned) return ch.line_done || ch.line || '';
    if ((st.relations[ch.id] || 0) >= 2) return ch.line_warm || ch.line || '';
    return ch.line || '';
  }

  function exitsFor(place, st) {
    const out = [];
    for (const pid of place.exits || []) {
      const target = placeOf(pid);
      if (!target) continue;
      const g = gateOk(target.gate, st);
      out.push({ id: 'goto:' + pid, label: target.name, locked: !g.ok, hint: g.ok ? '' : g.hint });
    }
    return out;
  }

  function objectView(obj, st) {
    const g = gateOk(obj.locked, st);
    let taken = false;
    const y = obj.yields || {};
    if (y.item) taken = hasItem(st, typeof y.item === 'string' ? y.item : y.item.id);
    return {
      id: obj.id, name: obj.name, kind: obj.kind || 'object', hint: obj.hint || '',
      x: obj.x === undefined ? 50 : obj.x, y: obj.y === undefined ? 50 : obj.y,
      shape: obj.shape || 'object', seen: st.seen.indexOf(obj.id) >= 0,
      taken: taken, locked: !g.ok, lock_hint: g.ok ? '' : g.hint
    };
  }

  function eventMeta() {
    const meta = {};
    for (const p of W.places) for (const o of p.objects || []) {
      const ev = (o.yields || {}).event;
      if (ev && ev.id) meta[ev.id] = ev;
    }
    for (const ev of W.events || []) {
      const sub = (ev.then || {}).event;
      if (sub && sub.id) meta[sub.id] = sub;
    }
    return meta;
  }

  function pendingEvents(st) {
    const meta = eventMeta();
    return (st.open_events || []).filter(e => {
      const closedBy = (meta[e.id] || {}).closed_by || [];
      return !(closedBy.length && closedBy.every(f => st.flags[f] === true));
    });
  }

  function doneThisVisit(st) {
    const map = W.event_done || {};
    const out = [];
    for (const f of st.visit_flags || []) {
      const lab = map[f];
      if (lab && out.indexOf(lab) < 0) out.push(lab);
    }
    return out;
  }

  function eventSay(ev) {
    const say = (ev.then || {}).say;
    if (!say) return null;
    return {
      name: say.name || '守夜人',
      from: say.from || '',
      text: (say.text || '').replace('{keeper}', charName('keeper'))
    };
  }

  function buildEvent(place, st, records, resumed) {
    if (resumed && records && records.length) {
      const last = records[records.length - 1];
      const gained = Array.from(new Set(last.gained || []));
      let lead = gained.length
        ? '你上次离开的时候，' + gained.join('、') + '还跟着你。'
        : '你上次离开的时候，手上什么也没多，不过图书馆记住了你来过。';
      const th = st.threads || [];
      if (th.length) lead += '你上次还提过一句「' + th[th.length - 1].text.slice(0, 24) + '」，不知道和这里有没有关系。';
      const twists = place.twists || ['屋子的样子比上次安静了一点。'];
      const twist = twists[st.turn % twists.length];
      return lead + '推开门的这一间是' + place.name + '——' + twist;
    }
    return place.desc;
  }

  function buildScene(st, records, resumed) {
    let place = placeOf(st.place);
    if (!place) { place = W.places[0]; st.place = place.id; }
    const objects = place.objects.map(o => objectView(o, st));
    const char = place.character || null;
    const choices = [];
    for (const o of objects) {
      if (!o.seen && !o.taken) {
        choices.push({ id: 'observe:' + o.id, label: (o.locked ? '（锁着）' : '看看') + o.name });
      }
    }
    if (char) choices.push({ id: 'talk:' + char.id, label: '跟' + char.name + '说句话' });
    for (const pid of (place.exits || []).slice(0, 2)) {
      const t = placeOf(pid);
      if (!t) continue;
      if (gateOk(t.gate, st).ok) choices.push({ id: 'goto:' + pid, label: '去' + t.name });
    }
    return {
      world: { id: W.id, name: W.name, tagline: W.tagline || '', rules: W.rules || [], palette: W.palette || {} },
      place: { id: place.id, name: place.name, desc: place.desc },
      objects: objects,
      character: char ? {
        id: char.id, name: char.name, goal: char.goal || '',
        line: keeperLine(place, st),
        warm: (st.relations[char.id] || 0) >= 2,
        changed: !!st.flags.book_returned
      } : null,
      event: buildEvent(place, st, records, resumed),
      choices: choices.slice(0, 5),
      exits: exitsFor(place, st),
      turn: st.turn, visits: st.visits, resumed: !!resumed,
      inventory: st.inventory, clues: st.clues, open_events: pendingEvents(st),
      threads: (st.threads || []).slice(-3),
      flags: st.flags,
      ai_mode: 'sim',
      memory: (store.memory || []).slice(-5).map(m => m.text),
      inventory_ids: Array.from(new Set(st.inventory.map(i => i.id))).sort()
    };
  }

  /* ---------------------------------------------------------- 进入 */
  function nextPlace(st, current) {
    const order = W.places.map(p => p.id);
    const start = order.indexOf(current) >= 0 ? order.indexOf(current) + 1 : 0;
    for (let i = 0; i < order.length; i++) {
      const cand = W.places[(start + i) % order.length];
      if (gateOk(cand.gate, st).ok && cand.id !== current) return cand;
    }
    return placeOf(current) || W.places[0];
  }

  function enter(worldId) {
    if (worldId && worldId !== W.id) return { ok: false, error: 'WORLD_NOT_FOUND' };
    let st = store.state;
    const records = store.records.filter(r => r.world === W.id);
    const resumed = records.length > 0 && st.world === W.id;
    if (st.world !== W.id) {
      st = blankState(); st.world = W.id; store.state = st;
    }
    st.place = resumed ? nextPlace(st, st.place).id : W.places[0].id;
    st.visits = (st.visits || 0) + 1;
    st.visit_gained = []; st.visit_clues = []; st.visit_flags = []; st.visit_places = [st.place];
    const scene = buildScene(st, records, resumed);
    if (resumed) {
      const last = records[records.length - 1];
      scene.resumed_from = { at: last.at, place: last.place_name, gained: last.gained };
    } else {
      scene.resumed_from = null;
    }
    return { ok: true, scene: scene };
  }

  /* ---------------------------------------------------------- 行为 */
  const INTENT_PATTERNS = [
    ['remember', /记住|别忘了|帮我记|下次还|记下来/],
    ['take', /拿走|带走|捡起|收起|装进|拿起|放进|揣/],
    ['use', /用.{0,6}(试试|看看|一下)|拿.{0,4}照|举起来|打开它/],
    ['question', /为什么|怎么会|怎么|是什么|这是什么|是谁|哪里|会不会|能不能|是不是/],
    ['move', /往里走|去别|换个地|走一走|过去看看|进去|离开这里|下去|上楼/],
    ['feeling', /害怕|难过|开心|喜欢|讨厌|有点想|不敢|担心/]
  ];
  function classify(text) {
    for (const [name, re] of INTENT_PATTERNS) if (re.test(text)) return name;
    return 'explore';
  }

  function observe(st, obj) {
    const g = gateOk(obj.locked, st);
    if (!g.ok) return [obj.name + '还打不开。' + g.hint, [], false];
    if (st.seen.indexOf(obj.id) >= 0) {
      const y = obj.yields || {};
      if (y.item) return [obj.name + '你已经拿过了，它这会儿是空的。', [], true];
      return [obj.name + '你已经看过了，它还是原来的样子。', [], true];
    }
    st.seen.push(obj.id);
    return [obj.narration || '', effect(st, obj.yields), true];
  }

  function move(st, targetId) {
    const target = placeOf(targetId);
    if (!target) return ['那扇门后面只有墙。', [], false];
    const g = gateOk(target.gate, st);
    if (!g.ok) return [target.name + '进不去。' + g.hint, [], false];
    st.place = targetId;
    if (st.visit_places.indexOf(targetId) < 0) st.visit_places.push(targetId);
    return ['你推开门。这里是' + target.name + '——' + target.desc, ['到了：' + target.name], true];
  }

  function useItem(st, itemId) {
    const it = st.inventory.find(i => i.id === itemId);
    if (!it) return ['你身上没有这个东西。', [], false];
    const meta = (W.items || {})[itemId] || {};
    const use = (meta.uses || {})[st.place];
    if (!use) {
      const props = (it.props || []).join('、') || '说不清有什么用';
      return ['你在这里摆弄了一下' + it.name + '，没什么反应。（' + props + '）', [], false];
    }
    return [use.narration || '', effect(st, use.effect), true];
  }

  function evalEvents(st) {
    const out = [];
    for (const ev of W.events || []) {
      const after = ev.then || {};
      if (after.flag && st.flags[after.flag]) continue;
      const when = ev.when || {};
      if (when.place && when.place !== st.place) continue;
      if ((when.items || []).some(i => !hasItem(st, i))) continue;
      if ((when.clues || []).some(c => !hasClue(st, c))) continue;
      if ((when.flags || []).some(f => st.flags[f] !== true)) continue;
      const rel = when.relation || {};
      if (Object.keys(rel).some(k => (st.relations[k] || 0) < rel[k])) continue;
      out.push({ id: ev.id, narration: after.narration || '', effects: effect(st, after), say: eventSay(ev) });
    }
    return out;
  }

  function talk(st, place) {
    const ch = place.character;
    st.relations[ch.id] = (st.relations[ch.id] || 0) + 1;
    st.flags.asked_keeper = true;
    const narration = ch.name + '抬眼看你，把手里的事先放下了。「' + keeperLine(place, st) + '」';
    const eff = ['关系：和' + ch.name + '更熟了'];
    if ((st.relations[ch.id] || 0) >= 1 && ch.talk_clue) {
      const t = addClue(st, ch.talk_clue);
      if (t) eff.push(t);
    }
    return [narration, eff];
  }

  function applyActions(st, actions, place) {
    const narr = [], eff = [], ignored = [];
    const objIds = place.objects.map(o => o.id);
    const allowedFlags = W.allowed_flags || [];
    for (const a of (actions || []).slice(0, 3)) {
      if (!a || typeof a !== 'object') { ignored.push('malformed'); continue; }
      const t = a.type, tg = a.target;
      if (t === 'observe' && objIds.indexOf(tg) >= 0) {
        const o = place.objects.find(x => x.id === tg);
        const r = observe(st, o);
        narr.push(r[0]); eff.push.apply(eff, r[1]);
      } else if (t === 'use') {
        const r = useItem(st, tg);
        narr.push(r[0]); eff.push.apply(eff, r[1]);
      } else if (t === 'talk' && place.character && tg === place.character.id) {
        const r = talk(st, place);
        narr.push(r[0]); eff.push.apply(eff, r[1]);
      } else if (t === 'goto') {
        if (tg === st.place) { ignored.push('goto_same'); continue; }
        const r = move(st, tg);
        if (r[2]) { narr.push(r[0]); eff.push.apply(eff, r[1]); }
        else ignored.push('goto_blocked');
      } else if (t === 'flag') {
        if (allowedFlags.indexOf(tg) >= 0) st.flags[tg] = true;
        else ignored.push('flag_not_allowed');
      } else {
        ignored.push('not_allowed:' + String(t).slice(0, 20));
      }
    }
    return [narr, eff, ignored];
  }

  function act(payload) {
    const st = store.state;
    if (!st.world) return { ok: false, error: 'NOT_IN_WORLD' };
    const records = store.records.filter(r => r.world === st.world);
    const place = placeOf(st.place) || W.places[0];

    const choice = (payload.choice || '').trim();
    const text = (payload.text || '').trim();
    let narration = '', effects = [], intent = 'explore', ai = null, blocked = false, ignored = [];

    if (choice) {
      const idx = choice.indexOf(':');
      const kind = idx < 0 ? choice : choice.slice(0, idx);
      const target = idx < 0 ? '' : choice.slice(idx + 1);
      if (kind === 'observe') {
        const obj = place.objects.find(o => o.id === target);
        if (!obj) return { ok: false, error: 'OBJECT_NOT_FOUND' };
        const r = observe(st, obj);
        narration = r[0]; effects = r[1]; blocked = !r[2]; intent = 'observe';
      } else if (kind === 'talk') {
        if (!place.character || target !== place.character.id) return { ok: false, error: 'NO_CHARACTER' };
        const r = talk(st, place);
        narration = r[0]; effects = r[1]; intent = 'talk';
      } else if (kind === 'use') {
        const r = useItem(st, target);
        narration = r[0]; effects = r[1]; blocked = !r[2]; intent = 'use';
      } else if (kind === 'goto' || kind === 'move') {
        let tid = target && target !== 'next' ? target : '';
        if (!tid) {
          const openExit = exitsFor(place, st).find(e => !e.locked);
          if (openExit) tid = openExit.id.split(':')[1];
        }
        if (!tid) { narration = '这里的门都还推不开。'; blocked = true; }
        else {
          const r = move(st, tid);
          narration = r[0]; effects = r[1]; blocked = !r[2];
        }
        intent = 'move';
      } else if (kind === 'thread') {
        const th = (st.threads || []).find(t => t.id === target);
        narration = th ? '你又想起自己说过的那句「' + th.text + '」。' : '那件事你已经不记得了。';
        intent = 'explore';
      } else {
        return { ok: false, error: 'UNKNOWN_CHOICE' };
      }
      st.turn += 1;
    } else if (text) {
      const sceneCtx = buildScene(st, records, false);
      const plan = interpret(sceneCtx, text, store.turns);
      intent = plan.intent || classify(text);
      ai = { mode: plan.mode, text: plan.reply, error: plan.error };
      const r = applyActions(st, plan.actions || [], place);
      narration = r[0].filter(Boolean).join('\n');
      effects = effects.concat(r[1]);
      ignored = r[2];
      if (!(plan.actions || []).length && text.length >= 6) {
        st.threads.push({ id: 't_' + nowStr().slice(-8), text: text.slice(0, 40), place: st.place, at: nowStr() });
        st.threads = st.threads.slice(-6);
      }
      if (intent === 'remember' && !store.memory.some(m => m.text === text)) {
        store.memory.push({ id: 'm_' + Date.now(), text: text.slice(0, 160), source: 'child_explicit', at: nowStr(), visits_after: st.visits });
      }
      st.turn += 1;
      store.turns.push({ role: 'user', content: text.slice(0, 300) });
      if (plan.reply) store.turns.push({ role: 'assistant', content: plan.reply.slice(0, 300) });
      store.turns = store.turns.slice(-20);
    } else {
      return { ok: false, error: 'EMPTY_ACTION' };
    }

    const triggered = evalEvents(st);
    let say = null;
    if (triggered.length) {
      narration = (narration ? narration + '\n' : '') + triggered.map(t => t.narration).join('\n');
      triggered.forEach(t => {
        effects = effects.concat(t.effects);
        if (t.say) say = t.say;
      });
    }

    const scene = buildScene(st, records, false);
    return {
      ok: true, scene: scene, narration: narration, effects: effects, intent: intent,
      ai: ai, blocked: blocked, ignored: ignored, events: triggered.map(t => t.id), say: say
    };
  }

  /* ---------------------------------------------------------- 结束与记录 */
  function leave() {
    const st = store.state;
    if (!st.world) return { ok: false, error: 'NOT_IN_WORLD' };
    const place = placeOf(st.place) || { name: '?' };
    const gained = Array.from(new Set(st.visit_gained || []));
    const places = (st.visit_places || []).map(p => placeOf(p)).filter(Boolean).map(p => p.name);
    const flags = Object.keys(st.flags || {}).filter(f => st.flags[f]);
    const pending = pendingEvents(st);
    const doneNow = doneThisVisit(st);
    const tail = pending.length
      ? '留下' + pending.length + '件还没弄明白的事。'
      : '这次没有留下还没弄明白的事。';
    const record = {
      id: 'r_' + nowStr().replace(/[-: ]/g, ''),
      at: nowStr(), date: todayStr(), world: W.id, world_name: W.name,
      place: st.place, place_name: place.name, places: places,
      gained: gained, clues: (st.visit_clues || []).slice(-3),
      open_events: pending.map(e => e.text),
      done: doneNow,
      flags: flags, threads: (st.threads || []).map(t => t.text).slice(-2),
      turns: st.turn || 0,
      summary: '在' + W.name + '的' + place.name + '待了一会儿，' +
        (gained.length ? '带走了' + gained.join('、') : '什么也没带走') + '，' + tail
    };
    store.records.push(record);
    const moments = record.clues.slice(0, 3).map(c => '发现了：' + c);
    if (gained.length) moments.push('带走了' + gained.join('、'));
    doneNow.forEach(d => { if (moments.indexOf(d) < 0) moments.push(d); });
    const card = {
      date: todayStr(), world: W.name, place: place.name, turns: st.turn || 0, moments: moments,
      next_hook: st.flags.book_returned
        ? '书回来了，图书馆今晚大概不会再重新排列。'
        : '下次进门，图书馆会把你带到另一间屋子；你带走过的东西还在你身上。'
    };
    store.cards.push(card);
    st.seen = []; st.visit_gained = []; st.visit_clues = []; st.visit_flags = []; st.turn = 0;
    store.turns = [];
    return { ok: true, record: record, card: card, next: { world: W.id, hint: card.next_hook } };
  }

  function currentScene() {
    const st = store.state;
    if (!st.world) return { ok: false, error: 'NOT_IN_WORLD' };
    const records = store.records.filter(r => r.world === st.world);
    return { ok: true, scene: buildScene(st, records, false) };
  }

  function worldMeta() {
    return [{ id: W.id, name: W.name, tagline: W.tagline || '', entry_hint: W.entry_hint || '', rules: W.rules || [], size: W.places.length }];
  }

  function snapshot() {
    const c = PROFILE.child || {};
    const cur = PROFILE.curriculum || {};
    return {
      ok: true,
      profile: {
        alias: c.alias, age: c.age, grade: c.grade,
        interests: c.interests || [], position: cur.position || {},
        textbook: cur.textbook || {}, source: PROFILE.meta || {},
        strengths: c.strengths || [], support: c.support || []
      },
      state: store.state,
      records: store.records.slice(-5),
      cards: store.cards.slice(-3),
      memory: store.memory.slice(-5),
      worlds: worldMeta(),
      ai: { enabled: false, model: '体验版（无后端，模拟对话）' }
    };
  }

  /* ---------------------------------------------------------- 规则兜底对话 */
  const RULES = [
    [/记住|别忘了|帮我记|记下来/, 'remember'],
    [/拿走|带走|捡起|收起|装进|拿起/, 'take'],
    [/害怕|难过|开心|喜欢|讨厌|不敢|担心/, 'feeling']
  ];

  const SIM_LINES = {
    observe: '嗯，我也想知道它是怎么到这儿来的。你再多看它一眼，说不定还有没露出来的地方。',
    question: '这个我不敢乱说，得看了才知道。不过我可以陪你一起猜，猜错了也没关系。',
    take: '你拿起来了，它现在在你口袋里。下次进来它还在。',
    move: '好，那我们往里走。这地方每换一间屋子，都不太一样。',
    feeling: '听起来这件事在你心里占了不少地方。你想说的时候就说，我在这儿。',
    remember: '嗯，我记下了。下次你进来，我会先想起这件事。',
    use: '你把它拿在手里试了试，好像有点反应，又好像还没有。',
    talk: '阿灰把手里的事放下了一点，像是在等你先开口。',
    explore: '嗯。你想看哪儿，我们就去哪儿。'
  };

  function rulePlan(scene, text) {
    const objs = scene.objects || [];
    const inv = scene.inventory || [];
    const exits = scene.exits || [];
    const ch = scene.character;
    let intent = 'explore';
    let actions = [];

    const namedObj = objs.find(o => o.name && text.indexOf(o.name) >= 0);
    const namedItem = inv.find(i => text.indexOf(i.name) >= 0);
    const namedPlace = exits.find(e => text.indexOf(e.label) >= 0);

    if (/记住|别忘了|帮我记|记下来/.test(text)) {
      intent = 'remember';
    } else if (namedItem && /用|拿|举|照|试|打开|放/.test(text)) {
      intent = 'use'; actions = [{ type: 'use', target: namedItem.id }];
    } else if (namedPlace) {
      intent = 'move'; actions = [{ type: 'goto', target: namedPlace.id.split(':')[1] }];
    } else if (namedObj) {
      intent = /为什么|怎么|是什么|是不是|会不会|哪里/.test(text) ? 'question' : 'observe';
      actions = [{ type: 'observe', target: namedObj.id }];
    } else if (/拿走|带走|捡起|拿起|装进/.test(text)) {
      const target = objs.find(o => o.kind === 'item' && !o.taken);
      intent = 'take';
      if (target) actions = [{ type: 'observe', target: target.id }];
    } else if (ch && (text.indexOf(ch.name) >= 0 || /守夜人|他/.test(text))) {
      intent = 'talk'; actions = [{ type: 'talk', target: ch.id }];
    } else if (/为什么|怎么会|是什么|是谁|哪里|会不会|能不能|是不是/.test(text)) {
      intent = 'question';
    } else if (/害怕|难过|开心|喜欢|讨厌|不敢|担心/.test(text)) {
      intent = 'feeling';
    } else if (/往里走|去别|换个地|进去|下去|过去看看/.test(text)) {
      const target = exits.find(e => !e.locked);
      intent = 'move';
      if (target) actions = [{ type: 'goto', target: target.id.split(':')[1] }];
    }
    return { intent: intent, actions: actions };
  }

  function simReply(scene, text, intent, actions) {
    const placeName = (scene.place && scene.place.name || '').trim();
    const objs = {};
    (scene.objects || []).forEach(o => { objs[o.id] = o; });
    const clues = scene.clues || [];
    if (actions && actions.length) {
      const a = actions[0];
      if (a.type === 'observe' && objs[a.target]) {
        const o = objs[a.target];
        if (o.locked) return (o.name + '现在打不开。' + (o.lock_hint || '')).trim();
        return SIM_LINES.observe;
      }
      if (a.type === 'goto') return SIM_LINES.move;
      if (a.type === 'use') return SIM_LINES.use;
      if (a.type === 'talk') return SIM_LINES.talk;
    }
    if (intent === 'question') {
      if (text.indexOf('为什么') >= 0 && clues.length) {
        return '我也说不好。你已经知道「' + clues[clues.length - 1].text.slice(0, 26) + '」，也许答案跟这个有关。';
      }
      return SIM_LINES.question;
    }
    if (placeName && intent === 'explore') return '这里就是' + placeName + '。你想看什么，走过去就行。';
    return SIM_LINES[intent] || SIM_LINES.explore;
  }

  function interpret(scene, text) {
    const plan = rulePlan(scene, text);
    return {
      intent: plan.intent, actions: plan.actions, mode: 'sim',
      reply: simReply(scene, text, plan.intent, plan.actions),
      error: null
    };
  }

  /* ---------------------------------------------------------- 接口桥（拦截 fetch） */
  function handle(path, body) {
    const name = path.replace(/^.*\/api\/v2\//, '').replace(/[?#].*$/, '');
    if (name === 'state') return snapshot();
    // 体验版便利：深链直接看某一幕时若还没进世界，就先进入（本地版本没有这条，
    // 因为本地是由截图脚本先调 enter）。只影响静态体验版。
    if (name === 'scene') return store.state.world ? currentScene() : enter(W.id);
    if (name === 'worlds') return { ok: true, worlds: worldMeta() };
    if (name === 'health') return { ok: true, demo: true, ai_enabled: false };
    if (name === 'enter') return enter((body && body.world) || W.id);
    if (name === 'act') return act(body || {});
    if (name === 'leave') return leave();
    if (name === 'profile') return { ok: true, profile: PROFILE };
    if (name === 'reset') { store = newStore(); return { ok: true }; }
    return { ok: false, error: 'NOT_FOUND' };
  }

  const realFetch = global.fetch ? global.fetch.bind(global) : null;
  global.fetch = function (url, opt) {
    const u = String(url && url.url ? url.url : url);
    if (u.indexOf('/api/v2/') >= 0) {
      let body = {};
      try { if (opt && opt.body) body = JSON.parse(opt.body); } catch (e) { body = {}; }
      const out = handle(u, body);
      return Promise.resolve(new Response(JSON.stringify(out), {
        status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' }
      }));
    }
    // 非本应用接口：体验版没有别的请求；若存在，也不让它碰到任何本地服务
    if (realFetch) return realFetch(url, opt);
    return Promise.resolve(new Response('', { status: 404 }));
  };

  global.DEMO_ENGINE = { snapshot: snapshot, handle: handle, reset: function () { store = newStore(); } };
})(window);
