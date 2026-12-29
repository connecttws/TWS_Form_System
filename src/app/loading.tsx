import { Loader2 } from "lucide-react";
import { TwsLogo } from "@/components/TwsLogo";

export default function RootLoading() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-4 p-6">
      <TwsLogo size="lg" />
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
        <span>Loading TWS Forms...</span>
      </div>
    </div>
  );
}
