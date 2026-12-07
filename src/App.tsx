import { TabBar } from './components/Layout';
import { Toaster } from './components/Toast';
import { UpdateBanner } from './components/UpdateBanner';
import { useRoute } from './router';
import { Analysis } from './screens/Analysis';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import { SkiDetail } from './screens/SkiDetail';
import { SkiForm } from './screens/SkiForm';
import { SkiList } from './screens/SkiList';
import { TestHome } from './screens/TestHome';
import { TestConditionsScreen, TestScreen } from './screens/TestScreen';

export function App() {
  const { parts, query } = useRoute();
  const [section = 'ski', a, b] = parts;

  let screen: React.ReactNode;
  let tab = section;
  if (section === 'ski') {
    if (a === 'ny') screen = <SkiForm initialTech={query.get('tek')} />;
    else if (a && b === 'rediger') screen = <SkiForm id={a} />;
    else if (a) screen = <SkiDetail key={a} id={a} />;
    else screen = <SkiList />;
  } else if (section === 'test') {
    if (a && b === 'forhold') screen = <TestConditionsScreen key={a} id={a} />;
    else if (a) screen = <TestScreen key={a} id={a} />;
    else screen = <TestHome />;
  } else if (section === 'historikk') screen = <History />;
  else if (section === 'analyse') screen = <Analysis />;
  else if (section === 'innstillinger') screen = <Settings />;
  else {
    tab = 'ski';
    screen = <SkiList />;
  }

  return (
    <>
      {screen}
      <Toaster />
      <UpdateBanner />
      <TabBar active={tab} />
    </>
  );
}
