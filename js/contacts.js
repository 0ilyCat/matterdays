/* ============================================
   MatterDays - Contacts Manager
   社交联系人管理：自由属性模型 + 纪念日引擎 + AI被动记忆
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

  /**
   * 渲染单张联系人卡片
   */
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

  /**
   * 获取属性摘要预览（显示前2个有价值的属性）
   */
  _getAttrPreview(attrs) {
    if (!attrs || Object.keys(attrs).length === 0) return '';
    const entries = Object.entries(attrs).filter(([k]) => !k.startsWith('_')).slice(0, 2);
    return entries.map(([k, v]) => {
      const typeInfo = Utils.classifyAttrKey(k);
      const valStr = Array.isArray(v) ? v[0] : String(v);
      return `<span class="attr-preview-tag" style="--tag-color: ${typeInfo.color}">${typeInfo.icon} ${valStr.length > 12 ? valStr.slice(0, 12) + '…' : valStr}</span>`;
    }).join('');
  },

  /**
   * 头像渐变色（基于名称 hash）
   */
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

  /**
   * 渲染空状态
   */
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

  /**
   * 显示联系人详情（侧边抽屉或内联展开）
   */
  showDetail(contactId) {
    const contact = Storage.findContactById(contactId);
    if (!contact) return;

    // 使用详情弹窗展示
    const detailHtml = this._renderDetailContent(contact);
    this._showDetailModal(detailHtml, contact);
  },

  /**
   * 渲染详情内容（按属性分组）
   */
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

  /**
   * 将属性按类型分组
   */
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

  /**
   * 格式化属性值用于显示
   */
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

  /* ========================================
     弹窗交互（创建/编辑）
     ======================================== */

  currentEditId: null,

  /**
   * 打开创建弹窗
   */
  openCreateModal() {
    this.currentEditId = null;
    this._openEditModal({ name: '', avatar: '', attrs: {} });
  },

  /**
   * 打开编辑弹窗
   */
  openEditModal(contactId) {
    const contact = Storage.findContactById(contactId);
    if (!contact) return;
    this.currentEditId = contactId;
    this._openEditModal(contact);
  },

  /**
   * 打开编辑弹窗（核心方法）
   */
  _openEditModal(contact) {
    const modal = document.getElementById('contact-edit-modal');
    const body = document.getElementById('contact-edit-body');
    if (!modal || !body) return;

    const title = this.currentEditId ? '✏️ 编辑联系人' : '➕ 新增联系人';
    modal.querySelector('.modal-title').textContent = title;

    body.innerHTML = `
      <!-- 基本信息 -->
      <div class="edit-basic-info">
        <div class="edit-field">
          <label class="edit-label">昵称 *</label>
          <input type="text" id="edit-contact-name" class="llm-input" placeholder="给 TA 起个名字"
            value="${Utils.escapeHtml(contact.name || '')}" />
        </div>
        <div class="edit-field">
          <label class="edit-label">头像 emoji</label>
          <div id="emoji-picker" class="emoji-picker">
            ${['😀','😊','🥰','😎','🤗','🌸','🌹','🍀','⭐','🌙','💫','🔥','❄️','🐱','🐶','🦊','🐰'].map(e =>
              `<button type="button" class="emoji-btn ${e === (contact.avatar || '') ? 'active' : ''}" data-emoji="${e}">${e}</button>`
            ).join('')}
          </div>
          <input type="hidden" id="edit-contact-avatar" value="${Utils.escapeHtml(contact.avatar || '')}" />
        </div>
      </div>

      <!-- 快捷标签 -->
      <div class="preset-tags-bar">
        <span class="preset-label">快捷添加：</span>
        ${this.PRESET_TAGS.map(tag => `
          <button type="button" class="preset-tag-btn" data-key="${tag.key}" onclick="ContactManager.addPresetAttr(this)">
            ${tag.icon} ${tag.key}
          </button>
        `).join('')}
      </div>

      <!-- 动态属性列表 -->
      <div class="attrs-container" id="attrs-container">
        <div class="attrs-header">
          <span>属性列表</span>
          <button type="button" class="add-attr-btn" onclick="ContactManager.addNewAttrRow()">＋ 添加属性</button>
        </div>
        <div class="attrs-list" id="attrs-list">
          ${(Object.entries(contact.attrs || {}).map(([k, v]) => this._renderAttrRow(k, v))).join('')}
        </div>
      </div>

      <!-- 添加自定义属性 -->
      <div class="custom-add-row">
        <input type="text" id="new-attr-key" class="llm-input attr-input" placeholder="属性名（如：喜欢的颜色）" />
        <input type="text" id="new-attr-value" class="llm-input attr-input" placeholder="属性值" />
        <button type="button" class="btn-neu btn-neu-ghost btn-sm" onclick="ContactManager.addCustomAttr()">添加</button>
      </div>
    `;

    modal.classList.remove('hidden');

    // 绑定 emoji 选择器
    setTimeout(() => {
      body.querySelectorAll('.emoji-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          body.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          document.getElementById('edit-contact-avatar').value = btn.dataset.emoji;
        });
      });
    }, 0);
  },

  /**
   * 渲染单个属性行
   */
  _renderAttrRow(key, value) {
    const typeInfo = Utils.classifyAttrKey(key);
    const displayValue = Array.isArray(value) ? value.join(', ') : value;
    return `
      <div class="attr-row" data-key="${Utils.escapeHtml(key)}">
        <span class="attr-row-dot" style="background:${typeInfo.color}"></span>
        <input type="text" class="attr-row-key llm-input" value="${Utils.escapeHtml(key)}" placeholder="属性名" />
        <input type="text" class="attr-row-value llm-input" value="${Utils.escapeHtml(displayValue)}" placeholder="属性值" />
        <button type="button" class="attr-delete-btn" onclick="ContactManager.removeAttrRow(this)" title="删除">×</button>
      </div>
    `;
  },

  /**
   * 添加预设属性行
   */
  addPresetAttr(btn) {
    const key = btn.dataset.key;
    const list = document.getElementById('attrs-list');
    if (!list) return;

    // 检查是否已存在同名属性
    const existingKeyInput = list.querySelector(`.attr-row-key[value="${key}"]`);
    if (existingKeyInput) {
      existingKeyInput.focus();
      existingKeyInput.closest('.attr-row').querySelector('.attr-row-value').focus();
      Reminder.showToast(`"${key}" 已存在，可直接编辑`, 'info');
      return;
    }

    const row = document.createElement('div');
    row.className = 'attr-row';
    row.innerHTML = this._renderAttrRow(key, '');
    list.appendChild(row);
  },

  /**
   * 添加新的空属性行
   */
  addNewAttrRow() {
    const list = document.getElementById('attrs-list');
    if (!list) return;
    const row = document.createElement('div');
    row.className = 'attr-row';
    row.innerHTML = this._renderAttrRow('', '');
    list.appendChild(row);
    // 自动聚焦到 key 输入框
    row.querySelector('.attr-row-key')?.focus();
  },

  /**
   * 添加自定义属性
   */
  addCustomAttr() {
    const keyEl = document.getElementById('new-attr-key');
    const valEl = document.getElementById('new-attr-value');
    if (!keyEl || !valEl) return;

    const key = keyEl.value.trim();
    const val = valEl.value.trim();

    if (!key || !val) {
      Reminder.showToast('请填写属性名和属性值', 'warning');
      return;
    }

    const list = document.getElementById('attrs-list');
    if (!list) return;

    const row = document.createElement('div');
    row.className = 'attr-row';
    row.innerHTML = this._renderAttrRow(key, val);
    list.appendChild(row);

    keyEl.value = '';
    valEl.value = '';
    keyEl.focus();
  },

  /**
   * 删除属性行
   */
  removeAttrRow(btn) {
    const row = btn.closest('.attr-row');
    if (row) row.remove();
  },

  /**
   * 保存联系人（从弹窗收集数据）
   */
  saveContact() {
    const name = document.getElementById('edit-contact-name')?.value?.trim();
    if (!name) {
      Reminder.showToast('⚠️ 请输入昵称', 'warning');
      return;
    }

    const avatar = document.getElementById('edit-contact-avatar')?.value?.trim() || name.charAt(0);

    // 收集所有属性行
    const attrs = {};
    document.querySelectorAll('#attrs-list .attr-row').forEach(row => {
      const key = row.querySelector('.attr-row-key')?.value?.trim();
      const val = row.querySelector('.attr-row-value')?.value?.trim();
      if (key && val) {
        // 如果已有同 key，转为数组
        if (attrs[key]) {
          if (!Array.isArray(attrs[key])) attrs[key] = [attrs[key]];
          attrs[key].push(val);
        } else {
          attrs[key] = val;
        }
      }
    });

    const now = new Date().toISOString();

    if (this.currentEditId) {
      // 更新
      Storage.updateContact(this.currentEditId, { name, avatar, attrs });
      Reminder.showToast(`✅ 已更新 ${name}`, 'success');
    } else {
      // 新建
      const contact = {
        id: Utils.generateId(),
        name,
        avatar,
        attrs,
        createdAt: now,
        updatedAt: now
      };
      Storage.addContact(contact);
      Reminder.showToast(`✅ 已添加 ${name}`, 'success');
    }

    this.closeEditModal();
    this._renderContactsView();
  },

  /**
   * 关闭编辑弹窗
   */
  closeEditModal() {
    const modal = document.getElementById('contact-edit-modal');
    if (modal) modal.classList.add('hidden');
    this.currentEditId = null;
  },

  /**
   * 显示详情弹窗
   */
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

  /**
   * 获取未来 N 天内的社交提醒事件
   * @param {number} daysAhead - 默认7天
   * @returns {Array} 事件列表
   */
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

  /**
   * 获取智能建议（结合偏好+日期）
   * @param {number} daysAhead - 天数范围
   * @returns {Array} 建议列表
   */
  getSuggestions(daysAhead = 7) {
    return SuggestionEngine.generateSuggestions(
      Storage.getContacts(),
      daysAhead
    );
  }
};

/* ============================================
   纪念日计算引擎
   从自由属性中扫描日期，计算里程碑
   ============================================ */
const AnniversaryEngine = {

  /**
   * 扫描联系人所有日期属性并分类
   */
  scanDateAttrs(attrs) {
    if (!attrs) return { birthdays: [], relationStarts: [], anniversaries: [], otherDates: [] };

    const result = { birthdays: [], relationStarts: [], anniversaries: [], otherDates: [] };

    for (const [key, value] of Object.entries(attrs)) {
      if (typeof value !== 'string') continue;

      const dateVal = Utils.parseFlexibleDate(value);
      if (!dateVal) continue;

      const typeInfo = Utils.classifyAttrKey(key);
      const entry = { key, value, dateObj: dateVal, dateStr: Utils.formatDate(dateVal), type: typeInfo.type };

      switch (typeInfo.type) {
        case 'BIRTHDAY':
          result.birthdays.push(entry);
          break;
        case 'RELATION_START':
          result.relationStarts.push(entry);
          break;
        case 'ANNIVERSARY':
          result.anniversaries.push(entry);
          break;
        default:
          result.otherDates.push(entry);
          break;
      }
    }

    return result;
  },

  /**
   * 推算下一个生日（当年或明年）
   */
  _getNextBirthday(dateObj) {
    const now = new Date();
    let birthday = new Date(now.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    if (birthday <= now) {
      birthday.setFullYear(now.getFullYear() + 1);
    }
    return birthday;
  },

  /**
   * 推算下一个年度循环日期
   */
  _getNextAnnualDate(dateObj) {
    const now = new Date();
    let target = new Date(now.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    if (target <= now) {
      target.setFullYear(now.getFullYear() + 1);
    }
    return target;
  },

  /**
   * 获取即将到来的事件（N天内）
   * @param {Object} contact - 联系人对象
   * @param {number} days - 天数范围
   * @returns {Array} 事件数组
   */
  getUpcomingEvents(contact, days = 30) {
    if (!contact || !contact.attrs) return [];

    const scanned = this.scanDateAttrs(contact.attrs);
    const now = new Date();
    const maxDate = new Date(now.getTime() + days * 86400000);
    const events = [];

    // 1. 生日事件
    for (const b of scanned.birthdays) {
      const nextBirthday = this._getNextBirthday(b.dateObj);
      if (nextBirthday <= maxDate) {
        events.push({
          key: b.key,
          label: `${contact.name} 的生日`,
          dateStr: Utils.formatDate(nextBirthday),
          dateObj: nextBirthday,
          countdown: Utils.getCountdown(nextBirthday),
          color: '#FF6B9D',
          icon: '🎂'
        });
      }
    }

    // 2. 关系起点 -> 里程碑检测
    for (const rs of scanned.relationStarts) {
      // 年度循环（如认识周年）
      const nextAnniversary = this._getNextAnnualDate(rs.dateObj);
      if (nextAnniversary <= maxDate) {
        const yearsDiff = nextAnniversary.getFullYear() - rs.dateObj.getFullYear();
        events.push({
          key: rs.key,
          label: `${rs.key} ${yearsDiff}周年`,
          dateStr: Utils.formatDate(nextAnniversary),
          dateObj: nextAnniversary,
          countdown: Utils.getCountdown(nextAnniversary),
          color: '#E8A0BF',
          icon: '💕'
        });
      }

      // 天数里程碑
      const daysSince = Math.floor((now - rs.dateObj.getTime()) / 86400000);
      for (const ms of ContactManager.MILESTONES) {
        const milestoneDate = new Date(rs.dateObj.getTime() + ms * 86400000);
        if (milestoneDate >= now && milestoneDate <= maxDate && daysSince < ms) {
          events.push({
            key: rs.key,
            label: `在一起 ${ms} 天 💖`,
            dateStr: Utils.formatDate(milestoneDate),
            dateObj: milestoneDate,
            countdown: Utils.getCountdown(milestoneDate),
            color: '#E8A0BF',
            icon: '💕'
          });
        }
      }
    }

    // 3. 其他纪念日年度循环
    for (const ann of scanned.anniversaries) {
      const nextDate = this._getNextAnnualDate(ann.dateObj);
      if (nextDate <= maxDate) {
        events.push({
          key: ann.key,
          label: ann.key,
          dateStr: Utils.formatDate(nextDate),
          dateObj: nextDate,
          countdown: Utils.getCountdown(nextDate),
          color: '#C44569',
          icon: '📅'
        });
      }
    }

    // 4. 其他日期类属性
    for (const od of scanned.otherDates) {
      const nextDate = this._getNextAnnualDate(od.dateObj);
      if (nextDate <= maxDate) {
        events.push({
          key: od.key,
          label: od.key,
          dateStr: Utils.formatDate(nextDate),
          dateObj: nextDate,
          countdown: Utils.getCountdown(nextDate),
          color: '#90A4AE',
          icon: '📌'
        });
      }
    }

    // 按时间排序
    events.sort((a, b) => a.dateObj - b.dateObj);
    return events;
  },

  /**
   * 获取最近的下一个事件（用于卡片预览）
   */
  getNextUpcomingEvent(contact, maxDays = 365) {
    const events = this.getUpcomingEvents(contact, maxDays);
    return events[0] || null;
  }
};

/* ============================================
   AI 建议引擎（偏好感知 + 本地降级 + 双向数据供给）
   
   设计原则：
   - 本地 _buildSuggestion()：纯模板兜底（无网络/LLM 时使用）
   - buildContextForLLM()：打包联系人+用户画像数据交给 LLM 做智能双向匹配
   - 双向匹配逻辑由 LLM 自主决定，不硬编码函数
   ============================================ */
const SuggestionEngine = {

  /**
   * 生成智能建议（本地模式：基于模板的降级建议）
   * @param {Array} contacts - 联系人列表
   * @param {number} daysAhead - 天数范围
   * @returns {Array} 建议列表
   */
  generateSuggestions(contacts, daysAhead = 7) {
    const suggestions = [];
    const now = new Date();
    const maxDate = new Date(now.getTime() + daysAhead * 86400000);

    for (const contact of contacts) {
      const attrs = contact.attrs || {};
      const events = AnniversaryEngine.getUpcomingEvents(contact, daysAhead);

      for (const event of events) {
        if (event.dateObj > maxDate) continue;
        const suggestion = this._buildSuggestion(contact, event, attrs);
        suggestions.push(suggestion);
      }
    }

    suggestions.sort((a, b) => a.daysUntil - b.daysUntil);
    return suggestions;
  },

  /**
   * 🆕 为 LLM 构建双向上下文数据
   * 将联系人的即将到来事件 + 联系人偏好 + 用户画像打包，
   * 让 LLM 自主做双向匹配分析。
   *
   * @param {Object} options - { contacts, daysAhead?, scenario?, targetName? }
   * @returns {Object} { events: [], contactDataMap: {}, userProfile: {}, summary: string }
   */
  buildContextForLLM(options = {}) {
    const {
      contacts,
      daysAhead = 7,
      scenario = 'general',
      targetContactName = null
    } = options;

    // 1. 筛选目标联系人
    let targetContacts = contacts;
    if (targetContactName) {
      const q = targetContactName.toLowerCase().trim();
      targetContacts = contacts.filter(c => c.name.toLowerCase().includes(q));
    }

    // 2. 收集事件 + 属性
    const events = [];
    const contactDataMap = {};  // name → { attrs, avatar, id }

    for (const c of targetContacts) {
      const cEvents = AnniversaryEngine.getUpcomingEvents(c, daysAhead);
      for (const e of cEvents) {
        events.push({
          ...e,
          contactName: c.name,
          contactId: c.id
        });
      }
      contactDataMap[c.name] = {
        attrs: c.attrs || {},
        avatar: c.avatar || c.name.charAt(0),
        id: c.id
      };
    }

    // 3. 获取用户画像
    const userProfile = Storage.getUserProfile();

    // 4. 生成摘要文本（帮助 LLM 快速理解全貌）
    const eventSummary = events.map(e =>
      `${e.label} (${e.countdown})`
    ).join('、') || '近期无特殊事件';

    return {
      events,
      contactDataMap,
      userProfile: userProfile.attrs || {},
      scenario,
      summary: eventSummary
    };
  },

  /**
   * 构建单条建议（本地模板降级用）
   */
  _buildSuggestion(contact, event, attrs) {
    const baseSuggestion = {
      contactId: contact.id,
      contactName: contact.name,
      contactAvatar: contact.avatar || contact.name.charAt(0),
      eventType: event.key,
      eventName: event.label,
      eventDate: event.dateStr,
      daysUntil: Math.ceil((event.dateObj - new Date()) / 86400000),
      color: event.color,
      icon: event.icon
    };

    switch (event.type) {
      case 'BIRTHDAY':
        const favoriteFood = this._findPref(attrs, ['喜欢', 'food', '食物']);
        const favoriteFlower = this._findPref(attrs, ['花', 'flower', '鲜花']);
        baseSuggestion.advice = favoriteFood ?
          `TA 喜欢${favoriteFood}，可以准备相关的蛋糕 🎂` :
          favoriteFlower ? `TA 喜欢${favoriteFlower}，送花吧 🌸` : '别忘了准备礼物和蛋糕！';
        baseSuggestion.actionText = `准备生日惊喜`;
        break;

      case 'RELATION_START':
        baseSuggestion.advice = `又一个值得庆祝的日子！`;
        baseSuggestion.actionText = `计划一次特别的约会`;
        break;

      case 'ANNIVERSARY':
        baseSuggestion.advice = `重要的纪念日到了`;
        baseSuggestion.actionText = `安排一场纪念活动`;
        break;

      default:
        baseSuggestion.advice = `记住这个特别的日子`;
        baseSuggestion.actionText = `提前做好准备`;
    }

    return baseSuggestion;
  },

  /** 从属性中查找匹配偏好的值 */
  _findPref(attrs, keywords) {
    if (!attrs) return null;
    for (const [key, value] of Object.entries(attrs)) {
      const k = key.toLowerCase();
      for (const kw of keywords) {
        if (k.includes(kw.toLowerCase())) {
          return Array.isArray(value) ? value[0] : value;
        }
      }
    }
    return null;
  },

  /**
   * 本地降级建议模板（无 LLM 时使用）
   */
  getFallbackSuggestions(contacts) {
    return [
      { text: '💡 提示：记得关注即将到来的特殊日期', priority: 1 },
      { text: '🎁 小建议：提前准备礼物总是好的选择', priority: 2 },
      { text: '💌 不妨给 TA 写张卡片表达心意', priority: 3 }
    ];
  }
};
