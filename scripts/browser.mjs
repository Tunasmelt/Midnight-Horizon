// Opens the game in Chrome under manual control, for the tools that look at it or measure it.
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

export async function openGame(width = 960, height = 540, more = '') {
  const { server, url } = await serve();
  const where = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'];
  if (process.env.CHROME_NO_SANDBOX) args.push('--no-sandbox');
  const browser = await puppeteer.launch({ ...where, headless: true, args, protocolTimeout: 600000, defaultViewport: { width, height } });
  const page = await browser.newPage();
  page.on('pageerror', e => console.log(`ERROR ${e.message}`));
  await page.goto(`${url}index.html?test=1${more}`);
  await page.waitForFunction('document.body.dataset.ui === "menu"', { timeout: 180000 });
  return { page, close: async () => { await browser.close(); server.close(); } };
}
