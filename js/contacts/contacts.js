/* ============================================
   MatterDays - Contacts Manager (核心模块)
   
   职责：
     - 常量定义（属性类型、里程碑、预设标签）
     - 初始化 & 视图渲染（列表、卡片、空状态）
     - 详情面板（属性分组、格式化、事件列表）
     - CRUD 入口（创建/编辑/删除/保存）
     - 搜索 & Dashboard 集成接口
   
   关联模块：
     - contacts-editor.js：编辑弹窗内部属性行操作
     - contacts-engines.js：AnniversaryEngine + SuggestionEngine
   ============================================ */

const ContactManager = {
  /* ========================================
     常量定义
     ======================================== */
  ATTR_TYPES: {
    BIRTHDAY: { label: '🎂 生日', keys: ['birthday', '生日', '出生', '生辰', '诞'], color: '#FF6B9D', icon: '🎂' },
    RELATION_START: { label: '💕 关系起始', keys: ['认识', '在一起', '交往', '恋爱', '开始', 'startDate', '开始恋', '确立', '表白', '第一次见', '初遇', '相遇'], color: '#E8A0BF', icon: '💕' },
    ANNIVERSARY: { label: '📅 纪念日', keys: ['纪念', '约会', '订婚', '结婚', '周年', '婚礼', '领证', '求婚', '蜜月', 'anniversary'], color: '#C44569', icon: '📅' },
    PREFERENCE: { label: '💝 偏好喜好', keys: ['喜欢', '爱好', '偏爱', 'favorite', 'love', '兴趣', '擅长', '拿手', '常吃', '常用', '爱看'], color: '#7BD38F', icon: '💝' },
    INFO: { label: '📋 基本信息', keys: ['职业', '公司', '学校', '地址', '电话', '手机', '邮箱', '微信', 'qq', '性别', '年龄', '星座', '生肖', '血型', '身高', '体重', '家乡', '籍贯', '学历', '专业'], color: '#64B5F6', icon: '📋' },
    NOTE: { label: '📝 备注笔记', keys: ['过敏', '注意', '重要', '备注', 'note', '提醒', '禁忌', '不要', '不能', '害怕', '恐惧', '讨厌'], color: '#FFB74D', icon: '📝' },
    COUNTER: { label: '🔢 计数', keys: ['第.*天', '天数', '次数', '编号', '届'], color: '#BA68C8', icon: '🔢' },
    GENERIC: { label: '📌 其他', keys: [], color: '#90A4AE', icon: '📌' }
  },

  // 里程碑节点（用于关系起始日期的天数计算）
  MILESTONES: [100, 200, 365, 500, 666, 750, 1000, 1500, 2000],

  // 快捷预设标签（编辑弹窗用）
  PRESET_TAGS: [
    { key: '生日', icon: '🎂' },
    { key: '认识日期', icon: '💕' },
    { key: '纪念日', icon: '📅' },
    { key: '喜欢的食物', icon: '🍜' },
    { key: '喜欢的花', icon: '🌸' },
    { key: '兴趣爱好', icon: '⚽' },
    { key: '职业', icon: '💼' },
    { key: '过敏原', icon: '⚠️' },
    { key: '备注', icon: '📝' }
  ],

  /* ========================================
     初始化 & 视图渲染
     ======================================== */

  /**
   * 初始化联系人页面视图
   */
  init() {
    this._renderContactsView();
  },

  /**
   * 刷新视图
   */
  refresh() {
    this._renderContactsView();
  },

  /**
   * 渲染联系人列表主视图
   */
  _renderContactsView() {
    const container = document.getElementById('contacts-list');
    if (!container) return;

    const contacts = Storage.getContacts();
    const countEl = document.getElementById('contacts-count');
    if (countEl) countEl.textContent = `${contacts.length} 位联系人`;

    if (contacts.length === 0) {
      container.innerHTML = this._renderEmptyState();
      return;
    }

    // 搜索过滤
    const searchInput = document.getElementById('contacts-search');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    let filtered = contacts;
    if (query) {
      filtered = contacts.filter(c =>
        c.name.toLowerCase().includes(query) ||
        Object.entries(c.attrs || {}).some(([k, v]) =>
          k.toLowerCase().includes(query) || String(v).toLowerCase().includes(query)
        )
      );
    }

    // 按更新时间倒序
    filtered.sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));

    container.innerHTML = `
      <div class="contacts-grid">
        ${filtered.map(c => this._renderContactCard(c)).join('')}
      </div>
    `;
  },

  /* ========================================
     卡片 & 详情渲染
     ======================================== */

  _renderContactCard(contact) {
    const avatar = contact.avatar || contact.name.charAt(0);
    const relationship = contact.attrs?.relationship || '';
    const nextEvent = AnniversaryEngine.getNextUpcomingEvent(contact);
    const attrPreview = this._getAttrPreview(contact.attrs);

    return `
      <div class="contact-card" onclick="ContactManager.showDetail('${contact.id}')" data-id="${contact.id}">
        <div class="contact-avatar" style="background: linear-gradient(135deg, ${this._getAvatarGradient(contact)})">
          <span class="contact-avatar-emoji">${Utils.escapeHtml(avatar)}</span>
        </div>
        <div class="contact-info">
          <div class="contact-name">${Utils.escapeHtml(contact.name)}</div>
          ${relationship ? `<span class="contact-relation-tag">${Utils.escapeHtml(relationship)}</span>` : ''}
          ${nextEvent ? `
            <div class="contact-countdown">
              <span class="countdown-label">${nextEvent.label}</span>
              <span class="countdown-value">${nextEvent.countdown}</span>
            </div>
          ` : ''}
          ${attrPreview ? `<div class="contact-attr-preview">${attrPreview}</div>` : ''}
        </div>
        <div class="contact-actions-menu">
          <button class="btn-icon btn-sm" onclick="event.stopPropagation(); ContactManager.openEditModal('${contact.id}')" title="编辑">✏️</button>
          <button class="btn-icon btn-sm" onclick="event.stopPropagation(); ContactManager.deleteContact('${contact.id}')" title="删除">🗑️</button>
        </div>
      </div>
    `;
  },

  _getAttrPreview(attrs) {
    if (!attrs || Object.keys(attrs).length === 0) return '';
    const entries = Object.entries(attrs).filter(([k]) => !k.startsWith('_')).slice(0, 2);
    return entries.map(([k, v]) => {
      const typeInfo = Utils.classifyAttrKey(k);
      const valStr = Array.isArray(v) ? v[0] : String(v);
      return `<span class="attr-preview-tag" style="--tag-color: ${typeInfo.color}">${typeInfo.icon} ${valStr.length > 12 ? valStr.slice(0, 12) + '…' : valStr}</span>`;
    }).join('');
  },

  _getAvatarGradient(contact) {
    let hash = 0;
    for (let i = 0; i < contact.name.length; i++) {
      hash = contact.name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hues = ['#FF6B9D', '#E8A0BF', '#64B5F6', '#7BD38F', '#BA68C8', '#FFB74D'];
    const c1 = hues[Math.abs(hash) % hues.length];
    const c2 = hues[(Math.abs(hash) + 2) % hues.length];
    return `${c1}, ${c2}`;
  },

  _renderEmptyState() {
    return `
      <div class="empty-state contacts-empty-state">
        <div class="empty-icon">💖</div>
        <p>还没有添加任何联系人</p>
        <p style="font-size:13px;color:var(--text-muted);margin-top:8px">
          告诉 AI 关于 TA 的信息，它会帮你记住一切<br>
          或者手动添加，记录重要的人
        </p>
        <button class="btn-neu btn-neu-primary" onclick="ContactManager.openCreateModal()" style="margin-top:16px">
          <span>➕</span> 添加第一个联系人
        </button>
      </div>
    `;
  },

  /* ========================================
     详情面板
     ======================================== */

  showDetail(contactId) {
    const contact = Storage.findContactById(contactId);
    if (!contact) return;

    // 使用详情弹窗展示
    const detailHtml = this._renderDetailContent(contact);
    this._showDetailModal(detailHtml, contact);
  },

  _renderDetailContent(contact) {
    const avatar = contact.avatar || contact.name.charAt(0);
    const attrs = contact.attrs || {};
    const grouped = this._groupAttrs(attrs);

    let groupsHtml = '';
    for (const [type, entries] of Object.entries(grouped)) {
      const typeInfo = this.ATTR_TYPES[type] || this.ATTR_TYPES.GENERIC;
      groupsHtml += `
        <div class="attr-group">
          <div class="attr-group-header" style="--group-color: ${typeInfo.color}">
            <span class="attr-group-dot"></span>
            <span class="attr-group-label">${typeInfo.label}</span>
          </div>
          <div class="attr-group-items">
            ${entries.map(([k, v]) => `
              <div class="attr-item">
                <span class="attr-key">${Utils.escapeHtml(k)}</span>
                <span class="attr-value">${this._formatAttrValue(v)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // 纪念日事件列表
    const events = AnniversaryEngine.getUpcomingEvents(contact, 90);
    let eventsHtml = '';
    if (events.length > 0) {
      eventsHtml = `
        <div class="detail-events-section">
          <h4 class="detail-section-title">📅 即将到来的日子</h4>
          ${events.map(e => `
            <div class="event-item" style="border-left-color: ${e.color || '#C44569'}">
              <span class="event-label">${e.label}</span>
              <span class="event-date">${e.dateStr}</span>
              <span class="event-countdown">${e.countdown}</span>
            </div>
          `).join('')}
        </div>
      `;
    }

    return `
      <div class="contact-detail-header">
        <div class="detail-avatar-large" style="background: linear-gradient(135deg, ${this._getAvatarGradient(contact)});width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:28px;">
          ${Utils.escapeHtml(avatar)}
        </div>
        <div class="detail-meta">
          <h3 class="detail-name">${Utils.escapeHtml(contact.name)}</h3>
          <p class="detail-updated">更新于 ${new Date(contact.updatedAt).toLocaleDateString()}</p>
        </div>
      </div>
      <div class="detail-body">
        ${groupsHtml || '<p style="color:var(--text-muted);padding:12px 0;font-size:13px;">暂无详细信息，点击下方"编辑"添加</p>'}
        ${eventsHtml}
      </div>
      <div class="detail-footer">
        <button class="btn-neu btn-neu-secondary" onclick="ContactManager.closeDetailModal(); ContactManager.openEditModal('${contact.id}')">✏️ 编辑信息</button>
        <button class="btn-neu btn-neu-ghost" onclick="ContactManager.closeDetailModal()">关闭</button>
      </div>
    `;
  },

  _groupAttrs(attrs) {
    const grouped = {};
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith('_')) continue;
      const typeInfo = Utils.classifyAttrKey(key);
      if (!grouped[typeInfo.type]) grouped[typeInfo.type] = [];
      grouped[typeInfo.type].push([key, value]);
    }
    return grouped;
  },

  _formatAttrValue(value) {
    if (Array.isArray(value)) {
      return value.map(v => Utils.escapeHtml(String(v))).join(', ');
    }
    // 尝试检测是否是日期值
    const dateVal = Utils.parseFlexibleDate(String(value));
    if (dateVal) {
      return `<span class="attr-date-value">${Utils.formatDate(dateVal)}</span>`;
    }
    return Utils.escapeHtml(String(value));
  },

  _showDetailModal(contentHtml, contact) {
    const modal = document.getElementById('contact-detail-modal');
    const body = document.getElementById('contact-detail-body');
    if (!modal || !body) return;

    body.innerHTML = contentHtml;
    modal.classList.remove('hidden');
  },

  closeDetailModal() {
    const modal = document.getElementById('contact-detail-modal');
    if (modal) modal.classList.add('hidden');
  },

  /* ========================================
     弹窗入口（打开/关闭）
     具体实现在 contacts-editor.js
     ======================================== */

  currentEditId: null,

  openCreateModal() {
    this.currentEditId = null;
    this._openEditModal({ name: '', avatar: '', attrs: {} });
  },

  openEditModal(contactId) {
    const contact = Storage.findContactById(contactId);
    if (!contact) return;
    this.currentEditId = contactId;
    this._openEditModal(contact);
  },

  closeEditModal() {
    const modal = document.getElementById('contact-edit-modal');
    if (modal) modal.classList.add('hidden');
    this.currentEditId = null;
  },

  /* ========================================
     删除操作
     ======================================== */

  deleteContact(id) {
    const contact = Storage.findContactById(id);
    if (!contact) return;

    if (confirm(`确定要删除「${contact.name}」吗？此操作不可恢复。`)) {
      Storage.deleteContact(id);
      Reminder.showToast(`🗑️ 已删除 ${contact.name}`, 'info');
      this._renderContactsView();
    }
  },

  /* ========================================
     搜索功能
     ======================================== */

  onSearch() {
    this._renderContactsView();
  },

  /* ========================================
     Dashboard 集成接口
     ======================================== */

  getSocialReminders(daysAhead = 7) {
    const contacts = Storage.getContacts();
    const events = [];

    for (const contact of contacts) {
      const upcoming = AnniversaryEngine.getUpcomingEvents(contact, daysAhead);
      for (const event of upcoming) {
        events.push({
          ...event,
          contactName: contact.name,
          contactAvatar: contact.avatar || contact.name.charAt(0),
          contactId: contact.id
        });
      }
    }

    // 按时间排序
    events.sort((a, b) => a.dateObj - b.dateObj);
    return events;
  },

  getSuggestions(daysAhead = 7) {
    return SuggestionEngine.generateSuggestions(
      Storage.getContacts(),
      daysAhead
    );
  }
};
