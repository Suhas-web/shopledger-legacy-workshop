# Repository Guidelines

## Stack

ShopLedger is a Node.js CommonJS application using Express 4 and `body-parser` (declared in `package.json`). Its browser UI is plain HTML, CSS, and JavaScript. Application records are stored in `data/db.json`.

## Module Map

- `server.js` serves `public/` and mounts the API routers.
- `routes/` handles product, order, customer, and report endpoints.
- `lib/` contains order, pricing, tax, coupon, inventory, ledger, invoice, report, date, and JSON-store logic.
- `config.js` holds shop and business settings; `public/` contains the UI; `data/db.json` is the persistent store.

## Commands

- `npm start` runs `node server.js` (default port `3000`; `PORT` can override it).
- `npm test` is currently a placeholder that exits with an error; no test framework or build command is configured.

## Contributor Rules

- Before changing behavior, write characterization tests that capture the current behavior.
- Change only the module the ticket is about.
- Tests must never touch `data/db.json`; use isolated fixtures or temporary data instead.
- Add no dependencies.
