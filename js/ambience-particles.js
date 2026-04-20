/* ============================================
   Ambience Particles - 粒子动画系统
   配置/创建/生命周期/闪电，时段感知
   ============================================ */

const AmbienceParticles = {
  MAX_PARTICLES: 80,
  _particles: [],
  _particleTimer: null,
  _lightningTimer: null,
  _animating: false,
  _container: null,
  _wasAnimating: false,

  init() {
    let el = document.getElementById('weather-particles');
    if (!el) {
      el = document.createElement('div');
      el.id = 'weather-particles';
      el.className = 'weather-particles';
      document.body.appendChild(el);
    }
    this._container = el;
  },

  start(particleType, timeMod) {
    this.stop();
    if (!particleType || particleType === 'none') return;

    this._animating = true;
    const config = configs[particleType] || configs.cloud_few;

    // 初始粒子错开出现
    for (let i = 0; i < config.initialCount; i++) {
      setTimeout(() => { if (this._animating) this._create(config, timeMod); }, Math.random() * 3000);
    }

    // 持续生成
    this._particleTimer = setInterval(() => {
      if (this._animating && this._particles.length < this.MAX_PARTICLES) this._create(config, timeMod);
    }, config.spawnInterval);

    if (particleType === 'thunderstorm') this._startLightning();

    document.addEventListener('visibilitychange', () => {
      document.hidden ? this.pause() : this.resume(config, timeMod);
    });
  },

  stop() {
    this._animating = false;
    if (this._particleTimer) { clearInterval(this._particleTimer); this._particleTimer = null; }
    if (this._lightningTimer) { clearTimeout(this._lightningTimer); this._lightningTimer = null; }
    if (this._container) this._container.innerHTML = '';
    this._particles = [];
  },

  pause() {
    this._wasAnimating = this._animating;
    this._animating = false;
    if (this._particleTimer) clearInterval(this._particleTimer);
    if (this._lightningTimer) clearTimeout(this._lightningTimer);
  },

  resume(config, timeMod) {
    if (!this._wasAnimating) return;
    this._animating = true;
    this._particleTimer = setInterval(() => {
      if (this._particles.length < this.MAX_PARTICLES) this._create(config, timeMod);
    }, config.spawnInterval);
  },

  /** 调整现有粒子透明度（时段切换时调用） */
  adjustOpacity(particleOpacity) {
    if (!particleOpacity || !this._particles.length) return;
    this._particles.forEach(p => { if (p) p.style.opacity = parseFloat(p.style.opacity||'0.5')*particleOpacity; });
  },

  /* --- 内部方法 --- */
  _create(config, timeMod) {
    if (!this._container || this._particles.length >= this.MAX_PARTICLES) return;

    const el = document.createElement('div');
    el.className = config.className;

    const isRain = config.className.includes('raindrop');
    const isSnow = config.className.includes('snowflake');
    const isCloud = config.className.includes('cloud');
    const isFog  = config.className.includes('fog');
    const opMod = timeMod?.particleOpacity ?? 1;

    if (isRain) {
      Object.assign(el.style, { left: Math.random()*100+'%', top: '-20px',
        animationDuration: (0.6+Math.random()*0.6)+'s', animationDelay: Math.random()*0.3+'s',
        opacity: (0.3+Math.random()*0.5)*opMod, height: (12+Math.random()*18)+'px' });
    } else if (isSnow) {
      const s = 3+Math.random()*5;
      Object.assign(el.style, { left: Math.random()*100+'%', top: '-15px',
        animationDuration: (3+Math.random()*4)+'s', animationDelay: Math.random()*2+'s',
        opacity: (0.5+Math.random()*0.5)*opMod, width:s+'px', height:s+'px' });
    } else if (isCloud) {
      Object.assign(el.style, { left: '-200px', top: Math.random()*40+'%',
        animationDuration: (25+Math.random()*20)+'s', animationDelay: Math.random()*10+'s',
        width: (150+Math.random()*200)+'px', height: (50+Math.random()*60)+'px' });
    } else if (isFog) {
      Object.assign(el.style, { left: Math.random()*100+'%', top: Math.random()*100+'%',
        animationDuration: (6+Math.random()*6)+'s', animationDelay: Math.random()*4+'s',
        width: (100+Math.random()*200)+'px', height: (40+Math.random()*60)+'px' });
    }

    this._container.appendChild(el);
    this._particles.push(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
      const i = this._particles.indexOf(el); if (i>-1) this._particles.splice(i,1);
    }, config.lifetime);
  },

  _startLightning() {
    const flash = () => {
      if (!this._animating) return;
      const body = document.body;
      body.classList.add('lightning-flash');
      setTimeout(() => body.classList.remove('lightning-flash'), 150);
      setTimeout(() => {
        if (Math.random()>0.4) { body.classList.add('lightning-flash'); setTimeout(()=>body.classList.remove('lightning-flash'),80); }
      }, 200);
      this._lightningTimer = setTimeout(flash, 5000+Math.random()*10000);
    };
    this._lightningTimer = setTimeout(flash, 2000+Math.random()*4000);
  }
};

/* --- 粒子配置表（纯数据） --- */
const configs = {
  cloud:         { className:'particle cloud',          initialCount:3,  spawnInterval:8000,  lifetime:25000 },
  cloud_few:     { className:'particle cloud',          initialCount:1,  spawnInterval:12000, lifetime:30000 },
  cloud_dense:   { className:'particle cloud dense',     initialCount:5,  spawnInterval:5000,  lifetime:20000 },
  fog:           { className:'particle fog-particle',    initialCount:12, spawnInterval:2000,  lifetime:12000 },
  rain_light:    { className:'particle raindrop light',  initialCount:20, spawnInterval:200,   lifetime:2000  },
  rain:          { className:'particle raindrop',        initialCount:35, spawnInterval:120,   lifetime:1800  },
  rain_heavy:    { className:'particle raindrop heavy',  initialCount:55, spawnInterval:60,    lifetime:1400  },
  freezing_rain: { className:'particle raindrop freezing',initialCount:30, spawnInterval:140,   lifetime:1900  },
  snow_light:    { className:'particle snowflake light', initialCount:15, spawnInterval:400,   lifetime:5000  },
  snow:          { className:'particle snowflake',       initialCount:30, spawnInterval:250,   lifetime:4500  },
  snow_heavy:    { className:'particle snowflake heavy', initialCount:50, spawnInterval:120,   lifetime:4000  },
  snow_night:    { className:'particle snowflake night-glow', initialCount:25, spawnInterval:300, lifetime:5000 },
  rain_night:    { className:'particle raindrop night-rain',   initialCount:28, spawnInterval:150, lifetime:2000 },
  thunderstorm:  { className:'particle raindrop heavy',  initialCount:50, spawnInterval:80,    lifetime:1300  }
};
