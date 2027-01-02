const escapeCsvValue = (value: string | number): string => {
  const stringValue = String(value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
};

type CsvColumn<T> = {
  key: keyof T;
  header: string;
};

const toCsv = <T extends Record<string, string | number>>(
  rows: T[],
  columns: readonly CsvColumn<T>[],
): string => {
  const headerRow = columns
    .map((column) => escapeCsvValue(column.header))
    .join(",");
  const dataRows = rows.map((row) =>
    columns.map((column) => escapeCsvValue(row[column.key])).join(","),
  );

  return [headerRow, ...dataRows].join("\r\n");
};

export { toCsv };
