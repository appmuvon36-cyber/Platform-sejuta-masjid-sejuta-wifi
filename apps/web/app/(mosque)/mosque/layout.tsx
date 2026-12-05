import { MosqueWorkspaceProvider } from '@/components/mosque/MosqueWorkspace';

export default function MosquePortalLayout({ children }: { children: React.ReactNode }) {
  return <MosqueWorkspaceProvider>{children}</MosqueWorkspaceProvider>;
}
