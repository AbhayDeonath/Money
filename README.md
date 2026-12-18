# Money – Personal Expense Tracker

Money is a simple personal finance tracker that helps you manage your income and expenses, monitor your remaining balance, and understand your spending habits.

## Features

- **Overview:** View total income, total expenses, remaining balance, and savings rate.
- **Transactions:** Add, edit, delete, search, and filter income and expense records.
- **Analytics:** Visualise monthly income, expenses, yearly cash flow, and category-wise spending.
- **Data Persistence:** Automatically saves transactions in your browser using LocalStorage.
- **Reset Data:** Clear all saved transactions using the reset button on the Analytics page.
- **Responsive Design:** Works on desktop, tablet, and mobile screens.

## Technologies Used

- HTML5
- CSS3
- JavaScript
- Browser LocalStorage

## Project Structure

```
Money/
│
├── index.html
├── transactions.html
├── analytics.html
│
├── css/
│   └── style.css
│
├── js/
│   ├── app.js
│   ├── overview.js
│   ├── transactions.js
│   └── analytics.js
│
└── README.md
```

## Getting Started

1. Clone or download this repository.
2. Open the project folder in Visual Studio Code.
3. Install the Live Server extension if you haven't already.
4. Open `index.html`.
5. Right-click and select **Open with Live Server**.

The application will open in your browser.

## Financial Calculations

- **Net Income:** Total income from all recorded transactions.
- **Net Expense:** Total expenses from all recorded transactions.
- **Remaining Balance:** Total income minus total expenses.
- **Savings Rate:** (Remaining Balance ÷ Total Income) × 100.

Monthly analytics calculate income, expenses, and net cash flow using transactions recorded during the selected month.

## Data Storage

All transaction data is stored locally in your browser using LocalStorage.

- No account or backend server is required.
- Your data remains in the browser where you created it.
- Clearing browser storage may permanently delete your saved transactions.

## License

This project was created for personal learning and educational purposes.
