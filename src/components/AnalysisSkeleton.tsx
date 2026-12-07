export function AnalysisSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Analyzing client request">
      <div className="bg-white border border-[#DFDAD0] rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row justify-between gap-6">
          <div className="space-y-2.5 flex-1">
            <div className="h-3.5 w-36 bg-[#EAE5DC] rounded" />
            <div className="h-7 w-72 bg-[#E4DFD3] rounded" />
            <div className="h-4 w-full max-w-xl bg-[#F2EFE8] rounded" />
          </div>
          <div className="lg:w-80 h-32 bg-[#FAF7F0] border border-[#DFDAD0] rounded-lg" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#EAE5DC]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-20 bg-[#EAE5DC] rounded" />
              <div className="h-7 w-12 bg-[#E4DFD3] rounded" />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#DFDAD0] rounded-lg divide-y divide-[#EAE5DC]">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="p-5 space-y-2.5">
            <div className="h-3.5 w-44 bg-[#EAE5DC] rounded" />
            <div className="h-4 w-2/3 bg-[#E4DFD3] rounded" />
            <div className="h-3.5 w-1/2 bg-[#F2EFE8] rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
