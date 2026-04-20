/* ============================================
   MatterDays - Schedule Manager
   日程CRUD、温度计算、统计
   ============================================ */

const ScheduleManager = {
  /**
   * 计算日程温度值 (0-100)
   * 基于紧急程度、优先级、距离时间等因素
   */
  calculateTemperature(schedule) {
    let temp = 0;
    const now = new Date();
    const target = new Date(schedule.datetime);
    const diffHours = (target - now) / 3600000;

    // 时间紧迫度（越近越热）0-40分
    if (diffHours < 0) {
      temp += 40;
    } else if (diffHours < 6) {
      temp += 38;
    } else if (diffHours < 24) {
      temp += 32;
    } else if (diffHours < 48) {
      temp += 25;
    } else if (diffHours < 72) {
      temp += 18;
    } else if (diffHours < 168) {
      temp += 12;
    } else {
      temp += 5;
    }

    // 优先级 0-35分
    const priorityScores = { high: 35, medium: 22, low: 10 };
    temp += priorityScores[schedule.priority] || 15;

    // 事件类型权重 0-25分
    const typeScores = { deadline: 25, interview: 20, meeting: 15, reminder: 10, other: 8 };
    temp += typeScores[schedule.type] || 10;

    return Math.min(100, Math.max(0, Math.round(temp)));
  },

  /**
   * 创建新日程
   */
  create(data) {
    // 根据类型和优先级自动生成图标
    const icon = data.icon || Utils.getScheduleIcon(data.type, data.priority);

    const schedule = {
      id: Utils.generateId(),
      title: data.title || '未命名日程',
      datetime: data.datetime || new Date().toISOString(),
      priority: data.priority || 'medium',
      source: data.source || '手动创建',
      type: data.type || 'other',
      description: data.description || '',
      icon: icon,
      temperature: 0,
      createdAt: new Date().toISOString(),
      notified: false,
      completed: false
    };
    schedule.temperature = this.calculateTemperature(schedule);
    return schedule;
  },

  /**
   * 添加日程
   */
  add(data) {
    const schedule = this.create(data);
    Storage.addSchedule(schedule);
    return schedule;
  },

  /**
   * 完成日程
   */
  complete(id) {
    Storage.updateSchedule(id, { completed: true, completedAt: new Date().toISOString() });
  },

  /**
   * 取消完成
   */
  uncomplete(id) {
    Storage.updateSchedule(id, { completed: false, completedAt: null });
  },

  /**
   * 删除日程
   */
  remove(id) {
    Storage.deleteSchedule(id);
  },

  /**
   * 获取所有日程
   */
  getAll() {
    return Storage.getSchedules();
  },

  /**
   * 获取未完成的日程
   */
  getActive() {
    return this.getAll().filter(s => !s.completed);
  },

  /**
   * 获取指定日期的日程
   */
  getByDate(dateStr) {
    return this.getAll().filter(s => {
      return Utils.formatDate(s.datetime) === dateStr;
    });
  },

  /**
   * 获取本周日程
   */
  getWeekSchedules() {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - dayOfWeek);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    return this.getActive().filter(s => {
      const d = new Date(s.datetime);
      return d >= startOfWeek && d < endOfWeek;
    });
  },

  /**
   * 获取本月日程
   */
  getMonthSchedules(year, month) {
    return this.getAll().filter(s => {
      const d = new Date(s.datetime);
      return d.getFullYear() === year && d.getMonth() === month;
    });
  },

  /**
   * 获取紧急日程（24小时内未完成且未通知）
   */
  getUrgent(hours = 24) {
    const now = new Date();
    const threshold = new Date(now.getTime() + hours * 3600000);
    return this.getActive().filter(s => {
      const d = new Date(s.datetime);
      return d <= threshold && d >= now;
    }).sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
  },

  /**
   * 获取即将过期的日程
   */
  getOverdue() {
    const now = new Date();
    return this.getActive().filter(s => {
      return new Date(s.datetime) < now;
    });
  },

  /**
   * 统计数据
   */
  getStats() {
    const all = this.getAll();
    const now = new Date();
    const thisMonth = all.filter(s => {
      const d = new Date(s.datetime);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });

    return {
      total: thisMonth.length,
      completed: thisMonth.filter(s => s.completed).length,
      pending: thisMonth.filter(s => !s.completed).length,
      overdue: thisMonth.filter(s => !s.completed && new Date(s.datetime) < now).length
    };
  },

  /**
   * 获取本周温度分布
   */
  getWeekTemperatureDistribution() {
    const weekSchedules = this.getWeekSchedules();
    const distribution = { urgent: 0, important: 0, normal: 0, low: 0 };

    weekSchedules.forEach(s => {
      const t = s.temperature;
      if (t >= 80) distribution.urgent++;
      else if (t >= 60) distribution.important++;
      else if (t >= 40) distribution.normal++;
      else distribution.low++;
    });

    return distribution;
  },

  /**
   * 重新计算所有日程温度
   */
  recalcTemperatures() {
    const schedules = this.getAll();
    let changed = false;
    schedules.forEach(s => {
      const newTemp = this.calculateTemperature(s);
      if (newTemp !== s.temperature) {
        s.temperature = newTemp;
        changed = true;
      }
    });
    if (changed) {
      Storage.saveSchedules(schedules);
    }
    return changed;
  },

  /**
   * 清空所有
   */
  clearAll() {
    Storage.clearSchedules();
  }
};
