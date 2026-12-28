// Draws the app icon, web icon and launch image from icon.svg. Needs `sharp`.
import sharp from 'sharp';
await sharp('scripts/icon.svg', { density: 96 }).resize(1024, 1024).flatten({ background: '#eef1f5' }).removeAlpha().png().toFile('store/icon-1024.png');
await sharp('store/icon-1024.png').resize(192).png().toFile('docs/app/icon.png');
const mark = await sharp('store/icon-1024.png').resize(620).png().toBuffer();
await sharp({ create: { width: 2732, height: 2732, channels: 3, background: '#eef1f5' } }).composite([{ input: mark }]).png().toFile('store/launch-2732.png');
