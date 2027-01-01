import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => {
    console.error(e);
    errors.push(e);
  });
  page.on('console', (e) => {
    if (e.type() === 'error') {
      console.error(e.text());
      errors.push(e.text());
    }
  });
  page.setDefaultTimeout(60000);
  if (process.argv.includes('--screens')) {
    const city = await browser.newPage();
    city.on('pageerror', (e) => errors.push(e));
    city.on('console', (e) => {
      if (e.type() === 'error') {
        console.error(e.text());
        errors.push(e.text());
      }
    });
    await city.addInitScript(() => {
      window.frameTime = 0;
      performance.now = () => window.frameTime;
    });
    await city.goto(server.resolvedUrls.local[0] + '?boot');
    await city.waitForFunction(() => document.querySelector('.orb'));
    await city.locator('#gate').click();
    for (const [name, width, height, ms] of [
      ['intro-city', 960, 540, 900],
      ['intro-city-phone', 390, 844, 1500],
      ['skyline', 960, 540, 2550],
    ]) {
      await city.setViewportSize({ width, height });
      await city.evaluate((t) => (window.frameTime = t), ms);
      await city.waitForTimeout(1200);
      await city.screenshot({ path: 'screens/' + name + '.png' });
    }
    await city.evaluate(() => (window.frameTime = 5400));
    await city.waitForSelector('#ui.on');
    await city.close();
  }

  await page.goto(server.resolvedUrls.local[0] + '?skip');
  await page.waitForSelector('#ui.on');
  await page.evaluate(() => document.fonts.ready);
  const key = (k) => page.keyboard.press(k);

  await page.waitForSelector('.orb[aria-label="CITIES"].on');
  assert.deepEqual(
    await page.locator('.orb').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
    ['CITIES', 'LIBRARY', 'SYSTEM'],
  );
  const tabs=()=>page.locator('#list .row .t').allTextContents();
  assert.deepEqual(await tabs(),['Latest','Writers']);
  const sample=[
    {id:'viper',title:'Viper',author:'Stoet',date:'2026-12-31',image:'/cities-cover.webp',excerpt:'The night train draws a silver line across the city. I follow it home.'},
    {id:'light',title:'Last Light',author:'Baba',date:'2026-12-30',excerpt:'Two windows still lit on the other side of the river.',external:'https://example.substack.com/p/light'},
    {id:'day',title:'Daybreak',author:'Princess Babygirl',date:'2026-12-29',excerpt:'Morning arrives in the studio.'}
  ];
  let empty=false;
  await page.route('**/api/blog',route=>route.fulfill({json:{posts:empty?[]:sample}}));
  await page.route('**/api/blog/post/viper',route=>route.fulfill({json:{...sample[0],body:'### I\nLine one\nLine two\n\n<em>Plain text</em>'}}));
  await key('ArrowRight');
  await key('Enter');
  const cards=page.locator('.city-grid button');
  await cards.first().waitFor();
  assert.ok(await cards.count()>=1);
  if(process.argv.includes('--screens')||process.argv.includes('--cities')){
    for(const [name,width,height] of [['city-phone',390,844],['city',1100,780]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(600);
      await page.screenshot({path:'screens/'+name+'.png'});
    }
    await page.setViewportSize({width:960,height:540});
  }
  await cards.first().click();
  await page.locator('#article h1').getByText('Viper').waitFor();
  assert.equal(await page.locator('#article p').first().textContent(),'Line one\nLine two');
  assert.equal(await page.locator('#article em').count(),0);
  await page.locator('#city-back').click();
  await cards.first().waitFor();
  await page.locator('.chips').getByText('Baba').click();
  assert.equal(await cards.count(),1);
  await cards.first().click();
  await page.locator('#article a').waitFor();
  await page.locator('#city-close').click();
  await page.waitForURL(url=>!url.hash);
  await key('ArrowDown');
  await key('Enter');
  await page.locator('.writers').getByText('Stoet').click();
  await cards.first().waitFor();
  await key('Escape');
  await key('ArrowUp');
  empty=true;
  await key('Enter');
  await page.getByText('No posts yet').waitFor();
  await key('Escape');
  empty=false;
  await key('ArrowLeft');
  if (process.argv.includes('--screens')) {
    for (const theme of ['ice', 'mercury']) {
      await page.goto(server.resolvedUrls.local[0] + '?skip&theme=' + theme);
      await page.waitForSelector('#ui.on');
      for (const [name, width, height] of [
        ['laptop', 960, 540],
        ['phone', 390, 844],
        ['landscape', 844, 390],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(1600);
        await page.screenshot({ path: 'screens/' + name + '-' + theme + '.png' });
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.mouse.move(70, 430);
  await page.mouse.down();
  await page.mouse.move(70, 285, { steps: 4 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await page.waitForSelector('.orb[aria-label="LIBRARY"].on');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.waitForSelector('.orb[aria-label="LIBRARY"].on');
  assert.deepEqual(await tabs(),['Radio','Out now','Open Verses','Projects']);
  await page.locator('.orb[aria-label="LIBRARY"]').click();
  await page.locator('.row').first().focus();
  await key('Enter');
  await page.waitForSelector('#panel.on canvas');
  await page.waitForSelector('#panel.on button:enabled:text-is("Play")');
  await key('Enter');
  await page.waitForSelector('button:text("Pause")');
  await page.waitForFunction(() => {
    const cv = document.querySelector('canvas.meter');
    if (!cv) return false;
    const pixels = cv.getContext('2d').getImageData(48, 48, 96, 96).data;
    return pixels.some((x, i) => i % 4 === 0 && x > 80);
  });
  await page.waitForFunction(() => document.querySelector('#panel .big')?.textContent !== '00:00');
  await key('Escape');
  await key('3');
  await page.waitForSelector('.orb[aria-label="SYSTEM"].on');
  await page.waitForSelector('#mini[data-playing="true"]');
  await page.locator('#mute').click();
  assert.equal(await page.locator('#mute').getAttribute('aria-pressed'), 'true');
  await page.locator('#mute').click();
  await page.locator('#mini').click();
  await page.locator('#panel').getByText('Pause', { exact: true }).click();
  await key('Escape');
  await page.waitForSelector('#mini[data-playing="false"]');
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator('#gate').click();
  await page.waitForSelector('#ui.on');
  await page.locator('.orb[aria-label="SYSTEM"]').click();
  await key('ArrowRight');
  assert.deepEqual(await tabs(),['Account','Theme','Sound','Reduced motion']);
  await key('ArrowDown');
  await key('Enter');
  await page.locator('#panel').getByRole('button', { name: 'Mercury', exact: true }).click();
  await key('Escape');
  await page.reload();
  await page.waitForSelector('body.mercury');
  await page.locator('#gate').click();
  await page.waitForSelector('#ui.on');
  await page.locator('#list .row').nth(3).focus();
  await key('Enter');
  await page.locator('#panel').getByText('On', { exact: true }).click();
  await key('2');
  await page.waitForSelector('body.reduced .wlabel.on:text("LIBRARY")');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await page.locator('#gate').click();
  await page.waitForSelector('body.reduced #ui.on');
  await key('1');
  await page.waitForSelector('.orb[aria-label="CITIES"].on');
  const canRestore = await page.evaluate(() => {
    const ext = document.getElementById('gl').getContext('webgl2').getExtension('WEBGL_lose_context');
    if (!ext) return false;
    ext.loseContext();
    window.restoreGL = () => ext.restoreContext();
    return true;
  });
  if (canRestore) {
    await page.waitForSelector('#recover:visible');
    await page.evaluate(() => window.restoreGL());
    await page.waitForSelector('#recover', { state: 'hidden' });
    await key('2');
    await page.waitForSelector('.orb[aria-label="LIBRARY"].on');
  }
  await page.goto(server.resolvedUrls.local[0]+'?skip&reader#cities/viper');
  await page.locator('#article h1').getByText('Viper').waitFor();
  await page.close();
  // Serve this build at the production origin in an isolated context. No real credentials or requests.
  const account = await browser.newPage({ reducedMotion: 'reduce' });
  account.setDefaultTimeout(60000);
  account.on('pageerror', (e) => errors.push(e));
  let loggedOut = false, editor=false, draft;
  await account.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/console/'))
      return route.fulfill({ path: 'dist/' + (url.pathname.slice(9) || 'index.html') });
    if(url.pathname==='/api/verses/board') return route.fulfill({json:{items:[{id:'demo',by:'Ray',title:'Solar',beat:{path:'beat.wav'},slots:[]}]}});
    if(url.pathname==='/api/public/songs') return route.fulfill({json:{items:[{title:'Daylight',by:'crew',kind:'Song',station:'Out'}]}});
    if(url.pathname==='/api/verses') return route.fulfill({json:{items:[{id:'v',canPick:true,title:'First Light',by:'crew',slots:[{id:'s',by:'Ray',take:{space:'view',path:'ray.wav'}}]}]}});
    if(url.pathname==='/api/verses/v'){
      assert.equal(route.request().postDataJSON().promote,'s');
      return route.fulfill({json:{id:'a'}});
    }
    if (url.pathname === '/api/tracks/songs/albums') {
      const list = route.request().method()==='GET' ? [] : [{...route.request().postDataJSON(),editable:true,id:'night'}];
      return route.fulfill({json:list});
    }
    if (url.pathname.startsWith('/api/tracks/songs')) {
      if (route.request().method() === 'GET') return route.fulfill({json:['a','b'].map((id,i)=>({
        id,title:i?'Blue Hour':'First Light',status:'Mastered',credits:[{name:'crew',role:'Artist'}],mentions:[],
        assets:[{id,kind:'Art',name:'cover.webp'}]
      }))});
      return route.fulfill({json:{...route.request().postDataJSON(),id:'1',editable:true}});
    }
    if(url.pathname.startsWith('/api/files/crew/')){
      const base='/api/files/crew/Session%20%231/';
      if(url.pathname==='/api/files/crew/') return route.fulfill({json:{rights:'view',entries:[{name:'Session #1',isDir:true}]}});
      if(url.pathname===base.slice(0,-1)||url.pathname.startsWith(base)){
        if(url.searchParams.has('list')) return route.fulfill({json:{rights:'upload',entries:
          ['Cover.png','Mix.wav','Reel.mp4','Notes.pdf'].map((name,i)=>({name,size:324000*(i+1)}))}});
        if(route.request().method()==='PUT'){
          assert.equal(url.pathname,base+'Cover.png');
          assert.equal(url.searchParams.get('chunk'),'0');
          assert.equal(url.searchParams.has('replace'),false);
          assert.equal(route.request().postData(),'sample');
          return route.fulfill({json:{ok:true,name:'Cover (2).png'}});
        }
        if(url.pathname.endsWith('.png')) return route.fulfill({
          contentType:'image/png',headers:url.searchParams.has('download')?{'content-disposition':'attachment; filename="Cover.png"'}:{},
          body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
        });
        return route.fulfill({contentType:'text/plain',body:'preview'});
      }
    }
    if(url.pathname==='/api/blog/mine') return route.fulfill({json:draft?[draft]:[]});
    if(url.pathname==='/api/blog/admin') return route.fulfill({json:{posts:[draft]}});
    if(url.pathname.startsWith('/api/blog/posts')){
      const input=route.request().postDataJSON();
      assert.equal(route.request().method(),draft?'PATCH':'POST');
      if(input.published) assert.ok(editor);
      draft={id:'sample',owner:'crew',...draft,...input};
      return route.fulfill({json:draft});
    }
    if (url.pathname === '/api/me') return route.fulfill({ json: { username: editor?'editor':'crew',admin:editor,spaces:[{id:'crew',name:'Studio',online:true}] } });
    if (url.pathname === '/api/logout') {
      loggedOut = route.request().method() === 'POST';
      return route.fulfill({ json: { ok: loggedOut } });
    }
    if (url.hostname === 'clerk.sanktuary.studio')
      return route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        contentType: 'application/javascript',
        body: url.pathname.includes('clerk-js')
          ? `
        window.Clerk = {
          user:null, load(){},addListener(fn){this.notify=fn},
          client:{signIn:{create:async(p)=>({status:p.password==='secret'?'complete':'needs_identifier',createdSessionId:'s1'})}},
          setActive(){this.user={id:'1',fullName:'Test Member',imageUrl:'/console/favicon.svg'};this.notify()},
          signOut(){this.user=null;this.notify()}
        }
      `
          : '',
      });
    return route.fulfill({ json: {} });
  });
  for (const [theme, width, height] of [
    ['ice', 1280, 760],
    ['mercury', 390, 844],
  ]) {
    editor=theme==='mercury';
    await account.setViewportSize({ width, height });
    await account.goto('https://sanktuary.studio/console/?skip&theme=' + theme);
    await account.waitForSelector('#ui.on');
    const hud = account.locator('#account');
    await account.keyboard.press('2');
    await account.keyboard.press('ArrowRight');
    for(let i=0;i<3;i++) await account.keyboard.press('ArrowDown');
    await account.keyboard.press('Enter');
    await account.waitForSelector('#si-name');
    assert.equal(await account.locator('#songs[open]').count(), 0);
    // Our own form, not Clerk's widget: no Clerk branding anywhere
    assert.equal(await account.locator('#identity').getByText(/clerk/i).count(), 0);
    await account.locator('#si-name').pressSequentially('crew');
    assert.equal(await account.locator('#si-name').inputValue(), 'crew');
    await account.locator('#si-pass').fill('secret');
    await account.locator('#si-go').click();
    // The avatar is optional (it's dropped if the picture fails to load), so wait for the name.
    await account.locator('#account', { hasText: 'Test Member' }).waitFor({ timeout: 20000 }).catch(async (e) => {
      // Say where sign-in stopped, so a CI failure is readable
      const info = await account.evaluate(() => ({
        hud: document.getElementById('account')?.textContent,
        status: document.getElementById('identity-status')?.textContent,
        note: document.getElementById('si-note')?.textContent,
        dialog: (document.getElementById('identity'))?.open,
      }));
      console.error('Sign-in did not finish', theme, info);
      throw e;
    });
    assert.equal(await hud.textContent(), 'Test Member');
    await account.keyboard.press('Escape');
    for(const key of ['1','ArrowRight','ArrowDown','ArrowDown','Enter']) await account.keyboard.press(key);
    const writer=account.locator('#write');
    if(!editor){
      await writer.getByText('New draft').click();
      await writer.getByLabel('Title').fill('Night train');
      await writer.getByLabel('Post',{exact:true}).fill('First line\nSecond line');
      assert.equal(await writer.getByText('Publish').count(),0);
      if(process.argv.includes('--write')) await account.screenshot({path:'screens/write-'+theme+'.png'});
      await writer.getByText('Save draft').click();
      await writer.getByText('Night train').click();
      assert.equal(await writer.getByLabel('Post',{exact:true}).inputValue(),'First line\nSecond line');
      await writer.getByText('Send to editors').click();
      await writer.getByText('Sent to editors.').waitFor();
      assert.ok(draft.submitted&&!draft.published);
    }else{
      await writer.getByText('Night train').click();
      if(process.argv.includes('--write')) await account.screenshot({path:'screens/write-'+theme+'.png'});
      account.once('dialog',d=>d.accept());
      await writer.getByText('Publish',{exact:true}).click();
      await writer.getByText('Published in CITIES.').waitFor();
      assert.ok(draft.published);
    }
    await account.keyboard.press('Escape');
    await account.keyboard.press('2');
    await account.keyboard.press('ArrowRight');
    // Library remembers Song Projects after sign-in.
    await account.keyboard.press('Enter');
    const songs = account.locator('#songs');
    await songs.getByText('New song').click();
    await songs.locator('#song-title').fill('Midnight');
    await songs.getByLabel('Role').fill('Artist');
    await songs.locator('#mentions').fill('@carol');
    await songs.getByText('Create song').click();
    await songs.getByText('Midnight').click();
    await songs.locator('#bounce').waitFor({state:'attached'});
    assert.equal(await songs.locator('#files').count(),1);
    await songs.locator('#song-status').selectOption('Mixing');
    await songs.getByText('Save changes').click();
    await songs.getByLabel('Filter by status').selectOption('Idea');
    await songs.getByText('No songs match these filters.').waitFor();
    await songs.getByLabel('Filter by status').selectOption('Mixing');
    await songs.getByLabel('Filter by artist').selectOption(editor?'editor':'crew');
    await songs.getByText('Midnight').waitFor();
    if (process.argv.includes('--songs')) await account.screenshot({path:'screens/songs-'+theme+'.png'});
    await songs.locator('#to-takes').click();
    await songs.getByText('Pick take').click();
    await songs.locator('#song-title').waitFor();
    assert.equal(await songs.locator('#song-title').inputValue(),'First Light');
    await songs.locator('#songs-back').click();
    await songs.locator('#to-albums').click();
    await songs.getByText('New album').click();
    await songs.getByLabel('Album title').fill('Night Lines');
    const add = songs.getByLabel('Add song');
    assert.equal(await add.locator('option').count(), 3);
    await add.selectOption('a');
    await add.selectOption('b');
    await songs.getByText('↑',{exact:true}).last().click();
    await songs.getByText('Save album').click();
    await songs.getByText(/Night Lines/).click();
    assert.match(await songs.locator('#sequence button').first().innerText(),/Blue Hour/);

    await account.keyboard.press('Escape');
    await account.keyboard.press('Enter');
    await songs.locator('#to-files').click();
    const files=songs.locator('#team-files');
    await files.getByText('Studio').click();
    await files.getByText('View only').waitFor();
    assert.equal(await files.locator('.pill').isVisible(),false);
    await files.getByText('Session #1').click();
    await files.getByText('Cover.png').waitFor();
    if(process.argv.includes('--files')) await account.screenshot({path:'screens/files-'+theme+'.png'});
    for(const [name,tag] of [['Cover.png','img'],['Mix.wav','audio'],['Reel.mp4','video'],['Notes.pdf','iframe']]){
      await files.getByText(name).click();
      await files.locator(tag).waitFor();
      assert.equal(await files.locator(tag).getAttribute('src'),'/api/files/crew/Session%20%231/'+name);
      if(tag==='img'){
        assert.match(await files.locator('a').getAttribute('href'),/\?download$/);
        const [download]=await Promise.all([account.waitForEvent('download'),files.locator('a').click()]);
        assert.equal(download.suggestedFilename(),'Cover.png');
      }
      await files.getByText('‹ Back').click();
    }
    await files.getByText('Upload',{exact:true}).waitFor();
    await files.locator('input').setInputFiles({name:'Cover.png',mimeType:'image/png',buffer:Buffer.from('sample')});
    await files.getByText('Uploaded Cover (2).png').waitFor();
    await account.keyboard.press('Escape');
    await account.keyboard.press('1');
    await hud.click();
    loggedOut = false;
    await account.getByRole('button', { name: 'Sign out', exact: true }).click();
    await account.waitForSelector('#si-name');
    assert.ok(loggedOut);
    assert.equal(await hud.textContent(), 'Sign in');
    await account.locator('#identity-close').click();
    await account.waitForSelector('.orb[aria-label="CITIES"].on');
    assert.equal(await account.locator('#list .t').getByText('Write',{exact:true}).count(),0);
    for(const key of ['2','ArrowRight','ArrowUp','ArrowUp','Enter']) await account.keyboard.press(key);
    await songs.getByText('Daylight').waitFor();
    await account.keyboard.press('Escape');
    await account.keyboard.press('ArrowDown');
    await account.keyboard.press('Enter');
    await songs.getByText('Hop on',{exact:true}).click();
    await songs.getByText('Hop on · Solar').waitFor();
    assert.equal(await songs.getByText('Remove').count(),0);
    await songs.getByText('Cancel').click();
    await songs.getByText('+ Post').click();
    await songs.getByLabel('Title').waitFor();

  }
  await account.close();
  assert.deepEqual(errors, []);
  console.log('Passed');
} finally {
  await browser.close();
  server.httpServer.close();
}
