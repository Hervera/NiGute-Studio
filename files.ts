// Saving pictures and files from the browser.
export function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function png(c: HTMLCanvasElement) {
  return new Promise<Blob>((yes, no) =>
    c.toBlob((b) => (b ? yes(b) : no(Error("Export failed")))),
  );
}
