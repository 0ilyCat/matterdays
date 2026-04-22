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
    WEATHER_LOCATION: 'matterdays_weather_location',
    CONTACTS: 'matterdays_contacts',
    USER_PROFILE: 'matterdays_user_profile',   // 🆕 用户自身画像
    CHAT_SESSIONS: 'matterdays_chat_sessions', // 🆕 Chat 会话历史
    MOCK_EMAILS: 'matterdays_mock_emails',     // 🆕 邮件中心示例邮件
    IMPORTED_EMAILS: 'matterdays_imported_emails' // 🆕 已导入邮件 ID 记录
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
      contacts: this.getContacts(),
      userProfile: this.getUserProfile(),   // 🆕 包含用户画像
      exportedAt: new Date().toISOString()
    }, null, 2);
  },

  /* ========================================
     联系人存储方法（社交联系人模块）
     ======================================== */

  /**
   * 读取联系人列表
   */
  getContacts() {
    try {
      const data = localStorage.getItem(this.KEYS.CONTACTS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Storage.getContacts error:', e);
      return [];
    }
  },

  /**
   * 保存联系人列表
   */
  saveContacts(contacts) {
    try {
      localStorage.setItem(this.KEYS.CONTACTS, JSON.stringify(contacts));
      return true;
    } catch (e) {
      console.error('Storage.saveContacts error:', e);
      return false;
    }
  },

  /**
   * 添加单个联系人
   */
  addContact(contact) {
    const contacts = this.getContacts();
    contacts.push(contact);
    return this.saveContacts(contacts);
  },

  /**
   * 更新单个联系人
   */
  updateContact(id, updates) {
    const contacts = this.getContacts();
    const index = contacts.findIndex(c => c.id === id);
    if (index === -1) return false;
    contacts[index] = { ...contacts[index], ...updates, updatedAt: new Date().toISOString() };
    return this.saveContacts(contacts);
  },

  /**
   * 删除单个联系人
   */
  deleteContact(id) {
    const contacts = this.getContacts();
    const filtered = contacts.filter(c => c.id !== id);
    return this.saveContacts(filtered);
  },

  /**
   * 根据 ID 查找联系人
   */
  findContactById(id) {
    const contacts = this.getContacts();
    return contacts.find(c => c.id === id) || null;
  },

  /**
   * 模糊搜索联系人（按名称或属性值）
   */
  searchContacts(query) {
    if (!query) return this.getContacts();
    const q = query.toLowerCase().trim();
    return this.getContacts().filter(c =>
      c.name.toLowerCase().includes(q) ||
      Object.entries(c.attrs || {}).some(([k, v]) =>
        k.toLowerCase().includes(q) || String(v).toLowerCase().includes(q)
      )
    );
  },

  /**
   * 批量写入/更新联系人（被动记忆用）
   * @param {Array} ops - [{name, action, attrs, confidence, source_context}]
   * @returns {Object} {created, updated, skipped}
   */
  batchUpsertContacts(ops) {
    let created = 0, updated = 0, skipped = 0;
    const contacts = this.getContacts();

    for (const op of ops) {
      if (!op.name || !op.attrs || Object.keys(op.attrs).length === 0) {
        skipped++;
        continue;
      }

      // 模糊匹配已有联系人
      let contact = null;
      const nameLower = op.name.toLowerCase();
      const matchIndex = contacts.findIndex(c =>
        c.name.toLowerCase() === nameLower ||
        c.name.toLowerCase().includes(nameLower) ||
        nameLower.includes(c.name.toLowerCase())
      );

      if (matchIndex !== -1 && op.action !== 'create') {
        // 更新已有联系人
        contact = contacts[matchIndex];
        // 智能合并属性
        for (const [key, value] of Object.entries(op.attrs)) {
          if (key in contact.attrs) {
            // 同一属性智能合并：数组追加或带时间戳追加
            if (Array.isArray(contact.attrs[key])) {
              if (!contact.attrs[key].includes(value)) {
                contact.attrs[key].push(value);
              }
            } else if (contact.attrs[key] !== value) {
              // 保留两者，新 key 带时间后缀
              const ts = new Date().toISOString().slice(0, 10);
              contact.attrs[`${key}(${ts})`] = value;
            }
          } else {
            contact.attrs[key] = value;
          }
        }
        contact.updatedAt = new Date().toISOString();
        updated++;
      } else {
        // 新建联系人
        const now = new Date().toISOString();
        contact = {
          id: Utils.generateId(),
          name: op.name,
          avatar: op.name.charAt(0),
          attrs: { ...op.attrs },
          createdAt: now,
          updatedAt: now,
          _confidence: op.confidence,
          _sourceContext: op.source_context
        };
        contacts.push(contact);
        created++;
      }

      if (matchIndex !== -1 && op.action !== 'create') {
        contacts[matchIndex] = contact;
      }
    }

    this.saveContacts(contacts);
    return { created, updated, skipped };
  },

  /* ========================================
     🆕 用户自身画像（UserProfile）存储方法
     ======================================== */

  /**
   * 获取用户画像
   * @returns {Object} { attrs: {...}, createdAt: string, updatedAt: string }
   */
  getUserProfile() {
    try {
      const data = localStorage.getItem(this.KEYS.USER_PROFILE);
      if (data) return JSON.parse(data);
      return { attrs: {}, createdAt: null, updatedAt: null };
    } catch (e) {
      console.error('Storage.getUserProfile error:', e);
      return { attrs: {}, createdAt: null, updatedAt: null };
    }
  },

  /** 保存完整用户画像（覆盖） */
  saveUserProfile(profile) {
    try {
      const now = new Date().toISOString();
      const data = {
        attrs: profile.attrs || {},
        createdAt: profile.createdAt || now,
        updatedAt: now
      };
      localStorage.setItem(this.KEYS.USER_PROFILE, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('Storage.saveUserProfile error:', e);
      return false;
    }
  },

  /**
   * 更新用户画像属性（智能合并）
   * @param {Object} newAttrs - 要合并的属性键值对
   * @param {boolean} mergeMode - true=合并(默认), false=替换全部
   */
  updateUserProfileAttrs(newAttrs, mergeMode = true) {
    try {
      const profile = this.getUserProfile();
      if (mergeMode) {
        for (const [key, value] of Object.entries(newAttrs)) {
          if (key in profile.attrs && profile.attrs[key] !== value) {
            // 同 key 不同值 → 带时间戳保留两者
            const ts = new Date().toISOString().slice(0, 10);
            profile.attrs[`${key}(${ts})`] = value;
          } else {
            profile.attrs[key] = value;
          }
        }
      } else {
        profile.attrs = { ...newAttrs };
      }
      return this.saveUserProfile(profile);
    } catch (e) {
      console.error('Storage.updateUserProfileAttrs error:', e);
      return false;
    }
  },

  /**
   * 获取用户画像摘要文本（供 LLM System Prompt 用，控制 token 消耗）
   * @returns {string} 如 "喜欢的食物：日料、火锅；过敏原：海鲜"
   */
  getUserProfileSummary() {
    const profile = this.getUserProfile();
    const attrs = profile.attrs || {};
    if (Object.keys(attrs).length === 0) return '暂无画像数据';
    const parts = [];
    for (const [key, value] of Object.entries(attrs)) {
      const val = Array.isArray(value) ? value.join('、') : value;
      parts.push(`${key}：${val}`);
    }
    return parts.join('；');
  },

  /** 清空用户画像 */
  clearUserProfile() {
    localStorage.removeItem(this.KEYS.USER_PROFILE);
  },

  /* ========================================
     🆕 Chat Session 持久化方法
     ======================================== */

  /**
   * 获取所有会话列表
   * @returns {Array} [{id, title, updatedAt, messages:[{role,content}]}]
   */
  getChatSessions() {
    try {
      const data = localStorage.getItem(this.KEYS.CHAT_SESSIONS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Storage.getChatSessions error:', e);
      return [];
    }
  },

  /**
   * 保存所有会话列表
   */
  _saveChatSessions(sessions) {
    try {
      localStorage.setItem(this.KEYS.CHAT_SESSIONS, JSON.stringify(sessions));
      return true;
    } catch (e) {
      console.error('Storage._saveChatSessions error:', e);
      return false;
    }
  },

  /**
   * 保存单个会话（覆盖更新）
   * @param {Object} session - {id, title, updatedAt, messages}
   */
  saveChatSession(session) {
    const sessions = this.getChatSessions();
    const index = sessions.findIndex(s => s.id === session.id);
    if (index !== -1) {
      sessions[index] = session;
    } else {
      sessions.unshift(session); // 新会话插入最前
    }
    return this._saveChatSessions(sessions);
  },

  /**
   * 删除单个会话
   */
  deleteChatSession(sessionId) {
    const sessions = this.getChatSessions().filter(s => s.id !== sessionId);
    return this._saveChatSessions(sessions);
  },

  /**
   * 生成新会话 ID
   */
  createChatSessionId() {
    return 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }
};
