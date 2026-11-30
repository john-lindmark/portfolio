import type { Metadata } from 'next';
import { Gallery } from '@/components/Gallery';
import { loadGallery } from '@/components/galleries';

export const metadata: Metadata = { title: 'Wood' };

// One section per folder in public/images/wood/, highest number first.
export default function WoodPage() {
  return (
    <>
      <h1 className="visually-hidden">Wood</h1>
      <Gallery title="Wood" sections={loadGallery('wood')} />
    </>
  );
}
