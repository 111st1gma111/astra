let S, sel = null, rec = null;
const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const STEP_TYPES = {
  kill: 'Завершить процесс', url: 'Открыть ссылку / видео', launch: 'Запустить программу', delay: 'Задержка (сек)',
  if_hour: 'Только если час ≥', speak: 'Сказать вслух', notify: 'Уведомление', anim: 'Анимация компаньона'
};
const PLUGINS = [
  { name: 'Рабочий режим', desc: 'Закрывает Discord, открывает почту', cmd: { name: 'Рабочий режим', phrase: 'рабочий режим', hotkey: '', steps: [{ type: 'kill', value: 'Discord' }, { type: 'url', value: 'https://mail.google.com' }, { type: 'speak', value: 'Рабочий режим включён' }] } },
  { name: 'Уютный вечер', desc: 'Лофи и танец', cmd: { name: 'Уютный режим', phrase: 'уютный режим', hotkey: '', steps: [{ type: 'url', value: 'https://www.youtube.com/results?search_query=lofi' }, { type: 'delay', value: '3' }, { type: 'anim', value: 'dance' }] } },
  { name: 'Звуки дождя', desc: 'Открывает фоновый дождь', cmd: { name: 'Звуки дождя', phrase: 'звуки дождя', hotkey: '', steps: [{ type: 'url', value: 'https://www.youtube.com/results?search_query=rain+sounds' }] } }
];
const uid = () => Math.random().toString(36).slice(2, 8);
const save = () => window.api.saveSettings(S);

function applyTheme() { document.body.dataset.theme = S.theme; document.documentElement.style.setProperty('--accent', S.accent); }
function addMsg(t, u) { const d = document.createElement('div'); d.className = 'm' + (u ? ' u' : ''); d.textContent = t; $('#chat').append(d); d.scrollIntoView(); }

function speak(text) {
  if (!text) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ru-RU'; u.rate = S.voice.rate; u.volume = S.voice.volume;
  const v = speechSynthesis.getVoices().find((x) => x.name === S.voice.voiceName); if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
window.api.onSpeak(speak);

async function runCommand(c) {
  addMsg('▶ ' + c.name, false); window.api.setActivity('Команда: ' + c.name);
  const log = await window.api.runSteps(c.steps);
  log.forEach((l) => addMsg('✓ ' + l, false));
}
async function handleInput(raw) {
  const text = raw.trim(); if (!text) return; addMsg(text, true);
  const low = text.toLowerCase().replace(S.wake, '').replace(/^[\s,.!]+/, '');
  const hit = S.commands.find((c) => c.phrase && low.includes(c.phrase.toLowerCase()));
  if (hit) return runCommand(hit);
  if (!S.ai.key) { const r = 'Такой команды нет. Добавьте её во вкладке «Команды» или подключите ИИ.'; addMsg(r); return speak(r); }
  try {
    $('#chipAI').classList.add('on');
    const res = await fetch(S.ai.url.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.ai.key },
      body: JSON.stringify({ model: S.ai.model, messages: [{ role: 'system', content: S.ai.persona }, { role: 'user', content: text }] })
    });
    const j = await res.json(); const a = j.choices?.[0]?.message?.content || 'Нет ответа от ИИ.';
    addMsg(a); speak(a); window.api.anim('wave');
  } catch (e) { addMsg('Ошибка ИИ: ' + e.message); }
  $('#chipAI').classList.remove('on');
}

function listen() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return addMsg('Распознавание речи недоступно в этой сборке. Пишите команды текстом.');
  if (rec) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'ru-RU'; $('#chipSTT').classList.add('on');
  rec.onresult = (e) => handleInput(e.results[0][0].transcript);
  rec.onerror = () => addMsg('Не удалось распознать речь (нужен интернет для системного распознавателя).');
  rec.onend = () => { rec = null; $('#chipSTT').classList.remove('on'); };
  rec.start();
}

function renderCmds() {
  const l = $('#cmdList'); l.innerHTML = '';
  S.commands.forEach((c) => { const d = document.createElement('div'); d.className = 'ci' + (c.id === sel ? ' on' : ''); d.textContent = c.name; d.onclick = () => { sel = c.id; renderCmds(); }; l.append(d); });
  const n = document.createElement('button'); n.textContent = '+ Новая команда'; n.onclick = () => { const c = { id: uid(), name: 'Новая команда', phrase: 'новая', hotkey: '', steps: [] }; S.commands.push(c); sel = c.id; save(); renderCmds(); }; l.append(n);
  const c = S.commands.find((x) => x.id === sel), e = $('#cmdEdit'); if (!c) return;
  e.innerHTML = '';
  const f = (ph, k) => { const i = document.createElement('input'); i.placeholder = ph; i.value = c[k]; i.oninput = () => { c[k] = i.value; save(); }; i.style.marginBottom = '6px'; e.append(i); };
  f('Название', 'name'); f('Фраза-триггер (например: режим учёбы)', 'phrase'); f('Горячая клавиша (например: Ctrl+Alt+L)', 'hotkey');
  c.steps.forEach((s, idx) => {
    const d = document.createElement('div'); d.className = 'step';
    const sel2 = document.createElement('select'); for (const k in STEP_TYPES) { const o = new Option(STEP_TYPES[k], k); o.selected = k === s.type; sel2.add(o); }
    sel2.onchange = () => { s.type = sel2.value; save(); };
    const v = document.createElement('input'); v.value = s.value; v.oninput = () => { s.value = v.value; save(); };
    const x = document.createElement('button'); x.textContent = '✕'; x.onclick = () => { c.steps.splice(idx, 1); save(); renderCmds(); };
    d.append(sel2, v, x); e.append(d); const k = document.createElement('div'); k.className = 'link'; e.append(k);
  });
  const add = document.createElement('button'); add.textContent = '+ Шаг'; add.onclick = () => { c.steps.push({ type: 'speak', value: '' }); save(); renderCmds(); };
  const run = document.createElement('button'); run.textContent = '▶ Запустить'; run.className = 'accent'; run.onclick = () => runCommand(c);
  const del = document.createElement('button'); del.textContent = 'Удалить'; del.onclick = () => { S.commands = S.commands.filter((x) => x.id !== c.id); sel = null; save(); renderCmds(); $('#cmdEdit').innerHTML = ''; };
  e.append(add, ' ', run, ' ', del);
}

(async () => {
  S = await window.api.getSettings(); applyTheme();
  $$('#tabs button').forEach((b) => b.onclick = () => { $$('#tabs button,.tab').forEach((x) => x.classList.remove('on')); b.classList.add('on'); $('#' + b.dataset.tab).classList.add('on'); });
  $('#send').onclick = () => { handleInput($('#msg').value); $('#msg').value = ''; };
  $('#msg').onkeydown = (e) => { if (e.key === 'Enter') $('#send').click(); };
  $('#mic').onclick = listen; window.api.onPtt(listen);
  window.api.onHotkey((id) => { const c = S.commands.find((x) => x.id === id); if (c) runCommand(c); });

  ['wave', 'dance', 'idle'].forEach((a) => { const b = document.createElement('button'); b.textContent = { wave: '👋 Привет', dance: '💃 Танец', idle: '🧍 Покой' }[a]; b.onclick = () => window.api.anim(a); $('#anims').append(b); });
  $('#compOn').checked = S.companion; $('#compOn').onchange = (e) => { S.companion = e.target.checked; window.api.toggleCompanion(S.companion); save(); };

  $('#wake').value = S.wake; $('#ptt').value = S.voice.pttKey; $('#rate').value = S.voice.rate; $('#vol').value = S.voice.volume;
  const fillVoices = () => { const sel3 = $('#voiceName'); sel3.innerHTML = ''; speechSynthesis.getVoices().forEach((v) => { const o = new Option(v.name + ' (' + v.lang + ')', v.name); o.selected = v.name === S.voice.voiceName; sel3.add(o); }); };
  fillVoices(); speechSynthesis.onvoiceschanged = fillVoices;
  $('#testVoice').onclick = () => { S.voice.voiceName = $('#voiceName').value; S.voice.rate = +$('#rate').value; S.voice.volume = +$('#vol').value; speak('Привет! Я Лайра.'); };
  $('#aiUrl').value = S.ai.url; $('#aiKey').value = S.ai.key; $('#aiModel').value = S.ai.model; $('#aiPersona').value = S.ai.persona;
  $('#discordId').value = S.discordId; $('#accent').value = S.accent;
  $$('.themes button').forEach((b) => b.onclick = () => { S.theme = b.dataset.theme; applyTheme(); });
  $('#accent').oninput = (e) => { S.accent = e.target.value; applyTheme(); };
  $('#saveAll').onclick = async () => {
    S.wake = $('#wake').value.toLowerCase(); S.voice = { pttKey: $('#ptt').value, rate: +$('#rate').value, volume: +$('#vol').value, voiceName: $('#voiceName').value };
    S.ai = { url: $('#aiUrl').value, key: $('#aiKey').value, model: $('#aiModel').value, persona: $('#aiPersona').value };
    S.discordId = $('#discordId').value.trim(); await save(); $('#saved').textContent = 'Сохранено. Для Discord перезапустите Lyra.';
  };
  PLUGINS.forEach((p) => { const d = document.createElement('div'); d.className = 'plug'; d.innerHTML = `<div><b>${p.name}</b><div class="muted">${p.desc}</div></div>`;
    const b = document.createElement('button'); b.className = 'accent'; b.textContent = 'Установить';
    b.onclick = () => { S.commands.push({ ...p.cmd, id: uid() }); save(); renderCmds(); b.textContent = 'Установлено'; b.disabled = true; };
    d.append(b); $('#pluginList').append(d); });
  renderCmds(); window.api.setActivity('Готова помогать');
})();
