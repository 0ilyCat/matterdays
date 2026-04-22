/* ============================================
   MatterDays - Mail Center (V3)
   邮件中心：mock邮件数据持久化、LLM+正则双引擎扫描、可编辑导入
   ============================================ */

const Mail = {
  mockEmails: [],
  selectedIds: new Set(),
  scannedResults: {},
  isScanning: false,
  isImporting: false,
  filter: { minPriority: 'low', keywords: '' },
  activeTab: 'pending', // 'pending' | 'imported'

  /**
   * 初始化
   */
  init() {
    this._initMockEmails();
    this._loadFilter();
    this._initFilterUI();
    this._renderInbox();
  },

  /**
   * 初始化/加载 mock 邮件（持久化到 localStorage）
   */
  _initMockEmails() {
    const stored = localStorage.getItem(Storage.KEYS.MOCK_EMAILS);
    if (stored) {
      try {
        this.mockEmails = JSON.parse(stored);
        return;
      } catch (e) { /* 解析失败，重新写入 */ }
    }

    // 默认示例邮件（首次访问时写入 localStorage）
    this.mockEmails = [
      {
        id: 'mail-001',
        avatar: '🏪',
        sender: '拼多多集团',
        subject: '岗位转投确认 - 客户端研发工程师',
        preview: '感谢你对拼多多集团-PDD校园招聘的关注...请在2026-04-21 00:00:00之前确认',
        body: `感谢你对拼多多集团-PDD校园招聘的关注与支持，我们的HR正在进行简历评估，我们注意到您的简历中有一些与客户端研发工程师等岗位相关的经验/技能，我们认为这可能是一个更好的匹配。\n请同学通过点击链接，查看相关岗位的职责介绍，并在2026-04-21 00:00:00（回复截止时间）确认是否愿意转投新岗位，谢谢配合~\n感谢你考虑我们的建议，期待你的答复！\n拼多多集团-PDD校招`,
        time: '2026-04-20 14:30',
        hasSchedule: true
      },
      {
        id: 'mail-002',
        avatar: '🐧',
        sender: '腾讯校招',
        subject: '2026暑期实习面试通知 - 前端开发工程师',
        preview: '恭喜你通过简历筛选！面试时间：2026年4月23日 下午14:30',
        body: `亲爱的同学你好：\n腾讯2026暑期实习面试通知\n面试时间：2026年4月23日 下午14:30\n面试形式：腾讯会议视频面试\n面试岗位：前端开发工程师\n请提前5分钟进入会议室，准备好身份证件。\n腾讯校招团队`,
        time: '2026-04-20 10:15',
        hasSchedule: true
      },
      {
        id: 'mail-003',
        avatar: '📋',
        sender: '产品经理小王',
        subject: '【会议提醒】产品需求评审会议',
        preview: '时间：2026-04-25 10:00-11:30，地点：会议室A302',
        body: `【会议提醒】\n产品需求评审会议\n时间：2026-04-25 10:00-11:30\n地点：会议室A302（线上同步腾讯会议）\n参会人：产品组全员\n请提前阅读PRD文档，准备好讨论意见。\n产品经理小王`,
        time: '2026-04-20 09:00',
        hasSchedule: true
      },
      {
        id: 'mail-004',
        avatar: '🍖',
        sender: '美团校园招聘',
        subject: '技术面试安排通知',
        preview: '恭喜你通过美团笔试！面试日期：2026年4月28日（周二）上午10:00',
        body: `Hi 同学，\n恭喜你通过美团笔试！\n你的技术面试安排如下：\n日期：2026年4月28日（周二）\n时间：上午10:00\n面试官：美团技术团队\n形式：视频面试（链接稍后发送）\n请确保网络稳定，提前调试设备。\n美团校园招聘`,
        time: '2026-04-19 16:45',
        hasSchedule: true
      },
      {
        id: 'mail-005',
        avatar: '📦',
        sender: '京东物流',
        subject: '笔试成绩查询通知',
        preview: '您的京东2026春招笔试成绩已出，请登录查询',
        body: `亲爱的同学：\n感谢您参加京东2026春季校园招聘笔试。\n您的笔试成绩已公布，请登录京东招聘官网查询。\n笔试结果不影响后续面试机会，祝您好运！\n京东校园招聘`,
        time: '2026-04-19 11:20',
        hasSchedule: false
      },
      {
        id: 'mail-006',
        avatar: '📧',
        sender: '腾讯会议',
        subject: '会议结束通知 - 周报同步会',
        preview: '您参与的"周报同步会"已于2026-04-18 17:00结束',
        body: `会议结束通知\n会议主题：周报同步会\n结束时间：2026-04-18 17:00\n会议时长：45分钟\n参会人数：8人\n会议录制已自动保存至云空间。`,
        time: '2026-04-18 17:05',
        hasSchedule: false
      },
      {
        id: 'mail-007',
        avatar: '📢',
        sender: '华为招聘',
        subject: '华为2026届校园招聘 - 终面通知',
        preview: '恭喜进入终面！面试时间：2026年5月6日 14:00',
        body: `亲爱的同学：\n恭喜你顺利通过华为2026届校园招聘技术面试，进入终面环节！\n终面安排：\n日期：2026年5月6日\n时间：14:00-15:00\n形式：视频面试\n面试官：部门主管\n请保持手机畅通，面试链接将在面试前一天发送。\n华为技术有限公司 人力资源部`,
        time: '2026-04-18 10:30',
        hasSchedule: true
      },
      {
        id: 'mail-008',
        avatar: '🎉',
        sender: 'GitHub',
        subject: 'Your monthly contribution summary',
        preview: 'You made 47 contributions in March 2026. Keep up the great work!',
        body: `Hi there!\nHere's your GitHub contribution summary for March 2026:\n\n📊 Total contributions: 47\n🔥 Longest streak: 12 days\n🎯 Most active repo: matterdays\n\nKeep coding and contributing!`,
        time: '2026-04-17 08:00',
        hasSchedule: false
      }
    ];

    localStorage.setItem(Storage.KEYS.MOCK_EMAILS, JSON.stringify(this.mockEmails));
  },

  /**
   * 获取已导入邮件 ID 集合
   */
  _getImportedIds() {
    try {
      const data = localStorage.getItem(Storage.KEYS.IMPORTED_EMAILS);
      return data ? new Set(JSON.parse(data)) : new Set();
    } catch (e) { return new Set(); }
  },

  /**
   * 标记邮件为已导入
   */
  _markImported(emailId) {
    const ids = this._getImportedIds();
    ids.add(emailId);
    localStorage.setItem(Storage.KEYS.IMPORTED_EMAILS, JSON.stringify([...ids]));
  },

  /**
   * 加载过滤设置
   */
  _loadFilter() {
    this.filter = Storage.getFilter();
  },

  /**
   * 初始化过滤UI
   */
  _initFilterUI() {
    // 优先级按钮
    document.querySelectorAll('#priority-filter .priority-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#priority-filter .priority-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.filter.minPriority = btn.dataset.level;
        Storage.saveFilter(this.filter);
      });
    });

    // 恢复选中状态
    document.querySelectorAll('#priority-filter .priority-btn').forEach(btn => {
      if (btn.dataset.level === this.filter.minPriority) {
        btn.classList.add('active');
      }
    });

    // 关键词输入
    const kwInput = document.getElementById('filter-keywords');
    if (kwInput) {
      kwInput.value = this.filter.keywords || '';
      kwInput.addEventListener('input', Utils.debounce(() => {
        this.filter.keywords = kwInput.value;
        Storage.saveFilter(this.filter);
      }, 500));
    }

    // 自动模式开关
    const toggle = document.getElementById('auto-mode-toggle');
    if (toggle) {
      const settings = Storage.getSettings();
      if (settings.autoMode) {
        toggle.querySelector('.toggle-track')?.classList.add('active');
        toggle.querySelector('.toggle-label').textContent = '开启';
      }
      toggle.addEventListener('click', () => {
        const track = toggle.querySelector('.toggle-track');
        const label = toggle.querySelector('.toggle-label');
        const isActive = track.classList.toggle('active');
        label.textContent = isActive ? '开启' : '关闭';
        Storage.saveSettings({ autoMode: isActive });
      });
    }
  },

  /**
   * 切换 Tab
   */
  switchTab(tab) {
    this.activeTab = tab;
    // 切到已导入 tab 时清除选中状态
    if (tab === 'imported') {
      this.selectedIds.clear();
    }
    this._updateTabs();
    this._updateToolbarVisibility();
    this._renderInbox();
  },

  /**
   * 更新 Tab 激活状态和计数
   */
  _updateTabs() {
    const importedIds = this._getImportedIds();
    const pendingCount = this.mockEmails.filter(e => !importedIds.has(e.id)).length;
    const importedCount = importedIds.size;

    document.querySelectorAll('.inbox-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === this.activeTab);
    });

    const pendingCountEl = document.getElementById('pending-count');
    const importedCountEl = document.getElementById('imported-count');
    if (pendingCountEl) pendingCountEl.textContent = pendingCount;
    if (importedCountEl) importedCountEl.textContent = importedCount;
  },

  /**
   * 根据 Tab 控制 toolbar 可见性
   */
  _updateToolbarVisibility() {
    const toolbar = document.getElementById('inbox-toolbar');
    if (!toolbar) return;
    toolbar.style.display = this.activeTab === 'pending' ? 'flex' : 'none';
  },

  /**
   * 渲染收件箱（按当前 Tab 过滤）
   */
  _renderInbox() {
    const list = document.getElementById('inbox-list');
    if (!list) return;

    this._updateTabs();

    const importedIds = this._getImportedIds();

    // 按 Tab 过滤邮件
    const filteredEmails = this.mockEmails.filter(email => {
      if (this.activeTab === 'imported') return importedIds.has(email.id);
      return !importedIds.has(email.id);
    });

    if (filteredEmails.length === 0) {
      const emptyMsg = this.activeTab === 'imported'
        ? '<span class="empty-icon">&#128230;</span><p>暂无已导入邮件</p>'
        : '<span class="empty-icon">&#128231;</span><p>收件箱为空</p>';
      list.innerHTML = `<div class="empty-state">${emptyMsg}</div>`;
      return;
    }

    const isPendingTab = this.activeTab === 'pending';

    list.innerHTML = filteredEmails.map(email => {
      const isSelected = isPendingTab && this.selectedIds.has(email.id);
      const scanResult = this.scannedResults[email.id];
      const isScanned = !!scanResult;
      const isImported = importedIds.has(email.id);

      let statusBadge = '';
      if (isImported) {
        // 已导入 tab：显示导入的日程数量
        const scheduleCount = scanResult?.schedules?.length || '?';
        statusBadge = `<div class="mail-parsed-badge imported">📥 已导入 ${scheduleCount} 个日程</div>`;
      } else if (isScanned) {
        statusBadge = scanResult.found
          ? '<div class="mail-parsed-badge found">✅ 识别到日程</div>'
          : '<div class="mail-parsed-badge not-found">未识别时间节点</div>';
      }

      return `
        <div class="mail-item ${isSelected ? 'selected' : ''} ${isScanned ? (scanResult.found ? 'has-schedule' : 'scanned') : ''}"
             data-id="${email.id}"
             onclick="Mail.toggleSelect('${email.id}')">
          ${isPendingTab ? '<div class="mail-checkbox"></div>' : ''}
          <div class="mail-avatar">${email.avatar}</div>
          <div class="mail-content">
            <div class="mail-header-row">
              <span class="mail-sender">${this._escapeHtml(email.sender)}</span>
              <span class="mail-time">${email.time.split(' ')[0]}</span>
            </div>
            <div class="mail-subject">${this._escapeHtml(email.subject)}</div>
            <div class="mail-preview">${this._escapeHtml(email.preview)}</div>
            ${statusBadge}
          </div>
        </div>
      `;
    }).join('');
  },

  /**
   * 选中/取消邮件
   */
  toggleSelect(id) {
    if (this.isScanning || this.isImporting) return;

    // 已导入 tab 下不可选择
    if (this.activeTab === 'imported') return;

    const importedIds = this._getImportedIds();

    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      // 已导入的不能重复选（防御性检查）
      if (importedIds.has(id)) return;
      // 只允许选中有日程的已扫描邮件
      const result = this.scannedResults[id];
      if (result && result.found) {
        this.selectedIds.add(id);
      } else if (result && !result.found) {
        // 扫描后未识别到日程，给出提示
        Reminder.showToast('ℹ️ 该邮件未识别到日程', 'info');
      } else if (Object.keys(this.scannedResults).length === 0) {
        // 未扫描也可以选择（importSelected 会自动触发扫描）
        this.selectedIds.add(id);
      }
    }

    this._updateImportButton();
    this._renderInbox();
  },

  /**
   * 更新批量导入按钮
   */
  _updateImportButton() {
    const btn = document.getElementById('btn-import-schedules');
    const count = document.getElementById('selected-count');
    if (btn) btn.disabled = this.selectedIds.size === 0;
    if (count) count.textContent = this.selectedIds.size;
  },

  /**
   * 开始扫描邮件（带动画）
   * 使用 LLM + 正则双引擎解析
   */
  async startScan() {
    if (this.isScanning) return;
    this.isScanning = true;

    // 确保在未导入 tab
    if (this.activeTab !== 'pending') {
      this.switchTab('pending');
    }

    const btnScan = document.getElementById('btn-scan-mails');
    const list = document.getElementById('inbox-list');

    // 插入进度条
    const progressBar = document.createElement('div');
    progressBar.className = 'scan-progress';
    progressBar.id = 'scan-progress-bar';
    progressBar.innerHTML = `
      <div class="scan-spinner"></div>
      <span class="scan-text">正在扫描邮件...</span>
      <div class="scan-bar"><div class="scan-bar-fill" id="scan-fill"></div></div>
    `;
    list.parentNode.insertBefore(progressBar, list);

    btnScan.disabled = true;
    btnScan.innerHTML = '<span class="scan-spinner" style="width:16px;height:16px;border-width:2px"></span> 扫描中...';

    // 重置
    this.scannedResults = {};
    this.selectedIds.clear();

    // 只扫描未导入的邮件
    const importedIds = this._getImportedIds();
    const emailsToScan = this.mockEmails.filter(e => !importedIds.has(e.id));

    if (emailsToScan.length === 0) {
      progressBar.remove();
      this.isScanning = false;
      btnScan.disabled = false;
      btnScan.innerHTML = '<span>&#128269;</span> 扫描新邮件';
      Reminder.showToast('📭 所有邮件均已导入，无需扫描', 'info');
      this._renderInbox();
      return;
    }

    // 判断是否有 LLM
    const hasLLM = typeof LLM !== 'undefined' && LLM.isConfigured();

    // 逐封扫描
    for (let i = 0; i < emailsToScan.length; i++) {
      const email = emailsToScan[i];
      await Utils.sleep(400 + Math.random() * 300); // 模拟处理时间

      // 更新进度
      const progress = ((i + 1) / emailsToScan.length * 100).toFixed(0);
      const fill = document.getElementById('scan-fill');
      const scanText = progressBar.querySelector('.scan-text');
      if (fill) fill.style.width = progress + '%';
      if (scanText) scanText.textContent = `正在扫描: ${email.sender} - ${email.subject.substring(0, 15)}...`;

      // 使用 LLM + 正则双引擎分析
      const result = await this._analyzeEmailV2(email, hasLLM);

      // 高亮当前邮件
      this.scannedResults[email.id] = result;
      this._renderInbox();

      // 自动选中符合条件的邮件（排除已导入的）
      if (result.found && this._passesFilter(result)) {
        this.selectedIds.add(email.id);
      }
    }

    // 移除进度条
    progressBar.remove();

    // 扫描完成
    const scanCount = Object.values(this.scannedResults).filter(r => r.found).length;
    Reminder.showToast(
      `✅ 扫描完成！${scanCount}封邮件识别到日程${hasLLM ? '（LLM引擎）' : '（正则引擎）'}`,
      'success',
      4000
    );

    this.isScanning = false;
    btnScan.disabled = false;
    btnScan.innerHTML = '<span>&#128269;</span> 重新扫描';
    this._updateImportButton();
  },

  /**
   * V2 邮件分析：LLM + 正则双引擎，支持多日程
   * @param {Object} email - 邮件对象
   * @param {boolean} useLLM - 是否使用 LLM
   * @returns {Object} { found: boolean, schedules: Array, source: string }
   */
  async _analyzeEmailV2(email, useLLM) {
    const text = email.body;

    if (useLLM) {
      try {
        return await this._analyzeWithLLM(email, text);
      } catch (llmError) {
        console.warn('[Mail] LLM 分析失败，降级到正则引擎:', llmError);
        return this._analyzeWithRegex(email, text);
      }
    } else {
      return this._analyzeWithRegex(email, text);
    }
  },

  /**
   * LLM 引擎分析邮件
   */
  async _analyzeWithLLM(email, text) {
    // 构造专用 prompt：要求 LLM 提取所有日程
    const currentTime = LLM._formatCurrentTime();
    const systemPrompt = `你是一个邮件日程提取助手。从邮件正文中提取所有日程信息。
规则：
- 提取所有包含时间节点的日程（面试、会议、截止日期、提醒等）
- datetime 必须是 ISO 8601 格式（如 2026-04-21T00:00:00）
- 每个日程调用一次 create_schedule 工具
- 如果邮件中没有日程信息，不要调用任何工具
- 当前时间：${currentTime}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `请从以下邮件中提取日程：\n\n发件人：${email.sender}\n主题：${email.subject}\n\n${text}` }
    ];

    const settings = LLM.getSettings();
    let baseUrl = settings.baseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify({
        model: settings.model || 'qwen-plus',
        messages,
        tools: [LLM.TOOL_CREATE_SCHEDULE],
        temperature: 0.1,
        max_tokens: 2048
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`API ${response.status}`);
    }

    const data = await response.json();
    const toolCalls = data.choices?.[0]?.message?.tool_calls || [];

    if (toolCalls.length === 0) {
      return { found: false, schedules: [], source: email.sender };
    }

    // 解析所有 tool calls 为日程列表
    const schedules = [];
    for (const tc of toolCalls) {
      if (tc.function?.name === 'create_schedule' && tc.function?.arguments) {
        try {
          const args = JSON.parse(tc.function.arguments);
          schedules.push({
            title: args.title || email.subject,
            datetime: args.datetime || '',
            priority: args.priority || 'medium',
            type: args.type || 'other',
            icon: args.icon || Utils.getScheduleIcon(args.type, args.priority),
            source: args.source || email.sender,
            description: args.description || ''
          });
        } catch (e) {
          console.warn('[Mail] 解析 tool_call 参数失败:', e);
        }
      }
    }

    return {
      found: schedules.length > 0,
      schedules,
      source: email.sender
    };
  },

  /**
   * 正则引擎分析邮件（降级方案）
   */
  _analyzeWithRegex(email, text) {
    const dates = Agent._extractDates(text);
    if (dates.length === 0) {
      const inferred = Agent._inferDates(text);
      if (inferred.length > 0) {
        const event = Agent._extractEvent(text);
        const priority = Agent._extractPriority(text);
        const source = Agent._extractSource(text);
        const schedules = inferred.map(d => ({
          title: event?.title || email.subject,
          datetime: d.full ? Agent._parseToISO(d.full) || '' : '',
          priority,
          type: event?.type || 'other',
          icon: Utils.getScheduleIcon(event?.type, priority),
          source: source || email.sender,
          description: ''
        }));
        return { found: true, schedules, source: source || email.sender };
      }
      return { found: false, schedules: [], source: email.sender };
    }

    const event = Agent._extractEvent(text);
    const priority = Agent._extractPriority(text);
    const source = Agent._extractSource(text);

    const schedules = dates.map(d => ({
      title: event?.title || email.subject,
      datetime: d.full ? Agent._parseToISO(d.full) || '' : '',
      priority,
      type: event?.type || 'other',
      icon: Utils.getScheduleIcon(event?.type, priority),
      source: source || email.sender,
      description: ''
    }));

    return { found: true, schedules, source: source || email.sender };
  },

  /**
   * 检查是否通过过滤
   */
  _passesFilter(result) {
    if (!result.schedules || result.schedules.length === 0) return false;

    // 对所有日程检查，任一通过即通过
    return result.schedules.some(schedule => {
      const priorityLevels = { low: 0, medium: 1, high: 2 };
      const minLevel = priorityLevels[this.filter.minPriority] || 0;
      const resultLevel = priorityLevels[schedule.priority] || 0;
      if (resultLevel < minLevel) return false;

      if (this.filter.keywords) {
        const blocklist = this.filter.keywords.split(/[,，]/).map(k => k.trim()).filter(k => k);
        const combined = (schedule.title || '') + ' ' + (schedule.source || '');
        if (blocklist.some(kw => combined.includes(kw))) return false;
      }

      return true;
    });
  },

  /**
   * ★ V3 批量导入日程：先显示可编辑的导入预览面板，确认后再导入
   */
  async importSelected() {
    if (this.selectedIds.size === 0) {
      Reminder.showToast('⚠️ 请先选择要导入的邮件', 'warning');
      return;
    }

    // ★ 如果还没有扫描过，自动触发扫描
    if (Object.keys(this.scannedResults).length === 0) {
      Reminder.showToast('🔍 正在扫描邮件...', 'info');
      await this.startScan();
      // startScan 完成后会自动选中符合条件的邮件
      if (this.selectedIds.size === 0) {
        return; // startScan 内部已显示 toast
      }
    }

    this.isImporting = true;

    // 收集所有选中的已扫描结果
    const allSchedules = [];
    this.selectedIds.forEach(id => {
      const result = this.scannedResults[id];
      if (!result || !result.found || !result.schedules || result.schedules.length === 0) return;
      const email = this.mockEmails.find(e => e.id === id);
      if (!email) return;
      result.schedules.forEach(s => {
        allSchedules.push({ ...s, emailId: id });
      });
    });

    if (allSchedules.length === 0) {
      Reminder.showToast('⚠️ 选中的邮件中没有可导入的日程', 'warning');
      this.isImporting = false;
      return;
    }

    // 显示导入预览面板
    this._showImportPreview(allSchedules);
  },

  /**
   * 显示导入预览面板（可编辑的日程卡片列表）
   */
  _showImportPreview(schedules) {
    const container = document.getElementById('inbox-list');
    if (!container) { this.isImporting = false; return; }

    const typeOptions = [
      { value: 'deadline', label: '截止日期' },
      { value: 'interview', label: '面试' },
      { value: 'meeting', label: '会议' },
      { value: 'reminder', label: '提醒' },
      { value: 'other', label: '其他' }
    ];

    const priorityOptions = [
      { value: 'high', label: '🔴 高优先' },
      { value: 'medium', label: '🟠 中等' },
      { value: 'low', label: '🔵 低优先' }
    ];

    const iconOptions = ['⏰','💼','📅','📝','🔔','🎯','📌','💡','🟥','🟧','🟨','🟩','🟦','🟪','⬛','⬜'];

    container.innerHTML = `
      <div class="import-preview-panel">
        <div class="import-preview-header">
          <h3>📥 导入预览（${schedules.length} 个日程）</h3>
          <p class="import-preview-hint">请确认或修改以下日程信息，然后点击「确认导入」</p>
        </div>
        <div class="import-schedule-list" id="import-schedule-list">
          ${schedules.map((s, i) => `
            <div class="import-schedule-card" data-index="${i}">
              <div class="import-card-header">
                <span class="import-card-num">#${i + 1}</span>
                <label class="import-toggle">
                  <input type="checkbox" checked data-toggle="${i}" onchange="Mail._toggleImportCard(${i})">
                  <span>导入</span>
                </label>
              </div>
              <div class="import-card-body" id="import-card-body-${i}">
                <div class="import-field">
                  <label>📋 事件名称</label>
                  <input type="text" class="import-input" data-field="title" data-index="${i}" value="${this._escapeHtml(s.title)}" />
                </div>
                <div class="import-field">
                  <label>📅 日期时间</label>
                  <input type="text" class="import-input" data-field="datetime" data-index="${i}" value="${this._escapeHtml(s.datetime)}" />
                </div>
                <div class="import-field-row">
                  <div class="import-field">
                    <label>⚡ 优先级</label>
                    <select class="import-select" data-field="priority" data-index="${i}">
                      ${priorityOptions.map(o => `<option value="${o.value}" ${s.priority === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                    </select>
                  </div>
                  <div class="import-field">
                    <label>📂 类型</label>
                    <select class="import-select" data-field="type" data-index="${i}">
                      ${typeOptions.map(o => `<option value="${o.value}" ${s.type === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="import-field">
                  <label>🎨 图标</label>
                  <div class="import-icon-row" data-field="icon" data-index="${i}">
                    ${iconOptions.map(ic => `<button type="button" class="import-icon-btn ${s.icon === ic ? 'active' : ''}" data-icon="${ic}" onclick="Mail._selectImportIcon(${i}, '${ic}')">${ic}</button>`).join('')}
                  </div>
                  <input type="hidden" class="import-icon-hidden" data-index="${i}" value="${s.icon}" />
                </div>
                <div class="import-field">
                  <label>🏢 来源</label>
                  <input type="text" class="import-input" data-field="source" data-index="${i}" value="${this._escapeHtml(s.source)}" />
                </div>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="import-preview-actions">
          <button class="btn-neu btn-neu-ghost" onclick="Mail._cancelImport()">取消</button>
          <button class="btn-neu btn-neu-primary" onclick="Mail._confirmImport()">✅ 确认导入</button>
        </div>
      </div>
    `;

    // 存储临时数据
    this._importSchedules = schedules;
  },

  /**
   * 切换导入卡片启用/禁用
   */
  _toggleImportCard(index) {
    const checkbox = document.querySelector(`input[data-toggle="${index}"]`);
    const body = document.getElementById(`import-card-body-${index}`);
    if (body) {
      body.style.opacity = checkbox?.checked ? '1' : '0.4';
      body.style.pointerEvents = checkbox?.checked ? 'auto' : 'none';
    }
  },

  /**
   * 选择导入图标
   */
  _selectImportIcon(index, icon) {
    // 取消所有 active
    document.querySelectorAll(`.import-icon-row[data-index="${index}"] .import-icon-btn`).forEach(btn => {
      btn.classList.remove('active');
    });
    // 激活当前
    const activeBtn = document.querySelector(`.import-icon-btn[data-icon="${icon}"][onclick*="${index}"]`);
    if (activeBtn) activeBtn.classList.add('active');
    // 更新 hidden
    const hidden = document.querySelector(`.import-icon-hidden[data-index="${index}"]`);
    if (hidden) hidden.value = icon;
  },

  /**
   * 取消导入
   */
  _cancelImport() {
    this._importSchedules = null;
    this.isImporting = false;
    this._updateToolbarVisibility();
    this._renderInbox();
  },

  /**
   * 确认导入：从表单读取数据，创建日程
   */
  _confirmImport() {
    if (!this._importSchedules) { this.isImporting = false; return; }

    let added = 0;
    let importedEmailIds = new Set();

    this._importSchedules.forEach((schedule, index) => {
      // 检查是否启用
      const checkbox = document.querySelector(`input[data-toggle="${index}"]`);
      if (!checkbox?.checked) return;

      // 从表单读取修改后的值
      const title = document.querySelector(`input[data-field="title"][data-index="${index}"]`)?.value?.trim();
      const datetime = document.querySelector(`input[data-field="datetime"][data-index="${index}"]`)?.value?.trim();
      const priority = document.querySelector(`select[data-field="priority"][data-index="${index}"]`)?.value;
      const type = document.querySelector(`select[data-field="type"][data-index="${index}"]`)?.value;
      const source = document.querySelector(`input[data-field="source"][data-index="${index}"]`)?.value?.trim();
      const icon = document.querySelector(`.import-icon-hidden[data-index="${index}"]`)?.value;

      if (!title || !datetime) return;

      const isoDatetime = Agent._parseToISO(datetime);
      if (!isoDatetime) return;

      ScheduleManager.add({
        title,
        datetime: isoDatetime,
        priority: priority || 'medium',
        type: type || 'other',
        icon: icon || Utils.getScheduleIcon(type, priority),
        source: source || '邮件导入',
        description: ''
      });

      added++;
      if (schedule.emailId) importedEmailIds.add(schedule.emailId);
    });

    // 标记邮件已导入
    importedEmailIds.forEach(id => this._markImported(id));

    Reminder.showToast(
      `✅ 成功导入 ${added} 个日程`,
      'success',
      4000
    );

    // 清理状态
    this._importSchedules = null;
    this.selectedIds.clear();
    this._updateImportButton();
    this.isImporting = false;

    // ★ 导入成功后自动切到已导入 tab
    this.switchTab('imported');

    // 刷新其他视图
    if (typeof Dashboard !== 'undefined') {
      Dashboard.refresh();
      Dashboard.refreshAIInsight(); // 邮件导入日程后重新生成 AI 提醒
    }
    if (typeof Calendar !== 'undefined') Calendar.refresh();
  },

  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
