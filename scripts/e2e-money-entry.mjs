import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {isDeepStrictEqual} from 'node:util';
import {chromium} from 'playwright-core';
import {createMoneyTools,formatMoney} from '../src/moneyFormat.js';
import {moneyNumber} from '../src/financeLedger.js';
import {walletBalanceAtDate} from '../src/walletReconciliation.js';
import {summarizeTransactions} from '../src/reportPeriod.js';
import {incomeCategoryLabel} from '../src/incomeCategory.js';

if(!process.env.E2E_EMAIL||!process.env.E2E_PASSWORD)throw Error('QA credentials required');
const base=process.env.E2E_BASE_URL||'http://127.0.0.1:5198';
const widths=(process.env.E2E_WIDTHS||'320,1440').split(',').map(Number);
const currencies=(process.env.E2E_CURRENCIES||'IDR,MYR,SGD,THB,TND').split(',');
const phases=(process.env.E2E_MONEY_PHASES||'onboarding,account').split(',');
const axe=await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'),'utf8');
const browser=await chromium.launch({channel:'chrome',headless:true});
const report=[];
const withoutDerivedPeriod=state=>({...state,txs:state.txs.map(({bulan,tahun,...tx})=>tx)});
await mkdir('.e2e-artifacts',{recursive:true});

async function eventually(check,message) {
  for(let count=0;count<120;count++){if(await check())return;await new Promise(resolve=>setTimeout(resolve,100));}
  assert.fail(message);
}

try{
  for(const width of widths)for(const code of currencies)for(const phase of phases){
    const id=`${phase}-${code}-${width}`,money=createMoneyTools(code),dark=width>=900;
    const data={name:phase==='onboarding'?'':'QA Money Entry',currency:code,bulan:'November',tahun:'2026',
      dompet:phase==='onboarding'?[{id:1,nama:'BCA',tipe:'Bank',saldo:'0'},{id:2,nama:'GoPay',tipe:'E-Wallet',saldo:'0'},{id:3,nama:'Tunai',tipe:'Tunai',saldo:'0'}]:[{id:'bank',nama:'BCA QA',tipe:'Bank',saldo:'1000000',icon:'BANK'},{id:'cash',nama:'Tunai QA',tipe:'Tunai',saldo:'500000',icon:'CASH'}],
      budgets:phase==='onboarding'?[]:[{id:1,kat:'Transportasi',kelas:'Kebutuhan',icon:'MOVE',alokasi:'200000',sub:[]}],
      txs:phase==='onboarding'?[]:[
        {id:10,tipe:'pemasukan',jml:'50000',tgl:'2026-11-10',ket:'Fee proyek bonus QA',katId:'Bonus',incomeCategoryAuto:false,dompetId:'bank'},
        {id:11,tipe:'pengeluaran',jml:'10000',tgl:'2026-11-05',ket:'Bensin QA',katId:1,dompetId:'bank'},
        {id:12,tipe:'pemasukan',jml:'25000',tgl:'2026-10-02',ket:'Pemasukan bulan lalu QA',katId:'Gaji',incomeCategoryAuto:false,dompetId:'bank'},
      ],goals:[],utang:[],amplop:[],asetTetap:[],habits:[],recurring:[],processedRecurring:{}};
    let cloud={data:structuredClone(data),onboarded:phase!=='onboarding',version:phase==='onboarding'?0:7,updatedAt:phase==='onboarding'?null:new Date().toISOString()},writes=0;
    const context=await browser.newContext({viewport:{width,height:900},locale:'id-ID',timezoneId:'Asia/Makassar',reducedMotion:'reduce',serviceWorkers:'block',hasTouch:width<900});
    await context.addInitScript(dark=>{localStorage.setItem('aturduitku_lang','id');localStorage.setItem('aturduitku_dark',dark?'1':'0');localStorage.setItem('aturduitku_tour_done','1');},dark);
    await context.route('**/api/**',async route=>{
      const request=route.request(),path=new URL(request.url()).pathname;
      if(path==='/api/users/me'){
        const uid=JSON.parse(Buffer.from(request.headers().authorization.slice(7).split('.')[1],'base64url')).sub;
        return route.fulfill({json:{profile:{uid,role:'user',approvalStatus:'approved',paymentStatus:'paid'},cloud}});
      }
      if(path==='/api/users/data'){
        if(request.method()==='POST'){
          const body=request.postDataJSON();assert.equal(body.baseVersion,cloud.version);
          writes++;cloud={...cloud,data:body.data,onboarded:body.onboarded,version:cloud.version+1,updatedAt:new Date().toISOString()};
        }
        return route.fulfill({json:cloud});
      }
      if(path==='/api/monitoring/client-error')return route.fulfill({json:{ok:true}});
      return route.fulfill({status:503,json:{error:'Unrecognized QA request blocked'}});
    });
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(15000);page.on('pageerror',error=>errors.push(error.message));
    const local=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aturduitku_data')));
    const saved=()=>eventually(async()=>isDeepStrictEqual(cloud.data,await local()),'Mock cloud did not receive the exact account state');
    const noOverflow=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`${id} horizontal overflow`);
    const audit=async()=>{
      if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({content:axe});
      const violations=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,html:n.html}))}));});
      assert.deepEqual(violations,[],`${id} accessibility`);await noOverflow();
    };
    const navigate=async name=>{
      if(width>=900)await page.locator('.nav-item').filter({hasText:name}).click();
      else if(['Home','Dompet','Transaksi','Budget'].includes(name))await page.locator('.bottom-nav').getByRole('button',{name:new RegExp(name)}).click();
      else{await page.locator('.bottom-nav').getByRole('button',{name:/Lainnya/}).click();await page.getByRole('dialog',{name:'Menu lainnya'}).getByRole('button',{name:new RegExp(name)}).click();}
      await page.getByTestId('page-title').filter({hasText:name}).waitFor();
    };
    const newTransaction=async()=>{
      if(width<900){await page.getByRole('button',{name:/Aksi cepat/}).click();await page.getByRole('dialog',{name:'Aksi cepat',exact:true}).getByRole('button',{name:/Catat pengeluaran/}).click();}
      else await page.getByRole('button',{name:'+ Transaksi',exact:true}).click();
      const dialog=page.locator('.modal-overlay .modal-pop');await dialog.waitFor();await dialog.getByRole('button',{name:'Keluar',exact:true}).click();return dialog;
    };
    try{
      await page.goto(`${base}/#login`);
      await page.getByLabel('Email',{exact:true}).fill(process.env.E2E_EMAIL);await page.getByLabel('Password',{exact:true}).fill(process.env.E2E_PASSWORD);
      await page.getByRole('button',{name:'Masuk dengan Email',exact:true}).click();
      if(phase==='onboarding'){
        await page.getByRole('button',{name:'Mulai Setup',exact:true}).click({timeout:45000});
        await page.getByPlaceholder('Masukkan namamu...').fill('QA Setup Money');
        await page.getByRole('button',{name:'Lanjut →',exact:true}).click();
        const opening=page.getByRole('textbox',{name:'Saldo Awal BCA',exact:true});await opening.waitFor();
        assert.equal(await opening.getAttribute('inputmode'),code==='IDR'?'numeric':'decimal');
        await opening.pressSequentially('1500000');assert.equal(await opening.inputValue(),code==='IDR'?'1.500.000':'1500000');
        const fractional=code==='IDR'?'250000':code==='TND'?'1234.567':'1234.56';
        await page.getByRole('textbox',{name:'Saldo Awal GoPay',exact:true}).pressSequentially(fractional);
        assert.equal(await opening.inputValue(),money.editN('1500000'));
        if(width<900){
          const cdp=await context.newCDPSession(page);
          await opening.focus();
          await cdp.send('Emulation.setDeviceMetricsOverride',{width,height:430,screenWidth:width,screenHeight:900,deviceScaleFactor:1,mobile:true});
          await opening.scrollIntoViewIfNeeded();await noOverflow();
          const box=await opening.boundingBox();assert.ok(box.y>=0&&box.y+box.height<=431,'Opening balance remains reachable above simulated keyboard');
          await page.screenshot({path:`.e2e-artifacts/money-${id}-keyboard.png`});
          await cdp.send('Emulation.clearDeviceMetricsOverride');
        }
        assert.equal(writes,0,'Setup must not save incomplete wallet entries');
        await page.getByRole('button',{name:'Lanjut →',exact:true}).click();
        await page.getByTestId('onboarding-wallets').waitFor({state:'hidden'});
        const budgets=page.locator('input[inputmode]');await budgets.first().waitFor();
        await budgets.nth(0).pressSequentially('1500000');await budgets.nth(1).pressSequentially(fractional);await budgets.nth(2).fill('0');
        await page.getByRole('button',{name:/Kembali/}).click();await opening.waitFor();
        assert.equal(await opening.inputValue(),money.editN('1500000'));
        await page.getByRole('button',{name:'Lanjut →',exact:true}).click();await page.getByTestId('onboarding-wallets').waitFor({state:'hidden'});await budgets.first().waitFor();
        assert.equal(await budgets.first().inputValue(),money.editN('1500000'));
        await page.screenshot({path:`.e2e-artifacts/money-${id}-budget.png`});await noOverflow();
        await page.getByRole('button',{name:'Mulai Pakai!',exact:true}).click();await page.getByTestId('page-title').waitFor();
        const setup=await local();assert.equal(moneyNumber(setup.dompet[0].saldo),1500000);assert.equal(moneyNumber(setup.dompet[1].saldo),Number(fractional));
        assert.equal(moneyNumber(setup.budgets[0].alokasi),1500000);assert.equal(moneyNumber(setup.budgets[1].alokasi),Number(fractional));assert.equal(setup.txs.length,0);
        await saved();await page.reload();await page.getByTestId('page-title').waitFor();
        const reloaded=await local();assert.deepEqual(reloaded.dompet,setup.dompet);assert.equal(reloaded.currency,setup.currency);assert.equal(reloaded.name,setup.name);assert.deepEqual(reloaded.txs,setup.txs);
        assert.deepEqual(reloaded.budgets.map(b=>[b.id,b.alokasi]),setup.budgets.map(b=>[b.id,b.alokasi]),'Reload may normalize icon metadata, never the entered allocations');
      }else{
        await page.getByTestId('page-title').waitFor({timeout:45000});
        for(const label of ['Nanti dulu','Nanti'])if(await page.getByRole('button',{name:label,exact:true}).isVisible().catch(()=>false))await page.getByRole('button',{name:label,exact:true}).click();
        await navigate('Transaksi');await page.getByLabel('Cari transaksi',{exact:true}).fill('Tidak cocok QA');
        await navigate('Laporan');await page.getByLabel('Tanggal acuan laporan',{exact:true}).fill('2026-11-16');
        await page.getByTestId('manage-income-categories').click();
        assert.equal(await page.getByLabel('Cari transaksi',{exact:true}).inputValue(),'');
        assert.match(await page.locator('body').innerText(),/Fee proyek bonus QA/);
        assert.doesNotMatch(await page.locator('body').innerText(),/Pemasukan bulan lalu QA/);
        const before=await local();
        await page.getByRole('button',{name:'Edit nama dan detail transaksi',exact:true}).first().click();
        let tx=page.locator('.modal-overlay .modal-pop');await tx.locator('#income-category').selectOption('Gaji');
        await tx.getByRole('button',{name:'Simpan Perubahan',exact:true}).click();await tx.waitFor({state:'hidden'});
        let current=await local();assert.deepEqual(current.dompet,before.dompet);assert.equal(current.txs.length,before.txs.length);assert.equal(incomeCategoryLabel(current.txs.find(t=>t.id===10)),'Gaji');
        await saved();await page.reload();await page.getByTestId('page-title').waitFor();
        assert.equal(incomeCategoryLabel((await local()).txs.find(t=>t.id===10)),'Gaji','Manual income category persists after normalization and reload');
        await navigate('Laporan');await page.getByLabel('Tanggal acuan laporan',{exact:true}).fill('2026-11-16');await page.getByTestId('manage-income-categories').click();
        await page.getByRole('button',{name:'Edit nama dan detail transaksi',exact:true}).first().click();
        await tx.locator('#income-category').selectOption('Lainnya');await tx.getByLabel('Nama kategori lainnya',{exact:true}).fill('Royalti QA');await tx.getByRole('button',{name:'Simpan Perubahan',exact:true}).click();await tx.waitFor({state:'hidden'});
        assert.equal(incomeCategoryLabel((await local()).txs.find(t=>t.id===10)),'Royalti QA');
        await navigate('Laporan');await page.getByText('Royalti QA',{exact:true}).first().waitFor();
        await page.screenshot({path:`.e2e-artifacts/money-${id}-income.png`});await audit();
        await navigate('Transaksi');const beforeCalculator=await local();tx=await newTransaction();
        if(code==='IDR'){
          await tx.getByRole('button',{name:'Transfer',exact:true}).click();
          const amount=tx.locator('#transaction-amount');
          await amount.fill('');await amount.pressSequentially('200000');
          assert.equal(await amount.inputValue(),'200.000');
          await page.screenshot({path:`.e2e-artifacts/transfer-idr-${width}.png`});
          await amount.press('Home');await amount.press('ArrowRight');await amount.press('5');
          assert.equal(await amount.inputValue(),'2.500.000');
          await amount.press('Backspace');assert.equal(await amount.inputValue(),'200.000');
          await amount.fill('Rp 1.250.000');assert.equal(await amount.inputValue(),'1.250.000');
          await tx.getByRole('button',{name:'Keluar',exact:true}).click();
        }
        await tx.locator('#transaction-amount').fill('0');await tx.getByRole('button',{name:'Kalkulator',exact:true}).click();
        const calculator=page.getByRole('dialog',{name:'Kalkulator',exact:true});await calculator.waitFor();
        const useResult=calculator.getByRole('button',{name:'Gunakan hasil',exact:true});await useResult.waitFor();await eventually(()=>useResult.isEnabled(),'Calculator engine did not load');
        const clear=()=>calculator.getByRole('button',{name:'Hapus semua (C)',exact:true}).click();
        await clear();await calculator.getByRole('button',{name:'7',exact:true}).click();await calculator.getByRole('button',{name:'Tambah (+)',exact:true}).click();await calculator.getByRole('button',{name:'3',exact:true}).click();await calculator.getByRole('button',{name:'Hitung (=)',exact:true}).click();
        assert.equal(await calculator.getByTestId('calculator-result').innerText(),formatMoney(10,code));
        await clear();await page.keyboard.type('9/0');await useResult.click();await calculator.getByRole('alert').filter({hasText:'nol'}).waitFor();assert.equal(await tx.locator('#transaction-amount').inputValue(),'0');
        await clear();await page.keyboard.type('1-5');await useResult.click();await calculator.getByRole('alert').filter({hasText:'negatif'}).waitFor();
        await clear();await page.keyboard.type('5*-2+20');await calculator.getByRole('button',{name:'Hitung (=)',exact:true}).click();assert.equal(await calculator.getByTestId('calculator-result').innerText(),formatMoney(10,code));
        await clear();await page.keyboard.type('(75000+25000)*2/4-5000');await calculator.getByRole('button',{name:'Hitung (=)',exact:true}).click();
        assert.equal(await calculator.getByTestId('calculator-result').innerText(),formatMoney(45000,code));
        await page.screenshot({path:`.e2e-artifacts/money-${id}-calculator.png`});await audit();
        assert.deepEqual(await local(),beforeCalculator,'Calculating must not change financial data');
        await useResult.click();await calculator.waitFor({state:'hidden'});assert.equal(moneyNumber(await tx.locator('#transaction-amount').inputValue()),45000);
        await tx.locator('#transaction-name').fill('Kalkulator QA');await tx.getByRole('button',{name:'Simpan Transaksi',exact:true}).click();await tx.waitFor({state:'hidden'});
        const afterCalculator=await local();assert.equal(afterCalculator.txs.length,beforeCalculator.txs.length+1);assert.equal(moneyNumber(afterCalculator.txs[0].jml),45000);
        assert.equal(moneyNumber(afterCalculator.dompet[0].saldo),moneyNumber(beforeCalculator.dompet[0].saldo)-45000);
        await navigate('Dompet');const reconcile=page.getByRole('button',{name:'Cocokkan saldo',exact:true}).first();await reconcile.click();
        let panel=page.getByTestId('wallet-reconciliation');await panel.waitFor();
        assert.ok(await panel.getByRole('button',{name:'Simpan koreksi saldo'}).isDisabled());
        const original=await local(),actual=code==='IDR'?333333:code==='TND'?1234.567:1234.56,date='2026-10-31';
        await panel.locator('#balance-reference-date').fill(date);const previous=walletBalanceAtDate(original.dompet[0],original.txs,date);
        assert.equal(await panel.getByTestId('reconciliation-current').innerText(),formatMoney(previous,code));
        const balance=panel.getByLabel('Saldo sebenarnya pada tanggal acuan',{exact:true});await balance.fill(String(actual));assert.equal(moneyNumber(await balance.inputValue()),actual);await balance.blur();assert.equal(moneyNumber(await balance.inputValue()),actual);
        await page.screenshot({path:`.e2e-artifacts/money-${id}-balance.png`});await audit();
        await panel.getByRole('button',{name:'Simpan koreksi saldo',exact:true}).click();await panel.waitFor({state:'hidden'});
        current=await local();assert.equal(walletBalanceAtDate(current.dompet[0],current.txs,date),actual);assert.deepEqual(current.dompet[1],original.dompet[1]);
        assert.deepEqual(current.txs.slice(1),original.txs,'Reconciliation retains every previous transaction');
        assert.deepEqual(summarizeTransactions(current.txs,moneyNumber),summarizeTransactions(original.txs,moneyNumber),'Corrections must not change income, expense or net cashflow');
        await page.getByTestId('transaction-undo-button').click();assert.deepEqual(await local(),original,'Correction Undo restores the entire state');
        await reconcile.click();panel=page.getByTestId('wallet-reconciliation');await panel.waitFor();
        await panel.locator('#balance-reference-date').fill(date);await panel.getByLabel('Saldo sebenarnya pada tanggal acuan',{exact:true}).fill(String(actual));
        await panel.getByRole('button',{name:'Simpan koreksi saldo',exact:true}).click();await panel.waitFor({state:'hidden'});
        await saved();const final=await local();await page.reload();await page.getByTestId('page-title').waitFor();assert.deepEqual(withoutDerivedPeriod(await local()),withoutDerivedPeriod(final),'All financial changes survive server bootstrap; only derived period labels may be added');
      }
      assert.deepEqual(errors,[]);report.push({case:id,passed:true,mockedWrites:writes});console.log(`PASS money entry ${id}: stable typing, precision, isolated API, persisted state and focused regression checks`);
    }catch(error){await page.screenshot({path:`.e2e-artifacts/money-${id}-failure.png`}).catch(()=>{});throw error;}
    finally{await context.close();}
  }
}finally{
  await browser.close();await writeFile('.e2e-artifacts/money-entry-results.json',JSON.stringify({base,cases:report},null,2));
}
