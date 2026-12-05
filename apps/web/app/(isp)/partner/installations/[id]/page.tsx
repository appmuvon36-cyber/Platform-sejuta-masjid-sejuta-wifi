import { redirect } from 'next/navigation';

export default async function IspInstallationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/partner/jobs/${encodeURIComponent(id)}`);
}
