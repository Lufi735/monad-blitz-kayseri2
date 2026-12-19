import { loadDeployment } from '@/lib/deployment.server';
import { TrustInvoiceWorkspace } from '@/components/panels/TrustInvoiceWorkspace';

export default function Page() {
  return <TrustInvoiceWorkspace contracts={loadDeployment()} />;
}
