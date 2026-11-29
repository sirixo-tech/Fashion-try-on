import { ActivityPage } from "@/components/activity-page";
import { AdminUiScope } from "@selfx/ui";
import "@selfx/ui/admin.css";

export default function Page() {
  return (
    <AdminUiScope>
      <ActivityPage />
    </AdminUiScope>
  );
}
