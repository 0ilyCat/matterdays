/* ============================================
   MatterDays - Agent Profile Module
   
   职责：
     - UserProfile 编辑（打开/关闭/添加/保存/渲染）
     - Schedule Mode 被动记忆后置钩子
     - 遗留 handler（Schedule Mode 下的联系人操作）
     - 记忆提示 UI
   
   依赖：agent.js (核心), storage.js, llm.js
   ============================================ */

/* ========================================
   UserProfile 编辑
   ======================================== */

Agent.openUserProfileEdit = function() {
  const modal = document.getElementById('user-profile-modal');
  const body = document.getElementById('user-profile-edit-body');
  const listEl = document.getElementById('profile-attrs-list');
  if (!modal || !body || !listEl) return;

  const profile = Storage.getUserProfile();
  const attrs = profile.attrs || {};

  // 渲染现有属性行
  if (Object.keys(attrs).length > 0) {
    listEl.innerHTML = Object.entries(attrs).map(([key, value]) => `
      <div class="attr-row" data-key="${this._escapeHtml(key)}">
        <span class="attr-row-dot" style="background:#FF6B9D"></span>
        <input type="text" class="attr-row-key llm-input" value="${this._escapeHtml(key)}" placeholder="属性名" />
        <input type="text" class="attr-row-value llm-input" value="${Array.isArray(value)?value.join(', '):this._escapeHtml(String(value))}" placeholder="属性值" />
        <button type="button" class="attr-delete-btn" onclick="this.closest('.attr-row').remove()" title="删除">×</button>
      </div>
    `).join('');
  } else {
    listEl.innerHTML = '<p style="color:var(--text-muted);font-size:13px;text-align:center;padding:16px 0;">暂无档案数据，开始添加吧~</p>';
  }

  modal.classList.remove('hidden');
};

Agent.closeUserProfileEdit = function() {
  const modal = document.getElementById('user-profile-modal');
  if (modal) modal.classList.add('hidden');
};

Agent.addProfileAttr = function() {
  const keyEl = document.getElementById('profile-new-key');
  const valEl = document.getElementById('profile-new-value');
  if (!keyEl || !valEl) return;

  const key = keyEl.value.trim();
  const val = valEl.value.trim();
  if (!key || !val) { Reminder.showToast('请填写属性名和值', 'warning'); return; }

  const listEl = document.getElementById('profile-attrs-list');
  if (!listEl) return;

  const row = document.createElement('div');
  row.className = 'attr-row';
  row.innerHTML = `
    <span class="attr-row-dot" style="background:#FF6B9D"></span>
    <input type="text" class="attr-row-key llm-input" value="${this._escapeHtml(key)}" placeholder="属性名" />
    <input type="text" class="attr-row-value llm-input" value="${this._escapeHtml(val)}" placeholder="属性值" />
    <button type="button" class="attr-delete-btn" onclick="this.closest('.attr-row').remove()" title="删除">×</button>
  `;
  listEl.appendChild(row);

  keyEl.value = ''; valEl.value = ''; keyEl.focus();
};

Agent.saveProfileFromModal = function() {
  const rows = document.querySelectorAll('#profile-attrs-list .attr-row');
  const attrs = {};
  rows.forEach(row => {
    const key = row.querySelector('.attr-row-key')?.value?.trim();
    const val = row.querySelector('.attr-row-value')?.value?.trim();
    if (key && val) attrs[key] = val;
  });

  Storage.saveUserProfile({ attrs });
  this.renderUserProfileSummary();
  this.closeUserProfileEdit();
  Reminder.showToast('✅ 我的档案已更新', 'success');
};

/**
 * 渲染用户画像摘要标签（Chat Panel 顶部 + Contacts 页面）
 */
Agent.renderUserProfileSummary = function() {
  const tagsEl = document.getElementById('user-profile-tags');
  if (!tagsEl) return;

  const profile = Storage.getUserProfile();
  const attrs = profile.attrs || {};

  if (Object.keys(attrs).length === 0) {
    tagsEl.innerHTML = '<span class="profile-empty-hint">点击"编辑"添加你的喜好和习惯~</span>';
    return;
  }

  const entries = Object.entries(attrs).slice(0, 8);
  tagsEl.innerHTML = entries.map(([key, val]) =>
    `<span class="profile-tag"><strong>${this._escapeHtml(key)}</strong>: ${this._escapeHtml(Array.isArray(val)?val.join(','):String(val))}</span>`
  ).join('');
};

/* ========================================
   Schedule Mode: 被动记忆（原有功能）
   ======================================== */

/**
 * Schedule Mode 专用被动记忆钩子
 * 分析完成后检测文本中是否包含需要记住的人物信息
 */
Agent._passiveMemoryHook = async function(userMessage) {
  if (typeof LLM === 'undefined' || !LLM.isConfigured()) return null;

  const memoryKeywords = /喜欢|爱(好|吃|看|玩|听)|讨厌|过敏|害怕|生日|认识|在一起|交往|恋爱|约会|纪念|订婚|结婚|关系|朋友|同学|家人|爸妈|哥哥|姐姐|弟弟|妹妹|男女|朋友|同事|老板|老师|职业|工作|公司|学校|地址|身高|体重|星座|性格|擅长|拿手|常吃|常用|爱好|兴趣|备注|注意|重要|禁忌|不能|不要|TA|他|她|小美|小明|女朋友|男朋友|老婆|老公|对象|闺蜜|基友/;
  if (!memoryKeywords.test(userMessage)) return null;

  try {
    const contacts = Storage.getContacts();
    const contactsSummary = contacts.length > 0
      ? contacts.map(c => `- ${c.name} (${Object.keys(c.attrs || {}).length}个属性)`).join('\n')
      : '暂无联系人';

    const systemPrompt = LLM.CONTACT_SYSTEM_PROMPT
      .replace('{CURRENT_TIME}', Utils.formatDateTime(new Date()))
      .replace('{CONTACTS_LIST}', contactsSummary || '暂无联系人');

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: `【请分析这条消息中是否需要记住的人物信息】\n\n用户消息："${userMessage}"\n\n如果包含人物相关信息，请调用 memorize_contact_info 工具记录。如果不包含，不需要调用任何工具，直接回复"无需记忆"。` }
    ];

    const settings = LLM.getSettings();
    let baseUrl = settings.baseUrl.replace(/\/+$/, '');

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${settings.apiKey}` },
      body: JSON.stringify({
        model: settings.model || 'qwen-plus', messages,
        tools: [LLM.TOOL_MEMORIZE_CONTACT_INFO], temperature: 0.1, max_tokens: 512
      })
    });

    if (!response.ok) return null;

    const data = await response.json();
    const toolCalls = data.choices?.[0]?.message?.tool_calls;

    if (toolCalls && toolCalls.length > 0) {
      for (const tc of toolCalls) {
        if (tc.function?.name === 'memorize_contact_info') {
          try {
            const args = JSON.parse(tc.function.arguments);
            if (args.contacts && args.contacts.length > 0) {
              const result = Storage.batchUpsertContacts(args.contacts);
              return args.contacts.map(c => ({ name: c.name, attrs: Object.keys(c.attrs || {}), hint: `📝 已记住关于「${c.name}」的信息` }));
            }
          } catch (parseErr) { console.warn('PassiveMemory parse error:', parseErr); }
        }
      }
    }
    return null;
  } catch (e) {
    console.warn('[PassiveMemory] hook error:', e.message);
    return null;
  }
};

/* ========================================
   遗留 Handler（Schedule Mode 下被动记忆用到的联系人操作）
   ======================================== */

Agent._handleContactQuery = function(params) {
  const results = Storage.searchContacts(params.query || '');
  if (results.length === 0) return { found: false, message: '未找到匹配的联系人' };
  return { found: true, contacts: results.map(c => ({ id: c.id, name: c.name, avatar: c.avatar || c.name.charAt(0), relationship: c.attrs?.relationship || '', attrs: c.attrs || {}, updatedAt: c.updatedAt })) };
};

Agent._handleContactUpsert = function(params) {
  const { contactId, attrs, mergeMode = true } = params;
  if (!contactId || !attrs) return { success: false, message: '缺少必要参数' };
  const existing = Storage.findContactById(contactId);
  if (!existing) return { success: false, message: '未找到该联系人' };
  if (mergeMode) {
    const mergedAttrs = { ...(existing.attrs || {}) };
    for (const [key, value] of Object.entries(attrs)) {
      if (key in mergedAttrs && Array.isArray(mergedAttrs[key])) { if (!mergedAttrs[key].includes(value)) mergedAttrs[key].push(value); }
      else { mergedAttrs[key] = value; }
    }
    Storage.updateContact(contactId, { attrs: mergedAttrs });
    return { success: true, action: 'updated', contactId, updatedAttrs: mergedAttrs };
  }
  Storage.updateContact(contactId, { attrs });
  return { success: true, action: 'replaced', contactId, updatedAttrs: attrs };
};

Agent._handleContactSuggestion = function(params) {
  const daysAhead = Math.min(params.daysAhead || 7, 30);
  const suggestions = ContactManager.getSuggestions(daysAhead);
  if (suggestions.length === 0) return { events: [], fallback: SuggestionEngine.getFallbackSuggestions(), message: '近期暂无特别事件' };
  return { events: suggestions, total: suggestions.length, message: `发现 ${suggestions.length} 个即将到来的重要日子` };
};

/**
 * 在结果卡片下方显示被动记忆提示
 */
Agent._showMemoryHints = function(hints) {
  if (!hints || hints.length === 0) return;
  const resultCard = document.getElementById('result-card');
  if (resultCard) {
    const hintsContainer = document.createElement('div');
    hintsContainer.className = 'memory-hints-container';
    hintsContainer.innerHTML = `
      <div style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--glass-border);">
        <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">🧠 AI 记忆助手</div>
        ${hints.map(h => `<div class="memory-hint"><span>${h.hint}</span></div>`).join('')}
      </div>`;
    resultCard.appendChild(hintsContainer);
  }
};
