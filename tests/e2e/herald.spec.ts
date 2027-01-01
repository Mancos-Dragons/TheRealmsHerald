import { test, expect } from '@playwright/test';

test.describe("The Realm's Herald — Flujos Críticos Local-First", () => {
  test('crea artículo en La Voz del Conejo y persiste en IndexedDB tras recargar', async ({ page }) => {
    await page.goto('/');
    await page.click('button[data-module="newspaper"]');

    await page.fill('#news-headline', 'Dragón avistado sobre Vado Verde');
    await page.fill('#news-body', 'Los vigías informaron de *humo carmesí* en la cresta norte.');
    await page.click('button[type="submit"]');

    await expect(page.getByText('Dragón avistado sobre Vado Verde')).toBeVisible();

    await page.reload();
    await page.click('button[data-module="newspaper"]');
    await expect(page.getByText('Dragón avistado sobre Vado Verde')).toBeVisible();
  });

  test('genera rumor 100% offline y lo envía al Buzón de Redacción de Prensa', async ({ page, context }) => {
    await page.goto('/');
    await page.click('button[data-module="rumors"]');
    await expect(page.locator('#rumor-town')).toBeVisible();

    await context.setOffline(true);
    await page.fill('#rumor-town', 'Puerto Bruma');
    await page.fill('#rumor-npc', 'Kael');
    await page.fill('#rumor-role', 'Alquimista');
    await page.click('button:has-text("Generar rumor")');

    await expect(page.getByTestId('rumor-public-text')).toContainText('Puerto Bruma');
    await expect(page.getByTestId('rumor-dm-notes')).toBeVisible();

    await page.click('button:has-text("Enviar a Prensa")');
    await context.setOffline(false);

    await page.click('header button:has-text("Imprenta")');
    await page.click('header [role="menuitem"]:has-text("La Voz del Conejo")');
    await expect(page.getByText('Buzón de Redacción', { exact: true })).toBeVisible();
    await expect(page.getByText('Murmullos en Puerto Bruma: Kael')).toBeVisible();
  });

  test('bloquea importación JSON maliciosa con Prototype Pollution', async ({ page }) => {
    await page.goto('/');
    await page.click('button[data-module="newspaper"]');

    const fileInput = page.locator('input[type="file"][accept=".json,application/json"]');
    await fileInput.setInputFiles({
      name: 'malicious.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"__proto__":{"polluted":true},"items":{"1":[]}}'),
    });

    await expect(page.getByText(/contaminación de prototipo|corrupto|rechazado/i)).toBeVisible();
  });
});
