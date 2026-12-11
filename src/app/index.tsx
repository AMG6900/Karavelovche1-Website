import { Redirect } from 'expo-router';

// Входната точка: AppShell пренасочва към „Добре дошли“, ако няма профил.
export default function Index() {
  return <Redirect href="/services" />;
}
