// SPDX-License-Identifier: AGPL-3.0-or-later

import type {
  ComputedTableData,
  FreeTableConfig,
  TabelleConfig,
  ValueTableConfig,
} from '../typesTabelle'
import { FreeTableEditor } from './FreeTableEditor'
import { ValueTableEditor } from './ValueTableEditor'

interface TabelleTabDatenProps {
  config: TabelleConfig
  computedTable: ComputedTableData | null
  isTransferring: boolean
  onChangeFreeTable: (next: FreeTableConfig) => void
  onChangeValueTable: (next: ValueTableConfig) => void
  onTransferToFree: () => void
}

export const TabelleTabDaten = ({
  config,
  computedTable,
  isTransferring,
  onChangeFreeTable,
  onChangeValueTable,
  onTransferToFree,
}: TabelleTabDatenProps) => {
  if (config.mode === 'value_table') {
    return (
      <ValueTableEditor
        value={config.value_table}
        computedTable={computedTable}
        isTransferring={isTransferring}
        onChange={onChangeValueTable}
        onTransferToFree={onTransferToFree}
      />
    )
  }

  return (
    <FreeTableEditor
      value={config.free_table}
      outputMode={config.output_mode}
      onChange={onChangeFreeTable}
    />
  )
}
