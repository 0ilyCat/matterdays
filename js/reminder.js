/* ============================================
   MatterDays - Reminder System
   提醒系统：浏览器通知、Toast、页面加载提醒
   ============================================ */

const Reminder = {
  snoozeUntil: null,
  reminderTimer: null,
  currentItems: [], // 当前弹窗中的日程项

  /**
   * 初始化提醒系统
   */
  init() {
    // 请求通知权限
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // 页面加载时检查提醒
    this.checkRemindersOnLoad();

    // 定时检查（每5分钟）
    this.reminderTimer = setInterval(() => {
      this.checkReminders();
    }, 5 * 60 * 1000);
  },

  /**
   * 页面加载时检查紧急日程
   */
  checkRemindersOnLoad() {
    const urgent = ScheduleManager.getUrgent(24);
    const overdue = ScheduleManager.getOverdue();

    if (overdue.length > 0 || urgent.length > 0) {
      const items = [...overdue.slice(0, 2), ...urgent.slice(0, 2)];

      // 延迟1秒显示，让页面先渲染
      setTimeout(() => {
        this.showReminderModal(items);
      }, 1200);

      // 同时发送浏览器通知
      if (urgent.length > 0 && 'Notification' in window && Notification.permission === 'granted') {
        this.sendBrowserNotification(
          `你有 ${urgent.length} 个紧急日程需要关注`,
          urgent[0].title
        );
      }
    }
  },

  /**
   * 定时检查提醒
   */
  checkReminders() {
    if (this.snoozeUntil && new Date() < new Date(this.snoozeUntil)) {
      return; // 稍后提醒模式中
    }

    const urgent = ScheduleManager.getUrgent(2); // 2小时内
    const unnotified = urgent.filter(s => !s.notified);

    unnotified.forEach(s => {
      // 标记已通知
      Storage.updateSchedule(s.id, { notified: true });

      // 浏览器通知
      this.sendBrowserNotification(
        `${Utils.getRelativeTime(s.datetime)}: ${s.title}`,
        s.source
      );

      // 页面Toast
      this.showToast(`⏰ ${s.title} - ${Utils.getCountdown(s.datetime)}`, 'urgent');
    });
  },

  /**
   * 发送浏览器通知
   */
  sendBrowserNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    try {
      new Notification(title, {
        body: body,
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">⏰</text></svg>',
        tag: 'matterdays-reminder',
        renotify: true
      });
    } catch (e) {
      console.warn('Notification failed:', e);
    }
  },

  /**
   * 显示提醒弹窗
   */
  showReminderModal(items) {
    const modal = document.getElementById('reminder-modal');
    const body = document.getElementById('reminder-modal-body');

    if (!modal || !body) return;

    // 保存当前日程项
    this.currentItems = items;

    body.innerHTML = items.map(item => {
      const isOverdue = new Date(item.datetime) < new Date();
      return `
        <div class="modal-schedule-item" style="border-left-color: ${isOverdue ? '#FF4757' : Utils.getTempColor(item.temperature)}">
          <div>
            <div class="modal-schedule-title">${this._escapeHtml(item.title)}</div>
            <div class="modal-schedule-time">
              ${isOverdue ? '⚠️ 已过期' : ''} ${Utils.formatDateTime(item.datetime)}
              &nbsp;·&nbsp; ${Utils.getCountdown(item.datetime)}
            </div>
          </div>
        </div>
      `;
    }).join('');

    modal.classList.remove('hidden');
  },

  /**
   * 关闭提醒弹窗
   */
  dismissModal() {
    const modal = document.getElementById('reminder-modal');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * 稍后提醒
   */
  snooze() {
    this.snoozeUntil = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30分钟后
    this.dismissModal();
    this.showToast('💡 30分钟后再次提醒你', 'info');
  },

  /**
   * 完成所有提醒的日程
   */
  complete() {
    if (this.currentItems.length === 0) {
      this.dismissModal();
      return;
    }
    this.currentItems.forEach(item => {
      ScheduleManager.toggleComplete(item.id);
    });
    this.dismissModal();
    this.showToast('✓ 已完成', 'success');
    App.refreshAll();
  },

  /**
   * 删除所有提醒的日程
   */
  remove() {
    if (this.currentItems.length === 0) {
      this.dismissModal();
      return;
    }
    if (confirm(`确定要删除这 ${this.currentItems.length} 个日程吗？`)) {
      this.currentItems.forEach(item => {
        ScheduleManager.remove(item.id);
      });
      this.dismissModal();
      this.showToast('🗑️ 已删除', 'info');
      App.refreshAll();
    }
  },

  /**
   * 查看详情
   */
  viewDetails() {
    this.dismissModal();
    App.navigate('/calendar');
  },

  /**
   * 显示Toast通知
   */
  showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = {
      urgent: '🔴',
      success: '✅',
      info: '🔵',
      warning: '🟡'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || '🔵'}</span>
      <span>${this._escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-out');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }, duration);
  },

  /**
   * HTML转义
   */
  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /**
   * 销毁
   */
  destroy() {
    if (this.reminderTimer) {
      clearInterval(this.reminderTimer);
    }
  }
};
