import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initConsoleFilter } from './utils/consoleFilter';
import './styles/index.css';
import './styles/legacy.css';
import './styles/canvas.css';

initConsoleFilter();

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container not found');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// 渲染完成后，平滑移除启动加载动画
const loader = document.getElementById('startup-loader');
if (loader) {
  setTimeout(() => {
    loader.style.transition = 'opacity 0.5s ease-out';
    loader.style.opacity = '0';
    setTimeout(() => {
      loader.remove();
    }, 500); // 等待过渡动画完成
  }, 100); // 稍微延迟一下确保 React 渲染完成
}
