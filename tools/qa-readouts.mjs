// qa-shot의 격리된 판에서 실제 표시와 엔진 값을 비교한다. 게임은 이 모듈을 불러오지 않는다.
export async function readouts(ctx, { withPage, metaWith, sceneSave }) {
  const totals = { rare: 0, faint: 0, tips: 0, front: 0, detail: 0, hints: 0, afterBonus: 0 };
  const bad = [];
  await withPage(ctx, { query: 'mute=1', store: metaWith({ stats: { runs: 9, wins: 3 }, seen: { danger: 1, brk: 1 } }) }, async (p) => {
    const rates = await p.call(async () => {
      const { rateLabel } = await import('/src/battle/overlays.js');
      return [0.036, 0.03, 0.026, 0.8, 1.2].map(rateLabel);
    });
    ctx.check('라운드 안내에서 소수 단가를 보존한다', rates.join('/') === '100점에 3.6냥/100점에 3냥/100점에 2.6냥/100점에 80냥/점당 1.2냥', rates);
    for (const name of ['normal', 'imminent', 'all-ready', 'death', 'rival', 'outsider', 'rivalbreak', 'reask', 'gostop', 'chain20', 'chain40', 'lead', 'lend']) {
      const scene = sceneSave(['imminent','all-ready'].includes(name) ? 'normal' : name);
      let save = scene.save;
      // 100인판의 평소 장면에서는 앞선 셋도 점수가 모자랄 수 있다. 실제 8점 족보로 임박 칸을 따로 확인.
      if (name === 'imminent'||name==='all-ready') save = await p.call(async (s,full)=>{
        const { Game } = await import('/src/engine.js');
        const g = Game.load(s);
        // 앞선 셋은 위험도 순으로 매 수 바뀐다. 표본 전체가 기준점을 넘긴 상태에서 실제 정렬 결과를 확인한다.
        for(const x of full?g.alive:g.pan.rivals.slice(0,3).map(i=>g.ghosts[i])) { g._strip(x); x.go=0; x.stun=0;
          for(const id of ['c02_1','c04_1','c08_2','c01_2','c02_2','c03_2']) g._own(x,id);
          if (x.plan) g._planSync(x);
          g._rescore([x]); x.warn=1;
        }
        return g.serialize();
      }, save, name==='all-ready');
      if (name === 'rivalbreak') {
        save = await p.call(async (s, uid) => {
          const { Game } = await import('/src/engine.js');
          const g = Game.load(s);
          g.playCard(uid);
          if (!g.ghosts.some((x) => x.state === 'alive' && x.stun > 0)) throw Error('깨진 족보가 없다');
          return g.serialize();
        }, save, scene.play.uid);
      }
      // death의 마지막 패를 내기 전처럼, 저장된 시점에서 그대로 읽는다.
      await p.eval('__HWATU__.scene("title")');
      await p.call((s) => { __HWATU__.meta.settings.hint = true; __HWATU__.resume(s); return 1; }, save);
      if (!(await p.until('__Q.shown("#scr-battle") && !__HWATU__.busy', 15000))) throw Error(name + ' 판을 열지 못했다');
      await p.eval('document.fonts.ready.then(() => __Q.wait(750))');
      if (name === 'chain20' || name === 'chain40' || name === 'lead' || name === 'lend') {
        const result = await p.call(async () => {
          const view = await import('/src/battle/view.js');
          const g = __HWATU__.game;
          const snap = () => Array.from(document.querySelectorAll('#hand .card'), (el) => [
            el.dataset.uid, ...['best', 'ready', 'self', 'can', 'dim'].map((k) => el.classList.contains(k)),
            el.querySelector('.tag')?.textContent || '', !!el.querySelector('.brk')
          ]);
          if (g.pan.phase !== 'play') throw Error('손패를 고를 차례가 아니다');
          const compare = () => {
            view.markHints();
            const cached = snap(), pick = view.bestPick();
            view.holdHints(false);
            view.markHints();
            const once = snap();
            return { count: once.length, same: JSON.stringify(cached) === JSON.stringify(once),
              best: !!pick && once.some(([uid, best]) => +uid === pick.uid && best) };
          };
          view.holdHints(true);
          try {
            view.markHints();
            const before = compare();
            const { Game } = await import('/src/engine.js');
            const bonuses = g.pan.hand.filter((x) => x.bonus);
            // 뒷패에서 연쇄가 시작되는 장면도 첫 손의 추천을 확인한다. 빌린 패나 길잡이패가 있는 장면은 전후 모두 확인한다.
            if (!bonuses.length) return [before];
            const c = bonuses.find((x) => {
              const copy = Game.load(g.serialize());
              copy.playCard(x.uid);
              return copy.pan.phase === 'play';
            }) || bonuses[0];
            view.holdHints(true);
            view.markHints();
            // 손이 바뀐 직후에도 직전 추천이 남지 않아야 한다.
            g.playCard(c.uid);
            if (g.pan.phase !== 'play') return [before];
            view.renderBattle();
            return [before, compare()];
          } finally { view.holdHints(false); }
        });
        if (['lead','lend'].includes(name) && !save.pan.hand.some(c=>c.bonus)) bad.push(name+' 보너스패 누락');
        if (result.length === 2) totals.afterBonus++;
        else ctx.note(name, '첫 손 추천 확인, 같은 차례에 이어 낼 보너스 조합 없음');
        for (const row of result) {
          totals.hints += row.count;
          if (!row.same || !row.best || !row.count) bad.push(name + ' 추천 ' + JSON.stringify(row));
        }
        continue;
      }
      const r = await p.call(async () => {
        const v = await import('/src/battle/view.js'), g = __HWATU__.game;
        const el = (q) => document.querySelector(q);
        const out = { rare: 0, faint: 0, tips: 0, front: 0, detail: 0, bad: [] };
        const ds = g.dangers(), go = g.pan.phase === 'gostop' ? g.goPreview()?.rivals || [] : [];
        const values = new Map(ds.map((d) => [d.i, [d.p1, d.p2, d.rare]]));
        for (const d of go) values.set(d.i, [d.now, d.next, d.rare]);
        const label = (p, rare) => {
          if (rare && p < 0.01) return '드물게';
          if (!p) return '0%';
          const n = Math.round(p * 100);
          return n ? n + '%' : '드물게';
        };
        const first = ds[0]?.i;
        if (first != null) {
          v.paintDanger();
          const ready = await __Q.until(() => {
            v.showGhostTip(first);
            return !el('#ghost-tip').textContent.includes('셈하는 중');
          }, 8000);
          if (!ready) throw Error('백귀 확률 셈 시간 초과');
        }
        for (const [i, [a, b, rare]] of values) {
          if (!(a > 0 || b > 0 || rare)) continue;
          const expected = a > 0 || rare ? label(a, rare) : undefined;
          v.showGhostTip(i);
          const figures = [...document.querySelectorAll('#ghost-tip .gt-fig span')];
          const value = (s) => figures.find((e) => e.textContent.includes(s))?.querySelector('b')?.textContent;
          const next = value('다음 차례');
          if (next !== expected) out.bad.push(i + ' 쪽지 ' + next + ' / ' + expected);
          const both = value('두 차례 안');
          const expectedBoth = b > a && !(rare && b < 0.01) ? label(b, rare) : undefined;
          if (both !== expectedBoth) out.bad.push(i + ' 두 차례 ' + both + ' / ' + expectedBoth);
          const pc = el('#threat .rv[data-i="' + i + '"] .rv-n b.pc');
          const cell = el('#threat .rv[data-i="' + i + '"]:not(.off)');
          const x = g.ghosts[i];
          if (cell && expected && x.score >= g.ghostNeed(x) && !pc) out.bad.push(i + ' 앞선 셋 확률 누락');
          if (pc) {
            out.front++;
            if (pc.textContent !== expected) out.bad.push(i + ' 앞선 셋 ' + pc.textContent + ' / ' + expected);
          }
          if (expected === '드물게') {
            if (rare) out.rare++; else out.faint++;
            out.highlight ??= i;
          }
          out.tips++;
        }
        v.closeTips();
        if (go.length) {
          const risk = el('#gostop-risk');
          if (!risk.classList.contains('open')) risk.click();
          // 고박을 확인한 뒤 실제로 세부 내역을 열어 각 백귀의 확률까지 대조한다.
          const button = risk.querySelector('#risk-switch');
          if (!button || !button.offsetWidth) out.bad.push('상세 단추를 누를 수 없음');
          if (!risk.classList.contains('breakdown')) button?.click();
          const line = [...risk.querySelectorAll('.sum-pane .fit')].find(x => x.textContent.startsWith('백귀 스톱('));
          if (!line?.offsetWidth || !line.checkVisibility({visibilityProperty:true})) out.bad.push('백귀별 확률이 보이지 않음');
          const entries = (line?.textContent.replace(/^백귀 스톱[(][^)]*[)]　/,'') || '').split(' · ');
          for (const d of go) {
            if (!(d.now > 0 || d.next > 0 || d.rare || d.stun > 0)) continue;
            const a = label(d.now, d.rare), b = label(Math.max(d.now, d.next), d.rare);
            const val = d.stun > 0 ? '쉰다' : a === b ? a : a + ' → ' + b;
            const want = d.name + (d.wakes ? '(깨어남)' : '') + ' ' + val;
            if (!entries.includes(want)) out.bad.push('고 상세 ' + want + ' 누락');
            out.detail++;
          }
        } else if (out.highlight != null && !out.front) v.showGhostTip(out.highlight);
        await __Q.pics();
        await __Q.wait(450);
        return out;
      });
      for (const k of ['rare', 'faint', 'tips', 'front', 'detail']) totals[k] += r[k];
      bad.push(...r.bad.map((s) => name + ' ' + s));
      await p.shot('odds_' + name);
    }
  });
  ctx.data.readouts = totals;
  ctx.check('쪽지와 앞선 셋, 고 상세의 확률 및 연쇄 추천 일치', !bad.length, bad);
  ctx.check('드문 표본과 0.5% 미만 일반 표본, 앞선 셋, 고 상세, 보너스 손패를 모두 확인', Object.values(totals).every((n) => n > 0), JSON.stringify(totals));
}
