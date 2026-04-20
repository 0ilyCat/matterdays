/* ============================================
   MatterDays - Agent Engine
   AI文本解析引擎：多层正则提取、分析可视化
   ============================================ */

const Agent = {
  currentResult: null,
  isAnalyzing: false,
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

  /**
   * 加载示例文本
   */
  loadExample() {
    const textarea = document.getElementById('agent-input');
    const example = this.exampleTexts[Math.floor(Math.random() * this.exampleTexts.length)];
    textarea.value = example;
    textarea.focus();
    Reminder.showToast('📝 已加载示例文本，点击"开始分析"查看效果', 'info');
  },

  /**
   * 从剪贴板粘贴
   */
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

  /**
   * 开始分析
   */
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

    // 重置UI
    analysisCard.classList.remove('hidden');
    resultCard.classList.add('hidden');
    processEl.innerHTML = '';
    btnAnalyze.disabled = true;
    btnAnalyze.innerHTML = '<span class="scan-spinner" style="width:16px;height:16px;border-width:2px"></span> 分析中...';

    try {
      let result;

      // 优先使用 LLM，失败降级到正则引擎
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

      // 显示结果
      await Utils.sleep(500);
      this._showResult(result);

      // ★ 被动记忆后置钩子：分析用户消息中的人物信息并静默记录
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

  /**
   * 使用 LLM 分析文本
   */
  async _analyzeWithLLM(text, container) {
    const engineName = LLM.getEngineName();

    // Step 1: 准备
    await this._addStep(container, `🤖 正在使用 ${this._escapeHtml(engineName)} 分析...`, 300);

    // Step 2: 调用 LLM
    await this._addStep(container, '📡 正在调用大模型 API（最长等待60秒）...', 500);

    let llmResponse;
    try {
      llmResponse = await LLM.analyzeText(text);
    } catch (e) {
      throw e; // 让上层捕获并降级
    }

    const llmResult = llmResponse.parsed;
    const rawChoice = llmResponse.raw?.choices?.[0]?.message;

    // Step 3: 展示原始 tool_call（调试用）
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

    // Step 4: 展示解析结果
    await this._addStep(container, '✅ 大模型返回结果，正在解析...', 300);

    // 逐字段展示
    if (llmResult.title) {
      await this._addStep(container,
        `📋 事件: <span class="step-highlight-event">${this._escapeHtml(llmResult.title)}</span>`,
        200
      );
    }

    if (llmResult.datetime) {
      const d = new Date(llmResult.datetime);
      if (!isNaN(d.getTime())) {
        const displayTime = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        await this._addStep(container,
          `📅 时间: <span class="step-highlight-date">${displayTime}</span>`,
          200
        );
      } else {
        await this._addStep(container,
          `📅 时间: <span class="step-highlight-date">${this._escapeHtml(llmResult.datetime)}</span> (需手动确认)`,
          200
        );
      }
    }

    if (llmResult.type) {
      const typeMap = { deadline: '截止日期', interview: '面试/笔试', meeting: '会议', reminder: '提醒', other: '其他' };
      await this._addStep(container,
        `🎯 类型: <span class="step-highlight-event">${typeMap[llmResult.type] || llmResult.type}</span>`,
        200
      );
    }

    if (llmResult.icon) {
      await this._addStep(container,
        `🎨 图标: <span class="step-highlight-icon">${llmResult.icon}</span>`,
        200
      );
    }

    if (llmResult.priority) {
      const priMap = { high: '🔴 高优先', medium: '🟠 中等', low: '🔵 低优先' };
      await this._addStep(container,
        `⚡ 优先级: <span class="step-highlight-priority">${priMap[llmResult.priority] || llmResult.priority}</span>`,
        200
      );
    }

    if (llmResult.source) {
      await this._addStep(container,
        `🏢 来源: <span class="step-highlight-source">${this._escapeHtml(llmResult.source)}</span>`,
        200
      );
    }

    // Step 5: 完成
    await this._addStep(container, '🎉 LLM 分析完成！请确认下方识别结果', 300);

    // 转换为 Agent result 格式
    return LLM.convertToAgentResult(llmResult, text);
  },

  /**
   * 带动画的分析过程
   */
  async _analyzeWithAnimation(text, container) {
    const result = {
      dates: [],
      events: [],
      priority: 'medium',
      source: '',
      rawText: text
    };

    // Step 1: 读取文本
    await this._addStep(container, '📖 正在读取文本内容...', 300);

    // Step 2: 识别日期
    await this._addStep(container, '🔍 扫描日期信息...', 400);
    result.dates = this._extractDates(text);
    if (result.dates.length > 0) {
      const dateStrs = result.dates.map(d =>
        `<span class="step-highlight-date">${d.dateStr}</span>`
      ).join('、');
      await this._addStep(container, `✅ 发现日期: ${dateStrs}`, 300);
    } else {
      await this._addStep(container, '⚠️ 未发现明确日期格式，尝试智能推断...', 500);
      result.dates = this._inferDates(text);
      if (result.dates.length > 0) {
        const dateStrs = result.dates.map(d =>
          `<span class="step-highlight-date">${d.dateStr}</span>`
        ).join('、');
        await this._addStep(container, `💡 推断日期: ${dateStrs}`, 300);
      }
    }

    // Step 3: 识别事件类型
    await this._addStep(container, '🎯 分析事件类型...', 400);
    const eventInfo = this._extractEvent(text);
    result.events.push(eventInfo);
    await this._addStep(container,
      `✅ 事件类型: <span class="step-highlight-event">${Utils.getTypeText(eventInfo.type)}</span>`,
      300
    );

    // Step 4: 识别来源
    await this._addStep(container, '🏢 识别来源信息...', 400);
    result.source = this._extractSource(text);
    if (result.source) {
      await this._addStep(container,
        `✅ 来源: <span class="step-highlight-source">${this._escapeHtml(result.source)}</span>`,
        300
      );
    }

    // Step 5: 判断优先级
    await this._addStep(container, '⚡ 评估优先级...', 400);
    result.priority = this._extractPriority(text);
    await this._addStep(container,
      `✅ 优先级: <span class="step-highlight-priority">${Utils.getPriorityText(result.priority)}</span>`,
      300
    );

    // Step 6: 完成
    await this._addStep(container, '🎉 分析完成！请确认下方识别结果', 400);

    return result;
  },

  /**
   * 添加分析步骤（带打字效果）
   */
  async _addStep(container, html, delay) {
    const step = document.createElement('div');
    step.className = 'analysis-step';
    container.appendChild(step);

    // 打字效果
    const prefix = '<span class="step-prefix">&gt; </span>';
    const fullHtml = prefix + html;

    step.innerHTML = prefix + '<span class="analysis-typing"></span>';
    container.scrollTop = container.scrollHeight;
    await Utils.sleep(delay);

    step.innerHTML = fullHtml;
    container.scrollTop = container.scrollHeight;
    await Utils.sleep(200);
  },

  /**
   * 显示结果（可编辑）
   */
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
        </div>
      `;
      resultCard.classList.remove('hidden');
      return;
    }

    const mainDate = result.dates[0] || { full: '', dateStr: '', timeStr: '' };
    const eventTitle = result.events[0]?.title || '未识别事件';
    const eventType = result.events[0]?.type || 'other';
    // 优先使用模型返回的 icon，否则根据类型和优先级自动选择
    const eventIcon = result.icon || Utils.getScheduleIcon(eventType, result.priority);

    content.innerHTML = `
      <div class="result-field">
        <span class="result-field-label">📋 事件名称</span>
        <span class="result-field-value">
          <input type="text" id="result-title" value="${this._escapeHtml(eventTitle)}" />
        </span>
      </div>
      <div class="result-field">
        <span class="result-field-label">📅 日期时间</span>
        <span class="result-field-value">
          <input type="text" id="result-datetime" value="${this._escapeHtml(mainDate.full)}" />
        </span>
      </div>
      <div class="result-field">
        <span class="result-field-label">🔥 优先级</span>
        <span class="result-field-value">
          <select id="result-priority">
            <option value="high" ${result.priority === 'high' ? 'selected' : ''}>🔴 高优先</option>
            <option value="medium" ${result.priority === 'medium' ? 'selected' : ''}>🟠 中等</option>
            <option value="low" ${result.priority === 'low' ? 'selected' : ''}>🔵 低优先</option>
          </select>
        </span>
      </div>
      <div class="result-field">
        <span class="result-field-label">📂 事件类型</span>
        <span class="result-field-value">
          <select id="result-type">
            <option value="deadline" ${eventType === 'deadline' ? 'selected' : ''}>截止日期</option>
            <option value="interview" ${eventType === 'interview' ? 'selected' : ''}>面试</option>
            <option value="meeting" ${eventType === 'meeting' ? 'selected' : ''}>会议</option>
            <option value="reminder" ${eventType === 'reminder' ? 'selected' : ''}>提醒</option>
            <option value="other" ${eventType === 'other' || !eventType ? 'selected' : ''}>其他</option>
          </select>
        </span>
      </div>
      <div class="result-field">
        <span class="result-field-label">🎨 图标样式</span>
        <span class="result-field-value">
          <div class="icon-selector" id="icon-selector">
            <div class="icon-row">
              <button class="icon-btn ${eventIcon === '⏰' ? 'active' : ''}" data-icon="⏰">⏰</button>
              <button class="icon-btn ${eventIcon === '💼' ? 'active' : ''}" data-icon="💼">💼</button>
              <button class="icon-btn ${eventIcon === '📅' ? 'active' : ''}" data-icon="📅">📅</button>
              <button class="icon-btn ${eventIcon === '📝' ? 'active' : ''}" data-icon="📝">📝</button>
              <button class="icon-btn ${eventIcon === '🔔' ? 'active' : ''}" data-icon="🔔">🔔</button>
              <button class="icon-btn ${eventIcon === '🎯' ? 'active' : ''}" data-icon="🎯">🎯</button>
              <button class="icon-btn ${eventIcon === '📌' ? 'active' : ''}" data-icon="📌">📌</button>
              <button class="icon-btn ${eventIcon === '💡' ? 'active' : ''}" data-icon="💡">💡</button>
            </div>
            <div class="icon-row color-icons">
              <button class="icon-btn ${eventIcon === '🟥' ? 'active' : ''}" data-icon="🟥">🟥</button>
              <button class="icon-btn ${eventIcon === '🟧' ? 'active' : ''}" data-icon="🟧">🟧</button>
              <button class="icon-btn ${eventIcon === '🟨' ? 'active' : ''}" data-icon="🟨">🟨</button>
              <button class="icon-btn ${eventIcon === '🟩' ? 'active' : ''}" data-icon="🟩">🟩</button>
              <button class="icon-btn ${eventIcon === '🟦' ? 'active' : ''}" data-icon="🟦">🟦</button>
              <button class="icon-btn ${eventIcon === '🟪' ? 'active' : ''}" data-icon="🟪">🟪</button>
              <button class="icon-btn ${eventIcon === '⬛' ? 'active' : ''}" data-icon="⬛">⬛</button>
              <button class="icon-btn ${eventIcon === '⬜' ? 'active' : ''}" data-icon="⬜">⬜</button>
            </div>
          </div>
          <input type="hidden" id="result-icon" value="${eventIcon}" />
        </span>
      </div>
      <div class="result-field">
        <span class="result-field-label">🏢 来源</span>
        <span class="result-field-value">
          <input type="text" id="result-source" value="${this._escapeHtml(result.source || '')}" />
        </span>
      </div>
      ${result.dates.length > 1 ? `
      <div class="result-field">
        <span class="result-field-label">📌 额外日期</span>
        <span class="result-field-value" style="color:var(--text-secondary);font-size:13px">
          ${result.dates.slice(1).map(d => d.full).join('、')}
          <br><small style="color:var(--text-muted)">（确认添加后，如需要可为额外日期单独创建日程）</small>
        </span>
      </div>` : ''}
    `;

    // 绑定图标选择事件
    setTimeout(() => {
      const iconBtns = document.querySelectorAll('.icon-btn');
      iconBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          iconBtns.forEach(b => {
            b.classList.remove('active');
            b.style.background = '';
          });
          btn.classList.add('active');
          btn.style.background = 'rgba(255,255,255,0.3)';
          document.getElementById('result-icon').value = btn.dataset.icon;
        });
      });
    }, 0);

    resultCard.classList.remove('hidden');
  },

  /**
   * 确认添加日程
   */
  confirmSchedule() {
    if (!this.currentResult) return;

    const title = document.getElementById('result-title')?.value?.trim();
    const datetimeStr = document.getElementById('result-datetime')?.value?.trim();
    const priority = document.getElementById('result-priority')?.value;
    const type = document.getElementById('result-type')?.value;
    const icon = document.getElementById('result-icon')?.value || Utils.getScheduleIcon(type, priority);
    const source = document.getElementById('result-source')?.value?.trim();

    if (!title || !datetimeStr) {
      Reminder.showToast('⚠️ 请填写事件名称和日期时间', 'warning');
      return;
    }

    // 解析日期时间
    const datetime = this._parseToISO(datetimeStr);
    if (!datetime) {
      Reminder.showToast('⚠️ 日期格式无法识别，请手动修改', 'warning');
      return;
    }

    const schedule = ScheduleManager.add({
      title,
      datetime,
      priority,
      type,
      icon,
      source: source || '手动创建',
      description: this.currentResult.rawText?.substring(0, 200) || ''
    });

    Reminder.showToast(`✅ 日程已添加！${icon}`, 'success');
    this.reset();

    // 刷新其他视图
    if (typeof Dashboard !== 'undefined') Dashboard.refresh();
    if (typeof Calendar !== 'undefined') Calendar.refresh();
  },

  /**
   * 重置分析界面
   */
  reset() {
    this.currentResult = null;
    document.getElementById('analysis-card')?.classList.add('hidden');
    document.getElementById('result-card')?.classList.add('hidden');
    document.getElementById('analysis-process').innerHTML = '';
    document.getElementById('agent-input').value = '';
    document.getElementById('agent-input').focus();
  },

  /* ========================================
     文本解析引擎（核心算法）
     ======================================== */

  /**
   * 提取日期（多层正则匹配）
   */
  _extractDates(text) {
    const dates = [];

    // 格式1: YYYY-MM-DD HH:mm:ss 或 YYYY/MM/DD HH:mm
    const re1 = /(\d{4})[-\/年](\d{1,2})[-\/月](\d{1,2})[日号]?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/g;
    let m;
    while ((m = re1.exec(text)) !== null) {
      dates.push({
        year: parseInt(m[1]),
        month: parseInt(m[2]),
        day: parseInt(m[3]),
        hour: parseInt(m[4]),
        minute: parseInt(m[5]),
        second: parseInt(m[6] || 0),
        dateStr: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
        timeStr: `${m[4].padStart(2, '0')}:${m[5]}${m[6] ? ':' + m[6] : ''}`,
        full: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')} ${m[4].padStart(2, '0')}:${m[5]}${m[6] ? ':' + m[6] : ''}`
      });
    }

    // 格式2: YYYY年MM月DD日
    if (dates.length === 0) {
      const re2 = /(\d{4})年(\d{1,2})月(\d{1,2})[日号]/g;
      while ((m = re2.exec(text)) !== null) {
        dates.push({
          year: parseInt(m[1]),
          month: parseInt(m[2]),
          day: parseInt(m[3]),
          hour: 0,
          minute: 0,
          second: 0,
          dateStr: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
          timeStr: '00:00',
          full: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')} 00:00`
        });
      }
    }

    // 格式3: M月D日 (没有年份，默认当前年)
    if (dates.length === 0) {
      const re3 = /(\d{1,2})月(\d{1,2})[日号]/g;
      while ((m = re3.exec(text)) !== null) {
        const now = new Date();
        dates.push({
          year: now.getFullYear(),
          month: parseInt(m[1]),
          day: parseInt(m[2]),
          hour: 0,
          minute: 0,
          second: 0,
          dateStr: `${now.getFullYear()}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`,
          timeStr: '00:00',
          full: `${now.getFullYear()}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')} 00:00`
        });
      }
    }

    // 格式4: HH:mm 时间格式（补充到已有日期上）
    if (dates.length > 0 && !dates[0].hour) {
      const reTime = /(\d{1,2}):(\d{2})/g;
      while ((m = reTime.exec(text)) !== null) {
        if (dates[0]) {
          dates[0].hour = parseInt(m[1]);
          dates[0].minute = parseInt(m[2]);
          dates[0].timeStr = `${m[1].padStart(2, '0')}:${m[2]}`;
          dates[0].full = `${dates[0].dateStr} ${dates[0].timeStr}`;
        }
        break;
      }
    }

    // 格式5: 带中文时间描述 (下午14:30、上午10:00)
    const reChineseTime = /([上下]午|晚上?|凌晨)(\d{1,2})[点时:](\d{0,2})/g;
    while ((m = reChineseTime.exec(text)) !== null) {
      let hour = parseInt(m[2]);
      const period = m[1];
      if (period === '下午' || period === '晚上') {
        if (hour < 12) hour += 12;
      } else if (period === '凌晨') {
        if (hour === 12) hour = 0;
      }
      const minute = parseInt(m[3] || 0);
      if (dates.length > 0) {
        dates[0].hour = hour;
        dates[0].minute = minute;
        dates[0].timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        dates[0].full = `${dates[0].dateStr} ${dates[0].timeStr}`;
      }
      break;
    }

    // 格式6: X月X日-X月X日 (范围，取结束日期)
    const reRange = /(\d{1,2})月(\d{1,2})[日号]\s*[-—至到]\s*(\d{1,2})月(\d{1,2})[日号]/g;
    while ((m = reRange.exec(text)) !== null) {
      const now = new Date();
      dates.push({
        year: now.getFullYear(),
        month: parseInt(m[3]),
        day: parseInt(m[4]),
        hour: dates[0]?.hour || 23,
        minute: dates[0]?.minute || 59,
        second: 0,
        dateStr: `${now.getFullYear()}-${m[3].padStart(2, '0')}-${m[4].padStart(2, '0')}`,
        timeStr: `${(dates[0]?.hour || 23).toString().padStart(2, '0')}:${(dates[0]?.minute || 59).toString().padStart(2, '0')}`,
        full: `${now.getFullYear()}-${m[3].padStart(2, '0')}-${m[4].padStart(2, '0')} ${(dates[0]?.hour || 23).toString().padStart(2, '0')}:${(dates[0]?.minute || 59).toString().padStart(2, '0')}`
      });
    }

    return dates;
  },

  /**
   * 推断日期（模糊匹配）
   */
  _inferDates(text) {
    const dates = [];
    const now = new Date();

    // "明天"
    if (/明天/.test(text)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      dates.push(this._makeDateObj(d, '明天'));
    }

    // "后天"
    if (/后天/.test(text)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 2);
      dates.push(this._makeDateObj(d, '后天'));
    }

    // "下周X"
    const weekRe = /下?(?:周|星期)([一二三四五六日天])/;
    const weekMatch = text.match(weekRe);
    if (weekMatch) {
      const weekMap = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0 };
      const targetDay = weekMap[weekMatch[1]];
      if (targetDay !== undefined) {
        const d = new Date(now);
        const currentDay = d.getDay();
        let diff = targetDay - currentDay;
        if (diff <= 0) diff += 7;
        if (/下周/.test(text)) diff += 7;
        d.setDate(d.getDate() + diff);
        dates.push(this._makeDateObj(d, weekMatch[0]));
      }
    }

    // "X小时后"
    const hoursRe = /(\d+)\s*小时(?:之?后|内)/;
    const hoursMatch = text.match(hoursRe);
    if (hoursMatch) {
      const d = new Date(now.getTime() + parseInt(hoursMatch[1]) * 3600000);
      dates.push(this._makeDateObj(d, `${hoursMatch[1]}小时后`));
    }

    // "X天后"
    const daysRe = /(\d+)\s*天(?:之?后|内)/;
    const daysMatch = text.match(daysRe);
    if (daysMatch) {
      const d = new Date(now);
      d.setDate(d.getDate() + parseInt(daysMatch[1]));
      dates.push(this._makeDateObj(d, `${daysMatch[1]}天后`));
    }

    return dates;
  },

  _makeDateObj(date, label) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: 0,
      dateStr: Utils.formatDate(date),
      timeStr: Utils.formatTime(date),
      full: Utils.formatDateTime(date)
    };
  },

  /**
   * 提取事件信息
   */
  _extractEvent(text) {
    // 关键词匹配
    const interviewKeywords = ['面试', '笔试', '群面', '技术面', 'HR面', '终面', '初面', '二面', '三面'];
    const meetingKeywords = ['会议', '评审', '讨论', '同步', '对齐', '站会', '周会', '例会'];
    const deadlineKeywords = ['截止', 'deadline', 'DDL', '过期', '到期', '回复截止', '报名截止'];
    const reminderKeywords = ['提醒', '记得', '别忘了', '请于', '请按时', '务必'];

    let type = 'other';
    let title = '';

    if (interviewKeywords.some(kw => text.includes(kw))) {
      type = 'interview';
      // 提取公司名和岗位
      const company = this._extractCompany(text);
      const position = this._extractPosition(text);
      title = `${company}${position}面试`.trim() || '面试';
    } else if (meetingKeywords.some(kw => text.includes(kw))) {
      type = 'meeting';
      // 提取会议主题
      const topicRe = /(?:关于|主题[是为：:])\s*(.{2,20}?)(?:\s*[。\n,，]|$)/;
      const topicMatch = text.match(topicRe);
      if (topicMatch) {
        title = topicMatch[1].trim();
      } else {
        // 尝试取第一行有意义的文本
        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 2 && l.length < 30);
        const meetingLine = lines.find(l => meetingKeywords.some(kw => l.includes(kw)));
        title = meetingLine || '会议';
      }
    } else if (deadlineKeywords.some(kw => text.includes(kw))) {
      type = 'deadline';
      const company = this._extractCompany(text);
      const action = this._extractAction(text);
      title = `${company}${action}截止`.trim() || '截止日期';
    } else if (reminderKeywords.some(kw => text.includes(kw))) {
      type = 'reminder';
      const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 3 && l.length < 40);
      title = lines[0] || '提醒';
    } else {
      // 通用提取：取第一行有意义文本
      const lines = text.split('\n').map(l => l.replace(/[*#【】\[\]]/g, '').trim()).filter(l => l.length > 3 && l.length < 40);
      title = lines[0] || '未识别事件';
    }

    // 如果title太长则截取
    if (title.length > 30) {
      title = title.substring(0, 28) + '...';
    }

    return { type, title };
  },

  /**
   * 提取公司名
   */
  _extractCompany(text) {
    // 常见公司名模式
    const companyPatterns = [
      /([\u4e00-\u9fa5]{2,6}(?:集团|公司|科技|互联网|网络|技术|软件|资本|控股|有限))/,
      /(腾讯|阿里|阿里巴巴|字节跳动|美团|拼多多|京东|百度|华为|小米|快手|滴滴|网易|哔哩哔哩|B站|携程|去哪儿|蚂蚁|Shopee|SHEIN|大疆|OPPO|vivo|荣耀|联想|微软|谷歌|Google|Meta|Apple|Amazon|IBM|Intel|三星|Sony)/,
      /([\u4e00-\u9fa5]{2,4})(?:校招|招聘|实习|HR|团队)/
    ];

    for (const pattern of companyPatterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    return '';
  },

  /**
   * 提取岗位
   */
  _extractPosition(text) {
    const posPatterns = [
      /(?:岗位|职位|方向)[为：:\s]*(.{2,15}?)(?:\s*[，,。.\n]|$)/,
      /([\u4e00-\u9fa5]{2,10}(?:工程师|开发|设计|产品|运营|算法|数据分析|测试|前端|后端|全栈|客户端|服务端|移动端))/
    ];

    for (const pattern of posPatterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    return '';
  },

  /**
   * 提取动作
   */
  _extractAction(text) {
    const actionPatterns = [
      /(?:回复|确认|提交|报名|投递|签约|接受)(?:.{0,5})?/,
      /简历(?:评估|筛选|审核)/
    ];

    for (const pattern of actionPatterns) {
      const match = text.match(pattern);
      if (match) return match[0];
    }
    return '';
  },

  /**
   * 提取来源
   */
  _extractSource(text) {
    // 从落款提取
    const signoffPatterns = [
      /(?:——|—|-)\s*([\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:团队|招聘|HR|校招|人力))\s*$/m,
      /^([\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:集团|公司|科技))\s*$/m,
      /([\u4e00-\u9fa5]{2,6}(?:校招|招聘|HR))/,
      /来自\s*([\u4e00-\u9fa5A-Za-z0-9]{2,20})/
    ];

    for (const pattern of signoffPatterns) {
      const match = text.match(pattern);
      if (match) return match[1].trim();
    }

    // 如果找不到，尝试提取公司名
    return this._extractCompany(text);
  },

  /**
   * 提取优先级
   */
  _extractPriority(text) {
    const highKeywords = ['必须', '务必', '紧急', '截止', '过期', '尽快', '立即', '马上', '重要', '务必', '请于.*前', '逾期'];
    const lowKeywords = ['建议', '可选', '随意', '有空', '方便时'];

    let highScore = 0;
    let lowScore = 0;

    highKeywords.forEach(kw => {
      if (new RegExp(kw).test(text)) highScore++;
    });
    lowKeywords.forEach(kw => {
      if (text.includes(kw)) lowScore++;
    });

    // 时间紧迫度加分
    const dates = this._extractDates(text);
    if (dates.length > 0) {
      const diff = new Date(dates[0].full) - new Date();
      if (diff > 0 && diff < 86400000) highScore += 2;
      else if (diff > 0 && diff < 172800000) highScore += 1;
    }

    if (highScore >= 3) return 'high';
    if (lowScore >= 2 || highScore === 0) return 'low';
    return 'medium';
  },

  /**
   * 将日期字符串解析为ISO格式
   */
  _parseToISO(str) {
    // 尝试多种格式
    let m;

    // YYYY-MM-DD HH:mm:ss
    m = str.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (m) {
      return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T${m[4].padStart(2, '0')}:${m[5]}:${m[6] || '00'}.000`;
    }

    // YYYY-MM-DD
    m = str.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (m) {
      return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T00:00:00.000`;
    }

    // YYYY年MM月DD日
    m = str.match(/(\d{4})年(\d{1,2})月(\d{1,2})/);
    if (m) {
      return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T00:00:00.000`;
    }

    return null;
  },

  /**
   * HTML转义
   */
  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /* ========================================
     联系人相关处理（社交助手模式）
     ======================================== */

  /**
   * ★ 被动记忆后置钩子（Post-Call Memory Hook）
   * 在正常对话完成后，分析用户消息是否包含人物相关信息
   * 如果有，静默调用 LLM 提取并记忆
   *
   * @param {string} userMessage - 用户原始消息
   * @returns {Array|null} 记忆提示数组，无记忆返回 null
   */
  async _passiveMemoryHook(userMessage) {
    // 仅在有 LLM 配置时激活
    if (typeof LLM === 'undefined' || !LLM.isConfigured()) return null;

    // 第一层过滤：轻量关键词检测，避免不必要的 LLM 调用
    const memoryKeywords = /喜欢|爱(好|吃|看|玩|听)|讨厌|过敏|害怕|生日|认识|在一起|交往|恋爱|约会|纪念|订婚|结婚|关系|朋友|同学|家人|爸妈|哥哥|姐姐|弟弟|妹妹|男女|朋友|同事|老板|老师|职业|工作|公司|学校|地址|身高|体重|星座|性格|擅长|拿手|常吃|常用|爱好|兴趣|备注|注意|重要|禁忌|不能|不要|TA|他|她|小美|小明|女朋友|男朋友|老婆|老公|对象|闺蜜|基友/;
    
    // 如果完全不涉及人物/偏好关键词，直接跳过
    if (!memoryKeywords.test(userMessage)) return null;

    try {
      const contacts = Storage.getContacts();
      const contactsSummary = contacts.length > 0 
        ? contacts.map(c => `- ${c.name} (${Object.keys(c.attrs || {}).length}个属性)`).join('\n')
        : '暂无联系人';

      const systemPrompt = LLM.CONTACT_SYSTEM_PROMPT
        .replace('{CURRENT_TIME}', Utils.formatDateTime(new Date()))
        .replace('{CONTACTS_LIST}', contactsSummary || '暂无联系人');

      // 构造记忆专用消息
      const messages = [
        { role: "system", content: systemPrompt },
        { role: "user", content: `【请分析这条消息中是否需要记住的人物信息】\n\n用户消息："${userMessage}"\n\n如果包含人物相关信息，请调用 memorize_contact_info 工具记录。如果不包含，不需要调用任何工具，直接回复"无需记忆"。` }
      ];

      const settings = LLM.getSettings();
      let baseUrl = settings.baseUrl.replace(/\/+$/, '');
      
      // 使用较短的 max_tokens（只需结构化提取）
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify({
          model: settings.model || 'qwen-plus',
          messages,
          tools: [LLM.TOOL_MEMORIZE_CONTACT_INFO],
          temperature: 0.1,
          max_tokens: 512  // 短回复即可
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
                console.log('[PassiveMemory]', result);
                
                // 返回提示信息用于 UI 展示
                return args.contacts.map(c => ({
                  name: c.name,
                  attrs: Object.keys(c.attrs || {}),
                  hint: `📝 已记住关于「${c.name}」的信息`
                }));
              }
            } catch (parseErr) {
              console.warn('PassiveMemory parse error:', parseErr);
            }
          }
        }
      }

      return null;
    } catch (e) {
      // 被动记忆失败不应影响正常对话，静默忽略
      console.warn('[PassiveMemory] hook error:', e.message);
      return null;
    }
  },

  /**
   * 处理联系人查询请求
   */
  _handleContactQuery(params) {
    const results = Storage.searchContacts(params.query || '');
    
    if (results.length === 0) {
      return { found: false, message: '未找到匹配的联系人' };
    }

    return {
      found: true,
      contacts: results.map(c => ({
        id: c.id,
        name: c.name,
        avatar: c.avatar || c.name.charAt(0),
        relationship: c.attrs?.relationship || '',
        attrs: c.attrs || {},
        updatedAt: c.updatedAt
      }))
    };
  },

  /**
   * 处理联系人属性写入请求（显式 upsert）
   */
  _handleContactUpsert(params) {
    const { contactId, attrs, mergeMode = true } = params;
    
    if (!contactId || !attrs) {
      return { success: false, message: '缺少必要参数' };
    }

    if (mergeMode) {
      // 合并模式：保留已有属性，追加新属性
      const existing = Storage.findContactById(contactId);
      if (!existing) {
        return { success: false, message: '未找到该联系人' };
      }

      const mergedAttrs = { ...(existing.attrs || {}) };
      for (const [key, value] of Object.entries(attrs)) {
        if (key in mergedAttrs && Array.isArray(mergedAttrs[key])) {
          if (!mergedAttrs[key].includes(value)) mergedAttrs[key].push(value);
        } else {
          mergedAttrs[key] = value;
        }
      }

      Storage.updateContact(contactId, { attrs: mergedAttrs });
      return { success: true, action: 'updated', contactId, updatedAttrs: mergedAttrs };
    } else {
      // 替换模式
      Storage.updateContact(contactId, { attrs });
      return { success: true, action: 'replaced', contactId, updatedAttrs: attrs };
    }
  },

  /**
   * 处理获取智能建议请求
   */
  _handleContactSuggestion(params) {
    const daysAhead = Math.min(params.daysAhead || 7, 30);
    const suggestions = ContactManager.getSuggestions(daysAhead);

    if (suggestions.length === 0) {
      return {
        events: [],
        fallback: SuggestionEngine.getFallbackSuggestions(),
        message: '近期暂无特别事件'
      };
    }

    return {
      events: suggestions,
      total: suggestions.length,
      message: `发现 ${suggestions.length} 个即将到来的重要日子`
    };
  },

  /**
   * 显示记忆提示 UI（追加到对话区域）
   */
  _showMemoryHints(hints) {
    if (!hints || hints.length === 0) return;

    // 在结果卡片之后追加记忆提示
    const resultCard = document.getElementById('result-card');
    if (resultCard) {
      const hintsContainer = document.createElement('div');
      hintsContainer.className = 'memory-hints-container';
      hintsContainer.innerHTML = `
        <div style="margin-top:12px;padding-top:8px;border-top:1px dashed var(--glass-border);">
          <div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">🧠 AI 记忆助手</div>
          ${hints.map(h => `
            <div class="memory-hint">
              <span>${h.hint}</span>
            </div>
          `).join('')}
        </div>
      `;
      resultCard.appendChild(hintsContainer);
    }
  }
};
