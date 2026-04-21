/* ============================================
   MatterDays - Agent Chat Module
   
   职责：
     - Chat Session 会话管理（创建/保存/恢复/清空）
     - 多轮对话处理循环（工具调用循环）
     - Chat UI 渲染（消息追加、格式化、typing）
     - Chat Mode 被动记忆双轨钩子
     - 用户画像摘要渲染
   
   依赖：agent.js (核心状态), llm.js, storage.js
   被 index.html 在 agent.js 之后加载
   ============================================ */

/* ========================================
   Chat Session 会话管理
   （挂载到 Agent 对象上，保持全局命名一致）
   ======================================== */

/**
 * 进入 Agent 视图时调用：初始化/恢复当前会话
 * 读取 localStorage 中的最新会话，加载历史消息到 UI
 */
Agent.initChatSession = function() {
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
};

/**
 * 内部：创建新会话（内存 + localStorage）
 */
Agent._newChatSession = function() {
  this.currentSessionId = Storage.createChatSessionId();
  this.chatHistory = [];
  this._saveCurrentSession('新对话');
  this._updateSessionTitleUI();
};

/**
 * 启动新会话（公开方法，供按钮调用）
 */
Agent.newSession = function() {
  this._newChatSession();
  this._renderChatMessages();
  this._updateSessionTitleUI();
  Reminder.showToast('✨ 已开启新对话', 'info');
};

/**
 * 清空当前会话历史（不删除会话本身）
 */
Agent.clearCurrentSession = function() {
  if (!this.currentSessionId) return;
  this.chatHistory = [];
  this._saveCurrentSession('新对话');
  this._renderChatMessages();
  Reminder.showToast('🗑️ 当前对话已清空', 'info');
};

/**
 * 保存当前会话到 localStorage
 */
Agent._saveCurrentSession = function(titleHint) {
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
};

/**
 * 强制重置处理状态（切换页面时调用，防止卡死）
 */
Agent._resetChatProcessing = function() {
  this.isChatProcessing = false;
  this._showTyping(false);
};

/* ========================================
   Chat Mode — 消息发送 & 处理循环
   ======================================== */

/**
 * 发送 Chat 消息（入口）
 */
Agent.sendChatMessage = async function() {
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
};

/**
 * 快捷问题入口
 */
Agent.askQuickQuestion = function(question) {
  document.getElementById('chat-input').value = question;
  this.sendChatMessage();
};

/**
 * 核心：处理一轮对话（含多轮工具调用循环）— 流式版本
 */
Agent._processChatTurn = async function(userMessage) {
  this.isChatProcessing = true;
  this._showTyping(true);

  try {
    // 构建上下文
    const context = this._buildChatContext();

    // 第一轮流式调用 LLM
    let bubble = null;
    let pendingToolCalls = null;
    let response = await LLM.chatStream(
      userMessage, this.chatHistory, context,
      // onText: 流式文本回调
      (fullText) => {
        this._showTyping(false);
        if (!bubble) bubble = this._createStreamedBubble();
        this._updateStreamedBubble(bubble, fullText, false);
      },
      // onToolCalls: 工具调用完成回调
      (toolCalls) => { pendingToolCalls = toolCalls; }
    );

    // 如果流式返回了 tool_calls，优先使用（流式 tool_calls 在最后才完整）
    if (pendingToolCalls && pendingToolCalls.length > 0) {
      response.toolCalls = pendingToolCalls;
      response.textReply = response.textReply || '';
    }

    let loopCount = 0;
    const MAX_LOOPS = 5;

    // 工具调用循环
    while (response.toolCalls && response.toolCalls.length > 0 && loopCount < MAX_LOOPS) {
      this._showTyping(false);
      // 如果有正在流式显示的文本气泡，标记完成
      if (bubble) {
        this._updateStreamedBubble(bubble, response.textReply || '', true);
        bubble = null;
      }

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

        this.chatHistory.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(toolResult)
        });
        this._saveCurrentSession();
      }

      // 继续流式对话
      this._showTyping(true);
      pendingToolCalls = null;
      response = await LLM.chatContinueStream(
        this.chatHistory, context,
        (fullText) => {
          this._showTyping(false);
          if (!bubble) bubble = this._createStreamedBubble();
          this._updateStreamedBubble(bubble, fullText, false);
        },
        (toolCalls) => { pendingToolCalls = toolCalls; }
      );

      if (pendingToolCalls && pendingToolCalls.length > 0) {
        response.toolCalls = pendingToolCalls;
      }
      loopCount++;
    }

    this._showTyping(false);

    // 最终文本回复
    if (response.textReply) {
      if (bubble) {
        // 流式气泡存在，标记完成
        this._updateStreamedBubble(bubble, response.textReply, true);
      } else {
        // 非流式（不应发生，但做兜底）
        this._appendBotMessage(response.textReply);
      }
      this.chatHistory.push({ role: 'assistant', content: response.textReply });
      this._saveCurrentSession();
    } else if (loopCount >= MAX_LOOPS) {
      if (bubble) {
        this._updateStreamedBubble(bubble, '（已达到最大处理轮次）', true);
      } else {
        this._appendBotMessage('（已达到最大处理轮次）');
      }
    } else {
      if (!response.textReply && !response.toolCalls) {
        if (bubble) {
          this._updateStreamedBubble(bubble, '抱歉，我没有生成有效回复。', true);
        } else {
          this._appendBotMessage('抱歉，我没有生成有效回复。');
        }
      }
    }

    // ★ Chat Mode 被动记忆双轨钩子
    await this._chatPassiveMemoryHook(userMessage);

  } catch (e) {
    this._showTyping(false);
    console.error('[Chat] Error:', e);
    this._appendBotMessage(`❌ 出错了：${e.message}。请稍后重试。`);
  }

  this.isChatProcessing = false;
};

/**
 * 构建 Chat Mode 上下文数据
 */
Agent._buildChatContext = function() {
  const contacts = Storage.getContacts();

  // 联系人概要（精简版）
  const contactsSummary = contacts.length > 0
    ? contacts.map(c => `${c.name}(${Object.keys(c.attrs||{}).length}项属性)`).join('、')
    : '暂无联系人';

  // 用户画像摘要
  const userProfileSummary = Storage.getUserProfileSummary();

  return { contactsSummary, userProfileSummary };
};

/* ========================================
   Chat UI 渲染方法
   ======================================== */

Agent._renderChatMessages = function() {
  const container = document.getElementById('chat-messages');
  if (!container) return;

  container.innerHTML = '';

  if (this.chatHistory.length === 0) {
    // 显示欢迎消息
    container.innerHTML = `
      <div class="chat-welcome">
        <div class="chat-avatar bot">🌡️</div>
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
          <div class="chat-avatar bot">🌡️</div>
          <div class="chat-bubble bot">${this._renderMarkdown(msg.content)}</div>`;
        container.appendChild(div);
      }
      // 跳过 tool 角色消息（不出现在 UI）
    }
  }

  this._scrollChatBottom();
};

/**
 * 更新会话标题 UI
 */
Agent._updateSessionTitleUI = function() {
  const titleEl = document.getElementById('chat-session-title');
  if (!titleEl) return;

  const sessions = Storage.getChatSessions();
  const current = sessions.find(s => s.id === this.currentSessionId);
  titleEl.textContent = current?.title || '新对话';
};

Agent._appendUserMessage = function(text) {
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
};

Agent._appendBotMessage = function(text) {
  const container = document.getElementById('chat-messages');

  const div = document.createElement('div');
  div.className = 'chat-message bot-msg';
  div.innerHTML = `
    <div class="chat-avatar bot">🌡️</div>
    <div class="chat-bubble bot">${this._renderMarkdown(text)}</div>
  `;
  container.appendChild(div);
  this._scrollChatBottom();
};

/**
 * ★ 创建一个空的 bot 消息气泡（流式输出用）
 * 返回气泡元素，后续通过 updateStreamedMessage 更新内容
 * @returns {HTMLElement} bubble 元素
 */
Agent._createStreamedBubble = function() {
  const container = document.getElementById('chat-messages');
  const welcomeEl = container.querySelector('.chat-welcome');
  if (welcomeEl) welcomeEl.remove();

  const div = document.createElement('div');
  div.className = 'chat-message bot-msg';
  div.innerHTML = `
    <div class="chat-avatar bot">🌡️</div>
    <div class="chat-bubble bot"><span class="stream-cursor">▍</span></div>
  `;
  container.appendChild(div);
  this._scrollChatBottom();

  return div.querySelector('.chat-bubble.bot');
};

/**
 * ★ 更新流式消息气泡内容
 * @param {HTMLElement} bubble - _createStreamedBubble 返回的元素
 * @param {string} text - 当前累积的完整文本
 * @param {boolean} isDone - 是否流式结束
 */
Agent._updateStreamedBubble = function(bubble, text, isDone) {
  if (!bubble) return;
  bubble.innerHTML = this._renderMarkdown(text) + (isDone ? '' : '<span class="stream-cursor">▍</span>');
  this._scrollChatBottom();
};

/**
 * ★ 轻量级 Markdown 渲染器
 * 支持：标题、粗体、斜体、代码块、行内代码、列表、链接、表格、引用块
 */
Agent._renderMarkdown = function(text) {
  // 先转义 HTML 特殊字符
  let html = this._escapeHtml(text);

  // 代码块（必须在其他处理之前，避免内部被转义）
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, function(match, lang, code) {
    const langLabel = lang ? `<span class="md-code-lang">${lang}</span>` : '';
    return `<div class="md-code-block">${langLabel}<pre><code>${code.trim()}</code></pre></div>`;
  });

  // 行内代码
  html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');

  // 标题 (### → h3, ## → h2, # → h1)
  html = html.replace(/^### (.+)$/gm, '<h4 class="md-h4">$1</h4>');
  html = html.replace(/^## (.+)$/gm, '<h3 class="md-h3">$1</h3>');
  html = html.replace(/^# (.+)$/gm, '<h2 class="md-h2">$1</h2>');

  // 引用块
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="md-blockquote">$1</blockquote>');

  // 粗体 + 斜体
  html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

  // 无序列表（连续的列表项）
  html = html.replace(/^[-*] (.+)$/gm, '<li class="md-li">$1</li>');
  // 包裹连续的 li 为 ul
  html = html.replace(/((?:<li class="md-li">.*?<\/li>\n?)+)/g, '<ul class="md-ul">$1</ul>');

  // 有序列表
  html = html.replace(/^\d+\. (.+)$/gm, '<li class="md-li ol-li">$1</li>');

  // 表格（简单支持）
  html = html.replace(/^\|(.+)\|$/gm, function(match, content) {
    const cells = content.split('|').map(c => c.trim());
    // 跳过分隔行
    if (cells.every(c => /^[-:]+$/.test(c))) return '';
    const tag = 'td';
    const cellHtml = cells.map(c => `<${tag} class="md-td">${c}</${tag}>`).join('');
    return `<tr class="md-tr">${cellHtml}</tr>`;
  });
  // 包裹连续的 tr 为 table
  html = html.replace(/((?:<tr class="md-tr">.*?<\/tr>\n?)+)/g, '<table class="md-table">$1</table>');

  // 链接
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" class="md-link">$1</a>');

  // 换行（代码块和块级元素内已有换行，其余单换行→空格，双换行→段落分隔）
  html = html.replace(/\n\n/g, '</p><p class="md-p">');
  html = html.replace(/\n/g, '<br>');

  // 清理首尾
  html = '<p class="md-p">' + html + '</p>';
  html = html.replace(/<p class="md-p"><\/p>/g, '');
  // 清理块级元素前后的空 p
  html = html.replace(/<p class="md-p">( <\/p>)?(<div|<ul|<ol|<table|<blockquote|<h[2-4])/g, '$2');
  html = html.replace(/(<\/div>|<\/ul>|<\/ol>|<\/table>|<\/blockquote>|<\/h[2-4]>)(<\/p>)?/g, '$1');
  // 清理块级元素前的 <br>
  html = html.replace(/<br>(<div|<ul|<ol|<table|<blockquote|<h[2-4]|<li)/g, '$1');

  return html;
};

Agent._showTyping = function(show) {
  const el = document.getElementById('chat-typing');
  if (el) el.classList.toggle('hidden', !show);
  if (show) this._scrollChatBottom();
};

Agent._scrollChatBottom = function() {
  const container = document.getElementById('chat-messages');
  if (container) requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
};

/* ========================================
   Chat Mode 被动记忆双轨钩子
   区别于 Schedule Mode 的 hook：
   这里检测「他人信息」和「自身信息」两条线
   ======================================== */

Agent._chatPassiveMemoryHook = async function(userMessage) {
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
      console.log('[ChatPassiveMemory] 已捕获并保存信息');
    }

  } catch (e) {
    console.warn('[ChatPassiveMemory] hook error:', e.message);
  }
};
