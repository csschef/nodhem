const shop = 'nodhem.myshopify.com'
const apiVersion = '2026-10'

async function getToken() {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: process.env.SHOPIFY_CLIENT_ID ?? '',
      client_secret: process.env.SHOPIFY_CLIENT_SECRET ?? '',
    }),
  })
  if (!res.ok) throw new Error(`Kunde inte hämta token (${res.status})`)
  return (await res.json()).access_token
}

const token = await getToken()

async function graphql(query, variables) {
  const res = await fetch(`https://${shop}/admin/api/${apiVersion}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({ query, variables }),
  })
  const body = await res.json()
  if (body.errors) throw new Error(JSON.stringify(body.errors))
  return body.data
}

const existing = await graphql(`{ metaobjectDefinitionByType(type: "nodhem_review") { id fieldDefinitions { key } } }`)
let definitionId = existing.metaobjectDefinitionByType?.id

if (definitionId) {
  const keys = existing.metaobjectDefinitionByType.fieldDefinitions.map((field) => field.key)
  const fieldDefinitions = [{ update: { key: 'author', validations: [{ name: 'max', value: '40' }] } }]
  if (keys.includes('title')) fieldDefinitions.unshift({ delete: { key: 'title' } })

  const { metaobjectDefinitionUpdate: result } = await graphql(
    `mutation ($id: ID!, $definition: MetaobjectDefinitionUpdateInput!) {
      metaobjectDefinitionUpdate(id: $id, definition: $definition) {
        userErrors { field message }
      }
    }`,
    { id: definitionId, definition: { displayNameKey: 'author', fieldDefinitions } },
  )
  if (result.userErrors.length) throw new Error(JSON.stringify(result.userErrors))
  console.log('Recensionstypen uppdaterad:', definitionId)
} else {
  const { metaobjectDefinitionCreate: result } = await graphql(
    `mutation ($definition: MetaobjectDefinitionCreateInput!) {
      metaobjectDefinitionCreate(definition: $definition) {
        metaobjectDefinition { id }
        userErrors { field message }
      }
    }`,
    {
      definition: {
        type: 'nodhem_review',
        name: 'Recension',
        displayNameKey: 'author',
        access: { storefront: 'PUBLIC_READ' },
        capabilities: { publishable: { enabled: true } },
        fieldDefinitions: [
          { key: 'product', name: 'Produkt', type: 'product_reference', required: true },
          {
            key: 'rating',
            name: 'Betyg',
            type: 'rating',
            required: true,
            validations: [
              { name: 'scale_min', value: '1' },
              { name: 'scale_max', value: '5' },
            ],
          },
          { key: 'author', name: 'Namn', type: 'single_line_text_field', required: true, validations: [{ name: 'max', value: '40' }] },
          { key: 'body', name: 'Text', type: 'multi_line_text_field', required: true, validations: [{ name: 'max', value: '2000' }] },
          { key: 'verified', name: 'Verifierat köp', type: 'boolean' },
          { key: 'submitted_at', name: 'Skickad', type: 'date' },
        ],
      },
    },
  )
  if (result.userErrors.length) throw new Error(JSON.stringify(result.userErrors))
  definitionId = result.metaobjectDefinition.id
  console.log('Recensionstypen skapad:', definitionId)
}

const { metafieldDefinitionCreate: metafield } = await graphql(
  `mutation ($definition: MetafieldDefinitionInput!) {
    metafieldDefinitionCreate(definition: $definition) {
      createdDefinition { id }
      userErrors { field message code }
    }
  }`,
  {
    definition: {
      name: 'Recensioner',
      namespace: 'custom',
      key: 'reviews',
      ownerType: 'PRODUCT',
      type: 'list.metaobject_reference',
      validations: [{ name: 'metaobject_definition_id', value: definitionId }],
      access: { storefront: 'PUBLIC_READ' },
      pin: true,
    },
  },
)

if (metafield.userErrors.some((error) => error.code === 'TAKEN')) {
  console.log('Produktfältet custom.reviews finns redan')
} else if (metafield.userErrors.length) {
  throw new Error(JSON.stringify(metafield.userErrors))
} else {
  console.log('Produktfältet custom.reviews skapat:', metafield.createdDefinition.id)
}
