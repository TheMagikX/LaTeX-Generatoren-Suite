// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { ChartArea, Folders, Settings } from 'lucide-react'
import useGeneratorHistory from '../../hooks/useGeneratorHistory'
import {
  compileLatex,
  extractApiErrorMessage,
  generateVerteilungen,
} from '../../api/client'
import type { CompileResponse } from '../../api/client'
import { PresetManager } from '../../components/PresetManager'
import { TabContent, Tabs } from '../../components/Tabs'
import { s } from '../../styles/tokens'

import {
  DEFAULT_CONFIG,
  normalizeVerteilungenConfig,
} from './constantsVerteilungen'
import type {
  OutputMode,
  VerteilungenAxisUpdater,
  VerteilungenConfig,
  VerteilungenMetrics,
  VerteilungenSetter,
  VerteilungenWarning,
} from './typesVerteilungen'
import { VerteilungenHeader } from './components/VerteilungenHeader'
import { VerteilungenPreview } from './components/VerteilungenPreview'
import { VerteilungenTabStil } from './components/VerteilungenTabStil'
import { VerteilungenTabVerteilung } from './components/VerteilungenTabVerteilung'

const VerteilungenPage = () => {
  const [config, setConfig, history] = useGeneratorHistory<VerteilungenConfig>(
    'ks-verteilungen',
    DEFAULT_CONFIG,
    { normalize: normalizeVerteilungenConfig }
  )
  const [activeTab, setActiveTab] = useState('verteilung')
  const [previewDpi, setPreviewDpi] = useState(600)
  const [metrics, setMetrics] = useState<VerteilungenMetrics | null>(null)
  const [warnings, setWarnings] = useState<VerteilungenWarning[]>([])
  const [latexCode, setLatexCode] = useState<string | null>(null)
  const [compileData, setCompileData] = useState<CompileResponse | null>(null)
  const [isCompiling, setIsCompiling] = useState(false)

  const runCompile = async (cfgToCompile: VerteilungenConfig) => {
    setIsCompiling(true)
    setCompileData(null)
    try {
      const gen = await generateVerteilungen(cfgToCompile)
      setLatexCode(gen.latex)
      setMetrics(gen.metrics)
      setWarnings(gen.warnings ?? [])
      const result = await compileLatex(gen.latex, previewDpi)
      setCompileData(result)
    } catch (err: unknown) {
      console.error('Generation failed:', err)
      setCompileData({
        ok: false,
        log: extractApiErrorMessage(err, 'Generierung fehlgeschlagen'),
      })
    } finally {
      setIsCompiling(false)
    }
  }

  const handleCompile = () => runCompile(config)

  const set: VerteilungenSetter = (key, value) =>
    setConfig(prev => ({ ...prev, [key]: value }))

  const updateAxis: VerteilungenAxisUpdater = (axisKey, field, value) => {
    setConfig(prev => ({
      ...prev,
      [axisKey]: { ...prev[axisKey], [field]: value },
    }))
  }

  const handleChangeOutputMode = (mode: OutputMode) => {
    if (mode === config.output_mode) return
    const nextConfig: VerteilungenConfig = { ...config, output_mode: mode }
    setConfig(nextConfig)
    if (latexCode !== null) {
      void runCompile(nextConfig)
    }
  }

  const tabs = [
    { id: 'verteilung', label: 'Verteilung', icon: <ChartArea size={16} /> },
    { id: 'stil', label: 'Stil', icon: <Settings size={16} /> },
    { id: 'presets', label: 'Presets', icon: <Folders size={16} /> },
  ]

  return (
    <div className="flex flex-col gap-6 h-full overflow-hidden">
      <VerteilungenHeader
        onCompile={handleCompile}
        onReset={() => history.commitImmediate(DEFAULT_CONFIG)}
        history={history}
        isCompiling={isCompiling}
        latexCode={latexCode}
      />

      <div className="flex-1 flex gap-6 overflow-hidden pb-4">
        <div className={s.editorPanel}>
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab}>
            <TabContent id="verteilung" activeTab={activeTab}>
              <VerteilungenTabVerteilung config={config} set={set} />
            </TabContent>

            <TabContent id="stil" activeTab={activeTab}>
              <VerteilungenTabStil config={config} set={set} updateAxis={updateAxis} />
            </TabContent>

            <TabContent id="presets" activeTab={activeTab}>
              <PresetManager
                generator="verteilungen"
                currentConfig={config}
                thumbnailSource={compileData?.png_base64}
                onLoad={loaded =>
                  history.commitImmediate(normalizeVerteilungenConfig(loaded))
                }
              />
            </TabContent>
          </Tabs>
        </div>

        <VerteilungenPreview
          latexCode={latexCode}
          compileData={compileData}
          isCompiling={isCompiling}
          previewDpi={previewDpi}
          setPreviewDpi={setPreviewDpi}
          outputMode={config.output_mode}
          onChangeOutputMode={handleChangeOutputMode}
          metrics={metrics}
          warnings={warnings}
        />
      </div>
    </div>
  )
}

export default VerteilungenPage
