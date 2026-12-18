(function () {
  "use strict";

  const STORAGE_KEY = "money_transactions_v1";
  const EXPENSE_CATEGORIES = ["Food", "Transport", "Education", "Shopping", "Bills", "Health", "Entertainment", "Travel", "Other"];
  const INCOME_CATEGORIES = ["Pocket money", "Salary", "Freelance", "Gift", "Other"];
  const CATEGORY_ICONS = {
    Food: "◌", Transport: "↗", Education: "▤", Shopping: "◇", Bills: "⌂",
    Health: "+", Entertainment: "♫", Travel: "⌖", Other: "✧", Salary: "↗",
    "Pocket money": "＋", Freelance: "✎", Gift: "♡"
  };

  function readTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item) => item && typeof item.id === "string" &&
        (item.type === "income" || item.type === "expense") &&
        Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 &&
        typeof item.date === "string");
    } catch (error) {
      console.error("Could not read Money data from LocalStorage:", error);
      return [];
    }
  }

  function saveTransactions(transactions) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
      window.dispatchEvent(new CustomEvent("money:transactions-changed"));
      return true;
    } catch (error) {
      console.error("Could not save Money data:", error);
      showToast("Your changes could not be saved in this browser.", "error");
      return false;
    }
  }

  function currency(value) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value) || 0);
  }

  function dateLabel(dateString, options) {
    const date = new Date(`${dateString}T12:00:00`);
    if (Number.isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat("en-IN", options || { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  function monthKey(dateString) { return String(dateString).slice(0, 7); }
  function todayISO() {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }
  function getMonthTransactions(transactions, date) {
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return transactions.filter((item) => monthKey(item.date) === key);
  }
  function totals(transactions) {
    return transactions.reduce((sum, item) => {
      if (item.type === "income") sum.income += Number(item.amount);
      else sum.expenses += Number(item.amount);
      return sum;
    }, { income: 0, expenses: 0, balance: 0 });
  }
  function notifyChange() { window.dispatchEvent(new CustomEvent("money:transactions-changed")); }

  let toastTimer;
  function showToast(message, kind) {
    let region = document.querySelector(".toast-region");
    if (!region) {
      region = document.createElement("div");
      region.className = "toast-region";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    const toast = document.createElement("div");
    toast.className = `toast ${kind || ""}`;
    toast.textContent = message;
    region.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3200);
  }

  function createModal() {
    if (document.getElementById("transaction-modal")) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <div class="modal-backdrop" id="transaction-modal" hidden>
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="transaction-modal-title">
          <div class="modal-heading">
            <div><h2 id="transaction-modal-title">Add a transaction</h2><p>Keep your financial records up to date.</p></div>
            <button class="modal-close" type="button" data-action="close-modal" aria-label="Close dialog">×</button>
          </div>
          <form id="transaction-form" novalidate>
            <input type="hidden" id="transaction-id" name="id">
            <div class="form-grid">
              <div class="form-field"><label for="transaction-type">Type</label><div class="select-wrap"><select id="transaction-type" name="type" required><option value="expense">Expense</option><option value="income">Income</option></select></div></div>
              <div class="form-field"><label for="transaction-amount">Amount (₹)</label><input id="transaction-amount" name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" inputmode="decimal" required></div>
              <div class="form-field full-width"><label for="transaction-description">Description</label><input id="transaction-description" name="description" type="text" maxlength="80" placeholder="e.g. Groceries, bus fare" required></div>
              <div class="form-field"><label for="transaction-category">Category</label><div class="select-wrap"><select id="transaction-category" name="category" required></select></div></div>
              <div class="form-field"><label for="transaction-date">Date</label><input id="transaction-date" name="date" type="date" required></div>
            </div>
            <p class="form-error" id="transaction-form-error" role="alert"></p>
            <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-modal">Cancel</button><button class="button button-primary" type="submit" id="transaction-submit">Save transaction</button></div>
          </form>
        </section>
      </div>`;
    document.body.appendChild(wrapper.firstElementChild);
    const form = document.getElementById("transaction-form");
    const typeSelect = document.getElementById("transaction-type");
    const categorySelect = document.getElementById("transaction-category");
    const descriptionInput = document.getElementById("transaction-description");
    const modal = document.getElementById("transaction-modal");

    function populateCategories(type, selected) {
      const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      categorySelect.innerHTML = categories.map((item) => `<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`).join("");
      if (selected && categories.includes(selected)) categorySelect.value = selected;
    }
    function updateDescriptionPlaceholder(type) {
      descriptionInput.placeholder = type === "income" ? "e.g. Pocket money" : "e.g. Groceries, bus fare";
    }
    typeSelect.addEventListener("change", () => {
      populateCategories(typeSelect.value);
      updateDescriptionPlaceholder(typeSelect.value);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const id = String(data.get("id") || "");
      const type = String(data.get("type") || "expense");
      const amount = Number(data.get("amount"));
      const description = String(data.get("description") || "").trim();
      const category = String(data.get("category") || "");
      const date = String(data.get("date") || "");
      const error = document.getElementById("transaction-form-error");
      error.textContent = "";
      if (!Number.isFinite(amount) || amount <= 0) { error.textContent = "Enter an amount greater than zero."; return; }
      if (!description) { error.textContent = "Please add a description."; return; }
      if (!date || Number.isNaN(new Date(`${date}T12:00:00`).getTime())) { error.textContent = "Please choose a valid date."; return; }
      if (!category) { error.textContent = "Please choose a category."; return; }

      const transactions = readTransactions();
      const record = { id: id || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`), type, amount: Math.round(amount * 100) / 100, description, category, date, createdAt: new Date().toISOString() };
      const existingIndex = transactions.findIndex((item) => item.id === id);
      if (existingIndex >= 0) {
        record.createdAt = transactions[existingIndex].createdAt || record.createdAt;
        transactions[existingIndex] = record;
      } else {
        transactions.push(record);
      }
      if (saveTransactions(transactions)) {
        closeModal();
        showToast(existingIndex >= 0 ? "Transaction updated." : "Transaction saved.", "success");
      }
    });

    function closeModal() {
      modal.hidden = true;
      document.body.style.overflow = "";
    }
    modal.addEventListener("click", (event) => { if (event.target === modal) closeModal(); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) closeModal();
    });
    document.addEventListener("click", (event) => {
      const trigger = event.target.closest('[data-action="add-transaction"], [data-action="edit-transaction"]');
      if (trigger) {
        const editId = trigger.dataset.id;
        const record = editId ? readTransactions().find((item) => item.id === editId) : null;
        openModal(record || null);
      }
      if (event.target.closest('[data-action="close-modal"]')) closeModal();
    });

    function openModal(record) {
      form.reset();
      document.getElementById("transaction-id").value = record ? record.id : "";
      typeSelect.value = record ? record.type : "expense";
      populateCategories(typeSelect.value, record ? record.category : null);
      updateDescriptionPlaceholder(typeSelect.value);
      document.getElementById("transaction-amount").value = record ? record.amount : "";
      descriptionInput.value = record ? record.description : "";
      document.getElementById("transaction-date").value = record ? record.date : todayISO();
      document.getElementById("transaction-modal-title").textContent = record ? "Edit transaction" : "Add a transaction";
      document.getElementById("transaction-submit").textContent = record ? "Save changes" : "Save transaction";
      document.getElementById("transaction-form-error").textContent = "";
      modal.hidden = false;
      document.body.style.overflow = "hidden";
      window.setTimeout(() => document.getElementById("transaction-amount").focus(), 40);
    }
    window.Money.closeModal = closeModal;
    window.Money.openModal = openModal;
  }

  function init() {
    createModal();
    const label = document.getElementById("today-label");
    if (label) label.textContent = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date());
  }

  window.Money = {
    readTransactions, saveTransactions, currency, dateLabel, monthKey, todayISO,
    escapeHTML, getMonthTransactions, totals, notifyChange, showToast,
    categories: { expense: EXPENSE_CATEGORIES, income: INCOME_CATEGORIES },
    categoryIcon: (name) => CATEGORY_ICONS[name] || "✧"
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
