// Return only the opaque revision the server actually accepted.
export function savedRevision(form: FormData) {
  const revision = String(form.get("draftRevision") || "");
  return /^[a-f0-9-]{36}$/i.test(revision) ? "&saved=" + revision : "";
}
