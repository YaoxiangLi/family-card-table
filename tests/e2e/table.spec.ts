import { test, expect } from '@playwright/test';
test('home and persistent language', async ({
  page
}) => {
  await page.goto('./');
  await expect(page.getByRole('heading', {
    name: '今晚来一局？'
  })).toBeVisible();
  await page.getByRole('button', {
    name: '语言'
  }).click();
  await page.reload();
  await expect(page.getByText('Cards tonight?')).toBeVisible();
  for (const width of [360, 375, 390, 430, 768, 1200]) {
    await page.setViewportSize({
      width,
      height: 840
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
for (const game of ['斗地主', '双升 · 拖拉机']) test(game + ' full practice hand', async ({
  page
}) => {
  await page.goto('./');
  await page.getByRole('button', {
    name: new RegExp(game)
  }).click();
  await page.getByRole('button', {
    name: '开桌',
    exact: true
  }).click();
  await expect(page.locator('.seat')).toHaveCount(game === '斗地主' ? 2 : 3);
  if ((page.viewportSize()?.width??1000)<=430) {
    const cards=page.locator('.hand button');
    const rects=await cards.evaluateAll(list=>list.map(el=>{
      const r=el.getBoundingClientRect();
      return {left:r.left,right:r.right,width:r.width,height:r.height,top:r.top};
    }));
    expect(new Set(rects.map(r=>r.top)).size).toBeGreaterThan(1);
    expect(rects.every(r=>r.left>=0&&r.right<=page.viewportSize()!.width&&r.width>=44&&r.height>=44)).toBe(true);
    await cards.last().click();
    await expect(cards.last()).toHaveAttribute('aria-pressed','true');
    await cards.last().click();
  }
  for (let i = 0; i < 160; i++) {
    await page.waitForFunction(() => document.querySelector('.controls .row strong')?.textContent?.match(/轮到 你|获胜/));
    if (await page.getByRole('button', {
      name: '下一局'
    }).count()) break;
    const version = await page.locator('.table').getAttribute('data-version');
    const bid = page.getByRole('button', {
        name: '3 分',
        exact: true
      }),
      pass = page.getByRole('button', {
        name: '跳过'
      }),
      hint = page.getByRole('button', {
        name: '提示'
      });
    if ((await bid.count()) && (await bid.isEnabled())) await bid.click();else if (await page.getByRole('button', {
      name: '亮主',
      exact: true
    }).count()) await pass.click();else {
      await hint.click();
      await expect(hint).toBeEnabled();
      const play = page.locator('.controls button.primary').first();
      if (await play.isEnabled()) await play.click();else await pass.click();
    }
    await expect(page.locator('.table')).not.toHaveAttribute('data-version', version!);
  }
  await expect(page.getByRole('button', {
    name: '下一局'
  })).toBeVisible();
});
test('family invitation with a human guest and AI seats', async ({
  browser,
  page
}) => {
  test.skip(process.env.VITE_USE_EMULATOR !== 'true', 'Requires Auth and RTDB emulators');
  await page.goto('./');
  await page.getByRole('button', {
    name: /双升 · 拖拉机/
  }).click();
  await page.getByRole('button', {
    name: '亲友联机',
    exact: true
  }).click();
  await page.getByRole('button', {
    name: '创建房间'
  }).click();
  await expect(page.locator('.room-code')).toBeVisible();
  const context = await browser.newContext(),
    guest = await context.newPage();
  try {
    await guest.goto(page.url());
    await guest.getByRole('button', {
      name: '准备',
      exact: true
    }).click();
    await page.getByRole('button', {
      name: '开桌'
    }).click();
    await expect(guest.locator('.seat')).toHaveCount(3);
    await guest.reload();
    await expect(guest.locator('.hand button')).toHaveCount(25);
    const link = page.url(),
      hostContext = page.context();
    await guest.close();
    const takeover = page.getByRole('button', {
      name: /AI 托管/
    });
    await expect(takeover).toBeVisible({
      timeout: 60000
    });
    await expect(page.getByRole('button',{name:/恢复控制/})).toBeVisible({timeout:20000});
    const returningGuest = await context.newPage();
    await returningGuest.goto(new URL('./',link).href);
    await returningGuest.getByRole('button',{name:/回到牌桌/}).click();
    await expect(returningGuest.locator('.hand button')).toHaveCount(25);
    await expect(page.getByRole('button',{name:/恢复控制/})).toHaveCount(0);
    await page.close();
    await expect(returningGuest.getByText('房主离线，等待重连', {
      exact: true
    })).toBeVisible({
      timeout: 60000
    });
    const returningHost = await hostContext.newPage();
    await returningHost.goto(link);
    await expect(returningHost.locator('.hand button')).toHaveCount(25);
    await expect(returningGuest.getByText('房主离线，等待重连', {
      exact: true
    })).toHaveCount(0);
  } finally {
    await context.close();
  }
});
test('four human seats reconnect and finish a Tractor hand', async ({
  page,
  browser
}, info) => {
  test.skip(process.env.VITE_USE_EMULATOR !== 'true' || info.project.name !== 'desktop', 'Four independent emulator clients');
  await page.goto('./');
  await page.getByRole('button', {
    name: /双升 · 拖拉机/
  }).click();
  await page.getByRole('button', {
    name: '亲友联机',
    exact: true
  }).click();
  await page.getByRole('button', {
    name: '创建房间'
  }).click();
  await expect(page.locator('.room-code')).toBeVisible();
  const contexts = await Promise.all(Array.from({
    length: 3
  }, () => browser.newContext()));
  try {
    const guests = await Promise.all(contexts.map(c => c.newPage()));
    await Promise.all(guests.map(async guest => {
      await guest.goto(page.url());
      await guest.getByRole('button', {
        name: '准备',
        exact: true
      }).click();
    }));
    await expect(page.locator('.room-row').filter({
      hasText: '准备'
    })).toHaveCount(4);
    await page.getByRole('button', {
      name: '开桌'
    }).click();
    await Promise.all(guests.map(g => expect(g.locator('.hand button')).toHaveCount(25)));
    await guests[0].reload();
    await expect(guests[0].locator('.hand button')).toHaveCount(25);
    let captured=false;
    for (let i = 0; i < 120; i++) {
      if (await page.getByRole('button', {
        name: '下一局'
      }).isVisible()) break;
      const pages = [page, ...guests];
      const actor = await Promise.any(pages.map(async p => {
        await p.waitForFunction(() => document.querySelector('.controls .row strong')?.textContent?.includes('轮到 你'), null, {
          timeout: 8000
        });
        return p;
      }));
      const version = await actor.locator('.table').getAttribute('data-version');
      if(process.env.CI && !captured && await actor.locator('.trick-play').count()>=2){
        await actor.setViewportSize({width:390,height:844});
        await actor.evaluate(()=>window.scrollTo(0,0));
        await actor.screenshot({path:'test-results/tractor-phone.png'});
        captured=true;
      }
      if (await actor.locator('.hand button').count()===33) {
        for(const width of [360,375,390,430]){
          await actor.setViewportSize({width,height:740});
          const layout=await actor.locator('.hand button').evaluateAll(cards=>cards.map(card=>{
            const {left,right,top,width,height}=card.getBoundingClientRect();
            return {left,right,top,width,height};
          }));
          expect(layout.every(r=>r.left>=0 && r.right<=width && r.width>=44 && r.height>=44)).toBe(true);
          expect(new Set(layout.map(r=>r.top)).size).toBeGreaterThan(1);
        }
        const last=actor.locator('.hand button').last();
        await last.click();
        await expect(last).toHaveAttribute('aria-pressed','true');
        await last.click();
      }
      if (await actor.getByRole('button', {
        name: '亮主',
        exact: true
      }).count()) await actor.getByRole('button', {
        name: '跳过'
      }).click();else {
        const hint = actor.getByRole('button', {
          name: '提示'
        });
        await hint.click();
        await expect(actor.locator('.controls button.primary')).toBeEnabled();
        await actor.locator('.controls button.primary').click();
      }
      await Promise.all(pages.map(p => expect(p.locator('.table')).not.toHaveAttribute('data-version', version!)));
    }
    await expect(page.getByRole('button', {
      name: '下一局'
    })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(c => c.close()));
  }
});

test('chess practice shows a shared turn cue and answers a red pawn move',async({page})=>{
  await page.goto('./');
  await page.getByRole('button',{name:/中国象棋/}).click();
  await page.getByRole('button',{name:'开桌',exact:true}).click();
  await expect(page.locator('.square')).toHaveCount(90);
  await expect(page.getByRole('timer')).toBeVisible();
  await page.locator('.square').nth(54).click();
  await page.locator('.square').nth(45).click();
  await expect(page.locator('.chess-table')).toHaveAttribute('data-version','2');
  await expect(page.locator('.my-turn')).toContainText('你');
});

test('two human chess players can request and accept a private hint',async({page,browser},info)=>{
  test.skip(process.env.VITE_USE_EMULATOR!=='true'||info.project.name!=='desktop','Two emulator clients');
  await page.goto('./');
  await page.getByRole('button',{name:/中国象棋/}).click();
  await page.getByRole('button',{name:'亲友联机',exact:true}).click();
  await page.getByRole('button',{name:'创建房间'}).click();
  await expect(page.locator('.room-code')).toBeVisible();
  const ctx=await browser.newContext(),guest=await ctx.newPage();
  try{
    await guest.goto(page.url());
    await guest.getByRole('button',{name:'准备',exact:true}).click();
    await expect(page.locator('.room-row').filter({hasText:'准备'})).toHaveCount(2);
    await page.getByRole('button',{name:'开桌'}).click();
    let version=0;
    for(const [actor,other] of [[page,guest],[guest,page]]){
      await expect(actor.getByRole('button',{name:'提示',exact:true})).toHaveCount(0);
      await actor.getByRole('button',{name:'设置',exact:true}).click();
      await actor.getByRole('checkbox',{name:'显示我方象棋提示'}).check();
      await actor.getByRole('button',{name:'设置',exact:true}).click();
      await actor.getByRole('button',{name:'提示',exact:true}).click();
      await expect(actor.locator('.hint-target')).toBeVisible({timeout:12000});
      await expect(actor.locator('.chess-table')).toHaveAttribute('data-version',String(version));
      await expect(other.locator('.hint-target')).toHaveCount(0);
      await actor.locator('.hint-target').click();
      version++;
      await expect(other.locator('.chess-table')).toHaveAttribute('data-version',String(version));
    }
  }finally{await ctx.close();}
});

test('joining an active room by numeric code opens a read-only live board',async({page,browser},info)=>{
  test.skip(process.env.VITE_USE_EMULATOR!=='true'||info.project.name!=='desktop','Independent room identities');
  await page.goto('./');
  await page.getByRole('button',{name:/中国象棋/}).click();
  await page.getByRole('button',{name:'亲友联机',exact:true}).click();
  await page.getByRole('button',{name:'创建房间'}).click();
  const code=page.locator('.room-code');await expect(code).toHaveText(/^\d{4}$/);
  const number=await code.innerText();
  await page.getByRole('button',{name:'开桌'}).click();
  const ctx=await browser.newContext(),viewer=await ctx.newPage();
  try{
    await viewer.goto(new URL('./',page.url()).href);
    const field=viewer.getByRole('textbox',{name:'房间号'});
    await expect(field).toHaveAttribute('inputmode','numeric');
    await field.fill(number);
    await viewer.getByRole('button',{name:'加入',exact:true}).click();
    await expect(viewer.locator('.room-strip')).toContainText('观战');
    await expect(viewer.locator('.square:disabled')).toHaveCount(90);
    await expect(viewer.getByRole('button',{name:'提示'})).toHaveCount(0);
    await page.locator('.square').nth(54).click();
    await page.locator('.square').nth(45).click();
    await expect(viewer.locator('.chess-table')).not.toHaveAttribute('data-version','0');
    await viewer.reload();
    await expect(viewer.locator('.square:disabled')).toHaveCount(90);
  }finally{await ctx.close();}
});

test('a solo practice move reaches a spectator joining by four-digit code',async({page,browser},info)=>{
  test.skip(process.env.VITE_USE_EMULATOR!=='true'||info.project.name!=='desktop','Independent emulator clients');
  await page.goto('./');
  await page.getByRole('button',{name:/中国象棋/}).click();
  await page.getByRole('button',{name:'开桌',exact:true}).click();
  const number=page.getByTestId('practice-code');
  await expect(number).toHaveText(/^\d{4}$/);
  const ctx=await browser.newContext(),guest=await ctx.newPage();
  try{
    await guest.goto(page.url());
    await guest.getByRole('textbox',{name:'房间号'}).fill(await number.innerText());
    await guest.getByRole('button',{name:'加入',exact:true}).click();
    await expect(guest.locator('.square:disabled')).toHaveCount(90);
    await page.locator('.square').nth(54).click();
    await page.locator('.square').nth(45).click();
    await expect(guest.locator('.chess-table')).toHaveAttribute('data-version','2');
  }finally{await ctx.close();}
});

test('card selection sounds respect the stored device setting',async({page},info)=>{
  test.skip(info.project.name!=='desktop','Uses Chromium Web Audio instrumentation');
  await page.addInitScript(()=>{
    const create=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(){
      document.documentElement.dataset.voices=String(Number(document.documentElement.dataset.voices||0)+1);
      return create.call(this);
    };
  });
  await page.goto('./');
  await page.getByRole('button',{name:/双升 · 拖拉机/}).click();
  await page.getByRole('button',{name:'开桌',exact:true}).click();
  const card=page.locator('.hand button').first();
  await expect(card).toBeVisible();
  const voices=()=>page.evaluate(()=>Number(document.documentElement.dataset.voices||0));
  const start=await voices();
  await card.click();
  await expect.poll(voices).toBeGreaterThan(start);
  const settings=page.getByRole('button',{name:'设置',exact:true});
  await settings.click();
  await page.getByRole('checkbox',{name:'游戏音效'}).uncheck();
  await settings.click();
  const muted=await voices();
  await card.click();
  expect(await voices()).toBe(muted);
  await settings.click();
  const music=page.getByRole('checkbox',{name:'背景音乐'});
  await expect(music).not.toBeChecked();
  await music.check();
  await expect.poll(voices).toBeGreaterThan(muted+1);
  await page.reload();
  await settings.click();
  await expect(page.getByRole('checkbox',{name:'游戏音效'})).not.toBeChecked();
  await expect(page.getByRole('checkbox',{name:'背景音乐'})).toBeChecked();
});

test('AI plays a disconnected chess seat and the returning player makes the next move',async({page,browser},info)=>{
  test.skip(process.env.VITE_USE_EMULATOR!=='true'||info.project.name!=='desktop','Two independent emulator identities');
  await page.goto('./');
  await page.getByRole('button',{name:/中国象棋/}).click();
  await page.getByRole('button',{name:'亲友联机',exact:true}).click();
  await page.locator('select').first().selectOption('normal');
  await page.getByRole('button',{name:'创建房间'}).click();
  await expect(page.locator('.room-code')).toBeVisible();
  const context=await browser.newContext();
  try{
    const guest=await context.newPage();
    await guest.goto(page.url());
    await guest.getByRole('button',{name:'准备',exact:true}).click();
    await expect(page.locator('.room-row').filter({hasText:'准备'})).toHaveCount(2);
    await page.getByRole('button',{name:'开桌'}).click();
    await expect(guest.locator('.square')).toHaveCount(90);
    await guest.close();
    await page.locator('.square').nth(54).click();
    await page.locator('.square').nth(45).click();
    await expect(page.locator('.chess-table')).toHaveAttribute('data-version','2',{timeout:60000});
    const back=await context.newPage();
    await back.goto(page.url());
    await expect(back.locator('.chess-table')).toHaveAttribute('data-version','2');
    await expect(page.getByRole('button',{name:/恢复控制/})).toHaveCount(0);
    for(const square of await page.locator('.square').all()){
      await square.click();
      if(await page.locator('.square.target').count())break;
    }
    await page.locator('.square.target').first().click();
    await expect(back.locator('.my-turn')).toBeVisible();
    for(const square of await back.locator('.square').all()){
      await square.click();
      if(await back.locator('.square.target').count())break;
    }
    await back.locator('.square.target').first().click();
    await expect(page.locator('.chess-table')).toHaveAttribute('data-version','4');
  }finally{await context.close();}
});

test('card hints switch worker difficulty independently of opponents and survive reload',async({page},info)=>{
  test.skip(info.project.name!=='desktop');
  await page.addInitScript(()=>{
    const post=Worker.prototype.postMessage;
    Worker.prototype.postMessage=function(message){
      if(message?.o && !message.state)document.documentElement.dataset.lastHint=message.difficulty;
      post.call(this,message,{});
    };
  });
  const open=async()=>{
    await page.getByRole('button',{name:/双升 · 拖拉机/}).click();
    await page.getByRole('button',{name:'开桌',exact:true}).click();
    await page.getByRole('button',{name:'提示',exact:true}).click();
  };
  await page.goto('./');await open();
  await expect(page.locator('html')).toHaveAttribute('data-last-hint','normal');
  await page.getByRole('button',{name:'设置',exact:true}).click();
  await page.getByRole('checkbox',{name:'高级牌类提示'}).check();
  await page.reload();await open();
  await expect(page.locator('html')).toHaveAttribute('data-last-hint','challenge');
});
