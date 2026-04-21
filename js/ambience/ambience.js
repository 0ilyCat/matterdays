/* ============================================
   Ambience - 氛围引擎 (组合器)
   编排各子模块：Data → Weather → Time → Renderer/Particles/City
   本文件仅含 init 流程编排 + 公开API + 向后兼容别名
   ============================================ */

const Ambience = {
  _currentData: null,
  _currentTheme: null,

  /* --- 回调桥接（子模块→主引擎）--- */
  _onNewWeather: null,
  _onRenderCard: null,

  /* ===== 初始化入口 ===== */
  init() {
    console.log('🎨 Ambience 氛围引擎初始化...');

    // 初始化粒子容器
    AmbienceParticles.init();

    // 绑定回调
    this._onNewWeather = (data) => this._handleNewWeather(data);
    this._onRenderCard = () => AmbienceRenderer.renderCard(
      this._currentTheme || AmbienceData.themes.clear,
      this._currentData, AmbienceWeather.location, AmbienceTime.currentTOD
    );

    // 启动数据加载链
    AmbienceWeather.loadCachedLocation()
      .then(loc => AmbienceWeather.fetchByCoords(loc.lat, loc.lon))
      .then(data => {
        this._onNewWeather(data);
        AmbienceWeather.startAutoRefresh((d) => this._onNewWeather(d));
        AmbienceTime.startMonitor((newTOD) => this._onTimeChange(newTOD));
        console.log(`✅ 就绪: ${AmbienceWeather.location?.name} · ${data.temperature}°C · ${this._currentTheme.label} · ${AmbienceTime.getTimeLabel()}`);
      })
      .catch(err => {
        console.warn('⚠️ 加载失败，使用默认:', err.message);
        this._applyFallback();
        AmbienceWeather.startAutoRefresh();
        AmbienceTime.startMonitor(() => this._onTimeChange(AmbienceTime.getTimeOfDay()));
      });
  },

  /* ===== 核心流程 ===== */
  _handleNewWeather(data) {
    this._currentData = data;
    const type = AmbienceData.wmoMap[data.weatherCode] || 'clear';
    const baseTheme = AmbienceData.themes[type] || AmbienceData.themes.clear;
    const tod = AmbienceTime.getTimeOfDay(AmbienceWeather._timezone);
    AmbienceTime.currentTOD = tod;

    // 应用时段修正
    this._currentTheme = AmbienceTime.applyModifier(baseTheme, type, tod);

    // 渲染
    AmbienceRenderer.render(this._currentTheme, tod, type, data, AmbienceWeather.location);
    AmbienceParticles.start(this._currentTheme.particleType, AmbienceTime.getModifier(tod));
    AmbienceRenderer.renderCard(this._currentTheme, data, AmbienceWeather.location, tod);

    // 全局数据
    window.__weatherData = { ...data, type, theme: this._currentTheme, baseTheme,
      location: AmbienceWeather.location, timeOfDay: tod, timeLabel: AmbienceTime.getTimeLabel() };
  },

  /** 时段变化时重新渲染 */
  _onTimeChange(newTOD) {
    if (!this._currentTheme) return;
    console.log(`🕐 时段变化 → ${newTOD}`);

    const type = this._currentData ? AmbienceData.wmoMap[this._currentData.weatherCode]||'clear' : 'clear';
    const base = AmbienceData.themes[type] || AmbienceData.themes.clear;
    this._currentTheme = AmbienceTime.applyModifier(base, type, newTOD);

    AmbienceRenderer.render(this._currentTheme, newTOD, type, this._currentData, AmbienceWeather.location);
    AmbienceRenderer.renderCard(this._currentTheme, this._currentData, AmbienceWeather.location, newTOD);
    AmbienceParticles.adjustOpacity(AmbienceTime.getModifier(newTOD).particleOpacity);

    if (window.__weatherData) {
      window.__weatherData.timeOfDay = newTOD;
      window.__weatherData.timeLabel = AmbienceTime.getTimeLabel();
      window.__weatherData.theme = this._currentTheme;
    }
  },

  /** 降级主题 */
  _applyFallback() {
    AmbienceWeather._location = AmbienceWeather.getCachedLocation() || { ...AmbienceWeather.DEFAULT_CITY };
    this._currentData = { temperature: '--', weatherCode: 0 };
    this._currentTheme = { ...AmbienceData.themes.clear };
    AmbienceTime.currentTOD = AmbienceTime.getTimeOfDay();
    AmbienceRenderer.renderFallback(this._currentData, AmbienceWeather.location, AmbienceTime.currentTOD);
    window.__weatherData = { temperature:'--',weatherCode:0,type:'clear',theme:this._currentTheme,
      location:AmbienceWeather.location,timeOfDay:AmbienceTime.currentTOD,timeLabel:AmbienceTime.getTimeLabel() };
  },

  /* ===== 城市选择器代理（暴露给 HTML onclick）===== */
  openCitySelector()     { AmbienceCity.open(); },
  closeCitySelector()    { AmbienceCity.close(); },
  onCitySearchInput(v)  { AmbienceCity.onSearchInput(v); },
  selectCity(n,lat,lon)  { AmbienceCity.select(n,lat,lon); },

  /* ===== 公开 API ===== */
  refresh() {
    if (!AmbienceWeather.location) return Promise.resolve();
    return AmbienceWeather.fetchByCoords(AmbienceWeather.location.lat, AmbienceWeather.location.lon)
      .then(d => this._onNewWeather(d));
  },

  /* --- 手动时段切换 --- */
  setManualTOD(tod) {
    AmbienceTime.setManualOverride(tod);
  },
  clearManualTOD() {
    AmbienceTime.clearManualOverride();
  },
  get isManualOverride() {
    return !!AmbienceTime.manualOverride;
  },

  /* --- 背景图片开关 --- */
  enableBgImages() {
    try { localStorage.setItem('matterdays_bg_images', '1'); } catch {}
    if (this._currentTheme) this._onTimeChange(AmbienceTime.currentTOD);
  },
  disableBgImages() {
    try { localStorage.removeItem('matterdays_bg_images'); } catch {}
    if (this._currentTheme) this._onTimeChange(AmbienceTime.currentTOD);
  },
  get bgImagesEnabled() {
    try { return localStorage.getItem('matterdays_bg_images') === '1'; } catch { return false; }
  },

  /* 向后兼容 */
  get Weather() { return this; }
};

// 全局别名
window.Weather = Ambience;
