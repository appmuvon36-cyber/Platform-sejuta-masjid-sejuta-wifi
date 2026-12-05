import { redirect } from 'next/navigation';

/** Advanced search was merged into the directory, which filters by official region codes. */
export default function PencarianLanjutanPage() {
  redirect('/direktori');
}
