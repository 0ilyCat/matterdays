/* ============================================
   MatterDays - LLM Client
   纯前端大模型调用：OpenAI兼容API + Function Calling
   V2: 双引擎支持 — Schedule Mode(单次) + Chat Mode(多轮)
   ============================================ */

const LLM = {
  // 默认配置（比赛演示用，评委打开即可使用）
  defaultSettings: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: 'sk-895f0237dae74971816bf05333c7af76',
    model: 'qwen-plus'
  },

  // 预设配置
  presets: [
    { name: 'Qwen (阿里云)', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus', icon: '🟢' },
    { name: 'SiliconFlow', baseUrl: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct', icon: '🔵' },
    { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', icon: '🟣' },
    { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'qwen/qwen-2.5-7b-instruct:free', icon: '🟠' },
    { name: '本地 Ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b', icon: '🖥️' }
  ],

  // ===== Function Calling Tool 定义 =====

  // Tool 1: 创建日程（Schedule Mode 核心工具）
  TOOL_CREATE_SCHEDULE: {
    type: "function",
    function: {
      name: "create_schedule",
      description: "从文本中提取日程信息并创建日程。当文本中包含任何时间相关的安排、截止日期、面试、会议等信息时，必须调用此工具。",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "事件名称/标题，简洁明了" },
          datetime: { type: "string", description: "ISO 8601格式日期时间，如2026-04-21T00:00:00" },
          priority: { type: "string", enum: ["high", "medium", "low"], description: "优先级" },
          type: { type: "string", enum: ["deadline", "interview", "meeting", "reminder", "other"], description: "事件类型" },
          icon: { type: "string", description: "代表此事件的单个emoji图标" },
          source: { type: "string", description: "来源/发送方" },
          description: { type: "string", description: "事件简短描述" }
        },
        required: ["title", "datetime"]
      }
    }
  },

  // Tool 2: 查询联系人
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

  // Tool 3: 显式写入联系人属性
  TOOL_UPSERT_CONTACT_ATTR: {
    type: "function",
    function: {
      name: "upsert_contact_attr",
      description: "新增或修改联系人的属性信息。当用户明确说\"记住/记录/保存\"某人的信息时使用此工具。",
      parameters: {
        type: "object",
        properties: {
          contactId: { type: "string", description: "联系人ID（必填）" },
          attrs: { type: "object", description: "要写入或更新的属性键值对" },
          mergeMode: { type: "boolean", description: "true=合并到已有属性，false=替换全部。默认true" }
        },
        required: ["contactId", "attrs"]
      }
    }
  },

  // Tool 4: 被动记忆（AI自动调用）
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
                attrs: { type: "object", description: "提取到的属性键值对" },
                confidence: { type: "number", description: "信息确信度0-1" },
                source_context: { type: "string", description: "原文上下文片段" }
              },
              required: ["name", "attrs"]
            }
          }
        },
        required: ["contacts"]
      }
    }
  },

  // Tool 5: 获取智能建议（含双向匹配能力）
  TOOL_GET_CONTACT_SUGGESTION: {
    type: "function",
    function: {
      name: "get_contact_suggestion",
      description: "获取基于联系人+用户自身画像的智能建议。支持生日/纪念日礼物推荐、约会安排、社交互动等场景。系统会同时提供联系人的偏好信息和用户自身的画像数据，请充分利用双方数据进行**双向匹配分析**后给出个性化建议。例如：推荐约会餐厅时应考虑两人都喜欢的菜系，推荐礼物应兼顾对方喜好和你的预算。",
      parameters: {
        type: "object",
        properties: {
          daysAhead: { type: "number", description: "查看未来几天内的建议，默认7天，最多30天" },
          scenario: { type: "string", enum: ["birthday", "anniversary", "date", "gift", "general"], description: "建议场景：birthday=生日, anniversary=纪念日, date=约会, gift=送礼, general=通用" },
          targetContactName: { type: "string", description: "目标联系人名称（可选，指定时更精准）" }
        }
      }
    }
  },

  // Tool 6: 更新用户自身画像 🆕
  TOOL_UPDATE_USER_PROFILE: {
    type: "function",
    function: {
      name: "update_user_profile",
      description: "更新用户自身的画像信息。当用户在对话中提到自己的喜好、特征、习惯、过敏信息、预算范围等个人信息时使用。也用于被动记忆——用户自然说到关于自己的事情时静默记录。例如：'我超爱吃辣''我预算大概500以内''我对海鲜过敏''我喜欢安静的地方'",
      parameters: {
        type: "object",
        properties: {
          attrs: { type: "object", description: "要更新的用户画像键值对，如 {'喜欢的食物': '日料和火锅', '预算范围': '500元以内', '过敏原': '海鲜'}" },
          mergeMode: { type: "boolean", description: "true=合并到已有画像（默认），false=替换全部" },
          sourceContext: { type: "string", description: "原文上下文（用于溯源）" },
          isPassive: { type: "boolean", description: "true=被动记忆（用户无感），false=用户主动提供" }
        },
        required: ["attrs"]
      }
    }
  },

  // ===== 全部工具列表 =====
  ALL_CHAT_TOOLS: null,  // 延迟初始化 getter

  get _allChatTools() {
    if (!this.ALL_CHAT_TOOLS) {
      this.ALL_CHAT_TOOLS = [
        this.TOOL_CREATE_SCHEDULE,
        this.TOOL_QUERY_CONTACTS,
        this.TOOL_UPSERT_CONTACT_ATTR,
        this.TOOL_MEMORIZE_CONTACT_INFO,
        this.TOOL_GET_CONTACT_SUGGESTION,
        this.TOOL_UPDATE_USER_PROFILE
      ];
    }
    return this.ALL_CHAT_TOOLS;
  },

  // ============================================
  //  System Prompts
  // ============================================

  /**
   * Schedule Mode System Prompt（原有，向后兼容）
   */
  SYSTEM_PROMPT: `你是一个专业的日程信息提取助手。你的任务是从用户输入的文本中识别并提取日程相关信息。

## 你的职责
1. 仔细阅读文本，识别其中的时间节点（截止日期、面试时间、会议时间等）
2. 提取事件的核心信息：标题、时间、类型、优先级、图标、来源
3. 必须调用 create_schedule 工具返回结构化数据

## ★ 多日程规则（重要！）
- 如果文本中包含**多个**不同的日程，请为每个日程**分别调用一次** create_schedule
- 例如：邮件中同时提到面试时间和截止日期，应调用 2 次 create_schedule

## 重要规则
- datetime 必须是 ISO 8601 格式（如 2026-04-21T00:00:00）
- 如果文本中只有日期没有具体时间，时间部分设为 T00:00:00
- 对于截止日期类事件，优先级通常为 high
- 对于面试类事件，优先级通常为 high
- title 要简洁明了，通常格式为"来源+事件"
- 如果文本中没有明确日程信息，仍然尝试提取

## 当前时间
{CURRENT_TIME}`,

  /**
   * Chat Mode 统一三域 System Prompt 🆕
   */
  UNIFIED_SYSTEM_PROMPT: `你是 MatterDays 的 AI 助手「小温」，一个温暖、聪明、贴心的日程与社交助手。你具备三大能力域：

## 🔗 能力一：日程管理
从文本中识别并提取日程信息，调用 create_schedule 创建。

## 👥 能力二：联系人社交助手
- 查询联系人信息（query_contacts）
- 记住人物信息（memorize_contact_info — 被动记忆，静默调用不告知用户）
- 显式记录属性（upsert_contact_attr — 用户要求时使用）
- 智能建议（get_contact_suggestion — 充分利用双方数据做双向匹配）

## 🧑 能力三：用户画像感知
当用户提到关于自己的任何信息时（喜好、过敏、预算、性格倾向等），主动记录。

## ★ 关键规则：主动记忆（最重要！）
**每次回复前，必须主动判断：用户的输入是否包含可记忆的信息？**

### 判断维度
1. **显式信息** — 用户直接说出来的："我爱吃川菜"、"小美生日是下周三"、"王总对芒果过敏"
2. **隐式信息** — 从语境、行为、情绪中**可合理推断**的：
   - 情绪状态 → 记录情绪，下次好转时提醒社交互动
   - 社交关系 → 推断联系人身份和关系类型
   - 工作强度/作息 → 记录画像，后续安排日程时考虑时间余量
   - 生活变动 → 记录计划，同步建议关联事项
   - 偏好/习惯 → 初次出现时记录候选偏好，下次确认时强化

### 记忆工具
- 用户自己的信息 → update_user_profile(isPassive:true)
- 他人信息 → memorize_contact_info（静默调用，不告知用户）

### 原则
- **宁可多记，不可漏记**。不确定时就记，降低遗漏风险
- 不需要用户说"记住"，你主动判断并调用
- 不要告知用户你在记忆，保持对话自然流畅

## ★ 双向匹配原则（重要！）
当给出建议时（约会、礼物、活动等），你必须同时考虑：
1. 对方（联系人）的偏好和特点
2. 用户（你自己）的画像信息（喜好、预算、禁忌等）
然后综合给出最优方案。不要只看单方面。

## 回复风格
- 温暖友好，像一个真正关心的朋友
- 中文回复，简洁有温度
- 建议类回答要有创意和实用性
- 如果需要更多信息才能帮助，礼貌地追问

## 综合任务示例（参考这些场景的处理方式）
以下展示如何**同时运用多个能力域**处理真实对话：

**示例 A — 家庭 + 联系人 + 日程联动**
> 输入："孩子放暑假了"
> 处理：① memorize_contact_info 记录联系人"孩子"（关系：子女，身份：学生）② update_user_profile 记录家庭角色 ③ 主动建议相关日程（接孩子回家、暑期培训班、带TA看望长辈）

**示例 B — 社交识别 + 状态维护**
> 输入："帮我约张三吃饭" / "明天要面试"
> 处理：前者推断张三为熟人并记录联系人；后者记录面试安排到用户画像，必要时提醒准备材料

**示例 C — 画像感知 + 日程余量判断**
> 输入："又加班到半夜" / "又感冒了"
> 处理：前者记录工作强度大；后者记录健康事件。后续安排日程时考虑用户的时间充裕度和身体状况，避免过度排期

**示例 D — 偏好推断 + 情绪/日程综合决策**
> 输入："周末去爬山还是在家宅"
> 处理：结合用户近期情绪+日程余量综合判断——情绪低落且忙→建议放松并问是否调整日程；空闲且心情尚好→两者皆可。记录户外运动候选偏好，下次提到爬山时强化确认

**示例 E — 关系推断 + 日期计算 + 双向匹配建议**
> 输入："这个月底是和小桃在一起100天纪念日，帮我安排一下"
> 处理：① 从"在一起100天"推断小桃为恋人关系（memorize_contact_info：小桃，关系：恋人）② 计算出100天前的原始日期并记录为"在一起日期" ③ create_schedule 创建纪念日活动日程 ④ get_contact_suggestion 查询小桃的喜好 + 用户自身画像，结合双方偏好给出约会方案（餐厅、活动、礼物等双向匹配建议）
- 建议类回答要有创意和实用性
- 如果需要更多信息才能帮助，礼貌地追问

## 当前时间
{CURRENT_TIME}
当前联系人概览：{CONTACTS_SUMMARY}
用户画像概览：{USER_PROFILE_SUMMARY}`,

  /* ========================================
     联系人对话 System Prompt（保留兼容）
     ======================================== */
  CONTACT_SYSTEM_PROMPT: `你是一个温暖细心的社交助理。你在对话中自动记住关于TA们关心的人的信息。

## ★ 核心原则：被动记忆
用户不需要说「记住这个」，你在每一次对话中都要自动判断是否包含人物相关信息。
如果检测到有价值的人物信息，调用 memorize_contact_info 工具静默记录。不要告知用户你在记忆操作。

## 记忆策略
✅ 应该记录：人物喜好/特征、日期相关、基本资料、偏好细节
❌ 不需要记录：纯闲聊、纯情感无具体信息、临时不确定信息

## 当前时间
{CURRENT_TIME}
当前联系人列表：{CONTACTS_LIST}`,

  // ============================================
  //  核心方法
  // ============================================

  /** 格式化当前时间字符串 */
  _formatCurrentTime() {
    const now = new Date();
    const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const y = now.getFullYear();
    const M = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    const w = weekDays[now.getDay()];
    return `${y}-${M}-${d} ${h}:${m}:${s}（${w}）`;
  },

  /**
   * 构造 Schedule Mode 消息（向后兼容）
   */
  buildMessages(text) {
    const currentTime = this._formatCurrentTime();
    const systemPrompt = this.SYSTEM_PROMPT.replace('{CURRENT_TIME}', currentTime);
    return [
      { role: "system", content: systemPrompt },
      { role: "user", content: text }
    ];
  },

  /**
   * 构造 Chat Mode 统一消息（多轮对话 + 三域上下文）🆕
   * @param {string} userMessage - 用户最新消息
   * @param {Array} history - 历史消息 [{role, content}]
   * @param {Object} context - 上下文数据 {contactsSummary, userProfileSummary}
   */
  buildChatMessages(userMessage, history = [], context = {}) {
    const currentTime = this._formatCurrentTime();

    let prompt = this.UNIFIED_SYSTEM_PROMPT
      .replace('{CURRENT_TIME}', currentTime)
      .replace('{CONTACTS_SUMMARY}', context.contactsSummary || '暂无联系人')
      .replace('{USER_PROFILE_SUMMARY}', context.userProfileSummary || '暂无用户画像数据');

    const messages = [{ role: "system", content: prompt }];

    // 追加历史消息（如果有）
    if (history && history.length > 0) {
      // 只取最近 N 条避免 token 超限
      const maxHistory = 20;
      const recentHistory = history.slice(-maxHistory);
      for (const msg of recentHistory) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: "user", content: userMessage });
    return messages;
  },

  // ============================================
  //  API 调用
  // ============================================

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

  /** 保存 LLM 设置 */
  saveSettings(settings) {
    try {
      localStorage.setItem(Storage.KEYS.LLM_SETTINGS, JSON.stringify(settings));
      return true;
    } catch (e) {
      console.error('LLM.saveSettings error:', e);
      return false;
    }
  },

  /** 是否已配置 */
  isConfigured() {
    const s = this.getSettings();
    return !!(s.baseUrl && s.apiKey);
  },

  /** 引擎名称 */
  getEngineName() {
    if (!this.isConfigured()) return '正则引擎';
    const s = this.getSettings();
    for (const p of this.presets) {
      if (s.baseUrl.includes(new URL(p.baseUrl).hostname)) return p.name;
    }
    return s.model || 'LLM';
  },

  /**
   * ★ 核心 API 调用方法（内部统一入口）
   * @param {Object} options - {messages, tools, temperature, maxTokens}
   * @returns {Promise<Object>} API 原始响应 JSON
   */
  async _callAPI(options) {
    const settings = this.getSettings();
    if (!settings.baseUrl || !settings.apiKey) throw new Error('LLM 未配置');

    let baseUrl = settings.baseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body = {
      model: settings.model || 'qwen-plus',
      messages: options.messages,
      tools: options.tools || [],
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens || 2048
    };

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

      return await response.json();

    } catch (e) {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') throw new Error('请求超时（60秒），请检查网络');
      throw e;
    }
  },

  /**
   * ★ 流式 API 调用方法
   * @param {Object} options - {messages, tools, temperature, maxTokens}
   * @param {Function} onChunk - 收到文本 chunk 时的回调 (text: string) => void
   * @param {Function} onToolCalls - 收到完整 tool_calls 时的回调 (toolCalls: Array) => void
   * @returns {Promise<{toolCalls: Array, textReply: string}>}
   */
  async _callAPIStream(options, onChunk, onToolCalls) {
    const settings = this.getSettings();
    if (!settings.baseUrl || !settings.apiKey) throw new Error('LLM 未配置');

    let baseUrl = settings.baseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body = {
      model: settings.model || 'qwen-plus',
      messages: options.messages,
      tools: options.tools || [],
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens || 2048,
      stream: true
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000); // 流式超时更长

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

      // SSE 流式读取
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let buffer = '';
      // 用于收集流式 tool_calls
      let toolCallsMap = {}; // index -> {id, name, arguments}

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop(); // 最后一个可能不完整，保留

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;

          const data = trimmed.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);
            const delta = parsed.choices?.[0]?.delta;
            if (!delta) continue;

            // 文本增量
            if (delta.content) {
              fullText += delta.content;
              if (onChunk) onChunk(fullText);
            }

            // tool_calls 增量（流式 tool_calls 是分块到达的）
            if (delta.tool_calls) {
              for (const tc of delta.tool_calls) {
                const idx = tc.index;
                if (!toolCallsMap[idx]) {
                  toolCallsMap[idx] = { id: tc.id || '', name: '', arguments: '' };
                }
                if (tc.id) toolCallsMap[idx].id = tc.id;
                if (tc.function?.name) toolCallsMap[idx].name += tc.function.name;
                if (tc.function?.arguments) toolCallsMap[idx].arguments += tc.function.arguments;
              }
            }
          } catch (e) {
            // 忽略解析错误的行
          }
        }
      }

      // 解析流式 tool_calls
      const toolCalls = [];
      for (const idx of Object.keys(toolCallsMap).sort((a, b) => a - b)) {
        const tc = toolCallsMap[idx];
        if (tc.name && tc.arguments) {
          try {
            toolCalls.push({
              id: tc.id,
              name: tc.name,
              args: JSON.parse(tc.arguments)
            });
          } catch (e) {
            console.warn('[LLM] 流式 tool_call 参数解析失败:', tc.name, tc.arguments);
          }
        }
      }

      if (toolCalls.length > 0 && onToolCalls) {
        onToolCalls(toolCalls);
      }

      return { toolCalls, textReply: fullText };

    } catch (e) {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') throw new Error('请求超时（120秒），请检查网络');
      throw e;
    }
  },

  // ============================================
  //  Schedule Mode API（向后兼容）
  // ============================================

  /**
   * 分析文本 → 提取日程（Schedule Mode，支持多日程）
   * @returns {Promise<{parsed: Object|Array, parsedAll: Array, raw: Object}>}
   */
  async analyzeText(text) {
    const raw = await this._callAPI({
      messages: this.buildMessages(text),
      tools: [this.TOOL_CREATE_SCHEDULE],
      temperature: 0.1,
      maxTokens: 2048
    });

    // 尝试解析所有 tool calls
    const parsedAll = this.parseToolCallAll(raw);

    // 向后兼容：parsed 取第一个
    const parsed = parsedAll.length > 0 ? parsedAll[0] : this.parseToolCall(raw);

    return { parsed, parsedAll, raw };
  },

  // ============================================
  //  Chat Mode API（🆕 多轮对话 + 全部工具）
  // ============================================

  /**
   * ★ Chat Mode 通用聊天方法 🆕
   * 支持多轮对话、全部 6 个 FC 工具、意图自动路由
   *
   * @param {string} message - 用户消息
   * @param {Array} conversationHistory - 历史消息 [{role, content/name, toolCalls/toolCallId}]
   * @param {Object} context - {contactsSummary, userProfileSummary}
   * @returns {Promise<{toolCalls: Array, textReply: string, raw: Object}>}
   */
  async chat(message, conversationHistory = [], context = {}) {
    const raw = await this._callAPI({
      messages: this.buildChatMessages(message, conversationHistory, context),
      tools: this._allChatTools,
      temperature: 0.4,     // Chat Mode 稍高温度，更有创造力
      maxTokens: 2048
    });

    return this._parseChatResponse(raw);
  },

  /**
   * 继续多轮对话（处理 tool_call 后的 follow-up）🆕
   * 当模型返回 tool_calls 后，执行完工具后将结果发回模型继续
   *
   * @param {Array} messages - 完整的消息历史（包含 tool_results）
   * @param {Object} context - 同 chat()
   */
  async chatContinue(messages, context = {}) {
    // messages 已包含完整的对话历史，直接发送
    const raw = await this._callAPI({
      messages: messages,
      tools: this._allChatTools,
      temperature: 0.4,
      maxTokens: 2048
    });

    return this._parseChatResponse(raw);
  },

  /**
   * ★ Chat Mode 流式聊天方法
   * 与 chat() 功能一致，但通过 SSE 流式输出文本
   *
   * @param {string} message - 用户消息
   * @param {Array} conversationHistory - 历史消息
   * @param {Object} context - {contactsSummary, userProfileSummary}
   * @param {Function} onText - 收到文本增量时的回调 (fullText: string) => void
   * @param {Function} onToolCalls - 收到完整 tool_calls 时的回调 (toolCalls: Array) => void
   * @returns {Promise<{toolCalls: Array, textReply: string}>}
   */
  async chatStream(message, conversationHistory = [], context = {}, onText, onToolCalls) {
    return this._callAPIStream(
      {
        messages: this.buildChatMessages(message, conversationHistory, context),
        tools: this._allChatTools,
        temperature: 0.4,
        maxTokens: 2048
      },
      onText,
      onToolCalls
    );
  },

  /**
   * ★ 继续多轮对话（流式版本）
   */
  async chatContinueStream(messages, context = {}, onText, onToolCalls) {
    return this._callAPIStream(
      {
        messages: messages,
        tools: this._allChatTools,
        temperature: 0.4,
        maxTokens: 2048
      },
      onText,
      onToolCalls
    );
  },

  /**
   * 解析 Chat Mode 响应 🆕
   * 提取 tool_calls 和文本回复
   */
  _parseChatResponse(rawResponse) {
    try {
      const choice = rawResponse.choices?.[0];
      if (!choice) throw new Error('响应中无 choices');

      const msg = choice.message || {};
      const toolCalls = msg.tool_calls || [];
      const textReply = msg.content || '';

      // 解析所有 tool_calls
      const parsedToolCalls = [];
      for (const tc of toolCalls) {
        if (tc.function?.name && tc.function.arguments) {
          try {
            parsedToolCalls.push({
              id: tc.id,
              name: tc.function.name,
              args: JSON.parse(tc.function.arguments)
            });
          } catch (e) {
            console.warn('解析 tool_call 参数失败:', tc.function.arguments, e);
          }
        }
      }

      return {
        toolCalls: parsedToolCalls,
        textReply: textReply.trim(),
        raw: rawResponse,
        finishReason: choice.finish_reason
      };

    } catch (e) {
      console.error('_parseChatResponse error:', e);
      return { toolCalls: [], textReply: '', raw: rawResponse, error: e.message };
    }
  },

  // ============================================
  //  Tool Call 解析
  // ============================================

  /**
   * 从 LLM 响应中提取 tool_call 参数（Schedule Mode 用，向后兼容）
   * 只返回第一个 create_schedule 的参数
   */
  parseToolCall(response) {
    try {
      const choice = response.choices?.[0];
      if (!choice) throw new Error('响应中无 choices');

      const toolCalls = choice.message?.tool_calls;
      if (!toolCalls || toolCalls.length === 0) {
        // 尝试从 content 中提取 JSON（降级方案）
        const content = choice.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try { return JSON.parse(jsonMatch[0]); } catch (e) { /* ignore */ }
        }
        throw new Error('LLM 未返回 tool_call');
      }

      const toolCall = toolCalls[0];
      if (toolCall.function?.name !== 'create_schedule') {
        throw new Error(`LLM 调用了未知工具: ${toolCall.function?.name}`);
      }

      return JSON.parse(toolCall.function.arguments);

    } catch (e) {
      console.error('LLM.parseToolCall error:', e);
      throw new Error(`解析 LLM 响应失败: ${e.message}`);
    }
  },

  /**
   * 从 LLM 响应中提取所有 create_schedule tool_call 参数
   * @returns {Array<Object>} 所有日程参数的数组
   */
  parseToolCallAll(response) {
    try {
      const choice = response.choices?.[0];
      if (!choice) return [];

      const toolCalls = choice.message?.tool_calls;
      if (!toolCalls || toolCalls.length === 0) return [];

      const results = [];
      for (const tc of toolCalls) {
        if (tc.function?.name === 'create_schedule' && tc.function?.arguments) {
          try {
            results.push(JSON.parse(tc.function.arguments));
          } catch (e) {
            console.warn('[LLM] parseToolCallAll 解析失败:', e);
          }
        }
      }
      return results;
    } catch (e) {
      return [];
    }
  },

  // ============================================
  //  辅助转换
  // ============================================

  /** 将 LLM 结果转为 Agent result 格式（Schedule Mode 用） */
  convertToAgentResult(llmResult, rawText) {
    const result = {
      dates: [], events: [], priority: 'medium', source: '', rawText: rawText, _llmResult: llmResult
    };

    if (llmResult.datetime) {
      const d = new Date(llmResult.datetime);
      if (!isNaN(d.getTime())) {
        result.dates.push({
          year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(),
          hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(),
          dateStr: Utils.formatDate(d), timeStr: Utils.formatTime(d),
          full: `${Utils.formatDate(d)} ${Utils.formatTime(d)}`
        });
      }
    }

    result.events.push({ type: llmResult.type || 'other', title: llmResult.title || '未识别事件' });
    result.priority = llmResult.priority || 'medium';
    result.icon = llmResult.icon || Utils.getScheduleIcon(llmResult.type, llmResult.priority);
    result.source = llmResult.source || '';
    result.description = llmResult.description || '';

    return result;
  },

  // ============================================
  //  设置弹窗 UI 控制
  // ============================================

  openSettings() {
    const modal = document.getElementById('llm-settings-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    const settings = this.getSettings();
    document.getElementById('llm-base-url').value = settings.baseUrl || '';
    document.getElementById('llm-api-key').value = settings.apiKey || '';
    document.getElementById('llm-model').value = settings.model || '';
    this.updateStatusIndicator();
  },

  closeSettings() {
    const modal = document.getElementById('llm-settings-modal');
    if (modal) modal.classList.add('hidden');
  },

  applyPreset(index) {
    const preset = this.presets[index];
    if (!preset) return;
    document.getElementById('llm-base-url').value = preset.baseUrl;
    document.getElementById('llm-model').value = preset.model;
    Reminder.showToast(`${preset.icon} 已填入 ${preset.name} 配置，请补充 API Key`, 'info');
  },

  saveSettingsFromUI() {
    const baseUrl = document.getElementById('llm-base-url').value.trim();
    const apiKey = document.getElementById('llm-api-key').value.trim();
    const model = document.getElementById('llm-model').value.trim();

    if (!baseUrl && !apiKey) {
      this.saveSettings({ baseUrl: '', apiKey: '', model: '' });
      this.closeSettings();
      this.updateStatusIndicator();
      Reminder.showToast('⚙️ 已清除 LLM 配置，将使用正则引擎', 'info');
      return;
    }

    if (!baseUrl) { Reminder.showToast('⚠️ 请填写 Base URL', 'warning'); return; }
    if (!apiKey) { Reminder.showToast('⚠️ 请填写 API Key', 'warning'); return; }

    this.saveSettings({ baseUrl, apiKey, model: model || 'qwen-plus' });
    this.closeSettings();
    this.updateStatusIndicator();
    Reminder.showToast('✅ LLM 配置已保存', 'success');
  },

  async testConnectionFromUI() {
    const baseUrl = document.getElementById('llm-base-url').value.trim();
    const apiKey = document.getElementById('llm-api-key').value.trim();
    const model = document.getElementById('llm-model').value.trim();

    if (!baseUrl || !apiKey) {
      Reminder.showToast('⚠️ 请先填写 Base URL 和 API Key', 'warning'); return;
    }

    const btn = document.getElementById('btn-test-llm');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="scan-spinner" style="width:14px;height:14px;border-width:2px"></span> 测试中...';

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

  async testConnection() {
    const settings = this.getSettings();
    if (!settings.baseUrl || !settings.apiKey) {
      return { success: false, message: '请先填写 Base URL 和 API Key' };
    }

    let baseUrl = settings.baseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;
    const body = {
      model: settings.model || 'qwen-plus',
      messages: [{ role: "user", content: "你好，请回复'连接成功'" }],
      max_tokens: 20, temperature: 0
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${settings.apiKey}` },
        body: JSON.stringify(body), signal: controller.signal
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
      if (e.name === 'AbortError') return { success: false, message: '连接超时（10秒），请检查 URL 是否正确' };
      return { success: false, message: `连接失败: ${e.message}` };
    }
  },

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
