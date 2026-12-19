import { loadDeployment } from '@/lib/deployment.server';
import { VerivoWorkspace } from '@/components/panels/VerivoWorkspace';

export default function Page() {
  return <VerivoWorkspace contracts={loadDeployment()} />;
}
