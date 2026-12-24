import { RUBRIC_CRITERIA, TARGET_MODELS } from '../data/samples';

interface RubricViewProps {
  onGoToStudio: () => void;
}

export function RubricView({ onGoToStudio }: RubricViewProps) {
  return (
    <main className="mx-auto max-w-none px-6 py-10 lg:px-10 lg:py-14">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-8 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-zinc-500">Standar penilaian dan struktur prompt</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-zinc-950">
            Rubrik Evaluasi Visual
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-zinc-600">
            Setiap gambar dinilai pada lima dimensi teknis dan artistik secara seimbang. Hasil
            observasi tersebut kemudian langsung diterjemahkan ke dalam struktur prompt agar hasil
            generasi AI lebih akurat dan konsisten.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToStudio}
          className="rounded-lg bg-[#F5C451] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#E0AE3A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          Mulai Analisis
        </button>
      </div>

      <section className="mt-10 divide-y divide-zinc-200">
        {RUBRIC_CRITERIA.map((item) => (
          <div key={item.number} className="grid gap-4 py-7 sm:grid-cols-12 sm:gap-8">
            <div className="sm:col-span-4">
              <p className="font-mono text-xs text-zinc-400 tabular-nums">
                {item.number} · Bobot {item.weight}
              </p>
              <h2 className="mt-1 font-display text-lg font-semibold text-zinc-950">
                {item.title}
              </h2>
            </div>
            <div className="sm:col-span-8">
              <p className="text-sm leading-relaxed text-zinc-700">{item.description}</p>
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                Peran pada prompt: {item.promptRole}
              </p>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-12 border-t border-zinc-200 pt-10">
        <h2 className="font-display text-xl font-bold tracking-tight text-zinc-950">
          Penyesuaian Format Target Generator
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {TARGET_MODELS.map((model) => (
            <div key={model.id} className="border-t border-zinc-200 pt-4">
              <h3 className="text-sm font-semibold text-zinc-950">{model.label}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{model.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 border-t border-zinc-200 pt-10">
        <h2 className="font-display text-xl font-bold tracking-tight text-zinc-950">
          Skala Predikat Nilai
        </h2>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { range: '90–100', label: 'Luar Biasa' },
            { range: '80–89', label: 'Sangat Baik' },
            { range: '68–79', label: 'Baik' },
            { range: '52–67', label: 'Cukup' },
            { range: '0–51', label: 'Perlu Perbaikan' },
          ].map((tier) => (
            <div key={tier.range} className="border-t border-zinc-200 pt-3">
              <p className="font-mono text-sm font-semibold text-zinc-950 tabular-nums">
                {tier.range}
              </p>
              <p className="mt-0.5 text-xs text-zinc-600">{tier.label}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
