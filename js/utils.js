/* ============================================
   MatterDays - Utils
   工具函数：UUID生成、日期格式化、相对时间、DOM操作
   ============================================ */

const Utils = {
  /**
   * 生成UUID
   */
  generateId() {
    return 'xxxx-xxxx-xxxx'.replace(/x/g, () =>
      Math.floor(Math.random() * 16).toString(16)
    );
  },

  /**
   * 格式化日期为 YYYY-MM-DD
   */
  formatDate(date) {
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  /**
   * 格式化日期为 YYYY-MM-DD HH:mm:ss
   */
  formatDateTime(date) {
    const d = new Date(date);
    const dateStr = this.formatDate(d);
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const s = String(d.getSeconds()).padStart(2, '0');
    return `${dateStr} ${h}:${min}:${s}`;
  },

  /**
   * 格式化时间为 HH:mm
   */
  formatTime(date) {
    const d = new Date(date);
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${h}:${min}`;
  },

  /**
   * 计算相对时间描述
   */
  getRelativeTime(date) {
    const now = new Date();
    const target = new Date(date);
    const diff = target - now;

    if (diff < 0) {
      const absDiff = Math.abs(diff);
      if (absDiff < 60000) return '刚刚过期';
      if (absDiff < 3600000) return `${Math.floor(absDiff / 60000)}分钟前过期`;
      if (absDiff < 86400000) return `${Math.floor(absDiff / 3600000)}小时前过期`;
      return `${Math.floor(absDiff / 86400000)}天前过期`;
    }

    if (diff < 60000) return '不到1分钟';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟后`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时后`;
    if (diff < 172800000) return '明天';
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天后`;
    if (diff < 2592000000) return `${Math.floor(diff / 604800000)}周后`;
    return `${Math.floor(diff / 2592000000)}个月后`;
  },

  /**
   * 计算倒计时文本
   */
  getCountdown(date) {
    const now = new Date();
    const target = new Date(date);
    const diff = target - now;

    if (diff <= 0) return '已过期';

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);

    if (days > 0) return `${days}天${hours}时`;
    if (hours > 0) return `${hours}时${minutes}分`;
    return `${minutes}分钟`;
  },

  /**
   * 获取时段问候语
   */
  getGreeting() {
    const hour = new Date().getHours();
    if (hour < 6) return '夜深了';
    if (hour < 9) return '早上好';
    if (hour < 12) return '上午好';
    if (hour < 14) return '中午好';
    if (hour < 18) return '下午好';
    if (hour < 22) return '晚上好';
    return '夜深了';
  },

  /**
   * 获取今天的日期字符串（中文格式）
   */
  getTodayCN() {
    const now = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const weekday = weekdays[now.getDay()];
    return `${now.getFullYear()}年${month}月${day}日 ${weekday}`;
  },

  /**
   * 获取温度颜色
   */
  getTempColor(temperature) {
    if (temperature >= 80) return '#FF4757';
    if (temperature >= 60) return '#FF6348';
    if (temperature >= 40) return '#FECA57';
    if (temperature >= 20) return '#54A0FF';
    return '#2ED573';
  },

  /**
   * 获取优先级文本
   */
  getPriorityText(priority) {
    const map = { high: '高优先', medium: '中等', low: '低优先' };
    return map[priority] || priority;
  },

  /**
   * 获取类型文本
   */
  getTypeText(type) {
    const map = {
      deadline: '截止日期',
      interview: '面试',
      meeting: '会议',
      reminder: '提醒',
      other: '其他'
    };
    return map[type] || type;
  },

  /**
   * 防抖
   */
  debounce(fn, delay = 300) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  },

  /**
   * 延迟Promise
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * 月份天数
   */
  getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  },

  /**
   * 月份第一天是周几（0=周日）
   */
  getFirstDayOfMonth(year, month) {
    return new Date(year, month, 1).getDay();
  },

  /**
   * 根据事件类型获取日程图标
   */
  getScheduleIcon(type, priority, customIcon) {
    // 如果有自定义图标，优先使用
    if (customIcon) return customIcon;

    // 根据类型匹配图标
    const iconMap = {
      deadline: ['⏰', '📌', '⚡', '🚨'],
      interview: ['💼', '🎯', '📋', '🤝'],
      meeting: ['📅', '🏢', '💬', '📊'],
      exam: ['📝', '✍️', '📚', '🎓'],
      reminder: ['🔔', '💡', '📌', '⭐'],
      other: ['📌', '💫', '🔹', '○']
    };

    // 方形彩色图标（按优先级：红、橙、黄、绿、蓝、紫）
    const colorIconMap = {
      deadline: ['🟥', '🟧', '🟨', '🟩'],
      interview: ['🟪', '🟦', '🟩', '🟨'],
      meeting: ['🟦', '🟪', '🟩', '🟧'],
      exam: ['🟥', '🟧', '🟨', '🟩'],
      reminder: ['🟨', '🟩', '🟦', '🟪'],
      other: ['🟩', '🟦', '🟪', '🟧']
    };

    // 根据优先级选择图标索引
    const priIndex = { high: 0, medium: 1, low: 2 };

    // 可以通过设置 USE_COLOR_ICONS 全局变量切换到彩色图标模式
    if (window.USE_COLOR_ICONS) {
      const icons = colorIconMap[type] || colorIconMap.other;
      return icons[priIndex[priority] || 1] || icons[0];
    }

    // 默认使用 emoji 图标
    const icons = iconMap[type] || iconMap.other;
    return icons[priIndex[priority] || 1] || icons[0];
  },

  /**
   * 根据事件类型和优先级获取日程颜色
   */
  getScheduleColor(type, priority, temperature) {
    // 如果有自定义颜色，优先使用
    // 基于温度的颜色（最高优先级）
    if (temperature >= 80) return '#FF4757';
    if (temperature >= 60) return '#FF6348';
    if (temperature >= 40) return '#FECA57';
    if (temperature >= 20) return '#54A0FF';
    if (temperature > 0) return '#2ED573';

    // 基于类型+优先级的默认颜色
    const colorMap = {
      deadline: { high: '#FF4757', medium: '#FF6348', low: '#FECA57' },
      interview: { high: '#9B59B6', medium: '#A55EEA', low: '#D4A5FF' },
      meeting: { high: '#3498DB', medium: '#5DADE2', low: '#85C1E9' },
      exam: { high: '#E74C3C', medium: '#E67E22', low: '#F39C12' },
      reminder: { high: '#1ABC9C', medium: '#2ECC71', low: '#58D68D' },
      other: { high: '#FF4757', medium: '#54A0FF', low: '#95A5A6' }
    };

    const typeColors = colorMap[type] || colorMap.other;
    return typeColors[priority] || typeColors.medium;
  },

  /**
   * 获取图标对应的背景色（浅色版本）
   */
  getIconBgColor(color) {
    // 将 HEX 颜色转为 RGBA 半透明版本
    const hex = color.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    return `rgba(${r}, ${g}, ${b}, 0.15)`;
  },

  /* ========================================
     联系人模块工具函数
     ======================================== */

  /**
   * 灵活日期解析 - 兼容多种 AI 生成的日期格式
   * 支持: YYYY-MM-DD, MM/DD, 中文 x月x日, ISO 字符串等
   * @param {string} value - 可能是日期的字符串值
   * @returns {Date|null} 解析后的 Date 对象，无法解析返回 null
   */
  parseFlexibleDate(value) {
    if (!value || typeof value !== 'string') return null;
    const s = value.trim();
    const now = new Date();

    // 格式1: YYYY-MM-DD 或 YYYY-MM-DDTHH:mm:ss
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
      const d = new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
      return isNaN(d.getTime()) ? null : d;
    }

    // 格式2: YYYY/MM/DD 或 MM/DD/YY
    m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/) || s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      const y = m[1].length === 4 ? parseInt(m[1]) : parseInt(m[3]);
      const mo = m[1].length === 4 ? parseInt(m[2]) : parseInt(m[1]);
      const day = m[1].length === 4 ? parseInt(m[3]) : parseInt(m[2]);
      const d = new Date(y, mo - 1, day);
      return isNaN(d.getTime()) ? null : d;
    }

    // 格式3: 中文 x月x日 (如 "6月15日"、"六月十五")
    m = s.match(/(\d{1,2}|[一二三四五六七八九十]{1,3})月(\d{1,2}|[一二三四五六七八九十]{1,3})[日号]?/);
    if (m) {
      const month = this._cnNumToInt(m[1]);
      const day = this._cnNumToInt(m[2]);
      if (month && day) {
        // 默认当年；如果已过则明年
        let year = now.getFullYear();
        let d = new Date(year, month - 1, day);
        if (d < now) d.setFullYear(year + 1);
        return d;
      }
    }

    // 格式4: 尝试直接用 Date 构造函数
    const tryDate = new Date(s);
    if (!isNaN(tryDate.getTime()) && s.length > 5) {
      // 排除纯数字或过短字符串被错误解析的情况
      return tryDate;
    }

    return null;
  },

  /**
   * 中文数字转阿拉伯数字
   */
  _cnNumToInt(str) {
    if (!str) return null;
    // 先尝试纯数字
    if (/^\d+$/.test(str)) return parseInt(str);
    const cnMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
      '十一': 11, '十二': 12, '十三': 13, '十四': 14, '十五': 15, '十六': 16, '十七': 17, '十八': 18,
      '十九': 19, '二十': 20, '廿': 20, '卅': 30, '初一': 1, '初二': 2, '初三': 3, '初十': 10 };
    if (cnMap[str] !== undefined) return cnMap[str];
    return null;
  },

  /**
   * 属性键分类 - 根据 key 名称推断属性类型
   * 用于 UI 分组展示和引擎识别
   * @param {string} key - 属性名
   * @returns {Object} { type, label, color, icon }
   */
  classifyAttrKey(key) {
    if (!key) return { type: 'GENERIC', label: '📌 其他', color: '#90A4AE', icon: '📌' };

    const k = key.toLowerCase();

    // 🎂 生日类
    if (/birthday|出生|生辰|诞/.test(k))
      return { type: 'BIRTHDAY', label: '🎂 生日', color: '#FF6B9D', icon: '🎂' };

    // 💕 关系起始类（用于计算纪念日天数）
    if (/认识|在一起|交往|恋爱|开始|startDate|开始恋|确立|表白|第一次见|初遇|相遇/.test(k))
      return { type: 'RELATION_START', label: '💕 关系起始', color: '#E8A0BF', icon: '💕' };

    // 📅 纪念日类
    if (/纪念|约会|订婚|结婚|周年|婚礼|领证|求婚|蜜月|anniversary/.test(k))
      return { type: 'ANNIVERSARY', label: '📅 纪念日', color: '#C44569', icon: '📅' };

    // 💝 偏好喜好类
    if (/喜欢|爱好|偏爱|favorite|love|兴趣|擅长|拿手|常吃|常用|爱看/.test(k))
      return { type: 'PREFERENCE', label: '💝 偏好喜好', color: '#7BD38F', icon: '💝' };

    // ℹ️ 基本信息类
    if (/职业|公司|学校|地址|电话|手机|邮箱|微信|qq|性别|年龄|星座|生肖|血型|身高|体重|家乡|籍贯|学历|专业/.test(k))
      return { type: 'INFO', label: '📋 基本信息', color: '#64B5F6', icon: '📋' };

    // ⚠️ 重要提醒/备注类
    if (/过敏|注意|重要|备注|note|提醒|禁忌|不要|不能|害怕|恐惧|讨厌|恨/.test(k))
      return { type: 'NOTE', label: '📝 备注笔记', color: '#FFB74D', icon: '📝' };

    // 🔢 数字/计数类（可能隐含日期含义）
    if (/第.*天|天数|次数|编号|届/.test(k))
      return { type: 'COUNTER', label: '🔢 计数', color: '#BA68C8', icon: '🔢' };

    // 兜底：检查值是否为日期格式（在调用处处理）
    return { type: 'GENERIC', label: '📌 其他', color: '#90A4AE', icon: '📌' };
  },

  /**
   * HTML 转义（复用以供 contacts.js 使用）
   */
  escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
