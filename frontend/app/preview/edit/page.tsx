import { redirect } from "next/navigation";

// Preview and Edit are one screen now (docs/redesign-trial.md); old links land on it.
export default function PreviewEdit() {
  redirect("/preview");
}
