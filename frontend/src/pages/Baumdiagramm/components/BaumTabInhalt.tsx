// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { GitGraph, Layers, Star, Info, RotateCcw, CopyPlus, Table, Eye, EyeOff } from 'lucide-react'
import { Input, Label, NumberInput, Collapsible } from '../../../components/ui'
import type { BaumConfigUpdater, BaumHighlightUpdater, BaumNodeConfig, BaumNodeUpdater, Config, ProbFormat } from '../typesBaum'
import { DEFAULT_CONFIG } from '../constantsBaum'
import { getNumChildren, parseLatexProb, getAllPaths, calcPathProb, formatProbDisplay } from '../utilsBaum'
import { SecHead, Chk, SelectField } from './BaumControls'
import { BaumPfadTabelle } from './BaumPfadTabelle'

interface BaumTabInhaltProps {
  config: Config;
  updateConfig: BaumConfigUpdater;
  updateNode: BaumNodeUpdater;
  updateLevelLabelText: (level: number, text: string) => void;
  updateResult: (leafId: string, text: string) => void;
  updateHighlight: BaumHighlightUpdater;
  fillAllNodesWithBranchIndex: (branchK: number, field: keyof BaumNodeConfig, value: unknown) => void;
  fillAllLeafResultsAtBranch: (branchK: number, value: string) => void;
  setAllNodeLabelsHidden: (labelHidden: boolean) => void;
  setAllProbabilityLabelsHidden: (edgeLabelHidden: boolean) => void;
  showIndivStyles: boolean;
  setShowIndivStyles: (v: boolean) => void;
  autoComplement: boolean;
  setAutoComplement: (v: boolean) => void;
}

export const BaumTabInhalt = ({
  config,
  updateConfig,
  updateNode,
  updateLevelLabelText,
  updateResult,
  updateHighlight,
  fillAllNodesWithBranchIndex,
  fillAllLeafResultsAtBranch,
  setAllNodeLabelsHidden,
  setAllProbabilityLabelsHidden,
  showIndivStyles,
  setShowIndivStyles,
  autoComplement,
  setAutoComplement
}: BaumTabInhaltProps) => {
  const [inhaltTab, setInhaltTab] = useState('knoten')
  const [resultSearch, setResultSearch] = useState('')

  const renderNodeInputs = () => {
    let currentLevelNodes = ['root']
    const result = []

    for (let l = 1; l <= config.max_depth; l++) {
      const nextLevelNodes: string[] = []
      const levelInputs = []

      for (const parentId of currentLevelNodes) {
        const numKids = getNumChildren(config, parentId, l - 1)
        if (numKids === 0) continue

        const parentLabel = parentId === 'root' ? config.root_node.label : (config.nodes[parentId]?.label || parentId)

        // Calculate sum of probabilities
        let sum = 0
        for (let k = 0; k < numKids; k++) {
          const childId = parentId === 'root' ? `${k}` : `${parentId}_${k}`
          const nodeCfg = config.nodes[childId]
          let val = 1 / numKids
          if (nodeCfg) {
            const p = config.use_numeric_probs ? nodeCfg.prob_value : parseLatexProb(nodeCfg.edge_label)
            if (p !== null) val = p
          }
          sum += val
        }
        const sumError = Math.abs(sum - 1.0) > 0.001

        levelInputs.push(
          <div key={parentId} className="rounded-xl border border-line bg-raised/20 overflow-hidden">
            {/* Compact parent header */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 bg-raised/40 border-b border-line/60">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/60 shrink-0" />
                <p className="text-xs font-semibold text-ink truncate">
                  Von <span className="text-primary">„{parentLabel}“</span>
                </p>
                <span className="text-xs text-muted shrink-0">({numKids} Äste)</span>
              </div>
              {sumError && (
                <span
                  className="flex items-center gap-1 text-xs bg-warning/10 text-warning px-2 py-0.5 rounded border border-warning/20 shrink-0"
                  title={`Summe: ${sum.toFixed(4)}`}
                >
                  <Info size={11} /> Σ = {sum.toFixed(2)}
                </span>
              )}
            </div>

            {/* Compact branch rows */}
            <div className="divide-y divide-line/50">
              {Array.from({ length: numKids }).map((_, k) => {
                const childId = parentId === 'root' ? `${k}` : `${parentId}_${k}`
                nextLevelNodes.push(childId)

                const nodeCfg = config.nodes[childId] || { label: '', labelHidden: false, edge_label: '', edgeLabelHidden: false, prob_value: null, node_style: null, edge_style: null, num_children: 2 }
                const defaultLbl = numKids === 2 ? ['K', 'Z'][k % 2] : `A${k + 1}`
                const labelHidden = nodeCfg.labelHidden ?? false
                const labelToggleText = labelHidden ? 'Beschriftung anzeigen' : 'Beschriftung ausblenden'
                const edgeLabelHidden = nodeCfg.edgeLabelHidden ?? false
                const edgeLabelToggleText = edgeLabelHidden ? 'Wahrscheinlichkeit anzeigen' : 'Wahrscheinlichkeit ausblenden'

                return (
                  <div key={childId} className="px-3 py-2 space-y-2 hover:bg-raised/30 transition-colors">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Branch identifier */}
                      <div className="w-14 shrink-0 flex flex-col leading-tight">
                        <span className="text-xs font-medium text-muted">Ast {k + 1}</span>
                        {config.mode === 'Flexibel (Individuell)' && l < config.max_depth && (
                          <span className="text-[10px] text-ghost font-mono truncate" title={`ID: ${childId}`}>
                            {childId}
                          </span>
                        )}
                      </div>

                      {/* Node text + toggles */}
                      <div className="flex-1 min-w-[140px] flex items-center gap-1">
                        <Input
                          value={nodeCfg.label}
                          onChange={e => updateNode(childId, 'label', e.target.value)}
                          placeholder={`Text (${defaultLbl})`}
                          aria-label={`Knoten-Text Ebene ${l} Ast ${k + 1}`}
                          className="bg-panel/60 border-line/60 h-8 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => updateNode(childId, 'labelHidden', !labelHidden)}
                          aria-label={labelToggleText}
                          title={labelToggleText}
                          className={`shrink-0 h-8 w-7 flex items-center justify-center rounded-md transition-all border ${labelHidden ? 'text-primary bg-primary/10 border-primary/25' : 'text-ghost border-transparent hover:text-primary hover:bg-primary/10 hover:border-primary/20'}`}
                        >
                          {labelHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => fillAllNodesWithBranchIndex(k, 'label', nodeCfg.label)}
                          title={`Text auf alle Ast ${k + 1} in allen Ebenen übertragen`}
                          className="shrink-0 h-8 w-7 flex items-center justify-center text-ghost hover:text-primary hover:bg-primary/10 rounded-md transition-all border border-transparent hover:border-primary/20"
                        >
                          <CopyPlus size={13} />
                        </button>
                      </div>

                      {/* Probability + toggles */}
                      <div className="flex-1 min-w-[140px] flex items-center gap-1">
                        {config.use_numeric_probs ? (
                          <NumberInput
                            step="0.01"
                            min="0"
                            max="1"
                            value={nodeCfg.prob_value ?? (1 / numKids).toFixed(4)}
                            onChange={e => {
                              const parsed = parseFloat(e.target.value)
                              updateNode(childId, 'prob_value', Number.isNaN(parsed) ? 0 : parsed)
                            }}
                            aria-label={`Wahrscheinlichkeit Ebene ${l} Ast ${k + 1}`}
                            className="bg-panel/60 border-line/60 h-8 text-xs"
                          />
                        ) : (
                          <Input
                            value={nodeCfg.edge_label}
                            onChange={e => updateNode(childId, 'edge_label', e.target.value)}
                            placeholder={`P (z. B. 1/${numKids})`}
                            aria-label={`Wahrscheinlichkeit Ebene ${l} Ast ${k + 1}`}
                            className="bg-panel/60 border-line/60 h-8 text-xs"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => updateNode(childId, 'edgeLabelHidden', !edgeLabelHidden)}
                          aria-label={edgeLabelToggleText}
                          title={edgeLabelToggleText}
                          className={`shrink-0 h-8 w-7 flex items-center justify-center rounded-md transition-all border ${edgeLabelHidden ? 'text-primary bg-primary/10 border-primary/25' : 'text-ghost border-transparent hover:text-primary hover:bg-primary/10 hover:border-primary/20'}`}
                        >
                          {edgeLabelHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => fillAllNodesWithBranchIndex(k, config.use_numeric_probs ? 'prob_value' : 'edge_label', config.use_numeric_probs ? nodeCfg.prob_value : nodeCfg.edge_label)}
                          title={`P auf alle Ast ${k + 1} in allen Ebenen übertragen`}
                          className="shrink-0 h-8 w-7 flex items-center justify-center text-ghost hover:text-primary hover:bg-primary/10 rounded-md transition-all border border-transparent hover:border-primary/20"
                        >
                          <CopyPlus size={13} />
                        </button>
                      </div>

                      {/* Flexible mode child count inline */}
                      {config.mode === 'Flexibel (Individuell)' && l < config.max_depth && (
                        <div className="flex items-center gap-1.5 shrink-0 pl-1 border-l border-line/50">
                          <span className="text-xs text-muted whitespace-nowrap">Äste:</span>
                          <div className="w-16">
                            <NumberInput
                              min={0}
                              max={10}
                              value={nodeCfg.num_children}
                              onChange={e => {
                                const parsed = parseInt(e.target.value, 10)
                                updateNode(childId, 'num_children', Number.isNaN(parsed) ? 0 : parsed)
                              }}
                              aria-label={`Äste unter Knoten ${childId}`}
                              className="bg-panel/60 border-line/60 h-8 text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {showIndivStyles && (
                      <div className="pl-16 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted shrink-0 w-10">Node</span>
                          <Input
                            value={nodeCfg.node_style || ''}
                            onChange={e => updateNode(childId, 'node_style', e.target.value)}
                            placeholder="fill=red!20"
                            className="text-xs font-mono h-7 px-2 bg-panel/60"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted shrink-0 w-10">Edge</span>
                          <Input
                            value={nodeCfg.edge_style || ''}
                            onChange={e => updateNode(childId, 'edge_style', e.target.value)}
                            placeholder="text=blue"
                            className="text-xs font-mono h-7 px-2 bg-panel/60"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      }

      if (levelInputs.length > 0) {
        result.push(
          <Collapsible
            key={`level-${l}`}
            title={`Ebene ${l}`}
            defaultOpen={l <= 2}
          >
            <div className="pt-2 space-y-3">
              {levelInputs}
            </div>
          </Collapsible>
        )
      }
      currentLevelNodes = nextLevelNodes
    }
    return result
  }

  const allPaths = config.mode === 'Anzahl Treffer' ? [] : getAllPaths(config, 'root', 0)
  const filteredPaths = allPaths.filter(path => {
    if (!resultSearch) return true
    const pathStr = path.map(pid => pid === 'root' ? config.root_node.label : (config.nodes[pid]?.label || pid)).join(' ')
    const leafId = path[path.length - 1]
    const resText = config.results[leafId] || ''
    return pathStr.toLowerCase().includes(resultSearch.toLowerCase()) || resText.toLowerCase().includes(resultSearch.toLowerCase())
  })

  const showProbFormatControls = config.use_numeric_probs || config.show_path_prob_in_result || config.show_path_prob_display

  return (
    <div className="space-y-4 flex flex-col h-full">
      {/* Sub-Navigation for Inhalt */}
      <div className="flex p-1 bg-raised rounded-xl border border-line shrink-0">
        {[
          { id: 'knoten', label: 'Knoten & Äste', icon: <GitGraph size={14} /> },
          { id: 'ergebnisse', label: 'Ergebnis-Labels', icon: <Star size={14} /> },
          { id: 'stufen', label: 'Stufen-Labels', icon: <Layers size={14} /> },
          { id: 'tabelle', label: 'Pfad-Tabelle', icon: <Table size={14} /> },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setInhaltTab(t.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${inhaltTab === t.id ? 'bg-panel text-primary shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink hover:bg-overlay/50'}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto pr-2 -mr-2 space-y-4">
        {inhaltTab === 'knoten' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Clean Toolbar */}
            <div className="rounded-xl border border-line bg-raised/20 px-3 py-2.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Chk checked={autoComplement} onChange={setAutoComplement} label="Auto-1−p" help="Bei 2 Ästen: füllt den Komplementwert (1−p) im Geschwisterast automatisch aus" />
                  <Chk checked={showIndivStyles} onChange={setShowIndivStyles} label="Indiv. Styles" />
                  <Chk checked={config.use_numeric_probs} onChange={v => updateConfig('use_numeric_probs', v)} label="Numerisch" />
                </div>

                {/* Compact visibility controls */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-line bg-panel/60 px-1.5 py-0.5" title="Alle Knoten-Beschriftungen">
                    <span className="text-xs text-muted px-1">Nodes</span>
                    <button
                      type="button"
                      onClick={() => setAllNodeLabelsHidden(false)}
                      aria-label="Alle Nodes anzeigen"
                      title="Alle Nodes anzeigen"
                      className="p-1 rounded text-muted hover:text-ink hover:bg-overlay transition-colors"
                    >
                      <Eye size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllNodeLabelsHidden(true)}
                      aria-label="Alle Nodes ausblenden"
                      title="Alle Nodes ausblenden"
                      className="p-1 rounded text-muted hover:text-ink hover:bg-overlay transition-colors"
                    >
                      <EyeOff size={13} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-line bg-panel/60 px-1.5 py-0.5" title="Alle Wahrscheinlichkeiten">
                    <span className="text-xs text-muted px-1">P</span>
                    <button
                      type="button"
                      onClick={() => setAllProbabilityLabelsHidden(false)}
                      aria-label="Alle Wahrscheinlichkeiten anzeigen"
                      title="Alle Wahrscheinlichkeiten anzeigen"
                      className="p-1 rounded text-muted hover:text-ink hover:bg-overlay transition-colors"
                    >
                      <Eye size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllProbabilityLabelsHidden(true)}
                      aria-label="Alle Wahrscheinlichkeiten ausblenden"
                      title="Alle Wahrscheinlichkeiten ausblenden"
                      className="p-1 rounded text-muted hover:text-ink hover:bg-overlay transition-colors"
                    >
                      <EyeOff size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {showProbFormatControls && (
                <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-line/50">
                  <div className="w-44">
                    <SelectField<ProbFormat>
                      label="Zahlenformat"
                      value={config.prob_format ?? 'fraction'}
                      onChange={v => updateConfig('prob_format', v)}
                      options={[
                        { value: 'fraction', label: 'Bruch (a/b)' },
                        { value: 'decimal', label: 'Dezimal (0,25)' },
                        { value: 'percent', label: 'Prozent (%)' },
                      ]}
                    />
                  </div>
                  {(config.prob_format ?? 'fraction') !== 'fraction' && (
                    <div className="w-28">
                      <Label>Dezimalstellen</Label>
                      <NumberInput
                        min={0}
                        max={6}
                        step={1}
                        value={config.prob_decimals ?? 2}
                        onChange={e => {
                          const parsed = parseInt(e.target.value, 10)
                          const clamped = Number.isNaN(parsed) ? 2 : Math.max(0, Math.min(6, Math.trunc(parsed)))
                          updateConfig('prob_decimals', clamped)
                        }}
                        className="h-[38px] bg-panel/60 border-line"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Root Node Row */}
            <div className="rounded-xl border border-line bg-raised/20 px-3 py-2.5 flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-muted uppercase tracking-wide shrink-0 w-16">
                Wurzel
              </span>
              <div className="flex-1 min-w-[160px] flex items-center gap-1">
                <Input
                  value={config.root_node.label}
                  onChange={e => updateConfig('root_node', { ...config.root_node, label: e.target.value })}
                  placeholder="Start-Knoten Text"
                  aria-label="Start-Knoten Text"
                  className="h-8 text-xs bg-panel/60"
                />
                <button
                  type="button"
                  onClick={() => updateConfig('root_node', { ...config.root_node, labelHidden: !(config.root_node.labelHidden ?? false) })}
                  aria-label={(config.root_node.labelHidden ?? false) ? 'Beschriftung anzeigen' : 'Beschriftung ausblenden'}
                  title={(config.root_node.labelHidden ?? false) ? 'Beschriftung anzeigen' : 'Beschriftung ausblenden'}
                  className={`shrink-0 h-8 w-8 flex items-center justify-center rounded-md transition-all border ${(config.root_node.labelHidden ?? false) ? 'text-primary bg-primary/10 border-primary/25' : 'text-ghost border-transparent hover:text-primary hover:bg-primary/10 hover:border-primary/20'}`}
                >
                  {(config.root_node.labelHidden ?? false) ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
              {config.mode === 'Flexibel (Individuell)' && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs text-muted whitespace-nowrap">Äste:</span>
                  <div className="w-16">
                    <NumberInput
                      min={1}
                      max={10}
                      value={config.root_node.num_children}
                      onChange={e => {
                        const parsed = parseInt(e.target.value, 10)
                        updateConfig('root_node', { ...config.root_node, num_children: Number.isNaN(parsed) ? 1 : parsed })
                      }}
                      aria-label="Äste ab Wurzel"
                      className="h-8 text-xs bg-panel/60"
                    />
                  </div>
                </div>
              )}
            </div>

            {config.mode === 'Anzahl Treffer' ? (
              <div className="bg-raised/20 rounded-xl p-4 border border-line space-y-4">
                <SecHead>Anzahl Treffer (Binomialgitter)</SecHead>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Trefferwahrscheinlichkeit (p)</Label>
                    <NumberInput
                      min={0}
                      max={1}
                      step="0.05"
                      value={config.hit_prob ?? 0.5}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value)
                        updateConfig('hit_prob', Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.5)
                      }}
                      className="h-9"
                    />
                  </div>
                  <div className="flex flex-col gap-2 justify-end pb-1">
                    <Chk
                      checked={config.hide_hit_node_labels ?? false}
                      onChange={v => updateConfig('hide_hit_node_labels', v)}
                      label="Trefferzahlen in Knoten ausblenden"
                    />
                    <Chk
                      checked={config.hit_on_right ?? false}
                      onChange={v => updateConfig('hit_on_right', v)}
                      label="Spiegeln (Treffer rechts, 0 → n)"
                    />
                  </div>
                </div>
                {!config.use_numeric_probs && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-line/50">
                    <div>
                      <Label>Kanten-Label Treffer (optional)</Label>
                      <Input
                        value={config.hit_edge_label ?? ''}
                        onChange={e => updateConfig('hit_edge_label', e.target.value)}
                        placeholder="Standard aus p (z. B. $p$)"
                        className="h-9 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <Label>Kanten-Label Niete (optional)</Label>
                      <Input
                        value={config.miss_edge_label ?? ''}
                        onChange={e => updateConfig('miss_edge_label', e.target.value)}
                        placeholder="Standard aus 1-p (z. B. $1-p$)"
                        className="h-9 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {renderNodeInputs()}
              </div>
            )}
          </div>
        )}

        {inhaltTab === 'stufen' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center justify-between bg-raised/20 p-4 rounded-xl border border-line gap-4">
              <div>
                <SecHead>Stufen-Beschriftungen</SecHead>
                <p className="text-xs text-muted -mt-2">Beschrifte die Ebenen oberhalb oder unterhalb des Baumes.</p>
              </div>
              <Chk checked={config.level_labels.enabled} onChange={v => updateConfig('level_labels', { ...config.level_labels, enabled: v })} label="Aktivieren" />
            </div>

            {config.level_labels.enabled && (
              <div className="space-y-4 bg-raised/20 rounded-xl p-4 border border-line">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label>Abstand (cm)</Label>
                    <NumberInput
                      step="0.5"
                      value={config.level_labels.offset}
                      onChange={e => {
                        const parsed = parseFloat(e.target.value)
                        updateConfig('level_labels', { ...config.level_labels, offset: Number.isNaN(parsed) ? 0 : parsed })
                      }}
                      className="h-9"
                    />
                  </div>
                  <div>
                    <Label>TikZ Stil</Label>
                    <Input value={config.level_labels.style} onChange={e => updateConfig('level_labels', { ...config.level_labels, style: e.target.value })} className="h-9 font-mono text-xs" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-line/50">
                  <div>
                    <Label>Start (Ebene 0)</Label>
                    <Input value={config.level_labels.texts[0] || ''} onChange={e => updateLevelLabelText(0, e.target.value)} className="h-9" />
                  </div>
                  {Array.from({ length: config.max_depth }).map((_, i) => (
                    <div key={i + 1}>
                      <Label>Ebene {i + 1}</Label>
                      <Input value={config.level_labels.texts[i + 1] || ''} onChange={e => updateLevelLabelText(i + 1, e.target.value)} className="h-9" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {inhaltTab === 'ergebnisse' && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="bg-raised/20 p-4 rounded-xl border border-line space-y-3">
              <SecHead>Ergebnisse & Pfade</SecHead>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>TikZ Stil (Global)</Label>
                  <Input value={config.style_results ?? DEFAULT_CONFIG.style_results} onChange={e => updateConfig('style_results', e.target.value)} className="h-9 font-mono text-xs" />
                </div>
                <div>
                  <Label>Abstand (cm)</Label>
                  <NumberInput
                    step="0.1"
                    value={config.style_result_dist}
                    onChange={e => {
                      const parsed = parseFloat(e.target.value)
                      updateConfig('style_result_dist', Number.isNaN(parsed) ? 0 : parsed)
                    }}
                    className="h-9"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <Chk checked={config.show_path_prob_display} onChange={v => updateConfig('show_path_prob_display', v)} label="Wahrsch. anzeigen" />
                <Chk checked={config.show_path_prob_in_result} onChange={v => updateConfig('show_path_prob_in_result', v)} label="Im Text anzeigen" />
              </div>
            </div>

            {config.mode === 'Anzahl Treffer' ? (
              <div className="space-y-2">
                {Array.from({ length: config.max_depth + 1 }, (_, i) =>
                  config.hit_on_right ? i : config.max_depth - i
                ).map(k => {
                  const key = String(k)
                  const binom = (n: number, r: number): number => {
                    let res = 1
                    for (let j = 1; j <= r; j++) res = (res * (n - r + j)) / j
                    return res
                  }
                  const p = config.hit_prob ?? 0.5
                  const pVal = binom(config.max_depth, k) * Math.pow(p, k) * Math.pow(1 - p, config.max_depth - k)
                  return (
                    <div key={key} className="border border-line rounded-xl px-3 py-2 flex flex-wrap gap-3 items-center bg-raised/20">
                      <div className="flex-1 min-w-0 flex items-center gap-3">
                        <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                          X = {k}
                        </span>
                        {config.show_path_prob_display && (
                          <span className="text-xs font-mono text-ink">
                            P(X={k}) = {formatProbDisplay(pVal, config.prob_format ?? 'fraction', config.prob_decimals ?? 2, false)}
                          </span>
                        )}
                      </div>
                      <div className="w-full sm:w-56">
                        <Input
                          value={config.results[key] || ''}
                          onChange={e => updateResult(key, e.target.value)}
                          placeholder="Zusatztext (optional)..."
                          className="h-8 text-xs bg-panel/60"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <>
                {/* Path Search */}
                <div className="relative">
                  <Input
                    value={resultSearch}
                    onChange={e => setResultSearch(e.target.value)}
                    placeholder="Nach Pfad oder Ergebnis suchen..."
                    className="pl-9 bg-raised/20 border-line/60 focus:bg-raised/40 transition-all rounded-xl h-9 text-xs"
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                    <GitGraph size={14} />
                  </div>
                  {resultSearch && (
                    <button onClick={() => setResultSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                      <RotateCcw size={14} />
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {filteredPaths.length > 0 ? filteredPaths.map((path) => {
                    const leafId = path[path.length - 1]
                    const pathStr = path.map((pid, i) => {
                      if (pid === 'root') return config.root_node.label
                      return config.nodes[pid]?.label || (i === 0 ? '' : `Ast ${parseInt(pid.split('_').pop()!) + 1}`)
                    }).join(' → ')

                    const hl = config.highlights[leafId] || { enabled: false, style: null }
                    const effectiveHighlightStyle = hl.style ?? config.style.highlight_style_default ?? DEFAULT_CONFIG.style.highlight_style_default
                    const pVal = calcPathProb(config, path)

                    return (
                      <div
                        key={leafId}
                        className={`border rounded-xl px-3 py-2 space-y-2 transition-all ${hl.enabled ? 'bg-primary/10 border-primary/40 ring-1 ring-primary/15' : 'bg-raised/20 border-line hover:border-rim'}`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex-1 min-w-[140px]">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] uppercase font-bold text-muted bg-panel px-1.5 py-0.5 rounded border border-line shrink-0">
                                Pfad {allPaths.indexOf(path) + 1}
                              </span>
                              {config.show_path_prob_display && pVal !== null && (
                                <span className="text-xs font-mono text-primary font-semibold truncate">
                                  P = {formatProbDisplay(pVal, config.prob_format ?? 'fraction', config.prob_decimals ?? 2, false)}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-ink truncate font-medium mt-0.5" title={pathStr}>{pathStr}</p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 w-full sm:w-auto">
                            <Input
                              value={config.results[leafId] || ''}
                              onChange={e => updateResult(leafId, e.target.value)}
                              placeholder="Ergebnis..."
                              className="h-8 text-xs bg-panel/60 sm:w-44"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const parts = leafId.split('_')
                                const k = parseInt(parts[parts.length - 1])
                                fillAllLeafResultsAtBranch(k, config.results[leafId] || '')
                              }}
                              title={`Ergebnis auf alle Ast-${parseInt(leafId.split('_').pop()!) + 1}-Pfade übertragen`}
                              className="shrink-0 h-8 w-8 flex items-center justify-center text-ghost hover:text-primary hover:bg-primary/10 rounded-md transition-all border border-transparent hover:border-primary/20"
                            >
                              <CopyPlus size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateHighlight(leafId, 'enabled', !hl.enabled)}
                              className={`shrink-0 h-8 w-8 flex items-center justify-center rounded-md transition-all border ${hl.enabled ? 'bg-primary/20 text-primary border-primary/30' : 'bg-panel/60 text-ghost border-line hover:border-rim'}`}
                              title="Hervorheben"
                              aria-label="Hervorheben"
                            >
                              <Star size={14} fill={hl.enabled ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                        </div>

                        {hl.enabled && (
                          <div className="flex items-center gap-2 pt-2 border-t border-primary/20">
                            <span className="text-xs text-muted shrink-0">Highlight-Stil</span>
                            <Input
                              className="flex-1 text-xs h-8 font-mono bg-panel/70"
                              value={effectiveHighlightStyle}
                              onChange={e => updateHighlight(leafId, 'style', e.target.value)}
                              title="Aktuell verwendeter Highlight-Stil"
                            />
                          </div>
                        )}
                      </div>
                    )
                  }) : (
                    <div className="py-10 flex flex-col items-center justify-center text-muted bg-raised/10 rounded-xl border border-dashed border-line">
                      <Info size={22} className="mb-2 opacity-30" />
                      <p className="text-sm">Keine Pfade gefunden.</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {inhaltTab === 'tabelle' && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <BaumPfadTabelle config={config} />
          </div>
        )}
      </div>
    </div>
  )
}
