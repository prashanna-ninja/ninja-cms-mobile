import { IdCheckListScreen } from "@/components/id-check/id-check-list-screen";

/** ID Check tab — the ID Verification list (shown when switched on in Settings). */
export default function IdCheckTabScreen() {
  return <IdCheckListScreen openPath="/id-check/[id]" />;
}
