// Alur lengkap di browser dengan login dan server tiruan: apa yang ditekan pengguna, dan apa yang tersimpan di server.
// Jalankan: node scripts/e2e-tampilan.mjs [bagian nama tes]
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mulai } from './helpers/server-tiruan.mjs'
import { akun } from './data-uji.mjs'
import { pairImportedInternalTransfers } from '../src/financeLedger.js'

const m = await mulai(), T = [], uji = (nama, opsi, f) => T.push({ nama, opsi, f })
const N = v => Number(v), saldo = (d, id) => N(d.dompet.find(x => String(x.id) === String(id)).saldo), baruTx = d => [...d.txs].sort((a, b) => b.id - a.id)[0]
const alat = x => {
  const { p } = x, L = () => p.locator('dialog[open]').last()
  return { ...x, L, tekan: (n, di = p.locator('body')) => di.getByRole('button', { name: n, exact: typeof n === 'string' }).filter({ visible: true }).first().click(), pilih: (n, di = L()) => di.getByRole('radio', { name: n, exact: true }).click(),
    nominal: async (v, label = 'Nominal') => { const i = L().getByLabel(label, { exact: true }).first(); await i.fill(String(v)) }, tuts: async v => { for (const c of String(v)) await L().getByRole('button', { name: c, exact: true }).first().click() },
    simpan: (n = 'Simpan') => L().getByRole('button', { name: n, exact: true }).click(), ada: t => p.getByText(t).filter({ visible: true }).first().waitFor({ timeout: 6000 }), tanpaLembar: () => p.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 5000 }) }
}

uji('masuk: kata sandi salah, lalu benar', { masuk: false, data: akun() }, async ({ p, ke, ada, tekan }) => {
  await ke('login'); await p.getByLabel('Email').fill('uji@example.invalid'); await p.getByLabel('Kata sandi', { exact: true }).fill('salah'); await p.locator('form button.utama').click(); await ada('Email atau kata sandi belum cocok.')
  await p.getByLabel('Kata sandi', { exact: true }).fill('benar-1234'); await p.locator('form button.utama').click(); await ada('Hari ini aman belanja')
})
uji('lupa kata sandi mengirim tautan', { masuk: false }, async ({ p, ke, ada, tekan }) => {
  await ke('login'); await tekan('Lupa kata sandi?'); await p.getByLabel('Email').fill('uji@example.invalid'); await tekan('Kirim tautan'); await ada('Periksa emailmu'); assert.deepEqual(await p.evaluate(() => window.__surat), ['reset:uji@example.invalid'])
})
uji('akun baru menunggu, lalu terbuka sendiri setelah disetujui', { status: 'pending_review', data: null }, async ({ p, ke, ada, akun, tekan }) => {
  await ke(''); await ada('Tinggal menunggu admin'); akun.status = 'approved'; await tekan('Periksa lagi'); await ada('Kenalan dulu, yuk')
})
uji('penyiapan awal tersimpan ke akun', { data: null }, async ({ p, ke, ada, tekan, tersimpan }) => {
  await ke(''); await p.getByLabel('Nama panggilanmu').fill('Dewi'); await tekan('Lanjut'); await p.getByLabel('Saldo BCA').fill('1500000'); await tekan('Lanjut'); await ada('Kapan kamu gajian?'); await tekan('Tanggal 25'); await tekan('Lanjut'); await p.getByLabel('Makan & Minum').fill('900000'); await tekan('Buka AturDuitku')
  const d = await tersimpan(1); assert.equal(d.name, 'Dewi'); assert.equal(saldo(d, 1), 1500000); assert.equal(N(d.budgets.find(b => b.kat === 'Makan & Minum').alokasi), 900000); assert.equal(d.budgetStartDay, 25); await ada('Selamat pagi, Dewi'); await ada('2 dari 5 langkah beres')
})
const barunya = () => ({ ...kosong(), name: 'Dewi', budgets: akun().budgets.map(b => ({ ...b, alokasi: '0', sub: [] })), panduan: { mulai: true, lewat: [] } })
uji('panduan akun baru: dicentang sendiri, dilewati, ditutup, lalu dibuka lagi', { data: null }, async t => {
  const { p } = t, kini = () => p.locator('.panduan li.kini'); Object.assign(t.akun, { data: barunya(), onboarded: true, version: 3 }); await t.ke('home'); await t.ada('0 dari 5 langkah beres')
  await t.tekan('Isi saldo', kini()); await t.nominal(500000, 'Saldo sebenarnya'); await t.simpan('Sesuaikan saldo'); await t.ada('1 dari 5 langkah beres'); await t.tekan('Lewati', kini()); await t.ada('2 dari 5 langkah beres')
  await t.tekan('Catat belanja', kini()); await t.tuts('25000'); await t.simpan(); await t.ada('3 dari 5 langkah beres')
  await p.waitForTimeout(2500); assert.deepEqual(t.akun.data.panduan.lewat, ['budget']); await t.ke('home'); await t.ada('3 dari 5 langkah beres')
  await t.tekan('Tutup panduan'); await p.locator('.panduan').waitFor({ state: 'detached' }); await t.ke('setting'); await t.tekan('Buka panduan'); await p.locator('.panduan').waitFor()
})
uji('panduan tidak muncul untuk akun lama', { data: akun() }, async t => { await t.ke('home'); await t.ada('Hari ini aman belanja'); assert.equal(await t.p.locator('.panduan').count(), 0) })
uji('server gagal: tidak ada yang tertimpa', { data: akun(), gagalMuat: true }, async ({ p, ke, ada, akun: a, tekan }) => {
  await ke(''); await ada('Server belum bisa memeriksa akunmu'); assert.equal(a.simpan, 0); a.gagalMuat = false; await tekan('Periksa lagi'); await ada('Hari ini aman belanja'); assert.equal(a.data.txs.length, 17)
})
uji('membuka semua halaman tidak mengubah data akun', { data: akun() }, async ({ p, ke, akun: a }) => {
  const awal = structuredClone(a.data); await ke('home'); for (const h of 'dompet transaksi budget amplop goals habit aset utang laporan setting home'.split(' ')) { await p.evaluate(h => { location.hash = h }, h); await p.waitForTimeout(250) }
  await p.waitForTimeout(2200); for (const k of Object.keys(awal)) assert.deepEqual(a.data[k], awal[k], k)
})
uji('transfer dengan biaya memotong dompet asal', { data: akun() }, async t => {
  await t.ke('dompet'); await t.tekan('Transfer'); await t.tuts('50000'); await t.tekan('Ada biaya transfer?', t.L()); await t.L().getByLabel('Biaya transfer', { exact: true }).last().fill('2500'); await t.simpan()
  const d = await t.tersimpan(1), x = baruTx(d); assert.equal(x.tipe, 'transfer'); assert.equal(N(x.biaya), 2500); assert.equal(saldo(d, 1), 5000000 - 52500); assert.equal(saldo(d, 2), 350000)
})
uji('pemasukan dengan kategori sendiri, lalu diurungkan', { data: akun() }, async t => {
  await t.ke('dompet'); await t.tekan('Masuk'); await t.tuts('70000'); await t.L().getByLabel('Catatan').fill('Kado ulang tahun'); await t.L().getByRole('button', { name: 'Lainnya', exact: true }).click(); await t.L().getByLabel('Nama kategori').fill('Hadiah'); await t.simpan()
  const d = await t.tersimpan(1), x = baruTx(d); assert.equal(x.tipe, 'pemasukan'); assert.equal(x.customKat, 'Hadiah'); assert.equal(saldo(d, 1), 5070000)
  await t.tekan('Urungkan'); const e = await t.tersimpan(2); assert.equal(e.txs.length, 17); assert.equal(saldo(e, 1), 5000000)
})
uji('catat cepat dari Home', { data: akun(), lebar: 390, hp: true }, async t => {
  await t.ke('home'); await t.p.locator('main form input').first().fill('kopi 25rb gopay'); await t.tekan('Simpan')
  const d = await t.tersimpan(1), x = baruTx(d); assert.equal(N(x.jml), 25000); assert.equal(String(x.dompetId), '2'); assert.equal(String(x.katId), '1'); assert.equal(saldo(d, 2), 275000)
})
uji('budget bulan depan tidak mengubah bulan ini', { data: akun() }, async t => {
  await t.ke('budget'); await t.tekan('Periode berikutnya'); await t.ada('Januari 2027'); await t.tekan('Kategori'); await t.L().getByLabel('Nama').first().fill('Mudik'); await t.nominal(600000, 'Alokasi per bulan'); await t.simpan()
  const d = await t.tersimpan(1); assert.ok(!d.budgets.some(b => b.kat === 'Mudik')); assert.ok(d.budgetPeriods['2027-01'].some(b => b.kat === 'Mudik'))
})
uji('transfer antar dompet sendiri bisa ditolak', { data: akun() }, async t => {
  await t.ke('transaksi'); await t.tekan('Bukan'); const d = await t.tersimpan(1), a = d.txs.find(x => x.id === 114), b = d.txs.find(x => x.id === 115); assert.equal(a.tipe, 'pengeluaran'); assert.equal(b.tipe, 'pemasukan'); assert.equal(saldo(d, 1), 5000000)
})
uji('piutang bisnis dari dana goal', { data: akun() }, async t => {
  await t.ke('utang'); await t.tekan('Catat utang'); await t.pilih('Piutang bisnis'); await t.L().getByLabel('Dipinjam oleh').fill('Warung'); await t.nominal(100000, 'Jumlah'); await t.L().getByRole('button', { name: /Liburan/ }).click(); await t.simpan()
  const d = await t.tersimpan(1), u = d.utang.find(x => x.nama === 'Warung'); assert.equal(u.tipe, 'piutangBisnis'); assert.equal(u.sourceType, 'goal'); assert.equal(N(d.goals.find(g => g.id === 11).kumpul), 250000); assert.equal(saldo(d, 1), 5000000)
})
uji('piutang diterima ke goal', { data: akun() }, async t => {
  await t.ke('utang'); await t.p.getByRole('article').filter({ hasText: 'Rani' }).getByRole('button', { name: 'Terima' }).click(); await t.L().getByRole('button', { name: 'Bebas', exact: true }).click(); await t.simpan()
  const d = await t.tersimpan(1); assert.equal(N(d.goals.find(g => g.id === 12).kumpul), 150000); assert.equal(saldo(d, 1), 5000000); assert.equal(d.utang.find(x => x.id === 42).lunas, true)
})
uji('bayar tagihan bulanan dari Utang', { data: akun() }, async t => {
  await t.ke('utang'); await t.p.locator('li').filter({ hasText: 'Listrik' }).getByRole('button', { name: 'Bayar' }).click(); await t.simpan(); const d = await t.tersimpan(1); assert.equal(saldo(d, 1), 4800000); await t.ada('Sudah dibayar bulan ini')
})
uji('cocokkan saldo pada tanggal lampau', { data: akun() }, async t => {
  await t.ke('dompet'); await t.p.locator('.lantai').getByRole('button', { name: 'Cocokkan', exact: true }).first().click(); await t.nominal(5010000, 'Saldo sebenarnya'); await t.simpan('Sesuaikan saldo')
  const d = await t.tersimpan(1), x = baruTx(d); assert.equal(x.tipe, 'penyesuaian'); assert.equal(saldo(d, 1), 5010000)
})
uji('amplop: buat, pakai, lalu tutup', { data: akun() }, async t => {
  await t.ke('amplop'); await t.tekan('Buat amplop'); await t.L().getByLabel('Nama').first().fill('Jajan'); await t.nominal(100000, 'Isi pertama'); await t.simpan(); let d = await t.tersimpan(1); assert.equal(saldo(d, 1), 4900000)
  await t.p.getByRole('article').filter({ hasText: 'Jajan' }).getByRole('button', { name: /Hapus|Tutup/ }).click(); await t.simpan('Tutup amplop'); d = await t.tersimpan(2); assert.equal(saldo(d, 1), 5000000); assert.ok(!d.amplop.some(a => a.nama === 'Jajan'))
})
uji('kebiasaan dicentang dan tersimpan', { data: (() => { const a = akun(); a.habits[0].doneDates = ['2026-12-26']; return a })() }, async t => {
  await t.ke('habit'); await t.p.locator('.panggung').getByRole('button', { name: /Catat/ }).click(); const d = await t.tersimpan(1); assert.ok(d.habits[0].doneDates.includes('2026-12-27'))
})
uji('bentrok dua perangkat: pakai yang di akun', { data: akun() }, async t => {
  await t.ke('dompet'); const lain = structuredClone(t.akun.data); lain.name = 'Dari HP'; lain.txs = [...lain.txs, { ...lain.txs[0], id: 900 }, { ...lain.txs[0], id: 901 }]; Object.assign(t.akun, { data: lain, version: 9 })
  await t.tekan('Masuk'); await t.tuts('1000'); await t.simpan(); await t.ada('Ada dua versi catatanmu'); assert.equal(t.akun.data.name, 'Dari HP'); await t.tekan('Pakai yang di akun'); await t.tanpaLembar(); await t.p.waitForTimeout(2200); assert.equal(t.akun.data.txs.length, 19); assert.equal(t.akun.data.name, 'Dari HP')
})
uji('bentrok dua perangkat: pakai yang di perangkat ini', { data: akun(), lebar: 390, hp: true }, async t => {
  await t.ke('home'); Object.assign(t.akun, { version: 9 }); await t.tekan('Masuk', t.p.locator('main')); await t.tuts('1000'); await t.simpan(); await t.ada('Ada dua versi catatanmu'); await t.tekan('Pakai yang di perangkat ini'); const d = await t.tersimpan(1); assert.equal(d.txs.length, 18); await t.tanpaLembar()
})
uji('gagal menyimpan terlihat, lalu bisa dicoba lagi', { data: akun() }, async t => {
  await t.ke('dompet'); t.akun.gagalSimpan = true; await t.tekan('Masuk'); await t.tuts('1000'); await t.simpan(); await t.ada('Belum tersimpan ke akun'); t.akun.gagalSimpan = false; await t.tekan('Coba lagi'); const d = await t.tersimpan(1); assert.equal(d.txs.length, 18); await t.ada('Tersimpan di akun')
})
uji('hapus semua catatan perlu ketikan RESET', { data: akun() }, async t => {
  await t.ke('setting'); await t.tekan('Hapus semua catatan'); const b = t.L().getByRole('button', { name: 'Hapus semua catatan' }); assert.ok(await b.isDisabled()); await t.L().getByLabel('Ketik RESET untuk melanjutkan').fill('RESET'); await b.click(); const d = await t.tersimpan(1); assert.equal(d.txs.length, 0); await t.p.getByTestId('account-reset-success').waitFor()
})
uji('unduh cadangan, lalu pulihkan', { data: akun() }, async t => {
  await t.ke('setting'); const [u] = await Promise.all([t.p.waitForEvent('download'), t.tekan('Unduh cadangan')]), isi = JSON.parse(await readFile(await u.path(), 'utf8')); assert.equal((isi.data || isi).txs.length, 17)
  const f = join(await mkdtemp(join(tmpdir(), 'cad-')), 'cadangan.json'), b = structuredClone(isi); (b.data || b).name = 'Dari cadangan'; await writeFile(f, JSON.stringify(b)); await t.p.locator('input[type=file]').first().setInputFiles(f); await t.tekan('Pulihkan', t.L()); const d = await t.tersimpan(1); assert.equal(d.name, 'Dari cadangan'); assert.equal(d.txs.length, 17)
})
uji('ganti bahasa dan mata uang tampilan', { data: akun() }, async t => {
  await t.ke('setting'); assert.equal(await t.p.locator('a[href*="wa.me"][target]').count(), 0, 'WhatsApp tidak boleh membuka tab baru'); await t.p.getByRole('radio', { name: 'English' }).click(); await t.ada('Settings'); assert.equal(await t.p.getByRole('button', { name: 'Sign out', exact: true }).count(), 1); await t.p.evaluate(() => { location.hash = 'home' }); await t.ada('Good morning, Uji')
})
uji('Oyen memakai AI server dan bisa mencatat', { data: akun(), ai: () => 'Uangmu aman bulan ini.' }, async t => {
  await t.ke('home'); await t.p.getByRole('button', { name: /Dokter Keuangan|Tanya Oyen/ }).filter({ visible: true }).first().click(); const i = t.L().getByRole('textbox'); await i.fill('menurutmu bagaimana kondisiku secara umum?'); await i.press('Enter'); await t.ada('Uangmu aman bulan ini.'); assert.ok(t.akun.permintaan.some(r => r.jalur === '/api/ai/cloudflare'))
})
uji('Oyen: pertanyaan dari catatan dan tombol ke halaman yang dibahas', { data: akun(), lebar: 390, hp: true, ai: () => 'Budget Investasi tinggal sedikit. Atur lagi **budget** itu.' }, async t => {
  await t.ke('home'); await t.p.getByRole('button', { name: 'Tanya Oyen', exact: true }).first().click(); await t.tekan('Kenapa budget Investasi cepat habis?', t.L()); await t.ada('tinggal sedikit'); await t.tekan('Buka Budget', t.L()); await t.tanpaLembar(); assert.equal(await t.p.evaluate(() => location.hash), '#budget')
})
uji('boleh beli: jawabannya berubah, lalu jadi goal', { data: akun(), lebar: 390, hp: true }, async t => {
  await t.ke('home'); await t.tekan('Mau beli sesuatu? Cek dulu'); await t.nominal(100000, 'Harganya'); await t.ada('Boleh, masih aman'); await t.nominal(3000000, 'Harganya'); await t.ada('Saldonya cukup, budgetnya tidak'); await t.nominal(9000000, 'Harganya'); await t.ada('Belum bisa')
  await t.nominal(3000000, 'Harganya'); await t.tekan('Jadikan goal', t.L()); await t.L().locator('#f-nama').fill('Sepeda'); await t.simpan(); const d = await t.tersimpan(1), g = d.goals.find(g => g.nama === 'Sepeda'); assert.equal(N(g.target), 3000000)
})
uji('PDF bulanan terunduh', { data: akun() }, async t => { await t.ke('laporan'); const [u] = await Promise.all([t.p.waitForEvent('download'), t.tekan('Unduh PDF')]); assert.equal((await readFile(await u.path())).subarray(0, 5).toString(), '%PDF-') })

const kosong = () => ({ name: '', dompet: ['BCA', 'GoPay', 'Tunai'].map((nama, i) => ({ id: i + 1, nama, tipe: ['Bank', 'E-Wallet', 'Tunai'][i], saldo: '0' })), txs: [], budgets: [], utang: [], goals: [], asetTetap: [], recurring: [], amplop: [], habits: [] })
uji('catatan lama belum ada di akun: pulihkan dari berkas cadangan', { data: kosong(), onboarded: false }, async t => {
  await t.ke(''); await t.ada('Catatan lamamu belum ada di akun ini'); if (process.env.GAMBAR) await t.p.screenshot({ path: join(process.env.GAMBAR, 'pulih.png') })
  const f = join(await mkdtemp(join(tmpdir(), 'cad-')), 'cadangan.json'); await writeFile(f, JSON.stringify(akun())); await t.p.locator('input[type=file]').first().setInputFiles(f); await t.ada('17 transaksi dan 3 dompet'); assert.equal(t.akun.simpan, 0); await t.tekan('Pulihkan ke akun ini'); const d = await t.tersimpan(1); assert.equal(d.txs.length, 17); await t.ada('Hari ini aman belanja')
})
uji('data yang tidak dikenal tampilan tetap utuh setelah menyimpan', { data: { ...akun(), kolomMasaDepan: { a: [1, 2] }, txs: akun().txs.map((x, i) => i ? x : { ...x, catatanLama: 'jangan hilang' }) } }, async t => {
  const awal = structuredClone(t.akun.data); await t.ke('dompet'); await t.tekan('Masuk'); await t.tuts('1000'); await t.simpan(); const d = await t.tersimpan(1)
  for (const k of Object.keys(awal)) if (!['txs', 'dompet'].includes(k)) assert.deepEqual(d[k], awal[k], k)
  for (const { internalTransferPairId, internalTransferMatchedAt, ...x } of awal.txs) assert.deepEqual({ ...d.txs.find(y => y.id === x.id), ...x }, d.txs.find(y => y.id === x.id)); for (const x of awal.dompet) { const y = d.dompet.find(y => y.id === x.id); assert.deepEqual({ ...y, saldo: 0 }, { ...x, saldo: 0 }) }
})

uji('sapaan tanpa nama tidak menggantung', { data: akun({ name: '' }) }, async t => { await t.ke('home'); assert.equal(await t.p.locator('.salam').innerText(), 'Selamat pagi') })

const baru = () => akun({ txs: [], budgets: akun().budgets.map(b => ({ ...b, alokasi: '0', sub: [] })), utang: [], goals: [], amplop: [], budgetPeriods: undefined })
uji('pengguna baru tanpa budget: tidak divonis lewat jatah atau diberi skor', { data: baru(), lebar: 390, hp: true }, async t => {
  await t.ke('home'); await t.ada('Belanja hari ini'); await t.ada('Skormu muncul setelah ada catatan bulan ini.'); await t.p.locator('main form input').first().fill('uji simpan 1000 bca'); await t.tekan('Simpan')
  const d = await t.tersimpan(1), x = baruTx(d); assert.equal(N(x.jml), 1000); assert.equal(x.customKat, 'Uji simpan'); assert.equal(await t.p.getByText('Hari ini lewat jatah').count(), 0); assert.match(await t.p.locator('main h1').innerText(), /Belanja hari ini\s*Rp\s*1\.000/)
})

const orang = [['a', 'Rina', 'pending_review'], ['b', 'Bayu', 'approved'], ['c', 'Citra', 'rejected']].map(([k, n, s]) => ({ uid: k.repeat(24), displayName: n, email: n.toLowerCase() + '@example.invalid', approvalStatus: s, role: 'user', createdAt: '2026-12-20T03:00:00Z', lastLoginAt: '2026-12-26T03:00:00Z', authProvider: 'password', buyerEmail: '', orderId: 'ORD-' + k }))
const kirim = [], admin = (j, { cara, jalur, cari, isi }) => {
  if (cara === 'POST') kirim.push({ jalur, ...isi })
  if (jalur.endsWith('/monitoring')) return cara === 'POST' ? j({ ok: true }) : j({ ok: true, services: { ai: true, telegram: true, firebase: true, backup: true }, serviceDetails: { latestBackupAt: '2026-12-27T01:00:00Z' }, summary: { last24Hours: 1, performance1Hour: 0, unresolved: 1 }, recent: [{ id: 'i1', category: 'incident', type: 'api_server_error', message: 'Contoh galat', createdAt: '2026-12-27T01:00:00Z', route: '/api/x', resolved: false }] })
  if (cari.get('inspectUid')) return j({ ok: true, inspection: { uid: cari.get('inspectUid'), cloud: { dataPresent: true, dataShapeValid: true, transactionCount: 12, walletCount: 3, onboarded: true, updatedAt: '2026-12-26T03:00:00Z', version: 4 }, backups: [{ backupAt: '2026-12-25T03:00:00Z', transactionCount: 11, walletCount: 3 }] } })
  if (cara === 'POST') { if (isi.approvalStatus) orang.find(o => o.uid === isi.uid).approvalStatus = isi.approvalStatus; return j({ ok: true, user: orang.find(o => o.uid === isi.uid) }) }
  const st = cari.get('status'), a = orang.filter(o => !st || st === 'all' || o.approvalStatus === st), h = s => orang.filter(o => o.approvalStatus === s).length
  return j({ ok: true, users: a, stats: { total: 3, pending_review: h('pending_review'), approved: h('approved'), rejected: h('rejected') }, pagination: { hasMore: false, nextCursor: null, pageSize: 8 } })
}
uji('admin: aktifkan, periksa data, ganti kata sandi, pantau error', { data: akun(), role: 'admin', admin }, async t => {
  await t.ke('admin'); await t.ada('1 akun menunggu'); await t.p.locator('article').filter({ hasText: 'Rina' }).getByRole('button', { name: 'Aktifkan' }).click(); await t.ada('Semua akun sudah ditangani'); assert.equal(kirim.find(k => k.approvalStatus).approvalStatus, 'approved')
  const b = t.p.locator('article').filter({ hasText: 'Bayu' }); await b.getByRole('button', { name: /Detail/ }).click(); await b.getByRole('button', { name: 'Periksa data akun' }).click(); await t.p.getByTestId('admin-data-inspection').getByText('12').first().waitFor()
  if (process.env.FOTO) await t.p.screenshot({ path: process.env.FOTO, fullPage: true })
  await b.getByRole('button', { name: 'Ganti kata sandi' }).click(); await t.L().getByLabel('Kata sandi baru').fill('SandiUji-12345'); await t.L().getByLabel('Ulangi kata sandi').fill('SandiUji-12345'); await t.simpan('Ganti kata sandi'); await t.tanpaLembar(); assert.ok(kirim.some(k => k.action === 'set_password' && k.newPassword === 'SandiUji-12345'))
  await t.tekan('Tandai selesai'); await t.p.waitForTimeout(400); assert.ok(kirim.some(k => k.action === 'resolve_incident'))
})
uji('halaman admin tertutup untuk akun biasa', { data: akun() }, async t => { await t.ke('admin'); await t.ada('Akun yang sedang dipakai bukan akun admin.') })

for (const lebar of [390, 1280]) {
  const hp = lebar === 390
  uji('tutup buku Desember dari Januari ' + lebar, { data: akun({ tutup: [{ ym: '2027-01', masuk: 55000, keluar: 5000 }] }), lebar, hp, kini: '2027-01-05T09:00:00+08:00' }, async t => {
    await t.ke('setting')
    const y = t.p.getByLabel('Tahun tutup buku'), m = t.p.getByLabel('Bulan tutup buku')
    await y.waitFor()
    assert.equal(await m.locator('option').count(), 1)
    await y.selectOption('2026')
    await m.selectOption('12')
    const btn = 'Tutup buku Desember 2026'
    await t.tekan(btn)
    await t.simpan('Batal')
    await t.tanpaLembar()
    await t.p.waitForTimeout(2100)
    const n = t.akun.simpan
    const before = structuredClone(t.akun.data)
    assert.equal(before.tutup.length, 1)
    await t.tekan(btn)
    await t.simpan()
    const data = await t.tersimpan(n + 1)
    assert.deepEqual(data.dompet, before.dompet)
    const ledger = d => d.txs.map(({ id, tipe, tgl, jml, dompetId, dompetTo, ket, biaya }) => ({ id, tipe, tgl, jml, dompetId, dompetTo, ket, biaya }))
    assert.deepEqual(ledger(data), ledger(before))
    assert.deepEqual(data.tutup.map(t => t.ym), ['2027-01', '2026-12'])
    assert.ok(data.tutup[1].masuk > 0 && data.tutup[1].keluar > 0)
    assert.equal(Number(data.prevPemasukan), 55000)
    await t.ke('setting')
    await t.tekan('Desember 2026')
    await t.ada('Perbarui catatan Desember 2026')
    await t.tekan('Perbarui catatan Desember 2026')
    await t.simpan()
    await t.tanpaLembar()
    await t.p.waitForTimeout(2000)
    assert.deepEqual(t.akun.data.tutup, data.tutup)
    assert.deepEqual(t.akun.data.dompet, data.dompet)
    assert.deepEqual(ledger(t.akun.data), ledger(data))
  })
  uji('keluhan: mulai lagi dan tombol aman dari notch ' + lebar, { data: akun({ txs: [], dompet: [], amplop: [], utang: [], goals: [] }), lebar, hp }, async t => {
    await t.ke('home')
    const p = t.p
    await p.addStyleTag({ content: ':root{--aman-atas:59px}' })
    const atas = p.locator('.atas button:visible')
    await atas.first().waitFor()
    assert.ok(await atas.evaluateAll(nodes => nodes.every(el => {
      const r = el.getBoundingClientRect()
      return r.top >= 59 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })))
    await t.tekan('Tambah dompet', p.locator('.mulai-catat'))
    await t.L().locator('#d-nama').fill('Dompet baru')
    await t.nominal(90000, 'Saldo sekarang')
    await t.simpan('Simpan dompet')
    assert.equal((await t.tersimpan(1)).dompet.length, 1)
    await t.tekan('Tambah transaksi', p.locator('.mulai-catat'))
    await t.tuts('20000')
    await t.simpan()
    const data = await t.tersimpan(2)
    assert.equal(data.txs.length, 1)
    assert.equal(Number(data.dompet[0].saldo), 70000)
    await t.ke('transaksi')
    await t.tekan('Tambah transaksi', p.locator('.kepala'))
    await t.L().waitFor()
  })
  uji('keluhan: alokasi hanya berubah setelah disimpan ' + lebar, { data: akun(), lebar, hp }, async t => {
    await t.ke('budget')
    const row = t.p.locator('.jatah').filter({ hasText: 'Transportasi' }).first()
    const bar = row.locator('.geser')
    await bar[hp ? 'tap' : 'click']({ position: { x: 32, y: 20 } })
    await t.p.waitForTimeout(1900)
    assert.equal(t.akun.simpan, 0)
    assert.equal(await row.getByRole('slider').count(), 0)
    const ubah = () => t.tekan('Ubah alokasi Transportasi', row)
    await ubah()
    const slider = row.getByRole('slider')
    await slider.press('Home')
    await slider.blur()
    await t.tekan('Batal', row)
    await ubah()
    assert.equal(await slider.inputValue(), '500000')
    await slider.press('ArrowLeft')
    const nilai = Number(await slider.inputValue())
    assert.ok(nilai < 500000)
    await t.tekan('Simpan', row)
    const data = await t.tersimpan(1)
    assert.equal(Number(data.budgets.find(b => b.id === 2).alokasi), nilai)
    // The loader backfills dates and pairs imports. Only the pairing timestamp varies.
    const expected = pairImportedInternalTransfers(akun().txs.map(tx => ({
      ...tx, bulan: new Date(tx.tgl).toLocaleString('id-ID', { month: 'long', timeZone: 'UTC' }), tahun: tx.tgl.slice(0, 4),
    })), akun().dompet).transactions
    const records = txs => txs.map(({ internalTransferMatchedAt, ...tx }) => tx)
    assert.deepEqual(records(data.txs), records(expected))
    await t.tekan('Ubah alokasi Tagihan & Utilitas')
    const sub = t.p.getByRole('slider', { name: 'Alokasi Tagihan & Utilitas' })
    await sub.press('Home')
    await t.tekan('Simpan', t.p.locator('.aksi-alokasi'))
    const tagihan = (await t.tersimpan(2)).budgets.find(b => b.id === 3)
    assert.deepEqual(t.akun.data.txs, data.txs)
    assert.equal(Number(tagihan.alokasi), 0)
    assert.deepEqual(tagihan.sub, akun().budgets.find(b => b.id === 3).sub)
    await t.tekan('Periode sebelumnya')
    assert.equal(await t.p.locator('.atur-alokasi').count(), 0)
  })
  uji('keluhan: ringkasan seluruh amplop ' + lebar, { data: akun({ amplop: [...akun().amplop, { ...akun().amplop[0], id: 32, nama: 'Jajan', alokasi: '25123', terpakai: '5000' }] }), lebar, hp }, async t => {
    await t.ke('amplop')
    const ringkasan = t.p.locator('.total-amplop')
    await ringkasan.waitFor()
    const angka = () => ringkasan.locator('dd').evaluateAll(a => a.map(i => i.textContent.replace(/\D/g, '')))
    assert.deepEqual(await angka(), ['315123', '45000', '270123'])
    await t.tekan('Sembunyikan nominal')
    assert.deepEqual(await angka(), ['', '', ''])
  })
}

const saring = process.argv[2], antre = T.filter(t => !saring || t.nama.includes(saring)); let gagal = 0; const n = antre.length
await Promise.all(Array.from({ length: 4 }, async () => { while (antre.length) { const t = antre.shift(), x = await m.buka(t.opsi)
  x.p.setDefaultTimeout(6000)
  try { await t.f(alat(x)); assert.deepEqual(x.galat, [], 'ada error di konsol'); assert.deepEqual(x.luar, [], 'ada permintaan ke luar'); console.log('LOLOS', t.nama) } catch (e) { gagal++; console.log('GAGAL', t.nama, '\n   ', String(e.message).slice(0, 420).replace(/\n/g, '\n    '), x.galat.slice(0, 2).join('\n')); if (process.env.GAMBAR) await x.p.screenshot({ path: join(process.env.GAMBAR, t.nama.replace(/[^\w ]/g, '') + '.png') }).catch(() => {}) }
  await x.tutup() } }))
await m.selesai(); console.log(`${n - gagal}/${n} lolos`); process.exit(gagal ? 1 : 0)
