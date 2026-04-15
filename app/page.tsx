import { AnalysisWorkspace } from "@/components/analysis-workspace";
import { Protected } from "@/components/protected";
import { RecentDetections } from "@/components/recent-detections";
import { TopNav } from "@/components/top-nav";

export default function Home() {
  return (
    <Protected>
      <div className="flex min-h-screen flex-col">
        <TopNav />
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-10">
          {/* Hero */}
          <div className="mb-10 text-center">
            <h1 className="text-gradient-animate text-3xl font-bold tracking-tight sm:text-4xl">
              Deepfake Detection
            </h1>
            <p className="mt-2.5 text-sm text-zinc-500">
              Upload any image to instantly verify its authenticity with neural AI
            </p>
          </div>

          <AnalysisWorkspace />
          <RecentDetections />
        </main>
      </div>
    </Protected>
  );
}
