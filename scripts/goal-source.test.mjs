import assert from "node:assert/strict";
import fs from "node:fs";
import { findGoalSourceWallet, goalSourceLabel, normalizeGoalSourceId } from "../src/goalSource.js";
import { buildGoalHistoryTimeline, goalHistoryDelta } from "../src/goalHistory.js";

const wallets = [
  { id: 1, nama: "BCA" },
  { id: "bni", nama: "BNI" },
];

assert.equal(normalizeGoalSourceId(undefined), "", "goal lama tanpa sumber harus tetap valid");
assert.equal(normalizeGoalSourceId(1), 1);
assert.equal(findGoalSourceWallet(wallets, "1")?.nama, "BCA", "ID select harus cocok dengan ID numerik lama");
assert.equal(findGoalSourceWallet(wallets, "bni")?.nama, "BNI");
assert.equal(findGoalSourceWallet(wallets, "missing"), null, "dompet yang hilang harus memakai fallback");
assert.equal(goalSourceLabel(wallets, "missing"), "Belum ditentukan");

assert.equal(goalHistoryDelta({ jml:"250000" }), 250000, "Setoran Goal harus menambah saldo");
assert.equal(goalHistoryDelta({ jml:"250000", tipe:"penggunaan" }), -250000, "Penggunaan Goal harus mengurangi saldo");
assert.equal(goalHistoryDelta({ jml:"-100000", tipe:"piutang_keluar" }), -100000, "Dana Goal yang dipinjamkan harus mengurangi saldo");
const goalTimeline = buildGoalHistoryTimeline({
  kumpul:"350000",
  history:[
    { tgl:"2026-08-20", jml:"500000" },
    { tgl:"2026-08-21", jml:"250000", tipe:"penggunaan" },
    { tgl:"2026-08-22", jml:"100000", tipe:"pengembalian_piutang" },
  ],
});
assert.deepEqual(goalTimeline.map(entry => entry.balanceAfter), [350000, 250000, 500000], "Saldo setelah aktivitas Goal harus konsisten");

const { lakukan } = await import("../src/baru/pembukuan.js"), { akun, KINI } = await import("./data-uji.mjs");
const jalan = (aksi, data = akun()) => lakukan(data, aksi, { kini: KINI, id: 9000000000001 });
const pakai=jalan({type:"tx",tx:{tipe:"pakai",goal:11,jml:50000,ket:"Tiket",tgl:KINI}});
assert.equal(pakai.error,undefined,"Goal harus menyediakan alur penggunaan dana");
assert.equal(String(pakai.state.txs[0].goalSpendId),"11","Transaksi penggunaan harus tertaut ke Goal");
assert.deepEqual(pakai.state.dompet,akun().dompet,"Dompet tidak dipotong lagi saat dana Goal dipakai");
assert.deepEqual(pakai.state.budgets,akun().budgets,"Budget tidak terpengaruh pemakaian dana Goal");
const kembali=jalan({type:"tx",tx:{tipe:"kembali",utang:42,goal:12,jml:150000,tgl:KINI}});
assert.equal(kembali.error,undefined);
assert.ok(kembali.state.goals.find(g=>g.id===12).history.some(r=>r.tipe==="pengembalian_piutang"),"Pengembalian piutang ke Goal harus punya tipe histori khusus");

console.log("Goal source wallet tests passed.");
