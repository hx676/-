export const convertTableToMarkdown = (table: HTMLTableElement): string => {
  const rows = Array.from(table.querySelectorAll('tr'));
  if (rows.length === 0) return '';

  const markdownRows = rows.map((row) => {
    const cells = Array.from(row.querySelectorAll<HTMLTableCellElement>('td, th'));
    const cellTexts = cells.map((cell) => {
      const text = cell.textContent.trim().replace(/\|/g, '\\|').replace(/\n/g, ' ');
      return text || ' ';
    });
    return '| ' + cellTexts.join(' | ') + ' |';
  });

  if (markdownRows.length > 0) {
    const firstRowCells = markdownRows[0].split('|').filter((c) => c.trim()).length - 2;
    const separator = '| ' + Array(firstRowCells).fill('---').join(' | ') + ' |';
    markdownRows.splice(1, 0, separator);
  }

  return '\n' + markdownRows.join('\n') + '\n';
};
