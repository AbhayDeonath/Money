(function () {
  "use strict";
  const M = window.Money;
  if (!M) return;

  const palette = ["#A34E60", "#C77B82", "#B58B53", "#DCC6A6", "#968477", "#823B4C", "#E5D5C2", "#392D2A", "#B2A397"];
  const monthSelect = document.getElementById("analytics-month-select");
  const yearSelect = document.getElementById("cashflow-year");
  const trendSelect = document.getElementById("trend-period");
  let trendChart;
  let cashflowChart;
  let categoryChart;

  function localDateKey(date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function currentMonthKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }

  function formatMonthKey(key, options) {
    const [year, month] = key.split("-").map(Number);
    const date = new Date(year, month - 1, 1, 12);
    return new Intl.DateTimeFormat("en-IN", options || { month: "long", year: "numeric" }).format(date);
  }

  function monthKeysBetween(startKey, endKey) {
    const [startYear, startMonth] = startKey.split("-").map(Number);
    const [endYear, endMonth] = endKey.split("-").map(Number);
    const cursor = new Date(startYear, startMonth - 1, 1, 12);
    const end = new Date(endYear, endMonth - 1, 1, 12);
    const keys = [];
    while (cursor <= end) {
      keys.push(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`);
      cursor.setMonth(cursor.getMonth() + 1);
    }
    return keys;
  }

  function populateMonthOptions(transactions) {
    const previous = monthSelect.value;
    const current = currentMonthKey();
    const transactionMonths = transactions.map((item) => M.monthKey(item.date)).filter((key) => /^\d{4}-\d{2}$/.test(key));
    const earliestYear = transactionMonths.length
      ? Math.min(new Date().getFullYear(), ...transactionMonths.map((key) => Number(key.slice(0, 4))))
      : new Date().getFullYear();
    const latestYear = transactionMonths.length
      ? Math.max(new Date().getFullYear(), ...transactionMonths.map((key) => Number(key.slice(0, 4))))
      : new Date().getFullYear();
    const options = monthKeysBetween(`${earliestYear}-01`, `${latestYear}-12`);
    monthSelect.innerHTML = options.map((key) => `<option value="${key}">${M.escapeHTML(formatMonthKey(key))}</option>`).join("");
    monthSelect.value = options.includes(previous) ? previous : current;
  }

  function populateYearOptions(transactions) {
    const previous = yearSelect.value;
    const currentYear = new Date().getFullYear();
    const years = transactions.map((item) => Number(String(item.date).slice(0, 4))).filter(Number.isInteger);
    const minYear = years.length ? Math.min(currentYear, ...years) : currentYear;
    const maxYear = years.length ? Math.max(currentYear, ...years) : currentYear;
    const options = [];
    for (let year = minYear; year <= maxYear; year += 1) options.push(year);
    yearSelect.innerHTML = options.map((year) => `<option value="${year}">${year}</option>`).join("");
    yearSelect.value = options.includes(Number(previous)) ? previous : String(currentYear);
  }

  function sumFor(transactions, type, monthKey) {
    return transactions.reduce((total, item) => {
      return item.type === type && M.monthKey(item.date) === monthKey ? total + Number(item.amount) : total;
    }, 0);
  }

  function render() {
    const transactions = M.readTransactions();
    populateMonthOptions(transactions);
    populateYearOptions(transactions);
    renderMonthlySummary(transactions);
    renderTrend(transactions);
    renderCashflow(transactions);
    renderCategories(transactions);
  }

  function renderMonthlySummary(transactions) {
    const selectedMonth = monthSelect.value || currentMonthKey();
    const monthItems = transactions.filter((item) => M.monthKey(item.date) === selectedMonth);
    const monthTotals = M.totals(monthItems);
    const net = monthTotals.income - monthTotals.expenses;
    const netValue = document.getElementById("analytics-net");
    document.getElementById("analytics-income").textContent = M.currency(monthTotals.income);
    document.getElementById("analytics-expenses").textContent = M.currency(monthTotals.expenses);
    netValue.textContent = M.currency(net);
    netValue.classList.toggle("negative-value", net < 0);
    document.getElementById("category-month-label").textContent = formatMonthKey(selectedMonth, { month: "short", year: "numeric" });
  }

  function renderTrend(transactions) {
    if (!window.Chart) return;
    const mode = trendSelect.value;
    const labels = [];
    const values = [];
    if (mode === "weekly") {
      for (let offset = 6; offset >= 0; offset -= 1) {
        const date = new Date();
        date.setHours(12, 0, 0, 0);
        date.setDate(date.getDate() - offset);
        const key = localDateKey(date);
        labels.push(new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric" }).format(date));
        values.push(transactions.filter((item) => item.type === "expense" && item.date === key).reduce((sum, item) => sum + Number(item.amount), 0));
      }
    } else {
      for (let offset = 5; offset >= 0; offset -= 1) {
        const date = new Date();
        date.setDate(1);
        date.setHours(12, 0, 0, 0);
        date.setMonth(date.getMonth() - offset);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        labels.push(new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(date));
        values.push(sumFor(transactions, "expense", key));
      }
    }
    if (trendChart) trendChart.destroy();
    trendChart = new Chart(document.getElementById("trend-chart"), {
      type: "bar",
      data: { labels, datasets: [{ label: "Expenses", data: values, backgroundColor: mode === "weekly" ? "#C77B82" : "#A34E60", hoverBackgroundColor: "#823B4C", borderRadius: 7, borderSkipped: false, maxBarThickness: 42 }] },
      options: baseOptions()
    });
  }

  function moneyTick(value) {
    const amount = Number(value);
    const sign = amount < 0 ? "−" : "";
    const absolute = Math.abs(amount);
    return absolute === 0 ? "₹0" : `${sign}₹${absolute >= 1000 ? `${(absolute / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}k` : absolute}`;
  }

  function baseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { backgroundColor: "#392D2A", padding: 10, displayColors: false, callbacks: { label: (context) => M.currency(context.parsed.y) } }
      },
      scales: {
        x: { grid: { display: false }, border: { display: false }, ticks: { color: "#968477", font: { family: "DM Sans", size: 10 } } },
        y: { beginAtZero: true, grid: { color: "#F0E9E0", drawBorder: false }, border: { display: false }, ticks: { color: "#B2A397", font: { family: "DM Sans", size: 9 }, maxTicksLimit: 5, callback: moneyTick } }
      }
    };
  }

  function renderCashflow(transactions) {
    if (!window.Chart) return;
    const year = Number(yearSelect.value) || new Date().getFullYear();
    const labels = [];
    const income = [];
    const expenses = [];
    for (let month = 1; month <= 12; month += 1) {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      const monthIncome = sumFor(transactions, "income", key);
      const monthExpenses = sumFor(transactions, "expense", key);
      labels.push(new Intl.DateTimeFormat("en-IN", { month: "short" }).format(new Date(year, month - 1, 1, 12)));
      income.push(monthIncome);
      expenses.push(monthExpenses);
    }

    if (cashflowChart) cashflowChart.destroy();
    cashflowChart = new Chart(document.getElementById("cashflow-chart"), {
      type: "bar",
      data: {
        labels,
        datasets: [
          { type: "bar", label: "Income", data: income, backgroundColor: "#B58B53", borderRadius: 5, borderSkipped: false, maxBarThickness: 22, order: 2 },
          { type: "bar", label: "Expenses", data: expenses, backgroundColor: "#C77B82", borderRadius: 5, borderSkipped: false, maxBarThickness: 22, order: 2 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "bottom", labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 7, boxHeight: 7, color: "#968477", padding: 14, font: { family: "DM Sans", size: 9 } } },
          tooltip: { backgroundColor: "#392D2A", padding: 10, callbacks: { label: (context) => `${context.dataset.label}: ${M.currency(context.parsed.y)}` } }
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { color: "#968477", font: { family: "DM Sans", size: 9 }, maxRotation: 0 } },
          y: { beginAtZero: true, grid: { color: "#F0E9E0" }, border: { display: false }, ticks: { color: "#B2A397", font: { family: "DM Sans", size: 9 }, maxTicksLimit: 5, callback: moneyTick } }
        }
      }
    });
  }

  function renderCategories(transactions) {
    if (!window.Chart) return;
    const selectedMonth = monthSelect.value || currentMonthKey();
    const monthItems = transactions.filter((item) => M.monthKey(item.date) === selectedMonth);
    const groups = monthItems.filter((item) => item.type === "expense").reduce((result, item) => {
      result[item.category] = (result[item.category] || 0) + Number(item.amount);
      return result;
    }, {});
    const entries = Object.entries(groups).sort((a, b) => b[1] - a[1]);
    const labels = entries.map(([name]) => name);
    const values = entries.map(([, value]) => value);
    const colors = entries.map((_, index) => palette[index % palette.length]);

    if (categoryChart) categoryChart.destroy();
    categoryChart = new Chart(document.getElementById("category-chart"), {
      type: "doughnut",
      data: { labels: labels.length ? labels : ["No expenses yet"], datasets: [{ data: values.length ? values : [1], backgroundColor: values.length ? colors : ["#E5D5C2"], borderColor: "#FFFFFF", borderWidth: 3, hoverOffset: 5 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: "69%", plugins: { legend: { display: false }, tooltip: { enabled: values.length > 0, backgroundColor: "#392D2A", padding: 10, callbacks: { label: (context) => `${context.label}: ${M.currency(context.parsed)}` } } } }
    });

    const legend = document.getElementById("category-legend");
    legend.innerHTML = entries.length
      ? entries.slice(0, 8).map(([name, amount], index) => `<span class="legend-item"><span class="legend-dot" style="background:${colors[index]}"></span>${M.escapeHTML(name)} · ${M.currency(amount)}</span>`).join("")
      : '<span class="legend-item">No expense categories recorded for this month.</span>';
  }

  monthSelect.addEventListener("change", () => {
    const transactions = M.readTransactions();
    renderMonthlySummary(transactions);
    renderCategories(transactions);
  });
  yearSelect.addEventListener("change", () => renderCashflow(M.readTransactions()));
  trendSelect.addEventListener("change", () => renderTrend(M.readTransactions()));

  const resetButton = document.getElementById("reset-all-data");
  resetButton.addEventListener("click", () => {
    const transactions = M.readTransactions();
    if (transactions.length === 0) {
      M.showToast("There is no saved transaction data to reset.", "info");
      return;
    }

    const confirmed = window.confirm(
      `Reset all Money data? This will permanently delete all ${transactions.length} saved transaction${transactions.length === 1 ? "" : "s"} from this browser. This cannot be undone.`
    );
    if (!confirmed) return;

    if (M.saveTransactions([])) {
      M.showToast("All transaction data has been reset.", "success");
    }
  });

  document.addEventListener("DOMContentLoaded", render);
  window.addEventListener("money:transactions-changed", render);
})();
