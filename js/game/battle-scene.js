// 몬스터 대모험 (시험판) — Phaser 로 그리는 전투 장면
// 문제·시간·보상은 screens/battle.js 가 맡고, 여기서는 «보이는 것»만 한다.
// ⚠ 카메라 효과(zoomTo 등)에는 ease 를 글자 말고 함수로 (Phaser.Math.Easing.…). 모르는 글자면 Phaser 안에서 오류 → 화면 멈춤 (v36 에서 고침)
// 외부 그림 파일 없이 배경·효과를 코드로 그린다 (캐릭터·몬스터는 앱에 넣은 그림, 없으면 토리·이모지).

const FX_COLORS = {
  wood: [0xd7a86e, 0xfff3c4, 0xb07a3c],
  leaf: [0x7bd389, 0xc5e1a5, 0x2e7d32],
  steel: [0xeceff1, 0xb0bec5, 0xffffff],
  fire: [0xff7a00, 0xffd23f, 0xff3d00],
  ice: [0x8fe3ff, 0xffffff, 0x4fc3f7],
  bolt: [0xfff176, 0xffffff, 0xffd600],
  star: [0xffe082, 0xffffff, 0xff80ab],
};

/** 이미지 하나 불러오기 (blob: · 경로 · SVG 글자 모두) */
export function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    if (src.trim().startsWith('<svg')) {
      const svg = src.replace('<svg', '<svg width="480" height="480"');
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } else img.src = src;
  });
}

/**
 * @param Phaser window.Phaser
 * @param parent 장면을 넣을 DOM
 * @param o { hero: HTMLImageElement, monsters: [{img?, emoji?, boss}], weapon, font }
 * @returns Promise<api>
 */
export function createBattle(Phaser, parent, o) {
  // 끊김 줄이기: 2배 해상도로 그리면 태블릿에서 폭발 순간 프레임이 크게 떨어진다 → 1.25배까지만 (v36)
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  const W = Math.round(parent.clientWidth * dpr);
  const H = Math.round(parent.clientHeight * dpr);
  const font = o.font || 'sans-serif';
  const colors = FX_COLORS[o.weapon.fx] || FX_COLORS.wood;
  const wColor = Phaser.Display.Color.HexStringToColor(o.weapon.color || '#ffaa00').color;

  return new Promise((resolveApi) => {
    let S; // 장면 (this)
    const L = {}; // 배치 값
    const st = { monIdx: 0, pos: 1, hpShown: 1, hp: 1, hpMax: 1, combo: 0 };
    let hero, heroShadow, mon, monShadow, hpBox, hpBar, hpText, bossTag, aura, comboText, darken, vignette;
    let layers = [];
    let clouds = [];
    let fire, sparks, dust;
    let shot, banner; // 미리 만들어 두고 다시 쓰는 것들 (싸우는 중에 새로 만들면 그 순간 끊긴다)
    const textCache = new Map();

    // ───── 텍스처를 코드로 만든다 ─────
    function canvasTex(key, w, h, draw) {
      if (S.textures.exists(key)) S.textures.remove(key);
      const t = S.textures.createCanvas(key, w, h);
      draw(t.getContext(), w, h);
      t.refresh();
      return t;
    }
    // 가로로 이어 붙여도 끊기지 않는 능선 (정수 주기 사인의 합)
    function ridge(x, w, waves) {
      return waves.reduce((y, [amp, f, ph]) => y + amp * Math.sin((x / w) * Math.PI * 2 * f + ph), 0);
    }
    function makeTextures() {
      canvasTex('glow', 64, 64, (c) => {
        const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.35, 'rgba(255,255,255,.55)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 64);
      });
      canvasTex('spark', 32, 32, (c) => {
        c.fillStyle = '#fff';
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? 4 : 15;
          const a = (i / 8) * Math.PI * 2;
          c.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
        }
        c.closePath();
        c.fill();
      });
      canvasTex('sky', 4, 256, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, '#5b8dd6');
        g.addColorStop(0.55, '#a9d6f5');
        g.addColorStop(1, '#ffe7c2');
        c.fillStyle = g;
        c.fillRect(0, 0, 4, 256);
      });
      const TW = 1024;
      const band = (key, h, color, top, waves, extra) =>
        canvasTex(key, TW, h, (c) => {
          c.fillStyle = color;
          c.beginPath();
          c.moveTo(0, h);
          for (let x = 0; x <= TW; x += 4) c.lineTo(x, top + ridge(x, TW, waves));
          c.lineTo(TW, h);
          c.closePath();
          c.fill();
          extra?.(c, h);
        });
      band('far', 320, '#8aa6d8', 120, [[40, 2, 0.5], [22, 5, 1.2], [10, 11, 2]], (c) => {
        // 눈 덮인 봉우리 느낌
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = 'rgba(255,255,255,.35)';
        c.fillRect(0, 0, TW, 120);
      });
      band('mid', 280, '#5f9e6e', 120, [[30, 3, 0], [18, 7, 0.7]]);
      band('near', 260, '#3f7f4f', 110, [[16, 4, 1], [10, 9, 0.3]], (c, h) => {
        // 나무 실루엣
        c.fillStyle = '#2f6a3e';
        for (let i = 0; i < 18; i++) {
          const x = (i / 18) * TW + 20;
          const base = 110 + ridge(x, TW, [[16, 4, 1], [10, 9, 0.3]]);
          const th = 60 + ((i * 37) % 50);
          c.beginPath();
          c.moveTo(x - 22, base + 6);
          c.lineTo(x, base - th);
          c.lineTo(x + 22, base + 6);
          c.fill();
        }
        c.fillRect(0, h - 10, TW, 10);
      });
      canvasTex('ground', 1024, 200, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#7cc35f');
        g.addColorStop(0.25, '#62ad4b');
        g.addColorStop(1, '#3e7f33');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,.12)';
        for (let i = 0; i < 90; i++) c.fillRect((i * 97) % w, 6 + ((i * 53) % (h - 12)), 6, 2);
        c.fillStyle = 'rgba(0,0,0,.08)';
        for (let i = 0; i < 60; i++) c.fillRect((i * 151) % w, 20 + ((i * 71) % (h - 30)), 14, 3);
      });
      canvasTex('cloud', 256, 110, (c) => {
        c.fillStyle = 'rgba(255,255,255,.92)';
        [[60, 70, 38], [110, 52, 50], [165, 64, 40], [200, 78, 28], [90, 82, 30], [140, 84, 32]].forEach(([x, y, r]) => {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        });
      });
      canvasTex('vignette', 256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 60, 128, 128, 180);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(120,0,20,.85)');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
      });
      // 캐릭터·몬스터
      if (o.hero) S.textures.addImage('hero', o.hero);
      o.monsters.forEach((m, i) => {
        const key = `mon${i}`;
        if (m.img) S.textures.addImage(key, m.img);
        else
          canvasTex(key, 256, 256, (c) => {
            c.font = '200px serif';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(m.emoji || '👾', 128, 140);
          });
      });
    }

    // ───── 배치 ─────
    function fitHeight(img, h) {
      img.setScale(h / img.height);
      return img;
    }
    const monX = (pos) => L.monNear + (L.monFar - L.monNear) * pos;

    function build() {
      L.ground = H * 0.8;
      L.heroX = W * 0.17;
      L.monFar = W * 0.8;
      L.monNear = W * 0.4;
      L.fs = Math.max(18, H * 0.075);

      S.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(W, H);
      S.add.image(W * 0.8, H * 0.2, 'glow').setScale(H / 40).setTint(0xfff2b0).setAlpha(0.8);
      for (let i = 0; i < 4; i++) {
        const c = S.add.image(Math.random() * W, H * (0.08 + Math.random() * 0.25), 'cloud').setScale((H / 600) * (0.6 + Math.random() * 0.6)).setAlpha(0.85);
        c.speed = (0.05 + Math.random() * 0.08) * dpr;
        clouds.push(c);
      }
      const sc = H / 600;
      layers = [
        S.add.tileSprite(0, L.ground - 300 * sc, W, 320, 'far').setOrigin(0).setTileScale(sc).setScale(1, sc),
        S.add.tileSprite(0, L.ground - 230 * sc, W, 280, 'mid').setOrigin(0).setTileScale(sc).setScale(1, sc),
        S.add.tileSprite(0, L.ground - 190 * sc, W, 260, 'near').setOrigin(0).setTileScale(sc).setScale(1, sc),
      ];
      layers.forEach((t, i) => (t.speed = [0.04, 0.09, 0.16][i] * dpr));
      S.add.tileSprite(0, L.ground - 6 * sc, W, H - L.ground + 10, 'ground').setOrigin(0).setTileScale(sc);

      // 반딧불
      S.add.particles(0, 0, 'glow', {
        x: { min: 0, max: W },
        y: { min: H * 0.35, max: L.ground },
        lifespan: 4000,
        speedX: { min: -8, max: 8 },
        speedY: { min: -14, max: -4 },
        scale: { start: 0.25 * dpr, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: 0xfff59d,
        frequency: 260,
        blendMode: 'ADD',
      });

      // 주인공
      heroShadow = S.add.ellipse(L.heroX, L.ground + 4 * dpr, H * 0.2, H * 0.04, 0x000000, 0.22);
      hero = fitHeight(S.add.image(L.heroX, L.ground, 'hero').setOrigin(0.5, 1), H * 0.46);
      hero.baseScale = hero.scaleX;
      S.tweens.add({ targets: hero, scaleY: hero.baseScale * 1.025, scaleX: hero.baseScale * 0.99, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      aura = S.add.particles(0, 0, 'glow', {
        follow: hero,
        followOffset: { x: 0, y: -H * 0.2 },
        emitZone: { type: 'random', source: new Phaser.Geom.Circle(0, 0, H * 0.16) },
        lifespan: 700,
        speedY: { min: -60, max: -20 },
        scale: { start: 0.6 * dpr, end: 0 },
        tint: colors,
        blendMode: 'ADD',
        frequency: 70,
        emitting: false,
      });

      // 몬스터
      monShadow = S.add.ellipse(monX(1), L.ground + 4 * dpr, H * 0.22, H * 0.045, 0x000000, 0.25);
      mon = S.add.image(monX(1), L.ground, 'mon0').setOrigin(0.5, 1);
      setMonTexture(0);
      S.tweens.add({ targets: mon, angle: { from: -2, to: 2 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

      // 체력 막대
      hpBox = S.add.container(0, 0);
      const bw = H * 0.32;
      const bh = Math.max(10, H * 0.035);
      const bg = S.add.rectangle(0, 0, bw + 6 * dpr, bh + 6 * dpr, 0x1d1d2b, 0.85).setOrigin(0.5);
      hpBar = S.add.rectangle(-bw / 2, 0, bw, bh, 0x43d17a).setOrigin(0, 0.5);
      hpText = S.add.text(0, 0, '', { fontFamily: font, fontSize: `${bh * 0.85}px`, fontStyle: '900', color: '#ffffff' }).setOrigin(0.5);
      bossTag = S.add
        .text(0, -bh * 1.6, '👹 보스', { fontFamily: font, fontSize: `${bh * 1.2}px`, fontStyle: '900', color: '#ffe082', stroke: '#5a0010', strokeThickness: 5 * dpr })
        .setOrigin(0.5)
        .setVisible(false);
      hpBox.add([bg, hpBar, hpText, bossTag]);
      hpBox.bw = bw;

      comboText = S.add
        .text(W / 2, H * 0.26, '', { fontFamily: font, fontSize: `${L.fs}px`, fontStyle: '900', color: '#fff3c4', stroke: '#7a2e00', strokeThickness: 8 * dpr })
        .setOrigin(0.5)
        .setAlpha(0);

      darken = S.add.rectangle(0, 0, W, H, 0x10051f).setOrigin(0).setAlpha(0).setDepth(5);
      vignette = S.add.image(W / 2, H / 2, 'vignette').setDisplaySize(W, H).setAlpha(0).setDepth(6);

      fire = S.add.particles(0, 0, 'glow', {
        speed: { min: 120 * dpr, max: 420 * dpr },
        angle: { min: 0, max: 360 },
        scale: { start: 0.9 * dpr, end: 0 },
        lifespan: { min: 300, max: 650 },
        tint: colors,
        blendMode: 'ADD',
        gravityY: 300 * dpr,
        emitting: false,
      }).setDepth(4);
      sparks = S.add.particles(0, 0, 'spark', {
        speed: { min: 200 * dpr, max: 520 * dpr },
        angle: { min: 0, max: 360 },
        rotate: { min: 0, max: 360 },
        scale: { start: 0.9 * dpr, end: 0 },
        lifespan: 600,
        tint: [0xffffff, ...colors],
        emitting: false,
      }).setDepth(4);
      dust = S.add.particles(0, 0, 'glow', {
        speedX: { min: -160 * dpr, max: 160 * dpr },
        speedY: { min: -80 * dpr, max: -10 * dpr },
        scale: { start: 0.7 * dpr, end: 0 },
        alpha: { start: 0.6, end: 0 },
        lifespan: 600,
        tint: 0xd9c7a3,
        emitting: false,
      });
      placeMon();

      shot = projectile();
      shot.c.setVisible(false);
      shot.trail.stop();
      banner = S.add
        .text(0, H * 0.4, '⚠ 보스 등장! ⚠', { fontFamily: font, fontSize: `${L.fs * 1.2}px`, fontStyle: '900', color: '#ffe082', stroke: '#5a0010', strokeThickness: 10 * dpr })
        .setOrigin(0.5)
        .setDepth(8)
        .setVisible(false);
      // 글자 그림을 미리 만들어 둔다 (처음 나올 때 끊기지 않게)
      const warm = [
        ['💥 필살기!', '#ffe082', '#7a2e00'],
        ['치명타!', '#ffe082', '#7a2e00'],
        ['처치!', '#ffe082', '#5a0010'],
      ];
      for (let n = 1; n <= 12; n++) warm.push([`-${n}`, '#ffffff', '#3a1d00'], [`-${n}`, '#fff176', '#3a1d00']);
      warm.forEach(([t, c, k]) => getText(t, c, k));
    }

    function setMonTexture(i) {
      const boss = o.monsters[i]?.boss;
      mon.setTexture(`mon${i}`);
      fitHeight(mon, H * (boss ? 0.52 : 0.36));
      if (mon.flipX !== undefined) mon.setFlipX(false);
      mon.baseScale = mon.scaleX;
      monShadow.setSize(H * (boss ? 0.3 : 0.22), H * 0.045);
      bossTag?.setVisible(Boolean(boss));
    }

    function placeMon() {
      mon.x = monX(st.pos);
      monShadow.x = mon.x;
    }

    function drawHp() {
      const f = Math.max(0, st.hpShown);
      hpBar.width = hpBox.bw * f;
      hpBar.fillColor = f > 0.5 ? 0x43d17a : f > 0.25 ? 0xffc93c : 0xff5a5f;
      hpText.setText(`${Math.max(0, st.hp)} / ${st.hpMax}`);
    }

    function update(t, dt) {
      layers.forEach((l) => (l.tilePositionX += l.speed * dt * 0.06));
      clouds.forEach((c) => {
        c.x -= c.speed * dt;
        if (c.x < -c.displayWidth) c.x = W + c.displayWidth;
      });
      if (mon && hpBox) {
        hpBox.x = mon.x;
        hpBox.y = mon.y - mon.displayHeight - H * 0.05;
        monShadow.x = mon.x;
        const k = 1 + (mon.y - L.ground) / (H * 0.4);
        monShadow.setScale(Math.max(0.4, k), 1);
        drawHp();
      }
    }

    // ───── 연출 ─────
    const wait = (ms) => new Promise((r) => S.time.delayedCall(ms, r));
    function tween(cfg) {
      return new Promise((r) => S.tweens.add({ ...cfg, onComplete: r }));
    }
    /** 같은 글자·색이면 만들어 둔 글자를 다시 쓴다 (글자 그림 새로 만들기 = 끊김) */
    function getText(text, color, stroke) {
      const key = `${text}|${color}|${stroke}`;
      let list = textCache.get(key);
      if (!list) textCache.set(key, (list = []));
      let tx = list.find((t) => !t.visible);
      if (!tx) {
        tx = S.add
          .text(0, 0, text, { fontFamily: font, fontSize: `${L.fs * 1.5}px`, fontStyle: '900', color, stroke, strokeThickness: 11 * dpr })
          .setOrigin(0.5)
          .setDepth(7)
          .setVisible(false);
        list.push(tx);
      }
      return tx;
    }
    function floatText(x, y, text, opts = {}) {
      const k = (opts.size || L.fs) / (L.fs * 1.5);
      const tx = getText(text, opts.color || '#ffffff', opts.stroke || '#3a1d00');
      S.tweens.killTweensOf(tx);
      tx.setPosition(x, y).setAlpha(1).setScale(0.3 * k).setVisible(true);
      S.tweens.add({ targets: tx, scale: 1.25 * k, duration: 140, ease: 'Back.out', onComplete: () => S.tweens.add({ targets: tx, scale: k, duration: 120 }) });
      S.tweens.add({ targets: tx, y: y - H * 0.16, alpha: 0, delay: 500, duration: 600, onComplete: () => tx.setVisible(false) });
    }
    function ring(x, y, color, size) {
      const c = S.add.circle(x, y, 10, color, 0).setStrokeStyle(6 * dpr, color, 1).setDepth(4);
      S.tweens.add({ targets: c, radius: size, alpha: 0, duration: 380, ease: 'Cubic.out', onUpdate: () => c.setStrokeStyle(6 * dpr, color, c.alpha), onComplete: () => c.destroy() });
    }
    function lightning(x, y) {
      const g = S.add.graphics().setDepth(4);
      g.lineStyle(8 * dpr, 0xfff59d, 1);
      g.beginPath();
      let cx = x + (Math.random() - 0.5) * 60;
      g.moveTo(cx, 0);
      for (let yy = 0; yy < y; yy += H * 0.08) {
        cx = x + (Math.random() - 0.5) * H * 0.12;
        g.lineTo(cx, yy);
      }
      g.lineTo(x, y);
      g.strokePath();
      S.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
    }

    function projectile() {
      const c = S.add.container(0, 0).setDepth(3);
      const glow = S.add.image(0, 0, 'glow').setTint(wColor).setScale(1.6 * dpr).setBlendMode('ADD');
      const txt = S.add.text(0, 0, o.weapon.shot || '➶', { fontFamily: 'serif', fontSize: `${H * 0.11}px` }).setOrigin(0.5);
      c.add([glow, txt]);
      const trail = S.add.particles(0, 0, 'glow', {
        follow: c,
        lifespan: 320,
        scale: { start: 0.8 * dpr, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: colors,
        blendMode: 'ADD',
        frequency: 12,
      }).setDepth(2);
      return { c, txt, trail };
    }

    const api = {
      /** 체력 표시 (몬스터가 바뀔 때·맞을 때) */
      setHp(hp, max, instant) {
        st.hp = hp;
        st.hpMax = max;
        const f = Math.max(0, hp) / max;
        if (instant) st.hpShown = f;
        else S.tweens.addCounter({ from: st.hpShown, to: f, duration: 420, ease: 'Cubic.out', onUpdate: (tw) => (st.hpShown = tw.getValue()) });
      },
      /** 몬스터와의 거리 (1=멀리, 0=코앞) */
      setDistance(pos) {
        st.pos = Math.max(0, Math.min(1, pos));
        return tween({ targets: mon, x: monX(st.pos), duration: 380, ease: 'Cubic.out' });
      },
      combo(n) {
        st.combo = n;
        if (n >= 3) aura.start();
        else aura.stop();
        if (n < 2) return;
        comboText.setText(n >= 3 && n % 3 === 0 ? `💥 ${n} 콤보! 필살기 발사!` : n >= 3 ? `🔥 ${n} 콤보! 공격력 +1` : `${n} 콤보!`);
        comboText.setAlpha(1).setScale(0.4);
        S.tweens.killTweensOf(comboText);
        S.tweens.add({ targets: comboText, scale: 1, duration: 260, ease: 'Back.out' });
        S.tweens.add({ targets: comboText, alpha: 0, delay: 1100, duration: 400 });
      },
      /** 정답 → 공격. 끝나면 resolve */
      async attack({ dmg, crit, killed, special }) {
        const sx = hero.x + hero.displayWidth * 0.3;
        const sy = hero.y - hero.displayHeight * 0.62;
        const tx = mon.x;
        const ty = mon.y - mon.displayHeight * 0.5;
        if (special) {
          // 💥 필살기: 기를 크게 모으고 큰 한 방
          floatText(hero.x, sy - H * 0.12, '💥 필살기!', { size: L.fs * 1.1, color: '#ffe082', stroke: '#7a2e00' });
          aura.explode(14, hero.x, hero.y - hero.displayHeight * 0.5);
          S.cameras.main.flash(160, 255, 236, 160);
          await tween({ targets: hero, scaleX: hero.baseScale * 1.15, scaleY: hero.baseScale * 0.88, duration: 260, yoyo: true });
        } else {
          // 기 모으기
          await tween({ targets: hero, scaleX: hero.baseScale * 1.08, scaleY: hero.baseScale * 0.94, duration: 110, yoyo: true });
        }
        o.onShoot?.();
        const p = shot;
        p.c.setPosition(sx, sy).setScale(special ? 1.8 : 1).setVisible(true);
        if (special) p.txt.setTint(0xfff176);
        else p.txt.clearTint();
        p.trail.start();
        const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(sx, sy), new Phaser.Math.Vector2((sx + tx) / 2, Math.min(sy, ty) - H * 0.22), new Phaser.Math.Vector2(tx, ty));
        const prog = { t: 0 };
        await tween({
          targets: prog,
          t: 1,
          duration: 360,
          ease: 'Sine.in',
          onUpdate: () => {
            const pt = curve.getPoint(prog.t);
            const tan = curve.getTangent(prog.t);
            p.c.setPosition(pt.x, pt.y);
            p.txt.setRotation(Math.atan2(tan.y, tan.x) + (o.weapon.shot === '➶' ? Math.PI / 4 : prog.t * 8));
          },
        });
        p.c.setVisible(false);
        p.trail.stop();
        // 맞았다!
        o.onHit?.();
        const big = crit || special;
        if (o.weapon.fx === 'bolt' || big) lightning(tx, ty);
        if (special) lightning(tx + H * 0.05, ty);
        mon.setTintFill(0xffffff);
        fire.explode(Math.min(24, 8 + o.weapon.power * 3) + (big ? 8 : 0) + (special ? 8 : 0), tx, ty);
        sparks.explode(5 + (big ? 6 : 0) + (special ? 6 : 0), tx, ty);
        ring(tx, ty, wColor, H * (big ? 0.4 : 0.24));
        if (special) ring(tx, ty, 0xffe082, H * 0.55);
        S.cameras.main.shake(big ? 260 : 160, (big ? 0.018 : 0.004 + o.weapon.power * 0.0018));
        if (big) {
          S.cameras.main.flash(120, 255, 255, 255);
          S.cameras.main.zoomTo(1.07, 90, Phaser.Math.Easing.Sine.Out, true);
        }
        api.setHp(st.hp - dmg, st.hpMax);
        st.hp -= dmg;
        await wait(big ? 120 : 60);
        if (big) S.cameras.main.zoomTo(1, 220, Phaser.Math.Easing.Sine.InOut, true);
        if (crit) floatText(tx, ty - H * 0.2, '치명타!', { size: L.fs * 0.6, color: '#ffe082', stroke: '#7a2e00' });
        floatText(tx, ty - H * 0.06, `-${dmg}`, { size: L.fs * (big ? 1.5 : 1.1), color: big ? '#fff176' : '#ffffff' });
        if (o.weapon.fx === 'ice') mon.setTint(0x9fe8ff);
        else if (o.weapon.fx === 'fire') mon.setTint(0xffb08a);
        else mon.clearTint();
        S.time.delayedCall(500, () => mon.clearTint());
        await tween({ targets: mon, x: mon.x + H * 0.08, duration: 90, yoyo: true, ease: 'Quad.out' });
        if (killed) await api.defeat();
      },
      async defeat() {
        const x = mon.x;
        const y = mon.y - mon.displayHeight * 0.5;
        mon.setTintFill(0xffffff);
        sparks.explode(14, x, y);
        fire.explode(18, x, y);
        floatText(x, y - H * 0.15, '처치!', { size: L.fs * 0.9, color: '#ffe082', stroke: '#5a0010' });
        hpBox.setVisible(false);
        await tween({ targets: mon, scaleX: mon.baseScale * 1.35, scaleY: mon.baseScale * 0.2, alpha: 0, angle: 15, duration: 380, ease: 'Back.in' });
        mon.clearTint();
      },
      /** 다음 몬스터 등장 (보스면 연출) */
      async enter(i, hp, max) {
        const boss = o.monsters[i]?.boss;
        st.monIdx = i;
        if (boss) {
          darken.setAlpha(0);
          await tween({ targets: darken, alpha: 0.55, duration: 300 });
          banner.setPosition(W + W * 0.3, H * 0.4).setVisible(true);
          o.onBoss?.();
          S.cameras.main.shake(700, 0.01);
          await tween({ targets: banner, x: W / 2, duration: 380, ease: 'Back.out' });
          await wait(600);
          await tween({ targets: banner, x: -W * 0.3, duration: 300, ease: 'Back.in' });
          banner.setVisible(false);
        }
        setMonTexture(i);
        mon.setAlpha(1).setAngle(0);
        mon.setScale(mon.baseScale);
        st.pos = 1;
        mon.x = W + mon.displayWidth;
        mon.y = L.ground;
        api.setHp(hp, max, true);
        hpBox.setVisible(true);
        await tween({ targets: mon, x: monX(1), duration: boss ? 700 : 450, ease: 'Back.out' });
        dust.explode(14, mon.x, L.ground);
        if (boss) {
          S.cameras.main.shake(300, 0.012);
          await tween({ targets: darken, alpha: 0.15, duration: 400 });
          vignette.setAlpha(0.25);
          S.tweens.add({ targets: vignette, alpha: 0.45, duration: 900, yoyo: true, repeat: -1 });
        }
      },
      /** 오답 → 몬스터가 다가와 할퀸다 */
      async miss(pos) {
        st.pos = Math.max(0, Math.min(1, pos));
        const target = monX(st.pos);
        await tween({ targets: mon, x: target - H * 0.12, y: L.ground - H * 0.06, duration: 220, ease: 'Quad.out' });
        await tween({ targets: mon, x: target, y: L.ground, duration: 200, ease: 'Bounce.out' });
        dust.explode(10, mon.x, L.ground);
        hero.setTint(0xff7777);
        S.cameras.main.shake(180, 0.008);
        for (let i = 0; i < 3; i++) {
          const g = S.add.graphics().setDepth(4);
          g.lineStyle(7 * dpr, 0xffffff, 1);
          const cx = hero.x - H * 0.06 + i * H * 0.05;
          const cy = hero.y - hero.displayHeight * 0.6;
          g.beginPath();
          g.moveTo(cx, cy - H * 0.1);
          g.lineTo(cx + H * 0.06, cy + H * 0.1);
          g.strokePath();
          S.tweens.add({ targets: g, alpha: 0, duration: 300, delay: i * 40, onComplete: () => g.destroy() });
        }
        await tween({ targets: hero, x: hero.x - H * 0.04, duration: 80, yoyo: true });
        hero.clearTint();
      },
      async win() {
        aura.start();
        S.tweens.add({ targets: hero, y: L.ground - H * 0.12, duration: 260, yoyo: true, repeat: 2, ease: 'Quad.out' });
        for (let i = 0; i < 5; i++) {
          S.time.delayedCall(i * 220, () => {
            const x = W * (0.25 + Math.random() * 0.5);
            const y = H * (0.15 + Math.random() * 0.3);
            sparks.explode(24, x, y);
            fire.explode(20, x, y);
          });
        }
        vignette.setAlpha(0);
        darken.setAlpha(0);
        await wait(1200);
      },
      async lose() {
        aura.stop();
        S.tweens.add({ targets: mon, y: L.ground - H * 0.05, duration: 140, yoyo: true, repeat: 4 });
        await tween({ targets: darken, alpha: 0.35, duration: 500 });
      },
      destroy() {
        game.destroy(true);
      },
    };

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: W,
      height: H,
      backgroundColor: '#a9d6f5',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { antialias: true, powerPreference: 'low-power' },
      audio: { noAudio: true },
      banner: false,
      scene: {
        create() {
          S = this;
          makeTextures();
          build();
          resolveApi(api);
        },
        update,
      },
    });
  });
}
