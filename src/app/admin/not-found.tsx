import { ButtonLink } from '@/components/ui/button';

export default function AdminNotFound() {
  return (
    <div className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-3xl">Not found</h1>
      <p className="text-text-muted">It may have been deleted.</p>
      <ButtonLink href="/admin/properties">All properties</ButtonLink>
    </div>
  );
}
