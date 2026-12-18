// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { Copy, Check, Table } from 'lucide-react'
import { Button, Collapsible } from '../../../components/ui'
import type { Config, ProbFormat } from '../typesBaum'
import { getAllPaths, calcPathProb, formatProbDisplay } from '../utilsBaum'

interface BaumPfadTabelleProps {
  config: Config
}

const stripMath = (s: string) => s.replace(/^\$+|\$+$/g, '').trim()

function escapeLatexText(s: string): string {
  return s.replace(/(?<!\\)([&%#_])/g, '\\$1')
}

function sanitizeLatexMathCell(s: string): string {
  return s.replace(/(?<!\\)([&%#])/g, '\\$1')
}

const probToLatex = (p: number, format: ProbFormat, decimals: number): string =>
  formatProbDisplay(p, format, decimals, true)

export const BaumPfadTabelle = ({ config }: BaumPfadTabelleProps) => {
  const [copied, setCopied] = useState(false)
  const probFormat: ProbFormat = config.prob_format ?? 'fraction'
  const probDecimals = config.prob_decimals ?? 2

  const isHitCount = config.mode === 'Anzahl Treffer'
  const binom = (n: number, r: number): number => {
    let res = 1
    for (let j = 1; j <= r; j++) res = (res * (n - r + j)) / j
    return Math.round(res)
  }

  const hitRows = isHitCount
    ? Array.from({ length: config.max_depth + 1 }, (_, i) => {
        const k = config.hit_on_right ? i : config.max_depth - i
        const count = binom(config.max_depth, k)
        const p = config.hit_prob ?? 0.5
        const pVal = count * Math.pow(p, k) * Math.pow(1 - p, config.max_depth - k)
        return { k, count, pVal, resultRaw: stripMath(config.results[String(k)] || '') }
      })
    : []

  const allPaths = isHitCount ? [] : getAllPaths(config, 'root', 0)

  const getNodeLabel = (pid: string): string => {
    if (pid === 'root') return config.root_node.label
    return config.nodes[pid]?.label || pid
  }

  const getEdgeLabelDisplay = (pid: string): string => {
    const nodeCfg = config.nodes[pid]
    if (!nodeCfg) return '?'
    if (config.use_numeric_probs) {
      const p = nodeCfg.prob_value
      return p !== null ? formatProbDisplay(p, probFormat, probDecimals, false) : '?'
    }
    return stripMath(nodeCfg.edge_label)
      .replace(/\\[dt]?frac\{(\d+)\}\{(\d+)\}/g, '$1/$2') || '?'
  }

  const getEdgeLabelLatex = (pid: string): string => {
    const nodeCfg = config.nodes[pid]
    if (!nodeCfg) return '?'
    if (config.use_numeric_probs) {
      const p = nodeCfg.prob_value
      return p !== null ? probToLatex(p, probFormat, probDecimals) : '?'
    }
    return stripMath(nodeCfg.edge_label) || '?'
  }

  const totalProb = isHitCount
    ? hitRows.reduce((sum, r) => sum + r.pVal, 0)
    : allPaths.reduce((sum, path) => {
        const p = calcPathProb(config, path)
        return p !== null ? sum + p : sum
      }, 0)
  const totalRounded = Math.round(totalProb * 1e6) / 1e6
  const totalOk = Math.abs(totalRounded - 1) < 0.001

  const generateLatex = (): string => {
    if (isHitCount) {
      const rows = hitRows.map(r => {
        const pStr = probToLatex(r.pVal, probFormat, probDecimals)
        const result = r.resultRaw ? escapeLatexText(r.resultRaw) : '{---}'
        return `  $X=${r.k}$ & ${r.count} & $${pStr}$ & ${result} \\\\`
      }).join('\n')
      const sigmaStr = probToLatex(totalRounded, probFormat, probDecimals)
      return [
        '\\begin{tabular}{rrlc}',
        '  \\hline',
        '  Treffer & Pfade $\\binom{n}{k}$ & $P(X=k)$ & Ergebnis \\\\',
        '  \\hline',
        rows,
        '  \\hline',
        `  & & $\\Sigma = ${sigmaStr}$ & \\\\`,
        '  \\hline',
        '\\end{tabular}',
      ].join('\n')
    }

    const rows = allPaths.map((path, i) => {
      const pathStr = path.map(id => sanitizeLatexMathCell(stripMath(getNodeLabel(id)))).join(' \\rightarrow ')
      const edgeStr = path.slice(1).map(id => sanitizeLatexMathCell(getEdgeLabelLatex(id))).join(' \\cdot ')
      const pVal = calcPathProb(config, path)
      const pStr = pVal !== null ? probToLatex(pVal, probFormat, probDecimals) : '?'
      const leafId = path[path.length - 1]
      const resRaw = stripMath(config.results[leafId] || '')
      const result = resRaw ? escapeLatexText(resRaw) : '{---}'
      return `  ${i + 1} & $${pathStr}$ & $${edgeStr}$ & $${pStr}$ & ${result} \\\\`
    }).join('\n')

    const sigmaStr = probToLatex(totalRounded, probFormat, probDecimals)

    return [
      '\\begin{tabular}{rlllc}',
      '  \\hline',
      '  \\# & Pfad & Kanten-Wskt. & $P(\\text{Pfad})$ & Ergebnis \\\\',
      '  \\hline',
      rows,
      '  \\hline',
      `  & & & $\\Sigma = ${sigmaStr}$ & \\\\`,
      '  \\hline',
      '\\end{tabular}',
    ].join('\n')
  }

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generateLatex())
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-section-label">Pfadwahrscheinlichkeits-Tabelle</h3>
          <p className="text-xs text-muted mt-0.5">
            {isHitCount ? `${hitRows.length} Trefferwerte` : `${allPaths.length} Pfade`} · Σ ={' '}
            <span className={totalOk ? 'text-green-400 font-medium' : 'text-warning font-medium'}>
              {formatProbDisplay(totalRounded, probFormat, probDecimals, false)}
            </span>
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleCopy}
          className="flex items-center gap-1.5 shrink-0"
        >
          {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
          {copied ? 'Kopiert!' : 'LaTeX kopieren'}
        </Button>
      </div>

      {isHitCount ? (
        <div className="rounded-xl border border-line overflow-hidden bg-raised/20">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-raised/60 border-b border-line text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Treffer</th>
                  <th className="px-3 py-2 text-right font-medium">Pfade</th>
                  <th className="px-3 py-2 text-right font-medium font-mono">P(X = k)</th>
                  <th className="px-3 py-2 font-medium">Ergebnis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/50">
                {hitRows.map(r => (
                  <tr key={r.k} className="hover:bg-raised/40 transition-colors">
                    <td className="px-3 py-2 font-medium text-ink">X = {r.k}</td>
                    <td className="px-3 py-2 text-right font-mono text-muted">{r.count}</td>
                    <td className="px-3 py-2 text-right font-mono text-primary font-semibold">
                      {formatProbDisplay(r.pVal, probFormat, probDecimals, false)}
                    </td>
                    <td className="px-3 py-2 text-muted">{r.resultRaw || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : allPaths.length === 0 ? (
        <div className="py-10 flex flex-col items-center justify-center text-muted bg-raised/10 rounded-xl border border-dashed border-line">
          <Table size={22} className="mb-2 opacity-30" />
          <p className="text-sm">Keine Pfade vorhanden.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-raised/20">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-raised/60 border-b border-line text-muted">
                <th className="px-3 py-2 text-left font-medium w-8">#</th>
                <th className="px-3 py-2 text-left font-medium">Pfad</th>
                <th className="px-3 py-2 text-left font-medium">Kanten-P</th>
                <th className="px-3 py-2 text-left font-medium font-mono">P(Pfad)</th>
                <th className="px-3 py-2 text-left font-medium">Ergebnis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/50">
              {allPaths.map((path, i) => {
                const leafId = path[path.length - 1]
                const pVal = calcPathProb(config, path)
                const pathStr = path.map(getNodeLabel).join(' → ')
                const edgeStr = path.slice(1).map(getEdgeLabelDisplay).join(' · ')
                const result = stripMath(config.results[leafId] || '')

                return (
                  <tr
                    key={leafId}
                    className={`hover:bg-raised/40 transition-colors ${config.highlights[leafId]?.enabled ? 'bg-primary/5' : ''}`}
                  >
                    <td className="px-3 py-2 text-ghost font-mono">{i + 1}</td>
                    <td className="px-3 py-2 text-ink font-medium">{pathStr}</td>
                    <td className="px-3 py-2 text-muted font-mono">{edgeStr}</td>
                    <td className="px-3 py-2 text-primary font-mono font-semibold">
                      {pVal !== null ? formatProbDisplay(pVal, probFormat, probDecimals, false) : '?'}
                    </td>
                    <td className="px-3 py-2 text-muted">{result || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-raised/40 border-t border-line">
                <td colSpan={3} className="px-3 py-2 text-right text-muted text-xs font-medium">
                  Summe aller Pfade
                </td>
                <td className={`px-3 py-2 font-mono font-semibold ${totalOk ? 'text-green-400' : 'text-warning'}`}>
                  {formatProbDisplay(totalRounded, probFormat, probDecimals, false)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <Collapsible title="LaTeX-Code" defaultOpen={false}>
        <pre className="mt-2 bg-canvas/60 border border-line rounded-lg p-3 text-xs font-mono text-muted overflow-x-auto">
          {generateLatex()}
        </pre>
      </Collapsible>
    </div>
  )
}
