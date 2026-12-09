"use client";

interface SegmentedChunkProgressProps {
  chunks: boolean[];
  currentIndex: number;
  primaryColor: string;
}

/**
 * Renders one discrete small horizontal segment per question in the form.
 * Each segment fills as its corresponding question is answered.
 */
export function SegmentedChunkProgress({
  chunks,
  currentIndex,
  primaryColor,
}: SegmentedChunkProgressProps) {
  if (chunks.length === 0) return null;

  return (
    <div className="w-full space-y-2" aria-label="Question progress">
      <div className="flex items-center gap-1.5 w-full">
        {chunks.map((isFilled, idx) => {
          const isCurrent = idx === currentIndex;
          return (
            <div
              key={idx}
              className="h-1.5 flex-1 rounded-full transition-all duration-300"
              style={{
                backgroundColor: isFilled
                  ? primaryColor
                  : isCurrent
                    ? primaryColor
                    : "rgba(148, 163, 184, 0.28)",
                opacity: isFilled ? 1 : isCurrent ? 0.42 : 1,
                transform: isCurrent && !isFilled ? "scaleY(1.15)" : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
