import assert from "node:assert/strict";
import "./wallet-reconciliation.test.mjs";
import "./money-entry-regression.test.mjs";
import "./debt-payments.test.mjs";
import "./budget-review.test.mjs";
import "./budget-periods.test.mjs";
import "./database-availability.test.mjs";
import "./service-recovery.test.mjs";
import "./scheduled-account-recovery.test.mjs";
import "./account-profile-bootstrap.test.mjs";
import "./admin-user-directory.test.mjs";
import "./currency.test.mjs";
import "./envelope-return.test.mjs";
import "./envelope-history.test.mjs";
import "./ai-presentation.test.mjs";
import { readFile } from "node:fs/promises";
import {
  applyTransactionToWallets,
  replaceTransactionInWallets,
} from "../src/financeLedger.js";
import { assertDataVersion, isMutationReplay } from "../api/_lib/dataVersion.js";
import { incomeCategoryLabel, inferIncomeCategory, normalizeIncomeTransaction } from "../src/incomeCategory.js";
import { buildBudgetRealization, findTransactionBudget, prepareExpenseTransactionCategory, transactionMatchesBudgetPeriod } from "../src/budgetRealization.js";
import { getBillPayment } from "../src/billPayment.js";
import { filterTransactionsForList } from "../src/transactionList.js";

const billBudget = { id:3 };
const waterBill = { nama:"Air", alokasi:"145000" };
const manualBillPayment = { id:100, tipe:"pengeluaran", katId:"3", subKat:" Air ", jml:"145.000", tgl:"2026-10-01" };
const paymentStatus = transactions => getBillPayment(transactions, billBudget, waterBill, 0, "2026-10").paid;
assert.equal(paymentStatus([manualBillPayment]), true, "Manual payment must settle the matching bill");
assert.equal(paymentStatus([{...manualBillPayment,jml:"45000"}]), false, "Partial payment must not dismiss the bill");
assert.equal(paymentStatus([{...manualBillPayment,jml:"45000"},{...manualBillPayment,id:101,jml:"100000"}]), true);
for (const changed of [{tgl:"2026-09-01"},{katId:4},{subKat:"Internet"},{tipe:"pemasukan"},{jml:"0"}])
  assert.equal(paymentStatus([{...manualBillPayment,...changed}]), false);
assert.equal(paymentStatus([{...manualBillPayment,subKat:"Air",billRef:"3:0",jml:"120000"}]), true, "Explicit bill payment preserves actual billed amount");
assert.equal(paymentStatus([{...manualBillPayment,subKat:"Internet",billRef:"3:0"}]), false, "Changed subcategory index must not settle a different bill");
assert.equal(paymentStatus(JSON.parse(JSON.stringify([manualBillPayment]))), true, "Payment survives persistence");
const transferRows = [
  {id:10,tipe:"transfer",dompetId:1,dompetTo:2,jml:"7500",tgl:"2026-10-01"},
  {id:11,tipe:"transfer_internal_keluar",dompetId:1,jml:"10000",tgl:"2026-10-01"},
  {id:12,tipe:"transfer_internal_masuk",dompetId:2,jml:"10000",tgl:"2026-10-01"},
  {...manualBillPayment,id:13,dompetId:1},
];
assert.equal(filterTransactionsForList(transferRows,{type:"transfer_internal"}).length,3);
assert.equal(filterTransactionsForList(transferRows,{type:"transfer"}).length,3);
assert.deepEqual(filterTransactionsForList(transferRows,{type:"transfer_internal",walletId:"2"}).map(tx=>tx.id).sort(),[10,12]);
assert.equal(filterTransactionsForList(transferRows,{type:"transfer_internal",walletId:"99"}).length,0);

const balances = wallets => Object.fromEntries(wallets.map(wallet => [String(wallet.id), Number(wallet.saldo)]));
const base = [{ id:"utama", saldo:"1000000" }, { id:2, saldo:"500000" }];
const appSource = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");

const income = { id:1, tipe:"pemasukan", jml:"500000", dompetId:"utama" };
const expense = { id:2, tipe:"pengeluaran", jml:"200000", dompetId:"utama" };
const transfer = { id:3, tipe:"transfer", jml:"300000", biaya:"10000", dompetId:"utama", dompetTo:"2" };

let wallets = applyTransactionToWallets(base, income);
wallets = applyTransactionToWallets(wallets, expense);
wallets = applyTransactionToWallets(wallets, transfer);
assert.deepEqual(balances(wallets), { utama:990000, "2":800000 }, "Alur pemasukan, pengeluaran, dan transfer harus konsisten");

const editedExpense = { ...expense, jml:"350000" };
wallets = replaceTransactionInWallets(wallets, expense, editedExpense);
assert.deepEqual(balances(wallets), { utama:840000, "2":800000 }, "Edit pengeluaran harus membalik nominal lama sebelum menerapkan nominal baru");

const editedTransfer = { ...transfer, jml:"100000", biaya:"5000", dompetId:2, dompetTo:"utama" };
wallets = replaceTransactionInWallets(wallets, transfer, editedTransfer);
assert.deepEqual(balances(wallets), { utama:1250000, "2":395000 }, "Edit arah transfer dan biaya harus menjaga keseimbangan kedua dompet");

wallets = applyTransactionToWallets(wallets, editedTransfer, -1);
assert.deepEqual(balances(wallets), { utama:1150000, "2":500000 }, "Menghapus transfer hasil edit harus mengembalikan saldo sebelum transfer");

assert.throws(
  () => replaceTransactionInWallets(wallets, editedExpense, { ...editedExpense, jml:"2000000" }),
  error => error.code === "insufficient_funds",
  "Edit yang melampaui saldo harus ditolak",
);
assert.deepEqual(balances(wallets), { utama:1150000, "2":500000 }, "Edit gagal tidak boleh memutasi saldo input");

assert.equal(assertDataVersion(4, 4), 4, "Versi cloud yang sama boleh disimpan");
assert.throws(
  () => assertDataVersion(5, 4),
  error => error.status === 409 && error.code === "DATA_CONFLICT" && error.currentVersion === 5,
  "Versi perangkat lama harus ditolak sebagai konflik",
);
assert.equal(assertDataVersion(5, 4, true), 5, "Resolusi konflik eksplisit boleh menimpa versi cloud");
assert.equal(isMutationReplay("save-123", "save-123"), true, "Retry mutasi yang sama harus idempotent");
assert.equal(isMutationReplay("save-123", "save-456"), false, "Mutasi baru tidak boleh dianggap replay");
assert.equal(isMutationReplay("", ""), false, "Mutation ID kosong tidak boleh melewati pemeriksaan versi");

assert.equal(inferIncomeCategory("Gaji kantor bulan Juli"), "Gaji", "Gaji harus dikenali otomatis");
assert.equal(inferIncomeCategory("Fee proyek website klien"), "Freelance", "Fee proyek harus dikenali sebagai freelance");
assert.equal(inferIncomeCategory("Bonus dan cashback"), "Bonus", "Bonus harus dikenali otomatis");
assert.equal(inferIncomeCategory("Hasil jualan toko"), "Bisnis", "Penjualan harus dikenali sebagai bisnis");
assert.equal(inferIncomeCategory("Dividen saham BRI"), "Investasi", "Dividen harus dikenali sebagai investasi");
assert.equal(inferIncomeCategory("Transfer masuk dari keluarga"), "Transfer Masuk", "Kiriman dana harus dikenali otomatis");
assert.equal(normalizeIncomeTransaction({tipe:"pemasukan",ket:"Fee proyek",katId:1}).katId, "Freelance", "Kategori numerik impor tidak boleh bocor ke laporan pemasukan");
assert.equal(normalizeIncomeTransaction({tipe:"pemasukan",ket:"Fee proyek",katId:1}).incomeCategoryAuto, true, "Pemasukan hasil impor harus tetap dapat dikategorikan ulang otomatis");
assert.equal(incomeCategoryLabel({tipe:"pemasukan",ket:"Fee proyek",katId:"Gaji"}), "Freelance", "Data lama dengan kategori default harus dianalisis ulang");
assert.equal(incomeCategoryLabel({tipe:"pemasukan",ket:"Fee proyek",katId:"Lainnya",customKat:"Royalti"}), "Royalti", "Kategori manual user harus tetap dipertahankan");

const transportBudget = { id:2, kat:"Transportasi", sub:[{ nama:"Bensin" }] };
const foodBudget = { id:1, kat:"Makan & Minum", sub:[] };
const fuelTransaction = { id:"fuel", tipe:"pengeluaran", tgl:"2026-09-25", jml:"42000", katId:"2", subKat:"Bensin" };
const SeptemberRealization = buildBudgetRealization([fuelTransaction],[foodBudget,transportBudget]);
assert.equal(SeptemberRealization.totalsByBudget["2"], 42000, "ID kategori string harus tetap masuk realisasi budget numerik");
assert.equal(SeptemberRealization.rowsByBudget["2"][0].id, "fuel", "Rincian realisasi harus memuat transaksi pembentuknya");
assert.equal(transactionMatchesBudgetPeriod(fuelTransaction,2026,8), true, "Tanggal transaksi September harus cocok dengan periode budget September");
assert.equal(transactionMatchesBudgetPeriod(fuelTransaction,2026,7), false, "Transaksi tidak boleh masuk ke periode bulan yang berbeda");
assert.equal(findTransactionBudget({...fuelTransaction,katId:"lama"},[foodBudget,transportBudget])?.id,2,"Subkategori unik harus memulihkan relasi kategori data lama");
assert.equal(buildBudgetRealization([{...fuelTransaction,katId:"",subKat:""}],[foodBudget,transportBudget]).unassigned.length,1,"Transaksi tanpa kategori harus ditandai agar tidak hilang diam-diam");
const outsideBudgetExpense=prepareExpenseTransactionCategory({...fuelTransaction,katId:"",customKat:"Donasi",subKat:"Bensin"},[foodBudget,transportBudget]);
assert.deepEqual(
  {katId:outsideBudgetExpense.katId,customKat:outsideBudgetExpense.customKat,subKat:outsideBudgetExpense.subKat,budgetExcluded:outsideBudgetExpense.budgetExcluded},
  {katId:"",customKat:"Donasi",subKat:"",budgetExcluded:true},
  "Pengeluaran di luar budget harus tetap memiliki label tanpa tersambung diam-diam ke budget",
);
assert.equal(findTransactionBudget({...outsideBudgetExpense,customKat:"Transportasi"},[foodBudget,transportBudget]),null,"Pilihan di luar budget harus tetap dikecualikan meski namanya sama dengan kategori budget");
assert.equal(buildBudgetRealization([outsideBudgetExpense],[foodBudget,transportBudget]).unassigned.length,1,"Pengeluaran di luar budget harus tampil sebagai transaksi yang belum dialokasikan");
const categorizedExpense=prepareExpenseTransactionCategory({...outsideBudgetExpense,katId:"2",customKat:"Donasi"},[foodBudget,transportBudget]);
assert.equal(categorizedExpense.katId,2,"Edit kategori harus dapat memasukkan transaksi kembali ke budget");
assert.equal(categorizedExpense.budgetExcluded,false,"Transaksi yang sudah dipilihkan kategori harus masuk realisasi");
assert.equal(categorizedExpense.customKat,"","Kategori bebas lama tidak boleh mengalahkan kategori budget baru");

const { lakukan } = await import("../src/baru/pembukuan.js"), { akun, KINI } = await import("./data-uji.mjs");
const jalan = (aksi, data = akun()) => lakukan(data, aksi, { kini: KINI, id: 9000000000001 });
const transferBaru=jalan({type:"tx",tx:{tipe:"tf",tgl:KINI,ket:"",jml:10000,dompet:1,ke:2,kat:1,sub:"Kopi",namaKat:"x"}}).state.txs[0];
assert.equal(transferBaru.katId+transferBaru.customKat+transferBaru.subKat,"","Transfer baru tidak boleh mewarisi kategori pengeluaran dari form sebelumnya");
const luarBudget=jalan({type:"tx",tx:{tipe:"out",tgl:KINI,ket:"Kado",jml:10000,dompet:1,kat:null}});
assert.equal(luarBudget.error,undefined,"Pengeluaran manual harus menyediakan pilihan di luar budget");
assert.equal(luarBudget.state.txs[0].budgetExcluded,true);
assert.ok(jalan({type:"nama",id:akun().txs[0].id,nama:"   "}).error,"Nama transaksi tidak boleh disimpan kosong");
const impor=akun();Object.assign(impor.txs[0],{importRef:"bca-1",displayName:"Nama lama"});
const diubah=jalan({type:"edit",id:impor.txs[0].id,tx:{tipe:"in",tgl:impor.txs[0].tgl,ket:"Nama baru",jml:Number(impor.txs[0].jml),dompet:1}},impor);
assert.equal(diubah.error,undefined,"Transaksi hasil import mutasi harus dapat diedit lengkap");
assert.equal(diubah.state.txs.find(x=>x.id===impor.txs[0].id).displayName,"","Edit lengkap tidak menyisakan nama tampilan lama");
assert.equal(diubah.state.txs.find(x=>x.id===impor.txs[0].id).ket,"Nama baru");

const {isOutstandingDebt,remainingDebtAmount,debtReminderKey,visibleAlerts}=await import("../src/financialNotifications.js");
assert.doesNotMatch(appSource,/u\.lunas/,"Daftar, ringkasan, kartu, dan ekspor harus memakai status berdasarkan sisa, bukan hanya flag lama");
const utangUji=akun().utang.find(u=>u.id===41),bayar=jalan({type:"tx",tx:{tipe:"kembali",utang:41,jml:10000,dompet:1,tgl:KINI}});
assert.equal(bayar.error,undefined);
const cicilanBaru=bayar.state.utang.find(u=>u.id===41).cicilan.at(-1),txBayar=bayar.state.txs[0];
assert.equal(cicilanBaru.txId,txBayar.id,"Cicilan baru harus menunjuk transaksi pembayaran");
assert.equal(txBayar.debtId,41,"Transaksi pembayaran harus menunjuk utang terkait");
assert.ok(jalan({type:"tx",tx:{tipe:"kembali",utang:41,jml:99000000,dompet:1,tgl:KINI}}).error,"Pembayaran tidak boleh melebihi sisa kewajiban");
assert.deepEqual(jalan({type:"hapus",id:txBayar.id},bayar.state).state.utang.find(u=>u.id===41).cicilan,utangUji.cicilan,"Hapus transaksi harus membatalkan cicilan di daftar utang");
assert.match(appSource,/catatCicilan\(utang.id,String\(jumlah\),"wallet",dompet.id\)/,"AI harus memakai jalur pembayaran terhubung yang sama");
const {recordInvestment}=await import("../src/investmentTransaction.js");
const paidDebt={id:1,jml:"217.500",tempo:"2026-10-01",cicilan:[{jml:"217.500"}]};
assert.equal(isOutstandingDebt({...paidDebt,cicilan:[],lunas:true}),false);
assert.equal(isOutstandingDebt({...paidDebt,cicilan:[],status:"lunas"}),false);
assert.equal(isOutstandingDebt(paidDebt),false,"Pembayaran penuh harus menghentikan pengingat meskipun flag lama belum diperbarui");
assert.equal(isOutstandingDebt({...paidDebt,status:" LUNAS ",cicilan:[]}),false,"Status lunas lama harus mengabaikan spasi dan kapitalisasi");
for(const tipe of ["utang","piutang","piutangBisnis"]){
  const legacy={id:`legacy-${tipe}`,tipe,jml:"50.000",lunas:false,cicilan:[{jml:"25.000"},{jml:"25000"}]};
  const before=JSON.stringify(legacy);
  assert.equal(remainingDebtAmount(legacy),0);
  assert.equal(isOutstandingDebt(legacy),false);
  assert.equal(JSON.stringify(legacy),before,"Membaca status tidak boleh menghapus cicilan atau mengubah flag lama");
}
const partialDebt={...paidDebt,cicilan:[{jml:"7.500"}]};
assert.equal(isOutstandingDebt(partialDebt),true);
assert.equal(remainingDebtAmount(partialDebt),210000);
const reminder={key:debtReminderKey(partialDebt),type:"warn",title:"Jatuh Tempo",body:"Sisa piutang"};
const dismissed=JSON.parse(JSON.stringify({[reminder.key]:true}));
assert.equal(visibleAlerts([reminder],dismissed,"2026-10-02").length,0,"Pengingat utang yang ditutup harus tetap tersembunyi setelah reload dan pergantian hari");
assert.equal(visibleAlerts([{...reminder,key:debtReminderKey({...partialDebt,tempo:"2026-10-05"})}],dismissed,"2026-10-02").length,1,"Perubahan jatuh tempo harus menghasilkan pengingat baru");
const investmentState={dompet:[{id:"bank",saldo:"1000000"}],asetTetap:[],txs:[],budgets:[{id:"emas",kat:"Emas",kelas:"Investasi"}]};
const investmentDraft={id:1,asetId:2,tipe:"investasi",jml:"217500",ket:"Emas digital",tgl:"2026-10-01",dompetId:"bank",katId:"emas",dompetTo:"stale"};
const invested=recordInvestment(investmentState,investmentDraft);
assert.equal(invested.dompet[0].saldo,"782500");
assert.equal(invested.asetTetap[0].nilai,"217500");
assert.equal(invested.txs[0].dompetTo,"");
assert.equal(buildBudgetRealization(invested.txs,invested.budgets,Number).totalsByBudget.emas,217500);
const toppedUp=recordInvestment(invested,{...investmentDraft,id:3,jml:"7500"});
assert.equal(toppedUp.asetTetap.length,1);
assert.equal(toppedUp.asetTetap[0].nilai,"225000");
assert.equal(toppedUp.dompet[0].saldo,"775000");
assert.throws(()=>recordInvestment(investmentState,{...investmentDraft,jml:"2000000"}),/insufficient_funds/);
assert.throws(()=>recordInvestment(investmentState,{...investmentDraft,katId:"deleted"}),/budget_not_found/);
assert.equal(investmentState.txs.length,0,"Validasi gagal tidak boleh mengubah data");
console.log("Financial user flow tests passed");
