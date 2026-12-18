(function () {
  "use strict";
  const M = window.Money;
  if (!M) return;

  function renderOverview() {
    const transactions = M.readTransactions();
    const all = M.totals(transactions);
    const balance = all.income - all.expenses;
    const incomeCount = transactions.filter((item) => item.type === "income").length;
    const expenseCount = transactions.filter((item) => item.type === "expense").length;
    const savingsRate = all.income > 0 ? (balance / all.income) * 100 : null;

    document.getElementById("income-value").textContent = M.currency(all.income);
    document.getElementById("expense-value").textContent = M.currency(all.expenses);
    document.getElementById("balance-value").textContent = M.currency(balance);
    document.getElementById("income-note").textContent = `${incomeCount} income record${incomeCount === 1 ? "" : "s"} · all time`;
    document.getElementById("expense-note").textContent = `${expenseCount} expense record${expenseCount === 1 ? "" : "s"} · all time`;

    const balanceValue = document.getElementById("balance-value");
    balanceValue.classList.toggle("negative-value", balance < 0);
    document.getElementById("balance-note").textContent = balance < 0
      ? "Recorded expenses exceed recorded income"
      : "Cumulative balance across all records";

    const rateValue = document.getElementById("savings-rate-value");
    const rateNote = document.getElementById("savings-rate-note");
    rateValue.classList.toggle("negative-value", savingsRate !== null && savingsRate < 0);
    if (savingsRate === null) {
      rateValue.textContent = "—";
      rateNote.textContent = "Add income to calculate your savings rate";
    } else {
      rateValue.textContent = `${savingsRate.toFixed(1)}%`;
      rateNote.textContent = savingsRate < 0
        ? "Expenses exceed total recorded income"
        : "Share of income remaining after expenses";
    }

    renderRecent(transactions);
  }

  function renderRecent(transactions) {
    const host = document.getElementById("recent-transactions");
    const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 5);
    if (!recent.length) {
      host.innerHTML = '<div class="empty-inline">No transactions yet. Add one to get started.</div>';
      return;
    }
    host.innerHTML = recent.map((item) => `
      <div class="recent-item">
        <span class="transaction-symbol ${item.type === "income" ? "is-income" : "is-expense"}" aria-hidden="true">${M.categoryIcon(item.category)}</span>
        <div class="transaction-main"><p class="transaction-title">${M.escapeHTML(item.description)}</p><p class="transaction-meta">${M.escapeHTML(item.category)} · ${M.dateLabel(item.date, { day: "numeric", month: "short" })}</p></div>
        <span class="transaction-amount ${item.type === "income" ? "is-income" : "is-expense"}">${item.type === "income" ? "+" : "−"}${M.currency(item.amount)}</span>
      </div>`).join("");
  }

  document.addEventListener("DOMContentLoaded", renderOverview);
  window.addEventListener("money:transactions-changed", renderOverview);
})();
