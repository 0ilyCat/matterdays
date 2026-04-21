/* ============================================
   Ambience City - 城市选择器
   打开/关闭/搜索/切换，独立UI交互
   ============================================ */

const AmbienceCity = {

  open() {
    const modal = document.getElementById('city-selector-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    const input = document.getElementById('city-search-input');
    if (input) { input.value = ''; input.focus(); }
    const results = document.getElementById('city-search-results');
    if (results) results.innerHTML = '';
  },

  close() {
    const modal = document.getElementById('city-selector-modal');
    if (modal) modal.classList.add('hidden');
  },

  async onSearchInput(value) {
    const resultsEl = document.getElementById('city-search-results');
    if (!resultsEl) return;
    if (!value?.trim()) { resultsEl.innerHTML = '<div class="city-search-hint">输入城市名称搜索...</div>'; return; }

    resultsEl.innerHTML = '<div class="city-search-hint">搜索中...</div>';
    const cities = await AmbienceWeather.searchCity(value);

    if (!cities.length) { resultsEl.innerHTML = '<div class="city-search-hint">未找到匹配的城市</div>'; return; }
    resultsEl.innerHTML = cities.map(c =>
      `<div class="city-result-item" onclick="Ambience.selectCity('${c.name}',${c.lat},${c.lon})">
        <span class="city-result-name">${escHtml(c.fullName||c.name)}</span>
      </div>`
    ).join('');
  },

  async select(name, lat, lon) {
    this.close();
    const card = document.getElementById('weather-card');
    if (card) card.innerHTML = '<div class="weather-loading">正在获取天气...</div>';
    try {
      AmbienceWeather.saveLocation({ name, lat, lon });
      const data = await AmbienceWeather.fetchByCoords(lat, lon);
      // 通过回调通知主引擎重新渲染
      if (Ambience._onNewWeather) Ambience._onNewWeather(data);
      toast('🌍 已切换至 ' + name, 'success');
    } catch (err) {
      console.error('切换城市失败:', err);
      if (Ambience._onRenderCard) Ambience._onRenderCard();
      toast('获取天气失败，请稍后重试', 'warning');
    }
  }
};

function escHtml(str) { if(!str)return''; const d=document.createElement('div'); d.textContent=str; return d.innerHTML; }
function toast(msg, type) {
  if(typeof Reminder!=='undefined'&&Reminder.showToast) Reminder.showToast(msg,type);
}
