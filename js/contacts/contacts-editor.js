/* ============================================
   MatterDays - Contacts Editor Module
   
   联系人编辑弹窗内部操作：
     - 打开编辑弹窗（核心渲染）
     - 属性行渲染 / 添加 / 删除
     - 预设标签快捷添加
     - 自定义属性添加
     - 保存联系人（数据收集）
   
   挂载到 ContactManager 上，被 contacts.js 调用
   ============================================ */

/* ========================================
   编辑弹窗（核心方法）
   ======================================== */

ContactManager._openEditModal = function(contact) {
  const modal = document.getElementById('contact-edit-modal');
  const body = document.getElementById('contact-edit-body');
  if (!modal || !body) return;

  const title = this.currentEditId ? '✏️ 编辑联系人' : '➕ 新增联系人';
  modal.querySelector('.modal-title').textContent = title;

  body.innerHTML = `
      <!-- 基本信息 -->
      <div class="edit-basic-info">
        <div class="edit-field">
          <label class="edit-label">昵称 *</label>
          <input type="text" id="edit-contact-name" class="llm-input" placeholder="给 TA 起个名字"
            value="${Utils.escapeHtml(contact.name || '')}" />
        </div>
        <div class="edit-field">
          <label class="edit-label">头像 emoji</label>
          <div id="emoji-picker" class="emoji-picker">
            ${['😀','😊','🥰','😎','🤗','🌸','🌹','🍀','⭐','🌙','💫','🔥','❄️','🐱','🐶','🦊','🐰'].map(e =>
              `<button type="button" class="emoji-btn ${e === (contact.avatar || '') ? 'active' : ''}" data-emoji="${e}">${e}</button>`
            ).join('')}
          </div>
          <input type="hidden" id="edit-contact-avatar" value="${Utils.escapeHtml(contact.avatar || '')}" />
        </div>
      </div>

      <!-- 快捷标签 -->
      <div class="preset-tags-bar">
        <span class="preset-label">快捷添加：</span>
        ${this.PRESET_TAGS.map(tag => `
          <button type="button" class="preset-tag-btn" data-key="${tag.key}" onclick="ContactManager.addPresetAttr(this)">
            ${tag.icon} ${tag.key}
          </button>
        `).join('')}
      </div>

      <!-- 动态属性列表 -->
      <div class="attrs-container" id="attrs-container">
        <div class="attrs-header">
          <span>属性列表</span>
          <button type="button" class="add-attr-btn" onclick="ContactManager.addNewAttrRow()">＋ 添加属性</button>
        </div>
        <div class="attrs-list" id="attrs-list">
          ${(Object.entries(contact.attrs || {}).map(([k, v]) => this._renderAttrRow(k, v))).join('')}
        </div>
      </div>

      <!-- 添加自定义属性 -->
      <div class="custom-add-row">
        <input type="text" id="new-attr-key" class="llm-input attr-input" placeholder="属性名（如：喜欢的颜色）" />
        <input type="text" id="new-attr-value" class="llm-input attr-input" placeholder="属性值" />
        <button type="button" class="btn-neu btn-neu-ghost btn-sm" onclick="ContactManager.addCustomAttr()">添加</button>
      </div>
    `;

  modal.classList.remove('hidden');

  // 绑定 emoji 选择器
  setTimeout(() => {
    body.querySelectorAll('.emoji-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        body.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('edit-contact-avatar').value = btn.dataset.emoji;
      });
    });
  }, 0);
};

/* ========================================
   属性行操作
   ======================================== */

/**
 * 渲染单个属性行
 */
ContactManager._renderAttrRow = function(key, value) {
  const typeInfo = Utils.classifyAttrKey(key);
  const displayValue = Array.isArray(value) ? value.join(', ') : value;
  return `
    <div class="attr-row" data-key="${Utils.escapeHtml(key)}">
      <span class="attr-row-dot" style="background:${typeInfo.color}"></span>
      <input type="text" class="attr-row-key llm-input" value="${Utils.escapeHtml(key)}" placeholder="属性名" />
      <input type="text" class="attr-row-value llm-input" value="${Utils.escapeHtml(displayValue)}" placeholder="属性值" />
      <button type="button" class="attr-delete-btn" onclick="ContactManager.removeAttrRow(this)" title="删除">×</button>
    </div>
  `;
};

/**
 * 添加预设属性行
 */
ContactManager.addPresetAttr = function(btn) {
  const key = btn.dataset.key;
  const list = document.getElementById('attrs-list');
  if (!list) return;

  // 检查是否已存在同名属性
  const existingKeyInput = list.querySelector(`.attr-row-key[value="${key}"]`);
  if (existingKeyInput) {
    existingKeyInput.focus();
    existingKeyInput.closest('.attr-row').querySelector('.attr-row-value').focus();
    Reminder.showToast(`"${key}" 已存在，可直接编辑`, 'info');
    return;
  }

  const row = document.createElement('div');
  row.className = 'attr-row';
  row.innerHTML = this._renderAttrRow(key, '');
  list.appendChild(row);
};

/**
 * 添加新的空属性行
 */
ContactManager.addNewAttrRow = function() {
  const list = document.getElementById('attrs-list');
  if (!list) return;
  const row = document.createElement('div');
  row.className = 'attr-row';
  row.innerHTML = this._renderAttrRow('', '');
  list.appendChild(row);
  // 自动聚焦到 key 输入框
  row.querySelector('.attr-row-key')?.focus();
};

/**
 * 添加自定义属性
 */
ContactManager.addCustomAttr = function() {
  const keyEl = document.getElementById('new-attr-key');
  const valEl = document.getElementById('new-attr-value');
  if (!keyEl || !valEl) return;

  const key = keyEl.value.trim();
  const val = valEl.value.trim();

  if (!key || !val) {
    Reminder.showToast('请填写属性名和属性值', 'warning');
    return;
  }

  const list = document.getElementById('attrs-list');
  if (!list) return;

  const row = document.createElement('div');
  row.className = 'attr-row';
  row.innerHTML = this._renderAttrRow(key, val);
  list.appendChild(row);

  keyEl.value = '';
  valEl.value = '';
  keyEl.focus();
};

/**
 * 删除属性行
 */
ContactManager.removeAttrRow = function(btn) {
  const row = btn.closest('.attr-row');
  if (row) row.remove();
};

/* ========================================
   保存联系人
   ======================================== */

ContactManager.saveContact = function() {
  const name = document.getElementById('edit-contact-name')?.value?.trim();
  if (!name) {
    Reminder.showToast('⚠️ 请输入昵称', 'warning');
    return;
  }

  const avatar = document.getElementById('edit-contact-avatar')?.value?.trim() || name.charAt(0);

  // 收集所有属性行
  const attrs = {};
  document.querySelectorAll('#attrs-list .attr-row').forEach(row => {
    const key = row.querySelector('.attr-row-key')?.value?.trim();
    const val = row.querySelector('.attr-row-value')?.value?.trim();
    if (key && val) {
      // 如果已有同 key，转为数组
      if (attrs[key]) {
        if (!Array.isArray(attrs[key])) attrs[key] = [attrs[key]];
        attrs[key].push(val);
      } else {
        attrs[key] = val;
      }
    }
  });

  const now = new Date().toISOString();

  if (this.currentEditId) {
    // 更新
    Storage.updateContact(this.currentEditId, { name, avatar, attrs });
    Reminder.showToast(`✅ 已更新 ${name}`, 'success');
  } else {
    // 新建
    const contact = {
      id: Utils.generateId(),
      name,
      avatar,
      attrs,
      createdAt: now,
      updatedAt: now
    };
    Storage.addContact(contact);
    Reminder.showToast(`✅ 已添加 ${name}`, 'success');
  }

  this.closeEditModal();
  this._renderContactsView();
};
