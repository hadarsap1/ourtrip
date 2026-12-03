// The phone's own share sheet, or a plain save where files can't be shared.
// Call it on a fresh tap with the file already made, so the sheet is allowed
// even where an async step before it would have lost the gesture. On iPhone
// it is the way to a full-screen preview, "Save to Files" or Books, which an
// inline PDF frame (first page only, no zoom in the home-screen app) does not
// give; on the tablet it is the way to WhatsApp.
export async function shareFile(file: File): Promise<"shared" | "saved" | "cancelled"> {
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: file.name });
      return "shared";
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return "cancelled"; // user closed the sheet
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "saved";
}
