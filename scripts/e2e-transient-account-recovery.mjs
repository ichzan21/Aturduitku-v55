import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

if(!process.env.E2E_EMAIL||!process.env.E2E_PASSWORD) throw new Error('QA credentials required');
const base=process.env.E2E_BASE_URL||'http://127.0.0.1:5193';
const fixture={name:'QA Recovery',bulan:'November',tahun:'2026',budgets:[],
  dompet:[{id:'cash',nama:'Tunai QA',tipe:'Tunai',icon:'CASH',saldo:'550000'}],
  txs:[{id:1,tipe:'pengeluaran',tgl:'2026-11-01',jml:'1000',ket:'Catatan cloud QA',dompetId:'cash',budgetExcluded:true}],
  goals:[],utang:[],asetTetap:[],amplop:[],habits:[],recurring:[],processedRecurring:{},
};
const allScenarios=['network','server','cloud','offline','still-failing','signout','pending','rejected','local-conflict','forbidden','invalid-cloud'];
const scenarios=process.env.E2E_SCENARIOS?.split(',')||allScenarios;
assert.ok(scenarios.every(value=>allScenarios.includes(value)));
await mkdir('.e2e-artifacts',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const width of [390,1440]) for(const scenario of scenarios) {
    const context=await browser.newContext({viewport:{width,height:900},locale:'id-ID',serviceWorkers:'block'});
    const page=await context.newPage();
    await page.clock.install();
    let profileReads=0,dataReads=0,writes=0,recovering=false;
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/api/**',async route=>{
      const request=route.request(),path=new URL(request.url()).pathname;
      if(request.method()!=='GET'&&path==='/api/users/data') writes++;
      if(path==='/api/users/me') {
        profileReads++;
        const uid=JSON.parse(Buffer.from(request.headers().authorization.slice(7).split('.')[1],'base64url').toString()).sub;
        if(profileReads===1&&scenario==='local-conflict') await page.evaluate(({uid,fixture})=>{
          const local=structuredClone(fixture);
          local.dompet[0].saldo='548000';
          local.txs.push({...local.txs[0],id:2,jml:'2000',ket:'Belum tersinkron QA'});
          localStorage.setItem('aturduitku_last_uid',uid);
          localStorage.setItem('aturduitku_data',JSON.stringify(local));
          localStorage.setItem('aturduitku_onboarded','1');
        },{uid,fixture});
        if(scenario==='forbidden') return route.fulfill({status:403,json:{error:'Forbidden'}});
        const profile={uid,approvalStatus:recovering&&['pending','rejected'].includes(scenario)?scenario==='pending'?'pending_review':'rejected':'approved',role:'user'};
        if(scenario==='invalid-cloud') return route.fulfill({json:{profile,cloud:{data:{},version:7,onboarded:true}}});
        if(!recovering) {
          if(['network','offline','signout'].includes(scenario)) return route.abort('failed');
          if(scenario==='cloud') return route.fulfill({json:{profile}});
          return route.fulfill({status:503,json:{error:'QA temporary server failure',retryAfterSeconds:40}});
        }
        return route.fulfill({json:{profile,cloud:{data:fixture,version:7,onboarded:true,updatedAt:'2026-11-01T08:00:00Z'}}});
      }
      if(path==='/api/users/data'&&request.method()==='GET') {
        dataReads++;
        if(scenario==='invalid-cloud') return route.fulfill({json:{data:{},version:7,onboarded:true}});
        return route.fulfill({status:503,json:{error:'QA temporary cloud failure'}});
      }
      return route.fulfill({json:{ok:true}});
    });
    await page.goto(`${base}/#login`,{waitUntil:'domcontentloaded'});
    await page.getByPlaceholder('Email').fill(process.env.E2E_EMAIL);
    await page.getByPlaceholder('Password').fill(process.env.E2E_PASSWORD);
    await page.getByRole('button',{name:'Masuk dengan Email',exact:true}).click();
    await page.getByText(scenario==='cloud'||scenario==='invalid-cloud'?'Data akun belum berhasil dimuat':'Layanan sedang terganggu',{exact:true}).waitFor({timeout:45000});
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)));
    if(scenario==='signout') {
      await page.getByRole('button',{name:'Keluar',exact:true}).click();
      await page.getByPlaceholder('Email').waitFor();
      await page.clock.fastForward(600000);
      assert.equal(profileReads,1,'Signing out must cancel recovery');
      assert.equal(writes,0);
    } else if(['forbidden','invalid-cloud'].includes(scenario)) {
      await page.clock.fastForward(600000);
      assert.equal(profileReads,1,'Do not automatically retry forbidden or malformed account responses');
      assert.equal(writes,0);
    } else {
      await page.getByText(/Pemeriksaan akan dicoba lagi otomatis/).waitFor({timeout:3000});
      if(scenario==='network') await page.screenshot({path:`.e2e-artifacts/transient-recovery-notice-${width}.png`});
      if(scenario==='offline') {
        await context.setOffline(true);
        await page.clock.fastForward(600000);
        assert.equal(profileReads,1,'Do not send recovery checks while offline');
      }
      if(scenario==='still-failing') {
        const failed=page.waitForResponse(value=>value.url().includes('/api/users/me')&&value.status()===503);
        await page.clock.fastForward(75000);
        await failed;
        assert.equal(profileReads,2);
        await page.clock.fastForward(30000);
        assert.equal(profileReads,2,'Repeated server failures must back off');
      }
      recovering=true;
      if(!['network','cloud','offline','still-failing'].includes(scenario)) {
        await page.clock.fastForward(39000);
        assert.equal(profileReads,1,'Honor a non-quota server retry cooldown');
      }
      const response=page.waitForResponse(value=>value.url().includes('/api/users/me')&&value.status()===200,{timeout:5000});
      if(scenario==='offline') await context.setOffline(false);
      await page.clock.fastForward(90000);
      await response;
      if(scenario==='pending'||scenario==='rejected') {
        await page.getByText(scenario==='pending'?'Menunggu approval admin':'Ditolak',{exact:true}).waitFor();
        assert.equal(await page.getByTestId('page-title').count(),0,'Recovery must not bypass approval');
      } else if(scenario==='local-conflict') {
        await page.getByText('Periksa catatan setelah gangguan',{exact:true}).waitFor();
        const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('aturduitku_data')));
        assert.equal(data.txs.length,2);
        assert.equal(data.dompet[0].saldo,'548000');
      } else {
        await page.getByTestId('page-title').filter({hasText:'Home'}).waitFor();
        const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('aturduitku_data')));
        assert.equal(data.txs.length,1);
        assert.equal(data.dompet[0].saldo,'550000');
      }
      assert.equal(profileReads,scenario==='still-failing'?3:2,'Recovery checks must remain bounded');
      await page.clock.fastForward(5000);
      assert.equal(writes,0,'No financial writes during recovery');
    }
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    if(scenario==='local-conflict') await page.screenshot({path:`.e2e-artifacts/transient-recovery-${width}.png`});
    console.log(`PASS transient recovery ${scenario} ${width}: reads=${profileReads}, cloudReads=${dataReads}, writes=${writes}`);
    await context.close();
  }
} finally {await browser.close();}
