import type { Request, Response } from 'express';
import { shopifyGraphql } from './shopify.js';

type ProductNode = {
  id: string;
  title: string;
  status: string;
  featuredMedia: { preview: { image: { url: string } | null } | null } | null;
  collections: { nodes: { title: string; handle: string }[] };
  variants: { nodes: { id: string; title: string; price: string; compareAtPrice: string | null }[] };
};

type ProductPage = {
  products: { nodes: ProductNode[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
};

const hiddenCollections = ['frontpage'];

export async function fetchProducts() {
  const products: ProductNode[] = [];
  let cursor: string | null = null;

  do {
    const { products: page }: ProductPage = await shopifyGraphql<ProductPage>(
      `query ($cursor: String) {
        products(first: 100, after: $cursor) {
          nodes {
            id
            title
            status
            featuredMedia { preview { image { url(transform: { maxWidth: 160, maxHeight: 160 }) } } }
            collections(first: 10) { nodes { title handle } }
            variants(first: 50) { nodes { id title price compareAtPrice } }
          }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { cursor },
    );
    products.push(...page.nodes);
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);

  products.sort((a, b) => a.title.localeCompare(b.title, 'sv'));

  return products.map((product) => ({
    id: product.id,
    title: product.title,
    status: product.status,
    image: product.featuredMedia?.preview?.image?.url ?? null,
    categories: product.collections.nodes
      .filter((collection) => !hiddenCollections.includes(collection.handle))
      .map((collection) => collection.title),
    variants: product.variants.nodes,
  }));
}

export async function listProducts(_req: Request, res: Response) {
  res.json({ products: await fetchProducts() });
}
