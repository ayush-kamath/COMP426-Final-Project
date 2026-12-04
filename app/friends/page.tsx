import { Friends } from "@/components/players/friends";
import { PageHeading } from "@/components/ui/panel";

export default function FriendsPage() {
  return (
    <div className="stack-lg">
      <PageHeading
        title="Friends"
        description="Keep up with other players and their scores."
      />
      <Friends />
    </div>
  );
}
