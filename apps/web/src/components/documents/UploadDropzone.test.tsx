import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UploadDropzone } from "./UploadDropzone";

function drop(files: File[]) {
  fireEvent.drop(screen.getByTestId("dropzone"), { dataTransfer: { files } });
}

describe("UploadDropzone", () => {
  it("passes a dropped supported file to onFile", () => {
    const onFile = vi.fn();
    render(<UploadDropzone onFile={onFile} uploading={false} />);
    const file = new File(["x"], "proposal.pdf", { type: "application/pdf" });
    drop([file]);
    expect(onFile).toHaveBeenCalledWith(file);
  });

  it("rejects unsupported files with an alert", () => {
    const onFile = vi.fn();
    render(<UploadDropzone onFile={onFile} uploading={false} />);
    drop([new File(["x"], "notes.txt", { type: "text/plain" })]);
    expect(onFile).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/isn't supported/);
  });
});
