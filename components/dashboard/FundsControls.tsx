"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { depositFundsAction, withdrawFundsAction } from "@/app/actions/funds";

type Operation = "DEPOSIT" | "WITHDRAW";

export default function FundsControls() {
  const router = useRouter();
  const [operation, setOperation] = useState<Operation | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!operation) return;
    setIsSubmitting(true);
    setError("");
    setSuccess("");
    const numericAmount = Number(amount);
    const result = operation === "DEPOSIT"
      ? await depositFundsAction(numericAmount)
      : await withdrawFundsAction(numericAmount);
    setIsSubmitting(false);
    if (!result.success) setError(result.error ?? "Unable to update simulated funds.");
    else {
      setSuccess(`${operation === "DEPOSIT" ? "Deposit" : "Withdrawal"} recorded in your simulated account.`);
      setOperation(null);
      setAmount("");
      router.refresh();
    }
  }

  return (
    <div className="min-w-[250px]">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setOperation("DEPOSIT"); setError(""); setSuccess(""); }} className="rounded bg-[#4caf50] px-5 py-2 text-sm font-medium text-white hover:bg-green-600">Add funds</button>
        <button type="button" onClick={() => { setOperation("WITHDRAW"); setError(""); setSuccess(""); }} className="rounded bg-[#387ed1] px-5 py-2 text-sm font-medium text-white hover:bg-blue-600">Withdraw</button>
      </div>
      {success && <p role="status" className="mt-2 text-xs text-[#398347]">{success}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-[#b42318]">{error}</p>}

      {operation && <form onSubmit={submit} className="mt-3 rounded border border-[#eee] bg-[#fbfbfb] p-3">
        <label className="block text-xs text-[#777]">{operation === "DEPOSIT" ? "Deposit" : "Withdrawal"} amount (₹)
          <input autoFocus type="number" min="1" max="10000000" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 w-full rounded border border-[#ddd] bg-white px-3 py-2 text-sm text-[#424242] outline-none focus:border-[#387ed1]" />
        </label>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={() => setOperation(null)} disabled={isSubmitting} className="rounded border border-[#ddd] px-3 py-1.5 text-xs">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="rounded bg-[#387ed1] px-3 py-1.5 text-xs text-white disabled:opacity-50">{isSubmitting ? "Saving…" : "Confirm"}</button>
        </div>
      </form>}
    </div>
  );
}
