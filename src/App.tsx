import { useEffect, useState } from 'react';
import PAICanvasAppContainer from './PAICanvasAppContainer';
import { ApiConfigPage } from './pages/ApiConfigPage';

/**
 * 根组件 — 基于 hash 路由切换页面
 * #/settings/api → API 配置页面
 * 其他 → 画布主界面
 */
export default function App() {
  const [route, setRoute] = useState(window.location.hash); // 当前 hash 路由

  useEffect(() => {
    const onHashChange = () => setRoute(window.location.hash); // 监听 hash 变化
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // 路由匹配：#/settings/api 显示配置页
  if (route === '#/settings/api') {
    return <ApiConfigPage />;
  }

  // 默认显示画布
  return <PAICanvasAppContainer />;
}
