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
  }
};
