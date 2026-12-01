import { describe, expect, it } from 'vitest'

import {
  checkColumnCount,
  dataColumns,
  MAX_PROTOCOL_POINTS,
  numericColumns,
  parseCsvTable,
  ProtocolCsvError,
  selectProtocolColumns,
} from './csv'

describe('parseCsvTable', () => {
  it('reads a header row', () => {
    const table = parseCsvTable('time,stretch\n0,1.0\n1,1.1\n')
    expect(table.columns).toEqual(['time', 'stretch'])
    expect(table.rows).toEqual([
      ['0', '1.0'],
      ['1', '1.1'],
    ])
  })

  it('names the columns when there is no header', () => {
    const table = parseCsvTable('1.0,1.0\r\n1.1,1.05\r\n')
    expect(table.columns).toEqual(['Column 1', 'Column 2'])
    expect(table.rows).toHaveLength(2)
  })

  it('handles semicolons, tabs, quotes and a byte order mark', () => {
    expect(parseCsvTable('\uFEFF"a";"b"\n1;2\n').columns).toEqual(['a', 'b'])
    expect(parseCsvTable('a\tb\n1\t2\n').rows).toEqual([['1', '2']])
  })

  it('rejects empty files and files with only a header', () => {
    expect(() => parseCsvTable('\n\n')).toThrow('The file is empty.')
    expect(() => parseCsvTable('stretch\n')).toThrow('no data rows')
  })
})

describe('numericColumns and checkColumnCount', () => {
  const table = parseCsvTable('label,x,y\na,1,1\nb,1.1,1.2\n')

  it('skips columns with text in them', () => {
    expect(numericColumns(table)).toEqual([1, 2])
  })

  it('accepts a file with enough numeric columns', () => {
    expect(checkColumnCount(table, 1)).toBeNull()
    expect(checkColumnCount(table, 2)).toBeNull()
  })

  it('explains that biaxial needs two columns', () => {
    const single = parseCsvTable('stretch\n1\n1.1\n')
    expect(checkColumnCount(single, 2)).toBe(
      'Biaxial experiments need two columns of numbers, one per axis, but this file has 1.',
    )
  })

  it('leaves out time and index columns, with or without units', () => {
    const named = parseCsvTable(
      'Time (s),index,Step [-],t,stretch,disp\n0,0,0,0,1,0\n1,1,1,1,1.1,1\n',
    )
    expect(dataColumns(named).map((i) => named.columns[i])).toEqual(['stretch', 'disp'])
  })

  it('keeps a data column that counts 0, 1, 2 when its name is not time or index', () => {
    const disp = parseCsvTable('deltal\n0\n1\n2\n')
    expect(dataColumns(disp)).toEqual([0])
  })

  it('does not count a time column towards the two biaxial columns', () => {
    expect(checkColumnCount(parseCsvTable('time,stretch\n0,1\n1,1.1\n'), 2)).toBe(
      'Biaxial experiments need two columns of numbers, one per axis, but this file has 1. ' +
        '"time" looks like a time or index column, so it was not counted.',
    )
    expect(checkColumnCount(parseCsvTable('time,stretch\n0,1\n1,1.1\n'), 1)).toBeNull()
  })

  it('explains when only a time column has numbers', () => {
    expect(checkColumnCount(parseCsvTable('time\n0\n1\n'), 1)).toMatch(
      /no column of loading values. "time" looks like/,
    )
  })

  it('explains when no column is usable', () => {
    expect(checkColumnCount(parseCsvTable('name\na\nb\n'), 1)).toMatch(/no column/)
  })
})

describe('selectProtocolColumns', () => {
  const table = parseCsvTable('time,x,y\n0,1,1\n1,1.1,1.2\n2,1.2,1.4\n')

  it('returns one row per point with one value per axis', () => {
    expect(selectProtocolColumns(table, [1], 1)).toEqual([[1], [1.1], [1.2]])
    expect(selectProtocolColumns(table, [2, 1], 2)).toEqual([
      [1, 1],
      [1.2, 1.1],
      [1.4, 1.2],
    ])
  })

  it('needs exactly two different columns for biaxial', () => {
    expect(() => selectProtocolColumns(table, [1], 2)).toThrow(
      'Biaxial experiments need two columns, one per axis, but 1 were chosen.',
    )
    expect(() => selectProtocolColumns(table, [1, 1], 2)).toThrow('a different column')
  })

  it('rejects too few or too many points', () => {
    expect(() => selectProtocolColumns(parseCsvTable('x\n1\n'), [0], 1)).toThrow('at least 2')
    const rows = Array.from({ length: MAX_PROTOCOL_POINTS + 1 }, (_, i) => String(i)).join('\n')
    expect(() => selectProtocolColumns(parseCsvTable(`x\n${rows}\n`), [0], 1)).toThrow(
      ProtocolCsvError,
    )
  })

  it('says which cell is not a number', () => {
    const bad = parseCsvTable('x\n1\noops\n')
    expect(() => selectProtocolColumns(bad, [0], 1)).toThrow(
      'Row 2 of "x" is not a number: "oops".',
    )
  })
})
