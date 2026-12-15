import EngineeringLabs from '@/components/labs/EngineeringLabs';

import type { ReactElement } from 'react';

function Page() {
  return <EngineeringLabs />;
}

Page.getLayout = (page: ReactElement) => page;

export default Page;
