// SPDX-License-Identifier: AGPL-3.0-or-later

import type { ImageMetric, TelescopeMetrics } from '../typesOptik'

export const TelescopeMetricsPanel = ({ metrics }: { metrics: TelescopeMetrics }) => {
  const typeLabel =
    metrics.telescope_type === 'kepler'
      ? 'Kepler-Fernrohr'
      : metrics.telescope_type === 'galilei'
        ? 'Galilei-Fernrohr'
        : metrics.telescope_type === 'single_lens'
          ? 'Einzellinse'
          : 'Linsensystem'

  const fmt = (v: number | undefined, digits = 2) =>
    typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits).replace('.', ',') : '–'

  return (
    <div className="space-y-3">
      <div
        className={`rounded-xl border p-4 space-y-3 ${
          metrics.is_afocal
            ? 'border-green-500/40 bg-green-500/5'
            : 'border-rim bg-raised/30'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-sm font-semibold text-ink">{typeLabel}</span>
          <div className="flex items-center gap-1.5">
            {metrics.telescope_type !== 'single_lens' && metrics.telescope_type !== 'none' && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  metrics.is_afocal
                    ? 'bg-green-500/20 text-green-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {metrics.is_afocal ? 'Afokal' : 'Nicht afokal'}
              </span>
            )}
          </div>
        </div>

        {metrics.telescope_type === 'single_lens' ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-panel/60 rounded-lg p-2 text-center">
              <div className="text-metadata mb-0.5">f₁</div>
              <div className="text-sm font-display font-semibold text-ink">
                {fmt(metrics.f1)}<span className="text-metadata ml-0.5">cm</span>
              </div>
            </div>
            <div className="bg-panel/60 rounded-lg p-2 text-center">
              <div className="text-metadata mb-0.5">α</div>
              <div className="text-sm font-display font-semibold text-ink">
                {fmt(metrics.alpha_deg, 1)}<span className="text-metadata ml-0.5">°</span>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-panel/60 rounded-lg p-2 text-center">
                <div className="text-metadata mb-0.5">f₁</div>
                <div className="text-sm font-display font-semibold text-ink">
                  {fmt(metrics.f1)}<span className="text-metadata ml-0.5">cm</span>
                </div>
              </div>
              <div className="bg-panel/60 rounded-lg p-2 text-center">
                <div className="text-metadata mb-0.5">f₂</div>
                <div className="text-sm font-display font-semibold text-ink">
                  {fmt(metrics.f2)}<span className="text-metadata ml-0.5">cm</span>
                </div>
              </div>
              <div className="bg-panel/60 rounded-lg p-2 text-center">
                <div className="text-metadata mb-0.5">Abstand d</div>
                <div className="text-sm font-display font-semibold text-ink">
                  {fmt(metrics.distance)}<span className="text-metadata ml-0.5">cm</span>
                </div>
              </div>
              <div className="bg-panel/60 rounded-lg p-2 text-center">
                <div className="text-metadata mb-0.5">V = −f₁/f₂</div>
                <div className="text-sm font-display font-semibold text-ink">
                  {fmt(metrics.magnification)}<span className="text-metadata ml-0.5">×</span>
                </div>
              </div>
              <div className="bg-panel/60 rounded-lg p-2 text-center">
                <div className="text-metadata mb-0.5">α</div>
                <div className="text-sm font-display font-semibold text-ink">
                  {fmt(metrics.alpha_deg, 1)}<span className="text-metadata ml-0.5">°</span>
                </div>
              </div>
              <div className="bg-panel/60 rounded-lg p-2 text-center">
                <div className="text-metadata mb-0.5">α'</div>
                <div className="text-sm font-display font-semibold text-ink">
                  {fmt(metrics.alpha_out_deg, 1)}<span className="text-metadata ml-0.5">°</span>
                </div>
              </div>
            </div>

            {metrics.is_afocal === false && typeof metrics.afocal_distance === 'number' && (
              <p className="text-xs text-amber-400">
                Für ein afokales System sollte der Linsenabstand d = f₁ + f₂ = {fmt(metrics.afocal_distance)} cm betragen.
              </p>
            )}
            {typeof metrics.magnification === 'number' && (
              <p className="text-xs text-ghost">
                {metrics.magnification < 0
                  ? 'Negatives Vorzeichen: umgekehrtes Bild (typisch für Kepler).'
                  : 'Positives Vorzeichen: aufrechtes Bild (typisch für Galilei).'}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export const MetricsPanel = ({ metrics }: { metrics: ImageMetric[] }) => {
  if (!metrics || metrics.length === 0) return null

  return (
    <div className="space-y-3">
      {metrics.map((img, i) => {
        const isInfinite = img.x === null
        const isLast = i === metrics.length - 1
        return (
          <div
            key={i}
            className={`rounded-xl border p-4 space-y-3 ${
              isLast
                ? img.virtual
                  ? 'border-orange-500/40 bg-orange-500/5'
                  : 'border-green-500/40 bg-green-500/5'
                : 'border-rim bg-raised/30'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">
                {isLast ? `Bild B` : `Zwischenbild B${i + 1}`}
              </span>
              {isLast && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    img.virtual
                      ? 'bg-orange-500/20 text-orange-300'
                      : 'bg-green-500/20 text-green-300'
                  }`}
                >
                  {img.virtual ? 'Virtuell' : 'Reell'}
                </span>
              )}
            </div>

            {isInfinite ? (
              <p className="text-xs text-amber-400">
                ⚠️ Gegenstand in der Brennebene – Bild im Unendlichen
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: `b${metrics.length > 1 ? i + 1 : ''}`, value: img.b, unit: 'cm' },
                  { label: `B${metrics.length > 1 ? i + 1 : ''}`, value: img.y, unit: 'cm' },
                  { label: '|b/g|', value: img.m !== null ? Math.abs(img.m) : null, unit: '' },
                ].map(({ label, value, unit }) => (
                  <div key={label} className="bg-panel/60 rounded-lg p-2 text-center">
                    <div className="text-metadata mb-0.5">{label}</div>
                    <div className="text-sm font-display font-semibold text-ink">
                      {value !== null ? value.toFixed(2) : '∞'}
                      {unit && (
                        <span className="text-metadata ml-0.5">{unit}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
