/* ============================================
   MatterDays - Agent Engine V2
   双模式 AI 助手：
     - Schedule Mode: 文本→日程提取（原有功能）
     - Chat Mode: 多轮对话 + 6 个 FC 工具（🆕）
   ============================================ */

const Agent = {
  // ===== 状态 =====
  currentResult: null,
  isAnalyzing: false,
  currentMode: 'schedule',       // 'schedule' | 'chat'
  chatHistory: [],               // 对话历史 [{role, content}]
  isChatProcessing: false,        // Chat 防重复提交
  currentSessionId: null,         // 🆕 当前会话 ID

  // 示例文本（Schedule Mode 用）
  exampleTexts: [
    `感谢你对拼多多集团-PDD校园招聘的关注与支持，我们的HR正在进行简历评估，我们注意到您的简历中有一些与客户端研发工程师等岗位相关的经验/技能，我们认为这可能是一个更好的匹配。
请同学通过点击链接，查看相关岗位的职责介绍，并在2026-04-21 00:00:00（回复截止时间）确认是否愿意转投新岗位，谢谢配合~
感谢你考虑我们的建议，期待你的答复！
拼多多集团-PDD校招`,

    `亲爱的同学你好：
腾讯2026暑期实习面试通知
面试时间：2026年4月23日 下午14:30
面试形式：腾讯会议视频面试
面试岗位：前端开发工程师
请提前5分钟进入会议室，准备好身份证件。
腾讯校招团队`,

    `【会议提醒】
产品需求评审会议
时间：2026-04-25 10:00-11:30
地点：会议室A302（线上同步腾讯会议）
参会人：产品组全员
请提前阅读PRD文档，准备好讨论意见。
产品经理小王`,

    `Hi 同学，
恭喜你通过美团笔试！
你的技术面试安排如下：
日期：2026年4月28日（周二）
时间：上午10:00
面试官：美团技术团队
形式：视频面试（链接稍后发送）
请确保网络稳定，提前调试设备。
美团校园招聘`
  ],

  /* ========================================
     模式切换 🆕
     ======================================== */

  /**
   * 切换 Agent 模式
   */
  switchMode(mode) {
    if (this.currentMode === mode) return;
    this.currentMode = mode;

    // 更新 Tab 样式
    document.querySelectorAll('.agent-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    // 切换面板
    document.getElementById('agent-schedule-panel').classList.toggle('hidden', mode !== 'schedule');
    document.getElementById('agent-chat-panel').classList.toggle('hidden', mode !== 'chat');

    if (mode === 'chat') {
      // 进入 Chat Mode 时初始化/恢复会话
      this.initChatSession();
      // 渲染用户档案摘要
      this.renderUserProfileSummary();
      // 聚焦输入框
      setTimeout(() => document.getElementById('chat-input')?.focus(), 100);
    }
  },

  /* ========================================
     🆕 Chat Session 会话管理
     ======================================== */

  /**
   * 进入 Agent 视图时调用：初始化/恢复当前会话
   * 读取 localStorage 中的最新会话，加载历史消息到 UI
   */
  initChatSession() {
    // 重置处理状态，防止切走后卡死
    this._resetChatProcessing();

    // 读取最近一次会话
    const sessions = Storage.getChatSessions();
    if (sessions.length > 0) {
      this.currentSessionId = sessions[0].id;
      this.chatHistory = sessions[0].messages || [];
    } else {
      // 无历史会话，生成新会话
      this._newChatSession();
    }

    this._renderChatMessages();
    this._updateSessionTitleUI();
  },

  /**
   * 内部：创建新会话（内存 + localStorage）
   */
  _newChatSession() {
    this.currentSessionId = Storage.createChatSessionId();
    this.chatHistory = [];
    this._saveCurrentSession('新对话');
    this._updateSessionTitleUI();
  },

  /**
   * 启动新会话（公开方法，供按钮调用）
   */
  newSession() {
    this._newChatSession();
    this._renderChatMessages();
    this._updateSessionTitleUI();
    Reminder.showToast('✨ 已开启新对话', 'info');
  },

  /**
   * 清空当前会话历史（不删除会话本身）
   */
  clearCurrentSession() {
    if (!this.currentSessionId) return;
    this.chatHistory = [];
    this._saveCurrentSession('新对话');
    this._renderChatMessages();
    Reminder.showToast('🗑️ 当前对话已清空', 'info');
  },

  /**
   * 保存当前会话到 localStorage
   * @param {string} titleHint - 会话标题提示（默认取首条用户消息）
   */
  _saveCurrentSession(titleHint) {
    if (!this.currentSessionId) return;

    // 自动生成标题：取第一条用户消息的前20字
    let title = titleHint;
    if (!title || title === '新对话') {
      const firstUserMsg = this.chatHistory.find(m => m.role === 'user');
      title = firstUserMsg
        ? firstUserMsg.content.substring(0, 20) + (firstUserMsg.content.length > 20 ? '…' : '')
        : '新对话';
    }

    Storage.saveChatSession({
      id: this.currentSessionId,
      title,
      updatedAt: new Date().toISOString(),
      messages: this.chatHistory
    });
  },

  /**
   * 渲染聊天消息列表（从内存恢复 UI）
   */
  _renderChatMessages() {
    const container = document.getElementById('chat-messages');
    if (!container) return;

    container.innerHTML = '';

    if (this.chatHistory.length === 0) {
      // 显示欢迎消息
      container.innerHTML = `
        <div class="chat-welcome">
          <div class="chat-avatar bot">🤖</div>
          <div class="chat-bubble bot">
            <p>你好！我是小温 🌡️，你的智能日程与社交助手。</p>
            <p>我可以帮你：</p>
            <ul class="chat-capabilities">
              <li>📅 从文本中提取并创建日程</li>
              <li>👥 查询/记录联系人信息</li>
              <li>💡 生成个性化社交建议</li>
              <li>🧠 记住重要的人和事</li>
            </ul>
            <p>试试问问我吧~</p>
          </div>
        </div>`;
    } else {
      // 恢复历史消息
      for (const msg of this.chatHistory) {
        if (msg.role === 'user') {
          const div = document.createElement('div');
          div.className = 'chat-message user-msg';
          div.innerHTML = `<div class="chat-bubble user">${this._escapeHtml(msg.content)}</div>`;
          container.appendChild(div);
        } else if (msg.role === 'assistant' && msg.content) {
          const div = document.createElement('div');
          div.className = 'chat-message bot-msg';
          div.innerHTML = `
            <div class="chat-avatar bot">🤖</div>
            <div class="chat-bubble bot">${this._formatBotMessage(msg.content)}</div>`;
          container.appendChild(div);
        }
        // 跳过 tool 角色消息（不出现在 UI）
      }
    }

    this._scrollChatBottom();
  },

  /**
   * 更新会话标题 UI
   */
  _updateSessionTitleUI() {
    const titleEl = document.getElementById('chat-session-title');
    if (!titleEl) return;

    const sessions = Storage.getChatSessions();
    const current = sessions.find(s => s.id === this.currentSessionId);
    titleEl.textContent = current?.title || '新对话';
  },

  /**
   * 强制重置处理状态（切换页面时调用，防止卡死）
   */
  _resetChatProcessing() {
    this.isChatProcessing = false;
    this._showTyping(false);
  },

  /* ========================================
     Schedule Mode（原有功能，完全保留）
     ======================================== */

  loadExample() {
    const textarea = document.getElementById('agent-input');
    const example = this.exampleTexts[Math.floor(Math.random() * this.exampleTexts.length)];
    textarea.value = example;
    textarea.focus();
    Reminder.showToast('📝 已加载示例文本，点击"开始分析"查看效果', 'info');
  },

  async pasteFromClipboard() {
    const textarea = document.getElementById('agent-input');
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        textarea.value = text;
        textarea.focus();
        Reminder.showToast('📋 已从剪贴板粘贴内容', 'success');
      } else {
        Reminder.showToast('⚠️ 剪贴板为空', 'warning');
      }
    } catch (e) {
      Reminder.showToast('💡 请手动 Ctrl+V 粘贴（浏览器可能限制了剪贴板访问）', 'info');
      textarea.focus();
    }
  },

  async startAnalysis() {
    const textarea = document.getElementById('agent-input');
    const text = textarea.value.trim();

    if (!text) {
      Reminder.showToast('⚠️ 请先输入或粘贴文本内容', 'warning');
      return;
    }

    if (this.isAnalyzing) return;
    this.isAnalyzing = true;

    const analysisCard = document.getElementById('analysis-card');
    const resultCard = document.getElementById('result-card');
    const processEl = document.getElementById('analysis-process');
    const btnAnalyze = document.getElementById('btn-analyze');

    analysisCard.classList.remove('hidden');
    resultCard.classList.add('hidden');
    processEl.innerHTML = '';
    btnAnalyze.disabled = true;
    btnAnalyze.innerHTML = '<span class="scan-spinner" style="width:16px;height:16px;border-width:2px"></span> 分析中...';

    try {
      let result;

      if (typeof LLM !== 'undefined' && LLM.isConfigured()) {
        try {
          result = await this._analyzeWithLLM(text, processEl);
        } catch (llmError) {
          console.warn('LLM 分析失败，降级到正则引擎:', llmError);
          await this._addStep(processEl, `⚠️ LLM 调用失败: ${this._escapeHtml(llmError.message)}`, 300);
          await this._addStep(processEl, '🔄 降级到本地正则引擎...', 400);
          result = await this._analyzeWithAnimation(text, processEl);
        }
      } else {
        result = await this._analyzeWithAnimation(text, processEl);
      }

      this.currentResult = result;

      await Utils.sleep(500);
      this._showResult(result);

      // ★ 被动记忆后置钩子
      if (typeof LLM !== 'undefined' && LLM.isConfigured()) {
        const memoryHints = await this._passiveMemoryHook(text);
        if (memoryHints && memoryHints.length > 0) {
          this._showMemoryHints(memoryHints);
          console.log('[Agent] Passive memory captured:', memoryHints.length, 'items');
        }
      }

    } catch (e) {
      console.error('Analysis error:', e);
      Reminder.showToast('❌ 分析出错，请重试', 'urgent');
    }

    this.isAnalyzing = false;
    btnAnalyze.disabled = false;
    btnAnalyze.innerHTML = '<span>&#128269;</span> 开始分析';
  },

  /** 使用 LLM 分析文本（Schedule Mode） */
  async _analyzeWithLLM(text, container) {
    const engineName = LLM.getEngineName();

    await this._addStep(container, `🤖 正在使用 ${this._escapeHtml(engineName)} 分析...`, 300);
    await this._addStep(container, '📡 正在调用大模型 API（最长等待60秒）...', 500);

    let llmResponse;
    try {
      llmResponse = await LLM.analyzeText(text);
    } catch (e) {
      throw e;
    }

    const llmResult = llmResponse.parsed;
    const rawChoice = llmResponse.raw?.choices?.[0]?.message;

    if (rawChoice) {
      const rawJson = JSON.stringify(rawChoice, null, 2);
      const rawStep = document.createElement('div');
      rawStep.className = 'step';
      rawStep.innerHTML = `
        <div style="margin-bottom:4px;font-size:12px;color:var(--text-muted)">📎 原始 Tool Call 输出：</div>
        <pre style="background:rgba(0,0,0,0.3);border-radius:8px;padding:10px;font-size:11px;color:var(--text-secondary);white-space:pre-wrap;word-break:break-all;max-height:240px;overflow-y:auto;line-height:1.5">${this._escapeHtml(rawJson)}</pre>
      `;
      container.appendChild(rawStep);
      await Utils.sleep(300);
    }

    await this._addStep(container, '✅ 大模型返回结果，正在解析...', 300);

    if (llmResult.title) {
      await this._addStep(container, `📋 事件: <span class="step-highlight-event">${this._escapeHtml(llmResult.title)}</span>`, 200);
    }
    if (llmResult.datetime) {
      const d = new Date(llmResult.datetime);
      if (!isNaN(d.getTime())) {
        const displayTime = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        await this._addStep(container, `📅 时间: <span class="step-highlight-date">${displayTime}</span>`, 200);
      }
    }
    if (llmResult.type) {
      const typeMap = { deadline: '截止日期', interview: '面试/笔试', meeting: '会议', reminder: '提醒', other: '其他' };
      await this._addStep(container, `🎯 类型: <span class="step-highlight-event">${typeMap[llmResult.type] || llmResult.type}</span>`, 200);
    }
    if (llmResult.icon) {
      await this._addStep(container, `🎨 图标: <span class="step-highlight-icon">${llmResult.icon}</span>`, 200);
    }
    if (llmResult.priority) {
      const priMap = { high: '🔴 高优先', medium: '🟠 中等', low: '🔵 低优先' };
      await this._addStep(container, `⚡ 优先级: <span class="step-highlight-priority">${priMap[llmResult.priority] || llmResult.priority}</span>`, 200);
    }
    if (llmResult.source) {
      await this._addStep(container, `🏢 来源: <span class="step-highlight-source">${this._escapeHtml(llmResult.source)}</span>`, 200);
    }

    await this._addStep(container, '🎉 LLM 分析完成！请确认下方识别结果', 300);

    return LLM.convertToAgentResult(llmResult, text);
  },

  /** 带动画的分析过程（正则降级） */
  async _analyzeWithAnimation(text, container) {
    const result = { dates: [], events: [], priority: 'medium', source: '', rawText: text };

    await this._addStep(container, '📖 正在读取文本内容...', 300);

    await this._addStep(container, '🔍 扫描日期信息...', 400);
    result.dates = this._extractDates(text);
    if (result.dates.length > 0) {
      const dateStrs = result.dates.map(d => `<span class="step-highlight-date">${d.dateStr}</span>`).join('、');
      await this._addStep(container, `✅ 发现日期: ${dateStrs}`, 300);
    } else {
      await this._addStep(container, '⚠️ 未发现明确日期格式，尝试智能推断...', 500);
      result.dates = this._inferDates(text);
      if (result.dates.length > 0) {
        const dateStrs = result.dates.map(d => `<span class="step-highlight-date">${d.dateStr}</span>`).join('、');
        await this._addStep(container, `💡 推断日期: ${dateStrs}`, 300);
      }
    }

    await this._addStep(container, '🎯 分析事件类型...', 400);
    const eventInfo = this._extractEvent(text);
    result.events.push(eventInfo);
    await this._addStep(container, `✅ 事件类型: <span class="step-highlight-event">${Utils.getTypeText(eventInfo.type)}</span>`, 300);

    await this._addStep(container, '🏢 识别来源信息...', 400);
    result.source = this._extractSource(text);
    if (result.source) {
      await this._addStep(container, `✅ 来源: <span class="step-highlight-source">${this._escapeHtml(result.source)}</span>`, 300);
    }

    await this._addStep(container, '⚡ 评估优先级...', 400);
    result.priority = this._extractPriority(text);
    await this._addStep(container, `✅ 优先级: <span class="step-highlight-priority">${Utils.getPriorityText(result.priority)}</span>`, 300);

    await this._addStep(container, '🎉 分析完成！请确认下方识别结果', 400);

    return result;
  },

  async _addStep(container, html, delay) {
    const step = document.createElement('div');
    step.className = 'analysis-step';
    container.appendChild(step);

    const prefix = '<span class="step-prefix">&gt; </span>';
    const fullHtml = prefix + html;

    step.innerHTML = prefix + '<span class="analysis-typing"></span>';
    container.scrollTop = container.scrollHeight;
    await Utils.sleep(delay);

    step.innerHTML = fullHtml;
    container.scrollTop = container.scrollHeight;
    await Utils.sleep(200);
  },

  _showResult(result) {
    const resultCard = document.getElementById('result-card');
    const content = document.getElementById('result-content');

    if (result.dates.length === 0 && !result.events[0]?.title) {
      content.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">&#128533;</span>
          <p>未能识别到有效的时间节点信息</p>
          <p style="font-size:12px;color:var(--text-muted);margin-top:8px">
            请确保文本中包含具体日期（如 2026-04-21、4月21日）或时间描述
          </p>
        </div>`;
      resultCard.classList.remove('hidden');
      return;
    }

    const mainDate = result.dates[0] || { full: '', dateStr: '', timeStr: '' };
    const eventTitle = result.events[0]?.title || '未识别事件';
    const eventType = result.events[0]?.type || 'other';
    const eventIcon = result.icon || Utils.getScheduleIcon(eventType, result.priority);

    content.innerHTML = `
      <div class="result-field">
        <span class="result-field-label">📋 事件名称</span><input type="text" id="result-title" value="${this._escapeHtml(eventTitle)}" />
      </div>
      <div class="result-field">
        <span class="result-field-label">📅 日期时间</span><input type="text" id="result-datetime" value="${this._escapeHtml(mainDate.full)}" />
      </div>
      <div class="result-field">
        <span class="result-field-label">🔥 优先级</span>
        <select id="result-priority">
          <option value="high" ${result.priority === 'high' ? 'selected' : ''}>🔴 高优先</option>
          <option value="medium" ${result.priority === 'medium' ? 'selected' : ''}>🟠 中等</option>
          <option value="low" ${result.priority === 'low' ? 'selected' : ''}>🔵 低优先</option>
        </select>
      </div>
      <div class="result-field">
        <span class="result-field-label">📂 事件类型</span>
        <select id="result-type">
          <option value="deadline" ${eventType === 'deadline' ? 'selected' : ''}>截止日期</option>
          <option value="interview" ${eventType === 'interview' ? 'selected' : ''}>面试</option>
          <option value="meeting" ${eventType === 'meeting' ? 'selected' : ''}>会议</option>
          <option value="reminder" ${eventType === 'reminder' ? 'selected' : ''}>提醒</option>
          <option value="other" ${eventType === 'other' || !eventType ? 'selected' : ''}>其他</option>
        </select>
      </div>
      <div class="result-field">
        <span class="result-field-label">🎨 图标样式</span>
        <div class="icon-selector" id="icon-selector">
          <div class="icon-row">${['⏰','💼','📅','📝','🔔','🎯','📌','💡'].map(i=>`<button class="icon-btn ${eventIcon===i?'active':''}" data-icon="${i}">${i}</button>`).join('')}</div>
          <div class="icon-row color-icons">${['🟥','🟧','🟨','🟩','🟦','🟪','⬛','⬜'].map(i=>`<button class="icon-btn ${eventIcon===i?'active':''}" data-icon="${i}">${i}</button>`).join('')}</div>
        </div>
        <input type="hidden" id="result-icon" value="${eventIcon}" />
      </div>
      <div class="result-field">
        <span class="result-field-label">🏢 来源</span><input type="text" id="result-source" value="${this._escapeHtml(result.source || '')}" />
      </div>
      ${result.dates.length > 1 ? `<div class="result-field"><span class="result-field-label">📌 额外日期</span><span style="color:var(--text-secondary);font-size:13px">${result.dates.slice(1).map(d=>d.full).join('、')}</span></div>` : ''}
    `;

    setTimeout(() => {
      document.querySelectorAll('.icon-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.icon-btn').forEach(b => { b.classList.remove('active'); b.style.background=''; });
          btn.classList.add('active'); btn.style.background = 'rgba(255,255,255,0.3)';
          document.getElementById('result-icon').value = btn.dataset.icon;
        });
      });
    }, 0);

    resultCard.classList.remove('hidden');
  },

  confirmSchedule() {
    if (!this.currentResult) return;
    const title = document.getElementById('result-title')?.value?.trim();
    const datetimeStr = document.getElementById('result-datetime')?.value?.trim();
    const priority = document.getElementById('result-priority')?.value;
    const type = document.getElementById('result-type')?.value;
    const icon = document.getElementById('result-icon')?.value || Utils.getScheduleIcon(type, priority);
    const source = document.getElementById('result-source')?.value?.trim();

    if (!title || !datetimeStr) { Reminder.showToast('⚠️ 请填写事件名称和日期时间', 'warning'); return; }

    const datetime = this._parseToISO(datetimeStr);
    if (!datetime) { Reminder.showToast('⚠️ 日期格式无法识别，请手动修改', 'warning'); return; }

    const schedule = ScheduleManager.add({ title, datetime, priority, type, icon, source: source || '手动创建', description: this.currentResult.rawText?.substring(0, 200) || '' });

    Reminder.showToast(`✅ 日程已添加！${icon}`, 'success');
    this.reset();

    if (typeof Dashboard !== 'undefined') Dashboard.refresh();
    if (typeof Calendar !== 'undefined') Calendar.refresh();
  },

  reset() {
    this.currentResult = null;
    document.getElementById('analysis-card')?.classList.add('hidden');
    document.getElementById('result-card')?.classList.add('hidden');
    document.getElementById('analysis-process').innerHTML = '';
    document.getElementById('agent-input').value = '';
    document.getElementById('agent-input')?.focus();
  },

  /* ========================================
     Chat Mode 🆕 — 多轮对话 + 工具分发
     ======================================== */

  /**
   * 发送 Chat 消息（入口）
   */
  async sendChatMessage() {
    if (this.isChatProcessing) return;

    const inputEl = document.getElementById('chat-input');
    const message = inputEl.value.trim();

    if (!message) return;

    if (!LLM.isConfigured()) {
      Reminder.showToast('⚠️ 请先配置 LLM 才能使用对话功能', 'warning');
      LLM.openSettings();
      return;
    }

    // 显示用户消息
    this._appendUserMessage(message);
    inputEl.value = '';

    // 追加到历史并持久化
    this.chatHistory.push({ role: 'user', content: message });
    this._saveCurrentSession();

    // 处理消息（含工具调用循环）
    await this._processChatTurn(message);
  },

  /**
   * 快捷问题入口
   */
  askQuickQuestion(question) {
    document.getElementById('chat-input').value = question;
    this.sendChatMessage();
  },

  /**
   * 核心：处理一轮对话（含多轮工具调用循环）
   */
  async _processChatTurn(userMessage) {
    this.isChatProcessing = true;
    this._showTyping(true);

    try {
      // 构建上下文
      const context = this._buildChatContext();

      // 第一轮调用 LLM
      let response = await LLM.chat(userMessage, this.chatHistory, context);
      let loopCount = 0;
      const MAX_LOOPS = 5; // 防止无限循环

      // 工具调用循环
      while (response.toolCalls && response.toolCalls.length > 0 && loopCount < MAX_LOOPS) {
        this._showTyping(false);

        // 将 assistant 的工具调用消息追加到历史
        const assistantMsg = {
          role: 'assistant',
          content: response.textReply || '',
          name: undefined,
          tool_calls: response.toolCalls.map(tc => ({
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: JSON.stringify(tc.args) }
          }))
        };
        this.chatHistory.push(assistantMsg);
        this._saveCurrentSession();

        // 逐个执行工具并收集结果
        for (const tc of response.toolCalls) {
          console.log('[Chat] Tool call:', tc.name, tc.args);

          const toolResult = await this._dispatchToolCall(tc.name, tc.args);

          // 将工具结果追加到历史
          this.chatHistory.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify(toolResult)
          });
          this._saveCurrentSession();
        }

        // 继续对话
        this._showTyping(true);
        response = await LLM.chatContinue(this.chatHistory, context);
        loopCount++;
      }

      this._showTyping(false);

      // 最终文本回复
      if (response.textReply) {
        this._appendBotMessage(response.textReply);
        // 追加到历史
        this.chatHistory.push({ role: 'assistant', content: response.textReply });
        this._saveCurrentSession();
      } else if (loopCount >= MAX_LOOPS) {
        this._appendBotMessage('（已达到最大处理轮次）');
      } else {
        this._appendBotMessage('抱歉，我没有生成有效回复。');
      }

      // ★ Chat Mode 被动记忆双轨钩子 🆕
      await this._chatPassiveMemoryHook(userMessage);

    } catch (e) {
      this._showTyping(false);
      console.error('[Chat] Error:', e);
      this._appendBotMessage(`❌ 出错了：${e.message}。请稍后重试。`);
    }

    this.isChatProcessing = false;
  },

  /**
   * 构建 Chat Mode 上下文数据
   */
  _buildChatContext() {
    const contacts = Storage.getContacts();

    // 联系人概要（精简版）
    const contactsSummary = contacts.length > 0
      ? contacts.map(c => `${c.name}(${Object.keys(c.attrs||{}).length}项属性)`).join('、')
      : '暂无联系人';

    // 用户画像摘要
    const userProfileSummary = Storage.getUserProfileSummary();

    return { contactsSummary, userProfileSummary };
  },

  /**
   * ★ 工具分发器 🆕
   * 根据 tool_name 分发到对应 handler
   */
  async _dispatchToolCall(toolName, args) {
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
  },

  // ----- 各工具实现 -----

  _tcCreateSchedule(args) {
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
        if (typeof Dashboard !== 'undefined') Dashboard.refresh();
        if (typeof Calendar !== 'undefined') Calendar.refresh();
      }, 100);

      return { success: true, action: 'created_schedule', scheduleId: schedule.id, title: args.title };

    } catch (e) {
      return { success: false, error: e.message };
    }
  },



  _tcQueryContacts(args) {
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
  },

  _tcUpsertContactAttr(args) {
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
  },

  _tcMemorizeContactInfo(args) {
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
  },

  _tcGetContactSuggestion(args) {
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
  },

  _tcUpdateUserProfile(args) {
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
  },

  /* ========================================
     Chat UI 渲染方法 🆕
     ======================================== */

  _appendUserMessage(text) {
    const container = document.getElementById('chat-messages');
    const welcomeEl = container.querySelector('.chat-welcome');
    if (welcomeEl) welcomeEl.remove(); // 移除欢迎消息

    const div = document.createElement('div');
    div.className = 'chat-message user-msg';
    div.innerHTML = `
      <div class="chat-bubble user">${this._escapeHtml(text)}</div>
    `;
    container.appendChild(div);
    this._scrollChatBottom();
  },

  _appendBotMessage(text) {
    const container = document.getElementById('chat-messages');

    const div = document.createElement('div');
    div.className = 'chat-message bot-msg';
    div.innerHTML = `
      <div class="chat-avatar bot">🤖</div>
      <div class="chat-bubble bot">${this._formatBotMessage(text)}</div>
    `;
    container.appendChild(div);
    this._scrollChatBottom();
  },

  /** 简单格式化 Bot 回复中的 markdown-like 语法 */
  _formatBotMessage(text) {
    // 转义 HTML 后再处理特定标记
    let html = this._escapeHtml(text);
    // **bold**
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // 换行 → <br/> 或 <p>
    html = html.replace(/\n/g, '<br>');
    // 列表项
    html = html.replace(/^[-•]\s+(.+)$/gm, '• $1');
    return html;
  },

  _showTyping(show) {
    const el = document.getElementById('chat-typing');
    if (el) el.classList.toggle('hidden', !show);
    if (show) this._scrollChatBottom();
  },

  _scrollChatBottom() {
    const container = document.getElementById('chat-messages');
    if (container) requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
  },

  /* ========================================
     Chat Mode 被动记忆双轨钩子 🆕
     ======================================== */

  /**
   * Chat Mode 专用被动记忆
   * 区别于 Schedule Mode 的 hook：这里检测「他人信息」和「自身信息」两条线
   */
  async _chatPassiveMemoryHook(userMessage) {
    if (!LLM.isConfigured()) return;

    try {
      // 检测是否涉及人物或自身关键词
      const memoryKeywords = /喜欢|爱(好|吃|看|玩|听)|讨厌|过敏|害怕|生日|认识|在一起|交往|恋爱|约会|纪念|订婚|结婚|关系|朋友|同学|家人|爸妈|哥哥|姐姐|弟弟|妹妹|男女|朋友|同事|老板|老师|职业|工作|公司|学校|地址|身高|体重|星座|性格|擅长|拿手|常吃|常用|爱好|兴趣|备注|注意|重要|禁忌|不能|不要|TA|他|她|小美|小明|女朋友|男朋友|老婆|老公|对象|闺蜜|基友|我(超|超爱|好|也)|预算|过敏|不能吃|不吃|怕|讨厌/;

      if (!memoryKeywords.test(userMessage)) return;

      // 使用轻量级 LLM 调用做双轨提取
      const profile = Storage.getUserProfile();
      const hasProfile = Object.keys(profile.attrs || {}).length > 0;

      const messages = [
        { role: "system", content: `你是一个细心的信息提取助手。从用户消息中提取两类信息：
1. 人物相关信息（关于第三方的喜好、特征、日期等）
2. 用户自身信息（用户说"我喜欢...""我预算...""我对...过敏"等关于自己的）

只返回有实际内容的类别，没有则不返回对应字段。` },
        { role: "user", content: `【双轨被动记忆分析】\n\n用户消息："${userMessage}"\n\n当前用户画像已有：${hasProfile ? Object.keys(profile.attrs).join('、') : '(空)'}\n\n如果有人物信息，输出JSON格式的 contacts 数组；如果有用户自身信息，输出JSON格式的 userAttrs 对象。如果没有可记录的信息，回复 "无需记忆"。` }
      ];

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
          messages,
          temperature: 0.1,
          max_tokens: 512
        })
      });

      if (!response.ok) return;

      const data = await response.json();
      const replyText = data.choices?.[0]?.message?.content || '';

      if (replyText.includes('无需记忆')) return;

      // 尝试提取 JSON
      const jsonMatch = replyText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return;

      const extracted = JSON.parse(jsonMatch[0]);
      let savedAny = false;

      // 记录人物信息
      if (extracted.contacts && Array.isArray(extracted.contacts)) {
        const ops = extracted.contacts.map(c => ({
          name: c.name,
          action: c.action || 'merge',
          attrs: c.attrs || {},
          confidence: c.confidence || 0.7,
          source_context: userMessage
        }));
        const result = Storage.batchUpsertContacts(ops);
        if (result.created > 0 || result.updated > 0) savedAny = true;
      }

      // 记录用户自身信息
      if (extracted.userAttrs && typeof extracted.userAttrs === 'object') {
        Storage.updateUserProfileAttrs(extracted.userAttrs, true);
        this.renderUserProfileSummary();
        savedAny = true;
      }

      if (savedAny) {
        // 在聊天区追加一个静默提示（可选，不打断对话流）
        console.log('[ChatPassiveMemory] 已捕获并保存信息');
      }

    } catch (e) {
      console.warn('[ChatPassiveMemory] hook error:', e.message);
    }
  },

  /* ========================================
     UserProfile 编辑 🆕
     ======================================== */

  openUserProfileEdit() {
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
          <span class="attr-row-dot" style="background:#7C3AED"></span>
          <input type="text" class="attr-row-key llm-input" value="${this._escapeHtml(key)}" placeholder="属性名" />
          <input type="text" class="attr-row-value llm-input" value="${Array.isArray(value)?value.join(', '):this._escapeHtml(String(value))}" placeholder="属性值" />
          <button type="button" class="attr-delete-btn" onclick="this.closest('.attr-row').remove()" title="删除">×</button>
        </div>
      `).join('');
    } else {
      listEl.innerHTML = '<p style="color:var(--text-muted);font-size:13px;text-align:center;padding:16px 0;">暂无档案数据，开始添加吧~</p>';
    }

    modal.classList.remove('hidden');
  },

  closeUserProfileEdit() {
    const modal = document.getElementById('user-profile-modal');
    if (modal) modal.classList.add('hidden');
  },

  addProfileAttr() {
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
      <span class="attr-row-dot" style="background:#7C3AED"></span>
      <input type="text" class="attr-row-key llm-input" value="${this._escapeHtml(key)}" placeholder="属性名" />
      <input type="text" class="attr-row-value llm-input" value="${this._escapeHtml(val)}" placeholder="属性值" />
      <button type="button" class="attr-delete-btn" onclick="this.closest('.attr-row').remove()" title="删除">×</button>
    `;
    listEl.appendChild(row);

    keyEl.value = ''; valEl.value = ''; keyEl.focus();
  },

  saveProfileFromModal() {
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
  },

  renderUserProfileSummary() {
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
  },

  /* ========================================
     Schedule Mode: 被动记忆（保留原有）
     ======================================== */

  async _passiveMemoryHook(userMessage) {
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
  },

  _handleContactQuery(params) {
    const results = Storage.searchContacts(params.query || '');
    if (results.length === 0) return { found: false, message: '未找到匹配的联系人' };
    return { found: true, contacts: results.map(c => ({ id: c.id, name: c.name, avatar: c.avatar || c.name.charAt(0), relationship: c.attrs?.relationship || '', attrs: c.attrs || {}, updatedAt: c.updatedAt })) };
  },

  _handleContactUpsert(params) {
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
  },

  _handleContactSuggestion(params) {
    const daysAhead = Math.min(params.daysAhead || 7, 30);
    const suggestions = ContactManager.getSuggestions(daysAhead);
    if (suggestions.length === 0) return { events: [], fallback: SuggestionEngine.getFallbackSuggestions(), message: '近期暂无特别事件' };
    return { events: suggestions, total: suggestions.length, message: `发现 ${suggestions.length} 个即将到来的重要日子` };
  },

  _showMemoryHints(hints) {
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
  },

  /* ========================================
     文本解析引擎（核心算法 — 完全保留）
     ======================================== */

  _extractDates(text) {
    const dates = [];
    const re1 = /(\d{4})[-\/年](\d{1,2})[-\/月](\d{1,2})[日号]?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/g;
    let m; while ((m = re1.exec(text)) !== null) dates.push({ year:+m[1],month:+m[2],day:+m[3],hour:+m[4],minute:+m[5],second:+(m[6]||0), dateStr:`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`, timeStr:`${m[4].padStart(2,'0')}:${m[5]}${m[6]?':'+m[6]:''}`, full:`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')} ${m[4].padStart(2,'0')}:${m[5]}${m[6]?':'+m[6]:''}` });
    if (dates.length===0) { const re2=/(\d{4})年(\d{1,2})月(\d{1,2})[日号]/g; while((m=re2.exec(text))!==null) dates.push({year:+m[1],month:+m[2],day:+m[3],hour:0,minute:0,second:0,dateStr:`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`,timeStr:'00:00',full:`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')} 00:00`}); }
    if (dates.length===0) { const re3=/(\d{1,2})月(\d{1,2})[日号]/g; while((m=re3.exec(text))!==null){const now=new Date();dates.push({year:now.getFullYear(),month:+m[1],day:+m[2],hour:0,minute:0,second:0,dateStr:`${now.getFullYear()}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}`,timeStr:'00:00',full:`${now.getFullYear()}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')} 00:00`});}}
    if (dates.length>0&&!dates[0].hour){const rT=/(\d{1,2}):(\d{2})/g;while((m=rT.exec(text))!==null){if(dates[0]){dates[0].hour=+m[1];dates[0].minute=+m[2];dates[0].timeStr=`${m[1].padStart(2,'0')}:${m[2]}`;dates[0].full=`${dates[0].dateStr} ${dates[0].timeStr}`;}break;}}
    const rCT=/([上下]午|晚上?|凌晨)(\d{1,2})[点时:](\d{0,2})/g;while((m=rCT.exec(text))!==null){let h=+m[2];if(m[1]==='下午'||m[1]==='晚上')if(h<12)h+=12;if(m[1]==='凌晨')if(h===12)h=0;const min=+(m[3]||0);if(dates.length>0){dates[0].hour=h;dates[0].minute=min;dates[0].timeStr=`${h.toString().padStart(2,'0')}:${min.toString().padStart(2,'0')}`;dates[0].full=`${dates[0].dateStr} ${dates[0].timeStr}`;}break;}
    const rR=/(\d{1,2})月(\d{1,2})[日号]\s*[-—至到]\s*(\d{1,2})月(\d{1,2})[日号]/g;while((m=rR.exec(text))!==null){const n=new Date();dates.push({year:n.getFullYear(),month:+m[3],day:+m[4],hour:dates[0]?.hour||23,minute:dates[0]?.minute||59,second:0,dateStr:`${n.getFullYear()}-${m[3].padStart(2,'0')}-${m[4].padStart(2,'0')}`,timeStr:`${(dates[0]?.hour||23).toString().padStart(2,'0')}:${(dates[0]?.minute||59).toString().padStart(2,'0')}`,full:`${n.getFullYear()}-${m[3].padStart(2,'0')}-${m[4].padStart(2,'0')} ${(dates[0]?.hour||23).toString().padStart(2,'0')}:${(dates[0]?.minute||59).toString().padStart(2,'0')}`});}
    return dates;
  },

  _inferDates(text) {
    const dates=[];const now=new Date();
    if(/明天/.test(text)){const d=new Date(now);d.setDate(d.getDate()+1);dates.push(this._makeDateObj(d,''));}
    if(/后天/.test(text)){const d=new Date(now);d.setDate(d.getDate()+2);dates.push(this._makeDateObj(d,''));}
    const wkRe=/下?(?:周|星期)([一二三四五六日天])/;const wkM=text.match(wkRe);if(wkM){const wm={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'日':0,'天':0};const td=wm[wkM[1]];if(td!==undefined){const d=new Date(now);let diff=td-d.getDay();if(diff<=0)diff+=7;if(/下周/.test(text))diff+=7;d.setDate(d.getDate()+diff);dates.push(this._makeDateObj(d,wkM[0]));}}
    const hR=/(\d+)\s*小时(?:之?后|内)/;const hM=text.match(hR);if(hM){const d=new Date(now.getTime()+parseInt(hM[1])*3600000);dates.push(this._makeDateObj(d,`${hM[1]}小时后`));}
    const dR=/(\d+)\s*天(?:之?后|内)/;const dM=text.match(dR);if(dM){const d=new Date(now);d.setDate(d.getDate()+parseInt(dM[1]));dates.push(this._makeDateObj(d,`${dM[1]}天后`));}
    return dates;
  },

  _makeDateObj(date,label){return{year:date.getFullYear(),month:date.getMonth()+1,day:date.getDate(),hour:date.getHours(),minute:date.getMinutes(),second:0,dateStr:Utils.formatDate(date),timeStr:Utils.formatTime(date),full:Utils.formatDateTime(date)};},

  _extractEvent(text){
    const ik=['面试','笔试','群面','技术面','HR面','终面','初面','二面','三面'];const mk=['会议','评审','讨论','同步','对齐','站会','周会','例会'];const dk=['截止','deadline','DDL','过期','到期','回复截止','报名截止'];const rk=['提醒','记得','别忘了','请于','请按时','务必'];
    let type='other',title='';
    if(ik.some(k=>text.includes(k))){type='interview';title=`${this._extractCompany(text)}${this._extractPosition(text)}面试`.trim()||'面试';}
    else if(mk.some(k=>text.includes(k))){type='meeting';const tR=/(?:关于|主题[是为：:])\s*(.{2,20}?)(?:\s*[。\n,，]|$)/;const tM=text.match(tR);if(tM){title=tM[1].trim();}else{text.split('\n').map(l=>l.trim()).filter(l=>l.length>2&&l.length<30);title=text.split('\n').map(l=>l.trim()).filter(l=>mk.some(k=>l.includes(k)))[0]||'会议';}}
    else if(dk.some(k=>text.includes(k))){type='deadline';title=`${this._extractCompany(text)}${this._extractAction(text)}截止`.trim()||'截止日期';}
    else if(rk.some(k=>text.includes(k))){type='reminder';title=text.split('\n').map(l=>l.trim()).filter(l=>l.length>3&&l.length<40)[0]||'提醒';}
    else{const lines=text.split('\n').map(l=>l.replace(/[*#【】\[\]]/g,'').trim()).filter(l=>l.length>3&&l.length<40);title=lines[0]||'未识别事件';}
    if(title.length>30)title=title.substring(0,28)+'...';
    return{type,title};
  },

  _extractCompany(text){
    const p=[/([\u4e00-\u9fa5]{2,6}(?:集团|公司|科技|互联网|网络|技术|软件|资本|控股|有限))/,(腾讯|阿里|阿里巴巴|字节跳动|美团|拼多多|京东|百度|华为|小米|快手|滴滴|网易|哔哩哔哩|B站|携程|去哪儿|蚂蚁|Shopee|SHEIN|大疆|OPPO|vivo|荣耀|联想|微软|谷歌|Google|Meta|Apple|Amazon|IBM|Intel|三星|Sony),/([\u4e00-\u9fa5]{2,4})(?:校招|招聘|实习|HR|团队)/];
    for(const pat of p){const m=text.match(pat);if(m)return m[1];}return'';
  },

  _extractPosition(text){
    const p=[
      /(?:岗位|职位|方向)[为：:\s]*(.{2,15}?)(?:\s*[，,。.\n]|$)/,
      /[\u4e00-\u9fa5]{2,10}(?:工程师|开发|设计|产品|运营|算法|数据分析|测试|前端|后端|全栈|客户端|服务端|移动端)/
    ];
    for(const pat of p){const m=text.match(pat);if(m)return m[1];}return'';
  },

  _extractAction(text){const p=[/(?:回复|确认|提交|报名|投递|签约|接受)(?:.{0,5})?/,/简历(?:评估|筛选|审核)/];for(const pat of p){const m=text.match(pat);if(m)return m[0];}return'';},

  _extractSource(text){
    const p=[/(?:——|—|-)\s*([\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:团队|招聘|HR|校招|人力))\s*$/m,/^([\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:集团|公司|科技))\s*$/m,/([\u4e00-\u9fa5]{2,6}(?:校招|招聘|HR))/,/来自\s*([\u4e00-\u9fa5A-Za-z0-9]{2,20})/];
    for(const pat of p){const m=text.match(pat);if(m)return m[1].trim();}
    return this._extractCompany(text);
  },

  _extractPriority(text){
    const hk=['必须','务必','紧急','截止','过期','尽快','立即','马上','重要','请于.*前','逾期'];const lk=['建议','可选','随意','有空','方便时'];
    let hs=0,ls=0;hk.forEach(k=>{if(new RegExp(k).test(text))hs++;});lk.forEach(k=>{if(text.includes(k))ls++;});
    const ds=this._extractDates(text);if(ds.length>0){const df=new Date(ds[0].full)-new Date();if(df>0&&df<86400000)hs+=2;else if(df>0&&df<172800000)hs++;}
    if(hs>=3)return'high';if(ls>=2||hs===0)return'low';return'medium';
  },

  _parseToISO(str){
    let m;
    m=str.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);if(m)return`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}T${m[4].padStart(2,'0')}:${m[5]}:${m[6]||'00'}.000`;
    m=str.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);if(m)return`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}T00:00:00.000`;
    m=str.match(/(\d{4})年(\d{1,2})月(\d{1,2})/);if(m)return`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}T00:00:00.000`;return null;
  },

  _escapeHtml(str){if(!str)return'';const d=document.createElement('div');d.textContent=str;return d.innerHTML;}
};
