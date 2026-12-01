import type { Metadata } from 'next';
import { Gallery } from '@/components/Gallery';
import { loadGallery } from '@/components/galleries';

export const metadata: Metadata = { title: 'Photo' };

// One section per folder in public/images/photo/ (Paris, Wilderness, ...).
export default function PhotoPage() {
  return (
    <>
      <h1 className="visually-hidden">Photo</h1>
      <Gallery title="Photo" sections={loadGallery('photo')} />
    </>
  );
}
