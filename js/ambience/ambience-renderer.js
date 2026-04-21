/* ============================================
   Ambience Renderer - 视觉渲染层
   CSS变量注入、body背景、navbar、卡片UI
   ============================================ */

const AmbienceRenderer = {

  /**
   * 渲染完整氛围效果
   * @param {Object} theme - 已融合时段的主题对象
   * @param {string} tod - 当前时段
   * @param {string} weatherType - 天气类型key
   * @param {Object} data - 温度数据 { temperature, ... }
   * @param {Object} location - 位置信息 { name, ... }
   */
  render(theme, tod, weatherType, data, location) {
    const mod = AmbienceTime.getModifier(tod);
    const root = document.documentElement;
    const body = document.body;

    // === 文字对比度自适应：根据背景亮度计算最佳文字色 ===
    const contrast = AmbienceTime.resolveContrast(theme.gradient);

    // CSS 变量注入 — 包含对比度自适应色
    root.style.setProperty('--ambience-bg-gradient', theme.gradient);
    root.style.setProperty('--ambience-overlay-color', theme.overlayColor);
    root.style.setProperty('--ambience-navbar-tint', theme.navbarTint);
    root.style.setProperty('--ambience-text-color', theme.textColor);
    // 对比度自适应变量（核心！CSS 消费这些变量来决定文字颜色）
    root.style.setProperty('--ambience-text-primary', contrast.textPrimary);
    root.style.setProperty('--ambience-text-secondary', contrast.textSecondary);
    root.style.setProperty('--ambience-text-muted', contrast.textMuted);
    root.style.setProperty('--ambience-card-bg', contrast.cardBg);
    root.style.setProperty('--ambience-card-border', contrast.cardBorder);
    root.style.setProperty('--ambience-is-dark', contrast.isDark ? '1' : '0');
    root.style.setProperty('--ambience-time-of-day', tod);
    root.style.setProperty('--ambience-hue-rotate', mod.hueRotate);
    root.style.setProperty('--ambience-saturate', mod.saturate);
    root.style.setProperty('--ambience-brightness', mod.brightness);
    root.style.setProperty('--ambience-contrast', mod.contrast);
    root.style.setProperty('--ambience-blob-opacity', mod.blobOpacity);

    // body 背景 — 支持背景图片
    this._applyBackground(body, theme, tod, weatherType, mod);
    body.style.transition = 'background 2s ease';

    // data 属性供 CSS 选择器使用（保留用于特殊样式覆盖）
    body.setAttribute('data-ambience-tod', tod);
    body.setAttribute('data-ambience-weather', weatherType);
    body.setAttribute('data-ambience-dark', contrast.isDark ? '' : null);

    // 导航栏
    const navbar = document.querySelector('.navbar');
    if (navbar) {
      Object.assign(navbar.style, {
        background: theme.navbarTint,
        backdropFilter: 'blur(16px)',
        webkitBackdropFilter: 'blur(16px)',
        transition: 'background 2s ease'
      });
    }

    // 背景装饰层
    const deco = document.querySelector('.bg-decoration');
    if (deco) {
      deco.style.opacity = mod.blobOpacity;
      deco.style.transition = 'opacity 2s ease';
      deco.style.filter =
        tod === 'night' ? 'brightness(0.4) saturate(0.3)' :
        tod === 'dusk'  ? 'brightness(0.8) saturate(0.8) hue-rotate(-15deg)' :
        tod === 'dawn'  ? 'brightness(1.1) saturate(0.9) hue-rotate(10deg)' : 'none';
    }

    // === Agent Chat 氛围变量注入 ===
    // 根据 isDark + tod 计算各区域颜色，CSS 直接消费
    const dark = contrast.isDark;
    const chatVars = dark ? {
      // 暗背景方案
      layout:       'rgba(30, 30, 60, 0.4)',
      layoutBorder: 'rgba(255, 255, 255, 0.08)',
      sidebar:      'rgba(20, 20, 50, 0.6)',
      sidebarBorder:'rgba(255, 255, 255, 0.06)',
      main:         'rgba(20, 20, 50, 0.3)',
      mainHeader:   'rgba(20, 20, 50, 0.4)',
      mainHeaderBorder: 'rgba(255, 255, 255, 0.06)',
      sectionBg:    'rgba(20, 20, 50, 0.3)',
      botBubble:    'rgba(40, 40, 80, 0.4)',
      botBubbleBorder: 'rgba(255, 255, 255, 0.1)',
      userBubble:   'linear-gradient(135deg, rgba(255,107,157,0.25), rgba(232,160,191,0.18))',
      userBubbleBorder: 'rgba(255,107,157,0.2)',
      input:        'rgba(40, 40, 80, 0.3)',
      inputBorder:  'rgba(255, 255, 255, 0.1)',
      inputFocus:   'rgba(255,107,157,0.5)',
      inputFocusShadow: 'rgba(255,107,157,0.12)',
      sessionHover: 'rgba(255, 107, 157, 0.1)',
      sessionActive:'rgba(255, 107, 157, 0.15)',
      sessionActiveBorder: 'rgba(255, 107, 157, 0.2)',
      typingBg:     'rgba(40, 40, 80, 0.4)',
      typingBorder: 'rgba(255, 255, 255, 0.1)',
      titleColor:   '#F0E8F0',
    } : {
      // 亮背景方案
      layout:       'rgba(255, 255, 255, 0.18)',
      layoutBorder: 'rgba(255, 255, 255, 0.35)',
      sidebar:      'rgba(255, 255, 255, 0.22)',
      sidebarBorder:'rgba(255, 255, 255, 0.3)',
      main:         'rgba(255, 255, 255, 0.08)',
      mainHeader:   'rgba(255, 255, 255, 0.1)',
      mainHeaderBorder: 'rgba(255, 255, 255, 0.25)',
      sectionBg:    'rgba(255, 255, 255, 0.06)',
      botBubble:    'rgba(255, 255, 255, 0.18)',
      botBubbleBorder: 'rgba(255, 255, 255, 0.35)',
      userBubble:   'linear-gradient(135deg, rgba(255,107,157,0.22), rgba(232,160,191,0.14))',
      userBubbleBorder: 'rgba(255,107,157,0.25)',
      input:        'rgba(255, 255, 255, 0.12)',
      inputBorder:  'rgba(255, 255, 255, 0.3)',
      inputFocus:   'rgba(255,107,157,0.45)',
      inputFocusShadow: 'rgba(255,107,157,0.08)',
      sessionHover: 'rgba(255, 107, 157, 0.08)',
      sessionActive:'rgba(255, 107, 157, 0.14)',
      sessionActiveBorder: 'rgba(255, 107, 157, 0.25)',
      typingBg:     'rgba(255, 255, 255, 0.18)',
      typingBorder: 'rgba(255, 255, 255, 0.35)',
      titleColor:   'var(--text-primary)',
    };

    // 黄昏/黎明微调：整体偏暖
    if (!dark && (tod === 'dusk' || tod === 'dawn')) {
      chatVars.layout       = 'rgba(255, 240, 230, 0.35)';
      chatVars.layoutBorder = 'rgba(255, 220, 200, 0.3)';
      chatVars.sidebar      = 'rgba(255, 245, 240, 0.55)';
      chatVars.sidebarBorder= 'rgba(255, 200, 180, 0.3)';
      chatVars.main         = 'rgba(255, 240, 230, 0.15)';
      chatVars.mainHeader   = 'rgba(255, 240, 230, 0.25)';
      chatVars.sectionBg    = 'rgba(255, 245, 240, 0.2)';
    }

    // 注入 CSS 变量
    for (const [k, v] of Object.entries(chatVars)) {
      root.style.setProperty(`--chat-${k.replace(/([A-Z])/g, '-$1').toLowerCase()}`, v);
    }
  },

  /**
   * 应用背景：支持背景图片 + CSS渐变降级
   */
  _applyBackground(body, theme, tod, weatherType, mod) {
    const useImages = Ambience.bgImagesEnabled;
    const bgImage = useImages ? AmbienceData.getBgImage(weatherType, tod) : null;

    if (bgImage) {
      // 背景图片模式：图片 + 渐变叠加（保证文字可读性）
      let overlay = '';
      if (mod.tintLayer && tod !== 'day') overlay = `, ${mod.tintLayer}`;
      body.style.backgroundImage = `url('${bgImage}')`;
      body.style.backgroundSize = 'cover';
      body.style.backgroundPosition = 'center';
      body.style.backgroundColor = 'rgba(0,0,0,0)';

      // 叠加层 div（如果不存在则创建）
      let overlayEl = document.getElementById('ambience-bg-overlay');
      if (!overlayEl) {
        overlayEl = document.createElement('div');
        overlayEl.id = 'ambience-bg-overlay';
        overlayEl.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:0;';
        document.body.insertBefore(overlayEl, document.body.firstChild);
      }
      // 根据时段调整叠加层颜色
      const overlayColors = {
        day: 'rgba(255,255,255,0.25)',
        dawn: 'rgba(255,180,140,0.30)',
        dusk: 'rgba(255,100,50,0.30)',
        night: 'rgba(10,10,30,0.45)'
      };
      overlayEl.style.background = `${theme.gradient}${overlay}`;
      overlayEl.style.opacity = tod === 'day' ? '0.3' : tod === 'night' ? '0.7' : '0.5';
      overlayEl.style.mixBlendMode = tod === 'day' ? 'soft-light' : 'multiply';
    } else {
      // 纯渐变模式（原始行为）
      let bg = theme.gradient;
      if (mod.tintLayer && tod !== 'day') bg += ', ' + mod.tintLayer;
      body.style.background = bg;
      body.style.backgroundImage = '';
      body.style.backgroundSize = '';
      body.style.backgroundPosition = '';

      // 移除叠加层
      const overlayEl = document.getElementById('ambience-bg-overlay');
      if (overlayEl) overlayEl.remove();
    }
  },

  /**
   * 渲染 Dashboard 氛围卡片（精简结构，减少容器层级）
   */
  renderCard(theme, data, location, tod) {
    const el = document.getElementById('weather-card');
    if (!el) return;

    const temp = data?.temperature ?? '--';
    const city = location?.name ?? '未知';
    const info = AmbienceTime.getTimeInfo(tod);
    const borderColor = { dawn:'#FECA57', day:'#54A0FF', dusk:'#FF6348', night:'#6666AA' }[tod] ?? '#54A0FF';
    const isManual = Ambience.isManualOverride;
    const bgOn = Ambience.bgImagesEnabled;

    // 时段切换按钮
    const todBtns = ['dawn','day','dusk','night'].map(t => {
      const i = AmbienceData.timeOfDayInfo[t];
      const active = AmbienceTime.currentTOD === t ? ' active' : '';
      return `<button class="tod-switch-btn${active}" onclick="Ambience.setManualTOD('${t}')" title="${i.label}">${i.icon}</button>`;
    }).join('');

    // 扁平结构：一行内左右分布，无多余嵌套
    el.className = 'card glass-card weather-card'; // reset class
    el.style.borderLeftColor = borderColor;
    el.innerHTML = `
      <span class="weather-icon">${theme.icon}</span>
      <span class="weather-temp">${temp}°</span>
      <span class="weather-desc">${theme.label}</span>
      <span class="weather-city">📍 ${escHtml(city)}</span>
      <button class="city-change-btn" onclick="Ambience.openCitySelector()" title="切换城市">✏️</button>
      <span class="tod-badge" data-tod="${tod}" title="${info?.label??''}">${info?.icon??''} ${info?.label??''}</span>
      <span class="weather-actions-row">
        <button class="tod-auto-btn${isManual ? '' : ' active'}" onclick="Ambience.clearManualTOD()" title="自动时段">🔄</button>
        <button class="bg-img-btn${bgOn ? ' active' : ''}" onclick="Ambience.${bgOn ? 'disableBgImages' : 'enableBgImages'}()" title="${bgOn ? '关闭背景图' : '开启背景图'}">🖼️</button>
      </span>
    `;

    // 时段切换行（第二行）
    let switchRow = el.querySelector('.tod-switch-row');
    if (!switchRow) {
      switchRow = document.createElement('div');
      switchRow.className = 'tod-switch-row';
      el.appendChild(switchRow);
    }
    switchRow.innerHTML = todBtns;

    el.classList.remove('hidden');
  },

  renderFallback(data, location, tod) {
    const theme = AmbienceData.themes.clear;
    this.render({ ...theme, _originalGradient: theme.gradient }, tod, 'clear', data, location);
    this.renderCard(theme, data, location, tod);
  }
};

/** 轻量 HTML 转义 */
function escHtml(str) {
  if (!str) return '';
  const d = document.createElement('div'); d.textContent=str; return d.innerHTML;
}
