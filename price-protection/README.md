# Price protection

When the store lowers prices, customers who bought the product in the last 14 days get the difference back as a personal discount code. The admin picks products and a price change in a batch, previews what it will cost, and confirms. The rest happens automatically.

## How it works

1. The admin logs in, selects products and chooses an adjustment: a percentage, an amount or a fixed price.
2. A preview shows old and new prices, how many customers are affected and the total cost.
3. On confirm, the server updates the prices through the Shopify Admin API.
4. It finds orders from the last 14 days containing those products and calculates the difference per order line.
5. Each order line gets its own discount code, locked to that customer, valid once and only from 21 days after the purchase.
6. The customer gets the code by email.
7. If the product is returned, a Shopify webhook lowers or disables the code.

Every step is written to a log that the admin can read on its own page.

## Admin page

The screenshots are from the live admin page, after test orders in the store.

Select products, filtered by category or search:

<img src="docs/screenshots/admin-products.png" alt="Selecting products for a price change">

Choose the change and see the new prices before going on:

<img src="docs/screenshots/admin-adjustment.png" alt="Choosing a 10 % price decrease">

The preview shows every code that will be created and what it costs the store. This customer already has a code for an earlier price drop, so the new code only covers the last 50 kr per unit:

<img src="docs/screenshots/admin-preview.png" alt="Preview of the codes a price change creates">

The last step before anything changes, and the result. This batch set a test price back up, so no codes were created:

<img src="docs/screenshots/admin-confirm.png" alt="Confirming the price change">

<img src="docs/screenshots/admin-result.png" alt="The result after a price change">

The log, newest first. It shows the price changes, the codes, the emails and the returns from the test orders:

<img src="docs/screenshots/admin-log.png" alt="The log page">

## Rules

- One code per order line, so a return only affects the code for that product.
- If only some of the units on a line are returned, the code is lowered to match the units the customer keeps. If all are returned, or the order is cancelled, the code is disabled.
- Codes are valid from 21 days after purchase, which gives a return time to arrive first.
- If the same product is lowered twice, the customer only gets the difference against what has already been compensated.
- Codes are order discounts that combine with each other and with other discounts, so a customer with several codes can use them on the same order. Shopify allows up to five discount codes per order.
- A code is used once and covers the products but not shipping. If the order is smaller than the code, the rest is lost. A gift card would keep the remainder, but it is booked as money instead of a discount, so the email tells the customer instead.

## Stack

- Express server and Vite + React admin page, deployed together on Vercel
- Postgres on Neon
- Shopify Admin GraphQL API and webhooks
- Resend for email

## Data model

```mermaid
erDiagram
  batches ||--o{ price_changes : contains
  price_changes ||--o{ protections : creates
  batches |o--o{ log_entries : "logged as"
  protections |o--o{ log_entries : "logged as"

  batches {
    bigint id PK
    text adjustment_type
    numeric adjustment_value
    integer product_count
    text status
    timestamptz created_at
    timestamptz finished_at
  }

  price_changes {
    bigint id PK
    bigint batch_id FK
    text product_id
    text variant_id
    numeric old_price
    numeric new_price
    timestamptz created_at
  }

  protections {
    bigint id PK
    bigint price_change_id FK
    text order_id
    text order_name
    text line_item_id
    text customer_id
    integer quantity
    numeric paid_price
    numeric amount
    text discount_id
    text discount_code
    timestamptz valid_from
    text status
    timestamptz email_sent_at
    timestamptz created_at
    timestamptz updated_at
  }

  log_entries {
    bigint id PK
    text type
    text message
    bigint batch_id FK
    bigint protection_id FK
    jsonb data
    timestamptz created_at
  }

  login_attempts {
    bigint id PK
    text ip_hash
    boolean succeeded
    timestamptz created_at
  }
```

## Privacy

The database stores no names or email addresses, only Shopify ids, amounts and dates. The email address is fetched from Shopify when the email is sent, and the log shows order numbers instead of names. Login attempts store a hash of the IP address, never the address itself. Protections that are no longer needed are deleted after twelve months.

## Database setup

Create a Postgres database and run [db/schema.sql](db/schema.sql) against it. A database created from an older schema is updated by running the files in [db/migrations](db/migrations) in order. The connection string goes in `DATABASE_URL` in the `.env` file at the repository root.

Use `sslmode=verify-full` in the connection string so the server checks the database certificate.

## Admin login

The admin page has a single password. Run `npm run hash-password`, type the password twice and copy the two lines it prints into `.env` and into the environment variables on Vercel:

- `ADMIN_PASSWORD_HASH` is a scrypt hash of the password. The password itself is never stored.
- `SESSION_SECRET` signs the login cookie. Changing it logs everyone out.

A login lasts 8 hours. After five wrong passwords from the same address, login is blocked for 15 minutes. Attempts are stored with a hash of the IP address and deleted after a day.

## Email

When a batch creates codes, each customer gets one email per batch with all their codes, sent through Resend. An email that fails stays pending, and the log page shows a button that sends the pending emails again. Every send has an idempotency key built from the protection ids, so pressing the button twice never sends the same email twice.

The store has no domain of its own, so the emails are sent from Resend's test address `onboarding@resend.dev`. Resend then only delivers to the address the Resend account was created with. Sending to real customers requires a verified domain with SPF and DKIM.

This is the email from a real test order, #1001, after a 10 % price drop on two products:

<img src="docs/screenshots/email.png" alt="The email a customer gets with two price protection codes" width="420">

## Returns

Shopify sends a `refunds/create` webhook to `/api/webhooks/refunds` every time a refund is made. The server checks the HMAC signature with the app's client secret, then asks Shopify how many units of each protected order line the customer still has. The code is lowered or disabled to match, both in Shopify and in the database, and the change is logged.

If the customer has already received the first email, they get a short email about the change, so the code in the checkout never differs from what the customer was told. The server answers Shopify first and sends the email afterwards with Vercel's `waitUntil`, since Shopify only waits five seconds for an answer.

This is the email from the same test order, #1001, after the LED strip was returned:

<img src="docs/screenshots/email-code-disabled.png" alt="The email a customer gets when a return disables their code" width="420">

The server always compares against what Shopify says right now instead of counting refunds, so a webhook that arrives twice changes nothing the second time.

The webhook is registered once with `npm run register-webhook`, which reads the Shopify keys from `.env`.

## Environment variables

| Name | Used for |
| --- | --- |
| `DATABASE_URL` | Postgres connection (pooled) |
| `SHOPIFY_CLIENT_ID` | Shopify app, client credentials |
| `SHOPIFY_CLIENT_SECRET` | Shopify app, client credentials and app proxy signature |
| `ADMIN_PASSWORD_HASH` | Admin login |
| `SESSION_SECRET` | Admin login cookie |
| `RESEND_API_KEY` | Sending emails to customers |
