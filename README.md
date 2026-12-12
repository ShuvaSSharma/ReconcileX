# ReconcileX

**Businesses make their payments but which invoices did they mean?**

ReconcileX is a browser-based accounts receivable demo for B2B finance teams. It connects the big picture, like overdue balances and customer concentration, to the daily work of figuring out where a payment belongs and why an invoice is still open.

![Receivables overview showing open balances, aging, customer concentration, and work queues](docs/images/overview.png)

## Try it in two minutes

Download or clone this repository and open `index.html` in your browser. The demo comes with sample USD invoices and runs with no install or sign-in.

1. Open **Payment matching** and select **Load sample**.
2. Select **Analyze remittance**. ReconcileX picks out invoice references and compares the reported payments with open invoice balances.
3. Spot the **$2,500 short payment**. Northstar Medical reported $80,000 against an $82,500 balance on `INV-10491`. The second invoice matches exactly.
4. Open **Exception queue → Remittance** to see what needs review, or select **Export review JSON** on the matching screen to download the results with the original text and bank reference.

![Payment matching screen showing one exact match and a $2,500 short payment](docs/images/payment-matching.png)

## What you can do today

| View | What it helps you answer |
| --- | --- |
| **Overview** | How much is open, how old is it, and which customer accounts for the largest share? |
| **Invoices** | What is still due on this invoice or customer account? |
| **Payment matching** | Which invoices are referenced? Are they paid exactly, short-paid, or overpaid? |
| **Exception queue** | Which overdue invoices, disputes, duplicate references, or unclear allocations need attention? |

To try your own text against the sample ledger, use one invoice reference followed by its USD amount per line, such as `INV-10491 80,000.00`. The prototype compares amounts reported in the pasted remittance with its sample ledger. It has no live bank feed or ERP connection.

## What could come next

- **Read remittance where it arrives.** Import PDFs, spreadsheets, and email attachments, with a way to verify extracted invoice numbers and amounts against the source.
- **Find cash without a clear reference.** Match bank deposits to remittances using payer details, amounts, and dates, and send uncertain matches to a reviewer.
- **Explain the short pay.** Track whether a variance came from a discount, fee, credit, or dispute, and assign it to the right person.
- **Close the loop with the ERP.** Import open invoices and post approved allocations with an audit trail and duplicate-posting checks.
