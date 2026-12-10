import { readFileSync } from 'node:fs'
import { graphql } from './shopify.mjs'

const products = JSON.parse(readFileSync(new URL('../products/reviews.json', import.meta.url), 'utf8'))

for (const { handle, reviews } of products) {
  const { productByIdentifier: product } = await graphql(
    `query ($handle: String!) {
      productByIdentifier(identifier: { handle: $handle }) {
        id
        title
        reviews: metafield(namespace: "custom", key: "reviews") { value }
      }
    }`,
    { handle },
  )
  if (!product) {
    console.log(`Hittade ingen produkt med handtaget ${handle}`)
    continue
  }

  const seeded = []
  for (const [index, review] of reviews.entries()) {
    const seedHandle = `seed-${handle}-${index + 1}`
    const { metaobjectByHandle: existing } = await graphql(
      `query ($handle: MetaobjectHandleInput!) { metaobjectByHandle(handle: $handle) { id } }`,
      { handle: { type: 'nodhem_review', handle: seedHandle } },
    )

    if (existing) {
      seeded.push({ id: existing.id, date: review.date })
      continue
    }

    const { metaobjectCreate: result } = await graphql(
      `mutation ($metaobject: MetaobjectCreateInput!) {
        metaobjectCreate(metaobject: $metaobject) {
          metaobject { id }
          userErrors { field message }
        }
      }`,
      {
        metaobject: {
          type: 'nodhem_review',
          handle: seedHandle,
          capabilities: { publishable: { status: 'ACTIVE' } },
          fields: [
            { key: 'product', value: product.id },
            { key: 'rating', value: JSON.stringify({ value: String(review.rating), scale_min: '1', scale_max: '5' }) },
            { key: 'author', value: review.author },
            { key: 'body', value: review.text },
            { key: 'verified', value: String(review.verified) },
            { key: 'submitted_at', value: review.date },
          ],
        },
      },
    )
    if (result.userErrors.length) throw new Error(`${seedHandle}: ${JSON.stringify(result.userErrors)}`)
    seeded.push({ id: result.metaobject.id, date: review.date })
  }

  const seededIds = new Set(seeded.map((review) => review.id))
  const current = product.reviews ? JSON.parse(product.reviews.value) : []
  const newestFirst = seeded.sort((a, b) => b.date.localeCompare(a.date)).map((review) => review.id)
  const list = [...current.filter((id) => !seededIds.has(id)), ...newestFirst]

  const { metafieldsSet } = await graphql(
    `mutation ($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) { userErrors { field message } }
    }`,
    {
      metafields: [
        { ownerId: product.id, namespace: 'custom', key: 'reviews', type: 'list.metaobject_reference', value: JSON.stringify(list) },
      ],
    },
  )
  if (metafieldsSet.userErrors.length) throw new Error(`${handle}: ${JSON.stringify(metafieldsSet.userErrors)}`)

  console.log(`${product.title}: ${seeded.length} påhittade recensioner`)
}
