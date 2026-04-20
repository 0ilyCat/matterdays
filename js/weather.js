/* ============================================
   MatterDays - Weather Engine
   天气背景系统：API调用、定位、主题映射、粒子动画
   ============================================ */

const Weather = {
  // ===== 配置 =====
  API_BASE: 'https://api.open-meteo.com/v1/forecast',
  GEO_BASE: 'https://geocoding-api.open-meteo.com/v1/search',
  DEFAULT_CITY: { name: '北京', lat: 39.9042, lon: 116.4074 },
  REFRESH_INTERVAL: 30 * 60 * 1000, // 30分钟
  MAX_PARTICLES: 80,

  // ===== 状态 =====
  _location: null,        // { name, lat, lon }
  _currentData: null,     // { temp, weatherCode, description, type }
  _currentTheme: null,    // 当前天气主题配置
  _refreshTimer: null,
  _isNight: false,

  // ===== 粒子系统状态 =====
  _particles: [],
  _particleTimer: null,
  _lightningTimer: null,
  _animating: false,
  _particleContainer: null,

  /* ============================================
     WMO Weather Code → 内部天气类型映射
     https://open-meteo.com/en/docs#weathervariables
     ============================================ */
  _wmoMap: {
    0: 'clear',           // 晴天
    1: 'mainly_clear',    // 大部晴
    2: 'partly_cloudy',   // 多云
    3: 'overcast',        // 阴天
    45: 'foggy',          // 雾
    48: 'foggy',          // 冻雾（归类为雾）
    51: 'drizzle',        // 轻毛毛雨
    53: 'drizzle',        // 中毛毛雨
    55: 'drizzle',        // 重毛毛雨
    56: 'freezing_drizzle', // 冻毛毛雨
    57: 'freezing_drizzle',
    61: 'rain',           // 小雨
    63: 'rain',           // 中雨
    65: 'rain_heavy',     // 大雨
    66: 'freezing_rain',  // 冻雨
    67: 'freezing_rain',
    71: 'snow',           // 小雪
    73: 'snow',           // 中雪
    75: 'snow_heavy',     // 大雪
    77: 'snow_grains',    // 米雪
    80: 'showers',        // 阵雨
    81: 'showers_heavy',  // 强阵雨
    82: 'showers_heavy',  // 暴雨
    85: 'snow_showers',   // 阵雪
    86: 'snow_showers_heavy', // 大阵雪
    95: 'thunderstorm',   // 雷暴
    96: 'thunderstorm_hail', // 雷暴伴冰雹
    99: 'thunderstorm_hail'  // 强雷暴伴冰雹
  },

  /* ============================================
     天气主题定义 —— 每种天气的完整视觉配置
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
      gradient: 'linear-gradient(135deg, #E8F4F8 0%, #B3E5FC 35%, #81D4FA 65%, #4FC3F7 100%)',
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
      gradient: 'linear-gradient(135deg, #E8F4F8 0%, #B3E5FC 50%, #81D4FA 100%)',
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
    console.log('🌤️ Weather 模块初始化中...');
    this._initParticleContainer();
    this._loadCachedLocation()
      .then(loc => this._fetchWeatherByCoords(loc.lat, loc.lon))
      .then(data => {
        this._onWeatherData(data);
        this._startAutoRefresh();
        console.log(`✅ 天气加载成功: ${this._location.name} · ${data.temperature}°C · ${this._currentTheme.label}`);
      })
      .catch(err => {
        console.warn('⚠️ 天气加载失败，使用默认晴天:', err.message);
        this._applyFallbackTheme();
        this._startAutoRefresh();
      });
  },

  /* ============================================
     数据层：API 调用与缓存
     ============================================ */

  /**
   * 通过经纬度获取天气数据
   */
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

  /**
   * 通过城市名搜索（Geocoding）并获取天气
   */
  async _fetchWeatherByCity(cityName) {
    const url = `${this.GEO_BASE}?name=${encodeURIComponent(cityName)}&count=1&language=zh`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`地理编码错误: ${resp.status}`);
    const json = await resp.json();
    if (!json.results || json.results.length === 0) {
      throw new Error('未找到该城市');
    }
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
    } catch (e) {
      console.warn('城市搜索失败:', e);
      return [];
    }
  },

  /**
   * 定位策略：Geolocation → 缓存 → 默认北京
   */
  async _locateUser() {
    // 1. 尝试浏览器定位
    try {
      const pos = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('不支持 Geolocation'));
          return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 8000,
 enableHighAccuracy: false
        });
      });
      const loc = {
        name: '当前位置',
        lat: pos.coords.latitude,
        lon: pos.coords.longitude
      };
      // 反向获取城市名
      try {
        const cityInfo = await this._reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        loc.name = cityInfo.name;
      } catch (e) { /* 保持"当前位置" */ }
      this._saveLocation(loc);
      return loc;
    } catch (geoErr) {
      console.log('Geolocation 不可用:', geoErr.message);
    }

    // 2. 读缓存
    const cached = this._getCachedLocation();
    if (cached) return cached;

    // 3. 默认北京
    console.log('使用默认城市: 北京');
    return { ...this.DEFAULT_CITY };
  },

  /**
   * 反向地理编码：经纬度→城市名（简化版，直接用坐标附近查询）
   */
  async _reverseGeocode(lat, lon) {
    try {
      const url = `${this.GEO_BASE}?name=&count=1&language=zh`;
      // Open-Meteo 不支持反向地理编码，这里返回默认
      return { name: '当前位置' };
    } catch (e) {
      return { name: '当前位置' };
    }
  },

  /**
   * 加载缓存位置或重新定位
   */
  async _loadCachedLocation() {
    const cached = this._getCachedLocation();
    if (cached) {
      this._location = cached;
      return cached;
    }
    // 需要定位
    const loc = await this._locateUser();
    this._location = loc;
    return loc;
  },

  /* ============================================
     持久化：localStorage
     ============================================ */
  _getCachedLocation() {
    try {
      const raw = localStorage.getItem('matterdays_weather_location');
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },

  _saveLocation(loc) {
    try {
      this._location = loc;
      localStorage.setItem('matterdays_weather_location', JSON.stringify({
        name: loc.name,
        lat: loc.lat,
        lon: loc.lon
      }));
    } catch (e) {
      console.error('保存位置失败:', e);
    }
  },

  /* ============================================
     核心流程：数据处理 → 渲染
     ============================================ */

  /**
   * 收到天气数据后的主处理
   */
  _onWeatherData(data) {
    this._currentData = data;
    const weatherType = this._mapWmoCode(data.weatherCode);
    this._currentTheme = this._themes[weatherType] || this._themes.clear;

    // 应用视觉效果
    this._applyTheme(weatherType);
    this._startParticles(this._currentTheme.particleType);
    this._renderWeatherCard();

    // 存储到全局供其他模块使用
    window.__weatherData = {
      ...data,
      type: weatherType,
      theme: this._currentTheme,
      location: this._location
    };
  },

  /**
   * WMO Code 映射为内部天气类型
   */
  _mapWmoCode(code) {
    return this._wmoMap[code] || 'clear';
  },

  /* ============================================
     视觉层：CSS 变量注入
     ============================================ */

  /**
   * 应用天气主题到全局 CSS 变量
   */
  _applyTheme(weatherType) {
    const theme = this._themes[weatherType] || this._themes.clear;
    const root = document.documentElement;
    const hour = new Date().getHours();
    this._isNight = (hour < 6 || hour >= 19);

    // 基础变量注入
    root.style.setProperty('--weather-bg-gradient', theme.gradient);
    root.style.setProperty('--weather-overlay-color', theme.overlayColor);
    root.style.setProperty('--weather-navbar-tint', theme.navbarTint);
    root.style.setProperty('--weather-text-color', theme.textColor);

    // body 背景——平滑过渡
    document.body.style.background = theme.gradient;
    document.body.style.transition = 'background 1.5s ease';

    // 夜间调整
    if (this._isNight && !theme.hasLightning) {
      const nightOverlay = 'rgba(10, 15, 30, 0.35)';
      document.body.style.background = `${theme.gradient}, ${nightOverlay}`;
    }

    // 导航栏色调适配
    const navbar = document.querySelector('.navbar');
    if (navbar) {
      navbar.style.background = theme.navbarTint;
      navbar.style.backdropFilter = 'blur(16px)';
      navbar.style.webkitBackdropFilter = 'blur(16px)';
      navbar.style.transition = 'background 1.5s ease';
    }

    // bg-decoration 层透明度调整
    const bgDeco = document.querySelector('.bg-decoration');
    if (bgDeco) {
      bgDeco.style.opacity = this._isNight ? '0.15' : '0.3';
      bgDeco.style.transition = 'opacity 1.5s ease';
    }

    console.log(`🎨 已应用天气主题: ${theme.label} (${weatherType})${this._isNight ? ' [夜间模式]' : ''}`);
  },

  /**
   * API 失败时的优雅降级
   */
  _applyFallbackTheme() {
    this._location = this._getDefaultLocation();
    this._currentData = { temperature: '--', weatherCode: 0 };
    this._currentTheme = this._themes.clear;
    this._applyTheme('clear');
    this._renderWeatherCard();
    window.__weatherData = {
      temperature: '--', weatherCode: 0,
      type: 'clear', theme: this._themes.clear,
      location: this._location
    };
  },

  _getDefaultLocation() {
    return this._getCachedLocation() || { ...this.DEFAULT_CITY };
  },

  /* ============================================
     Dashboard 天气卡片
     ============================================ */

  _renderWeatherCard() {
    const container = document.getElementById('weather-card');
    if (!container) return;

    const theme = this._currentTheme || this._themes.clear;
    const temp = this._currentData ? this._currentData.temperature : '--';
    const cityName = this._location ? this._location.name : '未知';

    container.innerHTML = `
      <div class="weather-card-inner">
        <div class="weather-left">
          <span class="weather-icon">${theme.icon}</span>
          <span class="weather-temp">${temp}°</span>
        </div>
        <div class="weather-right">
          <div class="weather-desc">${theme.label}</div>
          <div class="weather-city">
            <span class="city-name" id="weather-city-name">${this._escapeHtml(cityName)}</span>
            <button class="city-change-btn" onclick="Weather.openCitySelector()" title="切换城市">✏️</button>
          </div>
        </div>
      </div>
    `;
    container.classList.remove('hidden');
  },

  /* ============================================
     城市选择器
     ============================================ */

  openCitySelector() {
    const modal = document.getElementById('city-selector-modal');
    if (modal) {
      modal.classList.remove('hidden');
      const input = document.getElementById('city-search-input');
      if (input) {
        input.value = '';
        input.focus();
      }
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
      <div class="city-result-item" onclick="Weather.selectCity('${c.name}', ${c.lat}, ${c.lon})">
        <span class="city-result-name">${this._escapeHtml(c.fullName || c.name)}</span>
      </div>
    `).join('');
  },

  async selectCity(name, lat, lon) {
    this.closeCitySelector();

    // 显示加载态
    const card = document.getElementById('weather-card');
    if (card) {
      card.innerHTML = '<div class="weather-loading">正在获取天气...</div>';
    }

    try {
      this._saveLocation({ name, lat, lon });
      const data = await this._fetchWeatherByCoords(lat, lon);
      this._onWeatherData(data);

      if (typeof Reminder !== 'undefined' && Reminder.showToast) {
        Reminder.showToast(`🌍 已切换至 ${name}`, 'success');
      }
    } catch (err) {
      console.error('切换城市失败:', err);
      this._renderWeatherCard(); // 恢复显示
      if (typeof Reminder !== 'undefined' && Reminder.showToast) {
        Reminder.showToast('获取天气失败，请稍后重试', 'warning');
      }
    }
  },

  /* ============================================
     粒子动画系统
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

  /**
   * 根据天气类型启动对应粒子效果
   */
  _startParticles(particleType) {
    // 先清理旧的
    this._stopParticles();

    if (!particleType || particleType === 'none') return;

    this._animating = true;
    const config = this._getParticleConfig(particleType);

    // 批量创建初始粒子
    for (let i = 0; i < config.initialCount; i++) {
      setTimeout(() => {
        if (this._animating) this._createParticle(config);
      }, Math.random() * 3000); // 错开出现时间
    }

    // 持续生成粒子
    this._particleTimer = setInterval(() => {
      if (!this._animating) return;
      if (this._particles.length < this.MAX_PARTICLES) {
        this._createParticle(config);
      }
    }, config.spawnInterval);

    // 雷暴闪电
    if (particleType === 'thunderstorm') {
      this._startLightning();
    }

    // 可见性检测：页面不可见时暂停
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._pauseParticles();
      } else {
        this._resumeParticles(config);
      }
    });
  },

  _stopParticles() {
    this._animating = false;
    if (this._particleTimer) {
      clearInterval(this._particleTimer);
      this._particleTimer = null;
    }
    if (this._lightningTimer) {
      clearTimeout(this._lightningTimer);
      this._lightningTimer = null;
    }
    if (this._particleContainer) {
      this._particleContainer.innerHTML = '';
    }
    this._particles = [];
  },

  _pauseParticles() {
    this._wasAnimating = this._animating;
    this._animating = false;
    if (this._particleTimer) clearInterval(this._particleTimer);
    if (this._lightningTimer) clearTimeout(this._lightningTimer);
  },

  _resumeParticles(config) {
    if (this._wasAnimating) {
      this._animating = true;
      this._particleTimer = setInterval(() => {
        if (this._particles.length < this.MAX_PARTICLES) {
          this._createParticle(config);
        }
      }, config.spawnInterval);
      const theme = this._currentTheme || {};
      if (theme.hasLightning) this._startLightning();
    }
  },

  /**
   * 各天气类型的粒子参数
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
      thunderstorm:  { className: 'particle raindrop heavy', initialCount: 50, spawnInterval: 80, lifetime: 1300 }
    };
    return configs[type] || configs.cloud_few;
  },

  /**
   * 创建单个粒子元素
   */
  _createParticle(config) {
    if (!this._particleContainer) return;
    if (this._particles.length >= this.MAX_PARTICLES) return;

    const el = document.createElement('div');
    el.className = config.className;

    // 随机属性
    const isRain = config.className.includes('raindrop');
    const isSnow = config.className.includes('snowflake');
    const isCloud = config.className.includes('cloud');
    const isFog = config.className.includes('fog');

    if (isRain) {
      el.style.left = Math.random() * 100 + '%';
      el.style.top = '-20px';
      el.style.animationDuration = (0.6 + Math.random() * 0.6) + 's';
      el.style.animationDelay = Math.random() * 0.3 + 's';
      el.style.opacity = 0.3 + Math.random() * 0.5;
      el.style.height = (12 + Math.random() * 18) + 'px';
    } else if (isSnow) {
      el.style.left = Math.random() * 100 + '%';
      el.style.top = '-15px';
      el.style.animationDuration = (3 + Math.random() * 4) + 's';
      el.style.animationDelay = Math.random() * 2 + 's';
      el.style.opacity = 0.5 + Math.random() * 0.5;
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

    // 生命周期结束自动移除
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
      const idx = this._particles.indexOf(el);
      if (idx > -1) this._particles.splice(idx, 1);
    }, config.lifetime);
  },

  /**
   * 闪电效果
   */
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

      // 下次闪电间隔 5-15秒随机
      this._lightningTimer = setTimeout(flash, 5000 + Math.random() * 10000);
    };
    // 首次延迟 2-6秒
    this._lightningTimer = setTimeout(flash, 2000 + Math.random() * 4000);
  },

  /* ============================================
     自动刷新
     ============================================ */
  _startAutoRefresh() {
    if (this._refreshTimer) clearInterval(this._refreshTimer);
    this._refreshTimer = setInterval(async () => {
      console.log('🔄 自动刷新天气...');
      try {
        if (this._location) {
          const data = await this._fetchWeatherByCoords(this._location.lat, this._location.lon);
          this._onWeatherData(data);
        }
      } catch (e) {
        console.warn('自动刷新天气失败:', e.message);
      }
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
   * 判断当前是否夜间（用于色温微调）
   */
  _getTimeOfDay() {
    const h = new Date().getHours();
    if (h >= 5 && h < 7) return 'dawn';       // 黎明
    if (h >= 7 && h < 17) return 'day';        // 白天
    if (h >= 17 && h < 19) return 'dusk';      // 黄昏
    return 'night';                            // 夜间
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
  }
};
