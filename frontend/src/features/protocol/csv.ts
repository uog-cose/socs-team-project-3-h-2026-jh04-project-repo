/** The most points the API accepts in one run (MAX_POINTS in the backend's schemas.py). */
export const MAX_PROTOCOL_POINTS = 1000

export class ProtocolCsvError extends Error {}

export interface CsvTable {
  /** A name for each column: the header text, or "Column 1", "Column 2"... if there is no header. */
  columns: string[]
  rows: string[][]
}

function isNumber(text: string): boolean {
  return text !== '' && Number.isFinite(Number(text))
}

/** Picks comma, semicolon or tab, whichever splits the first line into the most cells. */
function detectDelimiter(line: string): string {
  const counts = [',', ';', '\t'].map((d) => [d, line.split(d).length] as const)
  return counts.reduce((best, next) => (next[1] > best[1] ? next : best))[0]
}

function splitLine(line: string, delimiter: string): string[] {
  return line.split(delimiter).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1'))
}

/**
 * Reads a CSV of protocol data. The first line is treated as a header if any
 * of its cells is not a number.
 */
export function parseCsvTable(text: string): CsvTable {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
  if (lines.length === 0) throw new ProtocolCsvError('The file is empty.')

  const delimiter = detectDelimiter(lines[0])
  const cells = lines.map((line) => splitLine(line, delimiter))
  const hasHeader = cells[0].some((cell) => !isNumber(cell))
  const rows = hasHeader ? cells.slice(1) : cells
  const width = Math.max(...cells.map((row) => row.length))
  const columns = Array.from({ length: width }, (_, i) =>
    hasHeader && cells[0][i] ? cells[0][i] : `Column ${i + 1}`,
  )

  if (rows.length === 0) throw new ProtocolCsvError('The file has a header but no data rows.')
  return { columns, rows }
}

/**
 * Header names of time or row-number columns, optionally with a unit, e.g. "Time (s)" or "step [-]".
 * These are numbers but never loading values, so they aren't offered. Columns are only skipped by
 * name, as a column counting 0, 1, 2... could just as well be a displacement in mm.
 */
const NON_DATA_COLUMN = /^(t|time|index|idx|step|frame|point|row|no\.?|#)\s*([([].*[)\]])?$/i

/** Indexes of the columns whose every cell is a number. */
export function numericColumns(table: CsvTable): number[] {
  return table.columns
    .map((_, i) => i)
    .filter((i) => table.rows.every((row) => isNumber(row[i] ?? '')))
}

/** Indexes of the numeric columns that can be used as loading values, leaving out time and index columns. */
export function dataColumns(table: CsvTable): number[] {
  return numericColumns(table).filter((i) => !NON_DATA_COLUMN.test(table.columns[i]))
}

/** Explains why a file can't be used for an experiment with this many axes, or returns null. */
export function checkColumnCount(table: CsvTable, axes: number): string | null {
  const usable = dataColumns(table).length
  if (usable >= axes) return null
  const skipped = numericColumns(table)
    .filter((i) => NON_DATA_COLUMN.test(table.columns[i]))
    .map((i) => `"${table.columns[i]}"`)
  const note =
    skipped.length === 0
      ? ''
      : ` ${skipped.join(' and ')} ${skipped.length === 1 ? 'looks like a time or index column, so it was' : 'look like time or index columns, so they were'} not counted.`
  if (axes === 2) {
    return `Biaxial experiments need two columns of numbers, one per axis, but this file has ${usable}.${note}`
  }
  return skipped.length === 0
    ? 'The file has no column made up only of numbers.'
    : `The file has no column of loading values.${note}`
}

/**
 * Builds the protocol points from the chosen columns, one column per axis.
 * Returns one row per point, with one value per axis.
 */
export function selectProtocolColumns(table: CsvTable, columnIndexes: number[], axes: number) {
  if (columnIndexes.length !== axes) {
    throw new ProtocolCsvError(
      axes === 2
        ? `Biaxial experiments need two columns, one per axis, but ${columnIndexes.length} were chosen.`
        : `Choose one column, not ${columnIndexes.length}.`,
    )
  }
  if (new Set(columnIndexes).size !== columnIndexes.length) {
    throw new ProtocolCsvError('Choose a different column for each axis.')
  }
  if (table.rows.length < 2) {
    throw new ProtocolCsvError('A protocol needs at least 2 points.')
  }
  if (table.rows.length > MAX_PROTOCOL_POINTS) {
    throw new ProtocolCsvError(
      `The file has ${table.rows.length} rows, but at most ${MAX_PROTOCOL_POINTS} points can be run at once.`,
    )
  }

  return table.rows.map((row, r) =>
    columnIndexes.map((c) => {
      const text = row[c] ?? ''
      if (!isNumber(text)) {
        const where = `Row ${r + 1} of "${table.columns[c]}"`
        throw new ProtocolCsvError(
          text === '' ? `${where} is empty.` : `${where} is not a number: "${text}".`,
        )
      }
      return Number(text)
    }),
  )
}
