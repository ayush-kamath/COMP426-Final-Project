import { OwnProfile } from "@/components/players/profile";
import { PageHeading } from "@/components/ui/panel";

export default function ProfilePage() {
  return (
    <div className="stack-lg">
      <PageHeading title="Your profile" />
      <OwnProfile />
    </div>
  );
}
