import { IdCheckPersonScreen } from "@/components/id-check/id-check-person-screen";

/** Clients → ID Verification → one person. */
export default function ClientsIdCheckPersonScreen() {
  return <IdCheckPersonScreen fallbackPath="/clients/id-checks" />;
}
