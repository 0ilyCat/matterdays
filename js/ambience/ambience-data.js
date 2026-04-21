/* ============================================
   Ambience Data - 纯数据定义
   WMO映射、天气主题、时段修正器、时段信息
   零逻辑，零依赖，可被任意模块引用
   ============================================ */

const AmbienceData = {

  /* WMO Code → 内部类型 */
  wmoMap: {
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

  /* 背景图片映射：weatherType × timeOfDay → Unsplash URL
   * 使用精选的 Unsplash 照片，按天气+时段组合
   * 格式化：?w=1920&h=1080&fit=crop&auto=format&q=80
   */
  bgImages: {
    // 白天
    'clear.day':           'https://images.unsplash.com/photo-1729398685767-40e4b27a9e4a?w=1920&h=1080&fit=crop&auto=format&q=80',
    'mainly_clear.day':    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1920&h=1080&fit=crop&auto=format&q=80',
    'partly_cloudy.day':   'https://images.unsplash.com/photo-1534088568595-a066f410bcda?w=1920&h=1080&fit=crop&auto=format&q=80',
    'overcast.day':        'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=1920&h=1080&fit=crop&auto=format&q=80',
    'foggy.day':           'https://images.unsplash.com/photo-1485236715568-ddc5ee6ca227?w=1920&h=1080&fit=crop&auto=format&q=80',
    'rain.day':            'https://images.unsplash.com/photo-1515266591878-f93e32bc5937?w=1920&h=1080&fit=crop&auto=format&q=80',
    'rain_heavy.day':      'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=1920&h=1080&fit=crop&auto=format&q=80',
    'snow.day':            'https://images.unsplash.com/photo-1491002052546-bf38f186af56?w=1920&h=1080&fit=crop&auto=format&q=80',
    'snow_heavy.day':      'https://images.unsplash.com/photo-1520769945061-0a448c463865?w=1920&h=1080&fit=crop&auto=format&q=80',
    'thunderstorm.day':    'https://images.unsplash.com/photo-1605722616402-775e2efa4e99?w=1920&h=1080&fit=crop&auto=format&q=80',
    // 黄昏
    'clear.dusk':          'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1920&h=1080&fit=crop&auto=format&q=80',
    'mainly_clear.dusk':   'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1920&h=1080&fit=crop&auto=format&q=80',
    'partly_cloudy.dusk':  'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&h=1080&fit=crop&auto=format&q=80',
    'overcast.dusk':       'https://images.unsplash.com/photo-1513001900722-370f803f498d?w=1920&h=1080&fit=crop&auto=format&q=80',
    'rain.dusk':           'https://images.unsplash.com/photo-1551030173-122aabc4489c?w=1920&h=1080&fit=crop&auto=format&q=80',
    'snow.dusk':           'https://images.unsplash.com/photo-1478064374018-dee4fd4da4be?w=1920&h=1080&fit=crop&auto=format&q=80',
    // 黎明
    'clear.dawn':          'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1920&h=1080&fit=crop&auto=format&q=80',
    'mainly_clear.dawn':   'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&h=1080&fit=crop&auto=format&q=80',
    'partly_cloudy.dawn':  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&h=1080&fit=crop&auto=format&q=80',
    // 夜间
    'clear.night':         'https://images.unsplash.com/photo-1475274047050-1d0c55b0033b?w=1920&h=1080&fit=crop&auto=format&q=80',
    'mainly_clear.night':  'https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?w=1920&h=1080&fit=crop&auto=format&q=80',
    'partly_cloudy.night': 'https://images.unsplash.com/photo-1507400492013-162706c8c05e?w=1920&h=1080&fit=crop&auto=format&q=80',
    'overcast.night':      'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1920&h=1080&fit=crop&auto=format&q=80',
    'rain.night':          'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?w=1920&h=1080&fit=crop&auto=format&q=80',
    'rain_heavy.night':    'https://images.unsplash.com/photo-1534274988757-a28bf1a57c17?w=1920&h=1080&fit=crop&auto=format&q=80',
    'snow.night':          'https://images.unsplash.com/photo-1477601263568-180e2c6d046e?w=1920&h=1080&fit=crop&auto=format&q=80',
    'snow_heavy.night':    'https://images.unsplash.com/photo-1486006920555-c77dcf18193c?w=1920&h=1080&fit=crop&auto=format&q=80',
    'thunderstorm.night':  'https://images.unsplash.com/photo-1605722616402-775e2efa4e99?w=1920&h=1080&fit=crop&auto=format&q=80',
  },

  /** 获取背景图片 URL（支持精确匹配和降级匹配） */
  getBgImage(weatherType, tod) {
    // 精确匹配
    if (this.bgImages[`${weatherType}.${tod}`]) {
      return this.bgImages[`${weatherType}.${tod}`];
    }
    // 降级：只按时段
    const todImages = {
      day: 'https://images.unsplash.com/photo-1729398685767-40e4b27a9e4a?w=1920&h=1080&fit=crop&auto=format&q=80',
      dusk: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=1920&h=1080&fit=crop&auto=format&q=80',
      dawn: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=1920&h=1080&fit=crop&auto=format&q=80',
      night: 'https://images.unsplash.com/photo-1475274047050-1d0c55b0033b?w=1920&h=1080&fit=crop&auto=format&q=80'
    };
    return todImages[tod] || null;
  },

  /* 时段元信息 */
  timeOfDayInfo: {
    dawn:  { icon: '🌅', label: '黎明', hours: [5, 7] },
    day:   { icon: '☀️', label: '白天', hours: [7, 17] },
    dusk:  { icon: '🌇', label: '黄昏', hours: [17, 19] },
    night: { icon: '🌙', label: '夜间', hours: [19, 5] }
  },

  /* 时段修正器：每个时段的视觉参数 */
  timeModifiers: {
    dawn: {
      gradientOverlay: 'rgba(255, 180, 150, 0.20)',
      hueRotate: '-10deg', saturate: '0.85', brightness: '1.05', contrast: '0.95',
      tintLayer: 'rgba(255, 140, 100, 0.12)', navbarExtraAlpha: 0.08,
      particleOpacity: 0.7, textWarmth: 8, blobOpacity: 0.25,
      skyReplace: {
        clear:        'linear-gradient(135deg, #FFC3A0 0%, #FFAF7B 25%, #E8B4B8 55%, #D4A5A5 85%, #C9A6A6 100%)',
        mainly_clear: 'linear-gradient(135deg, #FFDDD2 0%, #FDE0C5 35%, #E8C4C4 65%, #DDBEBE 100%)',
        partly_cloudy:'linear-gradient(135deg, #C5B9BF 0%, #B8ADB5 40%, #D4B8B0 75%, #C0AFA8 100%)'
      }
    },
    day: {
      gradientOverlay: null, hueRotate: '0deg', saturate: '1.0',
      brightness: '1.0', contrast: '1.0', tintLayer: null,
      navbarExtraAlpha: 0, particleOpacity: 1.0, textWarmth: 0,
      blobOpacity: 0.4, skyReplace: null
    },
    dusk: {
      gradientOverlay: 'rgba(255, 120, 50, 0.18)',
      hueRotate: '15deg', saturate: '1.15', brightness: '0.95', contrast: '1.05',
      tintLayer: 'rgba(255, 100, 50, 0.10)', navbarExtraAlpha: 0.06,
      particleOpacity: 0.85, textWarmth: 12, blobOpacity: 0.3,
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
    night: {
      gradientOverlay: 'rgba(10, 15, 40, 0.40)',
      hueRotate: '220deg', saturate: '0.65', brightness: '0.65', contrast: '1.1',
      tintLayer: 'rgba(5, 10, 30, 0.35)', navbarExtraAlpha: 0.12,
      particleOpacity: 0.5, textWarmth: -10, blobOpacity: 0.10,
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

  /* 18种天气基础主题（无时段修正） */
  themes: {
    clear:           { icon: '☀️', label: '晴朗', gradient: 'linear-gradient(135deg, #FFE5B4 0%, #FFD93D 30%, #FFAB40 60%, #FF8F00 100%)', overlayColor: 'rgba(255, 200, 100, 0.08)', navbarTint: 'rgba(255, 180, 60, 0.15)', particleType: 'none', textColor: '#5D4037' },
    mainly_clear:     { icon: '🌤️', label: '大部晴朗', gradient: 'linear-gradient(135deg, #E8F4FD 0%, #B8D4E8 40%, #FFE0B2 70%, #FFCC80 100%)', overlayColor: 'rgba(200, 220, 240, 0.06)', navbarTint: 'rgba(180, 210, 235, 0.12)', particleType: 'cloud_few', textColor: '#37474F' },
    partly_cloudy:    { icon: '⛅', label: '多云', gradient: 'linear-gradient(135deg, #B0C4DE 0%, #CFD8DC 35%, #E0E0E0 65%, #B0BEC5 100%)', overlayColor: 'rgba(176, 196, 222, 0.10)', navbarTint: 'rgba(150, 180, 210, 0.15)', particleType: 'cloud', textColor: '#455A64' },
    overcast:         { icon: '☁️', label: '阴', gradient: 'linear-gradient(135deg, #90A4AE 0%, #78909C 35%, #607D8B 65%, #546E7A 100%)', overlayColor: 'rgba(96, 125, 139, 0.12)', navbarTint: 'rgba(100, 130, 150, 0.18)', particleType: 'cloud_dense', textColor: '#263238' },
    foggy:            { icon: '🌫️', label: '雾', gradient: 'linear-gradient(135deg, #D7CCC8 0%, #EFEBE9 30%, #D7CCC8 60%, #BCAAA4 100%)', overlayColor: 'rgba(215, 204, 200, 0.15)', navbarTint: 'rgba(190, 180, 175, 0.12)', particleType: 'fog', textColor: '#5D4037' },
    drizzle:          { icon: '🌦️', label: '毛毛雨', gradient: 'linear-gradient(135deg, #78909C 0%, #546E7A 40%, #455A64 75%, #37474F 100%)', overlayColor: 'rgba(84, 110, 122, 0.12)', navbarTint: 'rgba(70, 95, 110, 0.15)', particleType: 'rain_light', textColor: '#ECEFF1' },
    rain:             { icon: '🌧️', label: '小雨', gradient: 'linear-gradient(135deg, #546E7A 0%, #37474F 40%, #263238 75%, #1A1A1A 100%)', overlayColor: 'rgba(38, 50, 56, 0.15)', navbarTint: 'rgba(40, 55, 65, 0.18)', particleType: 'rain', textColor: '#ECEFF1' },
    rain_heavy:       { icon: '⛈️', label: '大雨', gradient: 'linear-gradient(135deg, #263238 0%, #1a1a2e 40%, #16213e 75%, #0f0f1a 100%)', overlayColor: 'rgba(15, 20, 35, 0.25)', navbarTint: 'rgba(20, 28, 46, 0.22)', particleType: 'rain_heavy', textColor: '#B0BEC5' },
    freezing_rain:     { icon: '🌧️❄️', label: '冻雨', gradient: 'linear-gradient(135deg, #607D8B 0%, #455A64 40%, #37474F 75%, #263238 100%)', overlayColor: 'rgba(54, 79, 98, 0.18)', navbarTint: 'rgba(50, 72, 90, 0.16)', particleType: 'freezing_rain', textColor: '#ECEFF1' },
    snow:             { icon: '🌨️', label: '小雪', gradient: 'linear-gradient(135deg, #E8F4F8 0%, #B3EFC 35%, #81D4FA 65%, #4FC3F7 100%)', overlayColor: 'rgba(179, 229, 252, 0.12)', navbarTint: 'rgba(129, 212, 250, 0.14)', particleType: 'snow', textColor: '#37474F' },
    snow_heavy:       { icon: '❄️', label: '大雪', gradient: 'linear-gradient(135deg, #F5F5F5 0%, #CFD8DC 35%, #B0BEC5 65%, #90A4AE 100%)', overlayColor: 'rgba(207, 216, 220, 0.18)', navbarTint: 'rgba(176, 196, 222, 0.16)', particleType: 'snow_heavy', textColor: '#37474F' },
    snow_grains:      { icon: '🌨️', label: '米雪', gradient: 'linear-gradient(135deg, #ECEFF1 0%, #CFD8DC 50%, #B0BEC5 100%)', overlayColor: 'rgba(207, 216, 220, 0.14)', navbarTint: 'rgba(176, 196, 222, 0.13)', particleType: 'snow_light', textColor: '#455A64' },
    showers:          { icon: '🌧️', label: '阵雨', gradient: 'linear-gradient(135deg, #546E7A 0%, #37474F 50%, #263238 100%)', overlayColor: 'rgba(38, 50, 56, 0.16)', navbarTint: 'rgba(40, 55, 65, 0.17)', particleType: 'rain', textColor: '#ECEFF1' },
    showers_heavy:    { icon: '⛈️', label: '强阵雨', gradient: 'linear-gradient(135deg, #263238 0%, #1a1a2e 50%, #0f0f1a 100%)', overlayColor: 'rgba(15, 20, 35, 0.28)', navbarTint: 'rgba(20, 28, 46, 0.24)', particleType: 'rain_heavy', textColor: '#B0BEC5' },
    snow_showers:      { icon: '🌨️', label: '阵雪', gradient: 'linear-gradient(135deg, #E8F4F8 0%, #B3EFC 50%, #81D4FA 100%)', overlayColor: 'rgba(179, 229, 252, 0.14)', navbarTint: 'rgba(129, 212, 250, 0.15)', particleType: 'snow', textColor: '#37474F' },
    snow_showers_heavy:{ icon: '❄️', label: '大阵雪', gradient: 'linear-gradient(135deg, #F5F5F5 0%, #CFD8DC 50%, #B0BEC5 100%)', overlayColor: 'rgba(207, 216, 220, 0.20)', navbarTint: 'rgba(176, 196, 222, 0.18)', particleType: 'snow_heavy', textColor: '#37474F' },
    thunderstorm:      { icon: '⛈️', label: '雷暴', gradient: 'linear-gradient(135deg, #1A1A2E 0%, #16213E 35%, #0F3460 65%, #1A1A2E 100%)', overlayColor: 'rgba(15, 25, 50, 0.30)', navbarTint: 'rgba(22, 33, 62, 0.25)', particleType: 'thunderstorm', textColor: '#E0E0E0', hasLightning: true },
    thunderstorm_hail: { icon: '⛈️🧊', label: '雷暴伴冰雹', gradient: 'linear-gradient(135deg, #1A1A2E 0%, #0D1117 35%, #161b22 65%, #0d1117 100%)', overlayColor: 'rgba(10, 15, 25, 0.35)', navbarTint: 'rgba(13, 17, 23, 0.28)', particleType: 'thunderstorm', textColor: '#B0BEC5', hasLightning: true }
  }
};
