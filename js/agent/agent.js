/* ============================================
   MatterDays - Agent Engine V2 (核心模块)
   
   职责：
     - 状态管理
     - 日程提取功能（Schedule 视图复用此模块）
     - 文本解析引擎（日期/事件/来源/优先级）
   
   关联模块：
     - agent-chat.js：Chat 会话管理 / 处理循环 / UI 渲染
     - agent-sessions.js：会话历史列表（侧边栏）
     - agent-tools.js：Chat Mode 的 6 个 FC 工具实现
     - agent-profile.js：用户档案编辑 / 被动记忆
   
   注意：日程提取已独立为一级视图（#/schedule），
         Agent 视图（#/agent）专指 AI 对话
   ============================================ */

const Agent = {
  // ===== 状态 =====
  currentResult: null,
  isAnalyzing: false,
  chatHistory: [],               // 对话历史 [{role, content}]
  isChatProcessing: false,        // Chat 防重复提交
  currentSessionId: null,         // 当前会话 ID

  // 示例文本（Schedule 视图用）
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
     日程提取功能（Schedule 视图复用）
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

      // ★ 被动记忆后置钩子（定义在 agent-profile.js）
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

  /** 使用 LLM 分析文本（Schedule Mode，支持多日程） */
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

    const parsedAll = llmResponse.parsedAll || [];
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

    await this._addStep(container, `✅ 大模型返回 ${parsedAll.length} 个日程，正在解析...`, 300);

    for (let i = 0; i < parsedAll.length; i++) {
      const llmResult = parsedAll[i];
      await this._addStep(container, `📋 日程${parsedAll.length > 1 ? '#' + (i + 1) : ''}: <span class="step-highlight-event">${this._escapeHtml(llmResult.title)}</span>`, 200);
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
    }

    await this._addStep(container, `🎉 LLM 分析完成！${parsedAll.length > 1 ? '共识别 ' + parsedAll.length + ' 个日程，请逐个确认' : '请确认下方识别结果'}`, 300);

    // 返回多日程格式结果
    if (parsedAll.length > 1) {
      return this._buildMultiResult(parsedAll, text);
    } else {
      return LLM.convertToAgentResult(llmResponse.parsed, text);
    }
  },

  /**
   * 构建多日程结果对象
   */
  _buildMultiResult(llmResults, rawText) {
    const allSchedules = [];
    for (const llmResult of llmResults) {
      const schedule = LLM.convertToAgentResult(llmResult, rawText);
      allSchedules.push(schedule);
    }
    // 使用第一个作为主结果（向后兼容），但标记为多日程
    const main = allSchedules[0];
    main._multiSchedules = allSchedules;
    return main;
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

    // ★ 多日程模式：LLM 返回了多个 create_schedule tool call
    if (result._multiSchedules && result._multiSchedules.length > 1) {
      this._showMultiResult(result._multiSchedules, content);
      resultCard.classList.remove('hidden');
      return;
    }

    // 单日程模式（原有逻辑，向后兼容）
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

  /**
   * ★ 显示多日程结果卡片列表
   */
  _showMultiResult(schedules, container) {
    const iconOptions = ['⏰','💼','📅','📝','🔔','🎯','📌','💡','🟥','🟧','🟨','🟩','🟦','🟪','⬛','⬜'];

    container.innerHTML = `
      <div style="margin-bottom:12px">
        <span style="font-size:14px;font-weight:600;color:var(--text-primary)">🎉 识别到 ${schedules.length} 个日程，请确认或修改</span>
      </div>
      <div id="multi-schedule-list">
        ${schedules.map((s, i) => {
          const date = s.dates[0] || { full: '', dateStr: '', timeStr: '' };
          const title = s.events[0]?.title || '未识别事件';
          const type = s.events[0]?.type || 'other';
          const icon = s.icon || Utils.getScheduleIcon(type, s.priority);
          return `
          <div class="import-schedule-card" style="margin-bottom:10px">
            <div class="import-card-header">
              <span class="import-card-num">#${i + 1}</span>
              <label class="import-toggle">
                <input type="checkbox" checked data-multi-toggle="${i}" onchange="Agent._toggleMultiCard(${i})">
                <span>导入</span>
              </label>
            </div>
            <div class="import-card-body" id="multi-card-body-${i}">
              <div class="import-field">
                <label>📋 事件名称</label>
                <input type="text" class="import-input" data-multi-field="title" data-multi-idx="${i}" value="${this._escapeHtml(title)}" />
              </div>
              <div class="import-field">
                <label>📅 日期时间</label>
                <input type="text" class="import-input" data-multi-field="datetime" data-multi-idx="${i}" value="${this._escapeHtml(date.full)}" />
              </div>
              <div class="import-field-row">
                <div class="import-field">
                  <label>⚡ 优先级</label>
                  <select class="import-select" data-multi-field="priority" data-multi-idx="${i}">
                    <option value="high" ${s.priority === 'high' ? 'selected' : ''}>🔴 高优先</option>
                    <option value="medium" ${s.priority === 'medium' ? 'selected' : ''}>🟠 中等</option>
                    <option value="low" ${s.priority === 'low' ? 'selected' : ''}>🔵 低优先</option>
                  </select>
                </div>
                <div class="import-field">
                  <label>📂 类型</label>
                  <select class="import-select" data-multi-field="type" data-multi-idx="${i}">
                    <option value="deadline" ${type === 'deadline' ? 'selected' : ''}>截止日期</option>
                    <option value="interview" ${type === 'interview' ? 'selected' : ''}>面试</option>
                    <option value="meeting" ${type === 'meeting' ? 'selected' : ''}>会议</option>
                    <option value="reminder" ${type === 'reminder' ? 'selected' : ''}>提醒</option>
                    <option value="other" ${type === 'other' || !type ? 'selected' : ''}>其他</option>
                  </select>
                </div>
              </div>
              <div class="import-field">
                <label>🎨 图标</label>
                <div class="import-icon-row" data-multi-field="icon" data-multi-idx="${i}">
                  ${iconOptions.map(ic => `<button type="button" class="import-icon-btn ${icon === ic ? 'active' : ''}" data-icon="${ic}" onclick="Agent._selectMultiIcon(${i}, '${ic}')">${ic}</button>`).join('')}
                </div>
                <input type="hidden" data-multi-icon-hidden="${i}" value="${icon}" />
              </div>
              <div class="import-field">
                <label>🏢 来源</label>
                <input type="text" class="import-input" data-multi-field="source" data-multi-idx="${i}" value="${this._escapeHtml(s.source || '')}" />
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    `;

    // 标记为多日程模式
    this.currentResult._isMultiMode = true;
    this._multiScheduleCount = schedules.length;
  },

  /** 切换多日程卡片启用/禁用 */
  _toggleMultiCard(index) {
    const checkbox = document.querySelector(`input[data-multi-toggle="${index}"]`);
    const body = document.getElementById(`multi-card-body-${index}`);
    if (body) {
      body.style.opacity = checkbox?.checked ? '1' : '0.4';
      body.style.pointerEvents = checkbox?.checked ? 'auto' : 'none';
    }
  },

  /** 选择多日程卡片图标 */
  _selectMultiIcon(index, icon) {
    document.querySelectorAll(`.import-icon-row[data-multi-idx="${index}"] .import-icon-btn`).forEach(btn => {
      btn.classList.remove('active');
    });
    const activeBtn = document.querySelector(`.import-icon-btn[data-icon="${icon}"][onclick*="${index}"]`);
    if (activeBtn) activeBtn.classList.add('active');
    const hidden = document.querySelector(`[data-multi-icon-hidden="${index}"]`);
    if (hidden) hidden.value = icon;
  },

  confirmSchedule() {
    if (!this.currentResult) return;

    // ★ 多日程模式：批量创建
    if (this.currentResult._isMultiMode && this._multiScheduleCount > 1) {
      return this._confirmMultiSchedules();
    }

    // 单日程模式（原有逻辑）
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

    if (typeof Dashboard !== 'undefined') {
      Dashboard.refresh();
      Dashboard.refreshAIInsight();
    }
    if (typeof Calendar !== 'undefined') Calendar.refresh();
  },

  /**
   * ★ 批量确认多日程
   */
  _confirmMultiSchedules() {
    let added = 0;
    const count = this._multiScheduleCount;

    for (let i = 0; i < count; i++) {
      const checkbox = document.querySelector(`input[data-multi-toggle="${i}"]`);
      if (!checkbox?.checked) continue;

      const title = document.querySelector(`input[data-multi-field="title"][data-multi-idx="${i}"]`)?.value?.trim();
      const datetimeStr = document.querySelector(`input[data-multi-field="datetime"][data-multi-idx="${i}"]`)?.value?.trim();
      const priority = document.querySelector(`select[data-multi-field="priority"][data-multi-idx="${i}"]`)?.value;
      const type = document.querySelector(`select[data-multi-field="type"][data-multi-idx="${i}"]`)?.value;
      const source = document.querySelector(`input[data-multi-field="source"][data-multi-idx="${i}"]`)?.value?.trim();
      const icon = document.querySelector(`[data-multi-icon-hidden="${i}"]`)?.value;

      if (!title || !datetimeStr) continue;

      const datetime = this._parseToISO(datetimeStr);
      if (!datetime) continue;

      ScheduleManager.add({
        title,
        datetime,
        priority: priority || 'medium',
        type: type || 'other',
        icon: icon || Utils.getScheduleIcon(type, priority),
        source: source || '文本提取',
        description: this.currentResult.rawText?.substring(0, 200) || ''
      });
      added++;
    }

    if (added === 0) {
      Reminder.showToast('⚠️ 没有勾选任何日程', 'warning');
      return;
    }

    Reminder.showToast(`✅ 成功导入 ${added} 个日程！`, 'success', 4000);
    this.reset();

    if (typeof Dashboard !== 'undefined') {
      Dashboard.refresh();
      Dashboard.refreshAIInsight();
    }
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
     文本解析引擎（核心算法）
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
