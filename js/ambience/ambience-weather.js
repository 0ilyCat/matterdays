/* ============================================
   Ambience Weather - 数据层
   API调用、地理编码、定位、缓存
   ============================================ */

const AmbienceWeather = {
  API_BASE: 'https://api.open-meteo.com/v1/forecast',
  GEO_BASE: 'https://geocoding-api.open-meteo.com/v1/search',
  DEFAULT_CITY: { name: '北京', lat: 39.9042, lon: 116.4074 },
  REFRESH_INTERVAL: 30 * 60 * 1000,

  _location: null,
  _refreshTimer: null,

  /* --- API --- */
  async fetchByCoords(lat, lon) {
    const url = `${this.API_BASE}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`天气API错误: ${resp.status}`);
    const json = await resp.json();
    // 缓存时区信息用于本地时间计算
    this._timezone = json.timezone || null;
    return {
      temperature: Math.round(json.current.temperature_2m),
      weatherCode: json.current.weather_code
    };
  },

  async fetchByCity(cityName) {
    const url = `${this.GEO_BASE}?name=${encodeURIComponent(cityName)}&count=1&language=zh`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`地理编码错误: ${resp.status}`);
    const json = await resp.json();
    if (!json.results?.length) throw new Error('未找到该城市');
    const c = json.results[0];
    return {
      name: c.name + (c.admin1 ? `, ${c.admin1}` : '') + (c.country ? ` ${c.country}` : ''),
      lat: c.latitude, lon: c.longitude
    };
  },

  async searchCity(keyword) {
    if (!keyword?.trim()) return [];
    try {
      const url = `${this.GEO_BASE}?name=${encodeURIComponent(keyword.trim())}&count=5&language=zh`;
      const resp = await fetch(url);
      if (!resp.ok) return [];
      const json = await resp.json();
      return (json.results || []).map(r => ({
        name: r.name + (r.admin1 ? `, ${r.admin1}` : ''),
        fullName: r.name + (r.admin1 ? `, ${r.admin1}` : '') + (r.country ? ` ${r.country}` : ''),
        lat: r.latitude, lon: r.longitude
      }));
    } catch { return []; }
  },

  /* --- 定位 --- */
  async locateUser() {
    try {
      const pos = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('不支持 Geolocation'));
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, enableHighAccuracy: false });
      });

      // 反向地理编码：获取真实城市名
      let name = '当前位置';
      try {
        name = await this._reverseGeocode(pos.coords.latitude, pos.coords.longitude);
      } catch { /* 保持默认 */ }

      const loc = { name: name, lat: pos.coords.latitude, lon: pos.coords.longitude };
      this.saveLocation(loc);
      return loc;
    } catch { /* fall through */ }
    const cached = this.getCachedLocation();
    if (cached) return cached;
    return { ...this.DEFAULT_CITY };
  },

  /**
   * 反向地理编码：经纬度 → 城市名
   * 使用 BigDataCloud 免费 API（无需 key，对中文城市名支持好）
   * @param {number} lat
   * @param {number} lon
   * @returns {Promise<string>} 城市名
   */
  async _reverseGeocode(lat, lon) {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`反向地理编码失败: ${resp.status}`);
    const json = await resp.json();
    // 优先取 city，其次取 locality，最后取 principalSubdivision
    const city = json.city || json.locality || json.principalSubdivision;
    if (!city) throw new Error('无城市结果');
    // 如果省份信息存在且与城市名不同，拼接省份
    const province = json.principalSubdivision;
    if (province && province !== city) {
      return `${city}, ${province}`;
    }
    return city;
  },

  /* --- 缓存 --- */
  getCachedLocation() {
    try { const raw = localStorage.getItem('matterdays_weather_location'); return raw ? JSON.parse(raw) : null; } catch { return null; }
  },

  saveLocation(loc) {
    try {
      this._location = loc;
      localStorage.setItem('matterdays_weather_location', JSON.stringify({ name: loc.name, lat: loc.lat, lon: loc.lon }));
    } catch (e) { console.error('保存位置失败:', e); }
  },

  async loadCachedLocation() {
    const cached = this.getCachedLocation();
    if (cached) { this._location = cached; return cached; }
    const loc = await this.locateUser();
    this._location = loc;
    return loc;
  },

  get location() { return this._location; },
  get defaultCity() { return this.DEFAULT_CITY; },

  /* --- 自动刷新 --- */
  startAutoRefresh(onRefresh) {
    if (this._refreshTimer) clearInterval(this._refreshTimer);
    this._refreshTimer = setInterval(async () => {
      if (this._location) {
        try { onRefresh(await this.fetchByCoords(this._location.lat, this._location.lon)); }
        catch (e) { console.warn('自动刷新失败:', e.message); }
      }
    }, this.REFRESH_INTERVAL);
  }
};
