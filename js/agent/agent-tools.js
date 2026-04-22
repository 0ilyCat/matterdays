/* ============================================
   MatterDays - Agent Tools Module
   
   职责：Chat Mode 的 6 个 Function Calling 工具实现
     - _dispatchToolCall：工具分发器
     - _tcCreateSchedule：创建日程
     - _tcQueryContacts：查询联系人
     - _tcUpsertContactAttr：更新联系人属性
     - _tcMemorizeContactInfo：批量记忆联系人信息
     - _tcGetContactSuggestion：获取社交建议
     - _tcUpdateUserProfile：更新用户画像
   
   依赖：agent.js (核心), storage.js, schedule.js, contacts-engines.js
   ============================================ */

/* ========================================
   工具分发器（挂载到 Agent）
   ======================================== */

/**
 * ★ 工具分发器
 * 根据 tool_name 分发到对应 handler
 */
Agent._dispatchToolCall = async function(toolName, args) {
  switch (toolName) {
    case 'create_schedule':
      return this._tcCreateSchedule(args);
    case 'query_contacts':
      return this._tcQueryContacts(args);
    case 'upsert_contact_attr':
      return this._tcUpsertContactAttr(args);
    case 'memorize_contact_info':
      return this._tcMemorizeContactInfo(args);
    case 'get_contact_suggestion':
      return this._tcGetContactSuggestion(args);
    case 'update_user_profile':
      return this._tcUpdateUserProfile(args);
    default:
      return { error: `未知工具: ${toolName}` };
  }
};

// ----- 各工具实现 -----

/**
 * 创建日程
 */
Agent._tcCreateSchedule = function(args) {
  try {
    const schedule = ScheduleManager.add({
      title: args.title || '新日程',
      datetime: args.datetime || new Date().toISOString(),
      priority: args.priority || 'medium',
      type: args.type || 'other',
      icon: args.icon || '📌',
      source: args.source || 'AI 对话创建',
      description: args.description || ''
    });

    // 自动刷新相关视图
    setTimeout(() => {
      if (typeof Dashboard !== 'undefined') {
        Dashboard.refresh();
        Dashboard.refreshAIInsight(); // 新增日程后重新生成 AI 提醒
      }
      if (typeof Calendar !== 'undefined') Calendar.refresh();
    }, 100);

    return { success: true, action: 'created_schedule', scheduleId: schedule.id, title: args.title };

  } catch (e) {
    return { success: false, error: e.message };
  }
};

/**
 * 查询联系人
 */
Agent._tcQueryContacts = function(args) {
  const results = Storage.searchContacts(args.query || '');

  if (results.length === 0) {
    return { found: false, message: '未找到匹配的联系人', query: args.query };
  }

  return {
    found: true,
    count: results.length,
    contacts: results.map(c => ({
      id: c.id, name: c.name, avatar: c.avatar || c.name.charAt(0),
      relationship: c.attrs?.relationship || '', attrs: c.attrs || {}, updatedAt: c.updatedAt
    }))
  };
};

/**
 * 更新联系人属性（支持合并/覆盖模式）
 */
Agent._tcUpsertContactAttr = function(args) {
  const { contactId, attrs, mergeMode = true } = args;

  if (!contactId || !attrs) {
    return { success: false, message: '缺少必要参数 contactId 或 attrs' };
  }

  const existing = Storage.findContactById(contactId);
  if (!existing) {
    return { success: false, message: '未找到该联系人' };
  }

  if (mergeMode) {
    const mergedAttrs = { ...(existing.attrs || {}) };
    for (const [key, value] of Object.entries(attrs)) {
      if (key in mergedAttrs && Array.isArray(mergedAttrs[key])) {
        if (!mergedAttrs[key].includes(value)) mergedAttrs[key].push(value);
      } else {
        mergedAttrs[key] = value;
      }
    }
    Storage.updateContact(contactId, { attrs: mergedAttrs });
    return { success: true, action: 'updated', contactId, updatedKeys: Object.keys(attrs) };
  } else {
    Storage.updateContact(contactId, { attrs });
    return { success: true, action: 'replaced', contactId, updatedKeys: Object.keys(attrs) };
  }
};

/**
 * 批量记忆联系人信息
 */
Agent._tcMemorizeContactInfo = function(args) {
  if (!args.contacts || args.contacts.length === 0) {
    return { success: false, message: '无记忆数据' };
  }

  const result = Storage.batchUpsertContacts(args.contacts);
  console.log('[Memorize]', result);

  return {
    success: true,
    created: result.created,
    updated: result.updated,
    skipped: result.skipped,
    contacts: args.contacts.map(c => ({ name: c.name, keys: Object.keys(c.attrs || {}) }))
  };
};

/**
 * 获取社交建议（双向上下文）
 */
Agent._tcGetContactSuggestion = function(args) {
  const daysAhead = Math.min(args.daysAhead || 7, 30);
  const contacts = Storage.getContacts();

  // 使用 SuggestionEngine 打包双向上下文给 LLM
  const context = SuggestionEngine.buildContextForLLM({
    contacts,
    daysAhead,
    scenario: args.scenario || 'general',
    targetContactName: args.targetContactName || null
  });

  // 同时返回建议引擎的事件数据和用户画像
  return {
    events: context.events,
    contactDataMap: context.contactDataMap,
    userProfile: context.userProfile,
    scenario: context.scenario,
    summary: context.summary,
    totalEvents: context.events.length,
    message: context.events.length > 0
      ? `找到 ${context.events.length} 个即将到来的事件，结合双方偏好给出建议`
      : '近期暂无特殊事件'
  };
};

/**
 * 更新用户画像属性
 */
Agent._tcUpdateUserProfile = function(args) {
  const { attrs, mergeMode = true, isPassive = false } = args;

  if (!attrs || Object.keys(attrs).length === 0) {
    return { success: false, message: '无画像数据' };
  }

  const ok = Storage.updateUserProfileAttrs(attrs, mergeMode);

  if (ok) {
    // 更新 UI 展示
    this.renderUserProfileSummary();

    return {
      success: true,
      action: isPassive ? 'passively_memorized' : 'explicitly_updated',
      updatedKeys: Object.keys(attrs),
      isPassive
    };
  }

  return { success: false, error: '存储失败' };
};
