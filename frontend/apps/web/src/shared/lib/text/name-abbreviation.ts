export function getNameAbbreviation(name: string): string {
  const firstCharacter = name[0] ?? ""

  if (/[^\x00-\x7F]/.test(firstCharacter)) {
    return firstCharacter
  }

  return /[a-z]/i.test(firstCharacter) ? firstCharacter.toUpperCase() : ""
}
