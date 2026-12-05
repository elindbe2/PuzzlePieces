/** Draw a colourful generated sample picture, so the app can be tried without a photo. */
export function sampleImage(): Promise<Blob> {
  const W = 1200;
  const H = 900;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas not supported'));

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b5d9b');
  sky.addColorStop(0.6, '#f2a65a');
  sky.addColorStop(1, '#f6d06f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(860, 300, 110, 0, Math.PI * 2);
  ctx.fill();

  const hills: [string, number, number][] = [
    ['#3f7d4e', 560, 140],
    ['#2e6040', 650, 110],
    ['#1f4430', 740, 80],
  ];
  hills.forEach(([color, base, amp], i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 20) {
      ctx.lineTo(x, base - amp * Math.sin((x / W) * Math.PI * (2 + i) + i));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  });

  // Distinct shapes help tell pieces apart.
  const colors = ['#e63946', '#f1faee', '#a8dadc', '#ffb703', '#8338ec', '#06d6a0'];
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = colors[i % colors.length] ?? '#fff';
    const x = 60 + ((i * 197) % (W - 120));
    const y = 80 + ((i * 131) % 420);
    ctx.beginPath();
    if (i % 3 === 0) ctx.arc(x, y, 26, 0, Math.PI * 2);
    else if (i % 3 === 1) ctx.rect(x - 22, y - 22, 44, 44);
    else {
      ctx.moveTo(x, y - 28);
      ctx.lineTo(x + 26, y + 20);
      ctx.lineTo(x - 26, y + 20);
      ctx.closePath();
    }
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PuzzlePieces', W / 2, H - 90);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Encoding failed'))),
      'image/jpeg',
      0.9,
    ),
  );
}
