import { redirect } from "next/navigation";

/** Legacy route — the product now lives under /app. */
export default function DocumentsRedirect() {
  redirect("/app/documents");
}
