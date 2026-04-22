/* ============================================
   MatterDays - Dashboard
   仪表盘：紧急提醒、AI智能提醒、温度概览、统计
   ============================================ */

const Dashboard = {
  _aiInsightTimer: null,  // 防抖定时器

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
    this._renderTempBar();
    this._renderStats();
    // 首次加载：无缓存时才请求 LLM，有缓存则只展示缓存
    this._renderCachedInsight();
  },

  /**
   * 切换浮动窗口折叠/展开
   */
  _toggleInsightFloat() {
    const el = document.getElementById('ai-insight-section');
    if (el) el.classList.toggle('collapsed');
  },

  /**
   * 刷新（不触发 AI 提醒重新思考，只展示缓存）
   */
  refresh() {
    // 重新计算温度
    ScheduleManager.recalcTemperatures();
    this._renderUrgent();
    this._renderTempBar();
    this._renderStats();
    // 刷新时只展示缓存，不重新请求 LLM
    this._renderCachedInsight();
  },

  /**
   * 刷新 AI 提醒（仅在新增日程时主动调用）
   */
  refreshAIInsight() {
    this._renderAIInsight();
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

  /**
   * 仅展示缓存的 AI 提醒内容（不发起 LLM 请求）
   */
  _renderCachedInsight() {
    const body = document.getElementById('ai-insight-body');
    const status = document.getElementById('ai-insight-status');
    if (!body || !status) return;

    // 检查 LLM 是否可用
    if (typeof LLM === 'undefined' || !LLM.isConfigured()) {
      status.innerHTML = '<span class="status-dot err"></span>未连接';
      body.innerHTML = '<div class="ai-insight-error">配置 LLM 后可使用智能提醒功能<br><a href="javascript:LLM.openSettings()" style="color:var(--text-secondary);text-decoration:underline">前往设置</a></div>';
      return;
    }

    const cached = this._getCachedInsight();
    if (cached) {
      status.innerHTML = '<span class="status-dot ok"></span>已缓存';
      const formatted = this._escapeHtml(cached).replace(/\n/g, '<br>');
      body.innerHTML = `<div class="ai-insight-content"><p>${formatted}</p></div>`;
    } else {
      // 无缓存，降级到完整请求
      this._renderAIInsight();
    }
  },

  /**
   * 渲染 AI 智能提醒面板
   * 优先展示缓存的上次结果，异步加载新内容后在底部显示 loading
   */
  _renderAIInsight() {
    // 清除之前的防抖
    if (this._aiInsightTimer) {
      clearTimeout(this._aiInsightTimer);
      this._aiInsightTimer = null;
    }

    const body = document.getElementById('ai-insight-body');
    const status = document.getElementById('ai-insight-status');
    if (!body || !status) return;

    // 检查 LLM 是否可用
    if (typeof LLM === 'undefined' || !LLM.isConfigured()) {
      status.innerHTML = '<span class="status-dot err"></span>未连接';
      body.innerHTML = '<div class="ai-insight-error">配置 LLM 后可使用智能提醒功能<br><a href="javascript:LLM.openSettings()" style="color:var(--text-secondary);text-decoration:underline">前往设置</a></div>';
      return;
    }

    // 优先展示缓存的上次结果
    const cached = this._getCachedInsight();
    if (cached) {
      status.innerHTML = '<span class="status-dot ok"></span>已缓存';
      const formatted = this._escapeHtml(cached).replace(/\n/g, '<br>');
      body.innerHTML = `<div class="ai-insight-content"><p>${formatted}</p></div>
        <div class="ai-insight-updating" id="ai-insight-updating">
          <span class="scan-spinner" style="width:14px;height:14px;border-width:2px"></span>
          <span>小温正在思考新的提醒...</span>
        </div>`;
    } else {
      // 首次使用，显示完整加载
      status.innerHTML = '<span class="status-dot loading"></span>分析中';
      body.innerHTML = `
        <div class="ai-insight-loading">
          <span class="scan-spinner" style="width:20px;height:20px;border-width:2px"></span>
          <span>小温正在分析你的日程...</span>
        </div>`;
    }

    // 防抖：避免快速切换时重复调用
    this._aiInsightTimer = setTimeout(() => {
      this._fetchAIInsight();
    }, 500);
  },

  /** 获取缓存的 AI 提醒内容 */
  _getCachedInsight() {
    try {
      return localStorage.getItem('matterdays_ai_insight') || null;
    } catch { return null; }
  },

  /** 缓存 AI 提醒内容 */
  _cacheInsight(text) {
    try {
      localStorage.setItem('matterdays_ai_insight', text);
    } catch {}
  },

  /**
   * 调用 LLM 获取智能提醒
   */
  async _fetchAIInsight() {
    const body = document.getElementById('ai-insight-body');
    const status = document.getElementById('ai-insight-status');

    try {
      // 构建上下文数据
      const schedules = Storage.getSchedules();
      const contacts = Storage.getContacts();
      const userProfile = Storage.getUserProfile();

      // 近7天日程（含过期）
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 86400000);
      const twoWeeksLater = new Date(now.getTime() + 14 * 86400000);

      const recentSchedules = schedules
        .filter(s => {
          const d = new Date(s.datetime);
          return d >= weekAgo && d <= twoWeeksLater;
        })
        .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

      // 近期紧急日程（未完成）
      const upcomingUrgent = schedules
        .filter(s => {
          if (s.completed) return false;
          const d = new Date(s.datetime);
          return d >= now && d <= twoWeeksLater;
        })
        .sort((a, b) => new Date(a.datetime) - new Date(b.datetime));

      // 联系人摘要
      const contactsSummary = contacts.length > 0
        ? contacts.map(c => {
            const attrs = c.attrs || {};
            const keys = Object.keys(attrs);
            return `${c.name}${keys.length > 0 ? '（' + keys.join('、') + '）' : ''}`;
          }).join('、')
        : '暂无联系人';

      // 用户画像
      const profileAttrs = userProfile.attrs || {};
      const profileKeys = Object.keys(profileAttrs);
      const profileSummary = profileKeys.length > 0
        ? profileKeys.map(k => `${k}：${profileAttrs[k]}`).join('；')
        : '暂无';

      // 构造发给 LLM 的消息
      const currentTime = LLM._formatCurrentTime();

      const systemPrompt = `你是 MatterDays 的 AI 助手「小温」。用户刚打开了仪表盘，请根据TA的日程和联系人数据，生成一段简短的智能提醒（3-5句话）。

要求：
- 语气温暖友好，像一个贴心的朋友
- 重点提醒即将到来的紧急日程（48小时内）
- 如果有联系人的生日/纪念日临近，温馨提醒
- 给出1-2条实用的建议（如准备面试材料、安排时间等）
- 如果近期日程为空，鼓励TA好好休息或建议添加日程
- 不要使用 markdown 格式，直接输出纯文本
- 控制在150字以内
- 如果没有任何日程和联系人数据，简短问候即可

当前时间：${currentTime}`;

      let userContext = '';
      if (upcomingUrgent.length > 0) {
        userContext += `\n\n【近期日程（${upcomingUrgent.length}条）】\n`;
        upcomingUrgent.slice(0, 8).forEach(s => {
          const d = new Date(s.datetime);
          const daysLeft = Math.ceil((d - now) / 86400000);
          const timeStr = daysLeft === 0 ? '今天' : daysLeft === 1 ? '明天' : `${daysLeft}天后`;
          userContext += `- ${s.title}（${timeStr}，${s.priority === 'high' ? '高优先' : s.priority === 'medium' ? '中等' : '低优先'}，来源：${s.source || '未知'}）\n`;
        });
      }

      if (contacts.length > 0) {
        userContext += `\n\n【联系人（${contacts.length}位）】\n${contactsSummary}`;
      }

      if (profileKeys.length > 0) {
        userContext += `\n\n【我的档案】\n${profileSummary}`;
      }

      if (!userContext) {
        userContext = '\n\n（用户暂无日程、联系人和档案数据）';
      }

      // 调用 LLM（不使用工具，纯文本回复）
      const settings = LLM.getSettings();
      const baseUrl = settings.baseUrl.replace(/\/+$/, '');
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify({
          model: settings.model || 'qwen-plus',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContext }
          ],
          temperature: 0.7,
          max_tokens: 300
        })
      });

      if (!response.ok) {
        throw new Error(`API 返回 ${response.status}`);
      }

      const data = await response.json();
      const reply = data.choices?.[0]?.message?.content || '';

      if (!reply.trim()) {
        throw new Error('LLM 返回空内容');
      }

      // 渲染成功
      this._cacheInsight(reply);
      status.innerHTML = '<span class="status-dot ok"></span>已生成';
      // 简单格式化：换行转 <br>，加粗保留
      const formatted = this._escapeHtml(reply).replace(/\n/g, '<br>');
      body.innerHTML = `<div class="ai-insight-content"><p>${formatted}</p></div>`;

    } catch (e) {
      console.error('[Dashboard AI] Error:', e);
      status.innerHTML = '<span class="status-dot err"></span>生成失败';

      let errorMsg = '分析时出现问题，请稍后重试';
      if (e.message.includes('超时') || e.message.includes('abort')) {
        errorMsg = '请求超时，请检查网络连接';
      } else if (e.message.includes('401') || e.message.includes('403')) {
        errorMsg = 'API Key 无效，请在设置中更新';
      } else if (e.message.includes('429')) {
        errorMsg = '请求过于频繁，请稍后再试';
      }

      body.innerHTML = `
        <div class="ai-insight-error">
          ${this._escapeHtml(errorMsg)}
          <br><button class="ai-insight-retry" onclick="Dashboard._renderAIInsight()">🔄 重新生成</button>
        </div>`;
    }
  },

  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
