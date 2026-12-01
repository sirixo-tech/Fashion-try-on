const ean13BodyPattern = /^\d{12}$/;
const ean13Pattern = /^\d{13}$/;

export function createEan13(body: string): string {
  if (!ean13BodyPattern.test(body)) {
    throw new Error("EAN-13 body must contain 12 digits.");
  }
  return `${body}${ean13CheckDigit(body)}`;
}

export function isValidEan13(value: string): boolean {
  return (
    ean13Pattern.test(value) &&
    Number(value[12]) === ean13CheckDigit(value.slice(0, 12))
  );
}

function ean13CheckDigit(body: string): number {
  const total = [...body].reduce(
    (sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return (10 - (total % 10)) % 10;
}
