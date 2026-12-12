export function validPassword(value: string) {
  const bytes = [...value].reduce((total, char) => {
    const point = char.codePointAt(0)!;
    return total + (point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4);
  }, 0);
  return [...value].length >= 12 && bytes <= 72 && !value.includes('\0');
}
