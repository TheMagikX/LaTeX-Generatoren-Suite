// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import useGeneratorHistory from '../../hooks/useGeneratorHistory'
import { generateBruch, compileLatex, extractApiErrorMessage } from '../../api/client'
import { Accordion, FontSelector } from '../../components/ui'
import { Tabs, TabContent } from '../../components/Tabs'
import { PresetManager } from '../../components/PresetManager'
import { Settings2 } from 'lucide-react'

import { DEFAULT_CONFIG } from './constantsBruch'
import type { BruchConfig, CompileResult } from './typesBruch'
import { getBruchTabs } from './utilsBruch'

import { BruchHeader } from './components/BruchHeader'
import { BruchPreview } from './components/BruchPreview'
import { BruchTabBasis } from './components/BruchTabBasis'
import { BruchTabForm } from './components/BruchTabForm'
import { BruchTabErweitern } from './components/BruchTabErweitern'

export default function BruchPage() {
  const [config, setConfig, history] = useGeneratorHistory<BruchConfig>('ks-bruch', DEFAULT_CONFIG)
  const [dpi, setDpi] = useState(600)
  const [activeTab, setActiveTab] = useState('bruch')

  const [latexCode, setLatexCode] = useState<string | null>(null)
  const [erweiternLatex, setErweiternLatex] = useState<string | null>(null)
  const [kuerzenLatex, setKuerzenLatex] = useState<string | null>(null)
  const [mainPreview, setMainPreview] = useState<CompileResult | null>(null)
  const [erweiternPreview, setErweiternPreview] = useState<CompileResult | null>(null)
  const [kuerzenPreview, setKuerzenPreview] = useState<CompileResult | null>(null)
  const [compiledConfig, setCompiledConfig] = useState<BruchConfig | null>(null)
  const [isCompiling, setIsCompiling] = useState(false)

  const handleCompile = async () => {
    setIsCompiling(true)
    const snapshot: BruchConfig = { ...config }
    try {
      const gen = await generateBruch(snapshot)
      setLatexCode(gen.latex)
      setErweiternLatex(gen.erweitern_latex ?? null)
      setKuerzenLatex(gen.kuerzen_latex ?? null)

      const main = await compileLatex(gen.latex, dpi)
      setMainPreview(main)

      if (gen.erweitern_latex && snapshot.show_erweitern) {
        const erw = await compileLatex(gen.erweitern_latex, dpi)
        setErweiternPreview(erw)
      } else {
        setErweiternPreview(null)
      }

      if (gen.kuerzen_latex && snapshot.show_kuerzen) {
        const ku = await compileLatex(gen.kuerzen_latex, dpi)
        setKuerzenPreview(ku)
      } else {
        setKuerzenPreview(null)
      }

      setCompiledConfig(snapshot)
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, 'Fehler bei der Code-Generierung')
      setMainPreview({ ok: false, log: msg })
    } finally {
      setIsCompiling(false)
    }
  }

  const updateConfig = (patch: Partial<BruchConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }))
  }

  const isStale = compiledConfig !== null && JSON.stringify(compiledConfig) !== JSON.stringify(config)
  const tabs = getBruchTabs()

  return (
    <div className="flex flex-col gap-6 h-full overflow-hidden">
      <BruchHeader
        onCompile={handleCompile}
        isCompiling={isCompiling}
        setConfig={history.commitImmediate}
        currentConfig={config}
        onApplyConfig={history.commitImmediate}
        history={history}
      />

      <div className="flex-1 flex gap-6 overflow-hidden pb-4">
        {/* Left Panel: Settings */}
        <div className="flex-1 min-w-0 overflow-hidden flex flex-col">
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab}>
            <TabContent id="bruch" activeTab={activeTab}>
              <BruchTabBasis config={config} updateConfig={updateConfig} />
            </TabContent>

            <TabContent id="erweitern" activeTab={activeTab}>
              <BruchTabErweitern config={config} updateConfig={updateConfig} />
            </TabContent>

            <TabContent id="stil" activeTab={activeTab}>
              <div className="space-y-6">
                <BruchTabForm config={config} updateConfig={updateConfig} />
                <Accordion title="Erweiterte LaTeX-Optionen" icon={<Settings2 size={18} />}>
                  <FontSelector
                    value={config.font_family}
                    onChange={(v: string) => updateConfig({ font_family: v })}
                  />
                </Accordion>
              </div>
            </TabContent>

            <TabContent id="presets" activeTab={activeTab}>
              <PresetManager
                generator="bruch"
                currentConfig={config}
                thumbnailSource={mainPreview?.png_base64}
                onLoad={(loaded) => history.commitImmediate({ ...DEFAULT_CONFIG, ...loaded })}
              />
            </TabContent>
          </Tabs>
        </div>

        {/* Right Panel: Preview */}
        <BruchPreview
          config={config}
          compiledConfig={compiledConfig}
          isStale={isStale}
          isCompiling={isCompiling}
          latexCode={latexCode}
          erweiternLatex={erweiternLatex}
          kuerzenLatex={kuerzenLatex}
          mainPreview={mainPreview}
          erweiternPreview={erweiternPreview}
          kuerzenPreview={kuerzenPreview}
          dpi={dpi}
          setDpi={setDpi}
        />
      </div>
    </div>
  )
}
