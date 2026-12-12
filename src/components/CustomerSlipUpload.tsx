"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
export default function CustomerSlipUpload({ orderId }: { orderId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  function choose(f?: File) {
    if (lock.current || !f) return;
    setError("");
    setFile(null);
    setPreview("");
    if (
      !f.size ||
      f.size > 2000000 ||
      !["image/jpeg", "image/png"].includes(f.type)
    ) {
      setError("Choose a non-empty JPG or PNG image up to 2 MB.");
      return;
    }
    setFile(f);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreview(reader.result);
    };
    reader.readAsDataURL(f);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current || success) return;
    if (!file) {
      setError("Please choose your payment receipt.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("slip", file);
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/slip`,
        { method: "POST", body },
      );
      const result = await res.json().catch(() => null);
      if (!res.ok) {
        setError(result?.message ?? "Upload failed. Please retry.");
        return;
      }
      setSuccess(true);
      setFile(null);
      setPreview("");
    } catch {
      setError("Network error. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl bg-gray-50 p-3">
      <h4 className="font-semibold text-[#194832]">Upload Payment Slip</h4>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        aria-label="Choose payment receipt"
        disabled={busy || success}
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {!success && (
        <>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              choose(e.dataTransfer.files[0]);
            }}
            className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-center"
          >
            {file ? (
              <div className="space-y-2">
                {preview && (
                  <Image
                    src={preview}
                    alt="Selected receipt preview"
                    width={180}
                    height={140}
                    unoptimized
                    className="mx-auto max-h-36 object-contain"
                  />
                )}
                <p className="break-all text-sm font-medium">{file.name}</p>
                <p className="text-xs text-gray-600">
                  {Math.ceil(file.size / 1024)} KB · Ready to upload
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setFile(null);
                    setPreview("");
                  }}
                  className="min-h-11 sm:min-h-10 rounded-lg bg-[#FBE0DC] px-3 py-2 text-sm text-[#913D35]"
                >
                  Remove
                </button>
              </div>
            ) : (
              <p className="font-medium text-[#194832]">
                Drag and drop your payment receipt
              </p>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
              className="mt-3 min-h-11 sm:min-h-10 rounded-lg bg-white border border-gray-300 px-4 py-2 text-sm font-semibold text-[#20583B]"
            >
              {file ? "Change File" : "Browse Files"}
            </button>
            <p className="mt-2 text-xs text-gray-600">
              JPG or PNG · Maximum 2 MB
            </p>
          </div>
          <button
            disabled={busy || !file}
            className="ml-auto flex w-fit max-w-full min-h-11 sm:min-h-10 items-center justify-center rounded-lg border border-[#285B40] bg-white px-4 py-2 text-sm font-semibold text-[#285B40] active:bg-[#285B40] active:text-white disabled:opacity-50"
          >
            {busy ? "Uploading…" : "Submit Slip"}
          </button>
        </>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-[#FBE0DC] p-3 text-sm text-[#913D35]"
        >
          {error}
        </p>
      )}
      {success && (
        <div
          role="dialog"
          aria-label="Payment slip submitted"
          className="rounded-xl border border-gray-300 bg-white p-5 text-center"
        >
          <h4 className="text-lg font-bold text-[#194832]">
            Payment Slip Submitted!
          </h4>
          <p className="my-3 text-sm">
            Your receipt is awaiting verification by our team.
          </p>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="inline-flex w-fit min-h-11 sm:min-h-10 items-center rounded-lg border border-[#285B40] bg-white px-4 py-2 text-sm text-[#285B40] active:bg-[#285B40] active:text-white"
          >
            Done
          </button>
        </div>
      )}
      <p className="text-center text-xs text-gray-600">
        Your receipt is private and will be reviewed by our team.
      </p>
    </form>
  );
}
