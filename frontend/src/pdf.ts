import { PDFDocument, StandardFonts } from 'pdf-lib';

export type DossierData = {
  title: string;
  description: string;
  creator: string;
  createdAt: string;
  id: string;
};

function formatDossierId(id: string) {
  const normalized = id.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const padded = `${normalized}XXXXXXXX`.slice(0, 8);
  return `DX-${padded.slice(0, 4)}-${padded.slice(4, 8)}`;
}

function formatTimestamp(createdAt: string) {
  const date = new Date(createdAt);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

type ReleaseRecord = {
  trackTitle: string;
  artistName: string;
  releaseType: string;
  songwriters: string;
  producers: string;
  ownershipSplit: string;
  releaseDate: string;
  genre: string;
  explicit: string;
  isrc: string;
  upc: string;
  platforms: string;
  notes: string;
};

function readDescriptionValue(description: string, prefix: string) {
  return description
    .split('\n')
    .find((line) => line.startsWith(prefix))
    ?.slice(prefix.length)
    .trim() || '';
}

function getReleaseRecord(data: DossierData): ReleaseRecord {
  return {
    trackTitle: data.title,
    artistName: data.creator,
    releaseType: readDescriptionValue(data.description, 'Release Type: '),
    songwriters: readDescriptionValue(data.description, 'Songwriters: '),
    producers: readDescriptionValue(data.description, 'Producers: '),
    ownershipSplit: readDescriptionValue(data.description, 'Ownership Split: '),
    releaseDate: readDescriptionValue(data.description, 'Release Date: '),
    genre: readDescriptionValue(data.description, 'Genre: '),
    explicit: readDescriptionValue(data.description, 'Explicit: '),
    isrc: readDescriptionValue(data.description, 'ISRC: '),
    upc: readDescriptionValue(data.description, 'UPC: '),
    platforms: readDescriptionValue(data.description, 'Platforms: '),
    notes: readDescriptionValue(data.description, 'Notes: '),
  };
}

function displayValue(value: string) {
  return value || 'N/A';
}

function displayOptionalValue(value: string) {
  return value || 'PENDING';
}

function splitTextLines(text: string, maxWidth: number, getWidth: (value: string) => number) {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }

    const words = paragraph.split(/\s+/);
    let line = '';

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;

      if (line && getWidth(candidate) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }

    if (line) {
      lines.push(line);
    }
  }

  return lines;
}

export async function generatePDF(data: DossierData) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Courier);
  const footerReserve = 90;
  const pageSize: [number, number] = [612, 792];
  const left = 48;
  const maxWidth = 516;
  const lineHeight = 16;

  const drawFooter = (targetPage: ReturnType<PDFDocument['addPage']>) => {
    targetPage.drawText('DOSSIER SYSTEM // LUCTHELEO', {
      x: left,
      y: 56,
      size: 10,
      font,
    });

    targetPage.drawText('ARCHIVE NODE 01', {
      x: left,
      y: 40,
      size: 10,
      font,
    });

    targetPage.drawText('END OF RECORD', {
      x: left,
      y: 24,
      size: 10,
      font,
    });
  };

  let page = pdfDoc.addPage(pageSize);
  let y = 748;

  const startNewPage = () => {
    page = pdfDoc.addPage(pageSize);
    y = 748;
  };

  const ensureSpace = (requiredHeight: number) => {
    if (y - requiredHeight < footerReserve) {
      startNewPage();
    }
  };

  const getWrappedLines = (text: string, size: number, availableWidth = maxWidth) =>
    splitTextLines(text, availableWidth, (value) => font.widthOfTextAtSize(value, size));

  const getBlockHeight = (lineCount: number) => lineCount * lineHeight;

  const drawLine = (text: string, size = 11) => {
    page.drawText(text, {
      x: left,
      y,
      size,
      font,
    });
    y -= lineHeight;
  };

  const drawWrapped = (text: string, size = 11) => {
    const lines = getWrappedLines(text, size);

    ensureSpace(getBlockHeight(lines.length));

    for (const line of lines) {
      if (!line) {
        y -= lineHeight;
        continue;
      }

      drawLine(line, size);
    }
  };

  const drawField = (label: string, value: string, size = 11) => {
    const prefix = `${label}: `;
    const prefixWidth = font.widthOfTextAtSize(prefix, size);
    const availableWidth = Math.max(1, maxWidth - prefixWidth);
    const lines = getWrappedLines(value, size, availableWidth);

    ensureSpace(getBlockHeight(Math.max(1, lines.length)));

    if (lines.length === 0) {
      drawLine(prefix, size);
      return;
    }

    drawLine(`${prefix}${lines[0]}`, size);

    for (const line of lines.slice(1)) {
      if (!line) {
        y -= lineHeight;
        continue;
      }

      drawLine(line, size);
    }
  };

  const record = getReleaseRecord(data);
  const dossierId = formatDossierId(data.id);
  const timestamp = formatTimestamp(data.createdAt);
  const divider = '----------------------------';
  const coreRecordComplete = Boolean(record.trackTitle && record.artistName && record.releaseType);
  const ownershipLogged = Boolean(record.songwriters && record.producers);
  const identifiersLogged = Boolean(record.isrc && record.upc);

  ensureSpace(getBlockHeight(4) + 32);
  drawLine('DOSSIER // CLASSIFIED', 12);
  drawLine('IP RECORD — INTERNAL USE ONLY', 11);
  drawLine('STATUS: RECORD LOGGED', 11);
  drawLine(divider, 11);

  y -= 32;

  ensureSpace(12 + getBlockHeight(5) + 28);
  drawLine('01 -- PROJECT CORE', 11);
  y -= 12;
  drawField('Track Title', displayValue(record.trackTitle), 11);
  drawField('Artist Name', displayValue(record.artistName), 11);
  drawField('Release Type', displayValue(record.releaseType), 11);
  drawLine(`DOSSIER ID: ${dossierId}`, 11);
  drawLine(`TIMESTAMP: ${timestamp}`, 11);

  y -= 28;

  ensureSpace(12 + getBlockHeight(4) + 28);
  drawLine('02 -- OWNERSHIP', 11);
  y -= 12;
  drawField('Songwriters', displayValue(record.songwriters), 11);
  drawField('Producers', displayValue(record.producers), 11);
  drawField('Ownership Split', displayValue(record.ownershipSplit), 11);

  y -= 28;

  ensureSpace(12 + getBlockHeight(3) + 28);
  drawLine('03 -- RELEASE DATA', 11);
  y -= 12;
  drawField('Release Date', displayValue(record.releaseDate), 11);
  drawField('Genre', displayValue(record.genre), 11);
  drawField('Explicit', record.explicit || 'No', 11);

  y -= 28;

  ensureSpace(12 + getBlockHeight(2) + 28);
  drawLine('04 -- IDENTIFIERS', 11);
  y -= 12;
  drawField('ISRC', displayOptionalValue(record.isrc), 11);
  drawField('UPC', displayOptionalValue(record.upc), 11);

  y -= 28;

  ensureSpace(12 + getBlockHeight(2) + 28);
  drawLine('05 -- DISTRIBUTION', 11);
  y -= 12;
  drawField('Platforms', displayValue(record.platforms), 11);
  drawField('Notes', displayValue(record.notes), 11);

  y -= 28;

  ensureSpace(12 + getBlockHeight(4) + 20 + lineHeight + 6);
  drawLine('06 -- READINESS STATUS', 11);
  y -= 12;
  drawLine(`CORE RECORD: ${coreRecordComplete ? 'COMPLETE' : 'INCOMPLETE'}`, 11);
  drawLine(`OWNERSHIP DATA: ${ownershipLogged ? 'LOGGED' : 'REVIEW REQUIRED'}`, 11);
  drawLine(`IDENTIFIERS: ${identifiersLogged ? 'LOGGED' : 'PENDING'}`, 11);

  y -= 20;
  ensureSpace(getBlockHeight(1 + getWrappedLines('Review all fields before verification. Missing identifiers can be completed later.', 10).length));
  drawLine('SYSTEM NOTE:', 10);
  y -= 6;
  drawWrapped(
    'Review all fields before verification. Missing identifiers can be completed later.',
    10,
  );

  y -= 20;
  ensureSpace(getBlockHeight(1));
  drawLine(divider, 11);

  drawFooter(page);

  return pdfDoc.save();
}
