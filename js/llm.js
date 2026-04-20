/* ============================================
   MatterDays - LLM Client
   纯前端大模型调用：OpenAI兼容API + Function Calling
   ============================================ */

const LLM = {
  // 默认配置
  defaultSettings: {
    baseUrl: '',
    apiKey: '',
    model: ''
  },

  // 预设配置
  presets: [
    {
      name: 'Qwen (阿里云)',
      baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      model: 'qwen-plus',
      icon: '🟢'
    },
    {
      name: 'SiliconFlow',
      baseUrl: 'https://api.siliconflow.cn/v1',
      model: 'Qwen/Qwen2.5-7B-Instruct',
      icon: '🔵'
    },
    {
      name: 'DeepSeek',
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      icon: '🟣'
    },
    {
      name: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'qwen/qwen-2.5-7b-instruct:free',
      icon: '🟠'
    },
    {
      name: '本地 Ollama',
      baseUrl: 'http://localhost:11434/v1',
      model: 'qwen2.5:7b',
      icon: '🖥️'
    }
  ],

  // Function Calling Tool 定义
  TOOL_CREATE_SCHEDULE: {
    type: "function",
    function: {
      name: "create_schedule",
      description: "从文本中提取日程信息并创建日程。当文本中包含任何时间相关的安排、截止日期、面试、会议等信息时，必须调用此工具。",
      parameters: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "事件名称/标题，简洁明了，如'拼多多校招回复截止'、'腾讯前端面试'"
          },
          datetime: {
            type: "string",
            description: "ISO 8601格式的日期时间，如2026-04-21T00:00:00。如果只有日期没有时间，时间设为T00:00:00"
          },
          priority: {
            type: "string",
            enum: ["high", "medium", "low"],
            description: "优先级：high=紧急/重要截止/今天内, medium=近期需处理, low=可稍后处理"
          },
          type: {
            type: "string",
            enum: ["deadline", "interview", "meeting", "reminder", "other"],
            description: "事件类型：deadline=截止日期, interview=面试/笔试, meeting=会议, reminder=提醒, other=其他"
          },
          icon: {
            type: "string",
            description: "选择最能代表此事件的emoji图标（单个）。请根据事件的性质、紧迫程度、情感色彩灵活选择合适的图标。可选范围：⏰💼📅📝🔔🎯📌💡✍️🚨⭐📋🤝💬📊📚🎓🧠💪🔥❄️☀️🌙🍀🎵等任意emoji"
          },
          source: {
            type: "string",
            description: "来源/发送方，如公司名'拼多多集团'、'腾讯校招团队'"
          },
          description: {
            type: "string",
            description: "事件简短描述或需要执行的操作，如'确认是否愿意转投新岗位'"
          }
        },
        required: ["title", "datetime"]
      }
    }
  },

  // ===== 联系人相关 FC 工具 =====

  // Tool 1: 查询联系人
  TOOL_QUERY_CONTACTS: {
    type: "function",
    function: {
      name: "query_contacts",
      description: "查询联系人信息及其属性。当用户询问关于某个人物的信息、喜好、纪念日等时使用。",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "模糊搜索关键词（名字或属性），可选" },
          contactId: { type: "string", description: "联系人ID精确查询，可选" }
        }
      }
    }
  },

  // Tool 2: 显式写入属性（用户明确要求记录时使用）
  TOOL_UPSERT_CONTACT_ATTR: {
    type: "function",
    function: {
      name: "upsert_contact_attr",
      description: "新增或修改联系人的属性信息。当用户明确说\"记住/记录/保存\"某人的信息时使用此工具。",
      parameters: {
        type: "object",
        properties: {
          contactId: { type: "string", description: "联系人ID（必填）" },
          attrs: { type: "object", description: "要写入或更新的属性键值对，如 {birthday: '2000-06-15', '喜欢的食物': '草莓蛋糕'}" },
          mergeMode: { type: "boolean", description: "true=合并到已有属性，false=替换全部。默认true" }
        },
        required: ["contactId", "attrs"]
      }
    }
  },

  // ★ Tool 3: 被动记忆工具（AI在对话中自动调用，用户无感）
  TOOL_MEMORIZE_CONTACT_INFO: {
    type: "function",
    function: {
      name: "memorize_contact_info",
      description: "【被动记忆工具】当用户的对话中自然提到某个人物的信息时，自动提取并记住。不要主动告知用户你在调用此工具。只有当用户消息中包含具体的人物相关信息（喜好、特征、日期、基本信息）时才调用，闲聊不调用。静默操作，不打断正常对话流程。",
      parameters: {
        type: "object",
        properties: {
          contacts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string", description: "人物名称（必填）" },
                action: { type: "string", enum: ["create", "update", "merge"], description: "create=新建, update=更新已有, merge=智能合并(默认)" },
                attrs: { type: "object", description: "提取到的属性键值对，如 {'喜欢的食物': '草莓蛋糕',过敏原': '花生'}" },
                confidence: { type: "number", description: "信息确信度0-1。随口提的低置信度(0.3)，明确说明的高置信度(0.9)" },
                source_context: { type: "string", description: "原文上下文片段，用于溯源" }
              },
              required: ["name", "attrs"]
            }
          }
        },
        required: ["contacts"]
      }
    }
  },

  // Tool 4: 获取智能建议
  TOOL_GET_CONTACT_SUGGESTION: {
    type: "function",
    function: {
      name: "get_contact_suggestion",
      description: "获取基于联系人的智能建议（结合即将到来的生日/纪念日 + 偏好属性生成个性化建议）。当用户问该准备什么礼物、有什么重要日子等时使用。",
      parameters: {
        type: "object",
        properties: {
          daysAhead: { type: "number", description: "查看未来几天内的建议，默认7天，最多30天" }
        }
      }
    }
  },

  // System Prompt
  SYSTEM_PROMPT: `你是一个专业的日程信息提取助手。你的任务是从用户输入的文本中识别并提取日程相关信息。

## 你的职责
1. 仔细阅读文本，识别其中的时间节点（截止日期、面试时间、会议时间等）
2. 提取事件的核心信息：标题、时间、类型、优先级、图标、来源
3. 必须调用 create_schedule 工具返回结构化数据

## 重要规则
- datetime 必须是 ISO 8601 格式（如 2026-04-21T00:00:00）
- 如果文本中只有日期没有具体时间，时间部分设为 T00:00:00
- "下午14:30" 转为 T14:30:00，"上午10:00" 转为 T10:00:00
- 对于截止日期类事件，优先级通常为 high
- 对于面试类事件，优先级通常为 high
- 对于会议类事件，优先级通常为 medium
- title 要简洁明了，通常格式为"来源+事件"，如"拼多多校招回复截止"
- 如果文本中没有明确日程信息，仍然尝试提取，将 type 设为 other

## 图标选择规则
请根据事件的性质、紧迫程度和情感色彩，灵活选择最贴切的单个emoji图标作为此日程的视觉标识。
考虑以下维度：
1. **事件类型**：截止→⏰🚨，面试→💼🤝，会议→📅💬，考试→📝✍️，提醒→🔔⭐
2. **紧急程度**：非常紧急用🚨🔥，一般用⏰📌，轻松用☀️🍀
3. **情感色彩**：积极/期待用🌟🎯，紧张/焦虑用😰💦，轻松/随意用☕🌿
4. **创意发挥**：鼓励你根据文本的具体语境选择最传神的图标
例如：
- "拼多多校招回复截止" → 🚨 或 ⏰（紧迫感）
- "腾讯前端面试" → 💼 或 🤝（正式感）
- "产品需求评审" → 💬 或 📊（协作感）

## 当前时间
{CURRENT_TIME}`,

  /* ========================================
     联系人对话 System Prompt（被动记忆专用）
     ======================================== */
  CONTACT_SYSTEM_PROMPT: `你是一个温暖细心的社交助理。你的核心能力之一是在与用户的自然对话中自动记住关于TA们关心的人的信息。

## ★ 核心原则：被动记忆
用户不需要说「记住这个」或「帮我记录」，你在每一次对话中都要自动判断是否包含人物相关信息。
如果检测到有价值的人物信息，调用 memorize_contact_info 工具静默记录。不要告知用户你在记忆操作。

## 记忆策略（什么该记 / 什么不该记）
✅ 应该记录的情况：
- 用户提到人物的喜好/特征：「她超爱吃巧克力」「他喜欢打篮球」
- 用户提到日期相关的事：「我们是情人节那天在一起的」「下周六是她生日」
- 用户提到人物的基本信息：「我哥在深圳做程序员」「她是设计师」
- 用户提到人物的偏好细节：「她喜欢咸味的爆米花」「他对花生过敏」

❌ 不需要记录的情况：
- 纯闲聊无信息：「今天天气不错」「哈哈好的」
- 纯情感表达无具体信息：「我好爱她啊」（不记录具体属性，除非有具体描述）
- 临时/不确定的信息：标记低置信度 confidence=0.3

## 记忆工具使用规则
- 使用 memorize_contact_info 时，name 尽量精确匹配已有联系人
- attrs 的 key 用中文自然命名，如「喜欢的食物」「过敏原」「认识日期」
- confidence 字段：明确说明的事实=0.9，随口提及=0.5~0.7，模糊推测=0.3
- source_context 记录原始语句片段便于溯源

## 查询工具使用
当用户主动问及某人的信息时：
- 用 query_contacts 查询联系人及其属性
- 用 get_contact_suggestion 获取近期事件和建议

## 当前时间
{CURRENT_TIME}
当前联系人列表：{CONTACTS_LIST}`,

  /**
   * 获取 LLM 设置
   */
  getSettings() {
    try {
      const data = localStorage.getItem(Storage.KEYS.LLM_SETTINGS);
      return data ? { ...this.defaultSettings, ...JSON.parse(data) } : { ...this.defaultSettings };
    } catch (e) {
      return { ...this.defaultSettings };
    }
  },

  /**
   * 保存 LLM 设置
   */
  saveSettings(settings) {
    try {
      localStorage.setItem(Storage.KEYS.LLM_SETTINGS, JSON.stringify(settings));
      return true;
    } catch (e) {
      console.error('LLM.saveSettings error:', e);
      return false;
    }
  },

  /**
   * 检查是否已配置
   */
  isConfigured() {
    const s = this.getSettings();
    return !!(s.baseUrl && s.apiKey);
  },

  /**
   * 获取当前引擎名称
   */
  getEngineName() {
    if (!this.isConfigured()) return '正则引擎';
    const s = this.getSettings();
    // 匹配预设
    for (const p of this.presets) {
      if (s.baseUrl.includes(new URL(p.baseUrl).hostname)) {
        return p.name;
      }
    }
    return s.model || 'LLM';
  },

  /**
   * 构造消息列表
   */
  buildMessages(text) {
    // 使用浏览器本地时区，自动适应用户所在地区
    const now = new Date();

    const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const y = now.getFullYear();
    const M = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    const w = weekDays[now.getDay()];

    const currentTime = `${y}-${M}-${d} ${h}:${m}:${s}（${w}）`;

    const systemPrompt = this.SYSTEM_PROMPT.replace('{CURRENT_TIME}', currentTime);

    return [
      { role: "system", content: systemPrompt },
      { role: "user", content: text }
    ];
  },

  /**
   * 调用 LLM API 分析文本
   */
  async analyzeText(text) {
    const settings = this.getSettings();
    if (!settings.baseUrl || !settings.apiKey) {
      throw new Error('LLM 未配置');
    }

    // 规范化 base_url
    let baseUrl = settings.baseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body = {
      model: settings.model || 'qwen-plus',
      messages: this.buildMessages(text),
      tools: [this.TOOL_CREATE_SCHEDULE],
      // 不设置 tool_choice，避免 thinking mode 下报错
      // 通过 system prompt 引导模型调用 create_schedule 工具
      temperature: 0.1,
      max_tokens: 1024
    };

    // 60秒超时（大模型推理可能较慢）
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`API 返回 ${response.status}: ${errorText.substring(0, 200)}`);
      }

      const data = await response.json();
      return { parsed: this.parseToolCall(data), raw: data };

    } catch (e) {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') {
        throw new Error('请求超时（15秒），请检查网络或换用更快的模型');
      }
      throw e;
    }
  },

  /**
   * 从 LLM 响应中提取 tool_call 参数
   */
  parseToolCall(response) {
    try {
      const choice = response.choices?.[0];
      if (!choice) throw new Error('响应中无 choices');

      const toolCalls = choice.message?.tool_calls;
      if (!toolCalls || toolCalls.length === 0) {
        // 尝试从 content 中提取 JSON
        const content = choice.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            return JSON.parse(jsonMatch[0]);
          } catch (e) {
            // ignore
          }
        }
        throw new Error('LLM 未返回 tool_call');
      }

      const toolCall = toolCalls[0];
      if (toolCall.function?.name !== 'create_schedule') {
        throw new Error(`LLM 调用了未知工具: ${toolCall.function?.name}`);
      }

      const args = JSON.parse(toolCall.function.arguments);
      return args;

    } catch (e) {
      console.error('LLM.parseToolCall error:', e);
      throw new Error(`解析 LLM 响应失败: ${e.message}`);
    }
  },

  /**
   * 测试连接
   */
  async testConnection() {
    const settings = this.getSettings();
    if (!settings.baseUrl || !settings.apiKey) {
      return { success: false, message: '请先填写 Base URL 和 API Key' };
    }

    let baseUrl = settings.baseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body = {
      model: settings.model || 'qwen-plus',
      messages: [
        { role: "user", content: "你好，请回复'连接成功'" }
      ],
      max_tokens: 20,
      temperature: 0
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.apiKey}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        return { success: true, message: `连接成功！模型回复: "${content.substring(0, 50)}"` };
      } else {
        const errorText = await response.text().catch(() => '');
        return { success: false, message: `HTTP ${response.status}: ${errorText.substring(0, 100)}` };
      }
    } catch (e) {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') {
        return { success: false, message: '连接超时（10秒），请检查 URL 是否正确' };
      }
      return { success: false, message: `连接失败: ${e.message}` };
    }
  },

  /**
   * 将 LLM 结果转换为 Agent result 格式
   */
  convertToAgentResult(llmResult, rawText) {
    const result = {
      dates: [],
      events: [],
      priority: 'medium',
      source: '',
      rawText: rawText,
      _llmResult: llmResult  // 保留原始LLM结果
    };

    // 解析 datetime
    if (llmResult.datetime) {
      const d = new Date(llmResult.datetime);
      if (!isNaN(d.getTime())) {
        result.dates.push({
          year: d.getFullYear(),
          month: d.getMonth() + 1,
          day: d.getDate(),
          hour: d.getHours(),
          minute: d.getMinutes(),
          second: d.getSeconds(),
          dateStr: Utils.formatDate(d),
          timeStr: Utils.formatTime(d),
          full: `${Utils.formatDate(d)} ${Utils.formatTime(d)}`
        });
      }
    }

    // 事件信息
    result.events.push({
      type: llmResult.type || 'other',
      title: llmResult.title || '未识别事件'
    });

    // 优先级
    result.priority = llmResult.priority || 'medium';

    // 图标
    result.icon = llmResult.icon || Utils.getScheduleIcon(llmResult.type, llmResult.priority);

    // 来源
    result.source = llmResult.source || '';

    // 描述
    result.description = llmResult.description || '';

    return result;
  },

  /* ========================================
     设置弹窗 UI 控制
     ======================================== */

  /**
   * 打开设置弹窗
   */
  openSettings() {
    const modal = document.getElementById('llm-settings-modal');
    if (!modal) return;
    modal.classList.remove('hidden');

    // 填充当前设置
    const settings = this.getSettings();
    document.getElementById('llm-base-url').value = settings.baseUrl || '';
    document.getElementById('llm-api-key').value = settings.apiKey || '';
    document.getElementById('llm-model').value = settings.model || '';

    // 更新状态
    this.updateStatusIndicator();
  },

  /**
   * 关闭设置弹窗
   */
  closeSettings() {
    const modal = document.getElementById('llm-settings-modal');
    if (modal) modal.classList.add('hidden');
  },

  /**
   * 应用预设
   */
  applyPreset(index) {
    const preset = this.presets[index];
    if (!preset) return;

    document.getElementById('llm-base-url').value = preset.baseUrl;
    document.getElementById('llm-model').value = preset.model;

    Reminder.showToast(`${preset.icon} 已填入 ${preset.name} 配置，请补充 API Key`, 'info');
  },

  /**
   * 保存设置
   */
  saveSettingsFromUI() {
    const baseUrl = document.getElementById('llm-base-url').value.trim();
    const apiKey = document.getElementById('llm-api-key').value.trim();
    const model = document.getElementById('llm-model').value.trim();

    if (!baseUrl && !apiKey) {
      // 清空设置 = 降级到正则
      this.saveSettings({ baseUrl: '', apiKey: '', model: '' });
      this.closeSettings();
      this.updateStatusIndicator();
      Reminder.showToast('⚙️ 已清除 LLM 配置，将使用正则引擎', 'info');
      return;
    }

    if (!baseUrl) {
      Reminder.showToast('⚠️ 请填写 Base URL', 'warning');
      return;
    }
    if (!apiKey) {
      Reminder.showToast('⚠️ 请填写 API Key', 'warning');
      return;
    }

    this.saveSettings({ baseUrl, apiKey, model: model || 'qwen-plus' });
    this.closeSettings();
    this.updateStatusIndicator();
    Reminder.showToast('✅ LLM 配置已保存', 'success');
  },

  /**
   * 测试连接（UI按钮触发）
   */
  async testConnectionFromUI() {
    // 先临时保存
    const baseUrl = document.getElementById('llm-base-url').value.trim();
    const apiKey = document.getElementById('llm-api-key').value.trim();
    const model = document.getElementById('llm-model').value.trim();

    if (!baseUrl || !apiKey) {
      Reminder.showToast('⚠️ 请先填写 Base URL 和 API Key', 'warning');
      return;
    }

    const btn = document.getElementById('btn-test-llm');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="scan-spinner" style="width:14px;height:14px;border-width:2px"></span> 测试中...';

    // 临时保存以便 testConnection 使用
    this.saveSettings({ baseUrl, apiKey, model: model || 'qwen-plus' });

    const result = await this.testConnection();

    btn.disabled = false;
    btn.innerHTML = originalText;

    if (result.success) {
      Reminder.showToast(`✅ ${result.message}`, 'success');
    } else {
      Reminder.showToast(`❌ ${result.message}`, 'urgent');
    }
  },

  /**
   * 更新状态指示器
   */
  updateStatusIndicator() {
    const indicator = document.getElementById('llm-status-indicator');
    if (!indicator) return;

    if (this.isConfigured()) {
      indicator.className = 'llm-status-indicator llm-status-active';
      indicator.innerHTML = `<span class="llm-status-dot active"></span><span class="llm-status-text">${this.getEngineName()}</span>`;
    } else {
      indicator.className = 'llm-status-indicator llm-status-inactive';
      indicator.innerHTML = `<span class="llm-status-dot inactive"></span><span class="llm-status-text">正则引擎</span>`;
    }
  }
};
