(() => {
  "use strict";

  const keys = {
    users: "digibank_users",
    session: "digibank_session",
    transactions: "digibank_transactions",
    accounts: "digibank_accounts",
    banks: "digibank_banks",
    promos: "digibank_promos"
  };

  const protectedPages = new Set([
    "dashboard",
    "saldo",
    "transfer",
    "aktivitas",
    "profil",
    "teknologi-media",
    "guidebook",
    "admin-dashboard",
    "admin-nasabah",
    "admin-rekening",
    "admin-bank",
    "admin-transaksi",
    "admin-promo"
  ]);

  const page = document.body.dataset.page || "";
  const chartInstances = {};
  let transferDraft = null;
  let transferOtp = "";
  let waveFrame = null;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  document.addEventListener("DOMContentLoaded", () => {
    initializeStorage();
    setupToastContainer();
    setupGlobalClickSound();
    setupPasswordToggles();

    if (protectedPages.has(page) && !getCurrentUser()) {
      window.location.href = "login.html";
      return;
    }

    renderSharedUserData();
    setupLogout();
    setupActiveNavigation();
    setupBalanceToggles();

    const pageHandlers = {
      index: initLandingPage,
      login: initLoginPage,
      register: initRegisterPage,
      dashboard: initDashboardPage,
      saldo: initSaldoPage,
      transfer: initTransferPage,
      aktivitas: initAktivitasPage,
      profil: initProfilPage,
      "teknologi-media": initTeknologiPage,
      guidebook: initGuidebookPage
    };

    if (pageHandlers[page]) {
      pageHandlers[page]();
    }

    refreshIcons();
  });

  function initializeStorage() {
    const now = new Date().toISOString();
    const users = getUsers();
    const ensureUser = (username, defaults) => {
      const index = users.findIndex((user) => user.username === username);
      if (index === -1) {
        users.push(defaults);
        return defaults;
      }
      users[index] = {
        ...defaults,
        ...users[index],
        role: users[index].role || defaults.role,
        status: users[index].status || defaults.status,
        userId: users[index].userId || defaults.userId,
        createdAt: users[index].createdAt || defaults.createdAt
      };
      return users[index];
    };

    const demo = ensureUser("demo", {
      userId: "USR-DEMO",
      fullName: "Demo Valued Member",
      email: "demo@digibankmedia.test",
      username: "demo",
      password: "demo12345",
      role: "user",
      status: "Aktif",
      accountNumber: "8820444491",
      balance: 5000000,
      profilePhoto: "",
      createdAt: now
    });

    ensureUser("admin", {
      userId: "ADM-0001",
      fullName: "Admin DigiBank",
      email: "admin@digibankmedia.test",
      username: "admin",
      password: "admin12345",
      role: "admin",
      status: "Aktif",
      accountNumber: "",
      balance: 0,
      profilePhoto: "",
      createdAt: now
    });
    saveUsers(users);

    const accounts = getAccounts();
    users.filter((user) => user.role !== "admin").forEach((user) => {
      if (!accounts.some((account) => account.ownerUsername === user.username || account.accountNumber === user.accountNumber)) {
        accounts.push({
          accountId: `ACC-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
          accountNumber: user.accountNumber || createAccountNumber(),
          ownerUsername: user.username,
          ownerName: user.fullName,
          accountType: "Digital",
          balance: Number(user.balance) || 0,
          status: "Aktif",
          createdAt: user.createdAt || now
        });
      }
    });
    const demoAccount = accounts.find((account) => account.ownerUsername === "demo");
    if (demoAccount) {
      demoAccount.accountNumber = demo.accountNumber || "8820444491";
      demoAccount.ownerName = demo.fullName;
      demoAccount.balance = Number(demoAccount.balance || demo.balance || 5000000);
      demoAccount.status = demoAccount.status || "Aktif";
    }
    saveAccounts(accounts);

    if (!getBanks().length) {
      saveBanks([
        { bankId: "BNK-001", name: "Bank DigiBank", code: "001", logo: "DB", status: "Aktif" },
        { bankId: "BNK-002", name: "Bank Nusantara", code: "002", logo: "BN", status: "Aktif" },
        { bankId: "BNK-003", name: "Bank Sejahtera", code: "003", logo: "BS", status: "Aktif" },
        { bankId: "BNK-004", name: "Bank Mahasiswa", code: "004", logo: "BM", status: "Aktif" }
      ]);
    }

    if (!getPromos().length) {
      savePromos([
        {
          promoId: "PRM-001",
          title: "Gold Member Access",
          description: "Nikmati tampilan prioritas, laporan digital, dan keamanan OTP simulasi.",
          startDate: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString().slice(0, 10),
          endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10),
          status: "Aktif"
        },
        {
          promoId: "PRM-002",
          title: "Digital Wallet Upgrade",
          description: "Pelajari integrasi multimedia banking lewat dashboard, chart, dan audio feedback.",
          startDate: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString().slice(0, 10),
          endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 45).toISOString().slice(0, 10),
          status: "Aktif"
        }
      ]);
    }

    const transactions = getTransactions();
    const hasDemoSeed = transactions.some((item) => item.owner === "demo" && item.seed === true);

    if (!hasDemoSeed) {
      transactions.push({
        id: createTransactionId(),
        owner: "demo",
        type: "in",
        senderName: "Sistem DigiBank",
        receiverName: demo.fullName,
        bank: "DigiBank Media",
        account: "8820444491",
        counterparty: "Saldo Awal Demo",
        amount: 5000000,
        note: "Saldo awal akun demo",
        status: "Berhasil",
        date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        seed: true
      });
      saveTransactions(transactions);
    }
  }

  function parseStore(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function getUsers() {
    return parseStore(keys.users, []);
  }

  function saveUsers(users) {
    localStorage.setItem(keys.users, JSON.stringify(users));
  }

  function getTransactions() {
    return parseStore(keys.transactions, []);
  }

  function saveTransactions(transactions) {
    localStorage.setItem(keys.transactions, JSON.stringify(transactions));
  }

  function getAccounts() {
    return parseStore(keys.accounts, []);
  }

  function saveAccounts(accounts) {
    localStorage.setItem(keys.accounts, JSON.stringify(accounts));
  }

  function getBanks() {
    return parseStore(keys.banks, []);
  }

  function saveBanks(banks) {
    localStorage.setItem(keys.banks, JSON.stringify(banks));
  }

  function getPromos() {
    return parseStore(keys.promos, []);
  }

  function savePromos(promos) {
    localStorage.setItem(keys.promos, JSON.stringify(promos));
  }

  function getSession() {
    return parseStore(keys.session, null);
  }

  function setSession(username) {
    localStorage.setItem(keys.session, JSON.stringify({
      username,
      loginAt: new Date().toISOString()
    }));
  }

  function clearSession() {
    localStorage.removeItem(keys.session);
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session || !session.username) return null;
    const user = getUsers().find((item) => item.username === session.username) || null;
    if (!user) return null;
    const account = getUserAccount(user.username);
    if (!account) return user;
    return {
      ...user,
      accountNumber: account.accountNumber || user.accountNumber,
      balance: Number(account.balance) || 0,
      accountStatus: account.status || "Aktif",
      accountType: account.accountType || "Digital"
    };
  }

  function updateCurrentUser(updater) {
    const current = getCurrentUser();
    if (!current) return null;
    const users = getUsers();
    const index = users.findIndex((user) => user.username === current.username);
    if (index === -1) return null;
    users[index] = updater({
      ...users[index],
      balance: current.balance,
      accountNumber: current.accountNumber,
      accountStatus: current.accountStatus
    });
    saveUsers(users);
    syncAccountFromUser(users[index]);
    return users[index];
  }

  function getUserAccount(username) {
    return getAccounts().find((account) => account.ownerUsername === username) || null;
  }

  function syncAccountFromUser(user) {
    if (!user || user.role === "admin") return;
    const accounts = getAccounts();
    const index = accounts.findIndex((account) => account.ownerUsername === user.username || account.accountNumber === user.accountNumber);
    if (index === -1) return;
    accounts[index] = {
      ...accounts[index],
      accountNumber: user.accountNumber || accounts[index].accountNumber,
      ownerName: user.fullName,
      balance: Number(user.balance) || 0,
      status: user.status === "Nonaktif" ? "Diblokir" : (accounts[index].status || "Aktif")
    };
    saveAccounts(accounts);
  }

  function updateAccountBalance(username, newBalance) {
    const accounts = getAccounts();
    const accountIndex = accounts.findIndex((account) => account.ownerUsername === username);
    if (accountIndex !== -1) {
      accounts[accountIndex].balance = Number(newBalance) || 0;
      saveAccounts(accounts);
    }

    const users = getUsers();
    const userIndex = users.findIndex((user) => user.username === username);
    if (userIndex !== -1) {
      users[userIndex].balance = Number(newBalance) || 0;
      saveUsers(users);
    }
  }

  function getUserTransactions(username) {
    return getTransactions()
      .filter((item) => item.owner === username)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  function setupToastContainer() {
    if (!$(".toast-wrap")) {
      const wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
  }

  function showToast(message, type = "info") {
    const wrap = $(".toast-wrap");
    if (!wrap) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    wrap.appendChild(toast);
    window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-8px)";
    }, 2600);
    window.setTimeout(() => toast.remove(), 3200);
  }

  function playSound(kind) {
    window.DigiBankAudio?.playByKind?.(kind);
  }

  function setupGlobalClickSound() {
    document.addEventListener("click", (event) => {
      const target = event.target.closest("button, .btn, .nav-link, .quick-card, [data-click-sound]");
      if (target && !target.matches("[data-no-sound]")) {
        playSound("click");
      }
    }, true);
  }

  function setupPasswordToggles() {
    $$("[data-toggle-password]").forEach((button) => {
      button.addEventListener("click", () => {
        const input = $(button.dataset.togglePassword);
        if (!input) return;
        input.type = input.type === "password" ? "text" : "password";
        button.setAttribute("aria-label", input.type === "password" ? "Tampilkan password" : "Sembunyikan password");
        const icon = $("i", button);
        if (icon) icon.setAttribute("data-lucide", input.type === "password" ? "eye" : "eye-off");
        refreshIcons();
      });
    });
  }

  function setupLogout() {
    $$("[data-logout]").forEach((button) => {
      button.addEventListener("click", () => {
        clearSession();
        playSound("notification");
        window.location.href = "login.html";
      });
    });
  }

  function setupActiveNavigation() {
    $$("[data-nav]").forEach((link) => {
      if (link.dataset.nav === page) {
        link.classList.add("active");
      }
    });
  }

  function setupBalanceToggles() {
    $$("[data-toggle-balance]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = $(button.dataset.target);
        if (!target) return;
        const amount = Number(target.dataset.amount || 0);
        const hidden = target.dataset.hidden === "true";
        setBalanceText(target, amount, !hidden);
        const icon = $("i", button);
        if (icon) icon.setAttribute("data-lucide", hidden ? "eye-off" : "eye");
        refreshIcons();
      });
    });
  }

  function renderSharedUserData() {
    const user = getCurrentUser();
    if (!user) return;
    $$("[data-user-name]").forEach((el) => {
      el.textContent = user.fullName;
    });
    $$("[data-user-email]").forEach((el) => {
      el.textContent = user.email;
    });
    $$("[data-user-username]").forEach((el) => {
      el.textContent = user.username;
    });
    $$("[data-account-number]").forEach((el) => {
      el.textContent = user.accountNumber;
    });
    $$("[data-account-mask]").forEach((el) => {
      el.textContent = maskAccount(user.accountNumber);
    });
    $$("[data-balance-value]").forEach((el) => {
      el.dataset.amount = String(user.balance);
      setBalanceText(el, user.balance, el.dataset.hidden === "true");
    });
    $$("[data-avatar]").forEach((el) => renderAvatar(el, user));
  }

  function renderAvatar(container, user) {
    if (user.profilePhoto) {
      container.innerHTML = `<img src="${user.profilePhoto}" alt="Foto profil ${escapeHtml(user.fullName)}">`;
      return;
    }
    const initial = (user.fullName || user.username || "D").trim().slice(0, 1).toUpperCase();
    container.innerHTML = `<span class="avatar-fallback">${escapeHtml(initial)}</span>`;
  }

  function setBalanceText(el, amount, hidden) {
    el.dataset.hidden = hidden ? "true" : "false";
    el.textContent = hidden ? "Rp ********" : formatCurrency(amount);
  }

  function initLandingPage() {
    refreshIcons();
  }

  function initRegisterPage() {
    const form = $("#registerForm");
    if (!form) return;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const fullName = $("#fullName").value.trim();
      const email = $("#email").value.trim();
      const username = $("#username").value.trim();
      const password = $("#password").value;
      const confirmPassword = $("#confirmPassword").value;

      if (!fullName || !email || !username || !password || !confirmPassword) {
        showToast("Semua input wajib diisi.", "error");
        playSound("error");
        return;
      }

      if (password.length < 8) {
        showToast("Password minimal 8 karakter.", "error");
        playSound("error");
        return;
      }

      if (password !== confirmPassword) {
        showToast("Konfirmasi password belum sama.", "error");
        playSound("error");
        return;
      }

      const users = getUsers();
      if (users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
        showToast("Username sudah digunakan.", "error");
        playSound("error");
        return;
      }

      if (users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
        showToast("Email sudah terdaftar.", "error");
        playSound("error");
        return;
      }

      const accountNumber = createAccountNumber();
      const createdAt = new Date().toISOString();
      users.push({
        userId: createUserId(),
        fullName,
        email,
        username,
        password,
        role: "user",
        status: "Aktif",
        accountNumber,
        balance: 5000000,
        profilePhoto: "",
        createdAt
      });
      saveUsers(users);
      const accounts = getAccounts();
      accounts.push({
        accountId: createAccountId(),
        accountNumber,
        ownerUsername: username,
        ownerName: fullName,
        accountType: "Digital",
        balance: 5000000,
        status: "Aktif",
        createdAt
      });
      saveAccounts(accounts);
      showToast("Register berhasil. Silakan login.", "success");
      playSound("notification");
      form.reset();
      window.setTimeout(() => {
        window.location.href = "login.html";
      }, 900);
    });
  }

  function initLoginPage() {
    const form = $("#loginForm");
    if (!form) return;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const username = $("#loginUsername").value.trim();
      const password = $("#loginPassword").value;
      const submit = $("#loginSubmit");

      if (!username || !password) {
        showToast("Username dan password wajib diisi.", "error");
        playSound("error");
        return;
      }

      const user = getUsers().find((item) => item.username === username && item.password === password);
      if (!user) {
        showToast("Login gagal. Periksa username atau password.", "error");
        playSound("error");
        return;
      }

      if (user.status === "Nonaktif") {
        showToast("Akun sedang nonaktif. Hubungi admin.", "error");
        playSound("error");
        return;
      }

      setSession(user.username);
      playSound("login");
      showToast("Login berhasil. Mengalihkan ke dashboard.", "success");
      if (submit) submit.classList.add("loading");
      const destination = user.role === "admin" ? "admin-dashboard.html" : "dashboard.html";
      window.DigiBankAnimation?.showLoadingOverlay?.("Memverifikasi role dan session login...", 1000, () => {
        window.location.href = destination;
      });
      if (!window.DigiBankAnimation) {
        window.setTimeout(() => {
          window.location.href = destination;
        }, 700);
      }
    });
  }

  function initDashboardPage() {
    const user = getCurrentUser();
    if (!user) return;
    renderDashboardStats(user);
    renderRecentTransactions(user.username);
    renderDashboardMiniChart(user.username);
    renderDashboardPromos();
    window.DigiBankAnimation?.setupPageAnimations?.();
  }

  function renderDashboardStats(user) {
    const transactions = getUserTransactions(user.username);
    const outgoing = transactions.filter((item) => item.type === "out").length;
    const incoming = transactions.filter((item) => item.type === "in").length;
    const txCount = $("[data-dashboard-count]");
    const outCount = $("[data-dashboard-out]");
    const inCount = $("[data-dashboard-in]");
    if (txCount) txCount.textContent = transactions.length;
    if (outCount) outCount.textContent = outgoing;
    if (inCount) inCount.textContent = incoming;
  }

  function renderRecentTransactions(username) {
    const list = $("#recentTransactions");
    if (!list) return;
    const transactions = getUserTransactions(username).slice(0, 4);
    if (!transactions.length) {
      list.innerHTML = `<div class="empty-state">Belum ada aktivitas transaksi.</div>`;
      return;
    }
    list.innerHTML = transactions.map(transactionTemplate).join("");
    refreshIcons();
    window.DigiBankAnimation?.setupPageAnimations?.();
  }

  function renderDashboardPromos() {
    const grid = $("#userPromoGrid");
    if (!grid) return;
    const promos = getPromos()
      .filter((promo) => promo.status === "Aktif")
      .slice(0, 3);

    if (!promos.length) {
      grid.innerHTML = `<div class="empty-state">Belum ada promo aktif dari admin.</div>`;
      return;
    }

    const classes = ["gold", "tech", "secure"];
    grid.innerHTML = promos.map((promo, index) => `
      <article class="offer-card ${classes[index % classes.length]}">
        <div class="offer-content">
          <small>${escapeHtml(promo.status)}</small>
          <h3>${escapeHtml(promo.title)}</h3>
          <p>${escapeHtml(promo.description || "")}</p>
        </div>
      </article>
    `).join("");
  }

  function renderDashboardMiniChart(username) {
    const canvas = $("#dashboardChart");
    if (!canvas) return;
    const totals = getTypeTotals(getUserTransactions(username));
    renderChart(canvas, {
      type: "doughnut",
      data: {
        labels: ["Masuk", "Keluar"],
        datasets: [{
          data: [totals.income || 1, totals.outcome || 1],
          backgroundColor: ["#22c55e", "#f43f5e"],
          borderWidth: 0
        }]
      },
      options: {
        plugins: {
          legend: {
            position: "bottom"
          }
        },
        maintainAspectRatio: false
      }
    });
  }

  function initSaldoPage() {
    const user = getCurrentUser();
    if (!user) return;
    const animated = $("#animatedBalance");
    if (animated) {
      animated.dataset.amount = String(user.balance);
      animateCurrency(animated, user.balance);
    }
    renderSaldoSummary(user.username, user.balance);
    renderSaldoChart(user.username, user.balance);
  }

  function renderSaldoSummary(username, balance) {
    const totals = getTypeTotals(getUserTransactions(username));
    setText("[data-summary-balance]", formatCurrency(balance));
    setText("[data-summary-out]", formatCurrency(totals.outcome));
    setText("[data-summary-in]", formatCurrency(totals.income));
    setText("[data-summary-count]", String(totals.count));
  }

  function renderSaldoChart(username, balance) {
    const canvas = $("#saldoChart");
    if (!canvas) return;
    const totals = getTypeTotals(getUserTransactions(username));
    renderChart(canvas, {
      type: "bar",
      data: {
        labels: ["Transfer Masuk", "Transfer Keluar", "Saldo Saat Ini"],
        datasets: [{
          label: "Nominal",
          data: [totals.income, totals.outcome, balance],
          backgroundColor: ["#22c55e", "#f43f5e", "#145fe8"],
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            ticks: {
              callback: (value) => compactCurrency(value)
            }
          }
        },
        plugins: {
          legend: {
            display: false
          }
        }
      }
    });
  }

  function initTransferPage() {
    const form = $("#transferForm");
    const otpButton = $("#generateOtp");
    const otpPanel = $("#otpPanel");

    if (!form || !otpButton || !otpPanel) return;
    populateTransferBanks();

    form.addEventListener("input", (event) => {
      if (event.target.id !== "otpInput") {
        resetOtp();
      }
    });

    otpButton.addEventListener("click", () => {
      const draft = readTransferForm();
      if (!draft) return;
      transferDraft = draft;
      transferOtp = createOtp();
      $("#otpCode").textContent = transferOtp;
      $("#otpInput").value = "";
      otpPanel.classList.remove("hidden");
      startSignalWave("transferSignalCanvas");
      playSound("notification");
      showToast("OTP simulasi dibuat. Masukkan kode untuk konfirmasi.", "info");
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!transferDraft || !transferOtp) {
        showToast("Buat OTP terlebih dahulu.", "error");
        playSound("error");
        return;
      }

      const enteredOtp = $("#otpInput").value.trim();
      if (enteredOtp !== transferOtp) {
        showToast("OTP salah. Transfer dibatalkan.", "error");
        playSound("error");
        return;
      }

      const submit = $("#transferSubmit");
      if (submit) submit.classList.add("loading");
      startSignalWave("transferSignalCanvas");
      const complete = () => {
        finishTransfer(transferDraft);
        if (submit) submit.classList.remove("loading");
      };
      if (window.DigiBankAnimation) {
        window.DigiBankAnimation.showTransferProcessing(complete);
      } else {
        window.setTimeout(complete, 900);
      }
    });
  }

  function populateTransferBanks() {
    const select = $("#bankTujuan");
    if (!select) return;
    const activeBanks = getBanks().filter((bank) => bank.status === "Aktif");
    select.innerHTML = `<option value="">Pilih bank</option>` + activeBanks.map((bank) => (
      `<option value="${escapeHtml(bank.name)}">${escapeHtml(bank.name)} (${escapeHtml(bank.code)})</option>`
    )).join("");
  }

  function readTransferForm() {
    const user = getCurrentUser();
    if (!user) return null;
    const sourceAccount = getUserAccount(user.username);
    const bank = $("#bankTujuan").value.trim();
    const destinationAccount = $("#rekeningTujuan").value.trim();
    const counterparty = $("#namaPenerima").value.trim();
    const amount = Number($("#nominalTransfer").value);
    const note = $("#catatanTransfer").value.trim();

    if (user.status === "Nonaktif" || !sourceAccount || sourceAccount.status !== "Aktif") {
      showToast("Akun atau rekening sedang nonaktif sehingga transfer tidak dapat dilakukan.", "error");
      playSound("error");
      return null;
    }

    if (!bank || !destinationAccount || !counterparty || !$("#nominalTransfer").value.trim() || !note) {
      showToast("Semua input transfer wajib diisi.", "error");
      playSound("error");
      return null;
    }

    if (!Number.isFinite(amount)) {
      showToast("Nominal harus berupa angka.", "error");
      playSound("error");
      return null;
    }

    if (amount < 10000) {
      showToast("Nominal minimal Rp 10.000.", "error");
      playSound("error");
      return null;
    }

    if (amount > sourceAccount.balance) {
      showToast("Saldo tidak mencukupi.", "error");
      playSound("error");
      return null;
    }

    return {
      bank,
      account: destinationAccount,
      counterparty,
      amount,
      note
    };
  }

  function finishTransfer(draft) {
    const user = getCurrentUser();
    if (!user) return;
    const sourceAccount = getUserAccount(user.username);

    if (!sourceAccount || sourceAccount.status !== "Aktif" || user.status === "Nonaktif") {
      showToast("Akun atau rekening sedang nonaktif.", "error");
      playSound("error");
      return;
    }

    if (draft.amount > sourceAccount.balance) {
      showToast("Saldo tidak mencukupi.", "error");
      playSound("error");
      return;
    }

    const transaction = {
      id: createTransactionId(),
      owner: user.username,
      type: "out",
      senderName: user.fullName,
      receiverName: draft.counterparty,
      bank: draft.bank,
      account: draft.account,
      counterparty: draft.counterparty,
      amount: draft.amount,
      note: draft.note,
      status: "Berhasil",
      date: new Date().toISOString()
    };

    updateAccountBalance(user.username, sourceAccount.balance - draft.amount);

    const transactions = getTransactions();
    transactions.push(transaction);
    saveTransactions(transactions);
    playSound("success");
    showToast("Transfer berhasil. Bukti transaksi sudah dibuat.", "success");
    renderReceipt(transaction);
    $("#transferForm").reset();
    resetOtp();
    renderSharedUserData();
    window.DigiBankAnimation?.revealReceipt?.();
  }

  function resetOtp() {
    transferDraft = null;
    transferOtp = "";
    const otpPanel = $("#otpPanel");
    if (otpPanel) otpPanel.classList.add("hidden");
  }

  function renderReceipt(transaction) {
    const receipt = $("#transferReceipt");
    if (!receipt) return;
    receipt.classList.remove("hidden");
    receipt.innerHTML = `
      <div class="receipt-header">
        <div>
          <span class="badge"><i data-lucide="badge-check" class="icon"></i> Berhasil</span>
          <h3>Bukti Transaksi Digital</h3>
        </div>
        <button class="btn btn-outline no-print" type="button" data-print-receipt>
          <i data-lucide="printer" class="icon"></i>
          Cetak
        </button>
      </div>
      <div class="receipt-row"><span>ID Transaksi</span><span>${escapeHtml(transaction.id)}</span></div>
      <div class="receipt-row"><span>Waktu</span><span>${formatDate(transaction.date)}</span></div>
      <div class="receipt-row"><span>Bank Tujuan</span><span>${escapeHtml(transaction.bank)}</span></div>
      <div class="receipt-row"><span>Penerima</span><span>${escapeHtml(transaction.counterparty)}</span></div>
      <div class="receipt-row"><span>Rekening</span><span>${maskAccount(transaction.account)}</span></div>
      <div class="receipt-row"><span>Nominal</span><span>${formatCurrency(transaction.amount)}</span></div>
      <div class="receipt-row"><span>Catatan</span><span>${escapeHtml(transaction.note)}</span></div>
    `;
    $("[data-print-receipt]", receipt).addEventListener("click", () => window.print());
    refreshIcons();
  }

  function initAktivitasPage() {
    const user = getCurrentUser();
    if (!user) return;
    const state = {
      filter: "all",
      query: ""
    };

    const render = () => renderActivityList(user.username, state);
    render();
    renderActivityChart(user.username);

    $$("[data-filter]").forEach((button) => {
      button.addEventListener("click", () => {
        $$("[data-filter]").forEach((item) => item.classList.remove("active"));
        button.classList.add("active");
        state.filter = button.dataset.filter;
        render();
      });
    });

    const search = $("#searchTransaction");
    if (search) {
      search.addEventListener("input", () => {
        state.query = search.value.trim().toLowerCase();
        render();
      });
    }
  }

  function renderActivityList(username, state) {
    const list = $("#activityList");
    if (!list) return;
    let transactions = getUserTransactions(username);
    if (state.filter !== "all") {
      transactions = transactions.filter((item) => item.type === state.filter);
    }
    if (state.query) {
      transactions = transactions.filter((item) => item.counterparty.toLowerCase().includes(state.query));
    }

    if (!transactions.length) {
      list.innerHTML = `<div class="empty-state">Transaksi tidak ditemukan.</div>`;
      return;
    }

    list.innerHTML = transactions.map(transactionTemplate).join("");
    refreshIcons();
  }

  function renderActivityChart(username) {
    const canvas = $("#activityChart");
    if (!canvas) return;
    const totals = getTypeTotals(getUserTransactions(username));
    renderChart(canvas, {
      type: "line",
      data: {
        labels: ["Transfer Masuk", "Transfer Keluar", "Total Aktivitas"],
        datasets: [{
          label: "Jumlah",
          data: [totals.inCount, totals.outCount, totals.count],
          borderColor: "#145fe8",
          backgroundColor: "rgba(20, 95, 232, 0.14)",
          fill: true,
          tension: 0.38
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              precision: 0
            }
          }
        }
      }
    });
  }

  function initProfilPage() {
    const user = getCurrentUser();
    if (!user) return;
    renderProfile(user);
    setupProfileUpload();
  }

  function renderProfile(user) {
    const profilePhoto = $("#profilePhoto");
    if (profilePhoto) renderAvatar(profilePhoto, user);
    setText("[data-profile-name]", user.fullName);
    setText("[data-profile-email]", user.email);
    setText("[data-profile-username]", user.username);
    setText("[data-profile-account]", maskAccount(user.accountNumber));
  }

  function setupProfileUpload() {
    const input = $("#profileUpload");
    if (!input) return;
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("File harus berupa gambar.", "error");
        playSound("error");
        return;
      }

      const originalReader = new FileReader();
      originalReader.onload = (event) => {
        const originalData = event.target.result;
        setImage("#originalPreview", originalData);
        setText("#originalSize", formatBytes(file.size));
        window.DigiBankAnimation?.animateCompressionProgress?.("#compressionProgress");
        compressImage(originalData, (compressedData) => {
          const compressedSize = dataUrlSize(compressedData);
          setImage("#compressedPreview", compressedData);
          setText("#compressedSize", formatBytes(compressedSize));
          const reduction = Math.max(0, Math.round((1 - compressedSize / file.size) * 100));
          setText("#compressionPercent", `${reduction}%`);
          try {
            const updated = updateCurrentUser((current) => ({
              ...current,
              profilePhoto: compressedData,
              profileUpdatedAt: new Date().toISOString()
            }));
            if (updated) {
              renderSharedUserData();
              renderProfile(updated);
              showToast("Foto profil berhasil dikompresi dan disimpan.", "success");
              playSound("notification");
            }
          } catch (error) {
            showToast("Gambar terlalu besar untuk LocalStorage. Coba file yang lebih kecil.", "error");
            playSound("error");
          }
        });
      };
      originalReader.readAsDataURL(file);
    });
  }

  function compressImage(dataUrl, callback) {
    const image = new Image();
    image.onload = () => {
      const maxSide = 900;
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      callback(canvas.toDataURL("image/jpeg", 0.72));
    };
    image.src = dataUrl;
  }

  function initTeknologiPage() {
    $$("[data-demo-audio]").forEach((button) => {
      button.addEventListener("click", () => {
        const kind = button.dataset.demoAudio;
        playSound(kind);
        window.DigiBankAnimation?.startAudioVisualization?.("audioVisualizerCanvas");
        showToast(`Demo audio ${button.textContent.trim()} diputar.`, "info");
      });
    });

    const signalButton = $("#startSignal");
    if (signalButton) {
      signalButton.addEventListener("click", () => startSignalWave("mediaSignalCanvas"));
    }

    const startViz = $("#startAudioViz");
    const stopViz = $("#stopAudioViz");
    if (startViz) {
      startViz.addEventListener("click", () => {
        window.DigiBankAnimation?.startAudioVisualization?.("audioVisualizerCanvas");
        playSound("notification");
      });
    }
    if (stopViz) {
      stopViz.addEventListener("click", () => {
        window.DigiBankAnimation?.stopAudioVisualization?.();
        showToast("Visualisasi audio dihentikan.", "info");
      });
    }

    renderMediaChart();
  }

  function renderMediaChart() {
    const canvas = $("#mediaChart");
    if (!canvas) return;
    renderChart(canvas, {
      type: "radar",
      data: {
        labels: ["Text", "Image", "Audio", "Animation", "Chart", "Security"],
        datasets: [{
          label: "Implementasi",
          data: [95, 88, 80, 86, 84, 90],
          borderColor: "#145fe8",
          backgroundColor: "rgba(20, 95, 232, 0.18)",
          pointBackgroundColor: "#6c2bd9"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            beginAtZero: true,
            max: 100
          }
        }
      }
    });
  }

  function initGuidebookPage() {
    const printButton = $("#printGuidebook");
    if (printButton) {
      printButton.addEventListener("click", () => window.print());
    }
  }

  function transactionTemplate(transaction) {
    const normalizedType = normalizeTransactionType(transaction.type);
    const isOut = normalizedType === "out";
    const iconMap = {
      out: "send",
      in: "download",
      topup: "plus-circle",
      adjustment: "settings"
    };
    const titleMap = {
      out: "Transfer Keluar",
      in: "Transfer Masuk",
      topup: "Top Up",
      adjustment: "Admin Adjustment"
    };
    const icon = iconMap[normalizedType] || "receipt-text";
    const color = isOut ? "icon-rose" : normalizedType === "adjustment" ? "icon-amber" : "icon-green";
    const title = titleMap[normalizedType] || "Transaksi";
    const amountClass = isOut ? "amount-out" : "amount-in";
    const sign = isOut ? "-" : "+";
    const counterparty = transaction.counterparty || transaction.receiverName || transaction.senderName || "Manual";

    return `
      <article class="transaction-card">
        <div class="icon-box ${color}">
          <i data-lucide="${icon}" class="icon"></i>
        </div>
        <div>
          <h3>${title} - ${escapeHtml(counterparty)}</h3>
          <p>${formatDate(transaction.date)} - ${escapeHtml(transaction.bank)} - ${maskAccount(transaction.account)}</p>
          <p>Status: ${escapeHtml(transaction.status)}${transaction.note ? ` - ${escapeHtml(transaction.note)}` : ""}</p>
        </div>
        <div class="transaction-amount ${amountClass}">${sign}${formatCurrency(transaction.amount)}</div>
      </article>
    `;
  }

  function normalizeTransactionType(type) {
    if (type === "Transfer Keluar") return "out";
    if (type === "Transfer Masuk") return "in";
    return type || "out";
  }

  function getTypeTotals(transactions) {
    return transactions.reduce((totals, item) => {
      totals.count += 1;
      if (item.type === "out") {
        totals.outcome += Number(item.amount) || 0;
        totals.outCount += 1;
      } else {
        totals.income += Number(item.amount) || 0;
        totals.inCount += 1;
      }
      return totals;
    }, {
      income: 0,
      outcome: 0,
      count: 0,
      inCount: 0,
      outCount: 0
    });
  }

  function renderChart(canvas, config) {
    if (!canvas) return;
    if (window.Chart) {
      if (chartInstances[canvas.id]) {
        chartInstances[canvas.id].destroy();
      }
      chartInstances[canvas.id] = new Chart(canvas.getContext("2d"), config);
      return;
    }
    renderFallbackChart(canvas, config.data);
  }

  function renderFallbackChart(canvas, data) {
    const ctx = canvas.getContext("2d");
    const labels = data.labels || [];
    const dataset = (data.datasets && data.datasets[0]) || { data: [] };
    const values = dataset.data.map((item) => Number(item) || 0);
    const width = canvas.width = canvas.offsetWidth || 640;
    const height = canvas.height = canvas.offsetHeight || 280;
    const max = Math.max(...values, 1);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#f8fbff";
    ctx.fillRect(0, 0, width, height);
    const gap = 18;
    const barWidth = (width - gap * (values.length + 1)) / Math.max(values.length, 1);
    values.forEach((value, index) => {
      const barHeight = (height - 76) * (value / max);
      const x = gap + index * (barWidth + gap);
      const y = height - 44 - barHeight;
      ctx.fillStyle = Array.isArray(dataset.backgroundColor) ? dataset.backgroundColor[index] : "#145fe8";
      ctx.fillRect(x, y, barWidth, barHeight);
      ctx.fillStyle = "#697892";
      ctx.font = "12px Inter, Arial";
      ctx.textAlign = "center";
      ctx.fillText(labels[index] || "", x + barWidth / 2, height - 18);
    });
  }

  function startSignalWave(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let tick = 0;
    const draw = () => {
      const width = canvas.width = canvas.offsetWidth || 640;
      const height = canvas.height = canvas.offsetHeight || 150;
      ctx.clearRect(0, 0, width, height);
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, "#071b3a");
      gradient.addColorStop(1, "#102b60");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      drawWave(ctx, width, height, tick, "#38bdf8", 20, 0.018);
      drawWave(ctx, width, height, tick + 55, "#a78bfa", 32, 0.014);
      drawWave(ctx, width, height, tick + 110, "#34d399", 12, 0.026);
      tick += 3;
      waveFrame = window.requestAnimationFrame(draw);
    };
    if (waveFrame) window.cancelAnimationFrame(waveFrame);
    draw();
    window.setTimeout(() => {
      if (waveFrame) window.cancelAnimationFrame(waveFrame);
      waveFrame = null;
    }, 9000);
  }

  function drawWave(ctx, width, height, tick, color, amplitude, frequency) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let x = 0; x <= width; x += 4) {
      const y = height / 2 + Math.sin((x + tick) * frequency) * amplitude;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function animateCurrency(el, target, duration = 900) {
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(target * eased);
      el.textContent = formatCurrency(value);
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function createAccountNumber() {
    return `88${Math.floor(10000000 + Math.random() * 89999999)}`;
  }

  function createUserId() {
    return `USR-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  }

  function createAccountId() {
    return `ACC-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  }

  function createTransactionId() {
    return `DBM-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  function createOtp() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(Number(value) || 0);
  }

  function compactCurrency(value) {
    const number = Number(value) || 0;
    if (number >= 1000000) return `Rp ${Math.round(number / 1000000)} jt`;
    if (number >= 1000) return `Rp ${Math.round(number / 1000)} rb`;
    return `Rp ${number}`;
  }

  function formatDate(date) {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(date));
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 KB";
    const units = ["B", "KB", "MB"];
    let size = bytes;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
      size /= 1024;
      unit += 1;
    }
    return `${size.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
  }

  function dataUrlSize(dataUrl) {
    const base64 = String(dataUrl).split(",")[1] || "";
    return Math.round(base64.length * 0.75);
  }

  function maskAccount(account) {
    const clean = String(account || "").replace(/\D/g, "");
    if (clean.length <= 8) return clean;
    return `${clean.slice(0, 4)} **** **** ${clean.slice(-4)}`;
  }

  function setText(selector, text) {
    const el = $(selector);
    if (el) el.textContent = text;
  }

  function setImage(selector, src) {
    const frame = $(selector);
    if (!frame) return;
    frame.innerHTML = `<img src="${src}" alt="Preview gambar">`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  window.DigiBankApp = {
    keys,
    formatCurrency,
    formatDate,
    formatBytes,
    maskAccount,
    createTransactionId,
    createAccountNumber,
    refreshIcons,
    showToast,
    getUsers,
    saveUsers,
    getAccounts,
    saveAccounts,
    getBanks,
    saveBanks,
    getPromos,
    savePromos,
    getTransactions,
    saveTransactions
  };
})();
