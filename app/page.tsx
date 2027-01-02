import { HomePage3D } from '@/components/three-d/HomePage3D';
import { getProducts } from '@/lib/products';

/** The homepage: the pieces standing in still water, and the ship. Its title and description are the site's own, in layout.tsx. */
export default async function HomePage() {
  return <HomePage3D products={await getProducts()} />;
}
