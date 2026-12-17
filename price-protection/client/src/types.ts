export type Variant = { id: string; title: string; price: string; compareAtPrice: string | null };

export type Product = {
  id: string;
  title: string;
  status: string;
  image: string | null;
  categories: string[];
  variants: Variant[];
};
