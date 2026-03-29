import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

const IMAGE_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFUlEQVR4nGP8z8Dwn4GBgYEJRIAwAB8XAgICR7MUAAAAAElFTkSuQmCC';
export const IMAGE_DATA_URL = `data:image/png;base64,${IMAGE_BASE64}`;
export const VIDEO_DATA_URL = `data:video/mp4;base64,${IMAGE_BASE64}`;

const LABEL_TO_NODE_TYPE: Record<string, string> = {
  图片输入: 'input-image',
  文字节点: 'text-node',
  小说输入: 'novel-input',
  视频输入: 'video-input',
  '视频拆解 / 提示词反推': 'video-analyze',
  智能分镜表: 'storyboard-node',
  'AI 绘图': 'gen-image',
  'AI 视频': 'gen-video',
  图像对比: 'image-compare',
  预览窗口: 'preview',
  保存到本地: 'local-save',
};

const waitForCanvasIdle = async (page: Page): Promise<void> => {
  await page
    .waitForFunction(() => !document.querySelector('.interacting'), null, { timeout: 2000 })
    .catch(() => {});
  await page.waitForTimeout(80);
};

type MockOptions = {
  failFirstImage?: boolean;
};

export const setupPage = async (page: Page, options: MockOptions = {}): Promise<void> => {
  const { failFirstImage = false } = options;
  let imageCalls = 0;

  await page.addInitScript((key: string) => {
    localStorage.clear();
    localStorage.setItem('paicanvas_global_key', key);
    (window as unknown as { __PAICANVAS_E2E__?: boolean }).__PAICANVAS_E2E__ = true;
  }, 'e2e-key');

  await page.route('**/ai.comfly.chat/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/v1/images/generations')) {
      imageCalls += 1;
      if (failFirstImage && imageCalls === 1) {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'mock image failure' }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [{ url: IMAGE_DATA_URL }] }),
      });
    }

    if (url.includes('/v1/images/tasks/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'SUCCESS', data: { url: IMAGE_DATA_URL } }),
      });
    }

    if (url.includes('/v1/videos') && method === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'sora-job-1' }),
      });
    }

    if (url.includes('/v1/videos/') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'completed', video_url: VIDEO_DATA_URL } }),
      });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  await page.route('**/api.midjourney.com/**', async (route) => {
    const url = route.request().url();

    if (url.includes('/mj/submit/upload-discord-images')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ result: [IMAGE_DATA_URL] }),
      });
    }

    if (url.includes('/mj/submit/imagine')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 1, result: 'mj-task-1' }),
      });
    }

    if (url.includes('/mj/task/') && url.includes('/fetch')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 'SUCCESS',
          progress: '100%',
          imageUrl: IMAGE_DATA_URL,
          buttons: [],
        }),
      });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  await page.route('**/ai.t8star.cn/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/v2/videos/generations') && method === 'POST') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'veo-job-1' } }),
      });
    }

    if (url.includes('/v2/videos/generations/') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'PENDING', progress: '10%' } }),
      });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  await page.goto('/');

  const chatToggle = page.getByTitle('AI 对话');
  await expect(chatToggle).toBeVisible({ timeout: 5000 });
  await page.waitForTimeout(120);

  const chatInput = page.getByPlaceholder('发送消息...');
  if (await chatInput.isVisible().catch(() => false)) {
    await chatToggle.click({ force: true });
    await page.waitForTimeout(120);
    if (await chatInput.isVisible().catch(() => false)) {
      const panelClose = page.locator('button:has(svg[data-lucide="chevron-right"])').first();
      if (await panelClose.isVisible().catch(() => false)) {
        await panelClose.click({ force: true });
        await page.waitForTimeout(120);
      }
    }
  }
  await waitForCanvasIdle(page);
};

type ContextMenuPoint = {
  canvasX: number;
  canvasY: number;
  clientX: number;
  clientY: number;
};

const isPointOverNode = async (page: Page, clientX: number, clientY: number): Promise<boolean> => {
  return page.evaluate(
    ({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return !!el?.closest('.react-flow__node');
    },
    { x: clientX, y: clientY },
  );
};

export const openContextMenu = async (
  page: Page,
  x: number,
  y: number,
): Promise<ContextMenuPoint> => {
  const pane = page.locator('.react-flow__pane');
  await expect(pane).toBeVisible({ timeout: 5000 });
  const box = await pane.boundingBox();
  if (!box) {
    throw new Error('Failed to locate canvas for context menu.');
  }
  const candidates = [
    { canvasX: x, canvasY: y },
    { canvasX: Math.min(140, box.width - 40), canvasY: Math.min(140, box.height - 40) },
    { canvasX: Math.min(220, box.width - 40), canvasY: Math.min(220, box.height - 40) },
    { canvasX: Math.min(320, box.width - 40), canvasY: Math.min(220, box.height - 40) },
  ];
  for (const point of candidates) {
    const clientX = box.x + point.canvasX;
    const clientY = box.y + point.canvasY;
    if (await isPointOverNode(page, clientX, clientY)) {
      continue;
    }
    await page.mouse.move(clientX, clientY);
    await page.mouse.dblclick(clientX, clientY);
    const menu = page.getByTestId('canvas-context-menu');
    if (await menu.isVisible().catch(() => false)) {
      return { ...point, clientX, clientY };
    }
    await page.waitForTimeout(60);
  }
  throw new Error('Failed to open canvas context menu.');
};

export const addNode = async (
  page: Page,
  label: string,
  x: number,
  y: number,
): Promise<Locator> => {
  const nodes = page.locator('[data-node-id].node-wrapper');
  const before = await nodes.count();
  await waitForCanvasIdle(page);
  const menuPoint = await openContextMenu(page, x, y);
  const menu = page.getByTestId('canvas-context-menu');
  await expect(menu).toBeVisible({ timeout: 2000 });
  const nodeType = LABEL_TO_NODE_TYPE[label];
  let clickedByTestId = false;
  if (nodeType) {
    const menuItem = menu.getByTestId(`canvas-add-node-${nodeType}`);
    await menuItem.click({ force: true });
    clickedByTestId = true;
  }
  const clicked = clickedByTestId
    ? true
    : await page.evaluate((targetLabel) => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const match = buttons.find((btn) => {
          if (!btn.textContent) return false;
          if (btn.textContent.trim() !== targetLabel) return false;
          return !!btn.offsetParent;
        });
        if (match) {
          match.click();
          return true;
        }
        return false;
      }, label);
  if (!clicked) {
    await menu.getByRole('button', { name: label }).click({ force: true });
  }
  await expect(nodes).toHaveCount(before + 1);
  const node = nodes.nth(before);
  await expect(node).toBeVisible();
  if (Math.abs(menuPoint.canvasX - x) > 1 || Math.abs(menuPoint.canvasY - y) > 1) {
    const canvas = page.locator('#canvas-bg');
    const canvasBox = await canvas.boundingBox();
    const nodeBox = await node.boundingBox();
    if (canvasBox && nodeBox) {
      const dragX = nodeBox.x + Math.min(60, Math.max(12, nodeBox.width * 0.3));
      const dragY = nodeBox.y + Math.min(24, Math.max(12, nodeBox.height * 0.15));
      const offsetX = dragX - nodeBox.x;
      const offsetY = dragY - nodeBox.y;
      const targetX = canvasBox.x + x - nodeBox.width / 2 + offsetX;
      const targetY = canvasBox.y + y - nodeBox.height / 2 + offsetY;
      await page.mouse.move(dragX, dragY);
      await page.mouse.down();
      await page.mouse.move(targetX, targetY, { steps: 12 });
      await page.mouse.up();
    }
  }
  await waitForCanvasIdle(page);
  return node;
};

export const connectNodes = async (
  page: Page,
  fromNode: Locator,
  toNode: Locator,
): Promise<void> => {
  await waitForCanvasIdle(page);
  const edges = page.locator('.react-flow__edge, .react-flow__edge-path');
  const beforeEdges = await edges.count();
  await page
    .waitForFunction(
      () => {
        const win = window as unknown as {
          __PAICANVAS_TEST__?: { getConnections?: () => unknown[] };
        };
        return !!win.__PAICANVAS_TEST__?.getConnections;
      },
      null,
      { timeout: 2000 },
    )
    .catch(() => {});
  const getConnectionsCount = async () => {
    return page.evaluate(() => {
      const win = window as unknown as {
        __PAICANVAS_TEST__?: { getConnections?: () => unknown[] };
      };
      if (!win.__PAICANVAS_TEST__?.getConnections) return null;
      return win.__PAICANVAS_TEST__.getConnections().length;
    });
  };
  const beforeConnections = await getConnectionsCount();
  const connectionBaseline =
    typeof beforeConnections === 'number' ? beforeConnections : beforeEdges;
  const fromId = await fromNode.getAttribute('data-node-id');
  const toId = await toNode.getAttribute('data-node-id');
  await fromNode.hover();
  let from = fromNode.locator('[data-testid="node-output-handle"]').first();
  if ((await from.count()) === 0) {
    from = fromNode.locator('.connector-right').first();
  }
  let to = toNode.locator('[data-testid="node-input-handle"]').first();
  if ((await to.count()) === 0) {
    to = toNode.locator('.input-point').first();
  }

  let fromBox = await from.boundingBox();
  let toBox = await to.boundingBox();
  if (!fromBox || !toBox) {
    await toNode.hover();
    fromBox = await from.boundingBox();
    toBox = await to.boundingBox();
  }

  if (!fromBox || !toBox) {
    throw new Error('Failed to locate connector points for node connection.');
  }

  const waitForConnection = async () => {
    await expect
      .poll(async () => {
        const edgeCount = await edges.count();
        if (edgeCount > beforeEdges) return true;
        const nextConnections = await getConnectionsCount();
        if (typeof nextConnections === 'number') {
          return nextConnections > connectionBaseline;
        }
        return false;
      })
      .toBe(true, { timeout: 2000 });
  };

  const tryHookConnect = async () => {
    if (!fromId || !toId) return false;
    const hooked = await page.evaluate(
      ({ fromId: src, toId: dst }) => {
        const win = window as unknown as {
          __PAICANVAS_TEST__?: { connectNodes?: (a: string, b: string) => void };
        };
        if (!win.__PAICANVAS_TEST__?.connectNodes) return false;
        win.__PAICANVAS_TEST__.connectNodes(src, dst);
        return true;
      },
      { fromId, toId },
    );
    if (!hooked) return false;
    await waitForConnection();
    return true;
  };

  const tryConnect = async () => {
    const fromX = fromBox!.x + fromBox!.width / 2;
    const fromY = fromBox!.y + fromBox!.height / 2;
    const toX = toBox!.x + toBox!.width / 2;
    const toY = toBox!.y + toBox!.height / 2;

    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move(toX, toY, { steps: 12 });
    await page.mouse.up();
  };

  await from.scrollIntoViewIfNeeded();
  await to.scrollIntoViewIfNeeded();
  if (await tryHookConnect()) {
    await page.waitForTimeout(80);
    return;
  }
  try {
    await from.dragTo(to, { force: true });
  } catch {
    await tryConnect();
  }
  try {
    await waitForConnection();
  } catch {
    await page.waitForTimeout(80);
    await fromNode.hover();
    await toNode.hover();
    fromBox = await from.boundingBox();
    toBox = await to.boundingBox();
    if (fromBox && toBox) {
      await tryConnect();
    }
    try {
      await waitForConnection();
    } catch {
      if (await tryHookConnect()) {
        await page.waitForTimeout(80);
        return;
      }
      throw new Error('Failed to connect nodes via UI or test hook.');
    }
  }
  await page.waitForTimeout(80);
};
