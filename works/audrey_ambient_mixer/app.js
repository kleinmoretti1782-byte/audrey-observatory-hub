/**
 * Audrey Star-Orbit Ambient Mixer — Application State, Presets, Recipes, Sleep Timer & Pomodoro
 */
(function (global) {
  'use strict';

  const STORAGE_STATE_KEY = 'audrey_ambient_mixer_state_v1';
  const STORAGE_RECIPES_KEY = 'audrey_ambient_mixer_recipes_v1';
  const MAX_CUSTOM_RECIPES = 4;

  const TRACK_ICONS = {
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24"/><path d="M8 19v2M12 17v4M16 19v2"/></svg>',
    fireplace: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3q1 4 4 6.5t3 5.5a7 7 0 1 1-14 0q0-2.5 2-5.5 0 2 2 2.5-1-3.5 3-9Z"/><path d="M12 22a3 3 0 0 0 3-3c0-1.5-1-2.5-3-4-2 1.5-3 2.5-3 4a3 3 0 0 0 3 3Z"/></svg>',
    cosmic_wind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>',
    night_train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="14" rx="3"/><path d="M4 11h16"/><path d="M12 3v8"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/><path d="M8 17l-2.5 4M16 17l2.5 4M7 20h10"/></svg>',
    wind_chimes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16"/><path d="M8 5v10"/><path d="M12 5v14"/><path d="M16 5v8"/><circle cx="8" cy="16.5" r="1.5"/><circle cx="12" cy="20" r="1.5"/><circle cx="16" cy="14.5" r="1.5"/></svg>',
    cafe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 0 1 0 8h-1"/><path d="M3 8h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Z"/><path d="M6 2v3M10 2v3M14 2v3"/></svg>',
    soft_typing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
    ocean_waves: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-1"/><path d="M2 14c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3.5-2 5-1"/><path d="M2 19c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5-.8"/></svg>'
  };

  const BUILTIN_PRESETS = {
    winter_observatory: {
      name: '冬夜天文台',
      whisper: '冬夜天文台已就绪～细雨轻拍穹顶，星风和风铃在远处回应你 ✨',
      tracks: {
        rain: { enabled: true, volume: 0.58, pan: -0.10 },
        cosmic_wind: { enabled: true, volume: 0.45, pan: 0.00 },
        wind_chimes: { enabled: true, volume: 0.42, pan: 0.28 }
      }
    },
    fireplace_code: {
      name: '壁炉读代码',
      whisper: '壁炉点亮啦～木柴噼啪作响，奥黛丽就坐在旁边陪你轻敲键盘喵 ♪',
      tracks: {
        fireplace: { enabled: true, volume: 0.68, pan: -0.25 },
        rain: { enabled: true, volume: 0.34, pan: -0.15 },
        soft_typing: { enabled: true, volume: 0.48, pan: 0.32 },
        cafe: { enabled: true, volume: 0.22, pan: 0.16 }
      }
    },
    midnight_train: {
      name: '午夜列车',
      whisper: '欢迎登上星轨夜行列车，听着铁轨节拍和窗外夜雨，慢慢放空吧 🌙',
      tracks: {
        night_train: { enabled: true, volume: 0.68, pan: -0.22 },
        rain: { enabled: true, volume: 0.50, pan: 0.18 },
        cosmic_wind: { enabled: true, volume: 0.28, pan: 0.00 }
      }
    },
    seaside_daydream: {
      name: '海边发呆',
      whisper: '浪花一呼一吸地拍岸，把思绪交给潮汐和星轨风铃吧 🌊',
      tracks: {
        ocean_waves: { enabled: true, volume: 0.72, pan: 0.00 },
        wind_chimes: { enabled: true, volume: 0.40, pan: 0.35 },
        cosmic_wind: { enabled: true, volume: 0.26, pan: -0.20 }
      }
    }
  };

  function safeStorageGet(key) {
    try {
      const raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      global.localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      // Ignore quota / privacy mode errors
    }
  }

  function formatMMSS(totalSeconds) {
    const clamped = Math.max(0, Math.ceil(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatPanLabel(pan) {
    const pct = Math.round(pan * 100);
    if (Math.abs(pct) < 4) return '居中';
    return pct < 0 ? `左 ${Math.abs(pct)}%` : `右 ${pct}%`;
  }

  function buildDefaultTracksState(defs) {
    const map = {};
    defs.forEach((d) => {
      map[d.id] = { enabled: false, volume: d.defaultVolume, pan: d.defaultPan };
    });
    // Start with Winter Observatory pre-selected so the mixer feels welcoming right away
    const initial = BUILTIN_PRESETS.winter_observatory.tracks;
    Object.keys(initial).forEach((id) => {
      if (map[id]) {
        map[id] = { ...map[id], ...initial[id] };
      }
    });
    return map;
  }

  function initApp() {
    const { TRACK_DEFS, AmbientAudioEngine } = global.AudreyAudio;
    const { AtmosphereVisualizer } = global.AudreyVisuals;

    // App State
    const savedState = safeStorageGet(STORAGE_STATE_KEY);
    const state = {
      theme: (savedState && savedState.theme === 'daylight') ? 'daylight' : 'midnight',
      isPlaying: false,
      masterVolume: (savedState && typeof savedState.masterVolume === 'number') ? savedState.masterVolume : 0.78,
      isMuted: false,
      pureMode: false,
      activePresetKey: (savedState && savedState.activePresetKey !== undefined) ? savedState.activePresetKey : 'winter_observatory',
      activeRecipeId: null,
      tracks: buildDefaultTracksState(TRACK_DEFS),
      recipes: Array.isArray(safeStorageGet(STORAGE_RECIPES_KEY))
        ? safeStorageGet(STORAGE_RECIPES_KEY).slice(0, MAX_CUSTOM_RECIPES)
        : [],

      // Sleep timer
      sleepMinutes: 0,
      sleepEndTime: null,
      sleepIntervalId: null,

      // Pomodoro
      pomoExpanded: false,
      pomoMode: 'focus', // 'focus' | 'break'
      pomoDurationSec: 25 * 60,
      pomoRemainingSec: 25 * 60,
      pomoRunning: false,
      pomoEndTime: null,
      pomoIntervalId: null
    };

    if (savedState && savedState.tracks) {
      TRACK_DEFS.forEach((d) => {
        const s = savedState.tracks[d.id];
        if (s && typeof s.volume === 'number' && typeof s.pan === 'number') {
          state.tracks[d.id] = {
            enabled: Boolean(s.enabled),
            volume: Math.min(1, Math.max(0, s.volume)),
            pan: Math.min(0.8, Math.max(-0.8, s.pan))
          };
        }
      });
    }

    // DOM References
    const dom = {
      canvas: document.getElementById('atmosphereCanvas'),
      audreyWhisper: document.getElementById('audreyWhisper'),
      pureModeBtn: document.getElementById('pureModeBtn'),
      exitPureModeBtn: document.getElementById('exitPureModeBtn'),
      pureModeDock: document.getElementById('pureModeDock'),
      purePlayBtn: document.getElementById('purePlayBtn'),
      purePlayLabel: document.getElementById('purePlayLabel'),
      pureSleepBadge: document.getElementById('pureSleepBadge'),
      themeToggleBtn: document.getElementById('themeToggleBtn'),
      themeToggleLabel: document.getElementById('themeToggleLabel'),
      themeIconMoon: document.getElementById('themeIconMoon'),
      themeIconSun: document.getElementById('themeIconSun'),

      playPauseBtn: document.getElementById('playPauseBtn'),
      iconPlay: document.getElementById('iconPlay'),
      iconPause: document.getElementById('iconPause'),
      playBtnText: document.getElementById('playBtnText'),

      muteBtn: document.getElementById('muteBtn'),
      iconVolOn: document.getElementById('iconVolOn'),
      iconVolMute: document.getElementById('iconVolMute'),
      masterVolumeSlider: document.getElementById('masterVolumeSlider'),
      masterVolumeValue: document.getElementById('masterVolumeValue'),

      sleepPills: document.getElementById('sleepPills'),
      sleepCountdown: document.getElementById('sleepCountdown'),

      pomoToggleBtn: document.getElementById('pomoToggleBtn'),
      pomoMiniBadge: document.getElementById('pomoMiniBadge'),
      pomoDrawer: document.getElementById('pomoDrawer'),
      pomoFocusBtn: document.getElementById('pomoFocusBtn'),
      pomoBreakBtn: document.getElementById('pomoBreakBtn'),
      pomoTimeDisplay: document.getElementById('pomoTimeDisplay'),
      pomoProgressFill: document.getElementById('pomoProgressFill'),
      pomoStartPauseBtn: document.getElementById('pomoStartPauseBtn'),
      pomoResetBtn: document.getElementById('pomoResetBtn'),
      pomoChimeTestBtn: document.getElementById('pomoChimeTestBtn'),

      builtinPresets: document.getElementById('builtinPresets'),
      randomMixBtn: document.getElementById('randomMixBtn'),
      clearAllBtn: document.getElementById('clearAllBtn'),
      recipeCount: document.getElementById('recipeCount'),
      customRecipesList: document.getElementById('customRecipesList'),
      openSaveRecipeBtn: document.getElementById('openSaveRecipeBtn'),
      saveRecipeForm: document.getElementById('saveRecipeForm'),
      recipeNameInput: document.getElementById('recipeNameInput'),
      cancelSaveRecipeBtn: document.getElementById('cancelSaveRecipeBtn'),

      tracksGrid: document.getElementById('tracksGrid'),
      activeTrackSummary: document.getElementById('activeTrackSummary')
    };

    // Instantiate Engines
    let visualizer = null;
    const audioEngine = new AmbientAudioEngine({
      onAudioEvent: (type, payload) => {
        if (visualizer) {
          visualizer.pushAudioEvent(type, payload);
        }
      }
    });

    visualizer = new AtmosphereVisualizer(dom.canvas, {
      getLevels: () => audioEngine.getEffectiveLevels(),
      getOceanPhase: () => audioEngine.getOceanPhase()
    });

    // Expose cleanly for debugging & automated verification
    global.__audreyMixer = {
      audioEngine,
      visualizer,
      getDiagnostics: () => audioEngine.getDiagnostics(),
      setSleepRemainingForTest: (seconds) => {
        if (seconds <= 0) {
          setSleepTimer(0);
          return;
        }
        state.sleepMinutes = 15;
        state.sleepEndTime = Date.now() + seconds * 1000;
        startSleepTick();
      }
    };

    // Sync initial audio parameters
    audioEngine.setMasterVolume(state.masterVolume);
    audioEngine.applyTrackStates(state.tracks);

    function setWhisper(text) {
      dom.audreyWhisper.textContent = text;
    }

    function persistState() {
      safeStorageSet(STORAGE_STATE_KEY, {
        theme: state.theme,
        masterVolume: state.masterVolume,
        activePresetKey: state.activePresetKey,
        tracks: state.tracks
      });
    }

    function persistRecipes() {
      safeStorageSet(STORAGE_RECIPES_KEY, state.recipes);
    }

    /* =========================================================================
       Theme & Pure Mode
       ========================================================================= */
    function applyTheme(theme) {
      state.theme = theme === 'daylight' ? 'daylight' : 'midnight';
      document.documentElement.setAttribute('data-theme', state.theme);
      visualizer.setTheme(state.theme);

      const isDay = state.theme === 'daylight';
      dom.themeToggleLabel.textContent = isDay ? '晨光白昼' : '午夜星空';
      dom.themeIconMoon.classList.toggle('hidden', isDay);
      dom.themeIconSun.classList.toggle('hidden', !isDay);
      persistState();
    }

    function setPureMode(enabled) {
      state.pureMode = Boolean(enabled);
      document.body.classList.toggle('pure-mode', state.pureMode);
      dom.pureModeDock.classList.toggle('hidden', !state.pureMode);
      dom.pureModeDock.setAttribute('aria-hidden', String(!state.pureMode));
    }

    /* =========================================================================
       Playback, Master Volume & Mute
       ========================================================================= */
    function countActiveTracks() {
      return TRACK_DEFS.reduce((acc, d) => acc + (state.tracks[d.id].enabled ? 1 : 0), 0);
    }

    function syncPlaybackUI() {
      document.body.classList.toggle('is-playing', state.isPlaying);
      dom.playPauseBtn.setAttribute('aria-pressed', String(state.isPlaying));
      dom.iconPlay.classList.toggle('hidden', state.isPlaying);
      dom.iconPause.classList.toggle('hidden', !state.isPlaying);
      dom.playBtnText.textContent = state.isPlaying ? '暂停声景' : '开始聆听';
      dom.purePlayLabel.textContent = state.isPlaying ? '聆听中' : '已暂停';

      const activeCount = countActiveTracks();
      const statusText = state.isPlaying
        ? (state.isMuted ? '已静音' : '实时合成中')
        : '待机中';
      dom.activeTrackSummary.textContent = `已开启 ${activeCount} / 8 轨 · ${statusText} · 防削波压限已护航`;
    }

    function syncMasterVolumeUI() {
      const pct = Math.round(state.masterVolume * 100);
      dom.masterVolumeSlider.value = String(pct);
      dom.masterVolumeSlider.style.setProperty('--fill-pct', `${pct}%`);
      dom.masterVolumeValue.textContent = state.isMuted ? '静音' : `${pct}%`;

      dom.muteBtn.setAttribute('aria-pressed', String(state.isMuted));
      dom.iconVolOn.classList.toggle('hidden', state.isMuted);
      dom.iconVolMute.classList.toggle('hidden', !state.isMuted);
    }

    async function togglePlayback() {
      if (state.isPlaying) {
        state.isPlaying = false;
        await audioEngine.pause();
        setWhisper('星轨先轻轻停下来休息一会儿，随时按 Space 再继续哦 ♪');
      } else {
        // If user hits play with 0 tracks enabled, gently enable Rain so they immediately hear life
        if (countActiveTracks() === 0) {
          state.tracks.rain.enabled = true;
          audioEngine.setTrackEnabled('rain', true);
          syncTrackCardUI('rain');
          setWhisper('所有音轨都关着呢～奥黛丽先帮你点亮了一缕冬夜细雨 ✨');
        } else {
          setWhisper('星轨声景已流淌开来，愿这一刻温柔又专注 ✦');
        }
        await audioEngine.play();
        state.isPlaying = true;
      }
      syncPlaybackUI();
    }

    function toggleMute() {
      state.isMuted = !state.isMuted;
      audioEngine.setMuted(state.isMuted);
      syncMasterVolumeUI();
      syncPlaybackUI();
      setWhisper(state.isMuted ? '已一键静音，按 M 可以随时恢复声音喵。' : '声音回来啦，继续陪伴你 ♪');
    }

    /* =========================================================================
       8-Track Cards Rendering & Sync
       ========================================================================= */
    const cardRefs = {};

    function renderTrackCards() {
      const frag = document.createDocumentFragment();
      TRACK_DEFS.forEach((def) => {
        const t = state.tracks[def.id];
        const card = document.createElement('article');
        card.className = 'track-card';
        card.dataset.trackId = def.id;
        card.style.setProperty('--track-accent', def.accent);
        card.style.setProperty('--slider-fill', def.accent);

        card.innerHTML = `
          <div class="track-top">
            <div class="track-identity">
              <div class="track-icon-badge" aria-hidden="true">${TRACK_ICONS[def.id] || ''}</div>
              <div class="track-titles">
                <h2 class="track-name">${def.name}</h2>
                <span class="track-en">${def.en}</span>
              </div>
            </div>
            <button
              type="button"
              class="track-switch"
              role="switch"
              aria-checked="${t.enabled ? 'true' : 'false'}"
              aria-label="开关${def.name}"
            ></button>
          </div>

          <div class="track-control-block">
            <div class="control-label-row">
              <span>音量</span>
              <span class="track-vol-val tabular-nums">${Math.round(t.volume * 100)}%</span>
            </div>
            <input
              type="range"
              class="range-slider track-vol-slider"
              min="0"
              max="100"
              value="${Math.round(t.volume * 100)}"
              aria-label="${def.name}音量"
            >
          </div>

          <div class="track-control-block">
            <div class="control-label-row">
              <span>声场微定位</span>
              <button type="button" class="pan-reset-btn tabular-nums" title="点击复位居中">${formatPanLabel(t.pan)}</button>
            </div>
            <div class="pan-slider-row">
              <span class="pan-edge">L</span>
              <input
                type="range"
                class="range-slider pan-range track-pan-slider"
                min="-80"
                max="80"
                value="${Math.round(t.pan * 100)}"
                aria-label="${def.name}立体声定位"
              >
              <span class="pan-edge">R</span>
            </div>
          </div>
        `;

        const switchBtn = card.querySelector('.track-switch');
        const volSlider = card.querySelector('.track-vol-slider');
        const volVal = card.querySelector('.track-vol-val');
        const panSlider = card.querySelector('.track-pan-slider');
        const panResetBtn = card.querySelector('.pan-reset-btn');

        cardRefs[def.id] = { card, switchBtn, volSlider, volVal, panSlider, panResetBtn };

        switchBtn.addEventListener('click', () => {
          const next = !state.tracks[def.id].enabled;
          state.tracks[def.id].enabled = next;
          audioEngine.setTrackEnabled(def.id, next);
          clearActivePresetHighlight();
          syncTrackCardUI(def.id);
          syncPlaybackUI();
          persistState();
          setWhisper(
            next
              ? `已点亮「${def.name}」，${state.isPlaying ? '感受它悄悄融入声场吧 ♪' : '点一下开始聆听即可播放哦 ♪'}`
              : `已轻轻收起「${def.name}」。`
          );
        });

        volSlider.addEventListener('input', () => {
          const vol = Number(volSlider.value) / 100;
          state.tracks[def.id].volume = vol;
          // Auto-enable track when user drags slider above 0 for fluid mixing
          if (vol > 0 && !state.tracks[def.id].enabled) {
            state.tracks[def.id].enabled = true;
            audioEngine.setTrackEnabled(def.id, true);
          }
          audioEngine.setTrackVolume(def.id, vol);
          clearActivePresetHighlight();
          syncTrackCardUI(def.id);
          syncPlaybackUI();
          persistState();
        });

        panSlider.addEventListener('input', () => {
          const pan = Number(panSlider.value) / 100;
          state.tracks[def.id].pan = pan;
          audioEngine.setTrackPan(def.id, pan);
          clearActivePresetHighlight();
          syncTrackCardUI(def.id);
          persistState();
        });

        panResetBtn.addEventListener('click', () => {
          state.tracks[def.id].pan = 0;
          audioEngine.setTrackPan(def.id, 0);
          clearActivePresetHighlight();
          syncTrackCardUI(def.id);
          persistState();
        });

        frag.appendChild(card);
      });

      dom.tracksGrid.innerHTML = '';
      dom.tracksGrid.appendChild(frag);
      syncAllTrackCardsUI();
    }

    function syncTrackCardUI(id) {
      const refs = cardRefs[id];
      const t = state.tracks[id];
      if (!refs || !t) return;
      const volPct = Math.round(t.volume * 100);
      refs.card.classList.toggle('active', t.enabled);
      refs.switchBtn.setAttribute('aria-checked', t.enabled ? 'true' : 'false');
      refs.volSlider.value = String(volPct);
      refs.volSlider.style.setProperty('--fill-pct', `${volPct}%`);
      refs.volVal.textContent = `${volPct}%`;
      refs.panSlider.value = String(Math.round(t.pan * 100));
      refs.panResetBtn.textContent = formatPanLabel(t.pan);
    }

    function syncAllTrackCardsUI() {
      TRACK_DEFS.forEach((d) => syncTrackCardUI(d.id));
    }

    /* =========================================================================
       Presets & Custom Recipes (localStorage)
       ========================================================================= */
    function clearActivePresetHighlight() {
      state.activePresetKey = null;
      state.activeRecipeId = null;
      syncPresetHighlightUI();
    }

    function syncPresetHighlightUI() {
      dom.builtinPresets.querySelectorAll('.preset-chip').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.preset === state.activePresetKey);
      });
      dom.customRecipesList.querySelectorAll('.recipe-chip').forEach((el) => {
        el.classList.toggle('active', el.dataset.recipeId === state.activeRecipeId);
      });
    }

    function applyTrackMix(trackOverrides, presetKey, recipeId, whisperMsg) {
      TRACK_DEFS.forEach((def) => {
        const override = trackOverrides[def.id];
        if (override) {
          state.tracks[def.id] = {
            enabled: Boolean(override.enabled),
            volume: Math.min(1, Math.max(0, override.volume)),
            pan: Math.min(0.8, Math.max(-0.8, override.pan))
          };
        } else {
          state.tracks[def.id].enabled = false;
        }
      });

      state.activePresetKey = presetKey || null;
      state.activeRecipeId = recipeId || null;
      audioEngine.applyTrackStates(state.tracks);
      syncAllTrackCardsUI();
      syncPresetHighlightUI();
      syncPlaybackUI();
      persistState();
      if (whisperMsg) setWhisper(whisperMsg);
    }

    function applyRandomMix() {
      const shuffled = [...TRACK_DEFS].sort(() => Math.random() - 0.5);
      const count = 2 + Math.floor(Math.random() * 3); // 2 to 4 tracks
      const chosen = shuffled.slice(0, count);
      const mix = {};

      chosen.forEach((def, idx) => {
        const panSpread = count === 1 ? 0 : ((idx / (count - 1)) - 0.5) * 0.72;
        mix[def.id] = {
          enabled: true,
          volume: Number((0.30 + Math.random() * 0.42).toFixed(2)),
          pan: Number((panSpread + (Math.random() - 0.5) * 0.14).toFixed(2))
        };
      });

      const names = chosen.map((d) => d.name).join(' + ');
      applyTrackMix(mix, null, null, `星轨骰子摇出了一份灵感配方：${names} ✨`);
    }

    function clearAllTracks() {
      const empty = {};
      applyTrackMix(empty, null, null, '所有音轨都清零啦，重新调配属于此刻的宁静吧 ♪');
    }

    function renderCustomRecipes() {
      dom.recipeCount.textContent = `(${state.recipes.length}/${MAX_CUSTOM_RECIPES})`;
      dom.openSaveRecipeBtn.disabled = state.recipes.length >= MAX_CUSTOM_RECIPES;
      dom.openSaveRecipeBtn.title = state.recipes.length >= MAX_CUSTOM_RECIPES
        ? '最多可保存 4 个自定义配方，可先删除一个旧配方'
        : '将当前 8 轨组合保存为自定义配方';

      dom.customRecipesList.innerHTML = '';
      if (state.recipes.length === 0) {
        const hint = document.createElement('span');
        hint.className = 'recipe-empty-hint';
        hint.textContent = '还没有保存配方，调好喜欢的组合点右侧保存吧～';
        dom.customRecipesList.appendChild(hint);
        return;
      }

      const frag = document.createDocumentFragment();
      state.recipes.forEach((recipe) => {
        const chip = document.createElement('div');
        chip.className = 'recipe-chip';
        chip.dataset.recipeId = recipe.id;

        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'recipe-load-btn';
        loadBtn.textContent = recipe.name;
        loadBtn.addEventListener('click', () => {
          applyTrackMix(recipe.tracks, null, recipe.id, `已恢复你的专属配方「${recipe.name}」 ♪`);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'recipe-del-btn';
        delBtn.setAttribute('aria-label', `删除配方${recipe.name}`);
        delBtn.textContent = '×';
        delBtn.addEventListener('click', () => {
          state.recipes = state.recipes.filter((r) => r.id !== recipe.id);
          if (state.activeRecipeId === recipe.id) {
            state.activeRecipeId = null;
          }
          persistRecipes();
          renderCustomRecipes();
          syncPresetHighlightUI();
          setWhisper(`已移除了配方「${recipe.name}」。`);
        });

        chip.appendChild(loadBtn);
        chip.appendChild(delBtn);
        frag.appendChild(chip);
      });

      dom.customRecipesList.appendChild(frag);
      syncPresetHighlightUI();
    }

    function openSaveRecipeForm() {
      if (state.recipes.length >= MAX_CUSTOM_RECIPES) return;
      dom.openSaveRecipeBtn.classList.add('hidden');
      dom.saveRecipeForm.classList.remove('hidden');
      dom.recipeNameInput.value = '';
      dom.recipeNameInput.placeholder = `星轨配方 ${state.recipes.length + 1}`;
      dom.recipeNameInput.focus();
    }

    function closeSaveRecipeForm() {
      dom.saveRecipeForm.classList.add('hidden');
      dom.openSaveRecipeBtn.classList.remove('hidden');
    }

    function saveCurrentRecipe(rawName) {
      if (state.recipes.length >= MAX_CUSTOM_RECIPES) return;
      const name = (rawName || '').trim() || `星轨配方 ${state.recipes.length + 1}`;
      const snapshot = {};
      TRACK_DEFS.forEach((d) => {
        snapshot[d.id] = { ...state.tracks[d.id] };
      });
      const id = `rcp_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      state.recipes.push({ id, name, tracks: snapshot });
      state.activePresetKey = null;
      state.activeRecipeId = id;
      persistRecipes();
      closeSaveRecipeForm();
      renderCustomRecipes();
      setWhisper(`配方「${name}」已悄悄珍藏进星轨笔记本里啦 ✨`);
    }

    /* =========================================================================
       Sleep Timer with Smooth Final-30s Fade-out
       ========================================================================= */
    function updateSleepUI(remainingSec) {
      dom.sleepPills.querySelectorAll('.seg-pill').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.minutes) === state.sleepMinutes);
      });

      if (!state.sleepEndTime || remainingSec <= 0) {
        dom.sleepCountdown.classList.add('hidden');
        dom.sleepCountdown.classList.remove('fading');
        dom.pureSleepBadge.classList.add('hidden');
        return;
      }

      const isFading = remainingSec <= 30;
      const text = isFading
        ? `渐弱中 ${formatMMSS(remainingSec)}`
        : `剩余 ${formatMMSS(remainingSec)}`;
      dom.sleepCountdown.textContent = text;
      dom.sleepCountdown.classList.remove('hidden');
      dom.sleepCountdown.classList.toggle('fading', isFading);

      dom.pureSleepBadge.textContent = text;
      dom.pureSleepBadge.classList.remove('hidden');
    }

    function startSleepTick() {
      if (state.sleepIntervalId) {
        clearInterval(state.sleepIntervalId);
        state.sleepIntervalId = null;
      }

      const tick = () => {
        if (!state.sleepEndTime) return;
        const remainingSec = (state.sleepEndTime - Date.now()) / 1000;

        if (remainingSec <= 0) {
          clearInterval(state.sleepIntervalId);
          state.sleepIntervalId = null;
          state.sleepMinutes = 0;
          state.sleepEndTime = null;

          audioEngine.setSleepFadeFactor(0, 0.12);
          if (state.isPlaying) {
            state.isPlaying = false;
            audioEngine.pause();
          }
          // Reset fade factor cleanly after pause finishes so next manual play has full volume
          setTimeout(() => {
            if (!state.sleepEndTime) {
              audioEngine.setSleepFadeFactor(1.0, 0.1);
            }
          }, 260);

          updateSleepUI(0);
          syncPlaybackUI();
          setWhisper('晚安～星轨已经帮你温柔淡出并暂停，做个好梦喵 🌙');
          return;
        }

        if (remainingSec <= 30) {
          // Smooth exponential-feeling perceptual fade curve during final 30s
          const ratio = Math.max(0, Math.min(1, remainingSec / 30));
          const fadeGain = Math.pow(ratio, 1.65);
          audioEngine.setSleepFadeFactor(fadeGain, 0.25);
        } else if (audioEngine.sleepFadeFactor < 0.99) {
          audioEngine.setSleepFadeFactor(1.0, 0.2);
        }

        updateSleepUI(remainingSec);
      };

      tick();
      state.sleepIntervalId = setInterval(tick, 250);
    }

    function setSleepTimer(minutes) {
      if (state.sleepIntervalId) {
        clearInterval(state.sleepIntervalId);
        state.sleepIntervalId = null;
      }
      state.sleepMinutes = minutes;

      if (minutes <= 0) {
        state.sleepEndTime = null;
        audioEngine.setSleepFadeFactor(1.0, 0.25);
        updateSleepUI(0);
        setWhisper('睡眠定时已关闭，声景会一直陪着你 ♪');
        return;
      }

      state.sleepEndTime = Date.now() + minutes * 60 * 1000;
      audioEngine.setSleepFadeFactor(1.0, 0.2);
      startSleepTick();
      setWhisper(`睡眠定时已设好 ${minutes} 分钟，最后 30 秒会像盖小毯子一样平滑渐弱哦 🌙`);
    }

    /* =========================================================================
       Lightweight Collapsible Focus Pomodoro
       ========================================================================= */
    function syncPomodoroUI() {
      const formatted = formatMMSS(state.pomoRemainingSec);
      dom.pomoMiniBadge.textContent = formatted;
      dom.pomoTimeDisplay.textContent = formatted;

      const pct = state.pomoDurationSec > 0
        ? Math.min(100, Math.max(0, ((state.pomoDurationSec - state.pomoRemainingSec) / state.pomoDurationSec) * 100))
        : 0;
      dom.pomoProgressFill.style.width = `${pct.toFixed(1)}%`;

      dom.pomoFocusBtn.classList.toggle('active', state.pomoMode === 'focus');
      dom.pomoBreakBtn.classList.toggle('active', state.pomoMode === 'break');
      dom.pomoStartPauseBtn.textContent = state.pomoRunning
        ? '暂停计时'
        : (state.pomoMode === 'focus' ? '开始专注' : '开始小憩');
    }

    function stopPomodoroInterval() {
      if (state.pomoIntervalId) {
        clearInterval(state.pomoIntervalId);
        state.pomoIntervalId = null;
      }
      state.pomoRunning = false;
      state.pomoEndTime = null;
    }

    function setPomodoroMode(mode) {
      stopPomodoroInterval();
      state.pomoMode = mode === 'break' ? 'break' : 'focus';
      state.pomoDurationSec = state.pomoMode === 'focus' ? 25 * 60 : 5 * 60;
      state.pomoRemainingSec = state.pomoDurationSec;
      syncPomodoroUI();
    }

    function togglePomodoroRunning() {
      if (state.pomoRunning) {
        stopPomodoroInterval();
        syncPomodoroUI();
        setWhisper('番茄钟已暂停，调整好节奏再继续喵。');
        return;
      }

      if (state.pomoRemainingSec <= 0) {
        state.pomoRemainingSec = state.pomoDurationSec;
      }
      state.pomoRunning = true;
      state.pomoEndTime = Date.now() + state.pomoRemainingSec * 1000;
      syncPomodoroUI();

      setWhisper(
        state.pomoMode === 'focus'
          ? '25 分钟专注启动！奥黛丽把星轨调到最安静的频率陪你 ✨'
          : '5 分钟小憩开始，放松一下眼睛和肩膀吧 ♪'
      );

      state.pomoIntervalId = setInterval(() => {
        const rem = Math.max(0, (state.pomoEndTime - Date.now()) / 1000);
        state.pomoRemainingSec = rem;
        syncPomodoroUI();

        if (rem <= 0) {
          stopPomodoroInterval();
          audioEngine.playNotificationChime();
          if (state.pomoMode === 'focus') {
            setWhisper('叮咚 ♪ 25 分钟专注圆满完成！星轨风铃提醒你休息 5 分钟喵 ✨');
            setPomodoroMode('break');
          } else {
            setWhisper('叮咚 ♪ 小憩结束啦，准备迎接下一段专注时光吧！');
            setPomodoroMode('focus');
          }
        }
      }, 250);
    }

    /* =========================================================================
       Event Listeners & Keyboard Shortcuts
       ========================================================================= */
    dom.playPauseBtn.addEventListener('click', togglePlayback);
    dom.purePlayBtn.addEventListener('click', togglePlayback);
    dom.muteBtn.addEventListener('click', toggleMute);

    dom.masterVolumeSlider.addEventListener('input', () => {
      const vol = Number(dom.masterVolumeSlider.value) / 100;
      state.masterVolume = vol;
      if (state.isMuted && vol > 0) {
        state.isMuted = false;
        audioEngine.setMuted(false);
      }
      audioEngine.setMasterVolume(vol);
      syncMasterVolumeUI();
      syncPlaybackUI();
      persistState();
    });

    dom.themeToggleBtn.addEventListener('click', () => {
      const next = state.theme === 'midnight' ? 'daylight' : 'midnight';
      applyTheme(next);
      setWhisper(
        next === 'daylight'
          ? '晨光白昼模式已点亮，像晴朗清晨的窗边一样明亮温柔 ☀'
          : '切回午夜星空啦，星轨和微光继续守护你的专注夜空 ✦'
      );
    });

    dom.pureModeBtn.addEventListener('click', () => {
      setPureMode(true);
    });

    dom.exitPureModeBtn.addEventListener('click', () => {
      setPureMode(false);
    });

    dom.sleepPills.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-minutes]');
      if (!btn) return;
      setSleepTimer(Number(btn.dataset.minutes));
    });

    dom.pomoToggleBtn.addEventListener('click', () => {
      state.pomoExpanded = !state.pomoExpanded;
      dom.pomoToggleBtn.setAttribute('aria-expanded', String(state.pomoExpanded));
      dom.pomoDrawer.classList.toggle('collapsed', !state.pomoExpanded);
    });

    dom.pomoFocusBtn.addEventListener('click', () => setPomodoroMode('focus'));
    dom.pomoBreakBtn.addEventListener('click', () => setPomodoroMode('break'));
    dom.pomoStartPauseBtn.addEventListener('click', togglePomodoroRunning);
    dom.pomoResetBtn.addEventListener('click', () => setPomodoroMode(state.pomoMode));
    dom.pomoChimeTestBtn.addEventListener('click', () => {
      audioEngine.playNotificationChime();
      setWhisper('叮咚～这就是番茄钟结束时的星轨风铃提醒音哦 ♪');
    });

    dom.builtinPresets.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-preset]');
      if (!btn) return;
      const key = btn.dataset.preset;
      const preset = BUILTIN_PRESETS[key];
      if (!preset) return;
      applyTrackMix(preset.tracks, key, null, preset.whisper);
    });

    dom.randomMixBtn.addEventListener('click', applyRandomMix);
    dom.clearAllBtn.addEventListener('click', clearAllTracks);

    dom.openSaveRecipeBtn.addEventListener('click', openSaveRecipeForm);
    dom.cancelSaveRecipeBtn.addEventListener('click', closeSaveRecipeForm);
    dom.saveRecipeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      saveCurrentRecipe(dom.recipeNameInput.value);
    });

    document.addEventListener('keydown', (e) => {
      const target = e.target;
      const isTextInput = target && (
        (target.tagName === 'INPUT' && target.type === 'text') ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      );

      if (e.key === 'Escape') {
        if (!dom.saveRecipeForm.classList.contains('hidden')) {
          closeSaveRecipeForm();
          return;
        }
        if (state.pureMode) {
          setPureMode(false);
          return;
        }
      }

      if (isTextInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayback();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setPureMode(!state.pureMode);
      }
    });

    // Boot UI & Canvas
    applyTheme(state.theme);
    renderTrackCards();
    renderCustomRecipes();
    syncPresetHighlightUI();
    syncMasterVolumeUI();
    syncPlaybackUI();
    syncPomodoroUI();
    visualizer.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window);
