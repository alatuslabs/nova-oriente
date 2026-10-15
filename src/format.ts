/** Metres with a fixed number of decimals, as the drawings write them. */
export const metres = (n: number, digits = 2): string =>
  n.toLocaleString('en-GB', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })

/** An absolute level, written like the level marks on the drawings: +20.25, +74.0. */
export const level = (z: number): string => `+${metres(z, z % 1 === 0 ? 1 : 2)}`
