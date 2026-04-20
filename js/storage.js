/* ============================================
   MatterDays - Storage
   localStorage 持久化封装
   ============================================ */

const Storage = {
  KEYS: {
    SCHEDULES: 'matterdays_schedules',
    SETTINGS: 'matterdays_settings',
    FILTER: 'matterdays_filter',
    LLM_SETTINGS: 'matterdays_llm_settings',
    WEATHER_LOCATION: 'matterdays_weather_location'
  },

  /**
   * 读取日程列表
   */
  getSchedules() {
    try {
      const data = localStorage.getItem(this.KEYS.SCHEDULES);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Storage.getSchedules error:', e);
      return [];
    }
  },

  /**
   * 保存日程列表
   */
  saveSchedules(schedules) {
    try {
      localStorage.setItem(this.KEYS.SCHEDULES, JSON.stringify(schedules));
      return true;
    } catch (e) {
      console.error('Storage.saveSchedules error:', e);
      return false;
    }
  },

  /**
   * 添加单条日程
   */
  addSchedule(schedule) {
    const schedules = this.getSchedules();
    schedules.push(schedule);
    return this.saveSchedules(schedules);
  },

  /**
   * 更新单条日程
   */
  updateSchedule(id, updates) {
    const schedules = this.getSchedules();
    const index = schedules.findIndex(s => s.id === id);
    if (index === -1) return false;
    schedules[index] = { ...schedules[index], ...updates };
    return this.saveSchedules(schedules);
  },

  /**
   * 删除单条日程
   */
  deleteSchedule(id) {
    const schedules = this.getSchedules();
    const filtered = schedules.filter(s => s.id !== id);
    return this.saveSchedules(filtered);
  },

  /**
   * 批量添加日程
   */
  batchAddSchedules(newSchedules) {
    const schedules = this.getSchedules();
    const existingIds = new Set(schedules.map(s => s.title + s.datetime));
    let added = 0;
    for (const s of newSchedules) {
      const key = s.title + s.datetime;
      if (!existingIds.has(key)) {
        schedules.push(s);
        existingIds.add(key);
        added++;
      }
    }
    this.saveSchedules(schedules);
    return added;
  },

  /**
   * 清空所有日程
   */
  clearSchedules() {
    localStorage.removeItem(this.KEYS.SCHEDULES);
  },

  /**
   * 读取设置
   */
  getSettings() {
    try {
      const data = localStorage.getItem(this.KEYS.SETTINGS);
      return data ? JSON.parse(data) : { autoMode: false };
    } catch (e) {
      return { autoMode: false };
    }
  },

  /**
   * 保存设置
   */
  saveSettings(settings) {
    try {
      localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.error('Storage.saveSettings error:', e);
    }
  },

  /**
   * 读取过滤设置
   */
  getFilter() {
    try {
      const data = localStorage.getItem(this.KEYS.FILTER);
      return data ? JSON.parse(data) : {
        minPriority: 'low',
        keywords: ''
      };
    } catch (e) {
      return { minPriority: 'low', keywords: '' };
    }
  },

  /**
   * 保存过滤设置
   */
  saveFilter(filter) {
    try {
      localStorage.setItem(this.KEYS.FILTER, JSON.stringify(filter));
    } catch (e) {
      console.error('Storage.saveFilter error:', e);
    }
  },

  /**
   * 导出数据为JSON
   */
  exportData() {
    return JSON.stringify({
      schedules: this.getSchedules(),
      settings: this.getSettings(),
      filter: this.getFilter(),
      exportedAt: new Date().toISOString()
    }, null, 2);
  }
};
