(function () {
  "use strict";
  const M = window.Money;
  if (!M) return;
  const body = document.getElementById("transactions-table-body");
  const search = document.getElementById("transaction-search");
  const typeFilter = document.getElementById("type-filter");
  const categoryFilter = document.getElementById("category-filter");
  const monthFilter = document.getElementById("month-filter");

  function populateFilters(transactions) {
    const previousCategory = categoryFilter.value || "all";
    const categories = [...new Set(transactions.map((item) => item.category))].sort((a, b) => a.localeCompare(b));
    categoryFilter.innerHTML = '<option value="all">All categories</option>' + categories.map((item) => `<option value="${M.escapeHTML(item)}">${M.escapeHTML(item)}</option>`).join("");
    if (categories.includes(previousCategory)) categoryFilter.value = previousCategory;

    const previousMonth = monthFilter.value || "all";
    const months = [...new Set(transactions.map((item) => M.monthKey(item.date)))].sort().reverse();
    monthFilter.innerHTML = '<option value="all">All dates</option>' + months.map((key) => {
      const label = M.dateLabel(`${key}-01`, { month: "long", year: "numeric" });
      return `<option value="${key}">${M.escapeHTML(label)}</option>`;
    }).join("");
    if (months.includes(previousMonth)) monthFilter.value = previousMonth;
  }

  function render() {
    const all = M.readTransactions();
    populateFilters(all);
    const query = search.value.trim().toLowerCase();
    const type = typeFilter.value;
    const category = categoryFilter.value;
    const month = monthFilter.value;
    const filtered = all.filter((item) => {
      const matchesQuery = !query || `${item.description} ${item.category} ${item.date}`.toLowerCase().includes(query);
      return matchesQuery && (type === "all" || item.type === type) && (category === "all" || item.category === category) && (month === "all" || M.monthKey(item.date) === month);
    }).sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

    const income = filtered.filter((item) => item.type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
    const expenses = filtered.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);
    document.getElementById("transaction-count").textContent = `${filtered.length} transaction${filtered.length === 1 ? "" : "s"}`;
    document.getElementById("transaction-total").textContent = `Net: ${M.currency(income - expenses)}`;

    document.getElementById("transactions-empty").hidden = filtered.length !== 0;
    document.querySelector(".table-scroll").hidden = filtered.length === 0;
    if (!filtered.length) { body.innerHTML = ""; return; }
    body.innerHTML = filtered.map((item) => `
      <tr>
        <td class="table-date">${M.dateLabel(item.date, { day: "numeric", month: "short", year: "numeric" })}</td>
        <td class="table-description">${M.escapeHTML(item.description)}</td>
        <td><span class="category-pill">${M.escapeHTML(item.category)}</span></td>
        <td><span class="type-pill ${item.type}">${item.type === "income" ? "Income" : "Expense"}</span></td>
        <td class="align-right"><span class="transaction-amount ${item.type === "income" ? "is-income" : "is-expense"}">${item.type === "income" ? "+" : "−"}${M.currency(item.amount)}</span></td>
        <td class="align-right"><span class="row-actions"><button class="row-action" type="button" data-action="edit-transaction" data-id="${M.escapeHTML(item.id)}" aria-label="Edit ${M.escapeHTML(item.description)}">Edit</button><button class="row-action delete" type="button" data-action="delete-transaction" data-id="${M.escapeHTML(item.id)}" aria-label="Delete ${M.escapeHTML(item.description)}">Delete</button></span></td>
      </tr>`).join("");
  }

  [search, typeFilter, categoryFilter, monthFilter].forEach((element) => {
    element.addEventListener(element === search ? "input" : "change", render);
  });
  body.addEventListener("click", (event) => {
    const button = event.target.closest('[data-action="delete-transaction"]');
    if (!button) return;
    const record = M.readTransactions().find((item) => item.id === button.dataset.id);
    if (!record) return;
    if (!window.confirm(`Delete “${record.description}”? This cannot be undone.`)) return;
    const updated = M.readTransactions().filter((item) => item.id !== record.id);
    if (M.saveTransactions(updated)) M.showToast("Transaction deleted.", "success");
  });

  document.addEventListener("DOMContentLoaded", render);
  window.addEventListener("money:transactions-changed", render);
})();
