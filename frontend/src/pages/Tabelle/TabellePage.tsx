// SPDX-License-Identifier: AGPL-3.0-or-later

import { useCallback, useState } from 'react'
import { Columns3, Folders, Palette, Table2 } from 'lucide-react'
import {
  compileLatex,
  computeTabelleValues,
  extractApiErrorMessage,
  generateTabelle,
  type CompileResponse,
} from '../../api/client'
import { PresetManager } from '../../components/PresetManager'
import { TabContent, Tabs } from '../../components/Tabs'
import useGeneratorHistory from '../../hooks/useGeneratorHistory'
import { s } from '../../styles/tokens'
import { DEFAULT_CONFIG, normalizeTabelleConfig } from './constantsTabelle'
import type {
  ColumnConfig,
  ComputedTableData,
  OutputMode,
  TabelleConfig,
  TabelleMode,
  TableStyleConfig,
} from './typesTabelle'
import { TabelleHeader } from './components/TabelleHeader'
import { TabellePreview } from './components/TabellePreview'
import { TabelleTabDaten } from './components/TabelleTabDaten'
import { TabelleTabSpalten } from './components/TabelleTabSpalten'
import { TabelleTabStil } from './components/TabelleTabStil'

const TabellePage = () => {
  const [config, setConfig, history] = useGeneratorHistory<TabelleConfig>(
    'ks-tabelle',
    DEFAULT_CONFIG,
    { normalize: normalizeTabelleConfig }
  )
  const [activeTab, setActiveTab] = useState('daten')
  const [previewDpi, setPreviewDpi] = useState(600)
  const [latexCode, setLatexCode] = useState<string | null>(null)
  const [snippetCode, setSnippetCode] = useState<string | null>(null)
  const [requiredPackages, setRequiredPackages] = useState<string[]>([])
  const [computedTable, setComputedTable] = useState<ComputedTableData | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [compileData, setCompileData] = useState<CompileResponse | null>(null)
  const [isCompiling, setIsCompiling] = useState(false)
  const [isTransferring, setIsTransferring] = useState(false)

  const runCompile = useCallback(
    async (cfgToCompile: TabelleConfig) => {
      setIsCompiling(true)
      setCompileData(null)
      try {
        const res = await generateTabelle(cfgToCompile)
        setLatexCode(res.latex)
        setSnippetCode(res.snippet)
        setRequiredPackages(res.required_packages ?? [])
        setComputedTable(res.computed_table ?? null)
        setWarnings(res.warnings ?? [])
        const compiled = await compileLatex(res.latex, previewDpi)
        setCompileData(compiled)
      } catch (err: unknown) {
        console.error('Tabelle generation failed:', err)
        setCompileData({
          ok: false,
          log: extractApiErrorMessage(err, 'Generierung fehlgeschlagen'),
        })
      } finally {
        setIsCompiling(false)
      }
    },
    [previewDpi]
  )

  const handleTransferToFree = async () => {
    setIsTransferring(true)
    try {
      const computed = await computeTabelleValues(config.value_table)
      const nextConfig: TabelleConfig = {
        ...config,
        mode: 'free',
        free_table: {
          rows: computed.rows,
          columns: computed.columns,
          header_row: computed.header_row,
          header_col: computed.header_col,
          gap_cells: [...config.value_table.gap_cells],
        },
      }
      setConfig(nextConfig)
      setComputedTable(computed)
      setWarnings(computed.warnings ?? [])
    } catch (err: unknown) {
      setWarnings([extractApiErrorMessage(err, 'Übernahme fehlgeschlagen')])
    } finally {
      setIsTransferring(false)
    }
  }

  const handleChangeMode = (mode: TabelleMode) => {
    if (mode === config.mode) return
    setConfig({ ...config, mode })
  }

  const handleChangeOutputMode = (output_mode: OutputMode) => {
    if (output_mode === config.output_mode) return
    setConfig({ ...config, output_mode })
  }

  const handleChangeStyle = (patch: Partial<TableStyleConfig>) =>
    setConfig(prev => ({ ...prev, style: { ...prev.style, ...patch } }))

  const handleChangeColumns = (columns: ColumnConfig[]) =>
    setConfig(prev => ({ ...prev, free_table: { ...prev.free_table, columns } }))

  const tabs = [
    { id: 'daten', label: 'Daten', icon: <Table2 size={16} /> },
    { id: 'spalten', label: 'Spalten', icon: <Columns3 size={16} /> },
    { id: 'stil', label: 'Stil', icon: <Palette size={16} /> },
    { id: 'presets', label: 'Presets', icon: <Folders size={16} /> },
  ]

  return (
    <div className="flex flex-col gap-5 h-full overflow-hidden">
      <TabelleHeader
        mode={config.mode}
        outputMode={config.output_mode}
        onChangeMode={handleChangeMode}
        onChangeOutputMode={handleChangeOutputMode}
        onCompile={() => void runCompile(config)}
        onReset={() => history.commitImmediate(DEFAULT_CONFIG)}
        history={history}
        isCompiling={isCompiling}
        latexCode={latexCode}
      />

      <div className="flex-1 flex gap-6 overflow-hidden pb-4">
        <div className={s.editorPanel}>
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab}>
            <TabContent id="daten" activeTab={activeTab}>
              <TabelleTabDaten
                config={config}
                computedTable={computedTable}
                isTransferring={isTransferring}
                onChangeFreeTable={free_table => setConfig(prev => ({ ...prev, free_table }))}
                onChangeValueTable={value_table => setConfig(prev => ({ ...prev, value_table }))}
                onTransferToFree={() => void handleTransferToFree()}
              />
            </TabContent>

            <TabContent id="spalten" activeTab={activeTab}>
              <TabelleTabSpalten config={config} onChangeColumns={handleChangeColumns} />
            </TabContent>

            <TabContent id="stil" activeTab={activeTab}>
              <TabelleTabStil
                config={config}
                onChangeStyle={handleChangeStyle}
                onChangeFreeHeaders={patch =>
                  setConfig(prev => ({
                    ...prev,
                    free_table: { ...prev.free_table, ...patch },
                  }))
                }
              />
            </TabContent>

            <TabContent id="presets" activeTab={activeTab}>
              <PresetManager
                generator="tabelle"
                currentConfig={config}
                thumbnailSource={compileData?.png_base64}
                onLoad={loaded => {
                  const normalized = normalizeTabelleConfig(loaded as Partial<TabelleConfig>)
                  history.commitImmediate(normalized)
                }}
              />
            </TabContent>
          </Tabs>
        </div>

        <TabellePreview
          latexCode={latexCode}
          snippetCode={snippetCode}
          requiredPackages={requiredPackages}
          warnings={warnings}
          compileData={compileData}
          isCompiling={isCompiling}
          previewDpi={previewDpi}
          setPreviewDpi={setPreviewDpi}
        />
      </div>
    </div>
  )
}

export default TabellePage
