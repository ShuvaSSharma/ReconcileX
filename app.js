const invoices = [
  ['INV-10482', 'Apex Industrial', 184500, 47, 'Dispute'],
  ['INV-10491', 'Northstar Medical', 82500, 18, ''],
  ['INV-10503', 'Meridian Logistics', 126000, 0, ''],
  ['INV-10514', 'Atlas Distribution', 235000, 73, ''],
  ['INV-10522', 'Apex Industrial', 43250, 32, ''],
  ['INV-10531', 'Cobalt Systems', 98000, 0, ''],
  ['INV-10546', 'Juniper Foods', 64800, 96, ''],
  ['INV-10560', 'Atlas Distribution', 271000, 0, ''],
  ['INV-10568', 'Northstar Medical', 56750, 9, '']
].map(([id, customer, balance, days, issue]) => ({id, customer, balance, days, issue}));

const sample = 'Payer: Northstar Medical\nBank reference: ACH-824715\nINV-10491 80,000.00\nINV-10568 56,750.00';
const workspace = document.querySelector('#workspace');
const dialog = document.querySelector('#detail');
const money = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0});
const sum = (items, field) => items.reduce((total, item) => total + item[field], 0);
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
let view = 'overview';
let filter = 'All';
let remittance = sample;
let results = [];
let analyzed = false;
let intakeError = '';
let bankReference = '';
let analyzedText = '';

function reconcile(text, ledger) {
  const references = /\bINV[\s#-]*(\d+)\b/gi;
  const allocation = /^(?:\s*[:=–])?\s*\$?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*$/;
  const rows = text.split(/\r?\n/).flatMap(line => {
    const matches = [...line.matchAll(references)];
    return matches.map(match => {
      const id = 'INV-' + match[1];
      const invoice = ledger.find(entry => entry.id === id);
      const amount = matches.length === 1
        ? line.slice(match.index + match[0].length).match(allocation)
        : null;
      const cents = amount ? Math.round(Number(amount[1].replaceAll(',', '')) * 100) : null;
      const paid = Number.isSafeInteger(cents) ? cents / 100 : null;
      return {id, invoice, paid, balance: invoice?.balance, status: 'Review allocation', sourceLine: line};
    });
  });
  const counts = new Map();
  rows.forEach(row => counts.set(row.id, (counts.get(row.id) || 0) + 1));

  for (const row of rows) {
    if (counts.get(row.id) > 1) row.status = 'Duplicate reference';
    else if (!row.invoice) row.status = 'Unknown invoice';
    else if (row.paid !== null) {
      const difference = Math.round(row.balance * 100) - Math.round(row.paid * 100);
      row.variance = difference / 100;
      row.status = difference > 0 ? 'Short-paid' : difference < 0 ? 'Overpaid' : 'Exact match';
    }
  }
  return rows;
}

const badge = (label, alert = false) => `<span class="pill ${alert ? 'alert' : ''}">${label}</span>`;
const intro = (title, subtitle) => `<div class="intro"><h1>${title}</h1><p>${subtitle}</p></div>`;
const metric = (label, value, detail) => `<article class="card"><h2>${label}</h2><div class="metric">${value}</div><small>${detail}</small></article>`;
const table = (headings, rows) => `<div class="table-scroll"><table><thead><tr>${headings.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${headings.length}">No records found.</td></tr>`}</tbody></table></div>`;
const invoiceTable = rows => table(['Invoice', 'Customer', 'Status', 'Open balance', 'Days overdue'], rows.map(item => `<tr>
  <td><button class="link" data-invoice="${item.id}">${item.id}</button></td><td>${item.customer}</td>
  <td>${badge(item.issue || (item.days ? 'Overdue' : 'Current'), Boolean(item.days || item.issue))}</td>
  <td>${money.format(item.balance)}</td><td>${item.days || '—'}</td></tr>`).join(''));

function overview() {
  const open = sum(invoices, 'balance');
  const overdue = invoices.filter(item => item.days > 0);
  const overdueTotal = sum(overdue, 'balance');
  const oldest = [...overdue].sort((first, second) => second.days - first.days);
  const customers = new Map();
  invoices.forEach(item => customers.set(item.customer, (customers.get(item.customer) || 0) + item.balance));
  const top = [...customers].sort((first, second) => second[1] - first[1])[0];
  const buckets = [
    ['Current', item => item.days === 0, '#167bbb'],
    ['1–30 days', item => item.days > 0 && item.days <= 30, '#369acf'],
    ['31–60 days', item => item.days > 30 && item.days <= 60, '#65b9e4'],
    ['61–90 days', item => item.days > 60 && item.days <= 90, '#c18b3c'],
    ['90+ days', item => item.days > 90, '#ac5741']
  ].map(([label, fits, color]) => ({label, amount: sum(invoices.filter(fits), 'balance'), color}));
  const largest = Math.max(...buckets.map(bucket => bucket.amount));
  return intro('Receivables overview', 'Monitor portfolio exposure and move from aging balances to the invoices behind them.') +
    `<div class="hero"><div><span class="hero-tag">CASH APPLICATION</span><h2>From remittance to reconciliation</h2><p>Find invoice references, flag payment variances, and review allocations for ERP handoff.</p></div><button class="primary" data-view="payments">Analyze remittance <span aria-hidden="true">↗</span></button></div>
    <div class="metrics">
      ${metric('Open receivables', money.format(open), invoices.length + ' open invoices')}
      ${metric('Past due', money.format(overdueTotal), Math.round(overdueTotal / open * 100) + '% of open receivables')}
      ${metric('90+ days overdue', money.format(buckets[4].amount), 'Oldest aging bucket')}
      ${metric('Top customer exposure', Math.round(top[1] / open * 100) + '%', top[0] + ' · ' + money.format(top[1]))}
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><div><h2>Aging profile</h2><p>Open balance by days past due</p></div><button class="link" data-view="invoices">Invoice register ↗</button></div>
        <div class="aging">${buckets.map(bucket => `<div class="aging-row"><span>${bucket.label}</span><div class="track" aria-hidden="true"><div class="bar" style="width:${bucket.amount / largest * 100}%;background:${bucket.color}"></div></div><b>${money.format(bucket.amount)}</b></div>`).join('')}</div>
      </section>
      <section class="panel"><div class="panel-head"><div><h2>Work queues</h2><p>Balances and allocations to investigate</p></div></div>
        <div class="exception-list"><button data-view="exceptions" data-filter="Overdue"><span>Outstanding past due</span><b>${overdue.length}</b></button>
        <button data-view="exceptions" data-filter="Disputes"><span>Open disputes</span><b>${invoices.filter(item => item.issue).length}</b></button>
        <button data-view="exceptions" data-filter="Remittance"><span>Remittance exceptions</span><b>${results.filter(row => row.status !== 'Exact match').length}</b></button></div>
      </section>
    </div>
    <section class="panel"><div class="panel-head"><h2>Oldest overdue invoices</h2></div>${invoiceTable(oldest.slice(0, 4))}</section>`;
}

function invoiceRegister() {
  return intro('Invoice register', 'Find an invoice by reference or customer and inspect its open balance.') +
    `<section class="panel"><div class="panel-head"><h2>Open invoices</h2><div class="filters">
    <input id="invoice-search" type="search" aria-label="Search invoices" placeholder="Invoice or customer">
    <select id="invoice-status" aria-label="Filter by status"><option>All</option><option>Overdue</option><option>Current</option><option>Disputes</option></select>
    </div></div><div id="invoice-rows">${invoiceTable(invoices)}</div></section>`;
}

function resultTable(rows) {
  return table(['Invoice', 'Reported payment', 'Open balance', 'Variance', 'Result'], rows.map(row => `<tr>
    <td>${row.invoice ? `<button class="link" data-invoice="${row.id}">${row.id}</button>` : row.id}</td>
    <td>${row.paid === null ? '—' : money.format(row.paid)}</td>
    <td>${row.invoice ? money.format(row.balance) : '—'}</td>
    <td>${row.variance === undefined ? '—' : money.format(row.variance)}</td>
    <td>${badge(row.status, row.status !== 'Exact match')}</td></tr>`).join(''));
}

function paymentView() {
  const exact = results.filter(row => row.status === 'Exact match');
  const shorts = results.filter(row => row.status === 'Short-paid');
  const needsReview = results.length - exact.length;
  return intro('Payment matching', 'Compare remittance allocations with open ERP invoice balances.') +
    `<div class="metrics">
    ${metric('Invoice references', analyzed ? results.length : '—', 'Detected in the current remittance')}
    ${metric('Exact matches', analyzed ? exact.length : '—', 'Reported payment equals open balance')}
    ${metric('Short-paid amount', analyzed ? money.format(sum(shorts, 'variance')) : '—', 'Total variance on short-paid invoices')}
    ${metric('Needs review', analyzed ? needsReview : '—', 'Variances and ambiguous allocations')}
    </div>
    <section class="panel intake"><div class="panel-head"><div><h2>Remittance intake</h2><p>Paste the original text. For amount matching, put one invoice reference followed by its USD amount on each line.</p></div></div>
    <form id="intake" class="intake-form">
      <label for="remittance">Remittance text</label><textarea id="remittance" rows="6" required spellcheck="false">${escape(remittance)}</textarea>
      <div class="filters"><button class="primary" type="submit">Analyze remittance</button><button class="secondary" type="button" id="sample">Load sample</button></div>
    </form></section>
    ${analyzed ? `<section class="panel"><div class="panel-head"><div><h2>Allocation review</h2><p>${intakeError || (bankReference ? 'Bank reference ' + escape(bankReference) : 'Bank reference unavailable')}</p></div>
    ${results.length ? '<button class="secondary" id="export-review" type="button">Export review JSON</button>' : ''}</div>${resultTable(results)}</section>` : ''}`;
}

function exceptions() {
  const filtered = invoices.filter(item => filter === 'Disputes' ? item.issue : item.days > 0);
  return intro('Exception queue', 'Focus on collections, disputes, and payments that need manual review.') +
    `<section class="panel"><div class="panel-head"><h2>${filter === 'Remittance' ? 'Remittance exceptions' : filter === 'Disputes' ? 'Open disputes' : 'Past due invoices'}</h2>
    <div class="filters">${['Overdue', 'Disputes', 'Remittance'].map(option => `<button class="${option === filter ? 'primary' : 'secondary'}" data-view="exceptions" data-filter="${option}" aria-pressed="${option === filter}">${option}</button>`).join('')}</div></div>
    ${filter === 'Remittance' ? resultTable(results.filter(row => row.status !== 'Exact match')) : invoiceTable(filtered)}</section>`;
}

function render() {
  document.querySelectorAll('nav button').forEach(button => {
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  workspace.innerHTML = {overview, invoices: invoiceRegister, payments: paymentView, exceptions}[view]();
}

function refreshInvoices() {
  const search = workspace.querySelector('#invoice-search').value.trim().toLowerCase();
  const status = workspace.querySelector('#invoice-status').value;
  const rows = invoices.filter(item => {
    const matches = (item.id + ' ' + item.customer).toLowerCase().includes(search);
    return matches && (status === 'All' || (status === 'Overdue' && item.days > 0) ||
      (status === 'Current' && item.days === 0) || (status === 'Disputes' && item.issue));
  });
  workspace.querySelector('#invoice-rows').innerHTML = invoiceTable(rows);
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.view) {
    view = button.dataset.view;
    filter = button.dataset.filter || 'Overdue';
    render();
    const heading = workspace.querySelector('h1');
    heading.tabIndex = -1;
    heading.focus();
  }
  if (button.id === 'sample') {
    workspace.querySelector('#remittance').value = sample;
    remittance = sample;
    workspace.querySelector('#remittance').focus();
  }
  if (button.id === 'export-review') {
    const payload = {
      currency: 'USD',
      bankReference: bankReference || null,
      remittanceText: analyzedText,
      allocations: results.map(row => ({
        invoiceNumber: row.id,
        customer: row.invoice?.customer ?? null,
        reportedPayment: row.paid,
        openBalance: row.balance ?? null,
        variance: row.variance ?? null,
        status: row.status,
        sourceLine: row.sourceLine
      }))
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reconcilex-remittance-review.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (button.dataset.invoice) {
    const item = invoices.find(entry => entry.id === button.dataset.invoice);
    dialog.querySelector('#detail-content').innerHTML = `<h2 id="invoice-title">${item.id}</h2><dl>
      <dt>Customer</dt><dd>${item.customer}</dd><dt>Open balance</dt><dd>${money.format(item.balance)}</dd>
      <dt>Days past due</dt><dd>${item.days}</dd><dt>Status</dt><dd>${item.issue || (item.days ? 'Overdue' : 'Current')}</dd></dl>`;
    dialog.setAttribute('aria-labelledby', 'invoice-title');
    dialog.showModal();
  }
});

workspace.addEventListener('input', event => {
  if (event.target.id === 'invoice-search' || event.target.id === 'invoice-status') refreshInvoices();
  if (event.target.id === 'remittance') remittance = event.target.value;
});

workspace.addEventListener('submit', event => {
  if (event.target.id !== 'intake') return;
  event.preventDefault();
  analyzedText = remittance;
  results = reconcile(remittance, invoices);
  bankReference = remittance.match(/^\s*(?:bank reference|payment reference|trace)\s*:\s*([^\r\n]+)/im)?.[1].trim() || '';
  intakeError = results.length ? '' : 'No invoice references detected. Use references such as INV-10491.';
  analyzed = true;
  render();
  const heading = workspace.querySelector('.intake + section h2');
  heading.tabIndex = -1;
  heading.focus();
});

document.querySelector('#snapshot').textContent = 'Sample portfolio · USD';
render();
