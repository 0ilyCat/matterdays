/* ============================================
   MatterDays - Calendar View
   月历网格、日程温度色点、日程卡片
   ============================================ */

const Calendar = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),
  selectedDate: null,

  /**
   * 初始化日历
   */
  init() {
    this.selectedDate = Utils.formatDate(new Date());
    this.render();
  },

  /**
   * 刷新日历
   */
  refresh() {
    this.render();
  },

  /**
   * 渲染日历
   */
  render() {
    this._renderTitle();
    this._renderGrid();
    this._renderDayDetail();
  },

  /**
   * 渲染月份标题
   */
  _renderTitle() {
    const title = document.getElementById('calendar-title');
    if (title) {
      title.textContent = `${this.currentYear}年${this.currentMonth + 1}月`;
    }
  },

  /**
   * 渲染月历网格
   */
  _renderGrid() {
    const grid = document.getElementById('calendar-grid');
    if (!grid) return;

    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    let html = '<div class="calendar-weekdays">';
    weekdays.forEach(d => {
      html += `<div class="calendar-weekday">${d}</div>`;
    });
    html += '</div><div class="calendar-days">';

    const daysInMonth = Utils.getDaysInMonth(this.currentYear, this.currentMonth);
    const firstDay = Utils.getFirstDayOfMonth(this.currentYear, this.currentMonth);
    const today = Utils.formatDate(new Date());
    const monthSchedules = ScheduleManager.getMonthSchedules(this.currentYear, this.currentMonth);

    // 上月填充
    const prevMonthDays = Utils.getDaysInMonth(
      this.currentMonth === 0 ? this.currentYear - 1 : this.currentYear,
      this.currentMonth === 0 ? 11 : this.currentMonth - 1
    );
    for (let i = firstDay - 1; i >= 0; i--) {
      const day = prevMonthDays - i;
      const prevMonth = this.currentMonth === 0 ? 11 : this.currentMonth - 1;
      const prevYear = this.currentMonth === 0 ? this.currentYear - 1 : this.currentYear;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      html += `<div class="calendar-day other-month" onclick="Calendar.goToDate('${dateStr}')" style="cursor:pointer">${day}</div>`;
    }

    // 当月日期
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${this.currentYear}-${String(this.currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const daySchedules = monthSchedules.filter(s => Utils.formatDate(s.datetime) === dateStr);
      const isToday = dateStr === today;
      const isSelected = dateStr === this.selectedDate;

      let classes = 'calendar-day';
      if (isToday) classes += ' today';
      if (isSelected) classes += ' selected';

      let scheduleGrid = '';
      if (daySchedules.length > 0) {
        const count = daySchedules.length;
        // 根据日程数量动态计算网格大小
        let gridSize, maxDisplay;
        if (count === 1) {
          gridSize = 1; maxDisplay = 1;
        } else if (count <= 4) {
          gridSize = 2; maxDisplay = 4;
        } else if (count <= 9) {
          gridSize = 3; maxDisplay = 9;
        } else {
          gridSize = 3; maxDisplay = 9;
        }

        const extraCount = count - 9;
        const displayCount = Math.min(count, maxDisplay);

        // 根据网格大小调整间距
        const gap = gridSize === 1 ? '0' : (gridSize === 2 ? '2px' : '1px');

        scheduleGrid = `<div class="schedule-grid" style="grid-template-columns: repeat(${gridSize}, 1fr); grid-template-rows: repeat(${gridSize}, 1fr); gap: ${gap};">`;

        for (let i = 0; i < maxDisplay; i++) {
          if (i < displayCount) {
            const s = daySchedules[i];
            const icon = s.icon || Utils.getScheduleIcon(s.type, s.priority);
            // 只有未完成的日程显示图标
            const displayIcon = s.completed ? '✓' : icon;
            const cellClass = s.completed ? 'schedule-cell completed' : 'schedule-cell';
            scheduleGrid += `<span class="${cellClass}" data-id="${s.id}" title="${s.title}">${displayIcon}</span>`;
          } else {
            scheduleGrid += '<span class="schedule-cell empty"></span>';
          }
        }

        // 如果超过9个，显示 +N
        if (extraCount > 0) {
          scheduleGrid += `<span class="schedule-cell extra" title="还有${extraCount}个日程">+${extraCount}</span>`;
        }

        scheduleGrid += '</div>';
      }

      // 日期文字覆盖在最上层，带半透明背景
      const dayLabel = `<span class="day-label">${day}</span>`;

      html += `<div class="${classes}" onclick="Calendar.selectDate('${dateStr}')" title="${daySchedules.length ? daySchedules.length + '个日程' : ''}">${scheduleGrid}${dayLabel}</div>`;
    }

    // 下月填充
    const totalCells = firstDay + daysInMonth;
    const remaining = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 1; i <= remaining; i++) {
      const nextMonth = this.currentMonth === 11 ? 0 : this.currentMonth + 1;
      const nextYear = this.currentMonth === 11 ? this.currentYear + 1 : this.currentYear;
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      html += `<div class="calendar-day other-month" onclick="Calendar.goToDate('${dateStr}')" style="cursor:pointer">${i}</div>`;
    }

    html += '</div>';
    grid.innerHTML = html;
  },

  /**
   * 选择日期
   */
  selectDate(dateStr) {
    this.selectedDate = dateStr;
    this._renderGrid();
    this._renderDayDetail();
  },

  /**
   * 渲染日期详情面板
   */
  _renderDayDetail() {
    const header = document.getElementById('day-detail-header');
    const list = document.getElementById('day-detail-list');
    if (!header || !list) return;

    if (!this.selectedDate) {
      header.textContent = '请选择日期';
      list.innerHTML = '';
      return;
    }

    // 格式化日期显示
    const d = new Date(this.selectedDate + 'T00:00:00');
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    header.textContent = `${this.selectedDate} ${weekdays[d.getDay()]}`;

    const daySchedules = ScheduleManager.getByDate(this.selectedDate);

    if (daySchedules.length === 0) {
      list.innerHTML = `
        <div class="empty-state" style="padding:24px">
          <span class="empty-icon" style="font-size:32px">&#128197;</span>
          <p>这一天还没有日程安排</p>
        </div>
      `;
      return;
    }

    // 按时间排序
    daySchedules.sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

    list.innerHTML = daySchedules.map(s => {
      const isOverdue = new Date(s.datetime) < new Date();
      const icon = s.icon || Utils.getScheduleIcon(s.type, s.priority);
      const tempColor = Utils.getTempColor(s.temperature);

      return `
        <div class="schedule-card priority-${s.priority} ${s.completed ? 'completed' : ''}">
          <div class="schedule-card-header">
            <span class="schedule-card-icon">${icon}</span>
            <span class="schedule-card-title">${this._escapeHtml(s.title)}</span>
            ${s.completed ? '<span style="color:var(--temp-relaxed);font-size:12px">✅ 已完成</span>' : ''}
          </div>
          <div class="schedule-card-time">
            ${isOverdue && !s.completed ? '<span style="color:var(--temp-urgent)">⚠️ </span>' : ''}
            ${Utils.formatDateTime(s.datetime)}
            <span style="margin-left:8px;color:${tempColor};font-size:12px">
              ${Utils.getCountdown(s.datetime)}
            </span>
          </div>
          ${s.source ? `<div class="schedule-card-source">📍 ${this._escapeHtml(s.source)}</div>` : ''}
          <div class="schedule-card-actions">
            ${!s.completed
              ? `<button class="btn-sm btn-complete" onclick="Calendar.completeSchedule('${s.id}')">✅ 完成</button>`
              : `<button class="btn-sm btn-complete" onclick="Calendar.uncompleteSchedule('${s.id}')">↩️ 撤销</button>`
            }
            <button class="btn-sm btn-delete" onclick="Calendar.deleteSchedule('${s.id}')">🗑️ 删除</button>
          </div>
        </div>
      `;
    }).join('');
  },

  /**
   * 完成日程
   */
  completeSchedule(id) {
    ScheduleManager.complete(id);
    Reminder.showToast('✅ 日程已完成', 'success');
    this.refresh();
    if (typeof Dashboard !== 'undefined') Dashboard.refresh();
  },

  /**
   * 取消完成
   */
  uncompleteSchedule(id) {
    ScheduleManager.uncomplete(id);
    Reminder.showToast('↩️ 已撤销完成', 'info');
    this.refresh();
    if (typeof Dashboard !== 'undefined') Dashboard.refresh();
  },

  /**
   * 删除日程
   */
  deleteSchedule(id) {
    ScheduleManager.remove(id);
    Reminder.showToast('🗑️ 日程已删除', 'info');
    this.refresh();
    if (typeof Dashboard !== 'undefined') Dashboard.refresh();
  },

  /**
   * 上个月
   */
  prevMonth() {
    this.currentMonth--;
    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    }
    this.render();
  },

  /**
   * 下个月
   */
  nextMonth() {
    this.currentMonth++;
    if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }
    this.render();
  },

  /**
   * 回到今天
   */
  goToday() {
    const now = new Date();
    this.currentYear = now.getFullYear();
    this.currentMonth = now.getMonth();
    this.selectedDate = Utils.formatDate(now);
    this.render();
  },

  /**
   * 跳转到指定日期
   */
  goToDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    this.currentYear = d.getFullYear();
    this.currentMonth = d.getMonth();
    this.selectedDate = dateStr;
    this.render();
  },

  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
