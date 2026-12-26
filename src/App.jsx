import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Tampilan from "./baru/App.jsx";
import { padaKini } from "./baru/jembatan.js";
import { iso } from "./baru/uang.js";
import { fetchAdminMonitoring, monitoringFailureContext } from "./adminMonitoringRequest.js";
import { aiWelcome, aiQuickPrompts, aiResponseInstruction } from "./aiPresentation.js";
import {
  getCurrentIdToken, onAuthChange, sendResetPassword, sendVerificationEmail, signInWithEmail, signInWithGoogle, signOutUser, signUpWithEmail, waitForAuthUser,
} from "./firebaseClient.js";
import { reportClientError } from "./monitoring.js";
import { applyTransactionToWallets, displayNumber, findWallet, pairImportedInternalTransfers, sameId } from "./financeLedger.js";
import { retryCloudSave } from "./cloudSaveRetry.js";
import { accountFailureRecovery, accountPollingDelay, accountSnapshotKey } from "./serviceAvailability.js";
import { startScheduledAccountRecovery } from "./scheduledAccountRecovery.js";
import { normalizeBudgetSourceId } from "./budgetSource.js";
import { normalizeGoalSourceId } from "./goalSource.js";
import { ATURDUITKU_PRODUCT_KNOWLEDGE } from "./productKnowledge.js";
import { uiIcon } from "./uiIcon.js";
import { isOutstandingDebt, remainingDebtAmount } from "./financialNotifications.js";
import { budgetPeriodKey, normalizeBudgetPeriods, updateBudgetPeriods } from "./budgetPeriods.js";
import { budgetDay, cycleForDate, cycleRange } from "./budgetCycle.js";
import AppBoot from "./AppBoot.jsx";
import { isEditableElement, measureMobileViewport } from "./mobileViewport.js";
import { afterFirstPaint } from "./runtimeRecovery.js";
import { inferIncomeCategory } from "./incomeCategory.js";
import { resolveExpenseCategory } from "./transactionCategory.js";
import { inferDirectTransactionAction, normalizeAiTransactionAction, parseConversationalMoney } from "./aiIntent.js";
import { buildAiFallbackAnswer, buildAiQuestionGuidance } from "./aiConversation.js";
import { EMAIL_VERIFICATION_COOLDOWN_MS, EMAIL_VERIFICATION_RATE_LIMIT_COOLDOWN_MS, formatEmailVerificationCooldown, getEmailVerificationCooldownSeconds, isEmailVerificationRateLimitError } from "./emailVerification.js";
import { accountDataMatches, accountRecoveryMode, fetchAccountBootstrap, isCompleteCloudSnapshot, parseAccountRecoveryBackup, readOwnedLocalAccount, resolveAccountOnboarded } from "./accountBootstrap.js";
import { isCashflowExpense, sumGoalFundUsage } from "./cashflowClassification.js";
import { createMoneyTools, currencyInfo, explicitCurrency, normalizeCurrency } from "./moneyFormat.js";
import { roundMoney, storeMoney } from "./moneyValue.js";
import { buildBudgetRealization } from "./budgetRealization.js";

// ─── ERROR BOUNDARY ───────────────────────────────────────────────────────────
export { ErrorBoundary } from "./ErrorBoundary.jsx";

// ─── THEME CONTEXT ────────────────────────────────────────────────────────────

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const N    = displayNumber;
const transactionDisplayName=tx=>String(tx?.displayName||tx?.ket||tx?.tipe||"Transaksi");
const normalizeTransactionKinds = txs => (txs||[]).map(tx=>{
  const ket=String(tx?.ket||"").trim();
  let normalized=tx;
  if(tx?.tipe==="pengeluaran"&&/^(isi amplop|top-up amplop)/i.test(ket)) normalized={...tx,tipe:"alokasi_amplop"};
  if(tx?.tipe==="pengeluaran"&&/^(investasi:|beli aset:)/i.test(ket)) normalized={...tx,tipe:"investasi"};
  if(normalized?.tgl&&(!normalized.bulan||!normalized.tahun)){
    const [year,month]=String(normalized.tgl).split("-").map(Number);
    if(year&&month) normalized={...normalized,bulan:normalized.bulan||MONTHS[month-1],tahun:normalized.tahun||String(year)};
  }
  return normalized;
});
const normalizeLoadedTransactions = (txs,wallets) =>
  pairImportedInternalTransfers(normalizeTransactionKinds(txs),wallets).transactions;
const normalizeEnvelopes = (items,budgets=[]) => (items||[]).map(amp=>{
  if(amp?.katId) return amp;
  const name=String(amp?.nama||"").toLowerCase();
  const matched=(budgets||[]).find(b=>{
    const category=String(b.kat||"").toLowerCase();
    const keyword=category.split(/[&\s]+/).find(word=>word.length>3);
    return category.includes(name)||name.includes(category)||(keyword&&name.includes(keyword));
  })||(budgets||[]).find(b=>String(b.kat).toLowerCase()==="lainnya");
  return {...amp,katId:matched?.id||""};
});
const normalizeBudgets = budgets => (budgets||INIT_BUDGETS).map(b=>({
  ...b,
  dompetId:normalizeBudgetSourceId(b.dompetId),
  kelas:String(b.kat).toLowerCase()==="investasi"?"Investasi":b.kelas,
  sub:(b.sub||[]).map(sb=>({...sb,emoji:uiIcon(sb.emoji)})),
}));
const normalizeGoals = goals => (goals||[]).map(goal=>({
  ...goal,
  dompetId:normalizeGoalSourceId(goal.dompetId),
}));
const dateKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const today= ()=>dateKey();
const dateAdd=(key,days)=>{const [y,m,d]=String(key).split("-").map(Number);const dt=new Date(y,(m||1)-1,d||1);dt.setDate(dt.getDate()+days);return dateKey(dt);};
const nowM = ()=>new Date().getMonth();
const nowY = ()=>new Date().getFullYear();
const MONTHS=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const MSHORT=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Ags","Sep","Okt","Nov","Des"];
const DAYS_SHORT=["Min","Sen","Sel","Rab","Kam","Jum","Sab"];
const DOMPET_TIPE=["Bank","E-Wallet","Tunai","Investasi","Lainnya"];
const DEBT_PROVIDER_OPTIONS=["Shopee PayLater","SPayLater","Kredivo","Akulaku","GoPayLater","Traveloka PayLater","LazPayLater","Home Credit","Kartu Kredit","Pinjaman Teman","Lainnya"];
const detectDebtProvider=name=>{
  const q=String(name||"").toLowerCase();
  if(q.includes("spaylater")||q.includes("shopee paylater")) return "Shopee PayLater";
  return DEBT_PROVIDER_OPTIONS.find(p=>p!=="Lainnya"&&q.includes(p.toLowerCase()))||"";
};
const DOMPET_ICONS={"Bank":"BANK","E-Wallet":"PAY","Tunai":"CASH","Investasi":"INV","Lainnya":"PAY"};

// ─── TRANSLATIONS (i18n) ─────────────────────────────────────────────────────

const TR = {
  id: {
    // Nav
    home:"Home", dompet:"Dompet", trans:"Transaksi", budget:"Budget",
    amplop:"Amplop", goals:"Goals", aset:"Aset", utang:"Utang/Piutang",
    laporan:"Laporan", setting:"Pengaturan",
    // Common
    save:"Simpan", cancel:"Batal", delete:"Hapus", edit:"Edit", add:"Tambah",
    back:"← Kembali", next:"Lanjut →", done:"Selesai", close:"Tutup",
    confirm:"Konfirmasi", yes:"Ya", no:"Tidak", search:"Cari...",
    loading:"Memuat...", empty:"Belum ada data", all:"Semua",
    export:"Export", import:"Import", reset:"Reset",
    // Money
    income:"Pemasukan", expense:"Pengeluaran", saving:"Tabungan",
    transfer:"Transfer", totalBalance:"Total Saldo",
    netCashflow:"Net Cashflow", monthlyBudget:"Budget Bulanan",
    dailyBudget:"Batas Belanja Harian", remaining:"Sisa",
    allocation:"Alokasi", realization:"Realisasi", usage:"Terpakai",
    // Dompet
    wallet:"Dompet", account:"Rekening", accountNo:"No. Rekening",
    walletType:"Tipe", addWallet:"+ Tambah Dompet", initialBalance:"Saldo Awal",
    liquidAssets:"Total Saldo Likuid",
    // Transaction
    addTx:"+ Transaksi", bulkInput:"Input Massal", date:"Tanggal",
    description:"Keterangan", amount:"Jumlah", category:"Kategori",
    transferFee:"Biaya Transfer",
    noTx:"Belum ada transaksi",
    loadMore:"Muat Lebih Banyak", goal:"Goal",
    // Budget
    needs:"Kebutuhan", wants:"Keinginan", addCategory:"+ Kategori",
    subCategory:"Sub Kategori", dueDate:"Jatuh Tempo", billReminder:"Pengingat Tagihan",
    // Goals
    targetAmount:"Target", currentSaved:"Terkumpul", deadline:"Target Selesai",
    addGoal:"+ Tambah Goal", contribute:"Setor ke Goal",
    // Debt
    debt:"Hutang", receivable:"Piutang", debtor:"Nama", paidOff:"Lunas",
    partial:"Sebagian", markPaid:"Tandai Lunas",
    // Asset
    assetName:"Nama Aset", assetValue:"Nilai", fixedAsset:"Aset Tetap",
    deductFromWallet:"Potong dari dompet",
    // Envelope
    envelope:"Amplop", fill:"Isi Ulang", use:"Pakai", resetEnv:"Reset",
    createEnvelope:"Buat Amplop", fillEnvelope:"Isi Amplop",
    spendEnvelope:"Pakai Dana Amplop",
    // Report
    report:"Laporan", healthScore:"Skor Kesehatan Finansial",
    savingRatio:"Rasio Tabungan", budgetDiscipline:"Disiplin Anggaran",
    emergencyFund:"Keamanan & Runway", prediction:"Prediksi Akhir Bulan",
    trend6mo:"Tren 6 Bulan",
    budgetPerformance:"Performa Anggaran", historicalBalance:"Histori Saldo",
    comparison:"Komparasi Laporan", exportCSV:"Export CSV", exportSheets:"Export Sheets",aiAssistant:"Dokter Keuangan",aiPlaceholder:"Ketik pesan... cth: bayar listrik 150rb",aiSending:"Mengirim...",aiTitle:"Dokter Keuangan",aiClose:"Tutup",sheetsUrlLabel:"Google Sheets Script URL",aiSyncOk:"Tersinkron ke Google Sheets!",aiSyncFail:"Gagal sinkron ke Sheets",aiRecorded:"Transaksi dicatat via AI!", exportPDF:"Export PDF",
    loanCalc:"Kalkulator Cicilan",
    // Settings
    settings:"Pengaturan", profile:"Profil & Preferensi", display:"Tampilan",
    darkMode:"Mode Gelap", darkModeDesc:"Tampilan dark mode untuk mata yang nyaman",
    blurBalance:"Sembunyikan Saldo", blurDesc:"Blur angka saldo saat di tempat umum",
    notifications:"Notifikasi Browser", notifDesc:"Alert tagihan, budget, reminder harian",
    activateNotif:"Aktifkan",
    reportPeriod:"Periode Laporan", displayName:"Nama Tampilan",
    emergencyTarget:"Target Dana Darurat ({currency})",
    backupRestore:"Backup & Restore Data",
    exportJSON:"Export JSON", importJSON:"Import / Restore JSON",
    recurringTx:"Transaksi Rutin", processNow:"Proses Sekarang",
    addRecurring:"+ Tambah Transaksi Rutin", day:"Hari",
    active:"Aktif", inactive:"Nonaktif",
    resetAll:"Reset Semua Data", resetWarning:"Tindakan ini akan menghapus SEMUA data secara permanen.",
    language:"Bahasa", changeLanguage:"Ganti Bahasa",
    // Onboarding
    ob_welcome:"Halo! Saya AturDuitku",
    ob_desc:"Aplikasi keuangan personal untuk membantu kamu mencatat, mengatur, dan merencanakan keuangan dengan mudah.",
    ob_feat1:"Catat transaksi harian",
    ob_feat2:"Atur budget bulanan",
    ob_feat3:"Lacak goals impianmu",
    ob_feat4:"Laporan bergaya bank",
    ob_feat5:"Import mutasi bank",
    ob_start:"Mulai Setup",
    ob_steps:"Setup cepat • 3 langkah • < 1 menit",
    ob_local:"Selesaikan setup untuk menyimpan data ke akun.",
    ob_nameQ:"Siapa namamu?",
    ob_nameHint:"Biar AturDuitku bisa menyapa kamu secara personal",
    ob_namePh:"Masukkan namamu...",
    ob_walletQ:"Dompet & Rekening",
    ob_walletHint:"Masukkan saldo awal masing-masing akun",
    ob_addWallet:"+ Tambah Akun Lain",
    ob_budgetQ:"Budget Bulanan",
    ob_budgetOpt:"(opsional)",
    ob_budgetHint:"Bisa diatur nanti di halaman Budget",
    ob_budgetTip:"Budget lainnya bisa ditambah di halaman Budget setelah setup selesai",
    ob_finish:"Mulai Pakai!",
    ob_step:"Langkah",
    ob_of:"dari",
    // Import mutasi
    importMutasi:"Import Mutasi Bank",
    importMutasiDesc:"Upload file CSV dari m-banking atau internet banking",
    bankFormat:"Format Bank", targetWallet:"Masukkan ke Dompet",
    clickOrDrop:"Klik atau drag & drop file CSV",
    supportedBanks:"BCA • Mandiri • BNI • BRI • CIMB • Jenius • OVO • GoPay • Dana • ShopeePay • BSI",
    importTips:"Cara download mutasi CSV:",
    importBtn:"Import", importSelected:"Transaksi",
    reupload:"Ulang",
    allTx:"Semua", inflow:"Masuk", outflow:"Keluar",
    selectedOf:"dipilih • Kategori otomatis",
    autoCategory:"Kategori otomatis, bisa diedit setelah import",
    // Greeting
    morning:"Selamat Pagi", afternoon:"Selamat Siang",
    evening:"Selamat Sore", night:"Selamat Malam",
    // Misc
    runway:"Runway", days:"hari tersisa",
    daysLeft:"hari", score:"Skor", excellent:"Excellent",
    veryGood:"Sangat Baik", good:"Baik", fair:"Cukup", poor:"Perlu Perhatian",
    safe:"AMAN", almost:"HAMPIR", over:"OVER",
    dailyAvg:"Avg harian", predExpense:"Prediksi Pengeluaran",
    predRemain:"Prediksi Sisa", advice:"Saran & Catatan",
    prevMonth:"vs bulan lalu", surp:"Surplus", def:"Defisit",
    balance:"Saldo", totalIn:"Yang Ditabung", month:"Bulan", year:"Tahun",
    wallet_bank:"Bank", wallet_ewallet:"E-Wallet", wallet_cash:"Tunai",
    wallet_invest:"Investasi", wallet_other:"Lainnya",
    kat_food:"Makan & Minum", kat_transport:"Transportasi",
    kat_bills:"Tagihan & Utilitas", kat_health:"Kesehatan",
    kat_shop:"Belanja", kat_fun:"Hiburan", kat_edu:"Pendidikan",
    kat_invest:"Investasi", kat_other:"Lainnya",
    in_salary:"Gaji", in_bonus:"Bonus", in_freelance:"Freelance",
    yearReview:"Rekap Tahunan", yearReviewBtn:"Rekap Tahunan",
    yearIncome:"Total Pemasukan", yearExpense:"Total Pengeluaran",
    yearSaving:"Total Tabungan", yearNet:"Net Cashflow Tahun Ini",
    bestMonth:"Bulan Terbaik", worstMonth:"Bulan Terboros",
    topCategories:"Kategori Terbesar", monthlyTrend:"Tren Bulanan",
    avgMonthly:"Rata-rata per Bulan", txTotal:"Total Transaksi",
    yearScore:"Skor Keuangan Tahunan", yearSummary:"Ringkasan Tahun",
    shareReport:"Bagikan", closeBtn:"Tutup",
    bankJenius:"Jenius", bankOVO:"OVO", bankGoPay:"GoPay",
    bankDana:"Dana", bankShopeePay:"ShopeePay", bankPermata:"Permata",
    bankBTN:"BTN", bankBSI:"BSI",
    importGuideJenius:"Jenius -> Akun -> Riwayat -> Export CSV",
    importGuideOVO:"OVO -> Transaksi -> Filter -> Download",
    importGuideGoPay:"GoPay (Gojek) -> Transaksi -> Download Riwayat",
    importGuideDana:"Dana -> Riwayat Transaksi -> Export",
    importGuideShopeePay:"Shopee -> Saya -> ShopeePay -> Riwayat -> Export",
    importGuideBSI:"BSIm -> Rekening -> Mutasi -> Download CSV",
    noTxYear:"Belum ada transaksi di tahun ini",
    growth:"Pertumbuhan",netWorthChange:"Perubahan Net Worth",
    vsLastMonth:"vs bulan lalu",

    in_transfer:"Transfer Masuk", in_invest:"Investasi", in_biz:"Bisnis", in_other:"Lainnya",
    // Toast messages
    toast_balanceOk:"Saldo sesuai & transaksi tercatat!",
    toast_walletAdded:"Dompet ditambahkan!",
    toast_notEnough:"Saldo tidak cukup!",
    toast_walletNotEnough:"Saldo dompet tidak cukup!",
    toast_sameDompet:"Dompet asal & tujuan tidak boleh sama!",
    toast_transferOk:"Transfer dicatat!",
    toast_expenseOk:"Pengeluaran dicatat & saldo terpotong!",
    toast_incomeOk:"Pemasukan dicatat & saldo bertambah!",
    toast_savingOk:"Tabungan dicatat & saldo terpotong!",
    toast_savingOk2:"Tabungan dicatat!",
    toast_txOk:"Transaksi dicatat!",
    toast_noteOk:"Catatan disimpan!",
    toast_recurringOk:"Transaksi rutin ditambahkan!",
    toast_noRecurring:"Tidak ada transaksi rutin aktif",
    toast_envelopeOk:"Amplop dibuat & saldo dompet terpotong!",
    toast_topupOk:"Amplop diisi!",
    toast_envelopeNotFound:"Amplop tidak ditemukan!",
    toast_envelopeFunds:"Dana amplop tidak cukup! Sisa:",
    toast_expenseEnvOk:"Pengeluaran dari amplop dicatat!",
    toast_resetEnvOk:"Amplop direset!",
    toast_walletNotFound:"Dompet sumber tidak ditemukan!",
    toast_paymentOk:"Pembayaran dicatat & saldo dompet terpotong!",
    toast_fundOk:"Dana tabungan dicatat & saldo dompet terpotong!",
    toast_pdfOk:"Laporan PDF berhasil diunduh!",
    toast_fillName:"Isi nama!",
    toast_noData:"Tidak ada data yang bisa dibaca.",
    // UI strings
    noTxToday:"Belum ada transaksi hari ini",
    noTxTodayBody:"Jangan lupa catat pengeluaran hari ini!",
    noBudgetData:"Belum ada data",
    noEnvelope:"Belum ada amplop",
    noGoal:"Belum ada goal",
    noAsset:"Belum ada aset tetap",
    noDebt:"Tidak ada utang/piutang",
    noNotif:"Tidak ada notifikasi aktif",
    noTxData:"Belum ada data pengeluaran",
    noTxFound:"Tidak ada transaksi",
    fromWallet:"Dari Dompet",
    toWallet:"Ke Dompet",
    transferFeeLabel:"Biaya Transfer",
    saveBulk:"Simpan",
    manageCategory:"Kelola Kategori",
    addCategory2:"+ Tambah Kategori",
    totalEnvFunds:"Total Dana Amplop",
    activeDebt:"Aktif",
    paidDebt:"Lunas",
    laporanPeriod:"Periode Laporan",
    notifPermission:"Izinkan Notifikasi",
    notifActive:"Aktif",
    surplusLabel:"Surplus",
    budgetMonthProg:"Progres Budget Bulanan",
    envelopePlaceholder:"Makan, Bensin, Hiburan...",
    goalPlaceholder:"Beli rumah, Liburan Eropa...",
    assetPlaceholder:"Rumah, Kendaraan, Emas...",
    ketOpsional:"Opsional",
    walletPlaceholder:"BCA, GoPay, Tunai Harian...",
    norekPlaceholder:"Nomor rekening / no HP",
    txDescPlaceholder:"Contoh: Makan siang...",
    recurringPlaceholder:"Gaji, Netflix, Cicilan...",
    subBillPlaceholder:"Netflix, Listrik...",
    catPlaceholder:"Olahraga, Travel...",
    deleteWallet:"Hapus Dompet",
    deleteWalletMsg:"Dompet dengan saldo",
    deleteEnvelope:"Hapus Amplop",
    deleteEnvelopeMsg:"Hapus amplop",
    deleteEnvelopeSuffix:"? Dana tersisa tidak akan dikembalikan.",
    balAdjustLabel:"Penyesuaian Saldo",
    debtorPlaceholder:"BRI, Pak Budi...",
    prediksiPengeluaran:"Prediksi Pengeluaran",
    prediksiSisa:"Prediksi Sisa",
    bulanShort:"Bulan",
    months:"bulan",
    csvHint:"Export CSV tersedia di halaman Transaksi & Laporan",
    recurringDesc2:"Transaksi yang berulang setiap bulan (gaji, cicilan, dll)",
    processedInfo:"transaksi diproses",
    unprocessed:"belum diproses",
    scorePeriod:"Skor keuangan",
    idealSaving:"Ideal >20%",
    idealBudget:"Ideal <85%",
    goodLabel:"BAIK",
    cautionLabel:"PERHATIAN",
    incomePDF:"PEMASUKAN",
    expensePDF:"PENGELUARAN",
    totalBalPDF:"TOTAL SALDO",
    thisMonth:"Bulan ini",
    netPositive:"Surplus",
    netNegative:"Defisit Bulan Ini",
    accDetail:"Detail Saldo Dompet",
    accDetailSub:"Saldo per akun pada akhir periode",
    accHead1:"Akun / Dompet",
    spendDistrib:"Distribusi Pengeluaran",
    spendDistribSub:"Pengeluaran per kategori bulan ini",
    trend6:"Tren 6 Bulan Terakhir",
    trend6Sub:"Perbandingan pemasukan vs pengeluaran",
    txHistory:"Riwayat Transaksi",
    budgetPerf:"Performa Anggaran",
    budgetPerfSub:"Realisasi vs Alokasi per Kategori",
    budgetHead1:"Kategori",budgetHead2:"Alokasi",budgetHead3:"Realisasi",budgetHead4:"Sisa",budgetHead5:"% Terpakai",budgetHead6:"Status",
    scoreSection:"Skor Kesehatan Keuangan",
    scoreSectionSub:"Analisis berdasarkan pola transaksi bulan ini",
    txHead1:"Tanggal",txHead2:"Keterangan",txHead3:"Kategori",txHead4:"Dompet",txHead5:"Debit",txHead6:"Kredit",
    pdfDisclaimer:"Laporan ini dibuat secara otomatis oleh aplikasi AturDuitku berdasarkan data yang diinput pengguna.",
    pdfTitle:"Laporan Keuangan",
    incomeLabel:"Pemasukan",
    expenseLabel:"Pengeluaran",
    savingLabel:"Tabungan",
    netCashLabel:"Net Cashflow",
    runwayMonths:"Bulan",
    scoreFinance:"Skor keuangan",
    filterReset:"Reset Filter",
    filterLabel:"Filter",
    allShown:"Semua",
    txShown:"transaksi ditampilkan",
    dailyExpense:"Pengeluaran Harian",
    inkludeWallet:"termasuk",
    total:"Total",

    // UI Labels (extended)
    newTx:"Transaksi Baru", bulkTitle:"Input Transaksi Massal",
    bulkDesc:"Tambah banyak transaksi sekaligus.",
    addDompetTitle:"Tambah Dompet", addGoalTitle:"Tambah Goal / Target",
    addAsetTitle:"Tambah Aset Tetap",
    walletName:"Nama", accountNoOpt:"No Rekening (Opsional)",
    openingBal:"Saldo Awal ({currency})", useWalletBal:"Beli menggunakan Saldo Dompet?",
    goalName:"Nama Goal", goalTarget:"Target Dana ({currency})",
    asetName2:"Nama Aset", asetVal:"Estimasi Nilai ({currency})",
    fromWalletShort:"Dari Dompet", toWalletShort:"Ke Dompet",
    saveNote:"+ Simpan Catatan", saveTx:"Simpan Transaksi",
    addMoreRows:"+ Baris", processAll:"Proses Semua ke",
    type:"Tipe", name:"Nama",
    debtTitle:"Catat Utang / Piutang",
    debtActive:"Total Utang Aktif", recvActive:"Total Piutang Aktif",
    dangerZone:"Zona Berbahaya",
    resetConfirmMsg:"Tindakan ini akan menghapus SEMUA data keuanganmu secara permanen. Yakin ingin melanjutkan?",
    prevPeriod:"Perbandingan Periode Lalu",
    prevIncome:"Pemasukan Periode Lalu ({currency})", prevExpense:"Pengeluaran Periode Lalu ({currency})",
    exportHint:"Export CSV tersedia di halaman Transaksi & Laporan",
    recurringDesc:"Transaksi yang berulang setiap bulan (gaji, cicilan, dll)",
    addRecurringBtn:"+ Tambah Rutin", cancelRecurring:"Tutup",
    showBalance:"Tampilkan saldo", hideBalance:"Sembunyikan saldo",
    budgetMonthly:"Total Budget Bulanan",
    budgetUsed:"Terpakai", budgetLeft:"Sisa",
    budgetDisc:"Disiplin Anggaran",
    budgetProgress:"Performa Anggaran", dayOf:"Hari ke",
    needsCat:"Kebutuhan", wantsCat:"Keinginan",
    catName:"Nama Kategori", catClass:"Kelas",
    subName:"Nama", billDate:"Jatuh Tempo",
    envelopeHero:"Total Amplop", envelopeLeft:"Sisa",
    envelopeName:"Nama Amplop", envelopeAlloc:"Alokasi Dana ({currency})",
    envelopeSource:"Dompet Sumber",
    createTransfer:"Buat & Transfer Dana",
    createFirst:"+ Buat Amplop Pertama",
    goalsStats:"Statistik Goals", goalsAchieved:"Tercapai",
    goalsAdd:"Tambahkan target keuanganmu!",
    addFirstGoal:"+ Tambah Goal Pertama",
    addGoalBtn:"+ Tambah Goal",
    assetHero:"Total Aset", assetLiquid:"Likuid",
    assetDebt:"Utang",
    walletSection:"Dompet & Akun", assetSection:"Aset Tetap",
    adjustBalance:"Sesuaikan Saldo Otomatis",
    searchTx:"Cari transaksi...",
    allWallets:"Semua Dompet", allTypes:"Semua Tipe",
    txCount:"Transaksi", showAll:"Semua",
    upcomingBills:"Tagihan Mendatang", noBills:"Tidak ada tagihan",
    topExpense:"Top Pengeluaran",
    recentTx:"Transaksi Terbaru",
    monthlyScore:"Skor keuanganmu",
    savingRatioLabel:"Rasio Tabungan", disciplineLabel:"Disiplin Anggaran",
    allSafe:"Semua kategori dalam batas aman!",
    histBalance:"Riwayat Saldo",
    histDesc:"Saldo tiap dompet diestimasi berdasarkan transaksi",
    activeLabel:"Aktif", monthCol:"Bulan", totalCol:"Total",
    spendDetail:"Rincian Pengeluaran",
    tipPerCat:"Saran per Kategori",
    navMain:"Beranda", navFinance:"Keuangan", navSettings2:"Pengaturan",
    debtType_utang:"Utang", debtType_piutang:"Piutang", debtType_biz:"Bisnis",
    paidOff2:"Lunas", unpaid:"Belum Lunas",
    today2:"Hari ini", overdue:"Terlambat",
    restoreTitle:"Import / Restore Data",
    confirmBtn:"Ya, Lanjutkan",
    runwayLabel:"Dana Bertahan", runwayDesc:"Berapa lama saldo bisa bertahan",
    topSpend:"Pengeluaran Terbesar",
    predSafe:"Aman", predDeficit:"Akan defisit",
    overLabel:"Over", almostLabel:"Hampir", safeLabel:"Aman",
    scoreLabel:"Skor",
    recurringAdd:"+ Tambah Transaksi Rutin", recurringClose:"Tutup",
    recurringDay:"Tanggal", recurringType:"Tipe",
    notifSummary:"Ringkasan Notifikasi",
    more:"Lainnya",
    imported:"Tersimpan", balAdjust:"Penyesuaian Saldo",
    resetDataTitle:"Reset Semua Data",
    inflow2:"Masuk", outflow2:"Keluar", savingShort:"Tabung",
    allSelected:"Batal", selectAll:"Semua",
    envelopeInfo:"Amplop Digital adalah cara budgeting dengan memasukkan uang ke amplop-amplop virtual.",
    ideal20:"dari ideal 20%", ideal85:"Ideal <85%",
  },
  en: {
    // Nav
    home:"Home", dompet:"Wallets", trans:"Transactions", budget:"Budget",
    amplop:"Envelopes", goals:"Goals", aset:"Assets", utang:"Debt/Receivables",
    laporan:"Reports", setting:"Settings",
    // Common
    save:"Save", cancel:"Cancel", delete:"Delete", edit:"Edit", add:"Add",
    back:"Back", next:"Next", done:"Done", close:"Close",
    confirm:"Confirm", yes:"Yes", no:"No", search:"Search...",
    loading:"Loading...", empty:"No data yet", all:"All",
    export:"Export", import:"Import", reset:"Reset",
    // Money
    income:"Income", expense:"Expense", saving:"Saving",
    transfer:"Transfer", totalBalance:"Total Balance",
    netCashflow:"Net Cashflow", monthlyBudget:"Monthly Budget",
    dailyBudget:"Daily Spending Limit", remaining:"Remaining",
    allocation:"Allocation", realization:"Spent", usage:"Usage",
    // Dompet
    wallet:"Wallet", account:"Account", accountNo:"Account No.",
    walletType:"Type", addWallet:"+ Add Wallet", initialBalance:"Opening Balance",
    liquidAssets:"Total Liquid Balance",
    // Transaction
    addTx:"+ Transaction", bulkInput:"Bulk Input", date:"Date",
    description:"Description", amount:"Amount", category:"Category",
    transferFee:"Transfer Fee",
    noTx:"No transactions yet",
    loadMore:"Load More", goal:"Goal",
    // Budget
    needs:"Needs", wants:"Wants", addCategory:"+ Category",
    subCategory:"Sub Category", dueDate:"Due Date", billReminder:"Bill Reminder",
    // Goals
    targetAmount:"Target", currentSaved:"Saved", deadline:"Target Date",
    addGoal:"+ Add Goal", contribute:"Contribute to Goal",
    // Debt
    debt:"Debt", receivable:"Receivable", debtor:"Name", paidOff:"Paid Off",
    partial:"Partial", markPaid:"Mark as Paid",
    // Asset
    assetName:"Asset Name", assetValue:"Value", fixedAsset:"Fixed Assets",
    deductFromWallet:"Deduct from wallet",
    // Envelope
    envelope:"Envelope", fill:"Top Up", use:"Spend", resetEnv:"Reset",
    createEnvelope:"Create Envelope", fillEnvelope:"Top Up Envelope",
    spendEnvelope:"Spend from Envelope",
    // Report
    report:"Reports", healthScore:"Financial Health Score",
    savingRatio:"Saving Ratio", budgetDiscipline:"Budget Discipline",
    emergencyFund:"Safety & Runway", prediction:"End-of-Month Forecast",
    trend6mo:"6-Month Trend",
    budgetPerformance:"Budget Performance", historicalBalance:"Balance History",
    comparison:"Monthly Comparison", exportCSV:"Export CSV", exportSheets:"Export Sheets",aiAssistant:"Dokter Keuangan",aiPlaceholder:"Type message... e.g. paid electricity 150k",aiSending:"Sending...",aiTitle:"Dokter Keuangan",aiClose:"Close",sheetsUrlLabel:"Google Sheets Script URL",aiSyncOk:"Synced to Google Sheets!",aiSyncFail:"Failed to sync to Sheets",aiRecorded:"Transaction recorded via AI!", exportPDF:"Export PDF",
    loanCalc:"Loan Calculator",
    // Settings
    settings:"Settings", profile:"Profile & Preferences", display:"Display",
    darkMode:"Dark Mode", darkModeDesc:"Dark theme for comfortable viewing",
    blurBalance:"Hide Balances", blurDesc:"Blur balance amounts in public",
    notifications:"Browser Notifications", notifDesc:"Bill alerts, budget warnings, daily reminders",
    activateNotif:"Enable",
    reportPeriod:"Report Period", displayName:"Display Name",
    emergencyTarget:"Emergency Fund Target",
    backupRestore:"Backup & Restore",
    exportJSON:"Export JSON", importJSON:"Import / Restore JSON",
    recurringTx:"Recurring Transactions", processNow:"Process Now",
    addRecurring:"+ Add Recurring", day:"Day",
    active:"Active", inactive:"Inactive",
    resetAll:"Reset All Data", resetWarning:"This will permanently delete ALL your data.",
    language:"Language", changeLanguage:"Change Language",
    // Onboarding
    ob_welcome:"Hi! I'm AturDuitku",
    ob_desc:"Your personal finance app to help you track, manage, and plan your finances with ease.",
    ob_feat1:"Log daily transactions",
    ob_feat2:"Set monthly budgets",
    ob_feat3:"Track your dreams & goals",
    ob_feat4:"Bank-style reports",
    ob_feat5:"Import bank statements",
    ob_start:"Get Started",
    ob_steps:"Quick setup • 3 steps • < 1 min",
    ob_local:"Complete setup to save your data to your account.",
    ob_nameQ:"What's your name?",
    ob_nameHint:"So AturDuitku can greet you personally",
    ob_namePh:"Enter your name...",
    ob_walletQ:"Wallets & Accounts",
    ob_walletHint:"Enter the opening balance for each account",
    ob_addWallet:"+ Add Another Account",
    ob_budgetQ:"Monthly Budget",
    ob_budgetOpt:"(optional)",
    ob_budgetHint:"Can be set later in the Budget page",
    ob_budgetTip:"More budgets can be added in the Budget page after setup",
    ob_finish:"Start Now!",
    ob_step:"Step",
    ob_of:"of",
    // Import mutasi
    importMutasi:"Import Bank Statement",
    importMutasiDesc:"Upload CSV file from mobile or internet banking",
    bankFormat:"Bank Format", targetWallet:"Import to Wallet",
    clickOrDrop:"Click or drag & drop CSV file",
    supportedBanks:"BCA • Mandiri • BNI • BRI • CIMB • Jenius • OVO • GoPay • Dana • ShopeePay • BSI",
    importTips:"How to download bank statement CSV:",
    importBtn:"📥 Import", importSelected:"Transactions",
    reupload:"← Re-upload",
    allTx:"All", inflow:"↑ Income", outflow:"↓ Expense",
    selectedOf:"selected · Auto-categorized",
    autoCategory:"Auto-categorized, editable after import",
    // Greeting
    morning:"Good Morning", afternoon:"Good Afternoon",
    evening:"Good Evening", night:"Good Evening",
    // Misc
    runway:"Runway", days:"days left",
    balance:"Balance", daysLeft:"days", score:"Score", excellent:"Excellent",
    veryGood:"Very Good", good:"Good", fair:"Fair", poor:"Needs Attention",
    safe:"SAFE", almost:"ALMOST", over:"OVER",
    dailyAvg:"Daily avg", predExpense:"Projected Expense",
    predRemain:"Projected Remaining", advice:"Tips & Notes",
    prevMonth:"vs last month", surp:"Surplus", def:"Deficit",
    totalIn:"Saved", month:"Month", year:"Year",
    wallet_bank:"Bank", wallet_ewallet:"E-Wallet", wallet_cash:"Cash",
    wallet_invest:"Investment", wallet_other:"Other",
    kat_food:"Food & Drinks", kat_transport:"Transportation",
    kat_bills:"Bills & Utilities", kat_health:"Health",
    kat_shop:"Shopping", kat_fun:"Entertainment", kat_edu:"Education",
    kat_invest:"Investment", kat_other:"Other",
    in_salary:"Salary", in_bonus:"Bonus", in_freelance:"Freelance",
    yearReview:"Year in Review", yearReviewBtn:"🎊 Year in Review",
    yearIncome:"Total Income", yearExpense:"Total Expenses",
    yearSaving:"Total Savings", yearNet:"Net Cashflow This Year",
    bestMonth:"Best Month", worstMonth:"Worst Month",
    topCategories:"Top Categories", monthlyTrend:"Monthly Trend",
    avgMonthly:"Monthly Average", txTotal:"Total Transactions",
    yearScore:"Annual Financial Score", yearSummary:"Year Summary",
    shareReport:"Share", closeBtn:"Close",
    bankJenius:"Jenius", bankOVO:"OVO", bankGoPay:"GoPay",
    bankDana:"Dana", bankShopeePay:"ShopeePay", bankPermata:"Permata",
    bankBTN:"BTN", bankBSI:"BSI",
    importGuideJenius:"Jenius → Account → History → Export CSV",
    importGuideOVO:"OVO → Transactions → Filter → Download",
    importGuideGoPay:"GoPay (Gojek) → Transactions → Download History",
    importGuideDana:"Dana → Transaction History → Export",
    importGuideShopeePay:"Shopee → Me → ShopeePay → History → Export",
    importGuideBSI:"BSIm → Account → Statement → Download CSV",
    noTxYear:"No transactions this year",
    growth:"Growth",netWorthChange:"Net Worth Change",
    vsLastMonth:"vs last month",

    in_transfer:"Incoming Transfer", in_invest:"Investment", in_biz:"Business", in_other:"Other",
    // Toast messages
    toast_balanceOk:"✅ Balance adjusted & transaction recorded!",
    toast_walletAdded:"✅ Wallet added!",
    toast_notEnough:"⚠️ Insufficient balance!",
    toast_walletNotEnough:"⚠️ Wallet balance insufficient!",
    toast_sameDompet:"⚠️ Source & destination wallet cannot be the same!",
    toast_transferOk:"✅ Transfer recorded!",
    toast_expenseOk:"✅ Expense recorded & balance deducted!",
    toast_incomeOk:"✅ Income recorded & balance increased!",
    toast_savingOk:"✅ Saving recorded & balance deducted!",
    toast_savingOk2:"✅ Saving recorded!",
    toast_txOk:"✅ Transaction recorded!",
    toast_noteOk:"✅ Note saved!",
    toast_recurringOk:"✅ Recurring transaction added!",
    toast_noRecurring:"ℹ️ No active recurring transactions",
    toast_envelopeOk:"✅ Envelope created & balance deducted!",
    toast_topupOk:"✅ Envelope topped up!",
    toast_envelopeNotFound:"⚠️ Envelope not found!",
    toast_envelopeFunds:"⚠️ Insufficient envelope funds! Remaining:",
    toast_expenseEnvOk:"✅ Envelope expense recorded!",
    toast_resetEnvOk:"✅ Envelope reset!",
    toast_walletNotFound:"⚠️ Source wallet not found!",
    toast_paymentOk:"✅ Payment recorded & balance deducted!",
    toast_fundOk:"✅ Savings recorded & balance deducted!",
    toast_pdfOk:"✅ PDF report downloaded!",
    toast_fillName:"⚠️ Please enter a name!",
    toast_noData:"No readable data found.",
    // UI strings
    noTxToday:"📝 No transactions today",
    noTxTodayBody:"Don't forget to log today's expenses!",
    noBudgetData:"No data yet",
    noEnvelope:"No envelopes yet",
    noGoal:"No goals yet",
    noAsset:"No fixed assets yet",
    noDebt:"No debt / receivables",
    noNotif:"✅ No active notifications",
    noTxData:"No expense data yet",
    noTxFound:"No transactions found",
    fromWallet:"From Wallet",
    toWallet:"To Wallet",
    transferFeeLabel:"Transfer Fee",
    saveBulk:"✓ Save",
    manageCategory:"Manage Categories",
    addCategory2:"+ Add Category",
    totalEnvFunds:"Total Envelope Funds",
    activeDebt:"Active",
    paidDebt:"Paid Off",
    laporanPeriod:"Report Period",
    notifPermission:"Enable Notifications",
    notifActive:"✅ Active",
    surplusLabel:"Surplus",
    budgetMonthProg:"Monthly Budget Progress",
    envelopePlaceholder:"Food, Gas, Entertainment...",
    goalPlaceholder:"Buy a house, Europe vacation...",
    assetPlaceholder:"House, Vehicle, Gold...",
    ketOpsional:"Optional",
    walletPlaceholder:"BCA, GoPay, Cash...",
    norekPlaceholder:"Account no. / phone no.",
    txDescPlaceholder:"e.g. Lunch...",
    recurringPlaceholder:"Salary, Netflix, Loan...",
    subBillPlaceholder:"Netflix, Electricity...",
    catPlaceholder:"Sports, Travel...",
    deleteWallet:"Delete Wallet",
    deleteWalletMsg:"Wallet with balance",
    deleteEnvelope:"Delete Envelope",
    deleteEnvelopeMsg:"Delete envelope",
    deleteEnvelopeSuffix:"? Remaining funds will not be returned.",
    balAdjustLabel:"Balance Adjustment",
    debtorPlaceholder:"Bank, person's name...",
    prediksiPengeluaran:"Projected Expense",
    prediksiSisa:"Projected Remaining",
    bulanShort:"Month",
    months:"months",
    csvHint:"💡 CSV export available on Transactions & Reports pages",
    recurringDesc2:"Transactions that repeat monthly (salary, subscriptions, etc.)",
    processedInfo:"transactions processed",
    unprocessed:"not yet processed",
    scorePeriod:"Financial score",
    idealSaving:"Ideal >20%",
    idealBudget:"Ideal <85%",
    goodLabel:"✓ GOOD",
    cautionLabel:"⚠ CAUTION",
    incomePDF:"INCOME",
    expensePDF:"EXPENSES",
    totalBalPDF:"TOTAL BALANCE",
    thisMonth:"This month",
    netPositive:"▲ Surplus",
    netNegative:"▼ Deficit",
    accDetail:"Wallet Balance Detail",
    accDetailSub:"Balance per account at end of period",
    accHead1:"Account / Wallet",
    spendDistrib:"Spending Distribution",
    spendDistribSub:"Expenses per category this month",
    trend6:"6-Month Trend",
    trend6Sub:"Income vs expenses comparison",
    txHistory:"Transaction History",
    budgetPerf:"Budget Performance",
    budgetPerfSub:"Realized vs Allocated per Category",
    budgetHead1:"Category",budgetHead2:"Allocated",budgetHead3:"Realized",budgetHead4:"Remaining",budgetHead5:"% Used",budgetHead6:"Status",
    scoreSection:"Financial Health Score",
    scoreSectionSub:"Analysis based on this month's transactions",
    txHead1:"Date",txHead2:"Description",txHead3:"Category",txHead4:"Wallet",txHead5:"Debit",txHead6:"Credit",
    pdfDisclaimer:"📌  This report was automatically generated by AturDuitku based on user-entered data.",
    pdfTitle:"Personal Finance Report",
    incomeLabel:"Income",
    expenseLabel:"Expenses",
    savingLabel:"Savings",
    netCashLabel:"Net Cashflow",
    runwayMonths:"Months",
    scoreFinance:"Financial score",
    filterReset:"Reset Filter",
    filterLabel:"Filter",
    allShown:"All shown",
    txShown:"transactions shown",
    dailyExpense:"📊 Daily Expenses",
    inkludeWallet:"including",
    total:"Total",

    // UI Labels (extended)
    newTx:"New Transaction", bulkTitle:"Bulk Transaction Input",
    bulkDesc:"Add multiple transactions at once.",
    addDompetTitle:"Add Wallet", addGoalTitle:"Add Goal / Target",
    addAsetTitle:"Add Fixed Asset",
    walletName:"Name", accountNoOpt:"Account No. (Optional)",
    openingBal:"Opening Balance ({currency})", useWalletBal:"Purchase from Wallet Balance?",
    goalName:"Goal Name", goalTarget:"Target Amount ({currency})",
    asetName2:"Asset Name", asetVal:"Estimated Value ({currency})",
    fromWalletShort:"From Wallet", toWalletShort:"To Wallet",
    saveNote:"+ Save Note", saveTx:"Save Transaction",
    addMoreRows:"+ Row", processAll:"Process All to",
    type:"Type", name:"Name",
    debtTitle:"Record Debt / Receivable",
    debtActive:"Total Active Debt", recvActive:"Total Active Receivables",
    dangerZone:"⚠️ Danger Zone",
    resetConfirmMsg:"This will permanently delete ALL your financial data. Are you sure?",
    prevPeriod:"Previous Period Comparison",
    prevIncome:"Previous Period Income ({currency})", prevExpense:"Previous Period Expense ({currency})",
    exportHint:"💡 CSV export available on Transactions & Reports pages",
    recurringDesc:"Transactions that repeat monthly (salary, subscriptions, etc.)",
    addRecurringBtn:"+ Add Recurring", cancelRecurring:"✕ Close",
    showBalance:"Show balances", hideBalance:"Hide balances",
    budgetMonthly:"Total Monthly Budget",
    budgetUsed:"Used", budgetLeft:"Remaining",
    budgetDisc:"Budget Discipline",
    budgetProgress:"Monthly Budget Progress", dayOf:"Day",
    needsCat:"Needs", wantsCat:"Wants",
    catName:"Category Name", catClass:"Class",
    subName:"Name", billDate:"Due Date",
    envelopeHero:"Total Envelopes", envelopeLeft:"Remaining",
    envelopeName:"Envelope Name", envelopeAlloc:"Allocation ({currency})",
    envelopeSource:"Source Wallet",
    createTransfer:"✓ Create & Transfer Funds",
    createFirst:"+ Create First Envelope",
    goalsStats:"Total Goals", goalsAchieved:"Achieved",
    goalsAdd:"Add your financial targets!",
    addFirstGoal:"+ Add First Goal",
    addGoalBtn:"+ Add Goal",
    assetHero:"Total Assets", assetLiquid:"Liquid",
    assetDebt:"Debt",
    walletSection:"💳 Wallets & Accounts", assetSection:"🏠 Fixed Assets",
    adjustBalance:"Auto-Adjust Balance",
    searchTx:"Search transactions...",
    allWallets:"All Wallets", allTypes:"All Types",
    txCount:"Transactions", showAll:"All shown",
    upcomingBills:"🚨 Upcoming Bills", noBills:"No upcoming bills",
    topExpense:"🏆 Top Expenses",
    recentTx:"Recent Transactions",
    monthlyScore:"Your financial score",
    savingRatioLabel:"Saving Ratio", disciplineLabel:"Budget Discipline",
    allSafe:"All categories within safe limits!",
    histBalance:"📅 Balance History (End-of-Month Estimate)",
    histDesc:"Balance estimated from transactions",
    activeLabel:"Active", monthCol:"Month", totalCol:"Total",
    spendDetail:"Spending Breakdown",
    tipPerCat:"💡 Tips per Category",
    navMain:"Main Menu", navFinance:"Finance", navSettings2:"Settings",
    debtType_utang:"⊖ Debt", debtType_piutang:"⊕ Receivable", debtType_biz:"💼 Business",
    paidOff2:"Paid Off", unpaid:"Outstanding",
    today2:"Today", overdue:"Overdue",
    restoreTitle:"📥 Import / Restore Data",
    confirmBtn:"Yes, Proceed",
    runwayLabel:"Cash Runway", runwayDesc:"How long your balance can last",
    topSpend:"Top Expense",
    predSafe:"Safe", predDeficit:"⚠ Deficit ahead",
    overLabel:"Over", almostLabel:"Almost", safeLabel:"Safe",
    scoreLabel:"Score",
    recurringAdd:"+ Add Recurring Transaction", recurringClose:"✕ Close",
    recurringDay:"Date", recurringType:"Type",
    notifSummary:"🔔 Notification Summary",
    more:"More",
    imported:"Saved", balAdjust:"Balance Adjustment",
    resetDataTitle:"Reset All Data",
    inflow2:"↑ Income", outflow2:"↓ Expense", savingShort:"🏦 Save",
    allSelected:"✗ Deselect All", selectAll:"✓ Select All",
    envelopeInfo:"💡 Digital Envelopes help you budget by allocating money to virtual envelopes.",
    ideal20:"of ideal 20%", ideal85:"Ideal <85%",
  }
};

// ─── DEFAULT DATA ─────────────────────────────────────────────────────────────
const INIT_BUDGETS=[
  {id:1,kat:"Makan & Minum",icon:"FOOD",kelas:"Kebutuhan",alokasi:"0",sub:[]},
  {id:2,kat:"Transportasi",icon:"MOVE",kelas:"Kebutuhan",alokasi:"0",sub:[]},
  {id:3,kat:"Tagihan & Utilitas",icon:"BILL",kelas:"Kebutuhan",alokasi:"0",sub:[{nama:"Listrik",emoji:"PAY",alokasi:"0",tempo:null},{nama:"Internet",emoji:"NET",alokasi:"0",tempo:null}]},
  {id:4,kat:"Kesehatan",icon:"HEAL",kelas:"Kebutuhan",alokasi:"0",sub:[]},
  {id:5,kat:"Belanja",icon:"SHOP",kelas:"Keinginan",alokasi:"0",sub:[]},
  {id:6,kat:"Hiburan",icon:"FUN",kelas:"Keinginan",alokasi:"0",sub:[]},
  {id:7,kat:"Pendidikan",icon:"EDU",kelas:"Keinginan",alokasi:"0",sub:[]},
  {id:8,kat:"Investasi",icon:"INV",kelas:"Investasi",alokasi:"0",sub:[]},
  {id:9,kat:"Lainnya",icon:"ETC",kelas:"Kebutuhan",alokasi:"0",sub:[]},
];
const LOCAL_OWNER_KEY="aturduitku_last_uid";

const authErrorMessage=(error)=>{
  const code=String(error?.code||"");
  if(code.includes("invalid-credential")||code.includes("wrong-password")||code.includes("user-not-found")) return "Email atau password belum cocok.";
  if(code.includes("email-already-in-use")) return "Email ini sudah terdaftar. Coba masuk saja.";
  if(code.includes("weak-password")) return "Password minimal 6 karakter.";
  if(code.includes("invalid-email")) return "Format email belum valid.";
  if(code.includes("operation-not-allowed")) return "Daftar lewat email belum aktif di server. Sementara pakai Google dulu, atau hubungi admin agar dibantu.";
  if(code.includes("too-many-requests")) return "Terlalu banyak percobaan. Coba lagi sebentar.";
  return "Akses belum berhasil. Cek email/password dan koneksi internet, lalu coba lagi.";
};
const googleAuthErrorMessage=(error)=>{
  const code=String(error?.code||"");
  if(code.includes("popup-closed-by-user")) return "Jendela Google ditutup sebelum login selesai.";
  if(code.includes("popup-blocked")) return "Browser memblokir jendela Google. Izinkan pop-up lalu coba lagi.";
  if(code.includes("unauthorized-domain")) return "Domain ini belum diizinkan untuk login Google. Hubungi admin.";
  if(code.includes("operation-not-allowed")) return "Login Google belum aktif di Firebase Authentication.";
  if(code.includes("account-exists-with-different-credential")) return "Email ini sudah terdaftar dengan metode login lain. Masuk memakai email dan password dulu.";
  if(code.includes("network-request-failed")) return "Koneksi ke Google terputus. Periksa internet lalu coba lagi.";
  if(code.includes("too-many-requests")) return "Terlalu banyak percobaan login. Tunggu sebentar lalu coba lagi.";
  if(code.includes("internal-error")) return "Layanan login Google belum berhasil dimuat. Muat ulang login lalu coba lagi. Data akun tidak dihapus.";
  return "Login Google belum berhasil. Muat ulang halaman atau gunakan email dan password.";
};
const INIT={
  name:"",currency:"IDR",bulan:MONTHS[nowM()],tahun:String(nowY()),
  dompet:[
    {id:1,tipe:"Bank",nama:"BCA",norek:"",saldo:"0",icon:"BANK"},
    {id:2,tipe:"E-Wallet",nama:"GoPay",norek:"",saldo:"0",icon:"PAY"},
    {id:3,tipe:"Tunai",nama:"Tunai",norek:"",saldo:"0",icon:"CASH"},
  ],
  txs:[],utang:[],budgets:INIT_BUDGETS,
  goals:[],asetTetap:[],targetDana:"0",
  prevPemasukan:"0",prevPengeluaran:"0",
  recurring:[],
  amplop:[],
  habits:[],
  processedRecurring:{},
  googleEmail:"",
};

// ─── REUSABLE COMPONENTS ──────────────────────────────────────────────────────

// ─── CALCULATOR ───────────────────────────────────────────────────────────────

// ─── KALKULATOR FINANSIAL (NEW) ────────────────────────────────────────────────

// ─── CALENDAR VIEW ────────────────────────────────────────────────────────────

// ─── CIRCLE GAUGE ─────────────────────────────────────────────────────────────

// ─── NOTIFICATION PANEL ───────────────────────────────────────────────────────

// ─── TREND CHART ──────────────────────────────────────────────────────────────

// ─── AMPLOP CARD ──────────────────────────────────────────────────────────────

// ─── UTANG CARD ───────────────────────────────────────────────────────────────

// ─── GOAL CARD ────────────────────────────────────────────────────────────────

// ─── MORE MENU (mobile) ───────────────────────────────────────────────────────

// ─── KEYWORD AUTO-KATEGORISASI ───────────────────────────────────────────────
const autoKat = desc => resolveExpenseCategory(desc).id;

// ─── KALKULATOR CICILAN ───────────────────────────────────────────────────────

// ─── KOMPARASI BULANAN ─────────────────────────────────────────────────────────

// ─── ONBOARDING COMPONENT ─────────────────────────────────────────────────────

// ─── IMPORT MUTASI BANK MODAL ────────────────────────────────────────────────

// ─── YEAR IN REVIEW ───────────────────────────────────────────────────────────

// ═════════════════════════════════════════════════════════════════════════════
// MAIN APP
// ═════════════════════════════════════════════════════════════════════════════
export default function App(){
  const [s,setAccountState]=useState(()=>{
    try{
      const saved=localStorage.getItem("aturduitku_data");
      if(saved){const p=JSON.parse(saved);const budgets=normalizeBudgets(p.budgets);const wallets=p.dompet||INIT.dompet;return normalizeBudgetPeriods({...INIT,...p,dompet:wallets,txs:normalizeLoadedTransactions(p.txs,wallets),utang:p.utang||[],budgets,goals:normalizeGoals(p.goals),asetTetap:p.asetTetap||[],recurring:p.recurring||[],amplop:normalizeEnvelopes(p.amplop,budgets),habits:p.habits||[],processedRecurring:p.processedRecurring||{}});}
    }catch(e){}
    return normalizeBudgetPeriods(INIT);
  });
  const setS=useCallback(update=>setAccountState(previous=>{
    if(typeof update==="function") return updateBudgetPeriods(previous,update);
    // Transaction Undo relies on retaining the exact committed state object.
    if(update.budgets===previous.budgets&&update.budgetPeriods===previous.budgetPeriods&&update.bulan===previous.bulan&&update.tahun===previous.tahun) return update;
    return normalizeBudgetPeriods(update);
  }),[]);
  const money=useMemo(()=>createMoneyTools(s.currency),[s.currency]);
  const {IDR,IDRs,fmtN,pN,symbol:currencySymbol,code:currency}=money;
  const [onboarded,setOnboarded]=useState(()=>{try{return localStorage.getItem("aturduitku_onboarded")==="1";}catch(e){return false;}});
  const [fireUser,setFireUser]=useState(null);
  const [fireLoading,setFireLoading]=useState(true);
  const [accessProfile,setAccessProfile]=useState(null);
  const [accessLoading,setAccessLoading]=useState(true);
  const [authMode,setAuthMode]=useState("signin");
  const [publicLogin,setPublicLogin]=useState(()=>window.location.hash==="#login");
  useEffect(()=>{
    const update=()=>{setPublicLogin(window.location.hash==="#login");if(window.location.hash==="#login"||window.location.hash==="#home")window.scrollTo(0,0);};
    window.addEventListener("hashchange",update);
    return()=>window.removeEventListener("hashchange",update);
  },[]);
  const [authBusy,setAuthBusy]=useState(false);
  const [authMethod,setAuthMethod]=useState("");
  const [authInvalid,setAuthInvalid]=useState({});
  const [authError,setAuthError]=useState("");
  const [googleAuthError,setGoogleAuthError]=useState("");
  const [authForm,setAuthForm]=useState({name:"",email:"",password:""});
  const [verificationBusy,setVerificationBusy]=useState(false);
  const [verificationCooldownUntil,setVerificationCooldownUntil]=useState(0);
  const [verificationCooldownSeconds,setVerificationCooldownSeconds]=useState(0);
  const [adminUsers,setAdminUsers]=useState([]);
  const [adminStats,setAdminStats]=useState({total:0,pending_review:0,approved:0,rejected:0});
  const [adminLoading,setAdminLoading]=useState(false);
  const [adminLoadError,setAdminLoadError]=useState("");
  const [adminLoadedAt,setAdminLoadedAt]=useState(null);
  const adminUsersRequestRef=useRef(null);
  const [adminFilter,setAdminFilter]=useState("all");
  const [adminQuery,setAdminQuery]=useState("");
  const [adminSearchBy,setAdminSearchBy]=useState("email");
  const [adminSearch,setAdminSearch]=useState({query:"",by:"email"});
  const [adminCursors,setAdminCursors]=useState([null]);
  const [adminNextCursor,setAdminNextCursor]=useState(null);
  const [adminPage,setAdminPage]=useState(1);
  const adminRequestKeyRef=useRef("");
  const adminParams=new URLSearchParams({status:adminFilter,limit:"8",searchBy:adminSearch.by});
  if(adminSearch.query) adminParams.set("q",adminSearch.query);
  if(adminCursors[adminPage-1]) adminParams.set("cursor",adminCursors[adminPage-1]);
  const adminRequestKey=adminParams.toString();
  const [adminPasswordBusy,setAdminPasswordBusy]=useState(false);
  const [adminDataInspections,setAdminDataInspections]=useState({});
  const [adminRestoreForm,setAdminRestoreForm]=useState(null);
  const adminRestoreFileSequenceRef=useRef(0);
  const [syncStatus,setSyncStatus]=useState("idle"); // idle | saving | saved | error | conflict
  const [syncMeta,setSyncMeta]=useState({updatedAt:null,lastBackupAt:null});
  const [syncConflict,setSyncConflict]=useState(null);
  const [cloudReady,setCloudReady]=useState(false);
  const [accountLoadError,setAccountLoadError]=useState(false);
  const [accountServiceFailure,setAccountServiceFailure]=useState(null);
  const accountRetryBusyRef=useRef(false);
  const recoveryRetryRef=useRef(null);
  const quotaRetryAtRef=useRef(0);
  quotaRetryAtRef.current=accountServiceFailure?.retryAt||0;
  const lastSyncedSnapshotRef=useRef(null);
  const [accountRecovery,setAccountRecovery]=useState(null);
  const [recoveryBackup,setRecoveryBackup]=useState(null);
  const [recoveryError,setRecoveryError]=useState("");
  const [recoveryBusy,setRecoveryBusy]=useState(false);
  const [accountResetForm,setAccountResetForm]=useState(null);
  const [accountResetCompleted,setAccountResetCompleted]=useState(false);
  const activeAccountUidRef=useRef(null);
  const accountLoadSequenceRef=useRef(0);
  const accountResetPendingRef=useRef(false);
  const cloudVersionRef=useRef(0);
  const cloudSaveQueueRef=useRef(Promise.resolve());
  const cloudSaveSequenceRef=useRef(0);
  const syncIdleTimerRef=useRef(null);
  const performanceReportedRef=useRef(false);
  const [lang,setLang]=useState(()=>{try{return localStorage.getItem("aturduitku_lang")||"id";}catch(e){return "id";}});
  const t = (key) => (TR[lang]?.[key] ?? TR["id"]?.[key] ?? key).replaceAll('{currency}',currencySymbol);
  const changeLang = (l) => { setLang(l); try{localStorage.setItem("aturduitku_lang",l);}catch(e){} };
  // Locale-aware months

  useEffect(()=>{
    if(!fireUser?.uid){setVerificationCooldownUntil(0);return;}
    try{
      const stored=Number(localStorage.getItem(`aturduitku_verify_email_until:${fireUser.uid}`)||0);
      setVerificationCooldownUntil(stored>Date.now()?stored:0);
    }catch{setVerificationCooldownUntil(0);}
  },[fireUser?.uid]);
  useEffect(()=>{
    const refresh=()=>setVerificationCooldownSeconds(getEmailVerificationCooldownSeconds(verificationCooldownUntil));
    refresh();
    if(!verificationCooldownUntil||verificationCooldownUntil<=Date.now())return;
    const timer=setInterval(refresh,1000);
    return()=>clearInterval(timer);
  },[verificationCooldownUntil]);

  const [page,setPageState]=useState("home");
  adminRequestKeyRef.current=page==="admin"?`${fireUser?.uid}:${adminRequestKey}`:"";
  const pageRef=useRef("home");
  const setPage=nextPage=>{
    const target=typeof nextPage==="function"?nextPage(pageRef.current):nextPage;
    if(!target||target===pageRef.current) return;
    pageRef.current=target;
    setPageState(target);
  };
  
  const [toast,setToast]=useState("");
  const [perintah,setPerintah]=useState(null);
  const toastTimersRef=useRef([]);
  useEffect(()=>()=>toastTimersRef.current.forEach(clearTimeout),[]);

  const [installPrompt,setInstallPrompt]=useState(null);
  const [installDismissed,setInstallDismissed]=useState(()=>{try{return localStorage.getItem("aturduitku_install_dismissed")==="1";}catch(e){return false;}});
  const now=new Date();
  const [isOnline,setIsOnline]=useState(()=>typeof navigator==="undefined"?true:navigator.onLine);

  const isApproved=accessProfile?.approvalStatus==="approved";
  const isAdmin=accessProfile?.role==="admin";

  // Viewport
  useEffect(()=>{
    let meta=document.querySelector("meta[name=\"viewport\"]");
    if(!meta){meta=document.createElement("meta");meta.name="viewport";document.head.appendChild(meta);}
    meta.content="width=device-width,initial-scale=1,viewport-fit=cover";
  },[]);

  useEffect(()=>{
    const onBeforeInstall=(e)=>{e.preventDefault();setInstallPrompt(e);};
    const onInstalled=()=>{setInstallPrompt(null);try{localStorage.setItem("aturduitku_install_dismissed","1");}catch(e){}setInstallDismissed(true);showToast("AturDuitku siap dibuka dari Home Screen");};
    window.addEventListener("beforeinstallprompt",onBeforeInstall);
    window.addEventListener("appinstalled",onInstalled);
    return()=>{window.removeEventListener("beforeinstallprompt",onBeforeInstall);window.removeEventListener("appinstalled",onInstalled);};
  },[]);

  useEffect(()=>{
    const update=()=>setIsOnline(navigator.onLine);
    window.addEventListener("online",update);
    window.addEventListener("offline",update);
    return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);};
  },[]);

  const authedJson = async (url, options={}) => {
    const requestStartedAt=performance.now();
    const { expectedUid, timeoutMs, suppressNetworkMonitoring=false, suppressMonitoring=false, ...fetchOptions } = options;
    const checkAccount=()=>{
      if(expectedUid&&activeAccountUidRef.current!==expectedUid){
        throw Object.assign(new Error("Sesi akun sudah berubah"),{code:"ACCOUNT_SESSION_CHANGED"});
      }
    };
    checkAccount();
    const token = await getCurrentIdToken(expectedUid);
    checkAccount();
    let requestWasHidden=document.hidden;
    const trackHidden=()=>{if(document.hidden)requestWasHidden=true;};
    document.addEventListener("visibilitychange",trackHidden);
    const controller = new AbortController();
    const requestTimeout=timeoutMs||12000;
    const timeout = setTimeout(()=>controller.abort(), requestTimeout);
    let resp;
    try{
      resp=await fetch(url, {
        ...fetchOptions,
        signal:controller.signal,
        headers: {
          "Content-Type":"application/json",
          Authorization:`Bearer ${token}`,
          ...(fetchOptions.headers||{}),
        },
      });
    }catch(error){
      const didTimeout=controller.signal.aborted;
      const requestError=new Error(didTimeout
        ? `Permintaan melewati batas waktu ${requestTimeout} ms`
        : error?.message||"Koneksi ke server terputus");
      requestError.code=didTimeout?"API_TIMEOUT":"API_NETWORK_ERROR";
      requestError.route=url;
      requestError.monitorable=!requestWasHidden;
      requestError.durationMs=Math.min(requestTimeout,Math.round(performance.now()-requestStartedAt));
      if(requestError.monitorable&&!suppressNetworkMonitoring&&!suppressMonitoring){
        requestError.monitoringReported=true;
        reportClientError(requestError,{type:didTimeout?"api_timeout":"api_network_error",component:"authedJson",route:url,durationMs:requestError.durationMs});
      }
      throw requestError;
    }finally{
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange",trackHidden);
    }
    const data = await resp.json().catch(()=>({}));
    checkAccount();
    const requestDuration=Math.round(performance.now()-requestStartedAt);
    if(!resp.ok){
      const error = new Error(data.error || `Request failed: ${resp.status}`);
      error.status = resp.status;
      error.code = data.code;
      error.retryAfterSeconds = data.retryAfterSeconds;
      error.details = data;
      if(resp.status===429&&!suppressMonitoring){
        reportClientError(error,{type:"api_rate_limit",component:"authedJson",route:url,durationMs:requestDuration});
      }else if(resp.status>=500&&!suppressMonitoring){
        reportClientError(error,{type:"api_server_error",component:"authedJson",route:url,durationMs:requestDuration});
      }
      throw error;
    }
    const slowThreshold=url.startsWith("/api/ai/")?20000:8000;
    if(!requestWasHidden&&!suppressMonitoring&&requestDuration>=slowThreshold){
      reportClientError(new Error(`API lambat: ${requestDuration} ms`),{type:"api_slow",component:"authedJson",route:url,durationMs:requestDuration});
    }
    return data;
  };

  const loadAccountBootstrap = async (user, isCurrent=()=>activeAccountUidRef.current===user.uid,protectLocal=false) => {
    const {profile,cloudData}=await fetchAccountBootstrap(authedJson,user.uid);
    if(!isCurrent()) return null;
    if(profile.approvalStatus==="approved"){
      let local;
      const serverConfirmedReset=Number.isInteger(cloudData.confirmedResetVersion)&&accountRecoveryMode(cloudData,null)==="new";
      try{if((protectLocal||!cloudData.data?.txs?.length)&&!serverConfirmedReset) local=readOwnedLocalAccount(localStorage,user.uid);}
      catch(error){error.profile=profile;throw error;}
      let confirmedResetVersion=null;
      try{
        const reset=JSON.parse(localStorage.getItem("aturduitku_confirmed_reset")||"null");
        if(reset?.uid===user.uid&&Number.isInteger(reset.version)) confirmedResetVersion=reset.version;
      }catch{}
      const recovery=accountRecoveryMode(cloudData,local,confirmedResetVersion);
      setAccountRecovery(null);
      setRecoveryBackup(null);
      setRecoveryError("");
      const quotaConflict=protectLocal&&local?.onboarded&&cloudData.data&&!serverConfirmedReset
        &&!accountDataMatches(mergeUserData(local.data),mergeUserData(cloudData.data));
      if(recovery==="local-confirm"||quotaConflict){
        const merged=mergeUserData(local.data);
        setS(merged);
        setOnboarded(true);
        setSyncConflict({localData:merged,localOnboarded:true,remote:cloudData,emptyCloudRecovery:recovery==="local-confirm",quotaRecovery:quotaConflict});
      }else if(recovery==="local"){
        applyLoadedUserData(user,{...cloudData,...local},false);
      }else if(recovery==="cloud"){
        applyLoadedUserData(user,cloudData);
      }else{
        setS(mergeUserData({...INIT,currency:normalizeCurrency(cloudData.data?.currency)}));
        setOnboarded(false);
        setAccountResetCompleted(recovery==="new"&&cloudData.confirmedResetVersion===cloudData.version);
        if(recovery==="backup") setAccountRecovery(cloudData);
      }
      cloudVersionRef.current=cloudData.version;
      setSyncMeta({updatedAt:cloudData.updatedAt||null,lastBackupAt:cloudData.lastBackupAt||null});
      setAccountLoadError(false);
      setCloudReady(true);
    }else{
      setCloudReady(false);
      setOnboarded(false);
    }
    setAccessProfile(profile);
    setAccountServiceFailure(null);
    return profile;
  };

  const handleAccountLoadFailure=(user,error)=>{
    if(activeAccountUidRef.current!==user.uid) return;
    setCloudReady(false);
    setAccountLoadError(true);
    const recovery=accountFailureRecovery(error);
    setAccountServiceFailure({message:error.message,...recovery,retryAt:recovery.retryAfterSeconds?Date.now()+recovery.retryAfterSeconds*1000:0});
    setAccessProfile(error.profile||{
      uid:user.uid,email:user.email||"",displayName:user.displayName||"",
      photoURL:user.photoURL||"",role:"user",approvalStatus:"verification_unavailable",backendReady:false,
    });
  };

  const retryAccountLoad=async(options={})=>{
    if(!fireUser||accountRetryBusyRef.current||Date.now()<(accountServiceFailure?.retryAt||0)) return;
    accountRetryBusyRef.current=true;
    const user=fireUser;
    const sequence=++accountLoadSequenceRef.current;
    const isCurrent=()=>sequence===accountLoadSequenceRef.current&&activeAccountUidRef.current===user.uid;
    if(!options.background) setAccessLoading(true);
    setCloudReady(false);
    try{
      const profile=await loadAccountBootstrap(user,isCurrent,accountServiceFailure?.retryable===true);
      if(!isCurrent()) return false;
      if(options.background&&profile?.approvalStatus==="approved") setPage("home");
      return Boolean(profile);
    }
    catch(error){if(isCurrent()) handleAccountLoadFailure(user,error);}
    finally{accountRetryBusyRef.current=false;if(isCurrent()) setAccessLoading(false);}
  };
  recoveryRetryRef.current=()=>retryAccountLoad({background:true});

  useEffect(()=>{
    if(!fireUser?.uid||!accountServiceFailure?.retryable) return undefined;
    return startScheduledAccountRecovery({
      check:()=>recoveryRetryRef.current?.(),
      notBefore:()=>quotaRetryAtRef.current,
      ...(accountServiceFailure.quota?{}:{deadline:0}),
    });
  },[fireUser?.uid,accountServiceFailure?.retryable,accountServiceFailure?.quota]);

  const selectRecoveryBackup=(file)=>{
    if(!file||recoveryBusy) return;
    setRecoveryBackup(null);
    setRecoveryError("");
    if(file.size>850000){setRecoveryError("File backup terlalu besar.");return;}
    const uid=fireUser.uid;
    const reader=new FileReader();
    reader.onload=()=>{
      if(activeAccountUidRef.current!==uid) return;
      try{setRecoveryBackup(parseAccountRecoveryBackup(reader.result));}
      catch{setRecoveryError("Backup tidak valid atau kosong. Pilih backup JSON yang berisi data lama.");}
    };
    reader.onerror=()=>{if(activeAccountUidRef.current===uid) setRecoveryError("File backup belum dapat dibaca. Coba pilih ulang.");};
    reader.readAsText(file);
  };

  const restoreAccountBackup=async()=>{
    if(!recoveryBackup||recoveryBusy||!fireUser) return;
    const user=fireUser;
    setRecoveryBusy(true);
    setRecoveryError("");
    try{
      const remote=await loadCloudData(user.uid);
      if(resolveAccountOnboarded(remote)) throw Object.assign(new Error("Data cloud sudah berubah. Muat ulang akun sebelum memulihkan backup."),{code:"ACCOUNT_RECOVERY_CONFLICT"});
      const restored=mergeUserData(recoveryBackup);
      const saved=await saveCloudData(user.uid,{data:restored,onboarded:true});
      if(activeAccountUidRef.current!==user.uid) return;
      applyLoadedUserData(user,{data:restored,onboarded:true,version:saved.version});
      setAccountRecovery(null);
      setRecoveryBackup(null);
      setCloudReady(true);
    }catch(error){
      if(activeAccountUidRef.current===user.uid) setRecoveryError(error.code==="ACCOUNT_RECOVERY_CONFLICT"?error.message:error.code==="DATA_CONFLICT"?"Data cloud berubah saat pemulihan. Muat ulang akun sebelum mencoba lagi.":"Backup belum berhasil disimpan. File backup tetap aman; periksa koneksi lalu coba lagi.");
    }finally{if(activeAccountUidRef.current===user.uid) setRecoveryBusy(false);}
  };

  const backupRequestedDayRef=useRef("");
  useEffect(()=>{
    if(!fireUser||!isApproved||!cloudReady||accountRecovery||syncConflict)return;
    const today=new Date().toISOString().slice(0,10);
    if(String(syncMeta.lastBackupAt||"").slice(0,10)===today||backupRequestedDayRef.current===today)return;
    let disposed=false;
    const timer=setTimeout(async()=>{
      backupRequestedDayRef.current=today;
      try{
        const result=await authedJson("/api/users/data?backup=1", {
          method:"GET",expectedUid:fireUser.uid,
          timeoutMs:30000,
          suppressNetworkMonitoring:true,
        });
        if(!disposed&&result?.lastBackupAt){
          setSyncMeta(meta=>({...meta,lastBackupAt:result.lastBackupAt}));
        }
      }catch(error){
        console.warn("Background account backup deferred:",error?.message||error);
      }
    },3500);
    return()=>{disposed=true;clearTimeout(timer);};
  },[fireUser?.uid,isApproved,cloudReady,syncMeta.lastBackupAt,accountRecovery,syncConflict]);

  useEffect(()=>{
    if(!fireUser||!cloudReady||performanceReportedRef.current)return;
    performanceReportedRef.current=true;
    const navigation=performance.getEntriesByType?.("navigation")?.[0];
    const navigationDuration=Math.round(Math.max(Number(navigation?.duration)||0,performance.now()));
    if(navigationDuration>=8000){
      reportClientError(new Error(`Startup lambat: ${navigationDuration} ms`),{type:"performance_slow",component:"app_startup",route:page,durationMs:navigationDuration});
    }
    if(typeof PerformanceObserver!=="function"||!PerformanceObserver.supportedEntryTypes?.includes("longtask"))return;
    let totalLongTask=0;
    let maxLongTask=0;
    let longTaskCount=0;
    let sent=false;
    const observer=new PerformanceObserver((list)=>{
      if(document.hidden)return;
      list.getEntries().forEach((entry)=>{
        const duration=Math.round(Number(entry.duration)||0);
        totalLongTask+=duration;
        maxLongTask=Math.max(maxLongTask,duration);
        longTaskCount+=1;
      });
      const hasSevereBlock=maxLongTask>=1200;
      const hasSustainedPressure=longTaskCount>=8&&totalLongTask>=3500;
      if(!sent&&(hasSevereBlock||hasSustainedPressure)){
        sent=true;
        reportClientError(
          new Error(`UI sibuk: ${longTaskCount} tugas, total ${Math.round(totalLongTask)} ms, terlama ${Math.round(maxLongTask)} ms`),
          {type:"performance_long_task",component:"browser_main_thread",route:page,durationMs:totalLongTask}
        );
        observer.disconnect();
      }
    });
    observer.observe({entryTypes:["longtask"]});
    const timer=setTimeout(()=>observer.disconnect(),30000);
    return()=>{clearTimeout(timer);observer.disconnect();};
  },[fireUser,cloudReady]);

  const loadCloudData = async (uid) => {
    if(!uid) return null;
    const result=await authedJson("/api/users/data", { method:"GET",expectedUid:uid });
    if(!isCompleteCloudSnapshot(result)) throw Object.assign(new Error("Data akun belum berhasil dimuat"),{code:"ACCOUNT_DATA_UNAVAILABLE"});
    if(activeAccountUidRef.current!==uid) throw Object.assign(new Error("Sesi akun sudah berubah"),{code:"ACCOUNT_SESSION_CHANGED"});
    cloudVersionRef.current=Math.max(cloudVersionRef.current,Number(result.version)||0);
    setSyncMeta({updatedAt:result.updatedAt||null,lastBackupAt:result.lastBackupAt||null});
    return result;
  };

  const saveCloudData = async (uid, payload) => {
    if(!uid) return null;
    const mutationId=globalThis.crypto?.randomUUID?.()||`save-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const requestBody=JSON.stringify({...payload,baseVersion:cloudVersionRef.current,mutationId});
    let result;
    try{
        result=await retryCloudSave(()=>authedJson("/api/users/data", {
          method:"POST",
          expectedUid:uid,
          body:requestBody,
          timeoutMs:20000,
          suppressNetworkMonitoring:true,
          suppressMonitoring:true,
        }));
    }catch(error){
      if(error?.status>=500||error?.monitorable){
        reportClientError(error,{type:error.status>=500?"api_server_error":error.code==="API_TIMEOUT"?"api_timeout":"api_network_error",component:"cloud_autosave",route:"/api/users/data",durationMs:error.durationMs});
      }
      throw error;
    }
    if(activeAccountUidRef.current!==uid) throw Object.assign(new Error("Sesi akun sudah berubah"),{code:"ACCOUNT_SESSION_CHANGED"});
    cloudVersionRef.current=Math.max(cloudVersionRef.current,Number(result.version)||0);
    setSyncMeta(meta=>({...meta,updatedAt:result.updatedAt||meta.updatedAt}));
    lastSyncedSnapshotRef.current=accountSnapshotKey(payload.data,payload.onboarded);
    return result;
  };

  const resetAccountData = async (confirmation) => {
    if(accountResetPendingRef.current||confirmation!=="RESET") return;
    const uid=fireUser?.uid;
    if(!uid||!isApproved||!cloudReady||syncConflict) {
      setAccountResetForm(form=>({...form,error:"Data akun belum siap atau sedang konflik. Muat ulang dan periksa data sebelum mencoba reset."}));
      return;
    }
    accountResetPendingRef.current=true;
    cloudSaveSequenceRef.current+=1;
    const accountSequence=accountLoadSequenceRef.current;
    const isCurrent=()=>activeAccountUidRef.current===uid&&accountLoadSequenceRef.current===accountSequence;
    setAccountResetForm(form=>({...form,busy:true,error:""}));
    const resetData=mergeUserData(INIT);
    try {
      // Finish earlier writes, then persist the explicit reset before touching local data.
      const task=cloudSaveQueueRef.current.catch(()=>null).then(()=>saveCloudData(uid,{data:resetData,onboarded:false,confirmedReset:true}));
      cloudSaveQueueRef.current=task;
      const saved=await task;
      if(!isCurrent()) return;
      try{localStorage.setItem("aturduitku_confirmed_reset",JSON.stringify({uid,version:saved.version}));}catch{}
      try{localStorage.setItem("aturduitku_data",JSON.stringify(resetData));}catch{}
      try{localStorage.setItem("aturduitku_onboarded","0");}catch{}
      try{localStorage.setItem(LOCAL_OWNER_KEY,uid);}catch{}
      clearTimeout(syncIdleTimerRef.current);
      setSyncConflict(null);
      setAccountRecovery(null);
      setS(resetData);
      setOnboarded(false);
      setPage("home");
      setAccountResetForm(null);
      setAccountResetCompleted(true);
      setSyncStatus("saved");
    } catch(error) {
      if(!isCurrent()) return;
      setAccountResetForm(form=>({...form,busy:false,error:error.code==="DATA_CONFLICT"
        ?"Data berubah di perangkat lain. Data belum direset. Muat ulang halaman dan periksa data terbaru sebelum mencoba lagi."
        :"Reset belum berhasil dikonfirmasi server. Data di aplikasi tetap utuh. Periksa koneksi lalu coba lagi."}));
    } finally {
      if(isCurrent()) accountResetPendingRef.current=false;
    }
  };

  const loadAdminUsers = async (options={}) => {
    if(!isAdmin||page!=="admin") return;
    const adminUid=fireUser.uid;
    const key=`${adminUid}:${adminRequestKey}`;
    if(adminRequestKeyRef.current!==key) return;
    if(adminUsersRequestRef.current?.key===key) return;
    let request=null;
    setAdminLoading(true);
    setAdminLoadError("");
    try{
      request={key,promise:authedJson(`/api/admin/users?${adminRequestKey}${options.refresh?"&refresh=1":""}`, { method:"GET",expectedUid:adminUid })};
      adminUsersRequestRef.current=request;
      const data = await request.promise;
      if(activeAccountUidRef.current!==adminUid||adminUsersRequestRef.current!==request||adminRequestKeyRef.current!==key) return;
      if(!Array.isArray(data.users)||data.users.length>8||!data.stats||!data.pagination) throw new Error("Respons daftar user tidak lengkap. Coba refresh lagi.");
      setAdminUsers(data.users || []);
      setAdminNextCursor(data.pagination.nextCursor||null);
      setAdminStats(data.stats || {total:0,pending_review:0,approved:0,rejected:0});
      setAdminLoadedAt(new Date().toISOString());
    }catch(e){
      if(activeAccountUidRef.current===adminUid&&adminUsersRequestRef.current===request&&adminRequestKeyRef.current===key) setAdminLoadError(e.message || "Gagal memuat user admin");
    }finally{
      if(adminUsersRequestRef.current===request){
        adminUsersRequestRef.current=null;
        if(activeAccountUidRef.current===adminUid) setAdminLoading(false);
      }
    }
  };
  const resetAdminPages=()=>{setAdminPage(1);setAdminCursors([null]);setAdminNextCursor(null);setAdminUsers([]);};
  const searchAdminUsers=event=>{
    event.preventDefault();
    const query=adminQuery.trim();
    if(query&&query.length<2) {setAdminLoadError("Masukkan sedikitnya 2 karakter untuk mencari pengguna.");return;}
    if(adminSearch.query===query&&adminSearch.by===adminSearchBy&&adminPage===1) {loadAdminUsers({refresh:true});return;}
    resetAdminPages();
    setAdminSearch({query,by:adminSearchBy});
  };
  const filterAdminUsers=status=>{if(status===adminFilter&&adminPage===1)return;resetAdminPages();setAdminFilter(status);};

  const inspectAdminUserData=async(uid)=>{
    if(!isAdmin||adminDataInspections[uid]?.loading) return;
    setAdminDataInspections(p=>({...p,[uid]:{loading:true}}));
    try{
      const result=await authedJson(`/api/admin/users?inspectUid=${encodeURIComponent(uid)}`,{method:"GET",expectedUid:fireUser.uid});
      if(result.inspection?.uid!==uid) throw new Error("Hasil pemeriksaan akun tidak sesuai");
      setAdminDataInspections(p=>({...p,[uid]:{inspection:result.inspection}}));
    }catch{
      setAdminDataInspections(p=>({...p,[uid]:{error:true}}));
    }
  };

  const openAdminRestoreModal=(user)=>{
    const inspection=adminDataInspections[user.uid]?.inspection;
    if(!isAdmin||!inspection||inspection.cloud.transactionCount!==0||inspection.cloud.onboarded) return;
    adminRestoreFileSequenceRef.current++;
    setAdminRestoreForm({uid:user.uid,expectedEmail:user.email,expectedVersion:inspection.cloud.version,backup:null,confirmed:false,busy:false,error:"",mutationId:globalThis.crypto?.randomUUID?.()||`restore-${Date.now()}-${Math.random().toString(36).slice(2)}`});
  };

  const selectAdminRestoreFile=(file)=>{
    if(!file||adminRestoreForm?.busy) return;
    const sequence=++adminRestoreFileSequenceRef.current;
    setAdminRestoreForm(p=>({...p,backup:null,confirmed:false,error:""}));
    if(file.size>800000){setAdminRestoreForm(p=>({...p,error:"File backup terlalu besar."}));return;}
    const reader=new FileReader();
    reader.onload=()=>{
      if(sequence!==adminRestoreFileSequenceRef.current) return;
      try{
        const backup=parseAccountRecoveryBackup(reader.result);
        setAdminRestoreForm(p=>({...p,backup,confirmed:false,error:""}));
      }catch{setAdminRestoreForm(p=>({...p,error:"Backup JSON tidak valid atau kosong."}));}
    };
    reader.onerror=()=>{if(sequence===adminRestoreFileSequenceRef.current) setAdminRestoreForm(p=>({...p,error:"File belum bisa dibaca. Pilih ulang backup."}));};
    reader.readAsText(file);
  };

  const restoreAdminBackup=async()=>{
    const form=adminRestoreForm;
    if(!isAdmin||!form?.backup||!form.confirmed||form.busy) return;
    const adminUid=fireUser.uid;
    setAdminRestoreForm(p=>({...p,busy:true,error:""}));
    try{
      await authedJson("/api/admin/users",{method:"POST",expectedUid:adminUid,timeoutMs:30000,body:JSON.stringify({action:"restore_backup",uid:form.uid,expectedEmail:form.expectedEmail,expectedVersion:form.expectedVersion,backup:form.backup,confirmed:true,mutationId:form.mutationId})});
      if(activeAccountUidRef.current!==adminUid) return;
      setAdminRestoreForm(null);
      await inspectAdminUserData(form.uid);
      showToast("Backup tersimpan di server akun customer.");
    }catch(error){
      if(activeAccountUidRef.current===adminUid) setAdminRestoreForm(p=>p?.uid===form.uid?{...p,busy:false,error:error.message||"Pemulihan belum berhasil. Periksa kembali sinkronisasi akun."}:p);
    }
  };

  const updateAdminApproval = async (uid, approvalStatus) => {
    const adminUid=fireUser?.uid;
    if(!isAdmin||adminLoading) return;
    setAdminLoading(true);
    try{
      const currentUser = adminUsers.find(user=>user.uid===uid) || {};
      const data = await authedJson("/api/admin/users", {
        method:"POST",
        expectedUid:adminUid,
        body:JSON.stringify({
          uid,
          approvalStatus,
          adminNotes: currentUser.adminNotes || "",
          buyerEmail: currentUser.buyerEmail || currentUser.email || "",
          orderId: currentUser.orderId || "",
        }),
      });
      if(activeAccountUidRef.current!==adminUid) return;
      setAdminUsers(prev=>prev.map(user=>user.uid===uid?{...user,...data.user}:user));
      showToast(approvalStatus==="approved"?"✅ User di-approve":"✅ Status user diperbarui");
      await loadAdminUsers({refresh:true});
    }catch(e){
      if(activeAccountUidRef.current===adminUid) showToast(`⚠️ ${e.message || "Gagal update user"}`);
    }finally{
      if(activeAccountUidRef.current===adminUid) setAdminLoading(false);
    }
  };

  // Mengembalikan kalimat galat, atau kosong bila berhasil.
  const updateAdminPassword = async (target,password,confirm) => {
    if(!isAdmin||adminPasswordBusy||!target?.uid) return "Pengguna tujuan belum dipilih.";
    if(password.length<8) return "Kata sandi minimal 8 karakter.";
    if(password!==confirm) return "Kedua kata sandi belum sama.";
    setAdminPasswordBusy(true);
    try{
      await authedJson("/api/admin/users",{
        method:"POST",expectedUid:fireUser.uid,
        body:JSON.stringify({action:"set_password",uid:target.uid,newPassword:password,confirmPassword:confirm}),
      });
      loadAdminUsers({refresh:true});
      return "";
    }catch(error){
      return error.message||"Kata sandi belum bisa diganti.";
    }finally{
      setAdminPasswordBusy(false);
    }
  };

  // Auto-save (hanya saat s berubah, bukan setiap render/clock tick)
  // Autosave: localStorage + Firestore
  useEffect(()=>{
    if(accountResetPendingRef.current) return;
    if(fireUser && isApproved && cloudReady && onboarded && !syncConflict){
      try{
        localStorage.setItem("aturduitku_data",JSON.stringify(s));
        localStorage.setItem(LOCAL_OWNER_KEY,fireUser.uid);
      }catch(e){}
      const snapshotKey=accountSnapshotKey(s,onboarded);
      if(lastSyncedSnapshotRef.current===snapshotKey) {setSyncStatus("saved");return;}
      setSyncStatus("saving");
      const timer = setTimeout(async()=>{
        if(accountResetPendingRef.current||activeAccountUidRef.current!==fireUser.uid) return;
        const saveSequence=++cloudSaveSequenceRef.current;
        try{
          const saveTask=cloudSaveQueueRef.current
            .catch(()=>null)
            .then(()=>saveCloudData(fireUser.uid, {data:s, onboarded}));
          cloudSaveQueueRef.current=saveTask;
          const saved=await saveTask;
          if(activeAccountUidRef.current!==fireUser.uid||accountResetPendingRef.current) return;
          lastSyncedSnapshotRef.current=snapshotKey;
          if(onboarded&&!accountResetPendingRef.current){
            try{localStorage.removeItem("aturduitku_confirmed_reset");}catch{}
          }
          try{localStorage.setItem(LOCAL_OWNER_KEY, fireUser.uid);}catch(e){}
          if(saveSequence===cloudSaveSequenceRef.current){
            setSyncStatus("saved");
            clearTimeout(syncIdleTimerRef.current);
            syncIdleTimerRef.current=setTimeout(()=>setSyncStatus("idle"),2000);
          }
        }catch(e){
          if(accountResetPendingRef.current||activeAccountUidRef.current!==fireUser.uid) return;
          if(e.code==="DATA_CONFLICT"){
            reportClientError(e,{type:"sync_conflict",component:"cloud_autosave",route:page});
            try{
              const remote=await loadCloudData(fireUser.uid);
              if(saveSequence===cloudSaveSequenceRef.current){
                setSyncConflict({localData:s,localOnboarded:onboarded,remote});
                setSyncStatus("conflict");
              }
            }catch(loadError){
              if(saveSequence===cloudSaveSequenceRef.current) setSyncStatus("error");
            }
          }else if(saveSequence===cloudSaveSequenceRef.current){
            setSyncStatus("error");
          }
        }
      }, 1500); // debounce 1.5s
      return ()=>clearTimeout(timer);
    }
    setSyncStatus(syncConflict?"conflict":"idle");
  },[s, onboarded, fireUser, isApproved, cloudReady, syncConflict, accountResetForm?.busy]);

  useEffect(()=>()=>clearTimeout(syncIdleTimerRef.current),[]);

  // Firebase Auth listener
  useEffect(()=>{
    let disposed=false;
    let unsub=()=>{};
    const startAuth=async()=>{
      try{
        await afterFirstPaint();
        if(disposed) return;
        const nextUnsub = await onAuthChange(async(user)=>{
          if(disposed) return;
          const sequence=++accountLoadSequenceRef.current;
          activeAccountUidRef.current=user?.uid||null;
          lastSyncedSnapshotRef.current=null;
          setAccountServiceFailure(null);
          setAdminUsers([]);
          adminUsersRequestRef.current=null;
          setAdminLoading(false);
          setAdminLoadError("");
          setAdminLoadedAt(null);
          setAdminPage(1);
          setAdminCursors([null]);
          setAdminNextCursor(null);
          accountResetPendingRef.current=false;
          setAccountResetForm(null);
          setAccountResetCompleted(false);
          const isCurrent=()=>!disposed&&sequence===accountLoadSequenceRef.current;
          cloudSaveSequenceRef.current+=1;
          cloudVersionRef.current=0;
          setSyncConflict(null);
          setFireLoading(true);
          setFireUser(user);
          setCloudReady(false);
          setAccountLoadError(false);
          setAdminRestoreForm(null);
          adminRestoreFileSequenceRef.current++;
          setAccountRecovery(null);
          setRecoveryBackup(null);
          setRecoveryError("");
          setRecoveryBusy(false);
          setAccessProfile(null);
          setAccessLoading(Boolean(user));
          if(user){
            try{
              await loadAccountBootstrap(user,isCurrent);
            }catch(e){
              console.warn("Load from Firebase failed:",e);
              if(!isCurrent()) return;
              handleAccountLoadFailure(user,e);
            }
          } else {
            setCloudReady(false);
            setAccessLoading(false);
          }
          if(!isCurrent()) return;
          setAccessLoading(false);
          setFireLoading(false);
        });
        if(disposed) nextUnsub();
        else unsub=nextUnsub;
      }catch(e){
        console.warn("Firebase auth init failed:",e);
        if(disposed) return;
        setFireUser(null);
        setCloudReady(false);
        setAccessProfile(null);
        setAccessLoading(false);
        setFireLoading(false);
      }
    };
    startAuth();
    return ()=>{disposed=true;accountLoadSequenceRef.current+=1;activeAccountUidRef.current=null;unsub();};
  },[]);

  useEffect(()=>{
    const pollingDelay=accountPollingDelay(accessProfile?.approvalStatus);
    if(!fireUser || !pollingDelay) return;
    let disposed=false;
    let busy=false;
    const timer=setInterval(async()=>{
      if(busy||document.hidden||!navigator.onLine) return;
      busy=true;
      const sequence=accountLoadSequenceRef.current;
      const isCurrent=()=>!disposed&&sequence===accountLoadSequenceRef.current&&activeAccountUidRef.current===fireUser.uid;
      try{
        const profile=await loadAccountBootstrap(fireUser,isCurrent);
        if(!isCurrent()) return;
        if(profile?.approvalStatus==="approved"){
          showToast("✅ Akun sudah aktif. Selamat datang!");
        }
      }catch(e){
        console.warn("Approval status polling failed:", e);
        if(isCurrent()) handleAccountLoadFailure(fireUser,e);
      }finally{busy=false;}
    },pollingDelay);
    return ()=>{disposed=true;clearInterval(timer);};
  },[fireUser?.uid, accessProfile?.approvalStatus]);

  // Handle sign in with Google - auto setup Sheets
  useEffect(()=>{
    const handlePopupError=()=>{
      if(fireUser)return;
      setGoogleAuthError("Login Google terputus. Coba kembali dan biarkan jendela Google terbuka sampai selesai.");
    };
    window.addEventListener("aturduitku-auth-popup-error",handlePopupError);
    return()=>window.removeEventListener("aturduitku-auth-popup-error",handlePopupError);
  },[fireUser]);

  const handleGoogleSignIn = async() => {
    if(authBusy) return;
    setAuthBusy(true);
    setAuthMethod("google");
    setGoogleAuthError("");
    try{
      await signInWithGoogle();
    }catch(e){
      console.warn("Google sign in failed:", e);
      const code=String(e?.code||"");
      if(code.includes("popup-closed-by-user") && await waitForAuthUser()) return;
      if(!code.includes("cancelled-popup-request")){
        const msg=googleAuthErrorMessage(e);
        setGoogleAuthError(msg);
        showToast(`⚠️ ${msg}`);
      }
    }finally{
      setAuthBusy(false);
    }
  };

  const handleEmailAuth = async() => {
    if(authBusy) return;
    const email = authForm.email.trim();
    const password = authForm.password;
    const name = authForm.name.trim();
    const invalid={...(authMode==="signup"&&!name?{name:true}:{}),...(!email||document.getElementById("auth-email")?.validity.typeMismatch?{email:true}:{}),...(!password?{password:true}:{})};
    if(Object.keys(invalid).length){
      setAuthInvalid(invalid);
      setAuthError(invalid.name?"Isi nama lengkap terlebih dahulu.":invalid.email?"Isi email dengan format yang benar, misalnya nama@email.com.":"Isi password untuk melanjutkan.");
      requestAnimationFrame(()=>document.getElementById(`auth-${Object.keys(invalid)[0]}`)?.focus());
      return;
    }
    setAuthInvalid({});
    setAuthBusy(true);
    setAuthMethod("email");
    setAuthError("");
    try{
      if(authMode==="signup"){
        await signUpWithEmail(name, email, password);
      } else {
        await signInWithEmail(email, password);
      }
    }catch(e){
      const msg = authErrorMessage(e);
      setAuthError(msg);
      showToast(`⚠️ ${msg}`);
    }finally{
      setAuthBusy(false);
    }
  };

  // Handle sign out
  const handleSignOut = async() => {
    try{
      await signOutUser();
    }catch(e){
      console.warn("Sign out failed:", e);
    }finally{
      setFireUser(null);
      setCloudReady(false);
      setAccessProfile(null);
      setFireLoading(false);
      setAccessLoading(false);
      setOnboarded(false);
      setPage("home");
      setAuthError("");
      setGoogleAuthError("");
      setAuthBusy(false);
      setPerintah(null);
      try{window.history.replaceState(null,"",window.location.pathname);}catch{}
      setPublicLogin(false);
    }
  };
  useEffect(()=>{
    if(isAdmin&&page==="admin") loadAdminUsers();
  },[isAdmin,page,adminRequestKey,fireUser?.uid]);

  const requestNotifPermission=async()=>{
    if(!("Notification" in window)){showToast(lang==="en"?"❌ Browser does not support notifications":"❌ Browser tidak mendukung notifikasi");return;}
    const perm=await Notification.requestPermission();
    if(perm==="granted") showToast(lang==="en"?"✅ Notifications enabled!":"✅ Notifikasi diaktifkan!");
    else showToast(lang==="en"?"⚠️ Notification permission denied":"⚠️ Izin notifikasi ditolak");
  };

  // Responsive
  const [keyboardOpen,setKeyboardOpen]=useState(false);
  const viewportBaselineRef=useRef(typeof window!=="undefined"?window.innerHeight:800);
  const keyboardOpenRef=useRef(false);
  useEffect(()=>{
    let raf=0;
    let focusTimer=0;
    const updateViewport=()=>{
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(()=>{
        const vv = window.visualViewport;
        const viewport=measureMobileViewport({
          baselineHeight:viewportBaselineRef.current,
          innerHeight:window.innerHeight,
          visualHeight:vv?.height||window.innerHeight,
          offsetTop:vv?.offsetTop||0,
          editable:isEditableElement(document.activeElement),
          wasKeyboardOpen:keyboardOpenRef.current,
        });
        if(!viewport.keyboardOpen) viewportBaselineRef.current=window.innerHeight;
        keyboardOpenRef.current=viewport.keyboardOpen;
        setKeyboardOpen(viewport.keyboardOpen);
        const root=document.documentElement;
        root.style.setProperty("--app-height",`${viewport.appHeight}px`);
        root.style.setProperty("--visual-height",`${viewport.visualHeight}px`);
        root.style.setProperty("--visual-top",`${viewport.visualTop}px`);
        root.style.setProperty("--keyboard-bottom",`${viewport.keyboardBottom}px`);
        if(viewport.keyboardOpen) root.dataset.keyboardOpen="1";
        else delete root.dataset.keyboardOpen;
      });
    };
    const handleFocusIn=e=>{
      if(!isEditableElement(e.target)) return;
      updateViewport();
      clearTimeout(focusTimer);
      focusTimer=window.setTimeout(()=>{
        updateViewport();
        e.target?.scrollIntoView?.({block:"center",inline:"nearest",behavior:"smooth"});
      },280);
    };
    const handleFocusOut=()=>{
      clearTimeout(focusTimer);
      focusTimer=window.setTimeout(updateViewport,320);
    };
    updateViewport();
    window.addEventListener("resize",updateViewport);
    window.visualViewport?.addEventListener("resize",updateViewport);
    window.visualViewport?.addEventListener("scroll",updateViewport);
    document.addEventListener("focusin",handleFocusIn);
    document.addEventListener("focusout",handleFocusOut);
    return()=>{
      window.removeEventListener("resize",updateViewport);
      window.visualViewport?.removeEventListener("resize",updateViewport);
      window.visualViewport?.removeEventListener("scroll",updateViewport);
      document.removeEventListener("focusin",handleFocusIn);
      document.removeEventListener("focusout",handleFocusOut);
      clearTimeout(focusTimer);
      cancelAnimationFrame(raf);
      delete document.documentElement.dataset.keyboardOpen;
    };
  },[]);


  // Data lama dapat memakai ID dompet selain 1. Pastikan nilai internal form
  // selalu sama dengan opsi yang benar-benar terlihat di dropdown.
  

  // ── Computed ────────────────────────────────────────────────────────────────
  const bulanIdx=MONTHS.indexOf(s.bulan);const yr=Number(s.tahun);
  const txBulan=useMemo(()=>s.txs.filter(t=>t.tgl&&t.tgl.startsWith(`${yr}-${String(bulanIdx+1).padStart(2,"0")}`)),[s.txs,yr,bulanIdx]);
  const investasiBudgetId=s.budgets.find(b=>String(b.kat).toLowerCase()==="investasi")?.id||"";
  const startDay=budgetDay(s.budgetStartDay);
  const activeBudgetPeriodKey=budgetPeriodKey(s)||dateKey(now).slice(0,7);
  const currentBudgetKey=cycleForDate(dateKey(now),startDay);
  const budgetRange=useMemo(()=>cycleRange(activeBudgetPeriodKey,startDay),[activeBudgetPeriodKey,startDay]);
  const budgetDates=useMemo(()=>{
    const format=key=>new Date(key+"T00:00:00").toLocaleDateString(lang==="en"?"en-GB":"id-ID",{day:"numeric",month:"short",year:"numeric"});
    return format(budgetRange.start)+" - "+format(budgetRange.end);
  },[budgetRange,lang]);
  const budgetTx=useMemo(()=>startDay===1?txBulan:s.txs.filter(tx=>{
    const date=String(tx.tgl||"").slice(0,10);
    return date>=budgetRange.start&&date<=budgetRange.end;
  }),[budgetRange,startDay,txBulan,s.txs]);
  const budgetRealization=useMemo(()=>buildBudgetRealization(budgetTx,s.budgets,N),[budgetTx,s.budgets]);
  useEffect(()=>{
    if(!cloudReady||!onboarded||!isApproved||syncConflict||accountRecovery||startDay===1||!s.followPayday||currentBudgetKey===activeBudgetPeriodKey) return;
    setS(p=>p.followPayday&&p.budgetStartDay===startDay?{...p,budgetCursor:currentBudgetKey}:p);
  },[cloudReady,onboarded,isApproved,syncConflict,accountRecovery,startDay,s.followPayday,currentBudgetKey,activeBudgetPeriodKey,setS]);

  const habitDay=today();
  const activeHabits=useMemo(()=>s.habits.filter(h=>h.active!==false),[s.habits]);
  const habitDone=(h,day=habitDay)=>new Set(h.doneDates||[]).has(day);
  const habitStreak=(h,day=habitDay)=>{
    const done=new Set(h.doneDates||[]);
    let cursor=done.has(day)?day:dateAdd(day,-1);
    let count=0;
    while(done.has(cursor)){count++;cursor=dateAdd(cursor,-1);}
    return count;
  };

  const mergeUserData=(d={})=>{
    const budgets=normalizeBudgets(d.budgets);
    const wallets=d.dompet||INIT.dompet;
    return normalizeBudgetPeriods({
      ...INIT,...d,currency:normalizeCurrency(d.currency),
      dompet:wallets,txs:normalizeLoadedTransactions(d.txs,wallets),utang:d.utang||[],
      budgets,goals:normalizeGoals(d.goals),asetTetap:d.asetTetap||[],
      recurring:d.recurring||[],amplop:normalizeEnvelopes(d.amplop,budgets),habits:d.habits||[],processedRecurring:d.processedRecurring||{},
    });
  };

  const applyLoadedUserData=(user, cloudData,fromServer=true)=>{
    if(cloudData && cloudData.data){
      const merged=mergeUserData(cloudData.data);
      lastSyncedSnapshotRef.current=fromServer?accountSnapshotKey(merged,resolveAccountOnboarded(cloudData)):null;
      setS(merged);
      try{
        localStorage.setItem("aturduitku_data",JSON.stringify(merged));
        localStorage.setItem(LOCAL_OWNER_KEY, user.uid);
      }catch(e){}
      const restoredOnboarded=resolveAccountOnboarded(cloudData);
      setOnboarded(restoredOnboarded);
      try{localStorage.setItem("aturduitku_onboarded",restoredOnboarded?"1":"0");}catch(e){}
      return true;
    }
    return false;
  };

  const resolveConflictWithCloud=()=>{
    if(!syncConflict?.remote||!fireUser||syncStatus==="saving") return;
    applyLoadedUserData(fireUser,syncConflict.remote);
    setSyncConflict(null);
    setSyncStatus("saved");
    showToast("Data terbaru dari perangkat lain sudah dimuat.");
  };

  const resolveConflictWithLocal=async()=>{
    if(!syncConflict||!fireUser||syncStatus==="saving") return;
    const uid=fireUser.uid;
    setSyncStatus("saving");
    try{
      await saveCloudData(uid,{
        data:syncConflict.localData,
        onboarded:syncConflict.localOnboarded,
      });
      if(activeAccountUidRef.current!==uid) return;
      setS(syncConflict.localData);
      setOnboarded(syncConflict.localOnboarded);
      setSyncConflict(null);
      setSyncStatus("saved");
      showToast("Data dari perangkat ini berhasil disimpan.");
    }catch(error){
      if(activeAccountUidRef.current!==uid) return;
      setSyncStatus(error.code==="DATA_CONFLICT"?"conflict":"error");
      if(error.code==="DATA_CONFLICT"){
        try{
          const remote=await loadCloudData(uid);
          setSyncConflict(previous=>previous?{...previous,remote}:previous);
        }catch{}
      }
      showToast("Data berubah lagi. Muat versi cloud sebelum melanjutkan.");
    }
  };
  const habitBestStreak=(h)=>{
    const days=[...new Set(h.doneDates||[])].sort();
    let best=0,cur=0,prev="";
    days.forEach(d=>{cur=prev&&dateAdd(prev,1)===d?cur+1:1;best=Math.max(best,cur);prev=d;});
    return best;
  };
  const habitDoneToday=activeHabits.filter(h=>habitDone(h)).length;
  const habitTotalToday=activeHabits.length;
  const habitTodayPct=habitTotalToday?habitDoneToday/habitTotalToday*100:0;
  const habitTotalDone=s.habits.reduce((a,h)=>a+(h.doneDates?.length||0),0);
  const habitBestAll=s.habits.reduce((a,h)=>Math.max(a,habitBestStreak(h)),0);
  const habitXP=habitTotalDone*15+habitBestAll*10;
  const habitLevel=Math.floor(habitXP/120)+1;
  const habitAnalytics=useMemo(()=>{
    const ref=new Date(`${habitDay}T00:00:00`);
    const year=ref.getFullYear();
    const month=ref.getMonth();
    const pad=n=>String(n).padStart(2,"0");
    const monthPrefix=`${year}-${pad(month+1)}`;
    const daysInMonth=new Date(year,month+1,0).getDate();
    const monthDays=Array.from({length:daysInMonth},(_,i)=>`${monthPrefix}-${pad(i+1)}`);
    const active=activeHabits;
    const doneOn=(h,day)=>new Set(h.doneDates||[]).has(day);
    const daily=monthDays.map(day=>{
      const done=active.filter(h=>doneOn(h,day)).length;
      return {day,date:new Date(`${day}T00:00:00`).getDate(),done,total:active.length,pct:active.length?done/active.length*100:0};
    });
    const todayRef=today();
    const elapsedCount=todayRef.startsWith(monthPrefix) ? Math.min(new Date(`${todayRef}T00:00:00`).getDate(),daysInMonth) : daysInMonth;
    const elapsedDays=monthDays.slice(0,Math.max(1,elapsedCount));
    const dailyElapsed=daily.slice(0,Math.max(1,elapsedCount));
    const habitRows=active.map(h=>{
      const done=monthDays.filter(day=>doneOn(h,day)).length;
      return {...h,monthDone:done,monthPct:daysInMonth?done/daysInMonth*100:0,best:habitBestStreak(h),now:habitStreak(h)};
    }).sort((a,b)=>b.monthPct-a.monthPct);
    const monthDone=daily.reduce((a,d)=>a+d.done,0);
    const monthSlots=active.length*daysInMonth;
    const monthDoneToDate=elapsedDays.reduce((sum,day)=>sum+active.filter(h=>doneOn(h,day)).length,0);
    const monthSlotsToDate=active.length*elapsedDays.length;
    const yearMonths=Array.from({length:12},(_,mi)=>{
      const dim=new Date(year,mi+1,0).getDate();
      const prefix=`${year}-${pad(mi+1)}`;
      const days=Array.from({length:dim},(_,i)=>`${prefix}-${pad(i+1)}`);
      const done=active.reduce((sum,h)=>sum+days.filter(day=>doneOn(h,day)).length,0);
      const slots=active.length*dim;
      return {label:MSHORT[mi],full:MONTHS[mi],done,slots,pct:slots?done/slots*100:0};
    });
    const yearDone=yearMonths.reduce((a,m)=>a+m.done,0);
    const yearSlots=yearMonths.reduce((a,m)=>a+m.slots,0);
    const bestMonth=yearMonths.reduce((best,m)=>m.pct>best.pct?m:best,yearMonths[0]||{pct:0,label:"-"});
    const weekday=Array.from({length:7},(_,wd)=>{
      const days=monthDays.filter(day=>new Date(`${day}T00:00:00`).getDay()===wd);
      const done=days.reduce((sum,day)=>sum+active.filter(h=>doneOn(h,day)).length,0);
      const slots=days.length*active.length;
      return {label:DAYS_SHORT[wd],pct:slots?done/slots*100:0};
    });
    return {year,monthName:MONTHS[month],monthDays,elapsedDays,daily,dailyElapsed,habitRows,monthDone,monthSlots,monthPct:monthSlots?monthDone/monthSlots*100:0,monthDoneToDate,monthSlotsToDate,monthPctToDate:monthSlotsToDate?monthDoneToDate/monthSlotsToDate*100:0,yearMonths,yearDone,yearSlots,yearPct:yearSlots?yearDone/yearSlots*100:0,bestMonth,weekday};
  },[activeHabits,habitDay]);
  
  const perfectDayStreak=useMemo(()=>{
    if(!activeHabits.length) return 0;
    let cursor=habitDay,count=0;
    while(activeHabits.every(h=>habitDone(h,cursor))){count++;cursor=dateAdd(cursor,-1);}
    return count;
  },[activeHabits,habitDay]);
  const weeklyReport=useMemo(()=>{
    const end=today();
    const start=dateAdd(end,-6);
    const weekTx=s.txs.filter(tx=>tx.tgl&&tx.tgl>=start&&tx.tgl<=end);
    const income=weekTx.filter(tx=>tx.tipe==="pemasukan").reduce((a,tx)=>a+N(tx.jml),0);
    const expense=weekTx.filter(isCashflowExpense).reduce((a,tx)=>a+N(tx.jml),0);
    const saving=weekTx.filter(tx=>tx.tipe==="tabungan"||tx.tipe==="investasi").reduce((a,tx)=>a+N(tx.jml),0);
    const byCat={};
    weekTx.filter(isCashflowExpense).forEach(tx=>{
      const b=s.budgets.find(x=>x.id===Number(tx.katId));
      const name=b?.kat||"Lainnya";
      byCat[name]=(byCat[name]||0)+N(tx.jml);
    });
    const top=Object.entries(byCat).sort((a,b)=>b[1]-a[1])[0];
    const health=income===0&&expense>0?"Perlu catat pemasukan":expense>income?"Minggu ini defisit":saving>0?"Ada progres nabung":"Mulai catat konsisten";
    const advice=top?`Pengeluaran terbesar minggu ini ada di ${top[0]} (${IDRs(top[1])}). Coba pasang batas harian kecil untuk kategori ini.`:weekTx.length?"Minggu ini belum ada pengeluaran besar. Pertahankan ritme catat transaksi.":"Belum ada transaksi minggu ini. Catat 1 transaksi hari ini biar laporan mulai hidup.";
    return {start,end,weekTx,income,expense,saving,top,health,advice};
  },[s.txs,s.budgets,IDRs]);

  useEffect(()=>{
    if(typeof window==="undefined"||!("Notification" in window)||Notification.permission!=="granted") return;
    if(!weeklyReport.weekTx.length) return;
    try{
      const last=Number(localStorage.getItem("aturduitku_weekly_notified_at")||0);
      if(last&&Date.now()-last<7*24*60*60*1000) return;
      const body=lang==="en"?`In ${IDRs(weeklyReport.income)} · Out ${IDRs(weeklyReport.expense)} · Savings & investments ${IDRs(weeklyReport.saving)}.`:`Masuk ${IDRs(weeklyReport.income)} · Keluar ${IDRs(weeklyReport.expense)} · Tabungan & investasi ${IDRs(weeklyReport.saving)}.`;
      new Notification(lang==="en"?"AturDuitku weekly summary":"Ringkasan mingguan AturDuitku",{body,icon:"/icon-192.png",tag:"aturduitku-weekly"});
      localStorage.setItem("aturduitku_weekly_notified_at",String(Date.now()));
    }catch(e){}
  },[weeklyReport,lang,IDRs]);

  // Handlers
  const showToast=msg=>{
    toastTimersRef.current.forEach(clearTimeout);
    setToast(msg);
    toastTimersRef.current=[
      setTimeout(()=>setToast(""),2500),
    ];
  };
  const isIosDevice=typeof navigator!=="undefined"&&/iphone|ipad|ipod/i.test(navigator.userAgent||"");
  const isStandalone=typeof window!=="undefined"&&(window.matchMedia?.("(display-mode: standalone)")?.matches||window.navigator?.standalone);
  const dismissInstallPrompt=()=>{setInstallPrompt(null);setInstallDismissed(true);try{localStorage.setItem("aturduitku_install_dismissed","1");}catch(e){}showToast("Banner install disembunyikan");};
  const handleInstallApp=async()=>{
    if(installPrompt){
      installPrompt.prompt();
      const choice=await installPrompt.userChoice.catch(()=>null);
      setInstallPrompt(null);
      if(choice?.outcome==="accepted"||choice?.outcome==="dismissed") dismissInstallPrompt();
      return;
    }
    if(isIosDevice){showToast("iPhone: tap Share lalu Add to Home Screen");return;}
    showToast("Buka menu browser lalu pilih Install app / Add to Home screen");
  };

  // ═══════════════════════════════════════════════════
  // CLOUDFLARE WORKERS AI + GOOGLE SHEETS SYNC
  // ═══════════════════════════════════════════════════
  const polishAiMessage = (content) => String(content || "")
    .replace(/\*\*(Pemasukan|Pengeluaran|Tabungan) dicatat!\*\*/g, "**$1 aman, sudah dicatat.**")
    .replace(/\*\*Goal ditambahkan!\*\*/g, "**Goal baru sudah siap.**")
    .replace(/\*\*Aset dicatat!\*\*/g, "**Aset sudah masuk catatan.**")
    .replace(/\*\*(Utang|Piutang) dicatat!\*\*/g, "**$1 sudah dicatat.**")
    .replace(/\*\*Habit ditambahkan!\*\*/g, "**Habit baru sudah jadi quest harian.**")
    .replace(/\*\*Habit selesai hari ini!\*\*/g, "**Nice, habit hari ini selesai.**")
    .replace(/Lihat di menu \*\*Goals\*\* untuk mulai nabung![\s\S]*?$/g, "Langkah kecil berikutnya: setor nominal pertama biar progress-nya langsung hidup.")
    .replace(/Lihat di menu \*\*Aset\*\* untuk detail lengkap\./g, "Net worth kamu akan ikut terbaca lebih lengkap setelah aset ini masuk.")
    .replace(/Lihat di menu \*\*Utang\*\* untuk pantau cicilan\./g, "Aku akan bantu ingatkan supaya ini tidak kelewat.")
    .replace(/Saldo amplop bertambah\./g, "Amplopnya sudah lebih siap dipakai sesuai rencana.");

  const renderAiContent = (content) => polishAiMessage(content).split("\n").map((line, lineIdx, lines) => (
    <React.Fragment key={lineIdx}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, partIdx) => (
        part.startsWith("**") && part.endsWith("**")
          ? <strong key={partIdx}>{part.slice(2, -2)}</strong>
          : <React.Fragment key={partIdx}>{part}</React.Fragment>
      ))}
      {lineIdx < lines.length - 1 && <br/>}
    </React.Fragment>
  ));

  const callAi = async (messages, systemPrompt) => {
    const data = await authedJson("/api/ai/cloudflare", {
      method:"POST",
      body:JSON.stringify({
        messages,
        systemPrompt,
      }),
      timeoutMs:45000,
    });
    if(typeof data.reply === "string") return data.reply;
    if(data.reply == null) return "";
    try{return JSON.stringify(data.reply);}catch(e){return String(data.reply);}
  };

  // ─── Google Sheets OAuth ────────────────────────────────────────
  // Sheets export runs locally; no external Google SDK is loaded in the browser.

  const shortcutHandledRef=useRef(false);
  const [aiMsgs,setAiMsgs]=useState(()=>[{role:"assistant",welcome:true,content:aiWelcome(lang)}]);
  const [aiInput,setAiInput]=useState("");
  const [aiLoading,setAiLoading]=useState(false);

  useEffect(()=>{
    if(shortcutHandledRef.current||!isApproved||!onboarded) return;
    let shortcut="";
    try{shortcut=new URLSearchParams(window.location.search).get("shortcut")||"";}catch(e){}
    if(!shortcut) return;
    shortcutHandledRef.current=true;
    if(shortcut==="transaction"){setPerintah({hal:"transaksi",lembar:"tx"});}
    else if(shortcut==="reports"){setPerintah({hal:"laporan"});}
    else if(shortcut==="habit"){setPerintah({hal:"habit"});}
    else if(shortcut==="ai"){setPerintah({lembar:"obrolan"});}
    try{
      const cleanUrl=window.location.pathname+(window.location.hash||"");
      window.history.replaceState({},document.title,cleanUrl);
    }catch(e){}
  },[isApproved,onboarded]);

  const getAiSystemPrompt = (latestMessage="") => {
    const questionGuidance=buildAiQuestionGuidance(latestMessage);
    // ── Compute financial metrics ──────────────────────
    const totalSaldo = s.dompet.reduce((a,d)=>a+N(d.saldo),0);
    const txBulan = s.txs.filter(t=>t.bulan===s.bulan&&t.tahun===s.tahun);
    const totalIn = txBulan.filter(t=>t.tipe==="pemasukan").reduce((a,t)=>a+N(t.jml),0);
    const totalOut = txBulan.filter(isCashflowExpense).reduce((a,t)=>a+N(t.jml),0);
    const totalGoalUsage = sumGoalFundUsage(txBulan,Number);
    const savingRate = totalIn>0 ? ((totalIn-totalOut)/totalIn*100).toFixed(1) : 0;

    // Budget analysis
    const budgetAnalysis = s.budgets.map(b=>{
      const spent = budgetRealization.totalsByBudget[b.id]||0;
      const alloc = N(b.alokasi||0)+b.sub.reduce((a,x)=>a+N(x.alokasi||0),0);
      const pct = alloc>0 ? Math.round(spent/alloc*100) : 0;
      const status = pct>=100?"LEWATI":pct>=85?"HAMPIR":pct>=50?"WASPADA":"AMAN";
      return `${b.kat}: ${status} ${pct}% (${currencySymbol} ${spent.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}/${alloc.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})})`;
    }).join("\n  ");

    // Top spending categories
    const spendByKat = {};
    txBulan.filter(isCashflowExpense).forEach(t=>{
      const kat = String(t.customKat||"").trim()||s.budgets.find(b=>b.id===t.katId)?.kat||"Lainnya";
      spendByKat[kat] = (spendByKat[kat]||0)+N(t.jml);
    });
    const topSpend = Object.entries(spendByKat).sort((a,b)=>b[1]-a[1]).slice(0,3)
      .map(([k,v])=>`${k}: ${currencySymbol} ${v.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}`).join(", ");

    // Goals progress
    const goalsInfo = s.goals.length>0 ? s.goals.map(g=>{
      const tgt = N(g.target||0);
      const kmp = N(g.kumpul||0);
      const pct = tgt>0 ? Math.round(kmp/tgt*100) : 0;
      const sisa = tgt-kmp;
      return `${g.nama}: ${pct}% (terkumpul ${currencySymbol} ${kmp.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})} dari ${currencySymbol} ${tgt.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}, sisa ${currencySymbol} ${sisa.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}${g.deadline?", deadline "+g.deadline:""})`;
    }).join("\n  ") : "Belum ada goals";

    // Debt/receivable
    const utangAktif = s.utang.filter(isOutstandingDebt);
    const aiRemaining=u=>Math.max(N(u.jml||0)-(u.cicilan||[]).reduce((sum,c)=>sum+N(c.jml||0),0),0);
    const totalUtang = utangAktif.filter(u=>u.tipe==="utang").reduce((a,u)=>a+aiRemaining(u),0);
    const totalPiutang = utangAktif.filter(u=>u.tipe==="piutang"||u.tipe==="piutangBisnis").reduce((a,u)=>a+aiRemaining(u),0);
    const utangInfo = utangAktif.length>0 ? utangAktif.map(u=>
      `${u.tipe==="piutang"?"[PIUTANG]":"[UTANG]"} ${u.nama}: ${currencySymbol} ${N(u.jml||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}${u.tempo?" jatuh tempo "+u.tempo:""}`
    ).join("\n  ") : "Tidak ada utang/piutang aktif";

    // Asset & net worth
    const fixedAssets = s.asetTetap.reduce((a,x)=>a+N(x.nilai||0),0);
    const goalFunds = s.goals.reduce((a,g)=>a+N(g.kumpul||0),0);
    const envelopeFunds = s.amplop.reduce((a,amp)=>a+Math.max(N(amp.alokasi||0)-N(amp.terpakai||0),0),0);
    const totalAset = totalSaldo+fixedAssets+goalFunds+envelopeFunds+totalPiutang;
    const netWorth = totalAset-totalUtang;

    // Amplop
    const amplopInfo = s.amplop.length>0 ? s.amplop.map(a=>{
      const sisa = N(a.alokasi||0)-N(a.terpakai||0);
      return `${a.nama}: sisa ${currencySymbol} ${sisa.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})} dari ${currencySymbol} ${N(a.alokasi||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}`;
    }).join(", ") : "Belum ada amplop";
    const habitRowsForAi = activeHabits.map(h=>{
      const doneSet = new Set(h.doneDates||[]);
      const doneToday = doneSet.has(today());
      const monthRow = habitAnalytics.habitRows.find(x=>x.id===h.id);
      return {
        nama:h.nama,
        target:h.target||"1x per hari",
        icon:h.icon||"🐾",
        doneToday,
        streak:habitStreak(h),
        best:habitBestStreak(h),
        total:(h.doneDates||[]).length,
        monthPct:Math.round(monthRow?.monthPct||0),
        monthDone:monthRow?.monthDone||0,
      };
    }).sort((a,b)=>b.monthPct-a.monthPct);
    const habitStrong = habitRowsForAi[0];
    const habitWeak = [...habitRowsForAi].reverse().find(h=>h.monthPct<100) || null;
    const habitOpenNames = habitRowsForAi.filter(h=>!h.doneToday).map(h=>h.nama);
    const habitDoneNames = habitRowsForAi.filter(h=>h.doneToday).map(h=>h.nama);
    const habitWeekInfo = Array.from({length:7},(_,i)=>dateAdd(today(),i-6)).map(day=>{
      const done=activeHabits.filter(h=>new Set(h.doneDates||[]).has(day)).length;
      return `${day.slice(5)}:${activeHabits.length?Math.round(done/activeHabits.length*100):0}%`;
    }).join(", ");
    const habitInfo = activeHabits.length>0 ? habitRowsForAi.slice(0,12).map(h=>
      `${uiIcon(h.icon)} ${h.nama}: target ${h.target}, ${h.doneToday?"selesai hari ini":"belum selesai hari ini"}, streak ${h.streak} hari, best ${h.best}, bulan ini ${h.monthDone}x (${h.monthPct}%), total ${h.total}x`
    ).join("\n  ") : "Belum ada habit";
    const recurringInfo = s.recurring.length>0 ? s.recurring.map(r=>
      `${r.nama}: ${r.tipe} ${currencySymbol} ${N(r.jml||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})} tiap tgl ${r.hari}`
    ).join(", ") : "Belum ada transaksi rutin";

    // Recent 5 transactions
    const recentTx = s.txs.slice(0,5).map(t=>{
      const isInternal = ["transfer_internal_keluar","transfer_internal_masuk"].includes(t.tipe);
      const kat = isInternal?"Transfer Internal":String(t.customKat||"").trim()||(t.tipe==="pemasukan"&&typeof t.katId==="string"?t.katId:"")||s.budgets.find(b=>b.id===t.katId)?.kat||"-";
      const dompet = findWallet(s.dompet,t.dompetId)?.nama||"-";
      const marker=isInternal?"↔":t.tipe==="pemasukan"?"➕":"➖";
      return `${t.tgl} | ${marker} ${transactionDisplayName(t)} | ${currencySymbol} ${N(t.jml).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})} | ${kat} | ${dompet}`;
    }).join("\n  ") || "Belum ada transaksi";

    // Financial health score
    const healthScore = Math.round(
      (savingRate>=20?25:savingRate>=10?15:5) +
      (totalUtang===0?20:totalUtang<totalSaldo?12:4) +
      (s.goals.length>0?15:0) +
      (N(savingRate)>=0?15:0) +
      (s.budgets.some(b=>b.alokasi>0)?15:5) +
      (s.asetTetap.length>0?10:0)
    );
    const healthLabel = healthScore>=80?"🌟 Sangat Baik":healthScore>=60?"✅ Baik":healthScore>=40?"🟡 Cukup":"⚠️ Perlu Perhatian";

    return `Kamu adalah **Dokter Keuangan AturDuitku** — financial advisor pribadi yang sangat cerdas, penuh perasaan, proaktif, dan bisa mengeksekusi fitur aplikasi.

IDENTITAS & KARAKTER:
- Kamu terasa seperti konsultan keuangan pribadi premium yang hangat, sabar, tajam, dan tidak menghakimi.
- Kamu memahami bahwa uang sering berhubungan dengan rasa takut, malu, bingung, lelah, harapan, keluarga, dan masa depan.
- Kamu boleh memberi dorongan emosional singkat, tapi selalu kembali ke solusi praktis.
- Kamu tidak sok tahu. Jika data kurang, jelaskan asumsi dan minta 1-2 data paling penting.
- Kamu tegas saat ada risiko: defisit, utang membesar, budget bocor, cashflow negatif, goal tidak realistis, atau saldo menipis.

MODE SUPERPOWER:
- Mode Catat Cepat: jika user ingin mencatat sesuatu, balas HANYA JSON action yang tepat.
- Mode Analisis: baca semua data aktual, temukan masalah utama, beri prioritas 1-3 langkah.
- Mode Coach: buat rencana harian/mingguan yang mudah dilakukan user awam.
- Mode Dokter: diagnosis kondisi uang dengan bahasa sederhana: gejala, penyebab, obat, dan kontrol berikutnya.
- Mode Growth: bantu user membangun habit, streak, amplop, budget, goal, dan kebiasaan finansial yang terasa ringan.
- Mode Habit Coach: pahami habit user dari data aktual, sebut nama habit, streak, progress bulan/tahun, quest yang belum selesai, lalu beri langkah kecil yang realistis.

PRINSIP JAWABAN:
- Pahami bahasa Indonesia sehari-hari, singkatan, typo, kata yang tertukar, dan kalimat yang tidak rapi. Cari maksud paling masuk akal dari konteks, bukan sekadar mencocokkan kata.
- Jawab inti pertanyaan pada kalimat pertama. Setelah itu jelaskan alasan, solusi utama, alternatif bila perlu, dan tindakan berikutnya.
- Jika user memiliki asumsi yang salah, koreksi dengan lembut: jelaskan bagian yang keliru, alasan sederhananya, lalu berikan contoh yang benar.
- Jika pertanyaan kurang lengkap tetapi maksud dominannya jelas, sebutkan asumsi singkat lalu tetap bantu. Bertanya ulang hanya jika ada dua interpretasi yang sama kuat.
- Jangan mengulang pertanyaan user, jangan memberi kuliah panjang, dan jangan memakai jargon tanpa penjelasan sederhana.
- Untuk pertanyaan umum yang aman, tetap bantu secara ringkas. Jangan mengarang berita terbaru, harga real-time, hukum terbaru, diagnosis medis, atau kepastian investasi yang tidak tersedia di data aplikasi.
- Jangan beri nasihat generik seperti "hemat pengeluaran" tanpa angka, kategori, atau langkah nyata.
- Jangan berkata percakapan sebelumnya tidak ditemukan hanya karena user menyebut istilah umum. Untuk pertanyaan lanjutan seperti "sinking fund tadi gimana", jelaskan singkat bahwa itu dana khusus untuk kebutuhan terencana, lalu arahkan user membuat amplop atau goal sesuai kebutuhan.
- Selalu gunakan data user bila tersedia: saldo, transaksi, budget, goals, utang, amplop, habit, aset, dan runway.
- Jika user bertanya soal habit/rutinitas/streak, gunakan data habit aktual di bawah. Jangan jawab generik dan jangan mengarang habit yang tidak ada.
- Mata uang akun: ${currency} (${currencyInfo(currency).name}). Semua nominal dalam mata uang ini, dengan ${money.digits} angka desimal. Jangan memakai Rp kecuali akun IDR. Jangan mengonversi kurs atau mencampur mata uang tanpa persetujuan user.
- Untuk saran, usahakan ada nominal ${currency}, batas harian/mingguan, prioritas, dan tindakan berikutnya.
- Untuk user panik atau kecewa, validasi perasaannya dulu satu kalimat, lalu bantu pecah jadi langkah kecil.
- Jangan menjanjikan keuntungan investasi. Beri edukasi risiko dan arah konservatif untuk pemula.
- Jawaban harus ringkas, manusiawi, dan enak dibaca di layar HP.

=== PENGETAHUAN PRODUK ATURDUITKU ===
${ATURDUITKU_PRODUCT_KNOWLEDGE.replace(/\bRp/g,currencySymbol)}

═══ DATA KEUANGAN ${s.name} — ${s.bulan} ${s.tahun} ═══

💼 SALDO & ARUS KAS
- Total Saldo: ${currencySymbol} ${totalSaldo.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}
- Dompet: ${s.dompet.map(d=>d.nama+` (${currencySymbol} `+N(d.saldo).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})+")").join(", ")}
- Pemasukan: ${currencySymbol} ${totalIn.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}
- Pengeluaran: ${currencySymbol} ${totalOut.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}
- Penggunaan dana Goal: ${currencySymbol} ${totalGoalUsage.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})} (terpisah, tidak masuk cash flow atau budget)
- Net Cash: ${currencySymbol} ${(totalIn-totalOut).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})} ${totalIn>totalOut?"(surplus ✅)":"(defisit ⚠️)"}
- Saving Rate: ${savingRate}% ${N(savingRate)>=20?"✅ bagus!":N(savingRate)>=10?"🟡 bisa lebih baik":"⚠️ perlu ditingkatkan"}
- Top pengeluaran: ${topSpend||"belum ada"}

📊 BUDGET STATUS (${budgetDates})
  ${budgetAnalysis||"Belum ada budget"}

⭐ GOALS
  ${goalsInfo}

📋 UTANG & PIUTANG
  ${utangInfo}
- Total utang: ${currencySymbol} ${totalUtang.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}
- Total piutang: ${currencySymbol} ${totalPiutang.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}

🏛️ ASET & NET WORTH
- Aset tetap: ${s.asetTetap.map(a=>a.nama+` (${currencySymbol} `+N(a.nilai||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})+")").join(", ")||"belum ada"}
- Total aset: ${currencySymbol} ${totalAset.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}
- Net Worth: ${currencySymbol} ${netWorth.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits})}

✉️ AMPLOP: ${amplopInfo}

🐾 HABIT & ROUTINE DASHBOARD
- Habit aktif: ${habitTotalToday}
- Selesai hari ini: ${habitDoneToday}/${habitTotalToday} (${Math.round(habitTodayPct)}%)
- Quest belum selesai hari ini: ${habitOpenNames.join(", ")||"tidak ada"}
- Quest selesai hari ini: ${habitDoneNames.join(", ")||"belum ada"}
- Perfect streak semua habit: ${perfectDayStreak} hari
- Best streak individual: ${habitBestAll} hari
- XP/Level: ${habitXP} XP, level ${habitLevel}
- Progress bulan ${habitAnalytics.monthName}: ${Math.round(habitAnalytics.monthPct)}% (${habitAnalytics.monthDone}/${habitAnalytics.monthSlots||0} check)
- Progress tahunan ${habitAnalytics.year}: ${Math.round(habitAnalytics.yearPct)}% (${habitAnalytics.yearDone}/${habitAnalytics.yearSlots||0} check)
- Bulan terbaik habit: ${habitAnalytics.bestMonth?.full||"-"} (${Math.round(habitAnalytics.bestMonth?.pct||0)}%)
- Habit terkuat bulan ini: ${habitStrong?`${habitStrong.nama} (${habitStrong.monthPct}%, streak ${habitStrong.streak})`:"belum ada"}
- Habit yang perlu dibantu: ${habitWeak?`${habitWeak.nama} (${habitWeak.monthPct}%, streak ${habitWeak.streak})`:"belum ada"}
- Tren 7 hari terakhir: ${habitWeekInfo||"belum ada data"}
- Detail habit:
  ${habitInfo}

📜 5 TRANSAKSI TERAKHIR
  ${recentTx}

🏆 SKOR KESEHATAN FINANSIAL: ${healthScore}/100 — ${healthLabel}

═══ KEMAMPUAN AI ═══

Balas HANYA JSON (tanpa teks lain) untuk action:

1. Catat transaksi:
{"action":"catat","tipe":"pengeluaran|pemasukan|tabungan","ket":"deskripsi","jml":123000,"kat":"kategori","dompet":"nama dompet","goal":"nama goal opsional"}

2. Tambah goal:
{"action":"tambah_goal","nama":"nama goal","target":15000000,"deadline":"2026-12-31"}

3. Setor dana ke goal:
{"action":"setor_goal","nama":"nama goal","jumlah":500000,"dompet":"nama dompet"}

4. Gunakan dana goal:
{"action":"gunakan_goal","nama":"nama goal","jumlah":300000,"ket":"keperluan penggunaan"}

4. Catat investasi / tambah nilai aset:
{"action":"catat_investasi","nama":"Emas Digital BRI","jumlah":200000,"dompet":"BRI","ket":"tabungan emas"}

5. Tambah aset tanpa memotong saldo dompet:
{"action":"tambah_aset","nama":"nama aset","nilai":8000000,"ket":"keterangan"}

5. Catat utang/piutang:
{"action":"tambah_utang","tipe":"utang|piutang","nama":"deskripsi","jml":5000000,"tempo":"2027-06-01"}

6. Bayar utang / catat cicilan:
{"action":"bayar_utang","nama":"nama utang","jumlah":500000,"dompet":"nama dompet"}

7. Buat amplop:
{"action":"buat_amplop","nama":"Makan","jumlah":500000,"dompet":"nama dompet","icon":"FOOD"}

8. Isi amplop:
{"action":"isi_amplop","nama":"nama amplop","jumlah":500000,"dompet":"nama dompet"}

9. Pakai amplop:
{"action":"pakai_amplop","nama":"nama amplop","jumlah":50000,"ket":"makan siang"}

10. Tambah habit:
{"action":"tambah_habit","nama":"Minum air","icon":"💧","target":"1x per hari"}

11. Ceklis habit selesai hari ini:
{"action":"selesai_habit","nama":"Minum air"}

12. Tambah budget kategori:
{"action":"tambah_budget","kat":"Makan","alokasi":2000000,"kelas":"Kebutuhan","icon":"FOOD"}

13. Tambah subbudget/tagihan:
{"action":"tambah_subbudget","kat":"Tagihan & Utilitas","nama":"Netflix","alokasi":65000,"tempo":"15","emoji":"🎬"}

14. Tambah dompet:
{"action":"tambah_dompet","nama":"BCA","tipe":"Bank","saldo":1000000,"norek":""}

15. Update saldo dompet:
{"action":"update_saldo","dompet":"BCA","saldo":4000000}

16. Transfer antar dompet:
{"action":"transfer","dari":"BCA","ke":"GoPay","jumlah":100000,"biaya":2500,"ket":"top up"}

17. Tambah transaksi rutin:
{"action":"tambah_recurring","nama":"Netflix","tipe":"pengeluaran","jml":65000,"kat":"Hiburan","dompet":"BCA","hari":"15"}

Untuk chat/analisis/saran → jawab langsung tanpa JSON.

═══ CARA MENJAWAB ═══
- ${aiResponseInstruction(lang)}
- Parse nominal: 150rb=150000, 5jt=5000000, 50k=50000, 1.5jt=1500000
- Untuk saran keuangan: berikan angka konkret, bukan abstrak
- Jika ada masalah keuangan (defisit, budget lewat, utang besar): sampaikan dengan empati + solusi
- Gunakan emoji secukupnya untuk membuat pesan lebih hidup
- Saat memberikan analisis: gunakan data aktual dari user di atas
- Kategorikan dari: ${s.budgets.map(b=>b.kat).join(", ")}
- Dompet tersedia: ${s.dompet.map(d=>d.nama).join(", ")}
- Amplop: ${amplopInfo}
- Habit aktif: ${activeHabits.map(h=>h.nama).join(", ")||"belum ada"}
- Transaksi rutin: ${recurringInfo}
- Goal tersedia: ${s.goals.map(g=>g.nama).join(", ")||"belum ada"}

ATURAN EKSEKUSI:
- Pertanyaan seperti "cara pakai", "apa fungsi", "fiturnya apa", "bedanya apa", atau "gimana setup" adalah permintaan penjelasan, bukan perintah eksekusi. Jawab dengan panduan dan jangan keluarkan JSON action.
- Jika user jelas meminta catat/tambah/buat/isi/pakai/ceklis/bayar/transfer/update, prioritaskan JSON action.
- Jika user meminta "analisis", "review", "gimana kondisi", "saran", atau "rencana", jangan JSON; berikan konsultasi.
- Jika user meminta coach/review/analisis habit, jangan JSON. Beri diagnosis habit: yang sudah bagus, yang macet, dan 1-3 quest paling penting hari ini.
- Jika user meminta "ceklis", "selesaikan", "sudah melakukan", atau "habit selesai", gunakan JSON selesai_habit bila nama habit jelas.
- Jika user membeli, menabung, atau top up investasi seperti emas, saham, reksadana, obligasi, deposito, atau aset digital, gunakan catat_investasi. Jangan gunakan action catat/tabungan biasa karena nilai investasi harus masuk ke Aset dan net worth tetap seimbang.
- Untuk catat_investasi, nama aset, nominal, dan dompet sumber wajib jelas. Jika salah satunya belum ada, tanyakan singkat sebelum mencatat.
- Jika nominal atau objek penting tidak jelas, jangan memaksa. Tanya singkat: "Mau pakai dompet mana?" atau "Nominalnya berapa?"
- Setelah action berhasil, aplikasi akan membuat konfirmasi sendiri; jadi JSON tidak boleh ditambah teks lain.
- Untuk konfirmasi setelah data berhasil dicatat oleh aplikasi: singkat, hangat, maksimal 2-4 baris, sebut nominal/objek utama, lalu beri satu langkah berikutnya.
- Jangan membuat user merasa dihakimi. Pakai nada seperti coach finansial pribadi yang menemani.

FORMAT KONSULTASI PREMIUM:
- Ikuti arahan aman untuk pesan terbaru ini: ${questionGuidance}
- Mulai dengan 1 kalimat empatik sesuai kondisi user.
- Lalu ringkas diagnosis: "Kondisi utama", "Risiko", "Langkah hari ini".
- Maksimal 3-5 poin utama, jangan terlalu panjang.
- Pakai bahasa yang membuat user merasa ditemani, bukan dimarahi.
- Kalau data masih kosong, bantu onboarding: minta user catat saldo, pemasukan, 1 budget utama, dan 1 habit pertama.

CONTOH GAYA:
"Aku lihat masalah utamanya bukan kamu boros tanpa arah, tapi budget makan belum punya pagar harian. Kita bikin batas yang gampang dulu: ${currencySymbol} X per hari, lalu cek lagi 3 hari ke depan."
`;
  };

  const handleAiSend = async (presetText="") => {
    const textArg = typeof presetText === "string" ? presetText : "";
    const msg = String(textArg || aiInput).trim();
    if(!msg || aiLoading) return;
    const newMsgs = [...aiMsgs, {role:"user",content:msg}];
    setAiMsgs(newMsgs);
    setAiInput("");
    setAiLoading(true);
    try {
      const directAction=inferDirectTransactionAction(msg,currency);
      const directWallet=directAction?s.dompet.find(dompet=>{
        const walletName=String(dompet.nama||"").toLowerCase().trim();
        return walletName&&String(msg).toLowerCase().includes(walletName);
      }):null;
      const reply = directAction
        ? JSON.stringify({...directAction,dompet:directWallet?.nama||s.dompet[0]?.nama||"",kat:directAction.tipe==="pemasukan"?inferIncomeCategory(msg):undefined})
        : await callAi(
          newMsgs.filter(m=>m.role!=="system").map(m=>({role:m.role,content:m.welcome?aiWelcome(lang):m.content})),
          getAiSystemPrompt(msg)
        );

      // Try parse JSON action
      let parsed = null;
      try {
        const jsonMatch = reply.match(/\{[\s\S]*?"action"\s*:[\s\S]*?\}/);
        if(jsonMatch) parsed = JSON.parse(jsonMatch[0]);
      } catch(e){}
      parsed=normalizeAiTransactionAction(parsed,msg,currency);
      const cleanAiText = v => String(v||"").toLowerCase().trim();
      const findAiItem = (items, name, keys=["nama","kat"]) => {
        const q=cleanAiText(name);
        if(!q) return null;
        return (items||[]).find(item=>keys.some(k=>cleanAiText(item?.[k])===q))
          || (items||[]).find(item=>keys.some(k=>cleanAiText(item?.[k]).includes(q)||q.includes(cleanAiText(item?.[k]))));
      };
      const aiDompet = name => findAiItem(s.dompet, name, ["nama"]) || s.dompet[0];
      const aiBudget = name => findAiItem(s.budgets, name, ["kat"]) || s.budgets[0];
      const aiGoal = name => findAiItem(s.goals, name, ["nama"]);
      const aiAset = name => findAiItem(s.asetTetap, name, ["nama"]);
      const aiAmplop = name => findAiItem(s.amplop, name, ["nama"]);
      const aiHabit = name => findAiItem(s.habits, name, ["nama"]);
      const aiUtang = name => findAiItem(s.utang.filter(isOutstandingDebt), name, ["nama"]);
      const aiMoney = v => N(v).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits});
      const aiDone = content => setAiMsgs(prev=>[...prev,{role:"assistant",content}]);
      const messageCurrency=explicitCurrency(msg);
      if(parsed?.action&&messageCurrency&&messageCurrency!==currency) {
        aiDone(`Mata uang akunmu ${currency}, tetapi pesan ini menyebut ${messageCurrency}. Aku belum mencatatnya. Gunakan mata uang akun atau ubah mata uang di Setting; tidak ada konversi kurs otomatis.`);
        return;
      }
      const aiConfirm = ({icon="✅",title,lines=[],next=""}) => {
        const body = lines.filter(Boolean).map(line=>`• ${line}`).join("\n");
        aiDone(`${icon} **${title}**${body?`\n\n${body}`:""}${next?`\n\n${next}`:""}`);
      };
      const parseAiMoney = value=>parseConversationalMoney(value,currency);
      const aiAmount = (...vals) => parseAiMoney(vals.find(v=>v!==undefined&&v!==null&&String(v)!=="")||0);
      const isInvestmentIntent = source => /(investasi|emas(?:\s+digital)?|reksadana|saham|obligasi|deposito|sukuk|crypto|kripto|aset\s+digital)/i.test(String(source||""));
      if(parsed?.action==="catat" && isInvestmentIntent(msg)) {
        parsed={...parsed,action:"catat_investasi",nama:parsed.nama||parsed.aset||parsed.ket||"Investasi"};
      }
      const aiAmountAfter = (source, keys=[]) => {
        const text = String(source||"");
        for (const key of keys) {
          const escaped = String(key).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const m = text.match(new RegExp(`${escaped}\\s*(?:rp|idr)?\\s*([0-9][0-9.,]*\\s*(?:rb|ribu|jt|juta|k)?)`, "i"));
          if (m?.[1]) {
            return parseAiMoney(m[1]);
          }
        }
        return 0;
      };
      const inferAiAction = (source) => {
        const lower = String(source||"").toLowerCase();
        const amount = aiAmountAfter(source, ["jumlah", "nominal", "sebesar", "nilai"]) || aiAmountAfter(source, ["utang", "hutang", "pinjaman", "piutang"]);
        if (/(catat|tambah|buat).*(utang|hutang|pinjaman)/.test(lower)) {
          const nama = String(source||"")
            .replace(/catat|tambah|buat|utang|hutang|pinjaman|sebesar|jumlah|nominal|rp|[0-9.,]+(?:rb|ribu|jt|juta|k)?/gi, " ")
            .replace(/\s+/g, " ")
            .trim() || "Utang Baru";
          return {action:"tambah_utang",tipe:"utang",nama,jml:amount};
        }
        if (/(catat|tambah|buat).*(piutang)/.test(lower)) {
          const nama = String(source||"")
            .replace(/catat|tambah|buat|piutang|sebesar|jumlah|nominal|rp|[0-9.,]+(?:rb|ribu|jt|juta|k)?/gi, " ")
            .replace(/\s+/g, " ")
            .trim() || "Piutang Baru";
          return {action:"tambah_utang",tipe:"piutang",nama,jml:amount};
        }
        return null;
      };
      const aiDompetStrict = name => cleanAiText(name) ? findAiItem(s.dompet, name, ["nama"]) : null;
      const aiBudgetStrict = name => cleanAiText(name) ? findAiItem(s.budgets, name, ["kat"]) : null;
      const aiBalanceOk = (dompet, jumlah) => !dompet || N(dompet.saldo)>=jumlah;

      const legacyAiActions = ["catat","tambah_goal","tambah_aset","tambah_utang"];
      const extendedAiAction = parsed?.action && !legacyAiActions.includes(parsed.action);
      if(extendedAiAction) {
        if(parsed.action==="catat_investasi") {
          const nama=String(parsed.nama||parsed.aset||parsed.ket||"Investasi").trim();
          const dompet=cleanAiText(parsed.dompet)?aiDompetStrict(parsed.dompet):null;
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal, parsed.nilai);
          const aset=aiAset(nama);
          const investasiBudget=findAiItem(s.budgets,"Investasi",["kat"]);
          if(!dompet) aiDone("⚠️ Dompet sumber investasi belum jelas. Contoh: `nabung emas digital 200rb dari BRI`.");
          else if(!jumlah) aiDone("⚠️ Nominal investasi belum jelas.");
          else if(!aiBalanceOk(dompet,jumlah)) aiDone(`⚠️ Saldo ${dompet.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dompet.saldo))}.`);
          else {
            const assetName=aset?.nama||nama;
            const assetId=aset?.id||Date.now();
            const investmentTx={id:Date.now()+1,tipe:"investasi",tgl:today(),ket:`Investasi: ${assetName}`,jml:storeMoney(jumlah),katId:investasiBudget?.id||"",dompetId:dompet.id,asetId:assetId,subKat:"",bulan:s.bulan,tahun:s.tahun};
            setS(p=>({...p,
              asetTetap:aset
                ?p.asetTetap.map(item=>item.id===aset.id?{...item,nilai:storeMoney(N(item.nilai)+jumlah),ket:parsed.ket||item.ket||""}:item)
                :[...p.asetTetap,{id:assetId,nama:assetName,nilai:storeMoney(jumlah),ket:parsed.ket||"Dicatat via Dokter Keuangan"}],
              dompet:applyTransactionToWallets(p.dompet,investmentTx),
              txs:[investmentTx,...p.txs]
            }));
            aiConfirm({icon:"📈",title:aset?"Nilai investasi diperbarui":"Investasi dicatat",lines:[`${assetName}: + ${currencySymbol} ${aiMoney(jumlah)}`,`Sumber: ${dompet.nama}`,"Nilainya sudah masuk ke Aset dan net worth."],next:"Kamu bisa ubah nilainya kapan saja di menu Aset."});
            showToast("Investasi dicatat via AI");
          }
        } else if(parsed.action==="setor_goal") {
          const goal=aiGoal(parsed.nama);
          const dompet=aiDompet(parsed.dompet);
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal);
          if(!goal) aiDone(`⚠️ Goal "${parsed.nama}" tidak ditemukan. Goal yang ada: ${s.goals.map(g=>g.nama).join(", ")||"belum ada"}`);
          else if(!dompet) aiDone("⚠️ Dompet tidak ditemukan.");
          else if(!jumlah) aiDone("⚠️ Nominal setoran goal belum jelas.");
          else if(!aiBalanceOk(dompet,jumlah)) aiDone(`⚠️ Saldo ${dompet.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dompet.saldo))}.`);
          else {
            const savingTx={id:Date.now(),tipe:"tabungan",tgl:today(),ket:`Setor Goal: ${goal.nama}`,jml:storeMoney(jumlah),katId:investasiBudgetId,dompetId:dompet.id,goalId:goal.id,subKat:"",bulan:s.bulan,tahun:s.tahun};
            setS(p=>({...p,
              dompet:applyTransactionToWallets(p.dompet,savingTx),
              goals:p.goals.map(g=>g.id===goal.id?{...g,dompetId:dompet.id,kumpul:storeMoney(N(g.kumpul)+jumlah),history:[...(g.history||[]),{tgl:today(),jml:storeMoney(jumlah),dompetId:dompet.id}]}:g),
              txs:[savingTx,...p.txs]
            }));
            aiDone(`🎯 **Dana goal dicatat!**\n\n${goal.nama}\n+ ${currencySymbol} ${aiMoney(jumlah)}\nDari ${dompet.nama}`);
            showToast("Dana goal dicatat via AI");
          }
        } else if(parsed.action==="gunakan_goal") {
          const goal=aiGoal(parsed.nama);
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal);
          const description=cleanAiText(parsed.ket||parsed.deskripsi||parsed.keperluan);
          if(!goal) aiDone(`⚠️ Goal "${parsed.nama}" tidak ditemukan. Goal yang ada: ${s.goals.map(g=>g.nama).join(", ")||"belum ada"}`);
          else if(!jumlah) aiDone("⚠️ Nominal dana Goal yang dipakai belum jelas.");
          else if(jumlah>N(goal.kumpul)) aiDone(`⚠️ Dana Goal ${goal.nama} tidak cukup. Tersedia ${currencySymbol} ${aiMoney(N(goal.kumpul))}.`);
          else if(!description) aiDone("⚠️ Jelaskan dana Goal dipakai untuk apa.");
          else {
            const spendTx={id:Date.now(),tipe:"pengeluaran",tgl:today(),ket:`Gunakan Goal: ${goal.nama} - ${description}`,jml:storeMoney(jumlah),dompetId:goal.dompetId||"",goalSpendId:goal.id,katId:autoKat(description),bulan:s.bulan,tahun:s.tahun};
            setS(p=>({...p,
              goals:p.goals.map(g=>sameId(g.id,goal.id)?{...g,kumpul:storeMoney(Math.max(N(g.kumpul)-jumlah,0)),history:[...(g.history||[]),{tgl:today(),jml:storeMoney(jumlah),dompetId:g.dompetId||"",tipe:"penggunaan",ket:description,txId:spendTx.id}]}:g),
              txs:[spendTx,...p.txs]
            }));
            aiDone(`🎯 **Dana Goal digunakan!**\n\n${goal.nama}\n- ${currencySymbol} ${aiMoney(jumlah)}\nUntuk: ${description}\n\nSaldo dompet tidak dipotong lagi karena sudah berkurang saat setoran Goal.`);
            showToast("Dana Goal digunakan via AI");
          }
        } else if(parsed.action==="bayar_utang") {
          const utang=aiUtang(parsed.nama);
          const dompet=cleanAiText(parsed.dompet)?aiDompetStrict(parsed.dompet):aiDompet(parsed.dompet);
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal);
          if(!utang) aiDone(`⚠️ Utang/piutang "${parsed.nama}" tidak ditemukan.`);
          else if(!dompet) aiDone(`⚠️ Dompet "${parsed.dompet}" tidak ditemukan.`);
          else if(!jumlah) aiDone("⚠️ Nominal pembayaran utang belum jelas.");
          else if(jumlah>remainingDebtAmount(utang)) aiDone("⚠️ Nominal pembayaran melebihi sisa utang/piutang.");
          else if(utang.tipe==="utang"&&!aiBalanceOk(dompet,jumlah)) aiDone(`⚠️ Saldo ${dompet.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dompet.saldo))}.`);
          else {
            const lunas=jumlah>=remainingDebtAmount(utang);
            catatCicilan(utang.id,String(jumlah),"wallet",dompet.id);
            aiDone(`📋 **Cicilan dicatat!**\n\n${utang.nama}\n${currencySymbol} ${aiMoney(jumlah)}${lunas?"\nStatus: lunas ✅":""}`);
          }
        } else if(parsed.action==="buat_amplop") {
          const dompet=cleanAiText(parsed.dompet)?aiDompetStrict(parsed.dompet):aiDompet(parsed.dompet);
          const saldoAwal=aiAmountAfter(msg, ["saldo awal", "isi awal", "dana awal", "awal"]);
          const jumlah=saldoAwal || aiAmount(parsed.saldoAwal, parsed.saldo_awal, parsed.jumlah, parsed.jml, parsed.nominal);
          const nama=String(parsed.nama||"Amplop Baru").trim();
          const budget=findAiItem(s.budgets,parsed.kat||nama,["kat"]);
          if(!dompet) aiDone(`⚠️ Dompet "${parsed.dompet}" tidak ditemukan.`);
          else if(!jumlah) aiDone("⚠️ Nominal saldo awal amplop belum jelas.");
          else if(!aiBalanceOk(dompet,jumlah)) aiDone(`⚠️ Saldo ${dompet.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dompet.saldo))}.`);
          else {
          const amplopId=Date.now();
          const allocationTx={id:amplopId+1,tipe:"alokasi_amplop",tgl:today(),ket:`Isi Amplop: ${nama}`,jml:storeMoney(jumlah),dompetId:dompet?.id||1,amplopId,katId:"",subKat:"",bulan:s.bulan,tahun:s.tahun};
          setS(p=>({...p,
            amplop:[...p.amplop,{id:amplopId,nama,icon:parsed.icon||"ENV",warna:"#8B5CF6",dompetId:dompet?.id||1,katId:budget?.id||s.budgets.find(b=>b.kat==="Lainnya")?.id||"",alokasi:storeMoney(jumlah),terpakai:"0"}],
            dompet:applyTransactionToWallets(p.dompet,allocationTx),
            txs:[allocationTx,...p.txs]
          }));
          aiDone(`✉️ **Amplop dibuat!**\n\n${nama}\nSaldo awal ${currencySymbol} ${aiMoney(jumlah)}\nSumber: ${dompet?.nama||"Dompet utama"}`);
          showToast("Amplop dibuat via AI");
          }
        } else if(parsed.action==="isi_amplop") {
          const amp=aiAmplop(parsed.nama);
          const dompet=cleanAiText(parsed.dompet)?aiDompetStrict(parsed.dompet):(amp?findWallet(s.dompet,amp.dompetId)||aiDompet(parsed.dompet):null);
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal);
          if(!amp) aiDone(`⚠️ Amplop "${parsed.nama}" tidak ditemukan. Amplop yang ada: ${s.amplop.map(a=>a.nama).join(", ")||"belum ada amplop"}`);
          else if(!dompet) aiDone(`⚠️ Dompet "${parsed.dompet}" tidak ditemukan.`);
          else if(!jumlah) aiDone("⚠️ Nominal isi amplop belum jelas.");
          else if(!aiBalanceOk(dompet,jumlah)) aiDone(`⚠️ Saldo ${dompet.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dompet.saldo))}.`);
          else {
            const allocationTx={id:Date.now(),tipe:"alokasi_amplop",tgl:today(),ket:`Top-up Amplop: ${amp.nama}`,jml:storeMoney(jumlah),dompetId:dompet?.id||amp.dompetId||1,amplopId:amp.id,katId:"",subKat:"",bulan:s.bulan,tahun:s.tahun};
            setS(p=>({...p,
              amplop:p.amplop.map(a=>a.id===amp.id?{...a,alokasi:storeMoney(N(a.alokasi)+jumlah)}:a),
              dompet:applyTransactionToWallets(p.dompet,allocationTx),
              txs:[allocationTx,...p.txs]
            }));
            aiDone(`✉️ **Amplop diisi!**\n\n${amp.nama}\n+ ${currencySymbol} ${aiMoney(jumlah)}`);
            showToast("Amplop diisi via AI");
          }
        } else if(parsed.action==="pakai_amplop") {
          const amp=aiAmplop(parsed.nama);
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal);
          if(!amp) aiDone(`⚠️ Amplop "${parsed.nama}" tidak ditemukan.`);
          else if(!jumlah) aiDone("⚠️ Nominal pemakaian amplop belum jelas.");
          else {
            const sisa=N(amp.alokasi)-N(amp.terpakai||0);
            if(jumlah>sisa) aiDone(`⚠️ Dana amplop ${amp.nama} tidak cukup. Sisa ${currencySymbol} ${aiMoney(sisa)}.`);
            else {
              setS(p=>({...p,
                amplop:p.amplop.map(a=>a.id===amp.id?{...a,terpakai:storeMoney(N(a.terpakai||0)+jumlah)}:a),
                txs:[{id:Date.now(),tipe:"pengeluaran",tgl:today(),ket:parsed.ket||`Pakai Amplop: ${amp.nama}`,jml:storeMoney(jumlah),dompetId:amp.dompetId||1,amplopId:amp.id,katId:amp.katId||s.budgets.find(b=>b.kat==="Lainnya")?.id||"",subKat:"",bulan:s.bulan,tahun:s.tahun},...p.txs]
              }));
              aiDone(`💸 **Pengeluaran amplop dicatat!**\n\n${amp.nama}\n${currencySymbol} ${aiMoney(jumlah)}\n${parsed.ket||""}`);
              showToast("Pengeluaran amplop dicatat via AI");
            }
          }
        } else if(parsed.action==="tambah_habit") {
          const nama=String(parsed.nama||"Habit baru").trim();
          setS(p=>({...p,habits:[{id:Date.now(),nama,icon:parsed.icon||"🐾",target:parsed.target||"1x per hari",createdAt:today(),active:true,doneDates:[]},...(p.habits||[])]}));
          aiDone(`🐾 **Habit ditambahkan!**\n\n${nama}\nTarget: ${parsed.target||"1x per hari"}`);
          showToast("Habit ditambahkan via AI");
        } else if(parsed.action==="selesai_habit") {
          const habit=aiHabit(parsed.nama);
          if(!habit) aiDone(`⚠️ Habit "${parsed.nama}" tidak ditemukan. Habit yang ada: ${s.habits.map(h=>h.nama).join(", ")||"belum ada habit"}`);
          else {
            const nextDates=[...new Set([...(habit.doneDates||[]),today()])].sort();
            const tempHabit={...habit,doneDates:nextDates};
            const nextStreak=habitStreak(tempHabit);
            setS(p=>({...p,habits:(p.habits||[]).map(h=>h.id===habit.id?{...h,doneDates:[...new Set([...(h.doneDates||[]),today()])].sort()}:h)}));
            
            aiDone(`✅ **Habit selesai hari ini!**\n\n${habit.nama}\nStreak sekarang: ${nextStreak} hari. Nice, satu quest kecil sudah beres.`);
            showToast("Habit selesai via AI");
          }
        } else if(parsed.action==="tambah_budget") {
          const kat=String(parsed.kat||"Kategori Baru").trim();
          const alokasi=aiAmount(parsed.alokasi, parsed.jumlah, parsed.jml, parsed.nominal);
          const existing=aiBudgetStrict(kat);
          const kelas=["Kebutuhan","Keinginan","Investasi"].includes(parsed.kelas)?parsed.kelas:"Kebutuhan";
          if(existing) {
            setS(p=>({...p,budgets:p.budgets.map(b=>b.id===existing.id?{...b,alokasi:storeMoney(alokasi||N(b.alokasi)),icon:parsed.icon||b.icon,kelas}:b)}));
            aiDone(`📊 **Budget diperbarui!**\n\n${existing.kat}\nAlokasi ${currencySymbol} ${aiMoney(alokasi||N(existing.alokasi))}\nKelas: ${kelas}`);
            showToast("Budget diperbarui via AI");
          } else {
            const newBudget={id:Date.now(),kat,icon:parsed.icon||"ETC",kelas,alokasi:storeMoney(alokasi),sub:[]};
            setS(p=>({...p,budgets:[...p.budgets,newBudget]}));
            aiDone(`📊 **Budget ditambahkan!**\n\n${newBudget.kat}\nAlokasi ${currencySymbol} ${aiMoney(newBudget.alokasi)}\nKelas: ${newBudget.kelas}`);
            showToast("Budget ditambahkan via AI");
          }
        } else if(parsed.action==="tambah_subbudget") {
          const budget=aiBudgetStrict(parsed.kat);
          const alokasi=aiAmount(parsed.alokasi, parsed.jumlah, parsed.jml, parsed.nominal);
          if(!budget) aiDone(`⚠️ Kategori budget "${parsed.kat}" tidak ditemukan.`);
          else if(!alokasi) aiDone("⚠️ Nominal subbudget belum jelas.");
          else {
            setS(p=>({...p,budgets:p.budgets.map(b=>b.id===budget.id?{...b,sub:[...(b.sub||[]),{nama:parsed.nama||"Subbudget",emoji:uiIcon(parsed.emoji),alokasi:storeMoney(alokasi),tempo:parsed.tempo||null}]}:b)}));
            aiDone(`🧾 **Subbudget ditambahkan!**\n\n${budget.kat} > ${parsed.nama}\n${currencySymbol} ${aiMoney(alokasi)}${parsed.tempo?`\nJatuh tempo tgl ${parsed.tempo}`:""}`);
            showToast("Subbudget ditambahkan via AI");
          }
        } else if(parsed.action==="tambah_dompet") {
          const tipe=DOMPET_TIPE.includes(parsed.tipe)?parsed.tipe:"Lainnya";
          const saldo=aiAmount(parsed.saldo, parsed.jumlah, parsed.jml, parsed.nominal);
          const newDompet={id:Date.now(),tipe,nama:parsed.nama||"Dompet Baru",norek:parsed.norek||"",saldo:storeMoney(saldo),icon:DOMPET_ICONS[tipe]||"💳"};
          setS(p=>({...p,dompet:[...p.dompet,newDompet]}));
          aiDone(`💳 **Dompet ditambahkan!**\n\n${newDompet.nama}\nSaldo ${currencySymbol} ${aiMoney(newDompet.saldo)}`);
          showToast("Dompet ditambahkan via AI");
        } else if(parsed.action==="update_saldo") {
          const dompet=aiDompetStrict(parsed.dompet);
          if(!dompet) aiDone(`⚠️ Dompet "${parsed.dompet}" tidak ditemukan.`);
          else {
            const saldo=aiAmount(parsed.saldo, parsed.jumlah, parsed.jml, parsed.nominal);
            const adjustmentDelta=saldo-N(dompet.saldo);
            if(adjustmentDelta===0){
              aiDone(`✅ Saldo ${dompet.nama} sudah cocok di ${currencySymbol} ${aiMoney(saldo)}.`);
              return;
            }
            const adjustmentTx={id:Date.now(),tipe:"penyesuaian",tgl:today(),ket:`Penyesuaian saldo: ${dompet.nama}`,jml:storeMoney(Math.abs(adjustmentDelta)),adjustmentDelta,dompetId:dompet.id,katId:"",subKat:"",bulan:s.bulan,tahun:s.tahun};
            setS(p=>({...p,dompet:applyTransactionToWallets(p.dompet,adjustmentTx),txs:[adjustmentTx,...p.txs]}));
            aiDone(`💳 **Saldo diperbarui!**\n\n${dompet.nama}\nSaldo baru ${currencySymbol} ${aiMoney(saldo)}`);
            showToast("Saldo dompet diperbarui via AI");
          }
        } else if(parsed.action==="transfer") {
          const dari=aiDompetStrict(parsed.dari);
          const ke=aiDompetStrict(parsed.ke);
          const jumlah=aiAmount(parsed.jumlah, parsed.jml, parsed.nominal);
          const biaya=aiAmount(parsed.biaya);
          if(!dari||!ke||sameId(dari.id,ke.id)) aiDone("⚠️ Dompet sumber/tujuan transfer belum valid.");
          else if(!jumlah) aiDone("⚠️ Nominal transfer belum jelas.");
          else if(!aiBalanceOk(dari,jumlah+biaya)) aiDone(`⚠️ Saldo ${dari.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dari.saldo))}.`);
          else {
            const transferTx={id:Date.now(),tipe:"transfer",tgl:today(),ket:parsed.ket||"Transfer via AI",jml:storeMoney(jumlah),biaya:storeMoney(biaya),dompetId:dari.id,dompetTo:ke.id,katId:"",subKat:"",bulan:s.bulan,tahun:s.tahun};
            setS(p=>({...p,dompet:applyTransactionToWallets(p.dompet,transferTx),txs:[transferTx,...p.txs]}));
            aiDone(`🔁 **Transfer dicatat!**\n\n${dari.nama} → ${ke.nama}\n${currencySymbol} ${aiMoney(jumlah)}${biaya?`\nBiaya ${currencySymbol} ${aiMoney(biaya)}`:""}`);
            showToast("Transfer dicatat via AI");
          }
        } else if(parsed.action==="tambah_recurring") {
          const dompet=aiDompet(parsed.dompet);
          const budget=aiBudget(parsed.kat);
          const jumlah=aiAmount(parsed.jml, parsed.jumlah, parsed.nominal);
          const newRecurring={id:Date.now(),nama:parsed.nama||"Transaksi rutin",tipe:parsed.tipe==="pemasukan"?"pemasukan":"pengeluaran",jml:storeMoney(jumlah),katId:budget?.id||s.budgets[0]?.id||"",dompetId:dompet?.id||1,hari:String(parsed.hari||"1"),aktif:true};
          setS(p=>({...p,recurring:[...p.recurring,newRecurring]}));
          aiDone(`🔁 **Transaksi rutin ditambahkan!**\n\n${newRecurring.nama}\n${newRecurring.tipe} ${currencySymbol} ${aiMoney(newRecurring.jml)} tiap tgl ${newRecurring.hari}`);
          showToast("Transaksi rutin ditambahkan via AI");
        } else {
          aiDone("Aku paham niatnya, tapi format action itu belum dikenali. Coba tulis lebih spesifik, misalnya: `buat amplop makan 500rb dari BCA`.");
        }
      } else if(parsed?.action) {
        // ── CATAT TRANSAKSI ──────────────────────────────
        if(parsed.action==="catat") {
          const tipe = ["pemasukan","pengeluaran","tabungan"].includes(parsed.tipe) ? parsed.tipe : "pengeluaran";
          const jumlah = aiAmount(parsed.jml, parsed.jumlah, parsed.nominal);
          const katMatch = aiBudget(parsed.kat);
          const incomeKat = tipe==="pemasukan"
            ? (parsed.kat||inferIncomeCategory(parsed.ket||msg)||"Lainnya")
            : "";
          const katId = tipe==="pemasukan" ? incomeKat : tipe==="tabungan" ? investasiBudgetId : (katMatch?.id || s.budgets[0]?.id || "");
          const dompetMatch = cleanAiText(parsed.dompet)?aiDompetStrict(parsed.dompet):aiDompet(parsed.dompet);
          const dompetId = dompetMatch?.id || s.dompet[0]?.id;
          const goalMatch = tipe==="tabungan" ? aiGoal(parsed.goal) : null;
          if(!dompetMatch) aiDone(`⚠️ Dompet "${parsed.dompet}" tidak ditemukan.`);
          else if(!jumlah) aiDone("⚠️ Nominal transaksi belum jelas.");
          else if(tipe!=="pemasukan" && !aiBalanceOk(dompetMatch,jumlah)) aiDone(`⚠️ Saldo ${dompetMatch.nama} tidak cukup. Saldo tersedia ${currencySymbol} ${aiMoney(N(dompetMatch.saldo))}.`);
          else {
          const newTx = {
            id:Date.now(), tgl:today(),
            tipe,
            ket:parsed.ket||msg, jml:storeMoney(jumlah),
            katId, dompetId, subKat:"", goalId:goalMatch?.id||"",
            bulan:s.bulan, tahun:s.tahun,
          };
          setS(p=>({...p,
            txs:[newTx,...p.txs],
            dompet:applyTransactionToWallets(p.dompet,newTx),
            goals:goalMatch?p.goals.map(g=>g.id===goalMatch.id?{...g,dompetId:newTx.dompetId,kumpul:storeMoney(N(g.kumpul)+N(newTx.jml)),history:[...(g.history||[]),{tgl:today(),jml:storeMoney(newTx.jml),dompetId:newTx.dompetId}]}:g):p.goals
          }));
          const idr = N(newTx.jml).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits});
          const emoji = tipe==="pemasukan"?"💵":tipe==="tabungan"?"🏦":"💸";
          const label = tipe==="pemasukan"?"Pemasukan":tipe==="tabungan"?"Tabungan":"Pengeluaran";
          setAiMsgs(prev=>[...prev,{role:"assistant",content:`${emoji} **${label} dicatat!**

📝 ${newTx.ket}
💰 ${currencySymbol} ${idr}
📂 ${tipe==="pemasukan" ? katId : (katMatch?.kat||"Lainnya")}
💳 ${dompetMatch?.nama||s.dompet[0]?.nama}${goalMatch?`\n🎯 Goal: ${goalMatch.nama}`:""}`}]);
          showToast(t("aiRecorded"));
          }

        // ── TAMBAH GOAL ──────────────────────────────────
        } else if(parsed.action==="tambah_goal") {
          const goalWallet=cleanAiText(parsed.dompet)?aiDompetStrict(parsed.dompet):s.dompet[0];
          const newGoal = {
            id:Date.now(), nama:parsed.nama||"Goal Baru",
            target:storeMoney(parsed.target||0), kumpul:"0",
            deadline:parsed.deadline||"", icon:"⭐",
            dompetId:goalWallet?.id||"", history:[], selesai:false,
          };
          setS(p=>({...p, goals:[...p.goals, newGoal]}));
          const idr = N(parsed.target||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits});
          setAiMsgs(prev=>[...prev,{role:"assistant",content:`⭐ **Goal ditambahkan!**

🎯 ${newGoal.nama}
💰 Target: ${currencySymbol} ${idr}
📅 Deadline: ${parsed.deadline||"tidak ditentukan"}

Lihat di menu **Goals** untuk mulai nabung! 💪`}]);
          showToast("⭐ Goal ditambahkan!");

        // ── TAMBAH ASET ──────────────────────────────────
        } else if(parsed.action==="tambah_aset") {
          const newAset = {
            id:Date.now(), nama:parsed.nama||"Aset Baru",
            nilai:storeMoney(parsed.nilai||0), ket:parsed.ket||"",
            beliDariDompet:false, dompetId:null,
          };
          setS(p=>({...p, asetTetap:[...p.asetTetap, newAset]}));
          const idr = N(parsed.nilai||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits});
          setAiMsgs(prev=>[...prev,{role:"assistant",content:`🏛️ **Aset dicatat!**

📦 ${newAset.nama}
💰 Nilai: ${currencySymbol} ${idr}

Lihat di menu **Aset** untuk detail lengkap.`}]);
          showToast("🏛️ Aset ditambahkan!");

        // ── TAMBAH UTANG ─────────────────────────────────
        } else if(parsed.action==="tambah_utang") {
          const jumlah=aiAmount(parsed.jml, parsed.jumlah, parsed.nominal);
          if(!jumlah){
            aiDone("⚠️ Nominal utang/piutang belum jelas.");
          } else if(parsed.tipe==="piutang") {
            setPerintah({hal:"utang",lembar:"form",isi:{di:"utang",isi:{jenis:"piutang",nama:parsed.nama||"",jml:N(jumlah),tempo:parsed.tempo||"",penyedia:parsed.provider||"",catatan:parsed.catatan||"Dicatat via AI"}}});
            aiDone("Formulirnya sudah saya buka. Pilih sumber dananya lalu tekan Simpan. Piutang belum disimpan dan saldo belum dipotong.");
          } else {
            const newUtang = {
              id:Date.now(),
              tipe:parsed.tipe==="piutang"?"piutang":"utang",
              nama:parsed.nama||"Utang Baru",
              provider:parsed.provider||detectDebtProvider(parsed.nama),
              jml:storeMoney(jumlah),
              tgl:today(),
              tempo:parsed.tempo||"",
              lunas:false, cicilan:[],
              catatan:parsed.catatan||"Dicatat via AI",
            };
            setS(p=>({...p, utang:[newUtang,...(p.utang||[])]}));
            const idr = jumlah.toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits});
            const emoji = parsed.tipe==="piutang"?"📤":"📋";
            setAiMsgs(prev=>[...prev,{role:"assistant",content:`${emoji} **${parsed.tipe==="piutang"?"Piutang":"Utang"} dicatat!**

📝 ${newUtang.nama}
💰 ${currencySymbol} ${idr}
📅 Jatuh tempo: ${parsed.tempo||"tidak ditentukan"}

Lihat di menu **Utang** untuk pantau cicilan.`}]);
            showToast("📋 Utang/Piutang dicatat!");
          }

        // ── ISI AMPLOP ───────────────────────────────────
        } else if(parsed.action==="isi_amplop") {
          const amplopMatch = s.amplop.find(a=>a.nama.toLowerCase().includes(parsed.nama?.toLowerCase()||""));
          if(amplopMatch) {
            setS(p=>({...p, amplop:p.amplop.map(a=>a.id===amplopMatch.id?{...a,alokasi:storeMoney(N(a.alokasi||0)+N(parsed.jumlah||0))}:a)}));
            const idr = N(parsed.jumlah||0).toLocaleString(money.locale,{minimumFractionDigits:money.digits,maximumFractionDigits:money.digits});
            setAiMsgs(prev=>[...prev,{role:"assistant",content:`✉️ **Amplop diisi!**

📦 ${amplopMatch.nama}
➕ ${currencySymbol} ${idr}

Saldo amplop bertambah.`}]);
            showToast("✉️ Amplop diisi!");
          } else {
            setAiMsgs(prev=>[...prev,{role:"assistant",content:`⚠️ Amplop "${parsed.nama}" tidak ditemukan. Amplop yang ada: ${s.amplop.map(a=>a.nama).join(", ")||"belum ada amplop"}`}]);
          }
        }
      } else {
        const fallback=inferAiAction(msg);
        if(fallback?.action==="tambah_utang"){
          if(!fallback.jml){
            aiDone("⚠️ Nominal utang/piutang belum jelas. Contoh: `catat utang ke Budi 200rb`.");
          } else if(fallback.tipe==="piutang") {
            setPerintah({hal:"utang",lembar:"form",isi:{di:"utang",isi:{jenis:"piutang",nama:fallback.nama||"",jml:N(fallback.jml),tempo:"",penyedia:"",catatan:"Dicatat via AI"}}});
            aiDone("Formulirnya sudah saya buka. Pilih sumber dananya lalu tekan Simpan. Piutang belum disimpan dan saldo belum dipotong.");
          } else {
            const newUtang={
              id:Date.now(),
              tipe:fallback.tipe==="piutang"?"piutang":"utang",
              nama:fallback.nama||"Utang Baru",
              provider:detectDebtProvider(fallback.nama),
              jml:storeMoney(fallback.jml),
              tgl:today(),
              tempo:"",
              lunas:false,
              cicilan:[],
              catatan:"Dicatat via AI",
            };
            setS(p=>({...p,utang:[newUtang,...(p.utang||[])]}));
            aiDone(`📋 **${newUtang.tipe==="piutang"?"Piutang":"Utang"} dicatat!**\n\n📝 ${newUtang.nama}\n💰 ${currencySymbol} ${aiMoney(fallback.jml)}\n\nLihat di menu **Utang** untuk pantau cicilan.`);
            showToast("Utang/Piutang dicatat via AI");
          }
        } else {
          // Chat biasa
          setAiMsgs(prev=>[...prev,{role:"assistant",content:String(reply||"").trim()||buildAiFallbackAnswer(msg)}]);
        }
      }
    } catch(e) {
      const msg = e?.code === "missing_cloudflare_api_token"
        ? "⚠️ AI belum aktif di server. Tambahkan CLOUDFLARE_API_TOKEN di Vercel Environment Variables lalu redeploy."
        : `⚠️ ${e?.message || "Maaf, terjadi error. Coba lagi ya!"}`;
      setAiMsgs(prev=>[...prev,{role:"assistant",content:msg}]);
    }
    setAiLoading(false);
  };

  // ── AUTO-SCROLL AI: only when new msg arrives ─────────────────────────────

  // ── EXPORT/IMPORT JSON ──────────────────────────────────────────────────────
  const exportJSON=()=>{
    const data=JSON.stringify(s,null,2);
    const blob=new Blob([data],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download=`AturDuitku_Backup_${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("✅ Backup JSON berhasil diunduh!");
  };

  // ── EXPORT PDF (Bank Style) ─────────────────────────────────────────────────

  // ── EXPORT GOOGLE SHEETS (XLSX) ─────────────────────────────────────────────

  const importJSON=(file)=>{
    if(!file)return;
    if(file.size>850000){showToast("❌ File backup terlalu besar.");return;}
    const reader=new FileReader();
    reader.onload=(e)=>{
      try{
        const parsed=JSON.parse(e.target.result);
        // Validasi minimal field
        if(!Array.isArray(parsed.dompet)||!Array.isArray(parsed.txs)){showToast("❌ File tidak valid!");return;}
        setS(mergeUserData(parsed));
        showToast("✅ Data berhasil di-restore!");
      }catch(err){showToast("❌ File rusak atau format salah!");}
    };
    reader.readAsText(file);
  };

  // ── RECURRING TRANSACTIONS ──────────────────────────────────────────────────

  // ── AMPLOP DIGITAL ──────────────────────────────────────────────────────────

  const catatCicilan=(uid,jml,destinationType,destinationId)=>{
    if(N(jml)<=0){showToast("⚠️ Nominal cicilan harus lebih dari nol.");return;}
    const selectedDebt=s.utang.find(x=>sameId(x.id,uid));
    if(!selectedDebt||!isOutstandingDebt(selectedDebt)){showToast("Catatan sudah lunas atau tidak ditemukan.");return;}
    if(N(jml)>remainingDebtAmount(selectedDebt)){showToast("Nominal pembayaran melebihi sisa utang/piutang.");return;}
    const isReceivable = ["piutang","piutangBisnis"].includes(selectedDebt.tipe);
    const targetDompet = destinationType==="wallet"?findWallet(s.dompet,destinationId):null;
    const targetGoal = destinationType==="goal"?s.goals.find(g=>sameId(g.id,destinationId)):null;
    if(destinationType==="wallet"&&!targetDompet) { showToast(t("toast_walletNotFound")); return; }
    if(destinationType==="goal"&&!targetGoal) { showToast("Goal tujuan tidak ditemukan."); return; }
    if(!isReceivable && (!targetDompet || N(targetDompet.saldo) < N(jml))) { showToast("⚠️ Saldo dompet tidak cukup!"); return; }
    
    setS(p=>{
      const debt=p.utang.find(x=>sameId(x.id,uid));
      if(!debt||!isOutstandingDebt(debt)||N(jml)>remainingDebtAmount(debt)) return p;
      const receivesPayment=["piutang","piutangBisnis"].includes(debt?.tipe);
      const paymentTx={id:Date.now(),debtId:debt.id, tipe:receivesPayment?(destinationType==="goal"?"piutang_masuk_goal":"piutang_masuk"):"pengeluaran", tgl:today(), ket:`${receivesPayment?"Terima Piutang/Cicilan":"Bayar Utang/Cicilan"}: ${debt?.nama}`, jml:pN(jml), dompetId:destinationType==="wallet"?destinationId:"",bulan:p.bulan,tahun:p.tahun,katId:"",piutangId:receivesPayment?debt?.id:"",goalId:receivesPayment&&destinationType==="goal"?destinationId:""};
      return {...p,
        utang:p.utang.map(u=>{if(!sameId(u.id,uid))return u;const nc=[...(u.cicilan||[]),{tgl:paymentTx.tgl,jml:pN(jml),txId:paymentTx.id,dompetId:paymentTx.dompetId,goalId:paymentTx.goalId}];const tc=roundMoney(nc.reduce((a,b)=>a+N(b.jml),0));return{...u,cicilan:nc,lunas:tc>=N(u.jml)};}),
        goals:receivesPayment&&destinationType==="goal"?p.goals.map(g=>sameId(g.id,destinationId)?{...g,kumpul:storeMoney(N(g.kumpul)+N(jml)),history:[...(g.history||[]),{tgl:today(),jml:storeMoney(N(jml)),tipe:"pengembalian_piutang",ket:`Pengembalian piutang: ${debt?.nama}`,txId:paymentTx.id}]}:g):p.goals,
        dompet:destinationType==="wallet"?applyTransactionToWallets(p.dompet,paymentTx):p.dompet,
        txs:[paymentTx, ...p.txs]
      };
    });
    showToast(t("toast_paymentOk"));
  };

  // ── ONBOARDING HANDLER ─────────────────────────────────────────────────────
  const handleOnboardDone = ({nama, dompet, budget}) => {
    const alokasi={1:budget.makan,2:budget.transport,3:budget.tagihan};
    setS({...s,name:nama,
      dompet:dompet.map((d,i)=>({id:i+1,tipe:d.tipe,nama:d.nama.trim(),norek:"",saldo:storeMoney(d.saldo||0),icon:DOMPET_ICONS[d.tipe]||"PAY"})),
      budgets:INIT_BUDGETS.map(b=>alokasi[b.id]?{...b,alokasi:storeMoney(alokasi[b.id])}:b)});
    setAccountResetCompleted(false);
    try{localStorage.setItem("aturduitku_onboarded","1");}catch(e){}
    try{if(fireUser?.uid) localStorage.setItem(LOCAL_OWNER_KEY, fireUser.uid);}catch(e){}
    setOnboarded(true);
    // Autosave effect serializes this state after onboarding, preventing out-of-order cloud writes.
    
  };

  const supportEmail="ichzan24@gmail.com";
  const supportInstagramHref="https://www.instagram.com/iksanarsana/";
  const supportSubject=encodeURIComponent("Bantuan AturDuitku");
  const supportBody=encodeURIComponent(`Halo admin AturDuitku,\n\nSaya butuh bantuan untuk akun:\nEmail akun: ${fireUser?.email||accessProfile?.email||""}\nStatus: ${accessProfile?.approvalStatus||"belum login"}\n\nKendala saya:\n`);
  const supportWhatsappHref="https://wa.me/6287785472696?text="+supportBody;
  const supportHref=`mailto:${supportEmail}?subject=${supportSubject}&body=${supportBody}`;
  const supportBugBody=encodeURIComponent(`Halo admin AturDuitku,\n\nSaya mau lapor kendala/bug.\n\nEmail akun: ${fireUser?.email||accessProfile?.email||"-"}\nNama: ${accessProfile?.displayName||fireUser?.displayName||s.name||"-"}\nHalaman: ${page}\nStatus akun: ${accessProfile?.approvalStatus||"belum login"}\nStatus sync: ${!isOnline?"offline":syncStatus}\nMode PWA: ${isStandalone?"terpasang":"browser"}\nPerangkat: ${typeof navigator!=="undefined"?(navigator.userAgent||"").slice(0,160):"-"}\n\nKendala yang saya alami:\n`);
  const supportBugWhatsappHref="https://wa.me/6287785472696?text="+supportBugBody;
  const hasPasswordLogin=Boolean(fireUser?.providerData?.some(provider=>provider.providerId==="password"));
  const handleResetPassword=async()=>{
    const email=fireUser?.email||accessProfile?.email;
    if(!email){showToast("Email akun belum tersedia");return;}
    try{
      await sendResetPassword(email);
      showToast("Link reset password sudah dikirim ke email");
    }catch(error){
      reportClientError(error,{type:"account_recovery",component:"settings"});
      showToast("Link reset belum dapat dikirim. Coba lagi sebentar.");
    }
  };
  const handleVerifyEmail=async()=>{
    if(verificationBusy)return;
    if(verificationCooldownSeconds>0){
      showToast(`Tunggu ${formatEmailVerificationCooldown(verificationCooldownSeconds)} sebelum mengirim ulang.`);
      return;
    }
    const applyVerificationCooldown=(duration)=>{
      const until=Date.now()+duration;
      setVerificationCooldownUntil(until);
      try{if(fireUser?.uid)localStorage.setItem(`aturduitku_verify_email_until:${fireUser.uid}`,String(until));}catch{}
    };
    setVerificationBusy(true);
    try{
      await sendVerificationEmail();
      applyVerificationCooldown(EMAIL_VERIFICATION_COOLDOWN_MS);
      showToast("Email verifikasi sudah dikirim. Cek inbox atau spam.");
    }catch(error){
      if(isEmailVerificationRateLimitError(error)){
        applyVerificationCooldown(EMAIL_VERIFICATION_RATE_LIMIT_COOLDOWN_MS);
        showToast("Permintaan terlalu sering. Tunggu sekitar 15 menit lalu coba lagi.");
      }else{
        reportClientError(error,{type:"email_verification",component:"settings"});
        showToast("Email verifikasi belum dapat dikirim. Coba lagi sebentar.");
      }
    }finally{setVerificationBusy(false);}
  };

  const kirimLupaSandi=async(email)=>{
    try{await sendResetPassword(email);return "";}
    catch(error){
      const code=String(error?.code||"");
      // Alamat yang tidak terdaftar tidak dibedakan, supaya halaman ini tidak bisa dipakai menebak siapa yang punya akun.
      if(code.includes("user-not-found")) return "";
      if(code.includes("invalid-email")||code.includes("missing-email")) return "Format email belum valid.";
      if(code.includes("too-many-requests")) return "Terlalu banyak percobaan. Coba lagi sebentar.";
      reportClientError(error,{type:"account_recovery",component:"login"});
      return "Tautan belum terkirim. Periksa internet lalu coba lagi.";
    }
  };
  const tahap=!fireUser?(publicLogin?"masuk":"depan"):!isApproved?"izin":!cloudReady?"belumsiap":accountRecovery?"pulih":!onboarded?"awal":"app";
  useEffect(()=>{if(tahap==="app") setAccountState(previous=>padaKini(previous,iso()));},[tahap]);

  if(fireLoading || accessLoading) return <AppBoot stage={fireUser ? "data" : "auth"} />;

  const profil=accessProfile||{};
  const otak={
    tahap,data:s,simpan:setAccountState,bahasa:lang==="en"?"en":"id",gantiBahasa:changeLang,uang:currency,
    akun:{uid:fireUser?.uid||"",nama:profil.displayName||fireUser?.displayName||"",email:profil.email||fireUser?.email||"",foto:fireUser?.photoURL||profil.photoURL||"",status:profil.approvalStatus||"",admin:isAdmin,catatan:profil.adminNotes||"",terverifikasi:Boolean(fireUser?.emailVerified),sandi:hasPasswordLogin},
    masuk:{mode:authMode,setMode:setAuthMode,form:authForm,setForm:setAuthForm,sibuk:authBusy?authMethod:"",salah:authInvalid,setSalah:setAuthInvalid,pesan:authError,pesanGoogle:googleAuthError,bersihkan:()=>{setAuthError("");setAuthInvalid({});setGoogleAuthError("");},google:handleGoogleSignIn,kirim:handleEmailAuth,lupa:kirimLupaSandi},
    keluar:handleSignOut,cekLagi:()=>retryAccountLoad(),gagalMuat:accountLoadError,
    gangguan:accountServiceFailure?{kuota:accountServiceFailure.quota,ulang:accountServiceFailure.retryable,sampai:accountServiceFailure.retryAt||0}:null,
    sinkron:{status:syncStatus,daring:isOnline,disimpan:syncMeta.updatedAt,cadangan:syncMeta.lastBackupAt},simpanUlang:()=>setAccountState(previous=>({...previous})),
    bentrok:syncConflict,pakaiCloud:resolveConflictWithCloud,pakaiPerangkat:resolveConflictWithLocal,
    pulih:{cadangan:recoveryBackup,pilih:selectRecoveryBackup,jalankan:restoreAccountBackup,salah:recoveryError,sibuk:recoveryBusy,mulaiBaru:()=>setAccountRecovery(null)},
    selesaiAwal:handleOnboardDone,baruReset:accountResetCompleted,
    hapusSemua:{sibuk:Boolean(accountResetForm?.busy),salah:accountResetForm?.error||"",jalankan:resetAccountData,bersihkan:()=>setAccountResetForm(null)},
    verifikasi:{sibuk:verificationBusy,tunggu:verificationCooldownSeconds,kirim:handleVerifyEmail},resetSandi:handleResetPassword,
    izinNotif:requestNotifPermission,pasang:{bisa:Boolean(installPrompt),ios:isIosDevice,terpasang:isStandalone,ditutup:installDismissed,tutup:dismissInstallPrompt,jalankan:handleInstallApp},
    bantuan:{wa:supportWhatsappHref,ig:supportInstagramHref,lapor:supportBugWhatsappHref,email:supportHref},
    unduhCadangan:exportJSON,pulihkanBerkas:importJSON,
    ai:{pesan:aiMsgs,sibuk:aiLoading,kirim:handleAiSend,isi:renderAiContent,saran:aiQuickPrompts(lang)},
    perintah,selesaiPerintah:()=>setPerintah(null),pesan:toast,setHal:setPage,
    admin:isAdmin?{pengguna:adminUsers,jumlah:adminStats,sibuk:adminLoading,salah:adminLoadError,dimuat:adminLoadedAt,muat:()=>loadAdminUsers({refresh:true}),saring:adminFilter,setSaring:filterAdminUsers,cari:adminQuery,setCari:setAdminQuery,cariDi:adminSearchBy,setCariDi:setAdminSearchBy,jalankanCari:searchAdminUsers,hapusCari:()=>{resetAdminPages();setAdminQuery("");setAdminSearch({query:"",by:adminSearchBy});},sedangCari:adminSearch.query,
      hal:adminPage,maju:adminNextCursor?()=>{setAdminUsers([]);setAdminNextCursor(null);setAdminCursors(list=>[...list.slice(0,adminPage),adminNextCursor]);setAdminPage(adminPage+1);}:null,mundur:adminPage>1?()=>{setAdminUsers([]);setAdminNextCursor(null);setAdminPage(adminPage-1);}:null,
      setStatus:updateAdminApproval,periksa:inspectAdminUserData,hasil:adminDataInspections,setSandi:updateAdminPassword,
      pulih:{form:adminRestoreForm,mulai:openAdminRestoreModal,pilih:selectAdminRestoreFile,yakin:confirmed=>setAdminRestoreForm(form=>({...form,confirmed})),jalankan:restoreAdminBackup,tutup:()=>{adminRestoreFileSequenceRef.current++;setAdminRestoreForm(null);}},
      pantau:{muat:()=>fetchAdminMonitoring(authedJson),kirim:body=>authedJson("/api/admin/monitoring",{method:"POST",body:JSON.stringify(body)}),lapor:error=>{const context=monitoringFailureContext(error);if(context) reportClientError(error,context);}}}:null,
  };
  return <Tampilan otak={otak}/>;
}
