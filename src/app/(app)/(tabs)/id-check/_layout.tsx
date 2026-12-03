import { Stack } from "expo-router";

/** ID Check tab stack: the ID Verification list (`index`) and one person (`[id]`). docs/17-ID-CHECK.md. */
export default function IdCheckLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F0F4FB" } }} />;
}
