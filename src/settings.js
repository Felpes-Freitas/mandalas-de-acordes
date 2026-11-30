// Ajustes do usuário, salvos no navegador, e o painel da engrenagem.

const STORAGE_KEY = 'mandala-ajustes';

const DEFAULTS = {
  activation: 'latch',  // 'hold' = segurar | 'latch' = tocar e manter
  transition: 'glide',  // 'glide' = deslizar notas | 'mix' = misturar volume
  duration: 0.8,        // segundos (ou multiplicador, com smartDistance)
  smartDistance: false,
  snap: true,
  volume: 0.7,
};

/** Distância (unidades do mundo) que vale 1× no modo de distância inteligente. */
export const SMART_REFERENCE = 150;

export function createSettings() {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    // nomes antigos
    if (stored.act) stored.activation = stored.act;
    if (stored.tr) stored.transition = stored.tr;
    if (stored.dur !== undefined) stored.duration = stored.dur;
    if (stored.smart !== undefined) stored.smartDistance = stored.smart;
    if (stored.vol !== undefined) stored.volume = stored.vol;
  } catch { /* sem armazenamento disponível */ }

  const values = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (k in stored) values[k] = stored[k];
  const listeners = new Set();

  return {
    get: (k) => values[k],
    set(k, v) {
      if (values[k] === v) return;
      values[k] = v;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(values)); } catch { /* ignora */ }
      for (const fn of listeners) fn(k, v);
    },
    onChange: (fn) => listeners.add(fn),
    /** Tempo de uma transição por toque entre dois pontos. */
    transitionTime(from, to) {
      if (!values.smartDistance || !from || !to) return values.duration;
      return values.duration * Math.hypot(from.x - to.x, from.y - to.y) / SMART_REFERENCE;
    },
  };
}

const HINTS = {
  hold: 'O acorde soa enquanto você segura. Solte e ele para.',
  latch: 'Um toque liga o acorde, e ele continua soando. Arraste para mover o foco pelo espaço e solte onde quiser: o som fica ali. Toque em outro acorde para ir até ele, ou no acorde que está soando para parar.',
  glide: 'Cada nota escorrega até a nota correspondente do próximo acorde.',
  mix: 'Os dois acordes soam juntos e o volume passa de um para o outro.',
};

/** Liga os controles do painel aos ajustes. */
export function bindPanel(root, settings) {
  const $ = (s) => root.querySelector(s);
  const segments = [...root.querySelectorAll('[data-setting]')];

  const sync = () => {
    for (const b of segments) b.setAttribute('aria-pressed', String(settings.get(b.dataset.setting) === b.dataset.value));
    $('#activation-hint').textContent = HINTS[settings.get('activation')];
    $('#transition-hint').textContent = HINTS[settings.get('transition')];

    const d = settings.get('duration');
    const smart = settings.get('smartDistance');
    $('#duration').value = d;
    $('#smart').checked = smart;
    $('#snap').checked = settings.get('snap');
    $('#volume').value = settings.get('volume');
    $('#volume-out').textContent = `${Math.round(settings.get('volume') * 100)}%`;
    if (smart) {
      $('#duration-title').textContent = 'Velocidade da transição (multiplicador)';
      $('#duration-out').textContent = `×${d.toFixed(1)}`;
      $('#duration-hint').textContent = `Acorde vizinho ≈ ${(d * 0.7).toFixed(1)} s · lado oposto ≈ ${(d * 800 / SMART_REFERENCE).toFixed(1)} s`;
    } else {
      $('#duration-title').textContent = 'Duração ao trocar com um toque';
      $('#duration-out').textContent = `${d.toFixed(1)} s`;
      $('#duration-hint').textContent = 'Toda troca leva o mesmo tempo, perto ou longe.';
    }
  };

  for (const b of segments) b.addEventListener('click', () => settings.set(b.dataset.setting, b.dataset.value));
  $('#duration').addEventListener('input', (e) => settings.set('duration', Number(e.target.value)));
  $('#volume').addEventListener('input', (e) => settings.set('volume', Number(e.target.value)));
  $('#smart').addEventListener('change', (e) => settings.set('smartDistance', e.target.checked));
  $('#snap').addEventListener('change', (e) => settings.set('snap', e.target.checked));
  settings.onChange(sync);
  sync();
}
