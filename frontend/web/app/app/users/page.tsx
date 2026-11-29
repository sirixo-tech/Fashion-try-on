import { UsersPage } from "@/components/users-page";
import { AdminUiScope } from "@selfx/ui";
import "@selfx/ui/admin.css";

export default function Page() {
  return (
    <AdminUiScope>
      <UsersPage />
    </AdminUiScope>
  );
}
