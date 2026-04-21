/* ============================================
   Ambience Time - 时段系统
   检测、修正器应用、监听、颜色微调工具
   ============================================ */

const AmbienceTime = {
  TIME_CHECK_INTERVAL: 30000,
  _currentTOD: null,
  _timeCheckTimer: null,
  _onTimeChange: null,
  _manualOverride: null,  // 手动覆盖的时段: 'dawn'|'day'|'dusk'|'night'|null

  /* --- 基础检测 --- */
  /**
   * 获取当前时段
   * @param {string} [timezone] - IANA 时区字符串（如 'Asia/Shanghai'），不传则用浏览器本地时间
   */
  getTimeOfDay(timezone) {
    // 手动覆盖优先
    if (this._manualOverride) return this._manualOverride;

    let hours;
    if (timezone) {
      try {
        hours = parseInt(new Date().toLocaleString('en-US', { timeZone: timezone, hour: 'numeric', hour12: false }));
      } catch {
        hours = new Date().getHours();
      }
    } else {
      hours = new Date().getHours();
    }
    if (hours >= 5 && hours < 7) return 'dawn';
    if (hours >= 7 && hours < 17) return 'day';
    if (hours >= 17 && hours < 19) return 'dusk';
    return 'night';
  },

  get currentTOD() { return this._currentTOD || this.getTimeOfDay(); },
  set currentTOD(v) { this._currentTOD = v; },

  getTimeLabel() {
    const info = AmbienceData.timeOfDayInfo[this.currentTOD];
    return info ? `${info.icon} ${info.label}` : '';
  },

  getTimeInfo(tod) {
    return AmbienceData.timeOfDayInfo[tod || this.currentTOD];
  },

  /* --- 手动覆盖 --- */
  setManualOverride(tod) {
    this._manualOverride = tod;
    const newTOD = this.getTimeOfDay();
    this._currentTOD = newTOD;
    if (this._onTimeChange) this._onTimeChange(newTOD);
  },

  clearManualOverride() {
    this._manualOverride = null;
    const newTOD = this.getTimeOfDay();
    this._currentTOD = newTOD;
    if (this._onTimeChange) this._onTimeChange(newTOD);
  },

  get manualOverride() { return this._manualOverride; },

  /* --- 核心修正器：时段参数叠加到天气主题 --- */
  applyModifier(baseTheme, weatherType, tod) {
    const mod = AmbienceData.timeModifiers[tod];
    if (!mod || tod === 'day') return { ...baseTheme, _originalGradient: baseTheme.gradient };

    const m = { ...baseTheme, _originalGradient: baseTheme.gradient };

    // 天空渐变替换
    if (mod.skyReplace?.[weatherType]) m.gradient = mod.skyReplace[weatherType];

    // 导航栏增强
    if (mod.navbarExtraAlpha > 0)
      m.navbarTint = tintAlpha(baseTheme.navbarTint, mod.tintLayer || mod.gradientOverlay, mod.navbarExtraAlpha);

    // 粒子变体
    if (tod === 'night') {
      if (baseTheme.particleType === 'snow') m.particleType = 'snow_night';
      else if (baseTheme.particleType === 'rain') m.particleType = 'rain_night';
    }

    // 文字色微调
    if (mod.textWarmth !== 0) m.textColor = adjustTextColor(baseTheme.textColor, mod.textWarmth);

    return m;
  },

  getModifier(tod) {
    return AmbienceData.timeModifiers[tod] || AmbienceData.timeModifiers.day;
  },

  /* --- 时段变化监听 --- */
  startMonitor(onChange) {
    this._onTimeChange = onChange;
    if (this._timeCheckTimer) clearInterval(this._timeCheckTimer);

    this._timeCheckTimer = setInterval(() => {
      const newTOD = this.getTimeOfDay();
      if (newTOD !== this._currentTOD && this._onTimeChange) {
        this._currentTOD = newTOD;
        this._onTimeChange(newTOD);
      }
    }, this.TIME_CHECK_INTERVAL);
  },

  stopMonitor() {
    if (this._timeCheckTimer) { clearInterval(this._timeCheckTimer); this._timeCheckTimer = null; }
  }
};

/* ---- 独立工具函数（不依赖实例） ---- */

/** rgba 颜色叠加 alpha 增量 */
function tintAlpha(baseColor, tintColor, extraAlpha) {
  if (!tintColor) return baseColor;
  const match = baseColor.match(/[\d.]+/g);
  if (match && match.length >= 4) {
    const a = Math.min(1, parseFloat(match[3]) + extraAlpha).toFixed(2);
    return baseColor.replace(/,[\s]*[\d.]+\)/, `,${a})`);
  }
  return baseColor;
}

/** 微调 hex 文字色亮度 */
function adjustTextColor(hexColor, warmth) {
  if (!hexColor?.startsWith('#')) return hexColor;
  try {
    let [r, g, b] = [parseInt(hexColor.slice(1,3),16), parseInt(hexColor.slice(3,5),16), parseInt(hexColor.slice(5,7),16)];
    if (warmth > 0) { r = Math.min(255,r+warmth); g = Math.min(255,g+Math.floor(warmth*0.7)); }
    else { const b2=Math.abs(warmth); r=Math.min(255,r+b2); g=Math.min(255,g+b2); b=Math.min(255,b+b2); }
    return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
  } catch { return hexColor; }
}

/* ============================================
   文字对比度自适应系统
   根据背景渐变亮度自动选择浅/深色文字
   确保任何天气×时段组合下文字都可读
   ============================================ */

/**
 * 从 CSS 渐变字符串中提取所有颜色 stop 值（hex 或 rgba）
 * @param {string} gradientStr - 如 'linear-gradient(..., #fff ..., #000 ...)'
 * @returns {string[]} 颜色值数组
 */
function _extractGradientColors(gradientStr) {
  if (!gradientStr) return ['#808080'];
  // 匹配 #xxx, #xxxxxx, rgba(...), rgb(...)
  const matches = gradientStr.match(/(?:#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))/g);
  return matches && matches.length > 0 ? matches : ['#808080'];
}

/**
 * 将任意 CSS 颜色转为 RGB 数组 [r,g,b] (0-255)
 */
function _colorToRGB(color) {
  if (!color) return [128, 128, 128];
  // hex #RRGGBB
  const hex6 = color.match(/^#([0-9a-fA-F]{6})$/);
  if (hex6) {
    const h = hex6[1];
    return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
  }
  // hex #RGB
  const hex3 = color.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
  if (hex3) {
    const [r,g,b] = hex3.slice(1);
    return [parseInt(r+r,16), parseInt(g+g,16), parseInt(b+b,16)];
  }
  // rgba?()
  const rgb = color.match(/rgba?\(([^)]+)\)/);
  if (rgb) {
    const parts = rgb[1].split(',').map(s => parseFloat(s.trim()));
    if (parts.length >= 3) return [parts[0], parts[1], parts[2]];
  }
  return [128, 128, 128];
}

/**
 * 计算相对亮度 (WCAG 2.x)
 * @param {number[]} rgb - [r,g,b]
 * @returns {number} 0~1
 */
function _relativeLuminance(rgb) {
  const srgb = rgb.map(c => c / 255);
  const lin = srgb.map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/**
 * 计算渐变背景的平均感知亮度，返回完整对比度调色板
 *
 * @param {string} gradient - CSS gradient 字符串
 * @returns {{ isDark: boolean, luminance: number,
 *            textPrimary: string, textSecondary: string, textMuted: string,
 *            cardBg: string, cardBorder: string }}
 */
AmbienceTime.resolveContrast = function(gradient) {
  const colors = _extractGradientColors(gradient);
  // 取所有颜色的平均亮度
  let totalLum = 0;
  for (const c of colors) totalLum += _relativeLuminance(_colorToRGB(c));
  const avgLum = totalLum / Math.max(colors.length, 1);

  // 临界值 0.42 — 黄昏/黎明的暖橙渐变虽然亮度中等，但低对比度区域多
  // 提高阈值确保这类场景切换到浅色文字方案
  const isDark = avgLum < 0.42;

  return {
    isDark: !!isDark,
    luminance: avgLum,
    // 暗背景 → 浅色文字；亮背景 → 深色文字
    textPrimary: isDark ? '#F0F0F8' : '#1E2230',
    textSecondary: isDark ? '#B8BCC8' : '#555B70',
    textMuted: isDark ? '#787C8C' : '#888CA0',
    cardBg: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.65)',
    cardBorder: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)'
  };
};
