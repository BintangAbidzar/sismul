(() => {
  "use strict";

  const page = document.body.dataset.page || "";
  const app = () => window.DigiBankApp;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  document.addEventListener("DOMContentLoaded", () => {
    if (!page.startsWith("admin-")) return;
    if (!requireAdmin()) return;
    setupAdminNav();
    setupModalClosers();

    const handlers = {
      "admin-dashboard": initAdminDashboard,
      "admin-nasabah": initNasabah,
      "admin-rekening": initRekening,
      "admin-bank": initBank,
      "admin-transaksi": initTransaksi,
      "admin-promo": initPromo
    };

    handlers[page]?.();
    app()?.refreshIcons?.();
    window.DigiBankAnimation?.setupPageAnimations?.();
  });

  function requireAdmin() {
    const session = read("digibank_session", null);
    if (!session?.username) {
      window.location.href = "login.html";
      return false;
    }
    const user = users().find((item) => item.username === session.username);
    if (!user || user.role !== "admin") {
      window.location.href = "dashboard.html";
      return false;
    }
    $$("[data-admin-name]").forEach((el) => {
      el.textContent = user.fullName || "Admin";
    });
    return true;
  }

  function setupAdminNav() {
    $$("[data-admin-nav]").forEach((link) => {
      if (link.dataset.adminNav === page) link.classList.add("active");
    });
  }

  function setupModalClosers() {
    $$("[data-modal-close]").forEach((button) => {
      button.addEventListener("click", () => closeModal(button.closest(".modal")));
    });
    $$(".modal").forEach((modal) => {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal(modal);
      });
    });
  }

  function initAdminDashboard() {
    renderAdminStats();
    renderAdminRecentTransactions();
    renderAdminChart();
  }

  function renderAdminStats() {
    const userList = users().filter((user) => user.role !== "admin");
    const accountList = accounts();
    const txList = transactions();
    const bankList = banks();
    const promoList = promos().filter((promo) => promo.status === "Aktif");
    setText("#totalNasabah", userList.length);
    setText("#totalRekening", accountList.length);
    setText("#totalTransaksi", txList.length);
    setText("#totalSaldo", formatCurrency(accountList.reduce((sum, account) => sum + Number(account.balance || 0), 0)));
    setText("#totalBank", bankList.length);
    setText("#totalPromo", promoList.length);
    animateAdminCounters();
  }

  function renderAdminRecentTransactions() {
    const body = $("#adminRecentTransactions");
    if (!body) return;
    const rows = transactions()
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 6)
      .map((tx) => transactionRow(tx, false))
      .join("");
    body.innerHTML = rows || `<tr><td colspan="7">Belum ada transaksi.</td></tr>`;
  }

  function renderAdminChart() {
    const canvas = $("#adminTransactionChart");
    if (!canvas) return;
    const txList = transactions();
    const count = (type) => txList.filter((tx) => normalizeType(tx.type) === type).length;
    if (window.Chart) {
      new Chart(canvas.getContext("2d"), {
        type: "bar",
        data: {
          labels: ["Keluar", "Masuk", "Top Up", "Adjustment"],
          datasets: [{
            data: [count("out"), count("in"), count("topup"), count("adjustment")],
            backgroundColor: ["#f43f5e", "#22c55e", "#145fe8", "#f59e0b"],
            borderRadius: 8
          }]
        },
        options: {
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
        }
      });
    }
  }

  function initNasabah() {
    const modal = $("#nasabahModal");
    const form = $("#nasabahForm");
    $("#openNasabahModal")?.addEventListener("click", () => openNasabahModal());
    $("#nasabahSearch")?.addEventListener("input", renderNasabahTable);
    form?.addEventListener("submit", saveNasabah);
    $("#nasabahTableBody")?.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-user]");
      const remove = event.target.closest("[data-delete-user]");
      if (edit) openNasabahModal(edit.dataset.editUser);
      if (remove) deleteNasabah(remove.dataset.deleteUser);
    });
    renderNasabahTable();

    function openNasabahModal(username = "") {
      form.reset();
      $("#nasabahUsername").disabled = false;
      $("#nasabahPassword").required = true;
      $("#nasabahModalTitle").textContent = username ? "Edit Nasabah" : "Tambah Nasabah";
      $("#nasabahOriginalUsername").value = username;
      const user = users().find((item) => item.username === username);
      if (user) {
        $("#nasabahFullName").value = user.fullName || "";
        $("#nasabahEmail").value = user.email || "";
        $("#nasabahUsername").value = user.username || "";
        $("#nasabahUsername").disabled = true;
        $("#nasabahPassword").required = false;
        $("#nasabahAccountNumber").value = user.accountNumber || "";
        $("#nasabahStatus").value = user.status || "Aktif";
      } else {
        $("#nasabahAccountNumber").value = app()?.createAccountNumber?.() || createAccountNumber();
      }
      openModal(modal);
    }
  }

  function saveNasabah(event) {
    event.preventDefault();
    const originalUsername = $("#nasabahOriginalUsername").value;
    const fullName = $("#nasabahFullName").value.trim();
    const email = $("#nasabahEmail").value.trim();
    const username = $("#nasabahUsername").value.trim();
    const password = $("#nasabahPassword").value;
    const accountNumber = $("#nasabahAccountNumber").value.trim();
    const status = $("#nasabahStatus").value;
    if (!fullName || !email || !username || !accountNumber) return toast("Semua data nasabah wajib diisi.", "error");

    const userList = users();
    const duplicate = userList.some((user) => user.username === username && user.username !== originalUsername);
    if (duplicate) return toast("Username sudah digunakan.", "error");

    if (originalUsername) {
      const index = userList.findIndex((user) => user.username === originalUsername);
      userList[index] = {
        ...userList[index],
        fullName,
        email,
        accountNumber,
        status
      };
      if (password) userList[index].password = password;
    } else {
      if (!password || password.length < 8) return toast("Password nasabah minimal 8 karakter.", "error");
      userList.push({
        userId: createId("USR"),
        fullName,
        email,
        username,
        password,
        role: "user",
        status,
        accountNumber,
        balance: 0,
        profilePhoto: "",
        createdAt: new Date().toISOString()
      });
    }
    saveUsers(userList);
    ensureAccountForUser(userList.find((user) => user.username === (originalUsername || username)));
    closeModal($("#nasabahModal"));
    toast("Data nasabah disimpan.", "success");
    renderNasabahTable();
  }

  function renderNasabahTable() {
    const query = ($("#nasabahSearch")?.value || "").toLowerCase();
    const body = $("#nasabahTableBody");
    if (!body) return;
    const rows = users()
      .filter((user) => user.role !== "admin")
      .filter((user) => `${user.fullName} ${user.username}`.toLowerCase().includes(query))
      .map((user) => `
        <tr>
          <td>${escapeHtml(user.userId || "-")}</td>
          <td><strong>${escapeHtml(user.fullName)}</strong><span>${escapeHtml(user.email)}</span></td>
          <td>${escapeHtml(user.username)}</td>
          <td>${maskAccount(user.accountNumber)}</td>
          <td>${statusBadge(user.status || "Aktif")}</td>
          <td>${shortDate(user.createdAt)}</td>
          <td class="crud-actions">
            <button class="btn btn-icon btn-outline" type="button" data-edit-user="${escapeHtml(user.username)}" aria-label="Edit"><i data-lucide="pencil" class="icon"></i></button>
            <button class="btn btn-icon btn-danger" type="button" data-delete-user="${escapeHtml(user.username)}" aria-label="Hapus"><i data-lucide="trash-2" class="icon"></i></button>
          </td>
        </tr>
      `).join("");
    body.innerHTML = rows || `<tr><td colspan="7">Data nasabah tidak ditemukan.</td></tr>`;
    app()?.refreshIcons?.();
  }

  function deleteNasabah(username) {
    if (!confirm("Hapus nasabah ini? Rekening nasabah juga akan dihapus.")) return;
    saveUsers(users().filter((user) => user.username !== username));
    saveAccounts(accounts().filter((account) => account.ownerUsername !== username));
    toast("Nasabah dihapus.", "success");
    renderNasabahTable();
  }

  function initRekening() {
    const form = $("#rekeningForm");
    $("#openRekeningModal")?.addEventListener("click", () => openRekeningModal());
    $("#rekeningTableBody")?.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-account]");
      const remove = event.target.closest("[data-delete-account]");
      const toggle = event.target.closest("[data-toggle-account]");
      if (edit) openRekeningModal(edit.dataset.editAccount);
      if (remove) deleteRekening(remove.dataset.deleteAccount);
      if (toggle) toggleRekening(toggle.dataset.toggleAccount);
    });
    $("#rekeningOwnerUsername")?.addEventListener("change", syncOwnerName);
    form?.addEventListener("submit", saveRekening);
    renderOwnerOptions();
    renderRekeningTable();

    function openRekeningModal(accountId = "") {
      form.reset();
      $("#rekeningModalTitle").textContent = accountId ? "Edit Rekening" : "Tambah Rekening";
      $("#rekeningId").value = accountId;
      const account = accounts().find((item) => item.accountId === accountId);
      renderOwnerOptions(account?.ownerUsername || "");
      if (account) {
        $("#rekeningNumber").value = account.accountNumber || "";
        $("#rekeningOwnerName").value = account.ownerName || "";
        $("#rekeningType").value = account.accountType || "Digital";
        $("#rekeningBalance").value = account.balance || 0;
        $("#rekeningStatus").value = account.status || "Aktif";
      } else {
        $("#rekeningNumber").value = app()?.createAccountNumber?.() || createAccountNumber();
        $("#rekeningBalance").value = 0;
      }
      openModal($("#rekeningModal"));
    }
  }

  function renderOwnerOptions(selected = "") {
    const select = $("#rekeningOwnerUsername");
    if (!select) return;
    const options = users()
      .filter((user) => user.role !== "admin")
      .map((user) => `<option value="${escapeHtml(user.username)}" ${user.username === selected ? "selected" : ""}>${escapeHtml(user.fullName)} (${escapeHtml(user.username)})</option>`)
      .join("");
    select.innerHTML = `<option value="">Pemilik manual</option>${options}`;
    syncOwnerName();
  }

  function syncOwnerName() {
    const selected = $("#rekeningOwnerUsername")?.value;
    const owner = users().find((user) => user.username === selected);
    if (owner && $("#rekeningOwnerName")) {
      $("#rekeningOwnerName").value = owner.fullName;
    }
  }

  function saveRekening(event) {
    event.preventDefault();
    const accountId = $("#rekeningId").value || createId("ACC");
    const accountNumber = $("#rekeningNumber").value.trim();
    const ownerUsername = $("#rekeningOwnerUsername").value;
    const ownerName = $("#rekeningOwnerName").value.trim();
    const accountType = $("#rekeningType").value;
    const balance = Number($("#rekeningBalance").value);
    const status = $("#rekeningStatus").value;
    if (!accountNumber) return toast("Nomor rekening tidak boleh kosong.", "error");
    if (!Number.isFinite(balance) || balance < 0) return toast("Saldo harus angka dan tidak boleh negatif.", "error");
    const accountList = accounts();
    if (accountList.some((account) => account.accountNumber === accountNumber && account.accountId !== accountId)) {
      return toast("Nomor rekening harus unik.", "error");
    }
    const existing = accountList.findIndex((account) => account.accountId === accountId);
    const payload = { accountId, accountNumber, ownerUsername, ownerName, accountType, balance, status, createdAt: new Date().toISOString() };
    if (existing === -1) accountList.push(payload);
    else accountList[existing] = { ...accountList[existing], ...payload, createdAt: accountList[existing].createdAt };
    saveAccounts(accountList);
    syncUserFromAccount(payload);
    closeModal($("#rekeningModal"));
    toast("Data rekening disimpan.", "success");
    renderRekeningTable();
  }

  function renderRekeningTable() {
    const accountList = accounts();
    const body = $("#rekeningTableBody");
    if (!body) return;
    setText("#rekeningCount", accountList.length);
    setText("#rekeningBalanceTotal", formatCurrency(accountList.reduce((sum, item) => sum + Number(item.balance || 0), 0)));
    body.innerHTML = accountList.map((account) => `
      <tr>
        <td>${escapeHtml(account.accountId)}</td>
        <td>${maskAccount(account.accountNumber)}</td>
        <td><strong>${escapeHtml(account.ownerName || "-")}</strong><span>${escapeHtml(account.ownerUsername || "manual")}</span></td>
        <td>${escapeHtml(account.accountType)}</td>
        <td>${formatCurrency(account.balance)}</td>
        <td>${statusBadge(account.status)}</td>
        <td class="crud-actions">
          <button class="btn btn-icon btn-outline" type="button" data-edit-account="${escapeHtml(account.accountId)}" aria-label="Edit"><i data-lucide="pencil" class="icon"></i></button>
          <button class="btn btn-icon btn-soft" type="button" data-toggle-account="${escapeHtml(account.accountId)}" aria-label="Blokir atau aktifkan"><i data-lucide="shield" class="icon"></i></button>
          <button class="btn btn-icon btn-danger" type="button" data-delete-account="${escapeHtml(account.accountId)}" aria-label="Hapus"><i data-lucide="trash-2" class="icon"></i></button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="7">Belum ada rekening.</td></tr>`;
    app()?.refreshIcons?.();
  }

  function deleteRekening(accountId) {
    if (!confirm("Hapus rekening ini?")) return;
    saveAccounts(accounts().filter((account) => account.accountId !== accountId));
    toast("Rekening dihapus.", "success");
    renderRekeningTable();
  }

  function toggleRekening(accountId) {
    const accountList = accounts();
    const account = accountList.find((item) => item.accountId === accountId);
    if (!account) return;
    account.status = account.status === "Aktif" ? "Diblokir" : "Aktif";
    saveAccounts(accountList);
    toast(`Rekening ${account.status.toLowerCase()}.`, "success");
    renderRekeningTable();
  }

  function initBank() {
    const form = $("#bankForm");
    $("#openBankModal")?.addEventListener("click", () => openBankModal());
    $("#bankTableBody")?.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-bank]");
      const remove = event.target.closest("[data-delete-bank]");
      if (edit) openBankModal(edit.dataset.editBank);
      if (remove) deleteBank(remove.dataset.deleteBank);
    });
    form?.addEventListener("submit", saveBank);
    renderBankTable();

    function openBankModal(bankId = "") {
      form.reset();
      $("#bankModalTitle").textContent = bankId ? "Edit Bank Tujuan" : "Tambah Bank Tujuan";
      $("#bankId").value = bankId;
      const bank = banks().find((item) => item.bankId === bankId);
      if (bank) {
        $("#bankName").value = bank.name || "";
        $("#bankCode").value = bank.code || "";
        $("#bankLogo").value = bank.logo || "";
        $("#bankStatus").value = bank.status || "Aktif";
      }
      openModal($("#bankModal"));
    }
  }

  function saveBank(event) {
    event.preventDefault();
    const bankId = $("#bankId").value || createId("BNK");
    const name = $("#bankName").value.trim();
    const code = $("#bankCode").value.trim();
    const logo = $("#bankLogo").value.trim() || name.slice(0, 2).toUpperCase();
    const status = $("#bankStatus").value;
    if (!name || !code) return toast("Nama dan kode bank wajib diisi.", "error");
    const bankList = banks();
    const index = bankList.findIndex((bank) => bank.bankId === bankId);
    const payload = { bankId, name, code, logo, status };
    if (index === -1) bankList.push(payload);
    else bankList[index] = payload;
    saveBanks(bankList);
    closeModal($("#bankModal"));
    toast("Data bank tujuan disimpan.", "success");
    renderBankTable();
  }

  function renderBankTable() {
    const body = $("#bankTableBody");
    if (!body) return;
    body.innerHTML = banks().map((bank) => `
      <tr>
        <td><span class="bank-logo">${escapeHtml(bank.logo)}</span></td>
        <td><strong>${escapeHtml(bank.name)}</strong></td>
        <td>${escapeHtml(bank.code)}</td>
        <td>${statusBadge(bank.status)}</td>
        <td class="crud-actions">
          <button class="btn btn-icon btn-outline" type="button" data-edit-bank="${escapeHtml(bank.bankId)}" aria-label="Edit"><i data-lucide="pencil" class="icon"></i></button>
          <button class="btn btn-icon btn-danger" type="button" data-delete-bank="${escapeHtml(bank.bankId)}" aria-label="Hapus"><i data-lucide="trash-2" class="icon"></i></button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="5">Belum ada bank tujuan.</td></tr>`;
    app()?.refreshIcons?.();
  }

  function deleteBank(bankId) {
    if (!confirm("Hapus bank tujuan ini?")) return;
    saveBanks(banks().filter((bank) => bank.bankId !== bankId));
    toast("Bank tujuan dihapus.", "success");
    renderBankTable();
  }

  function initTransaksi() {
    const form = $("#transaksiForm");
    $("#openTransaksiModal")?.addEventListener("click", () => openTransaksiModal());
    $("#printReport")?.addEventListener("click", () => window.print());
    $("#statusFilter")?.addEventListener("change", renderTransaksiTable);
    $("#typeFilter")?.addEventListener("change", renderTransaksiTable);
    $("#transactionSearch")?.addEventListener("input", renderTransaksiTable);
    $("#transaksiTableBody")?.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-transaction]");
      const remove = event.target.closest("[data-delete-transaction]");
      if (edit) openTransaksiModal(edit.dataset.editTransaction);
      if (remove) deleteTransaction(remove.dataset.deleteTransaction);
    });
    form?.addEventListener("submit", saveTransaction);
    renderTransactionOwnerOptions();
    renderTransaksiTable();

    function openTransaksiModal(id = "") {
      form.reset();
      $("#transaksiModalTitle").textContent = id ? "Edit Transaksi" : "Tambah Transaksi Manual";
      $("#transaksiId").value = id;
      $("#transaksiDate").value = new Date().toISOString().slice(0, 16);
      const tx = transactions().find((item) => item.id === id);
      if (tx) {
        $("#transaksiDate").value = toLocalInputDate(tx.date);
        $("#transaksiType").value = normalizeType(tx.type);
        $("#transaksiOwner").value = tx.owner || "";
        $("#transaksiSender").value = tx.senderName || "";
        $("#transaksiReceiver").value = tx.receiverName || tx.counterparty || "";
        $("#transaksiBank").value = tx.bank || "";
        $("#transaksiAccount").value = tx.account || "";
        $("#transaksiAmount").value = tx.amount || 0;
        $("#transaksiNote").value = tx.note || "";
        $("#transaksiStatus").value = tx.status || "Berhasil";
      }
      openModal($("#transaksiModal"));
    }
  }

  function renderTransactionOwnerOptions() {
    const owner = $("#transaksiOwner");
    if (!owner) return;
    owner.innerHTML = `<option value="">Umum / Manual</option>` + users()
      .filter((user) => user.role !== "admin")
      .map((user) => `<option value="${escapeHtml(user.username)}">${escapeHtml(user.fullName)} (${escapeHtml(user.username)})</option>`)
      .join("");
  }

  function saveTransaction(event) {
    event.preventDefault();
    const id = $("#transaksiId").value || app()?.createTransactionId?.() || createId("DBM");
    const type = $("#transaksiType").value;
    const owner = $("#transaksiOwner").value;
    const receiverName = $("#transaksiReceiver").value.trim();
    const senderName = $("#transaksiSender").value.trim();
    const amount = Number($("#transaksiAmount").value);
    if (!Number.isFinite(amount) || amount <= 0) return toast("Nominal transaksi harus angka positif.", "error");
    const txList = transactions();
    const index = txList.findIndex((tx) => tx.id === id);
    const payload = {
      id,
      owner,
      type,
      senderName,
      receiverName,
      counterparty: receiverName || senderName || "Manual",
      bank: $("#transaksiBank").value.trim(),
      account: $("#transaksiAccount").value.trim(),
      amount,
      note: $("#transaksiNote").value.trim(),
      status: $("#transaksiStatus").value,
      date: new Date($("#transaksiDate").value || Date.now()).toISOString()
    };
    if (index === -1) txList.push(payload);
    else txList[index] = { ...txList[index], ...payload };
    saveTransactions(txList);
    closeModal($("#transaksiModal"));
    toast("Data transaksi disimpan.", "success");
    renderTransaksiTable();
  }

  function renderTransaksiTable() {
    const body = $("#transaksiTableBody");
    if (!body) return;
    const status = $("#statusFilter")?.value || "all";
    const type = $("#typeFilter")?.value || "all";
    const query = ($("#transactionSearch")?.value || "").toLowerCase();
    let txList = transactions();
    if (status !== "all") txList = txList.filter((tx) => tx.status === status);
    if (type !== "all") txList = txList.filter((tx) => normalizeType(tx.type) === type);
    if (query) {
      txList = txList.filter((tx) => `${tx.senderName || ""} ${tx.receiverName || ""} ${tx.counterparty || ""}`.toLowerCase().includes(query));
    }
    const totals = txList.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
    setText("#reportTotalCount", txList.length);
    setText("#reportTotalOut", txList.filter((tx) => normalizeType(tx.type) === "out").length);
    setText("#reportTotalIn", txList.filter((tx) => normalizeType(tx.type) === "in").length);
    setText("#reportTotalAmount", formatCurrency(totals));
    body.innerHTML = txList
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .map((tx) => transactionRow(tx, true))
      .join("") || `<tr><td colspan="10">Transaksi tidak ditemukan.</td></tr>`;
    app()?.refreshIcons?.();
  }

  function deleteTransaction(id) {
    if (!confirm("Hapus transaksi ini?")) return;
    saveTransactions(transactions().filter((tx) => tx.id !== id));
    toast("Transaksi dihapus.", "success");
    renderTransaksiTable();
  }

  function initPromo() {
    const form = $("#promoForm");
    $("#openPromoModal")?.addEventListener("click", () => openPromoModal());
    $("#promoTableBody")?.addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-promo]");
      const remove = event.target.closest("[data-delete-promo]");
      if (edit) openPromoModal(edit.dataset.editPromo);
      if (remove) deletePromo(remove.dataset.deletePromo);
    });
    form?.addEventListener("submit", savePromo);
    renderPromoTable();

    function openPromoModal(promoId = "") {
      form.reset();
      $("#promoModalTitle").textContent = promoId ? "Edit Promo" : "Tambah Promo";
      $("#promoId").value = promoId;
      const promo = promos().find((item) => item.promoId === promoId);
      if (promo) {
        $("#promoTitle").value = promo.title || "";
        $("#promoDescription").value = promo.description || "";
        $("#promoStart").value = promo.startDate || "";
        $("#promoEnd").value = promo.endDate || "";
        $("#promoStatus").value = promo.status || "Aktif";
      }
      openModal($("#promoModal"));
    }
  }

  function savePromo(event) {
    event.preventDefault();
    const promoId = $("#promoId").value || createId("PRM");
    const title = $("#promoTitle").value.trim();
    const description = $("#promoDescription").value.trim();
    const startDate = $("#promoStart").value;
    const endDate = $("#promoEnd").value;
    const status = $("#promoStatus").value;
    if (!title || !description || !startDate || !endDate) return toast("Semua data promo wajib diisi.", "error");
    const promoList = promos();
    const index = promoList.findIndex((promo) => promo.promoId === promoId);
    const payload = { promoId, title, description, startDate, endDate, status };
    if (index === -1) promoList.push(payload);
    else promoList[index] = payload;
    savePromos(promoList);
    closeModal($("#promoModal"));
    toast("Promo disimpan dan dashboard user akan ikut diperbarui.", "success");
    renderPromoTable();
  }

  function renderPromoTable() {
    const body = $("#promoTableBody");
    if (!body) return;
    body.innerHTML = promos().map((promo) => `
      <tr>
        <td>${escapeHtml(promo.promoId)}</td>
        <td><strong>${escapeHtml(promo.title)}</strong><span>${escapeHtml(promo.description)}</span></td>
        <td>${escapeHtml(promo.startDate)} - ${escapeHtml(promo.endDate)}</td>
        <td>${statusBadge(promo.status)}</td>
        <td class="crud-actions">
          <button class="btn btn-icon btn-outline" type="button" data-edit-promo="${escapeHtml(promo.promoId)}" aria-label="Edit"><i data-lucide="pencil" class="icon"></i></button>
          <button class="btn btn-icon btn-danger" type="button" data-delete-promo="${escapeHtml(promo.promoId)}" aria-label="Hapus"><i data-lucide="trash-2" class="icon"></i></button>
        </td>
      </tr>
    `).join("") || `<tr><td colspan="5">Belum ada promo.</td></tr>`;
    app()?.refreshIcons?.();
  }

  function deletePromo(promoId) {
    if (!confirm("Hapus promo ini?")) return;
    savePromos(promos().filter((promo) => promo.promoId !== promoId));
    toast("Promo dihapus.", "success");
    renderPromoTable();
  }

  function transactionRow(tx, withActions) {
    const action = withActions ? `
      <td class="crud-actions">
        <button class="btn btn-icon btn-outline" type="button" data-edit-transaction="${escapeHtml(tx.id)}" aria-label="Edit"><i data-lucide="pencil" class="icon"></i></button>
        <button class="btn btn-icon btn-danger" type="button" data-delete-transaction="${escapeHtml(tx.id)}" aria-label="Hapus"><i data-lucide="trash-2" class="icon"></i></button>
      </td>
    ` : "";
    return `
      <tr>
        <td>${escapeHtml(tx.id)}</td>
        <td>${shortDate(tx.date)}</td>
        <td>${typeLabel(tx.type)}</td>
        <td><strong>${escapeHtml(tx.senderName || tx.owner || "-")}</strong><span>${escapeHtml(tx.receiverName || tx.counterparty || "-")}</span></td>
        <td>${escapeHtml(tx.bank || "-")}</td>
        <td>${maskAccount(tx.account || "-")}</td>
        <td>${formatCurrency(tx.amount)}</td>
        <td>${statusBadge(tx.status || "Berhasil")}</td>
        <td>${escapeHtml(tx.note || "-")}</td>
        ${action}
      </tr>
    `;
  }

  function ensureAccountForUser(user) {
    if (!user || user.role === "admin") return;
    const accountList = accounts();
    const index = accountList.findIndex((account) => account.ownerUsername === user.username);
    const payload = {
      accountId: index === -1 ? createId("ACC") : accountList[index].accountId,
      accountNumber: user.accountNumber,
      ownerUsername: user.username,
      ownerName: user.fullName,
      accountType: "Digital",
      balance: Number(user.balance || 0),
      status: user.status === "Nonaktif" ? "Diblokir" : "Aktif",
      createdAt: user.createdAt || new Date().toISOString()
    };
    if (index === -1) accountList.push(payload);
    else accountList[index] = { ...accountList[index], ...payload };
    saveAccounts(accountList);
  }

  function syncUserFromAccount(account) {
    if (!account.ownerUsername) return;
    const userList = users();
    const user = userList.find((item) => item.username === account.ownerUsername);
    if (!user) return;
    user.fullName = account.ownerName || user.fullName;
    user.accountNumber = account.accountNumber;
    user.balance = Number(account.balance) || 0;
    if (account.status === "Diblokir") user.status = "Nonaktif";
    if (account.status === "Aktif" && user.status === "Nonaktif") user.status = "Aktif";
    saveUsers(userList);
  }

  function animateAdminCounters() {
    $$(".admin-counter").forEach((el) => {
      const raw = String(el.textContent).replace(/[^\d]/g, "");
      const target = Number(raw);
      if (!Number.isFinite(target)) return;
      let start = 0;
      const tick = () => {
        start += Math.max(1, Math.ceil(target / 18));
        if (start >= target) {
          el.textContent = el.dataset.currency === "true" ? formatCurrency(target) : target;
          return;
        }
        el.textContent = el.dataset.currency === "true" ? formatCurrency(start) : start;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function openModal(modal) {
    modal?.classList.add("open");
    window.DigiBankAnimation?.setupPageAnimations?.();
  }

  function closeModal(modal) {
    modal?.classList.remove("open");
  }

  function users() {
    return app()?.getUsers?.() || read("digibank_users", []);
  }

  function saveUsers(value) {
    app()?.saveUsers?.(value) || write("digibank_users", value);
  }

  function accounts() {
    return app()?.getAccounts?.() || read("digibank_accounts", []);
  }

  function saveAccounts(value) {
    app()?.saveAccounts?.(value) || write("digibank_accounts", value);
  }

  function banks() {
    return app()?.getBanks?.() || read("digibank_banks", []);
  }

  function saveBanks(value) {
    app()?.saveBanks?.(value) || write("digibank_banks", value);
  }

  function promos() {
    return app()?.getPromos?.() || read("digibank_promos", []);
  }

  function savePromos(value) {
    app()?.savePromos?.(value) || write("digibank_promos", value);
  }

  function transactions() {
    return app()?.getTransactions?.() || read("digibank_transactions", []);
  }

  function saveTransactions(value) {
    app()?.saveTransactions?.(value) || write("digibank_transactions", value);
  }

  function read(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function setText(selector, text) {
    const el = $(selector);
    if (el) el.textContent = text;
  }

  function toast(message, type = "info") {
    app()?.showToast?.(message, type);
    window.DigiBankAudio?.playByKind?.(type === "error" ? "error" : "notification");
  }

  function createId(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  }

  function createAccountNumber() {
    return `88${Math.floor(10000000 + Math.random() * 89999999)}`;
  }

  function formatCurrency(value) {
    return app()?.formatCurrency?.(value) || `Rp ${Number(value || 0).toLocaleString("id-ID")}`;
  }

  function maskAccount(value) {
    return app()?.maskAccount?.(value) || String(value || "");
  }

  function shortDate(value) {
    if (!value) return "-";
    return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  }

  function toLocalInputDate(value) {
    const date = value ? new Date(value) : new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  }

  function statusBadge(status) {
    const normalized = status || "Aktif";
    const tone = ["Aktif", "Berhasil"].includes(normalized) ? "success" : normalized === "Pending" ? "warning" : "danger";
    return `<span class="status-badge ${tone}">${escapeHtml(normalized)}</span>`;
  }

  function normalizeType(type) {
    if (type === "Transfer Keluar") return "out";
    if (type === "Transfer Masuk") return "in";
    return type || "out";
  }

  function typeLabel(type) {
    const labels = {
      out: "Transfer Keluar",
      in: "Transfer Masuk",
      topup: "Top Up",
      adjustment: "Admin Adjustment"
    };
    return labels[normalizeType(type)] || escapeHtml(type || "-");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
})();
