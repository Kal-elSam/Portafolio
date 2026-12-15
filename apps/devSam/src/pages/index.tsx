import HomePage from '@/components/home/HomePage';
import Head from '@/components/meta/Head';
import { displayA, monoA } from '@/components/prototype/fonts-a';

import { PUBLIC_PROFILE_FALLBACK } from '@/contents/index/publicProfileFallback';
import { getBaseUrl } from '@/helpers/url';
import { loadPublicProfile } from '@/lib/publicProfile';

import type { GetStaticProps } from 'next';
import type { ReactElement } from 'react';

import type { PublicProfile } from '@/lib/publicProfile';

type IndexProps = { publicProfile: PublicProfile };

export const getStaticProps: GetStaticProps<IndexProps> = async () => ({
  props: { publicProfile: await loadPublicProfile(PUBLIC_PROFILE_FALLBACK) },
  revalidate: 3600,
});

function Index({ publicProfile }: IndexProps) {
  return (
    <>
      <Head
        title="Senior Software Engineer | System Architecture & AI Engineering"
        description="Samuel Gomez Serrano. Senior Software Engineer focused on system architecture and AI engineering: enterprise insurance platforms, AI workflows, and Kairo Runtime."
        ogImage={`${getBaseUrl()}/assets/images/og-image-v2.png`}
        overrideTitle
      />
      <HomePage
        fontClassName={`${displayA.variable} ${monoA.variable}`}
        publicProfile={publicProfile}
      />
    </>
  );
}

// Own navigation and scoped styles: the shared header and footer stay for the
// other pages until the site-wide redesign tasks land.
Index.getLayout = (page: ReactElement) => page;

export default Index;
