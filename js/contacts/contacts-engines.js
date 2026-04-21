/* ============================================
   MatterDays - Contacts Engines Module
   
   包含两个独立引擎：
   
   1. AnniversaryEngine（纪念日计算引擎）
      - 扫描联系人日期属性并分类
      - 推算下一个生日/年度循环日期
      - 获取即将到来的事件（含里程碑检测）
   
   2. SuggestionEngine（AI 建议引擎）
      - 本地模式：基于模板的降级建议
      - LLM 模式：buildContextForLLM() 打包双向上下文
      - 偏好感知 + 降级兜底
   
   依赖：contacts.js (ContactManager常量), storage.js, utils.js
   ============================================ */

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
   * 为 LLM 构建双向上下文数据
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
