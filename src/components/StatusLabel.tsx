import { AlertCircle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { AdherenceClass, DoseStatus } from "../types";

export function DoseStatusIndicator({ status }: { status: DoseStatus }) {
  if (status === "Taken on time") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>Taken on time</span>
      </span>
    );
  }
  if (status === "Taken late") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>Taken late</span>
      </span>
    );
  }
  if (status === "Missed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        <span>Missed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>Upcoming</span>
    </span>
  );
}

export function AdherenceClassLabel({ cls }: { cls: AdherenceClass }) {
  if (cls === "GOOD") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        <span>GOOD ADHERENCE</span>
      </span>
    );
  }
  if (cls === "MODERATE") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-700">
        <Clock className="h-4 w-4 shrink-0" />
        <span>MODERATE ADHERENCE</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-red-700">
      <XCircle className="h-4 w-4 shrink-0" />
      <span>POOR ADHERENCE</span>
    </span>
  );
}
