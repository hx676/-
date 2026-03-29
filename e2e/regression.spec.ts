import { expect, test } from '@playwright/test';
import { addNode, connectNodes, setupPage } from './helpers';

test('A: image + video generation preview refill', async ({ page }) => {
  await setupPage(page);

  const genImage = await addNode(page, 'AI 绘图', 200, 200);
  const previewImage = await addNode(page, '预览窗口', 520, 200);
  await connectNodes(page, genImage, previewImage);

  await genImage
    .locator('textarea[placeholder="输入提示词..."]')
    .fill('e2e image', { force: true });
  await genImage.locator('button[title="生成"]').click({ force: true });
  await expect(previewImage.locator('img')).toBeVisible({ timeout: 5000 });

  const genVideo = await addNode(page, 'AI 视频', 200, 520);
  const previewVideo = await addNode(page, '预览窗口', 520, 520);
  await connectNodes(page, genVideo, previewVideo);

  await genVideo
    .locator('textarea[placeholder="输入提示词..."]')
    .fill('e2e video', { force: true });
  await genVideo.locator('button[title="生成"]').click({ force: true });
  await expect(previewVideo.locator('video')).toBeVisible({ timeout: 5000 });
});

test('B: polling for Midjourney + Veo', async ({ page }) => {
  await setupPage(page);

  const mjNode = await addNode(page, 'AI 绘图', 220, 220);
  const mjPreview = await addNode(page, '预览窗口', 540, 220);
  await connectNodes(page, mjNode, mjPreview);

  await mjNode.getByRole('button', { name: /Nano Banana/i }).click({ force: true });
  await page.getByRole('button', { name: 'Midjourney' }).click({ force: true });

  await mjNode.locator('textarea[placeholder="输入提示词..."]').fill('e2e mj', { force: true });
  await mjNode.locator('button[title="生成"]').click({ force: true });
  await expect(mjPreview.locator('img')).toBeVisible({ timeout: 5000 });

  const veoNode = await addNode(page, 'AI 视频', 220, 520);
  await veoNode.scrollIntoViewIfNeeded();
  const veoModelTrigger = veoNode.getByRole('button', { name: /Sora 2/ });
  await veoModelTrigger.scrollIntoViewIfNeeded();
  await veoModelTrigger.click({ force: true });
  const veoModelOption = page.getByRole('button', { name: 'Google Veo 3.1' }).first();
  await expect(veoModelOption).toBeVisible({ timeout: 5000 });
  await veoModelOption.scrollIntoViewIfNeeded();
  await veoModelOption.click({ force: true });
  await veoNode.locator('textarea[placeholder="输入提示词..."]').fill('e2e veo', { force: true });

  const pollRequest = page.waitForRequest((request) => {
    return request.url().includes('/v2/videos/generations/') && request.method() === 'GET';
  });
  await veoNode.locator('button[title="生成"]').click({ force: true });
  await pollRequest;

  await addNode(page, '文字节点', 820, 140);
  await expect(page.locator('textarea[data-node-type="text-node"]').last()).toBeVisible();
});

test('C + F: canvas selection and multi-drag (basic perf)', async ({ page }) => {
  await setupPage(page);

  const nodes = [];
  for (let i = 0; i < 6; i += 1) {
    nodes.push(await addNode(page, '文字节点', 640 + i * 140, 240));
  }

  const first = nodes[0];
  const second = nodes[1];

  const getDragPoint = async (node: typeof first) => {
    const box = await node.boundingBox();
    if (!box) throw new Error('Missing node bounding box.');
    const safeX = box.x + Math.min(40, Math.max(12, box.width * 0.2));
    const safeY = box.y + Math.min(18, Math.max(10, box.height * 0.1));
    return { x: safeX, y: safeY };
  };

  await first.scrollIntoViewIfNeeded();
  await second.scrollIntoViewIfNeeded();

  const firstPoint = await getDragPoint(first);
  const secondPoint = await getDragPoint(second);

  const firstBox = await first.boundingBox();
  const secondBox = await second.boundingBox();
  if (!firstBox || !secondBox) throw new Error('Missing node bounding boxes.');

  await page.mouse.click(firstPoint.x, firstPoint.y);
  await page.keyboard.down('Control');
  await page.mouse.click(secondPoint.x, secondPoint.y);
  await page.keyboard.up('Control');

  const firstId = await first.getAttribute('data-node-id');
  const secondId = await second.getAttribute('data-node-id');
  if (firstId && secondId) {
    await page.evaluate(
      ({ firstId, secondId }) => {
        const win = window as unknown as {
          __PAICANVAS_TEST__?: {
            setSelection?: (set: Set<string>, activeId: string | null) => void;
          };
        };
        if (!win.__PAICANVAS_TEST__?.setSelection) return;
        win.__PAICANVAS_TEST__.setSelection(new Set([firstId, secondId]), firstId);
      },
      { firstId, secondId },
    );
  }

  await expect(first).toHaveClass(/ring-blue-500/);
  await expect(second).toHaveClass(/ring-blue-500/);

  await page.mouse.move(firstPoint.x, firstPoint.y);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await page.mouse.move(firstPoint.x + 240, firstPoint.y + 80, { steps: 10 });
  await page.waitForTimeout(80);
  await page.mouse.up();

  await expect
    .poll(async () => {
      const firstAfter = await first.boundingBox();
      return firstAfter?.x ?? 0;
    })
    .toBeGreaterThan(firstBox.x + 5);

  await expect
    .poll(async () => {
      const secondAfter = await second.boundingBox();
      return secondAfter?.x ?? 0;
    })
    .toBeGreaterThan(secondBox.x + 5);
});

test('D: storyboard generate single shot', async ({ page }) => {
  await setupPage(page);

  const storyboard = await addNode(page, '智能分镜表', 240, 240);
  await expect(storyboard).toContainText('暂无分镜');

  await storyboard.getByRole('button', { name: '添加空白镜头' }).click({ force: true });
  await storyboard
    .locator('textarea[placeholder="画面描述..."]')
    .fill('storyboard shot', { force: true });
  await storyboard.locator('button[title="生成此镜头"]').click({ force: true });

  await expect(storyboard.locator('video')).toBeVisible({ timeout: 5000 });
});

test('E: load project JSON', async ({ page }) => {
  await setupPage(page);

  page.once('dialog', (dialog) => {
    expect(dialog.message()).toContain('加载成功');
    dialog.accept();
  });

  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByTitle('加载项目').click(),
  ]);

  await chooser.setFiles('e2e/fixtures/project-min.json');

  await expect(page.locator('textarea[data-node-type="text-node"]').last()).toHaveValue(
    'import-test',
  );
});
