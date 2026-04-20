/* ============================================
   MatterDays - Dashboard
   仪表盘：紧急提醒、温度概览、统计
   ============================================ */

const Dashboard = {
  /**
   * 初始化
   */
  init() {
    this._renderGreeting();
    // 氛围卡片由 Ambience 引擎独立渲染，此处确保卡片可见
    if (typeof Ambience !== 'undefined' && Ambience._renderAmbienceCard) {
      Ambience._renderAmbienceCard();
    }
    this._renderUrgent();
    this._renderSocialReminders();
    this._renderTempBar();
    this._renderStats();
  },

  /**
   * 刷新
   */
  refresh() {
    // 重新计算温度
    ScheduleManager.recalcTemperatures();
    this._renderUrgent();
    this._renderSocialReminders();
    this._renderTempBar();
    this._renderStats();
  },

  /**
   * 渲染问候语
   */
  _renderGreeting() {
    const greetingEl = document.getElementById('greeting-text');
    const dateEl = document.getElementById('today-date');
    if (greetingEl) greetingEl.textContent = Utils.getGreeting();
    if (dateEl) dateEl.textContent = Utils.getTodayCN();
  },

  /**
   * 渲染紧急日程
   */
  _renderUrgent() {
    const container = document.getElementById('urgent-list');
    if (!container) return;

    const urgent = ScheduleManager.getUrgent(48);
    const overdue = ScheduleManager.getOverdue().slice(0, 1);
    const items = [...overdue, ...urgent].slice(0, 4);

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding:20px">
          <span class="empty-icon">&#127774;</span>
          <p>暂无紧急日程，享受当下吧</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => {
      const isOverdue = new Date(item.datetime) < new Date();
      return `
        <div class="urgent-item" onclick="App.navigate('/calendar')">
          <div class="urgent-item-countdown">
            ${isOverdue ? '已过期' : Utils.getCountdown(item.datetime)}
          </div>
          <div class="urgent-item-info">
            <div class="urgent-item-title">${this._escapeHtml(item.title)}</div>
            <div class="urgent-item-time">
              ${Utils.formatDateTime(item.datetime)} · ${this._escapeHtml(item.source || '')}
            </div>
          </div>
          <div style="
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: ${Utils.getTempColor(item.temperature)};
            flex-shrink: 0;
            box-shadow: 0 0 8px ${Utils.getTempColor(item.temperature)};
          "></div>
        </div>
      `;
    }).join('');
  },

  /**
   * ★ 渲染社交温馨提醒卡片（联系人模块集成）
   */
  _renderSocialReminders() {
    // 检查容器是否存在（index.html 中紧急日程区域之后）
    let container = document.getElementById('social-reminders-section');

    // 如果 DOM 中没有该区域，动态插入到紧急日程之后
    if (!container) {
      const urgentSection = document.getElementById('urgent-section');
      if (!urgentSection) return;

      container = document.createElement('div');
      container.className = 'card glass-card social-card';
      container.id = 'social-reminders-section';
      container.innerHTML = `
        <div class="card-header">
          <span class="card-icon">&#10084;&#65039;</span>
          <h2 class="card-title">社交温馨提醒</h2>
        </div>
        <div class="social-list" id="social-list"></div>
      `;

      urgentSection.parentNode.insertBefore(container, urgentSection.nextSibling);
    }

    const listEl = document.getElementById('social-list');
    if (!listEl) return;

    // 检查 ContactManager 是否可用
    if (typeof ContactManager === 'undefined') {
      listEl.innerHTML = '<div style="color:var(--text-muted);font-size:13px;padding:12px;text-align:center">联系人模块加载中...</div>';
      return;
    }

    // 获取未来7天内的社交提醒事件
    const events = ContactManager.getSocialReminders(7);

    if (events.length === 0) {
      // 无近期事件的温馨文案
      const contactsCount = Storage.getContacts().length;
      if (contactsCount > 0) {
        listEl.innerHTML = `<div style="color:var(--text-muted);font-size:13px;padding:16px;text-align:center">未来7天没有特别的纪念日<br>可以到「联系人」页面查看详情 💖</div>`;
      } else {
        listEl.innerHTML = `<div style="color:var(--text-muted);font-size:13px;padding:16px;text-align:center">添加联系人后，这里会显示重要日子提醒 ➕</div>`;
      }
      return;
    }

    // 渲染最多3条提醒
    listEl.className = 'social-list';
    listEl.innerHTML = events.slice(0, 3).map(event => `
      <div class="social-item" onclick="App.navigate('/contacts')">
        <div class="social-icon">${event.contactAvatar}</div>
        <div class="social-info">
          <div class="social-title">${this._escapeHtml(event.contactName)} · ${this._escapeHtml(event.eventName)}</div>
          <div class="social-desc">${this._escapeHtml(event.dateStr)}</div>
        </div>
        <div class="social-countdown">${event.countdown}</div>
      </div>
    `).join('');
  },

  /**
   * 渲染温度概览条
   */
  _renderTempBar() {
    const bar = document.getElementById('temp-bar');
    if (!bar) return;

    const dist = ScheduleManager.getWeekTemperatureDistribution();
    const total = dist.urgent + dist.important + dist.normal + dist.low;

    if (total === 0) {
      bar.innerHTML = `
        <div style="
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
          font-size: 13px;
        ">本周暂无日程</div>
      `;
      return;
    }

    let html = '';
    if (dist.urgent > 0) {
      html += `<div class="temp-bar-segment" style="width:${(dist.urgent / total * 100).toFixed(1)}%;background:var(--temp-urgent)" title="紧急: ${dist.urgent}"></div>`;
    }
    if (dist.important > 0) {
      html += `<div class="temp-bar-segment" style="width:${(dist.important / total * 100).toFixed(1)}%;background:var(--temp-important)" title="重要: ${dist.important}"></div>`;
    }
    if (dist.normal > 0) {
      html += `<div class="temp-bar-segment" style="width:${(dist.normal / total * 100).toFixed(1)}%;background:var(--temp-normal)" title="普通: ${dist.normal}"></div>`;
    }
    if (dist.low > 0) {
      html += `<div class="temp-bar-segment" style="width:${(dist.low / total * 100).toFixed(1)}%;background:var(--temp-low)" title="低优先: ${dist.low}"></div>`;
    }

    bar.innerHTML = html;
  },

  /**
   * 渲染月度统计
   */
  _renderStats() {
    const stats = ScheduleManager.getStats();

    const animateNumber = (el, target) => {
      if (!el) return;
      const start = parseInt(el.textContent) || 0;
      if (start === target) return;
      const duration = 500;
      const startTime = performance.now();

      const animate = (currentTime) => {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(start + (target - start) * eased);
        if (progress < 1) requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    };

    animateNumber(document.getElementById('stat-total'), stats.total);
    animateNumber(document.getElementById('stat-completed'), stats.completed);
    animateNumber(document.getElementById('stat-pending'), stats.pending);
    animateNumber(document.getElementById('stat-overdue'), stats.overdue);
  },

  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
