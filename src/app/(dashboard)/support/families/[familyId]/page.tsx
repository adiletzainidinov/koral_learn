import { CourseFamilyDetail } from '@/widgets/course-billing/family-detail';

export default async function FamilyDetailPage({
  params,
}: {
  params: Promise<{ familyId: string }>;
}) {
  const { familyId } = await params;
  return <CourseFamilyDetail familyId={familyId} />;
}
