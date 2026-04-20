/* ============================================
   MatterDays - Ambience Engine (氛围引擎)
   天气 × 时段 = 环境氛围
   从 Weather 升级而来：融合时间维度，72种视觉变体
   ============================================ */

const Ambience = {
  // ===== 配置 =====
  API_BASE: 'https://api.open-meteo.com/v1/forecast',
  GEO_BASE: 'https://geocoding-api.open-meteo.com/v1/search',
  DEFAULT_CITY: { name: '北京', lat: 39.9042, lon: 116.4074 },
  REFRESH_INTERVAL: 30 * 60 * 1000,
  TIME_CHECK_INTERVAL: 30000,       // 30秒检测时段变化
  MAX_PARTICLES: 80,

  // ===== 状态 =====
  _location: null,
  _currentData: null,      // { temp, weatherCode, description, type }
  _currentTheme: null,     // 当前天气主题配置（已融合时段修正）
  _currentTOD: null,       // 当前时段 dawn/day/dusk/night
  _refreshTimer: null,
  _timeCheckTimer: null,    // 时段轮询定时器

  // ===== 粒子系统状态 =====
  _particles: [],
  _particleTimer: null,
  _lightningTimer: null,
  _animating: false,
  _particleContainer: null,

  /* ============================================
     WMO Weather Code → 内部天气类型映射
     ============================================ */
  _wmoMap: {
    0: 'clear', 1: 'mainly_clear', 2: 'partly_cloudy', 3: 'overcast',
    45: 'foggy', 48: 'foggy',
    51: 'drizzle', 53: 'drizzle', 55: 'drizzle',
    56: 'freezing_drizzle', 57: 'freezing_drizzle',
    61: 'rain', 63: 'rain', 65: 'rain_heavy',
    66: 'freezing_rain', 67: 'freezing_rain',
    71: 'snow', 73: 'snow', 75: 'snow_heavy',
    77: 'snow_grains',
    80: 'showers', 81: 'showers_heavy', 82: 'showers_heavy',
    85: 'snow_showers', 86: 'snow_showers_heavy',
    95: 'thunderstorm', 96: 'thunderstorm_hail', 99: 'thunderstorm_hail'
  },

  /* ============================================
     时段定义 + 显示信息
     ============================================ */
  _timeOfDayInfo: {
    dawn:  { icon: '🌅', label: '黎明', hours: [5, 7] },
    day:   { icon: '☀️', label: '白天', hours: [7, 17] },
    dusk:  { icon: '🌇', label: '黄昏', hours: [17, 19] },
    night: { icon: '🌙', label: '夜间', hours: [19, 5] }
  },

  /* ============================================
     时段修正器 (Time Modifiers)
     核心创新：为每个时段定义视觉修正参数
     叠加到基础天气主题上，产生 18×4=72 种变体
     ============================================ */
  _timeModifiers: {
    // 🌅 黎明 (5:00-7:00) —— 柔和粉橙色调，低亮度，梦幻感
    dawn: {
      // 渐变叠加：在原渐变上叠一层黎明滤镜
      gradientOverlay: 'rgba(255, 180, 150, 0.20)',
      // 色相偏移（通过 CSS filter 模拟）
      hueRotate: '-10deg',
      saturate: '0.85',
      brightness: '1.05',
      contrast: '0.95',
      // 叠加层颜色（混合到背景上）
      tintLayer: 'rgba(255, 140, 100, 0.12)',
      // 导航栏额外调整
      navbarExtraAlpha: 0.08,
      // 粒子透明度系数
      particleOpacity: 0.7,
      // 文字色微调（偏暖）
      textWarmth: 8,
      // blob 透明度
      blobOpacity: 0.25,
      // 特殊：黎明的天空色（用于晴天等亮色天气替换）
      skyReplace: {
        clear:        'linear-gradient(135deg, #FFC3A0 0%, #FFAF7B 25%, #E8B4B8 55%, #D4A5A5 85%, #C9A6A6 100%)',
        mainly_clear: 'linear-gradient(135deg, #FFDDD2 0%, #FDE0C5 35%, #E8C4C4 65%, #DDBEBE 100%)',
        partly_cloudy:'linear-gradient(135deg, #C5B9BF 0%, #B8ADB5 40%, #D4B8B0 75%, #C0AFA8 100%)'
      }
    },

    // ☀️ 白天 (7:00-17:00) —— 保持原始主题不变
    day: {
      gradientOverlay: null,
      hueRotate: '0deg',
      saturate: '1.0',
      brightness: '1.0',
      contrast: '1.0',
      tintLayer: null,
      navbarExtraAlpha: 0,
      particleOpacity: 1.0,
      textWarmth: 0,
      blobOpacity: 0.4,
      skyReplace: null
    },

    // 🌇 黄昏 (17:00-19:00) —— 金橙/紫红暖调，戏剧性光线
    dusk: {
      gradientOverlay: 'rgba(255, 120, 50, 0.18)',
      hueRotate: '15deg',
      saturate: '1.15',
      brightness: '0.95',
      contrast: '1.05',
      tintLayer: 'rgba(255, 100, 50, 0.10)',
      navbarExtraAlpha: 0.06,
      particleOpacity: 0.85,
      textWarmth: 12,
      blobOpacity: 0.3,
      // 黄昏的天空替换（最戏剧性的变化）
      skyReplace: {
        clear:        'linear-gradient(135deg, #FF6B35 0%, #F7931E 22%, #FFB347 42%, #CC5500 68%, #8B4513 100%)',
        mainly_clear: 'linear-gradient(135deg, #FFB88C 0%, #E8A87C 35%, #D4956A 65%, #C08560 100%)',
        partly_cloudy:'linear-gradient(135deg, #A0857A 0%, #9A8075 40%, #B89378 70%, #A07D6D 100%)',
        overcast:     'linear-gradient(135deg, #7A6060 0%, #6B5555 40%, #5D4848 70%, #4E3E3E 100%)',
        foggy:        'linear-gradient(135deg, #B09890 0%, #A08578 40%, #907568 65%, #806858 100%)',
        rain:         'linear-gradient(135deg, #3D314B 0%, #2E2438 40%, #251D30 70%, #1A1520 100%)',
        rain_heavy:   'linear-gradient(135deg, #2A1F3D 0%, #1F162E 40%, #151020 70%, #0D0A15 100%)',
        snow:         'linear-gradient(135deg, #B8C8D8 0%, #98AAC0 40%, #8898AC 70%, #788898 100%)'
      }
    },

    // 🌙 夜间 (19:00-5:00) —— 深蓝暗调，降低饱和度，星空感
    night: {
      gradientOverlay: 'rgba(10, 15, 40, 0.40)',
      hueRotate: '220deg',
      saturate: '0.65',
      brightness: '0.65',
      contrast: '1.1',
      tintLayer: 'rgba(5, 10, 30, 0.35)',
      navbarExtraAlpha: 0.12,
      particleOpacity: 0.5,
      textWarmth: -10,
      blobOpacity: 0.10,
      // 夜间的天空替换（全面压暗）
      skyReplace: {
        clear:        'linear-gradient(135deg, #0a0a2e 0%, #12123a 25%, #0d0d2b 50%, #080820 75%, #050518 100%)',
        mainly_clear: 'linear-gradient(135deg, #141438 0%, #1a1a42 35%, #10102e 70%, #0c0c26 100%)',
        partly_cloudy:'linear-gradient(135deg, #1a1a2e 0%, #16162a 40%, #121225 70%, #0e0e1f 100%)',
        overcast:     'linear-gradient(135deg, #151520 0%, #111118 40%, #0d0d12 70%, #09090d 100%)',
        foggy:        'linear-gradient(135deg, #1a1818 0%, #151315 40%, #111011 70%, #0d0c0d 100%)',
        drizzle:      'linear-gradient(135deg, #151525 0%, #111120 40%, #0d0d1a 70%, #090914 100%)',
        rain:         'linear-gradient(135deg, #0d0d1a 0%, #0a0a16 40%, #070712 70%, #05050e 100%)',
        rain_heavy:   'linear-gradient(135deg, #08081a 0%, #060614 40%, #040410 70%, #02020c 100%)',
        snow:         'linear-gradient(135deg, #1a1a2e 0%, #202040 40%, #181832 70%, #101025 100%)',
        snow_heavy:   'linear-gradient(135deg, #15152a 0%, #1a1a35 40%, #12122a 70%, #0e0e20 100%)'
      }
    }
  },

  /* ============================================
     天气主题定义 —— 18种天气的基础视觉配置
     （不含时段修正，时段修正由 _applyTimeModifier 动态叠加）
     ============================================ */
  _themes: {
    clear: {
      icon: '☀️', label: '晴朗',
      gradient: 'linear-gradient(135deg, #FFE5B4 0%, #FFD93D 30%, #FFAB40 60%, #FF8F00 100%)',
      overlayColor: 'rgba(255, 200, 100, 0.08)',
      navbarTint: 'rgba(255, 180, 60, 0.15)',
      particleType: 'none',
      textColor: '#5D4037'
    },
    mainly_clear: {
      icon: '🌤️', label: '大部晴朗',
      gradient: 'linear-gradient(135deg, #E8F4FD 0%, #B8D4E8 40%, #FFE0B2 70%, #FFCC80 100%)',
      overlayColor: 'rgba(200, 220, 240, 0.06)',
      navbarTint: 'rgba(180, 210, 235, 0.12)',
      particleType: 'cloud_few',
      textColor: '#37474F'
    },
    partly_cloudy: {
      icon: '⛅', label: '多云',
      gradient: 'linear-gradient(135deg, #B0C4DE 0%, #CFD8DC 35%, #E0E0E0 65%, #B0BEC5 100%)',
      overlayColor: 'rgba(176, 196, 222, 0.10)',
      navbarTint: 'rgba(150, 180, 210, 0.15)',
      particleType: 'cloud',
      textColor: '#455A64'
    },
    overcast: {
      icon: '☁️', label: '阴',
      gradient: 'linear-gradient(135deg, #90A4AE 0%, #78909C 35%, #607D8B 65%, #546E7A 100%)',
      overlayColor: 'rgba(96, 125, 139, 0.12)',
      navbarTint: 'rgba(100, 130, 150, 0.18)',
      particleType: 'cloud_dense',
      textColor: '#263238'
    },
    foggy: {
      icon: '🌫️', label: '雾',
      gradient: 'linear-gradient(135deg, #D7CCC8 0%, #EFEBE9 30%, #D7CCC8 60%, #BCAAA4 100%)',
      overlayColor: 'rgba(215, 204, 200, 0.15)',
      navbarTint: 'rgba(190, 180, 175, 0.12)',
      particleType: 'fog',
      textColor: '#5D4037'
    },
    drizzle: {
      icon: '🌦️', label: '毛毛雨',
      gradient: 'linear-gradient(135deg, #78909C 0%, #546E7A 40%, #455A64 75%, #37474F 100%)',
      overlayColor: 'rgba(84, 110, 122, 0.12)',
      navbarTint: 'rgba(70, 95, 110, 0.15)',
      particleType: 'rain_light',
      textColor: '#ECEFF1'
    },
    rain: {
      icon: '🌧️', label: '小雨',
      gradient: 'linear-gradient(135deg, #546E7A 0%, #37474F 40%, #263238 75%, #1A1A1A 100%)',
      overlayColor: 'rgba(38, 50, 56, 0.15)',
      navbarTint: 'rgba(40, 55, 65, 0.18)',
      particleType: 'rain',
      textColor: '#ECEFF1'
    },
    rain_heavy: {
      icon: '⛈️', label: '大雨',
      gradient: 'linear-gradient(135deg, #263238 0%, #1a1a2e 40%, #16213e 75%, #0f0f1a 100%)',
      overlayColor: 'rgba(15, 20, 35, 0.25)',
      navbarTint: 'rgba(20, 28, 46, 0.22)',
      particleType: 'rain_heavy',
      textColor: '#B0BEC5'
    },
    freezing_rain: {
      icon: '🌧️❄️', label: '冻雨',
      gradient: 'linear-gradient(135deg, #607D8B 0%, #455A64 40%, #37474F 75%, #263238 100%)',
      overlayColor: 'rgba(54, 79, 98, 0.18)',
      navbarTint: 'rgba(50, 72, 90, 0.16)',
      particleType: 'freezing_rain',
      textColor: '#ECEFF1'
    },
    snow: {
      icon: '🌨️', label: '小雪',
      gradient: 'linear-gradient(135deg, #E8F4F8 0%, #B3EFC 35%, #81D4FA 65%, #4FC3F7 100%)',
      overlayColor: 'rgba(179, 229, 252, 0.12)',
      navbarTint: 'rgba(129, 212, 250, 0.14)',
      particleType: 'snow',
      textColor: '#37474F'
    },
    snow_heavy: {
      icon: '❄️', label: '大雪',
      gradient: 'linear-gradient(135deg, #F5F5F5 0%, #CFD8DC 35%, #B0BEC5 65%, #90A4AE 100%)',
      overlayColor: 'rgba(207, 216, 220, 0.18)',
      navbarTint: 'rgba(176, 196, 222, 0.16)',
      particleType: 'snow_heavy',
      textColor: '#37474F'
    },
    snow_grains: {
      icon: '🌨️', label: '米雪',
      gradient: 'linear-gradient(135deg, #ECEFF1 0%, #CFD8DC 50%, #B0BEC5 100%)',
      overlayColor: 'rgba(207, 216, 220, 0.14)',
      navbarTint: 'rgba(176, 196, 222, 0.13)',
      particleType: 'snow_light',
      textColor: '#455A64'
    },
    showers: {
      icon: '🌧️', label: '阵雨',
      gradient: 'linear-gradient(135deg, #546E7A 0%, #37474F 50%, #263238 100%)',
      overlayColor: 'rgba(38, 50, 56, 0.16)',
      navbarTint: 'rgba(40, 55, 65, 0.17)',
      particleType: 'rain',
      textColor: '#ECEFF1'
    },
    showers_heavy: {
      icon: '⛈️', label: '强阵雨',
      gradient: 'linear-gradient(135deg, #263238 0%, #1a1a2e 50%, #0f0f1a 100%)',
      overlayColor: 'rgba(15, 20, 35, 0.28)',
      navbarTint: 'rgba(20, 28, 46, 0.24)',
      particleType: 'rain_heavy',
      textColor: '#B0BEC5'
    },
    snow_showers: {
      icon: '🌨️', label: '阵雪',
      gradient: 'linear-gradient(135deg, #E8F4F8 0%, #B3EFC 50%, #81D4FA 100%)',
      overlayColor: 'rgba(179, 229, 252, 0.14)',
      navbarTint: 'rgba(129, 212, 250, 0.15)',
      particleType: 'snow',
      textColor: '#37474F'
    },
    snow_showers_heavy: {
      icon: '❄️', label: '大阵雪',
      gradient: 'linear-gradient(135deg, #F5F5F5 0%, #CFD8DC 50%, #B0BEC5 100%)',
      overlayColor: 'rgba(207, 216, 220, 0.20)',
      navbarTint: 'rgba(176, 196, 222, 0.18)',
      particleType: 'snow_heavy',
      textColor: '#37474F'
    },
    thunderstorm: {
      icon: '⛈️', label: '雷暴',
      gradient: 'linear-gradient(135deg, #1A1A2E 0%, #16213E 35%, #0F3460 65%, #1A1A2E 100%)',
      overlayColor: 'rgba(15, 25, 50, 0.30)',
      navbarTint: 'rgba(22, 33, 62, 0.25)',
      particleType: 'thunderstorm',
      textColor: '#E0E0E0',
      hasLightning: true
    },
    thunderstorm_hail: {
      icon: '⛈️🧊', label: '雷暴伴冰雹',
      gradient: 'linear-gradient(135deg, #1A1A2E 0%, #0D1117 35%, #161b22 65%, #0d1117 100%)',
      overlayColor: 'rgba(10, 15, 25, 0.35)',
      navbarTint: 'rgba(13, 17, 23, 0.28)',
      particleType: 'thunderstorm',
      textColor: '#B0BEC5',
      hasLightning: true
    }
  },

  /* ============================================
     初始化入口
     ============================================ */
  init() {
    console.log('🎨 Ambience 氛围引擎初始化中...');
    this._initParticleContainer();
    this._loadCachedLocation()
      .then(loc => this._fetchWeatherByCoords(loc.lat, loc.lon))
      .then(data => {
        this._onWeatherData(data);
        this._startAutoRefresh();
        this._startTimeMonitor();   // 🔥 新增：启动时段监听
        console.log(`✅ 氛围引擎就绪: ${this._location.name} · ${data.temperature}°C · ${this._currentTheme.label} · ${this._getTimeLabel()}`);
      })
      .catch(err => {
        console.warn('⚠️ 氛围引擎加载失败，使用默认主题:', err.message);
        this._applyFallbackTheme();
        this._startAutoRefresh();
        this._startTimeMonitor();   // 即使降级也要启动时段监听
      });
  },

  /* ============================================
     数据层：API 调用与缓存（与原版相同）
     ============================================ */

  async _fetchWeatherByCoords(lat, lon) {
    const url = `${this.API_BASE}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`天气API错误: ${resp.status}`);
    const json = await resp.json();
    return {
      temperature: Math.round(json.current.temperature_2m),
      weatherCode: json.current.weather_code
    };
  },

  async _fetchWeatherByCity(cityName) {
    const url = `${this.GEO_BASE}?name=${encodeURIComponent(cityName)}&count=1&language=zh`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`地理编码错误: ${resp.status}`);
    const json = await resp.json();
    if (!json.results || json.results.length === 0) throw new Error('未找到该城市');
    const city = json.results[0];
    return {
      name: city.name + (city.admin1 ? `, ${city.admin1}` : '') + (city.country ? ` ${city.country}` : ''),
      lat: city.latitude,
      lon: city.longitude
    };
  },

  async searchCity(keyword) {
    if (!keyword || keyword.trim().length < 1) return [];
    try {
      const url = `${this.GEO_BASE}?name=${encodeURIComponent(keyword.trim())}&count=5&language=zh`;
      const resp = await fetch(url);
      if (!resp.ok) return [];
      const json = await resp.json();
      if (!json.results) return [];
      return json.results.map(r => ({
        name: r.name + (r.admin1 ? `, ${r.admin1}` : ''),
        fullName: r.name + (r.admin1 ? `, ${r.admin1}` : '') + (r.country ? ` ${r.country}` : ''),
        lat: r.latitude,
        lon: r.longitude
      }));
    } catch (e) { return []; }
  },

  async _locateUser() {
    try {
      const pos = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) { reject(new Error('不支持 Geolocation')); return; }
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, enableHighAccuracy: false });
      });
      const loc = { name: '当前位置', lat: pos.coords.latitude, lon: pos.coords.longitude };
      try { const c = await this._reverseGeocode(pos.coords.latitude, pos.coords.longitude); loc.name = c.name; } catch (e) {}
      this._saveLocation(loc);
      return loc;
    } catch (geoErr) {
      console.log('Geolocation 不可用:', geoErr.message);
    }
    const cached = this._getCachedLocation();
    if (cached) return cached;
    return { ...this.DEFAULT_CITY };
  },

  async _reverseGeocode(lat, lon) {
    return { name: '当前位置' };
  },

  async _loadCachedLocation() {
    const cached = this._getCachedLocation();
    if (cached) { this._location = cached; return cached; }
    const loc = await this._locateUser();
    this._location = loc;
    return loc;
  },

  /* ============================================
     持久化
     ============================================ */
  _getCachedLocation() {
    try { const raw = localStorage.getItem('matterdays_weather_location'); return raw ? JSON.parse(raw) : null; } catch { return null; }
  },

  _saveLocation(loc) {
    try {
      this._location = loc;
      localStorage.setItem('matterdays_weather_location', JSON.stringify({ name: loc.name, lat: loc.lat, lon: loc.lon }));
    } catch (e) { console.error('保存位置失败:', e); }
  },

  /* ============================================
     核心流程：数据处理 → 渲染
     ============================================ */

  _onWeatherData(data) {
    this._currentData = data;
    const weatherType = this._mapWmoCode(data.weatherCode);
    const baseTheme = this._themes[weatherType] || this._themes.clear;

    // 🔥 获取当前时段并应用修正
    const tod = this._getTimeOfDay();
    this._currentTOD = tod;
    this._currentTheme = this._applyTimeModifier(baseTheme, weatherType, tod);

    // 应用视觉效果
    this._renderAmbience(weatherType, tod);
    this._startParticles(this._currentTheme.particleType);
    this._renderAmbienceCard();

    // 存储全局供其他模块使用
    window.__weatherData = {
      ...data,
      type: weatherType,
      theme: this._currentTheme,
      baseTheme: baseTheme,
      location: this._location,
      timeOfDay: tod,
      timeLabel: this._getTimeLabel()
    };
  },

  _mapWmoCode(code) {
    return this._wmoMap[code] || 'clear';
  },

  /* ============================================
     ⭐ 核心：时段修正器 —— 将时段参数叠加到天气主题
     ============================================ */
  _applyTimeModifier(baseTheme, weatherType, tod) {
    const mod = this._timeModifiers[tod];
    if (!mod || tod === 'day') {
      // 白天不修改，直接返回副本
      return { ...baseTheme, _originalGradient: baseTheme.gradient };
    }

    // 深拷贝避免污染原始主题
    const modified = { ...baseTheme, _originalGradient: baseTheme.gradient };

    // 1. 天空替换：优先使用该天气在该时段的专用渐变
    if (mod.skyReplace && mod.skyReplace[weatherType]) {
      modified.gradient = mod.skyReplace[weatherType];
    }

    // 2. 导航栏色调增强
    if (mod.navbarExtraAlpha > 0) {
      modified.navbarTint = this._addTintToColor(baseTheme.navbarTint, mod.tintLayer || mod.gradientOverlay, mod.navbarExtraAlpha);
    }

    // 3. 粒子类型微调（夜间某些粒子变化）
    if (tod === 'night' && baseTheme.particleType === 'snow') {
      modified.particleType = 'snow_night';  // 夜间雪花带微微光感
    }
    if (tod === 'night' && baseTheme.particleType === 'rain') {
      modified.particleType = 'rain_night';    // 夜间雨更透明
    }

    // 4. 文字颜色微调（夜间变亮/黄昏变暖）
    if (mod.textWarmth !== 0) {
      modified.textColor = this._adjustTextColor(baseTheme.textColor, mod.textWarmth);
    }

    return modified;
  },

  /**
   * 为颜色添加色调叠加（简化版 rgba 混合）
   */
  _addTintToColor(baseColor, tintColor, extraAlpha) {
    if (!tintColor) return baseColor;
    // 解析 baseColor 的 rgba 值并增加 alpha
    const match = baseColor.match(/[\d.]+/g);
    if (match && match.length >= 4) {
      const [, , , a] = match;
      const newAlpha = Math.min(1, parseFloat(a) + extraAlpha).toFixed(2);
      return baseColor.replace(/,[\s]*[\d.]+\)/, `,${newAlpha})`);
    }
    return baseColor;
  },

  /**
   * 微调文字颜色亮度
   * warmth > 0 偏暖（增加红/绿色通道），< 0 偏冷/暗
   */
  _adjustTextColor(hexColor, warmth) {
    if (!hexColor || !hexColor.startsWith('#')) return hexColor;
    try {
      let r = parseInt(hexColor.slice(1, 3), 16);
      let g = parseInt(hexColor.slice(3, 5), 16);
      let b = parseInt(hexColor.slice(5, 7), 16);

      if (warmth > 0) {
        // 偏暖：提亮
        r = Math.min(255, r + warmth);
        g = Math.min(255, g + Math.floor(warmth * 0.7));
      } else {
        // 偏冷/暗：提亮文字保证可读性
        const boost = Math.abs(warmth);
        r = Math.min(255, r + boost);
        g = Math.min(255, g + boost);
        b = Math.min(255, b + boost);
      }
      return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
    } catch (e) { return hexColor; }
  },

  /* ============================================
     视觉层：渲染氛围效果
     ============================================ */

  _renderAmbience(weatherType, tod) {
    const theme = this._currentTheme;
    const mod = this._timeModifiers[tod] || this._timeModifiers.day;
    const root = document.documentElement;

    // ---- CSS 变量注入 ----
    root.style.setProperty('--ambience-bg-gradient', theme.gradient);
    root.style.setProperty('--ambience-overlay-color', theme.overlayColor);
    root.style.setProperty('--ambience-navbar-tint', theme.navbarTint);
    root.style.setProperty('--ambience-text-color', theme.textColor);
    root.style.setProperty('--ambience-time-of-day', tod);

    // 时段相关 CSS 自定义属性
    root.style.setProperty('--ambience-hue-rotate', mod.hueRotate);
    root.style.setProperty('--ambience-saturate', mod.saturate);
    root.style.setProperty('--ambience-brightness', mod.brightness);
    root.style.setProperty('--ambience-contrast', mod.contrast);
    root.style.setProperty('--ambience-blob-opacity', mod.blobOpacity);

    // ---- body 背景（核心视觉效果）----
    const body = document.body;
    
    // 构建最终背景：基础渐变 + 时段叠加层
    let finalBg = theme.gradient;
    if (mod.tintLayer && tod !== 'day') {
      finalBg += ', ' + mod.tintLayer;
    }

    body.style.background = finalBg;
    body.style.transition = 'background 2s ease';
    
    // 应用 CSS filter 实现全局色相/饱和度/亮度调整
    // 使用一个包装方案：不在 body 上直接用 filter（会影响子元素定位）
    // 而是通过自定义属性让 CSS 处理

    // 设置 body 的 data 属性供 CSS 选择器使用
    body.setAttribute('data-ambience-tod', tod);
    body.setAttribute('data-ambience-weather', weatherType);

    // ---- 导航栏 ----
    const navbar = document.querySelector('.navbar');
    if (navbar) {
      navbar.style.background = theme.navbarTint;
      navbar.style.backdropFilter = 'blur(16px)';
      navbar.style.webkitBackdropFilter = 'blur(16px)';
      navbar.style.transition = 'background 2s ease';
    }

    // ---- bg-decoration 层（随时段调透明度）----
    const bgDeco = document.querySelector('.bg-decoration');
    if (bgDeco) {
      bgDeco.style.opacity = mod.blobOpacity;
      bgDeco.style.transition = 'opacity 2s ease';
      
      // 夜间 blob 颜色也变暗
      if (tod === 'night') {
        bgDeco.style.filter = 'brightness(0.4) saturate(0.3)';
      } else if (tod === 'dusk') {
        bgDeco.style.filter = 'brightness(0.8) saturate(0.8) hue-rotate(-15deg)';
      } else if (tod === 'dawn') {
        bgDeco.style.filter = 'brightness(1.1) saturate(0.9) hue-rotate(10deg)';
      } else {
        bgDeco.style.filter = 'none';
      }
    }

    console.log(`🎨 氨围渲染: ${theme.label} × ${this._getTimeLabel()} [${tod}]`);
  },

  _applyFallbackTheme() {
    this._location = this._getDefaultLocation();
    this._currentData = { temperature: '--', weatherCode: 0 };
    this._currentTheme = { ...this._themes.clear, _originalGradient: this._themes.clear.gradient };
    this._currentTOD = this._getTimeOfDay();
    this._renderAmbience('clear', this._currentTOD);
    this._renderAmbienceCard();
    window.__weatherData = {
      temperature: '--', weatherCode: 0,
      type: 'clear', theme: this._currentTheme,
      location: this._location,
      timeOfDay: this._currentTOD,
      timeLabel: this._getTimeLabel()
    };
  },

  _getDefaultLocation() {
    return this._getCachedLocation() || { ...this.DEFAULT_CITY };
  },

  /* ============================================
     ⭐ 时段检测与监听
     ============================================ */

  _getTimeOfDay() {
    const h = new Date().getHours();
    if (h >= 5 && h < 7) return 'dawn';
    if (h >= 7 && h < 17) return 'day';
    if (h >= 17 && h < 19) return 'dusk';
    return 'night';
  },

  _getTimeLabel() {
    const tod = this._getCurrentTOD();
    const info = this._timeOfDayInfo[tod];
    return info ? `${info.icon} ${info.label}` : '';
  },

  _getCurrentTOD() {
    return this._currentTOD || this._getTimeOfDay();
  },

  /**
   * 🔥 启动时段变化监听器
   * 每 30 秒检查一次时段是否发生变化
   * 如果变化则平滑重新渲染氛围
   */
  _startTimeMonitor() {
    if (this._timeCheckTimer) clearInterval(this._timeCheckTimer);

    this._timeCheckTimer = setInterval(() => {
      const newTOD = this._getTimeOfDay();
      const oldTOD = this._currentTOD;

      if (newTOD !== oldTOD && this._currentTheme) {
        console.log(`🕐 时段变化: ${oldTOD} → ${newTOD}，重新渲染氛围...`);
        this._currentTOD = newTOD;

        // 重新获取基础天气类型（从 currentData 或默认）
        const weatherType = this._currentData
          ? this._mapWmoCode(this._currentData.weatherCode)
          : 'clear';
        const baseTheme = this._themes[weatherType] || this._themes.clear;

        // 应用新的时段修正
        this._currentTheme = this._applyTimeModifier(baseTheme, weatherType, newTOD);

        // 重新渲染（平滑过渡由 CSS transition 控制）
        this._renderAmbience(weatherType, newTOD);
        this._renderAmbienceCard();

        // 更新全局数据
        if (window.__weatherData) {
          window.__weatherData.timeOfDay = newTOD;
          window.__weatherData.timeLabel = this._getTimeLabel();
          window.__weatherData.theme = this._currentTheme;
        }

        // 粒子系统也需要更新透明度
        this._adjustParticlesForTime(newTOD);
      }
    }, this.TIME_CHECK_INTERVAL);

    console.log(`⏱️ 时段监听已启动 (间隔 ${this.TIME_CHECK_INTERVAL / 1000}s)`);
  },

  /**
   * 根据时段调整现有粒子的透明度
   */
  _adjustParticlesForTime(tod) {
    const mod = this._timeModifiers[tod];
    if (!mod || !this._particles.length) return;

    this._particles.forEach(p => {
      if (p) p.style.opacity = (parseFloat(p.style.opacity || '0.5') * mod.particleOpacity);
    });
  },

  /* ============================================
     Dashboard 氛围卡片（增强版：显示时段标识）
     ============================================ */

  _renderAmbienceCard() {
    const container = document.getElementById('weather-card');
    if (!container) return;

    const theme = this._currentTheme || this._themes.clear;
    const temp = this._currentData ? this._currentData.temperature : '--';
    const cityName = this._location ? this._location.name : '未知';
    const tod = this._getCurrentTOD();
    const todInfo = this._timeOfDayInfo[tod];

    container.innerHTML = `
      <div class="weather-card-inner">
        <div class="weather-left">
          <span class="weather-icon">${theme.icon}</span>
          <div class="weather-info">
            <span class="weather-temp">${temp}°</span>
            <span class="weather-desc">${theme.label}</span>
          </div>
        </div>
        <div class="weather-right">
          <div class="weather-city">
            <span class="city-name" id="weather-city-name">📍 ${this._escapeHtml(cityName)}</span>
            <button class="city-change-btn" onclick="Ambience.openCitySelector()" title="切换城市">✏️</button>
          </div>
          <div class="ambience-time-indicator" data-tod="${tod}" title="${todInfo ? todInfo.label : ''}">
            <span class="tod-icon">${todInfo ? todInfo.icon : ''}</span>
            <span class="tod-label">${todInfo ? todInfo.label : ''}</span>
          </div>
        </div>
      </div>
    `;
    container.classList.remove('hidden');

    // 卡片左边框颜色随时段变化
    const todColors = {
      dawn: 'var(--temp-normal)',   // 黄色 → 黎明
      day: 'var(--temp-low)',        // 蓝色 → 白天
      dusk: 'var(--temp-important)', // 橙色 → 黄昏
      night: '#6666AA'               // 深蓝紫 → 夜间
    };
    container.style.borderLeftColor = todColors[tod] || todColors.day;
  },

  /* ============================================
     城市选择器（保持原有逻辑，仅改引用名）
     ============================================ */

  openCitySelector() {
    const modal = document.getElementById('city-selector-modal');
    if (modal) {
      modal.classList.remove('hidden');
      const input = document.getElementById('city-search-input');
      if (input) { input.value = ''; input.focus(); }
      const results = document.getElementById('city-search-results');
      if (results) results.innerHTML = '';
    }
  },

  closeCitySelector() {
    const modal = document.getElementById('city-selector-modal');
    if (modal) modal.classList.add('hidden');
  },

  async onCitySearchInput(value) {
    const resultsEl = document.getElementById('city-search-results');
    if (!resultsEl) return;
    if (!value || value.trim().length < 1) {
      resultsEl.innerHTML = '<div class="city-search-hint">输入城市名称搜索...</div>';
      return;
    }
    resultsEl.innerHTML = '<div class="city-search-hint">搜索中...</div>';
    const cities = await this.searchCity(value);
    if (cities.length === 0) {
      resultsEl.innerHTML = '<div class="city-search-hint">未找到匹配的城市</div>';
      return;
    }
    resultsEl.innerHTML = cities.map(c => `
      <div class="city-result-item" onclick="Ambience.selectCity('${c.name}', ${c.lat}, ${c.lon})">
        <span class="city-result-name">${this._escapeHtml(c.fullName || c.name)}</span>
      </div>
    `).join('');
  },

  async selectCity(name, lat, lon) {
    this.closeCitySelector();
    const card = document.getElementById('weather-card');
    if (card) card.innerHTML = '<div class="weather-loading">正在获取天气...</div>';
    try {
      this._saveLocation({ name, lat, lon });
      const data = await this._fetchWeatherByCoords(lat, lon);
      this._onWeatherData(data);
      if (typeof Reminder !== 'undefined' && Reminder.showToast) {
        Reminder.showToast(`🌍 已切换至 ${name}`, 'success');
      }
    } catch (err) {
      console.error('切换城市失败:', err);
      this._renderAmbienceCard();
      if (typeof Reminder !== 'undefined' && Reminder.showToast) {
        Reminder.showToast('获取天气失败，请稍后重试', 'warning');
      }
    }
  },

  /* ============================================
     粒子动画系统（增强：时段感知）
     ============================================ */

  _initParticleContainer() {
    let container = document.getElementById('weather-particles');
    if (!container) {
      container = document.createElement('div');
      container.id = 'weather-particles';
      container.className = 'weather-particles';
      document.body.appendChild(container);
    }
    this._particleContainer = container;
  },

  _startParticles(particleType) {
    this._stopParticles();
    if (!particleType || particleType === 'none') return;

    this._animating = true;
    const config = this._getParticleConfig(particleType);
    const tod = this._getCurrentTOD();
    const mod = this._timeModifiers[tod];

    for (let i = 0; i < config.initialCount; i++) {
      setTimeout(() => {
        if (this._animating) this._createParticle(config, mod);
      }, Math.random() * 3000);
    }

    this._particleTimer = setInterval(() => {
      if (!this._animating) return;
      if (this._particles.length < this.MAX_PARTICLES) {
        this._createParticle(config, mod);
      }
    }, config.spawnInterval);

    if (particleType === 'thunderstorm') this._startLightning();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._pauseParticles();
      else this._resumeParticles(config, mod);
    });
  },

  _stopParticles() {
    this._animating = false;
    if (this._particleTimer) { clearInterval(this._particleTimer); this._particleTimer = null; }
    if (this._lightningTimer) { clearTimeout(this._lightningTimer); this._lightningTimer = null; }
    if (this._particleContainer) this._particleContainer.innerHTML = '';
    this._particles = [];
  },

  _pauseParticles() {
    this._wasAnimating = this._animating;
    this._animating = false;
    if (this._particleTimer) clearInterval(this._particleTimer);
    if (this._lightningTimer) clearTimeout(this._lightningTimer);
  },

  _resumeParticles(config, mod) {
    if (this._wasAnimating) {
      this._animating = true;
      this._particleTimer = setInterval(() => {
        if (this._particles.length < this.MAX_PARTICLES) this._createParticle(config, mod);
      }, config.spawnInterval);
      const theme = this._currentTheme || {};
      if (theme.hasLightning) this._startLightning();
    }
  },

  /**
   * 粒子配置（新增夜间变体）
   */
  _getParticleConfig(type) {
    const configs = {
      cloud:         { className: 'particle cloud', initialCount: 3, spawnInterval: 8000, lifetime: 25000 },
      cloud_few:     { className: 'particle cloud', initialCount: 1, spawnInterval: 12000, lifetime: 30000 },
      cloud_dense:   { className: 'particle cloud dense', initialCount: 5, spawnInterval: 5000, lifetime: 20000 },
      fog:           { className: 'particle fog-particle', initialCount: 12, spawnInterval: 2000, lifetime: 12000 },
      rain_light:    { className: 'particle raindrop light', initialCount: 20, spawnInterval: 200, lifetime: 2000 },
      rain:          { className: 'particle raindrop', initialCount: 35, spawnInterval: 120, lifetime: 1800 },
      rain_heavy:    { className: 'particle raindrop heavy', initialCount: 55, spawnInterval: 60, lifetime: 1400 },
      freezing_rain: { className: 'particle raindrop freezing', initialCount: 30, spawnInterval: 140, lifetime: 1900 },
      snow_light:    { className: 'particle snowflake light', initialCount: 15, spawnInterval: 400, lifetime: 5000 },
      snow:          { className: 'particle snowflake', initialCount: 30, spawnInterval: 250, lifetime: 4500 },
      snow_heavy:    { className: 'particle snowflake heavy', initialCount: 50, spawnInterval: 120, lifetime: 4000 },
      // 🔥 新增：时段感知粒子变体
      snow_night:    { className: 'particle snowflake night-glow', initialCount: 25, spawnInterval: 300, lifetime: 5000 },
      rain_night:    { className: 'particle raindrop night-rain', initialCount: 28, spawnInterval: 150, lifetime: 2000 },
      thunderstorm:  { className: 'particle raindrop heavy', initialCount: 50, spawnInterval: 80, lifetime: 1300 }
    };
    return configs[type] || configs.cloud_few;
  },

  /**
   * 创建单个粒子（增强：接受时段 modifier 参数）
   */
  _createParticle(config, timeMod) {
    if (!this._particleContainer) return;
    if (this._particles.length >= this.MAX_PARTICLES) return;

    const el = document.createElement('div');
    el.className = config.className;

    const isRain = config.className.includes('raindrop');
    const isSnow = config.className.includes('snowflake');
    const isCloud = config.className.includes('cloud');
    const isFog = config.className.includes('fog');
    const opacityMod = timeMod ? timeMod.particleOpacity : 1;

    if (isRain) {
      el.style.left = Math.random() * 100 + '%';
      el.style.top = '-20px';
      el.style.animationDuration = (0.6 + Math.random() * 0.6) + 's';
      el.style.animationDelay = Math.random() * 0.3 + 's';
      el.style.opacity = (0.3 + Math.random() * 0.5) * opacityMod;
      el.style.height = (12 + Math.random() * 18) + 'px';
    } else if (isSnow) {
      el.style.left = Math.random() * 100 + '%';
      el.style.top = '-15px';
      el.style.animationDuration = (3 + Math.random() * 4) + 's';
      el.style.animationDelay = Math.random() * 2 + 's';
      el.style.opacity = (0.5 + Math.random() * 0.5) * opacityMod;
      const size = 3 + Math.random() * 5;
      el.style.width = size + 'px';
      el.style.height = size + 'px';
    } else if (isCloud) {
      el.style.left = '-200px';
      el.style.top = (Math.random() * 40) + '%';
      el.style.animationDuration = (25 + Math.random() * 20) + 's';
      el.style.animationDelay = Math.random() * 10 + 's';
      el.style.width = (150 + Math.random() * 200) + 'px';
      el.style.height = (50 + Math.random() * 60) + 'px';
    } else if (isFog) {
      el.style.left = Math.random() * 100 + '%';
      el.style.top = Math.random() * 100 + '%';
      el.style.animationDuration = (6 + Math.random() * 6) + 's';
      el.style.animationDelay = Math.random() * 4 + 's';
      el.style.width = (100 + Math.random() * 200) + 'px';
      el.style.height = (40 + Math.random() * 60) + 'px';
    }

    this._particleContainer.appendChild(el);
    this._particles.push(el);

    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
      const idx = this._particles.indexOf(el);
      if (idx > -1) this._particles.splice(idx, 1);
    }, config.lifetime);
  },

  _startLightning() {
    const flash = () => {
      if (!this._animating) return;
      document.body.classList.add('lightning-flash');
      setTimeout(() => document.body.classList.remove('lightning-flash'), 150);
      setTimeout(() => {
        if (Math.random() > 0.4) {
          document.body.classList.add('lightning-flash');
          setTimeout(() => document.body.classList.remove('lightning-flash'), 80);
        }
      }, 200);
      this._lightningTimer = setTimeout(flash, 5000 + Math.random() * 10000);
    };
    this._lightningTimer = setTimeout(flash, 2000 + Math.random() * 4000);
  },

  /* ============================================
     自动刷新
     ============================================ */
  _startAutoRefresh() {
    if (this._refreshTimer) clearInterval(this._refreshTimer);
    this._refreshTimer = setInterval(async () => {
      console.log('🔄 自动刷新氛围数据...');
      try {
        if (this._location) {
          const data = await this._fetchWeatherByCoords(this._location.lat, this._location.lon);
          this._onWeatherData(data);
        }
      } catch (e) { console.warn('自动刷新失败:', e.message); }
    }, this.REFRESH_INTERVAL);
  },

  /* ============================================
     工具方法
     ============================================ */
  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /**
   * 公开 API：手动刷新
   */
  refresh() {
    if (this._location) {
      return this._fetchWeatherByCoords(this._location.lat, this._location.lon)
        .then(d => this._onWeatherData(d));
    }
    return Promise.resolve();
  },

  /* ============================================
     向后兼容：保留 Weather 别名
     ============================================ */
  get Weather() { return this; }
};

// 向后兼容全局别名
window.Weather = Ambience;
