/* ============================================
   MatterDays - App Entry
   SPA路由、视图切换、全局初始化
   ============================================ */

const App = {
  currentView: null,  // 初始为 null，允许首次加载时执行 Dashboard.init()
  _isClearingAll: false,  // 防抖标志

  /**
   * 应用初始化
   */
  init() {
    // 路由监听
    window.addEventListener('hashchange', () => this.handleRoute());

    // 初始化氛围引擎（异步，不阻塞UI）
    if (typeof Ambience !== 'undefined') {
      Ambience.init();
    }

    // 初始化 LLM
    this.initLLM();

    // 处理初始路由
    this.handleRoute();

    // 初始化提醒
    Reminder.init();

    console.log('⏰ MatterDays 已启动');
  },

  /**
   * 初始化 LLM 相关
   */
  initLLM() {
    // 渲染预设按钮
    const presetGrid = document.getElementById('llm-preset-grid');
    if (presetGrid && typeof LLM !== 'undefined') {
      presetGrid.innerHTML = LLM.presets.map((p, i) =>
        `<button class="llm-preset-btn" onclick="LLM.applyPreset(${i})">${p.icon} ${p.name}</button>`
      ).join('');
    }

    // 更新状态指示器
    if (typeof LLM !== 'undefined') {
      LLM.updateStatusIndicator();
    }
  },

  /**
   * 处理路由
   */
  handleRoute() {
    const hash = window.location.hash || '#/';
    let viewName = 'dashboard';

    if (hash.includes('schedule')) viewName = 'schedule';
    else if (hash.includes('agent')) viewName = 'agent';
    else if (hash.includes('calendar')) viewName = 'calendar';
    else if (hash.includes('mail')) viewName = 'mail';
    else if (hash.includes('contacts')) viewName = 'contacts';

    this.switchView(viewName);
  },

  /**
   * 切换视图
   */
  switchView(viewName) {
    if (this.currentView === viewName) return;

    // 离开旧视图时做清理
    const prevView = this.currentView;
    if (prevView === 'agent' && typeof Agent !== 'undefined') {
      Agent._resetChatProcessing(); // 防切换后 typing 残留导致无法发消息
    }

    this.currentView = viewName;

    // 更新导航高亮
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.view === viewName);
    });

    // 切换视图显示
    document.querySelectorAll('.view').forEach(view => {
      view.classList.remove('active');
    });

    const targetView = document.getElementById(`view-${viewName}`);
    if (targetView) {
      targetView.classList.add('active');
    }

    // 初始化/刷新视图
    switch (viewName) {
      case 'dashboard':
        Dashboard.init();
        break;
      case 'schedule':
        // 日程提取视图：更新 LLM 状态指示器
        if (typeof LLM !== 'undefined') LLM.updateStatusIndicator();
        break;
      case 'agent':
        // AI 对话视图：初始化/恢复会话 + 渲染侧边栏
        if (typeof Agent !== 'undefined') {
          Agent.initChatSession();
          Agent.renderSessionList();
          Agent.renderUserProfileSummary();
          setTimeout(() => document.getElementById('chat-input')?.focus(), 100);
        }
        break;
      case 'calendar':
        Calendar.init();
        break;
      case 'mail':
        if (typeof Mail !== 'undefined') Mail.init();
        break;
      case 'contacts':
        ContactManager.init();
        break;
    }
  },

  /**
   * 导航
   */
  navigate(path) {
    window.location.hash = path;
  },

  /**
   * 刷新所有视图
   */
  refreshAll() {
    Dashboard.refresh();
    Calendar.refresh();
  },

  /**
   * 清空所有数据（带防抖）
   * 包含：日程、联系人、用户画像、设置、过滤器、天气位置、LLM设置
   */
  clearAllData() {
    // 防抖：如果正在清除则忽略
    if (this._isClearingAll) return;
    this._isClearingAll = true;

    if (confirm('确定要清空所有数据吗？\n包含日程、联系人、用户画像、LLM设置等，此操作不可恢复。')) {
      // 清除所有 Storage key
      Object.values(Storage.KEYS).forEach(key => {
        try { localStorage.removeItem(key); } catch (e) { console.warn('清除失败:', key, e); }
      });
      Reminder.showToast('🗑️ 所有数据已清空', 'info');
      // 刷新视图
      this.refreshAll();
    }

    // 延迟重置防抖标志，防止快速连续点击
    setTimeout(() => {
      this._isClearingAll = false;
    }, 500);
  }
};

// 启动应用
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
