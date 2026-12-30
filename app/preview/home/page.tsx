import type { Metadata } from 'next';
import { HomePage3D } from '@/components/three-d/HomePage3D';
import { getProducts } from '@/lib/products';

// The 3D homepage at an address nothing links to, to be looked at on a phone before it replaces the
// homepage. It counts nothing and search engines are told to leave it out.
export const metadata: Metadata = {
  title: 'Homepage preview',
  robots: { index: false, follow: false },
};

export default async function HomePreview() {
  return <HomePage3D products={await getProducts()} />;
}
