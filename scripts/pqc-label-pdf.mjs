import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { labelLines } from './pqc-label-metadata.mjs';

export const credentialTitle = 'SOSChain Post-Quantum Credential';
const mm = n => n * 72 / 25.4;
const pageSize = [mm(70), mm(80)];
const printWidth = mm(60);

function wrapLine(line, font, size) {
  const fragments = [];
  while (font.widthOfTextAtSize(line, size) > printWidth) {
    let end = line.length;
    while (font.widthOfTextAtSize(line.slice(0, end), size) > printWidth) end -= 1;
    const separator = line.slice(0, end).lastIndexOf(':') + 1;
    if (separator >= end / 2 && font.widthOfTextAtSize(line.slice(separator), size) <= printWidth) end = separator;
    fragments.push(line.slice(0, end));
    line = line.slice(end);
  }
  return [...fragments, line];
}

/** Draw the QR images and metadata of the same already verified credential. */
export async function renderPqcLabelPdf({ images, resource, dpi, qrVersion, algorithm, partText }) {
  assert(images.length && Number.isFinite(dpi) && dpi > 0, 'The label needs a QR image and its resolution');
  const pdf = await PDFDocument.create({ updateMetadata: false });
  pdf.setTitle(credentialTitle);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const footer = labelLines(resource).flatMap((line, index) => {
    const font = index === 0 || line.startsWith('did:web:') ? regular : mono;
    const fontSize = index === 0 ? 8 : 7.4;
    return wrapLine(line, font, fontSize).map(content => ({ content, font, fontSize }));
  });

  for (const [index, png] of images.entries()) {
    const image = await pdf.embedPng(png);
    const qrSize = image.width * 72 / dpi;
    assert(image.width === image.height && qrSize <= printWidth, 'The QR needs at least 5 mm of side clearance');
    const page = pdf.addPage(pageSize);
    const text = (content, top, font, fontSize) => {
      const width = font.widthOfTextAtSize(content, fontSize);
      assert(width <= printWidth, 'Label text exceeds the printable area');
      page.drawText(content, { x: (pageSize[0] - width) / 2, y: pageSize[1] - mm(top), font, size: fontSize });
    };
    text(credentialTitle, 6, bold, 9.2);
    text(`${partText(index)} · QR ${qrVersion} · ${algorithm}`, 9.4, regular, 8);
    page.drawImage(image, { x: (pageSize[0] - qrSize) / 2, y: pageSize[1] - mm(11) - qrSize, width: qrSize, height: qrSize });
    const footerTop = Math.max(footer.length > 3 ? 70.5 : 71, 14 + qrSize * 25.4 / 72);
    const lineHeight = footer.length > 3 ? 2.15 : 3;
    assert(footerTop + (footer.length - 1) * lineHeight <= 77, 'The metadata and QR do not fit this label');
    footer.forEach(({content, font, fontSize}, field) => text(content, footerTop + field * lineHeight, font, fontSize));
  }
  return pdf.save();
}
