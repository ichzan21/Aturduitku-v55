import assert from "node:assert/strict";
import { formatCompactRupiah, formatRupiah } from "../src/moneyFormat.js";

assert.equal(formatCompactRupiah(7500), "Rp 7,5rb", "Rp 7.500 tidak boleh dibulatkan menjadi 8rb");
assert.equal(formatCompactRupiah(10000), "Rp 10rb");
assert.equal(formatCompactRupiah(217500), "Rp 217,5rb", "Rp 217.500 tidak boleh dibulatkan menjadi 218rb");
assert.equal(formatCompactRupiah(2500000), "Rp 2,5jt");
assert.equal(formatCompactRupiah(-7500), "-Rp 7,5rb");
assert.equal(formatCompactRupiah(Number.NaN), "Rp 0");
assert.equal(formatRupiah(217500), "Rp 217.500", "Daftar transaksi wajib menampilkan nominal penuh");
assert.equal(formatRupiah(-217500), "-Rp 217.500");
assert.equal(formatRupiah(1730000-80000), "Rp 1.650.000", "Sisa amplop harus menampilkan seluruh nominal");

const { rp, singkat, pakaiUang } = await import("../src/baru/uang.js");
pakaiUang("IDR");
assert.match(rp(217500), /217\.500/, "Daftar transaksi di tampilan baru wajib menampilkan nominal penuh");
assert.match(singkat(7500), /7,5/, "Rp 7.500 tidak boleh dibulatkan menjadi 8 rb");
assert.match(singkat(217500), /217,5/, "Rp 217.500 tidak boleh dibulatkan menjadi 218 rb");

console.log("Money format tests passed");
