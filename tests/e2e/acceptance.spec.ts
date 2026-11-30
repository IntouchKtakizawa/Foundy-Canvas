import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * The V0.1.0 acceptance workflow (spec §38), end to end in a real browser,
 * against the production build. Every step must pass without an account or network service.
 */

async function dragBy(page: Page, target: Locator, dx: number, dy: number) {
  const box = (await target.boundingBox())!;
  const x = box.x + Math.min(30, box.width / 2);
  const y = box.y + Math.min(14, box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 });
  await page.mouse.up();
}

async function dragTo(page: Page, source: Locator, target: Locator) {
  const a = (await source.boundingBox())!;
  const b = (await target.boundingBox())!;
  await page.mouse.move(a.x + 30, a.y + 12);
  await page.mouse.down();
  // Aim at the left part of the column, as a person would, away from the auto-scroll edge.
  await page.mouse.move(b.x + 60, b.y + 140, { steps: 15 });
  await page.mouse.up();
}

const node = (page: Page, text: string) => page.locator('.react-flow__node', { hasText: text });

test('V0.1 acceptance workflow', async ({ page }, testInfo) => {
  // 1. Open FoundyCanvas
  await page.goto('app/');
  await expect(
    page.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();

  // 2. Create a new project
  await page.getByRole('button', { name: 'New project' }).first().click();
  await expect(page).toHaveURL(/#\/p\//);

  // 3. Create a central idea
  await page.getByRole('button', { name: 'Add central idea' }).click();
  await page.keyboard.type('Launch plan');

  // 4. Add multiple connected child ideas (Tab = child, Enter = commit, Enter = sibling)
  await page.keyboard.press('Tab');
  await page.keyboard.type('Research users');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Write announcement');
  await page.keyboard.press('Enter');
  await expect(page.locator('.react-flow__node')).toHaveCount(3);
  await expect(page.locator('.react-flow__edge')).toHaveCount(2);

  // 5. Move and reorganize nodes
  const research = node(page, 'Research users');
  const before = (await research.boundingBox())!;
  await dragBy(page, research, 140, 90);
  const after = (await research.boundingBox())!;
  expect(Math.round(after.x - before.x)).toBeGreaterThan(100);
  expect(Math.round(after.y - before.y)).toBeGreaterThan(60);

  // 6. Convert an idea into a task
  await node(page, 'Write announcement').click();
  await page.getByRole('button', { name: 'Convert to task' }).click();
  await expect(node(page, 'Write announcement').getByRole('checkbox')).toBeVisible();

  // 7. Assign a priority and deadline
  await page.getByRole('combobox', { name: 'Priority' }).selectOption('high');
  await page.getByLabel('Due date').fill('2030-01-15');
  await expect(node(page, 'Write announcement')).toContainText('High');

  // 8. Open the Kanban view
  await page.getByRole('tab', { name: 'Board view' }).click();
  const todo = page.getByRole('region', { name: /^To do column/ });
  await expect(todo).toContainText('Write announcement');

  // 9. Move the task into another status
  const inProgress = page.getByRole('region', { name: /^In progress column/ });
  await dragTo(page, todo.getByText('Write announcement'), inProgress);
  await expect(inProgress).toContainText('Write announcement');
  // dnd-kit swallows clicks for ~50 ms after a drop (to absorb the drop's own click).
  await page.waitForTimeout(150);

  // 10. Return to the canvas and see the updated status
  await page.getByRole('tab', { name: 'Canvas view' }).click();
  await expect(node(page, 'Write announcement')).toContainText('In progress');

  // 11. Complete the task
  const checkbox = node(page, 'Write announcement').getByRole('checkbox');
  await checkbox.click();
  await expect(checkbox).toHaveAttribute('aria-checked', 'true');

  // 12. Undo and redo the completion
  await page.locator('.react-flow__pane').click({ position: { x: 20, y: 300 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect(checkbox).toHaveAttribute('aria-checked', 'false');
  await expect(node(page, 'Write announcement')).toContainText('In progress');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(checkbox).toHaveAttribute('aria-checked', 'true');

  // 13. Refresh the browser without losing data
  await expect(page.getByRole('button', { name: /Saved/ })).toBeVisible({ timeout: 5000 });
  await page.reload();
  await expect(node(page, 'Launch plan')).toBeVisible();
  await expect(node(page, 'Research users')).toBeVisible();
  await expect(node(page, 'Write announcement').getByRole('checkbox')).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // 14. Export the project
  await page.getByRole('button', { name: 'Export' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /FoundyCanvas file/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.foundycanvas$/);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);

  // 15. Import the project as a separate workspace
  await page.getByRole('link', { name: 'Home' }).click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import' }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(file);
  await expect(page.getByLabel('Project name')).toHaveValue(/\(imported\)$/);
  await expect(page.locator('.react-flow__node')).toHaveCount(3);
  await expect(node(page, 'Write announcement').getByRole('checkbox')).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // 16. Switch between light and dark themes
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('radio', { name: 'Light' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('typing in fields never triggers canvas shortcuts', async ({ page }) => {
  await page.goto('app/');
  await page.getByRole('button', { name: 'New project' }).first().click();
  await page.getByRole('button', { name: 'Add central idea' }).click();
  // "i", "t", "n" and "x" are canvas shortcuts; inside the editor they must just be text.
  await page.keyboard.type('internet tax');
  await page.keyboard.press('Enter');
  await expect(page.locator('.react-flow__node')).toHaveCount(1);
  await expect(node(page, 'internet tax')).toBeVisible();
  // Renaming the project via the title field must not create nodes either.
  const title = page.getByLabel('Project name');
  await title.fill('Text with i t n x');
  await title.press('Enter');
  await expect(page.locator('.react-flow__node')).toHaveCount(1);
});

test('templates create real, editable content', async ({ page }) => {
  await page.goto('app/#/templates');
  const card = page.locator('article', { hasText: 'Feature planning' });
  await card.getByRole('button', { name: 'Use template' }).click();
  await expect(page).toHaveURL(/#\/p\//);
  await expect(node(page, 'Write spec')).toBeVisible();
  await page.getByRole('tab', { name: 'List view' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByLabel('Task title').first()).toBeVisible();
  const titles = await page
    .getByLabel('Task title')
    .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(titles).toContain('Implement');
});

test('board cards can be moved with the keyboard only', async ({ page }) => {
  await page.goto('app/#/templates');
  await page
    .locator('article', { hasText: 'Release checklist' })
    .getByRole('button', { name: 'Use template' })
    .click();
  await page.getByRole('tab', { name: 'Board view' }).click();
  const todo = page.getByRole('region', { name: /^To do column/ });
  const inProgress = page.getByRole('region', { name: /^In progress column/ });
  const card = todo.locator('[aria-roledescription^="Draggable"]', { hasText: 'Code freeze' });
  await card.focus();
  await page.keyboard.press('Space');
  const live = page.locator('[id^="DndLiveRegion"]');
  await expect(live).toContainText('Picked up task “Code freeze”');
  await page.keyboard.press('ArrowRight');
  await expect(live).toContainText('over the In progress column');
  await page.keyboard.press('Space');
  await expect(inProgress).toContainText('Code freeze');
  await expect(live).toContainText('dropped on the In progress column');
});
