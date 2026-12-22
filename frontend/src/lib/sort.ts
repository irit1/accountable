export type SortValue = string | number | bigint | null | undefined

export function compareValues(a: SortValue, b: SortValue, desc: boolean, aId: number, bId: number) {
  const aBlank = a === null || a === undefined || a === ''
  const bBlank = b === null || b === undefined || b === ''
  if (aBlank || bBlank) return aBlank === bBlank ? aId - bId : aBlank ? 1 : -1
  let comparison = 0
  if (typeof a === 'string' && typeof b === 'string') comparison = a.localeCompare(b, undefined, { sensitivity: 'base' })
  else if (a < b) comparison = -1
  else if (a > b) comparison = 1
  return comparison === 0 ? aId - bId : desc ? -comparison : comparison
}
