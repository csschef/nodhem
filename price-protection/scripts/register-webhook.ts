import { shopifyGraphql } from '../src/shopify.js';

const uri = 'https://nodhem-price-protection.vercel.app/api/webhooks/refunds';

type Subscription = { id: string; uri: string };

const { webhookSubscriptions } = await shopifyGraphql<{ webhookSubscriptions: { nodes: Subscription[] } }>(
  `query {
    webhookSubscriptions(first: 20, topics: [REFUNDS_CREATE]) { nodes { id uri } }
  }`,
);

if (webhookSubscriptions.nodes.some((subscription) => subscription.uri === uri)) {
  console.log(`Webhooken finns redan: ${uri}`);
} else {
  const { webhookSubscriptionCreate: result } = await shopifyGraphql<{
    webhookSubscriptionCreate: { webhookSubscription: Subscription | null; userErrors: { message: string }[] };
  }>(
    `mutation ($uri: String!) {
      webhookSubscriptionCreate(topic: REFUNDS_CREATE, webhookSubscription: { uri: $uri, format: JSON }) {
        webhookSubscription { id uri }
        userErrors { message }
      }
    }`,
    { uri },
  );

  if (!result.webhookSubscription) {
    console.error(`Webhooken kunde inte skapas: ${result.userErrors.map((error) => error.message).join(' ')}`);
    process.exit(1);
  }
  console.log(`Webhooken är skapad: ${result.webhookSubscription.uri}`);
}

const others = webhookSubscriptions.nodes.filter((subscription) => subscription.uri !== uri);
for (const subscription of others) console.log(`Det finns också en äldre webhook: ${subscription.uri}`);
