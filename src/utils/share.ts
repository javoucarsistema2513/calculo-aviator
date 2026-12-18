import type {AppSettings, HorizonKey, ProjectionWindow} from '../types/aviator.ts';
import {
  formatCountdown,
  formatDateShort,
  formatMultiplier,
  formatTime,
} from './patterns.ts';

function statusText(status: ProjectionWindow['status']): string {
  switch (status) {
    case 'active':
      return 'EM JANELA';
    case 'soon':
      return 'PRÓXIMA';
    case 'passed':
      return 'Encerrada';
    default:
      return 'Aguardando';
  }
}

export function formatSingleProjectionText(
  win: ProjectionWindow,
  nowTs: number,
  toleranceMinutes: number,
): string {
  const houseLabel =
    win.sourceHouse === 'Universal (Qualquer Casa)' ? 'Universal' : win.sourceHouse;
  const countdown =
    win.status === 'active'
      ? 'AGORA'
      : win.status === 'passed'
        ? 'Encerrada'
        : `em ${formatCountdown(win.windowStart, nowTs)}`;

  const lines = [
    `*RosaRadar — Vela Rosa Futura (100x+)*`,
    ``,
    `Janela: *${formatTime(win.targetTimestamp, false)}* (${formatTime(win.windowStart, false)}–${formatTime(win.windowEnd, false)}) · ${formatDateShort(win.targetTimestamp)}`,
    `Padrão: ${win.horizonLabel} · ${statusText(win.status)} (${countdown})`,
    win.estimatedRoundNumber ? `Rodada estimada: ${win.estimatedRoundNumber}` : null,
    `Origem: ${formatMultiplier(win.sourceMultiplier)} às ${formatTime(win.sourceTimestamp, false)} · ${houseLabel}`,
    win.confluenceCount > 1
      ? `Confluência: ${win.confluenceCount} velas convergindo`
      : null,
    `Tolerância: ±${toleranceMinutes} min`,
    ``,
    `_Análise estatística de ciclos horários — sem garantia de resultado futuro._`,
  ];

  return lines.filter((line): line is string => line !== null).join('\n');
}

export function formatProjectionsText(
  windows: ProjectionWindow[],
  horizonFilter: 'all' | HorizonKey,
  houseFilter: string,
  nowTs: number,
  settings: AppSettings,
): string {
  const scopeLabel =
    horizonFilter === 'all' ? 'Todos os padrões (1h, 2h, 12h e 24h)' : `Padrão de ${horizonFilter}`;
  const houseLabel =
    houseFilter === 'ALL'
      ? 'Universal (Todas as casas)'
      : houseFilter === 'Universal (Qualquer Casa)'
        ? 'Universal'
        : houseFilter;

  const lines: string[] = [
    `*RosaRadar — Velas Rosas Futuras (100x+)*`,
    `${scopeLabel} · ${houseLabel}`,
    `Atualizado às ${formatTime(nowTs)} · tolerância ±${settings.windowToleranceMinutes} min`,
    ``,
  ];

  if (windows.length === 0) {
    lines.push('Nenhuma janela futura disponível para este filtro.');
  } else {
    windows.forEach((win, idx) => {
      const roundPart = win.estimatedRoundNumber ? ` · ~${win.estimatedRoundNumber}` : '';
      const confPart = win.confluenceCount > 1 ? ` · ${win.confluenceCount}x conf.` : '';
      const statusPart =
        win.status === 'active'
          ? 'EM JANELA'
          : win.status === 'soon'
            ? `PRÓXIMA (${formatCountdown(win.windowStart, nowTs)})`
            : `em ${formatCountdown(win.windowStart, nowTs)}`;

      lines.push(
        `${idx + 1}. *${formatTime(win.targetTimestamp, false)}* (${formatTime(win.windowStart, false)}–${formatTime(win.windowEnd, false)}) · ${formatDateShort(win.targetTimestamp)}`,
      );
      lines.push(
        `   ${win.horizonLabel} · ${statusPart}${roundPart}${confPart}`,
      );
      lines.push(
        `   Origem: ${formatMultiplier(win.sourceMultiplier)} (${formatTime(win.sourceTimestamp, false)})`,
      );
    });
  }

  lines.push(``);
  lines.push(`_Análise estatística de ciclos horários — sem garantia de resultado futuro._`);
  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a crisp dark graphite + rose-pink PNG share card on canvas (works 100% offline).
 */
export function renderShareCardCanvas(
  windows: ProjectionWindow[],
  horizonFilter: 'all' | HorizonKey,
  houseFilter: string,
  nowTs: number,
  settings: AppSettings,
): HTMLCanvasElement {
  const width = 1080;
  const rows = windows.slice(0, 8);
  const rowHeight = 112;
  const headerHeight = 250;
  const footerHeight = 130;
  const height = Math.max(680, headerHeight + rows.length * rowHeight + footerHeight);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Background canvas
  ctx.fillStyle = '#0D0F12';
  ctx.fillRect(0, 0, width, height);

  // Subtle top rose ambient glow
  const glow = ctx.createRadialGradient(width - 140, 80, 20, width - 140, 80, 420);
  glow.addColorStop(0, 'rgba(225, 29, 116, 0.22)');
  glow.addColorStop(1, 'rgba(13, 15, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, 460);

  // Outer card frame
  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 28);
  ctx.fillStyle = '#14171C';
  ctx.fill();
  ctx.strokeStyle = '#252A34';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brand airplane icon + title
  ctx.save();
  ctx.translate(108, 105);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillStyle = '#E11D74';
  ctx.beginPath();
  ctx.moveTo(-2, -2);
  ctx.lineTo(-10, -18);
  ctx.lineTo(-4, -18);
  ctx.lineTo(8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, 2);
  ctx.lineTo(-10, 18);
  ctx.lineTo(-4, 18);
  ctx.lineTo(8, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F43F8E';
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(-10, -2);
  ctx.lineTo(14, -4);
  ctx.lineTo(22, 0);
  ctx.lineTo(14, 4);
  ctx.lineTo(-10, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#F43F8E';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('ROSARADAR', 142, 114);

  ctx.fillStyle = '#F2F4F7';
  ctx.font = '700 46px "Outfit", system-ui, sans-serif';
  ctx.fillText('Velas Rosas Futuras (100x+)', 92, 174);

  const scopeLabel =
    horizonFilter === 'all' ? 'Padrões 1h · 2h · 12h · 24h' : `Padrão de ${horizonFilter}`;
  const houseLabel =
    houseFilter === 'ALL'
      ? 'Universal'
      : houseFilter === 'Universal (Qualquer Casa)'
        ? 'Universal'
        : houseFilter;

  ctx.fillStyle = '#A1AAB8';
  ctx.font = '400 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${scopeLabel}  ·  ${houseLabel}  ·  ±${settings.windowToleranceMinutes} min  ·  ${formatTime(nowTs)}`,
    92,
    218,
  );

  // Header divider
  ctx.strokeStyle = '#252A34';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(92, headerHeight);
  ctx.lineTo(width - 92, headerHeight);
  ctx.stroke();

  // Rows
  rows.forEach((win, i) => {
    const y = headerHeight + i * rowHeight;
    if (win.status === 'active') {
      ctx.fillStyle = 'rgba(225, 29, 116, 0.12)';
      ctx.fillRect(46, y + 2, width - 92, rowHeight - 4);
    }

    // Time + range
    ctx.fillStyle = '#F2F4F7';
    ctx.font = '600 34px "JetBrains Mono", monospace';
    ctx.fillText(formatTime(win.targetTimestamp, false), 92, y + 52);

    ctx.fillStyle = '#727C8E';
    ctx.font = '400 20px "JetBrains Mono", monospace';
    ctx.fillText(
      `${formatTime(win.windowStart, false)}–${formatTime(win.windowEnd, false)} · ${formatDateShort(win.targetTimestamp)}`,
      92,
      y + 86,
    );

    // Horizon & origin
    ctx.fillStyle = '#F43F8E';
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(
      `${win.horizonLabel}${win.confluenceCount > 1 ? ` · ${win.confluenceCount}× conf.` : ''}`,
      390,
      y + 48,
    );

    ctx.fillStyle = '#A1AAB8';
    ctx.font = '400 20px "JetBrains Mono", monospace';
    const roundInfo = win.estimatedRoundNumber ? ` · ~${win.estimatedRoundNumber}` : '';
    ctx.fillText(
      `Origem ${formatMultiplier(win.sourceMultiplier)}${roundInfo}`,
      390,
      y + 84,
    );

    // Right status / countdown
    ctx.textAlign = 'right';
    ctx.fillStyle =
      win.status === 'active'
        ? '#F43F8E'
        : win.status === 'soon'
          ? '#FBBF24'
          : '#F2F4F7';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(
      win.status === 'active' ? 'EM JANELA' : formatCountdown(win.windowStart, nowTs),
      width - 92,
      y + 48,
    );

    ctx.fillStyle = '#727C8E';
    ctx.font = '400 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(statusText(win.status), width - 92, y + 84);
    ctx.textAlign = 'left';

    // Hairline row separator
    ctx.strokeStyle = '#1E232C';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(92, y + rowHeight);
    ctx.lineTo(width - 92, y + rowHeight);
    ctx.stroke();
  });

  // Footer disclaimer
  const footerY = height - 86;
  ctx.fillStyle = '#727C8E';
  ctx.font = '400 19px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Análise estatística de ciclos horários — sem garantia de resultado futuro.',
    92,
    footerY,
  );

  return canvas;
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
