# Nodhem

Nodhem is a Shopify store for smart home products, built for assignment 1 in the course Utveckling mot e-handelsplattformar (FSU25D, Medieinstitutet). The products and reviews are made up, and the store takes no real payments.

- Store: https://nodhem.myshopify.com
- Price protection admin: https://nodhem-price-protection.vercel.app
- Log: https://nodhem-price-protection.vercel.app/log

The store is a development store and is password protected, and the admin page needs a login. Both passwords are in the submission.

## Screenshots

<img src="docs/screenshots/store-home.png" alt="Start page">

<img src="docs/screenshots/store-collection.png" alt="Category page">

<img src="docs/screenshots/store-product.png" alt="Product page">

<img src="docs/screenshots/store-cart.png" alt="Cart">

<img src="docs/screenshots/store-home-mobile.png" alt="Start page on mobile" width="280"> <img src="docs/screenshots/store-product-mobile.png" alt="Product page on mobile" width="280">

## Contents

| Folder | Contents |
| --- | --- |
| [`theme/`](theme) | The store's Liquid theme |
| [`price-protection/`](price-protection) | Price protection and reviews: admin page, server and Shopify integration |
| [`scripts/`](scripts) | Running the theme locally and setting up reviews |
| [`products/`](products) | Product list for import and the seeded reviews |
| [`images/`](images) | Logo and product images |
| [`docs/`](docs) | Screenshots |

## Theme

The theme started from Shopify's Skeleton theme. On top of it are the start page, category pages with sorting, the product page, the cart and the reviews. Products, categories and prices are managed in the Shopify admin, and texts, images and sections can be changed in the theme editor.

Colors, typeface, page width, margins and corner radius are theme settings. [`snippets/css-variables.liquid`](theme/snippets/css-variables.liquid) turns them into CSS variables together with fixed scales for spacing, type sizes and shadows, and the sections use those variables instead of their own values.

## Price protection

When the store lowers prices, customers who bought the product in the last 14 days get the difference back as a personal discount code by email. The admin picks products and a price change in a batch, previews the cost and confirms. Every step is logged and the log has its own page. If a product is returned, a Shopify webhook lowers or disables the code.

How it works, the rules and the data model are described in [`price-protection/README.md`](price-protection/README.md).

## Reviews

Logged in customers can review products on the product page. The form posts through a Shopify app proxy to the same server as price protection, which checks the proxy signature and saves the review as a metaobject in draft. The store owner approves it in the Shopify admin before it shows. Each customer can review a product once, and reviews from customers who bought the product are marked as verified.

<img src="docs/screenshots/store-reviews.png" alt="Reviews on a product page">

## Google Analytics

The theme loads Google Tag Manager, and Google Analytics is a tag in the container. The container id is a theme setting, so it can be changed or removed in the theme editor. Measuring starts with all consent denied and is turned on when the customer accepts in Shopify's cookie banner (Consent Mode v2). Nothing is measured in the theme editor.

<img src="docs/screenshots/ga4-realtime.png" alt="Google Analytics showing visitors in real time">

## Running locally

```sh
npm run dev
```

Starts `shopify theme dev` against the store. The store password is read from `SHOPIFY_FLAG_STORE_PASSWORD` in `.env`.

```sh
npm run setup:reviews
npm run seed:reviews
```

The first creates the review metaobject type and the product field that lists reviews. The second adds the reviews in [`products/reviews.json`](products/reviews.json). Both use `SHOPIFY_CLIENT_ID` and `SHOPIFY_CLIENT_SECRET` from `.env`.

To run price protection, see its README.
