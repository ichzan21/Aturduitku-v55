import assert from 'node:assert/strict';
import {calculateMoneyExpression} from '../src/moneyCalculation.js';
import {createMoneyTools,parseMoneyInput,rupiahEdit} from '../src/moneyFormat.js';
import {incomeCategoryLabel,normalizeIncomeTransaction} from '../src/incomeCategory.js';

assert.equal(createMoneyTools('IDR').editN('200000'),'200.000');
assert.deepEqual(rupiahEdit('200.000','200000',3,'deleteContentBackward'),{raw:'20000',position:2});
assert.deepEqual(rupiahEdit('200.000','200000',3,'deleteContentForward'),{raw:'20000',position:4});
assert.deepEqual(rupiahEdit('200.000','21500.000',3,'insertText'),{raw:'21500000',position:4});
assert.deepEqual(rupiahEdit('','Rp 1.500.000',12,'insertFromPaste'),{raw:'1500000',position:9});
for(const code of ['IDR','MYR','SGD','THB','TND']) {
  const money=createMoneyTools(code);
  let raw='';
  for(const digit of '1500000')raw=parseMoneyInput(money.editN(raw)+digit,code);
  assert.equal(Number(money.pN(raw)),1500000,`${code}: sequential typing must survive grouping boundaries`);
  raw=parseMoneyInput('',code);
  assert.equal(raw,'');
  assert.equal(money.pN(raw),'');
  if(code!=='IDR') {
    raw='';
    for(const digit of code==='TND'?'1234.567':'1234.56')raw=parseMoneyInput(money.editN(raw)+digit,code);
    assert.equal(Number(money.pN(raw)),code==='TND'?1234.567:1234.56);
  }
}
for(const [expression,digits,value] of [
  ['75000+25000',0,100000],['50000-12000',0,38000],['12500*4',0,50000],['90000/3',0,30000],
  ['10+2*3',0,16],['(10+2)*3',0,36],['0.1+0.2',2,.3],['1/3',3,.333],['1/3',2,.33],
  ['10.5',0,11],['1,25+2,5',2,3.75],['3\u00d72+4\u00f72\u22121',0,7],['-5+2',0,-3],['5*-2+20',0,10],['5--2',0,7],['0',0,0],
])assert.deepEqual(calculateMoneyExpression(expression,digits),{value},expression);
for(const expression of ['', '1+', '()', '(1+2', '1..2','2**3','1//2','1;2','a=1','sqrt(4)','import("x")','[1,2]','9'.repeat(121)]) {
  assert.equal(calculateMoneyExpression(expression).error,'invalid',expression);
}
for(const expression of ['1/0','0/0','2/(5-5)'])assert.equal(calculateMoneyExpression(expression).error,'zero_division');
assert.equal(calculateMoneyExpression('99999999999999').error,'too_large');

for(const category of ['Gaji','Lainnya','Freelance','Bonus','Bisnis','Investasi','Transfer Masuk']) {
  const tx={id:1,tipe:'pemasukan',katId:category,incomeCategoryAuto:false,ket:'Bonus fee proyek hasil jualan',jml:'1000',dompetId:1};
  const normalized=normalizeIncomeTransaction(tx);
  assert.equal(incomeCategoryLabel(tx),category,'Explicit category must win over keyword inference');
  assert.equal(normalized.katId,category);
  assert.equal(incomeCategoryLabel(JSON.parse(JSON.stringify(normalized))),category);
  assert.equal(normalizeIncomeTransaction(normalized).katId,category);
  assert.equal(tx.katId,category);
}
assert.equal(incomeCategoryLabel({tipe:'pemasukan',katId:'Gaji',ket:'Fee proyek'}),'Freelance','Legacy default categories retain inference');
assert.equal(incomeCategoryLabel({tipe:'pemasukan',katId:'Gaji',ket:'Fee proyek',incomeCategoryAuto:true}),'Freelance');
assert.equal(incomeCategoryLabel({tipe:'pemasukan',katId:'Lainnya',customKat:'Royalti',incomeCategoryAuto:false,ket:'Bonus'}),'Royalti');
console.log('Money entry, arithmetic calculator and manual income category regression tests passed');
