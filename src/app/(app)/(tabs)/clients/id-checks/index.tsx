import { IdCheckListScreen } from "@/components/id-check/id-check-list-screen";

/** Clients → shield button: the ID Verification list inside the Clients stack (back returns to Clients). */
export default function ClientsIdCheckListScreen() {
  return <IdCheckListScreen openPath="/clients/id-checks/[id]" showBack />;
}
