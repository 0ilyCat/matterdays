/* ============================================
   MatterDays - Agent Session List Module
   
   职责：
     - 左侧常驻会话列表（千问风格）
     - 会话列表渲染（标题、相对时间、消息计数）
     - 切换/删除/新建会话交互
     - 相对时间格式化
   
   依赖：agent-chat.js (核心session方法), storage.js
   被 index.html 在 agent-chat.js 之后加载
   ============================================ */

/* ========================================
   常驻会话列表（千问风格左侧边栏）
   ======================================== */

/**
 * 渲染会话列表到左侧边栏
 * 每项显示：标题 + 相对时间 + 消息数 + 删除按钮
 */
Agent.renderSessionList = function() {
  const body = document.getElementById('session-list-body');
  if (!body) return;

  const sessions = Storage.getChatSessions();

  if (sessions.length === 0) {
    body.innerHTML = `<div class="session-list-empty">暂无历史对话<br>点击上方按钮开始</div>`;
    return;
  }

  body.innerHTML = sessions.map(sess => {
    const isActive = sess.id === this.currentSessionId;
    const timeLabel = this._formatSessionTime(sess.updatedAt);
    const allMessages = sess.messages || [];
    // 只统计用户可见消息（排除 tool 角色）
    const visibleCount = allMessages.filter(m => m.role !== 'tool').length;

    return `
      <div class="session-item ${isActive ? 'active' : ''}"
           data-session-id="${sess.id}"
           onclick="Agent.switchToSession('${sess.id}')">
        <div class="session-item-info">
          <span class="session-item-title">${this._escapeHtml(sess.title || '新对话')}</span>
          <span class="session-item-time">${timeLabel} · ${visibleCount}条</span>
        </div>
        <button class="btn-icon session-delete-btn"
                onclick="event.stopPropagation(); Agent.deleteSession('${sess.id}')"
                title="删除此会话">&#128465;</button>
      </div>`;
  }).join('');
};

/**
 * 切换到指定会话并加载其历史消息
 * @param {string} sessionId - 目标会话 ID
 */
Agent.switchToSession = function(sessionId) {
  if (sessionId === this.currentSessionId) return;

  // 先保存当前会话（防止丢失未保存的变更）
  this._saveCurrentSession();

  // 加载目标会话
  const sessions = Storage.getChatSessions();
  const target = sessions.find(s => s.id === sessionId);

  if (target) {
    this.currentSessionId = target.id;
    this.chatHistory = target.messages || [];
    this._renderChatMessages();
    this._updateSessionTitleUI();
    this.renderSessionList(); // 刷新列表高亮
  }

  // 聚焦输入框
  setTimeout(() => document.getElementById('chat-input')?.focus(), 50);
};

/**
 * 删除指定会话（带确认弹窗）
 * 如果删除的是当前会话，自动切换到最新剩余会话
 * @param {string} sessionId - 要删除的会话 ID
 */
Agent.deleteSession = function(sessionId) {
  const sessions = Storage.getChatSessions();
  const target = sessions.find(s => s.id === sessionId);
  const title = target?.title || '该对话';

  if (!confirm(`确定删除「${title}」吗？删除后无法恢复。`)) return;

  Storage.deleteChatSession(sessionId);

  // 如果删的是当前会话，切换到最新一个
  if (sessionId === this.currentSessionId) {
    const remaining = Storage.getChatSessions();
    if (remaining.length > 0) {
      this.currentSessionId = remaining[0].id;
      this.chatHistory = remaining[0].messages || [];
    } else {
      this._newChatSession();
    }
    this._renderChatMessages();
    this._updateSessionTitleUI();
  }

  // 刷新侧边栏列表
  this.renderSessionList();
  Reminder.showToast(`🗑️ 「${title}」已删除`, 'info', 1800);
};

/* ========================================
   时间格式化工具
   ======================================== */

/**
 * 格式化会话时间为相对时间字符串（类似微信/千问风格）
 * @param {string} isoString - ISO 时间字符串
 * @returns {string} 如"刚刚"、"5分钟前"、"昨天 14:30"、"04-21"
 */
Agent._formatSessionTime = function(isoString) {
  if (!isoString) return '';

  const now = Date.now();
  const then = new Date(isoString).getTime();
  const diffMs = now - then;

  if (diffMs < 0) return '';

  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  if (diffHour < 24) return `${diffHour}小时前`;
  if (diffDay < 2) return `昨天${
    new Date(then).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  }`;
  if (diffDay < 7) return `${diffDay}天前`;

  return new Date(then).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
};
