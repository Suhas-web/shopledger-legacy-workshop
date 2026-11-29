'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const coupons = require('../lib/coupons');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

const items = [
  { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, qty: 2 },
  { id: 6, sku: 'DRY-001', name: 'Ghee', hsn: '0405', price: 50, qty: 1 }
];

function billedOrder(coupon) {
  return {
    id: 1001,
    date: '29/11/2026',
    customer: 'Test customer',
    paymentMode: 'cash',
    status: 'completed',
    items: items.map(function (item) { return Object.assign({}, item); }),
    coupon: coupon || 'WELCOME',
    subtotal: 250,
    discount: coupon === 'SAVE10' ? 0 : 12.5,
    tax: coupon === 'SAVE10' ? 16 : 15.2,
    total: coupon === 'SAVE10' ? 266 : 252.7
  };
}

test('pricing applies the WELCOME discount before HSN-based GST', function () {
  const totals = pricing.computeTotals(items, 'WELCOME');

  assert.equal(totals.subtotal, 250);
  assert.equal(totals.discount, 12.5);
  assert.equal(totals.tax, 15.2);
  assert.equal(totals.cgst, 7.6);
  assert.equal(totals.sgst, 7.6);
  assert.equal(totals.total, 252.7);
  assert.deepEqual(totals.lines.map(function (line) { return line.gstPercent; }), [5, 12]);
});

test('invoice uses the same line GST and totals as order pricing', function () {
  const order = billedOrder('WELCOME');
  const totals = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.subtotal, order.subtotal);
  assert.equal(figures.discount, order.discount);
  assert.equal(figures.tax, order.tax);
  assert.equal(figures.cgst, totals.cgst);
  assert.equal(figures.sgst, totals.sgst);
  assert.equal(figures.total, order.total);
  assert.deepEqual(figures.rows.map(function (row) {
    return { gstPercent: row.gstPercent, lineTax: row.lineTax };
  }), totals.lines.map(function (line) {
    return { gstPercent: line.gstPercent, lineTax: line.tax };
  }));
});

test('invoice follows HSN GST slabs from order pricing', function () {
  const figures = invoice.computeInvoiceFigures(billedOrder('WELCOME'));

  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [9.5, 5.7]);
  assert.equal(figures.tax, 15.2);
  assert.equal(figures.cgst, 7.6);
  assert.equal(figures.sgst, 7.6);
});

test('invoice uses the order pricing coupon amount and total', function () {
  const figures = invoice.computeInvoiceFigures(billedOrder('WELCOME'));

  assert.equal(figures.subtotal, 250);
  assert.equal(figures.discount, 12.5);
  assert.equal(figures.total, 252.7);
});

test('invoice does not apply a coupon below its configured minimum subtotal', function () {
  const order = billedOrder('SAVE10');
  const couponCheck = coupons.validate('SAVE10', order.subtotal);
  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(couponCheck.valid, false);
  assert.equal(figures.discount, 0);
  assert.equal(figures.tax, 16);
  assert.equal(figures.total, 266);
});

test('GST reconciliation matches invoice and billed ledger for an in-memory order', function () {
  const order = billedOrder('WELCOME');
  const db = { orders: [order] };
  const result = reports.getGstReconciliation(db);

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.equal(result.rows[0].ledgerTax, 15.2);
  assert.equal(result.rows[0].invoiceTax, 15.2);
  assert.equal(result.rows[0].ledgerTotal, 252.7);
  assert.equal(result.rows[0].invoiceTotal, 252.7);
  assert.equal(result.rows[0].delta, 0);
  assert.equal(result.rows[0].matched, true);
});

test('rendered invoice shows the billed total without a mismatch notice', function () {
  const html = invoice.render(billedOrder('WELCOME'));

  assert.match(html, /Invoice Total<\/td><td class="r">₹252\.70<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
