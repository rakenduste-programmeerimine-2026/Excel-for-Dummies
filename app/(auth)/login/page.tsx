import type { Metadata } from 'next';
import { getStrings } from '@/lib/lang';
import { LoginForm } from './LoginForm';

export async function generateMetadata(): Promise<Metadata> {
  const { ui } = await getStrings();
  return { title: `${ui.auth.login} · ${ui.appName}` };
}

export default function LoginPage() {
  return <LoginForm />;
}
