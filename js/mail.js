/* ============================================
   MatterDays - Mail Center (V2)
   邮件中心：mock邮件数据、自动扫描、过滤规则
   ============================================ */

const Mail = {
  mockEmails: [],
  selectedIds: new Set(),
  scannedResults: {},
  isScanning: false,
  filter: { minPriority: 'low', keywords: '' },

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
   * 初始化mock邮件数据
   */
  _initMockEmails() {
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
   * 渲染收件箱
   */
  _renderInbox() {
    const list = document.getElementById('inbox-list');
    if (!list) return;

    if (this.mockEmails.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">&#128231;</span>
          <p>收件箱为空</p>
        </div>
      `;
      return;
    }

    list.innerHTML = this.mockEmails.map(email => {
      const isSelected = this.selectedIds.has(email.id);
      const scanResult = this.scannedResults[email.id];
      const isScanned = !!scanResult;

      let statusBadge = '';
      if (isScanned) {
        statusBadge = scanResult.found
          ? '<div class="mail-parsed-badge found">✅ 识别到日程</div>'
          : '<div class="mail-parsed-badge not-found">未识别时间节点</div>';
      }

      return `
        <div class="mail-item ${isSelected ? 'selected' : ''} ${isScanned ? (scanResult.found ? 'has-schedule' : 'scanned') : ''}"
             data-id="${email.id}"
             onclick="Mail.toggleSelect('${email.id}')">
          <div class="mail-checkbox"></div>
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
    if (this.isScanning) return;

    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      // 只允许选中有日程的已扫描邮件
      const result = this.scannedResults[id];
      if (result && result.found) {
        this.selectedIds.add(id);
      } else if (Object.keys(this.scannedResults).length === 0) {
        // 未扫描也可以选择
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
   */
  async startScan() {
    if (this.isScanning) return;
    this.isScanning = true;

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

    // 逐封扫描
    for (let i = 0; i < this.mockEmails.length; i++) {
      const email = this.mockEmails[i];
      await Utils.sleep(600 + Math.random() * 400); // 模拟处理时间

      // 更新进度
      const progress = ((i + 1) / this.mockEmails.length * 100).toFixed(0);
      const fill = document.getElementById('scan-fill');
      const scanText = progressBar.querySelector('.scan-text');
      if (fill) fill.style.width = progress + '%';
      if (scanText) scanText.textContent = `正在扫描: ${email.sender} - ${email.subject.substring(0, 15)}...`;

      // 使用Agent引擎分析
      const result = this._analyzeEmail(email);

      // 高亮当前邮件
      this.scannedResults[email.id] = result;
      this._renderInbox();

      // 自动选中符合条件的邮件
      if (result.found && this._passesFilter(result)) {
        this.selectedIds.add(email.id);
      }
    }

    // 移除进度条
    progressBar.remove();

    // 扫描完成
    const scanCount = Object.values(this.scannedResults).filter(r => r.found).length;
    Reminder.showToast(
      `✅ 扫描完成！${scanCount}封邮件识别到日程`,
      'success',
      4000
    );

    this.isScanning = false;
    btnScan.disabled = false;
    btnScan.innerHTML = '<span>&#128269;</span> 重新扫描';
    this._updateImportButton();
  },

  /**
   * 分析单封邮件
   */
  _analyzeEmail(email) {
    const text = email.body;

    // 提取日期
    const dates = Agent._extractDates(text);
    if (dates.length === 0) {
      const inferred = Agent._inferDates(text);
      if (inferred.length > 0) {
        return { found: true, dates: inferred, event: Agent._extractEvent(text), priority: Agent._extractPriority(text), source: Agent._extractSource(text) };
      }
      return { found: false };
    }

    const event = Agent._extractEvent(text);
    const priority = Agent._extractPriority(text);
    const source = Agent._extractSource(text);

    return { found: true, dates, event, priority, source };
  },

  /**
   * 检查是否通过过滤
   */
  _passesFilter(result) {
    // 优先级过滤
    const priorityLevels = { low: 0, medium: 1, high: 2 };
    const minLevel = priorityLevels[this.filter.minPriority] || 0;
    const resultLevel = priorityLevels[result.priority] || 0;
    if (resultLevel < minLevel) return false;

    // 关键词过滤
    if (this.filter.keywords) {
      const blocklist = this.filter.keywords.split(/[,，]/).map(k => k.trim()).filter(k => k);
      const combined = (result.event?.title || '') + ' ' + (result.source || '');
      if (blocklist.some(kw => combined.includes(kw))) return false;
    }

    return true;
  },

  /**
   * 批量导入日程
   */
  importSelected() {
    if (this.selectedIds.size === 0) {
      Reminder.showToast('⚠️ 请先扫描邮件并选择要导入的日程', 'warning');
      return;
    }

    let added = 0;
    let skipped = 0;

    this.selectedIds.forEach(id => {
      const result = this.scannedResults[id];
      if (!result || !result.found || !result.dates || result.dates.length === 0) {
        skipped++;
        return;
      }

      const email = this.mockEmails.find(e => e.id === id);
      if (!email) return;

      const mainDate = result.dates[0];
      const datetime = this._dateObjToISO(mainDate);

      ScheduleManager.add({
        title: result.event?.title || email.subject,
        datetime,
        priority: result.priority || 'medium',
        type: result.event?.type || 'other',
        source: result.source || email.sender,
        description: email.body.substring(0, 200)
      });

      added++;
    });

    Reminder.showToast(
      `✅ 成功导入 ${added} 个日程${skipped > 0 ? `，跳过 ${skipped} 个` : ''}`,
      'success',
      4000
    );

    // 清空选择
    this.selectedIds.clear();
    this._updateImportButton();
    this._renderInbox();

    // 刷新其他视图
    if (typeof Dashboard !== 'undefined') Dashboard.refresh();
    if (typeof Calendar !== 'undefined') Calendar.refresh();
  },

  /**
   * 日期对象转ISO
   */
  _dateObjToISO(dateObj) {
    if (!dateObj) return new Date().toISOString();
    if (dateObj.full) {
      return Agent._parseToISO(dateObj.full) || new Date().toISOString();
    }
    return new Date().toISOString();
  },

  _escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
